from decimal import Decimal

import base64
import json
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.billing.models import Invoice
from apps.patients.models import Patient

from . import esewa
from .models import ESewaTransaction, Payment


User = get_user_model()


class PaymentAPITestCase(TestCase):

    def setUp(self):
        self.client = APIClient()

        self.accountant = User.objects.create_user(
            username="testaccountant",
            password="TestPass123!",
            role="ACCOUNTANT",
        )

        self.patient_user = User.objects.create_user(
            username="testpatient",
            password="TestPass123!",
            role="PATIENT",
        )

        self.patient = Patient.objects.create(
            user=self.patient_user,
            date_of_birth="2000-01-01",
            gender="Male",
            phone="9800000000",
            address="Bharatpur",
            blood_group="O+",
            emergency_contact="9811111111",
        )

        self.invoice = Invoice.objects.create(
            patient=self.patient,
            invoice_number="INV-TEST-001",
            total_amount=Decimal("1500.00"),
            status="UNPAID",
        )

        self.client.force_authenticate(
            user=self.accountant
        )

    def test_accountant_can_create_payment(self):
        response = self.client.post(
            "/api/payments/",
            {
                "invoice_id": self.invoice.id,
                "amount": "500.00",
                "payment_method": "CASH",
                "transaction_reference": "",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(
            Payment.objects.count(),
            1,
        )

    def test_payment_cannot_exceed_remaining_balance(self):
        Payment.objects.create(
            invoice=self.invoice,
            amount=Decimal("1000.00"),
            payment_method="CASH",
        )

        response = self.client.post(
            "/api/payments/",
            {
                "invoice_id": self.invoice.id,
                "amount": "600.00",
                "payment_method": "CASH",
                "transaction_reference": "",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertIn(
            "amount",
            response.data,
        )

    def test_payment_cannot_be_zero(self):
        response = self.client.post(
            "/api/payments/",
            {
                "invoice_id": self.invoice.id,
                "amount": "0.00",
                "payment_method": "CASH",
                "transaction_reference": "",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_payment_cannot_be_negative(self):
        response = self.client.post(
            "/api/payments/",
            {
                "invoice_id": self.invoice.id,
                "amount": "-100.00",
                "payment_method": "CASH",
                "transaction_reference": "",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_updating_payment_updates_invoice_status(self):
        payment = Payment.objects.create(
            invoice=self.invoice,
            amount=Decimal("1500.00"),
            payment_method="CASH",
        )

        self.invoice.status = "PAID"
        self.invoice.save()

        response = self.client.patch(
            f"/api/payments/{payment.id}/",
            {
                "amount": "500.00",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.invoice.refresh_from_db()

        self.assertEqual(
            self.invoice.status,
            "PARTIALLY_PAID",
        )


    def test_deleting_payment_updates_invoice_status(self):
        payment = Payment.objects.create(
            invoice=self.invoice,
            amount=Decimal("500.00"),
            payment_method="CASH",
        )

        self.invoice.status = "PARTIALLY_PAID"
        self.invoice.save()

        response = self.client.delete(
            f"/api/payments/{payment.id}/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.invoice.refresh_from_db()

        self.assertEqual(
            self.invoice.status,
            "UNPAID",
        )


class ESewaPaymentAPITestCase(TestCase):

    def setUp(self):
        self.client = APIClient()

        self.patient_user = User.objects.create_user(
            username="esewa_patient",
            password="TestPass123!",
            role="PATIENT",
        )

        self.other_patient_user = User.objects.create_user(
            username="esewa_other_patient",
            password="TestPass123!",
            role="PATIENT",
        )

        self.patient = Patient.objects.create(
            user=self.patient_user,
            gender="Male",
        )

        self.other_patient = Patient.objects.create(
            user=self.other_patient_user,
            gender="Female",
        )

        self.invoice = Invoice.objects.create(
            patient=self.patient,
            invoice_number="INV-ESEWA-001",
            total_amount=Decimal("1500.00"),
            status="UNPAID",
        )

        self.other_invoice = Invoice.objects.create(
            patient=self.other_patient,
            invoice_number="INV-ESEWA-002",
            total_amount=Decimal("800.00"),
            status="UNPAID",
        )

        self.initiate_url = "/api/payments/esewa/initiate/"
        self.verify_url = "/api/payments/esewa/verify/"

    def build_callback_data(
        self,
        transaction_uuid,
        amount="500.00",
        status="COMPLETE",
        transaction_code="ESEWA-CODE-123",
    ):
        payload = {
            "transaction_code": transaction_code,
            "status": status,
            "total_amount": amount,
            "transaction_uuid": transaction_uuid,
            "product_code": settings.ESEWA_PRODUCT_CODE,
            "signed_field_names": (
                "transaction_code,status,total_amount,"
                "transaction_uuid,product_code,"
                "signed_field_names"
            ),
        }

        payload["signature"] = esewa.generate_signature(
            esewa.build_signed_message(
                payload,
                payload["signed_field_names"],
            )
        )

        return base64.b64encode(
            json.dumps(payload).encode("utf-8")
        ).decode("utf-8")

    def test_patient_can_initiate_esewa_payment(self):
        self.client.force_authenticate(
            user=self.patient_user
        )

        response = self.client.post(
            self.initiate_url,
            {
                "invoice_id": self.invoice.id,
                "amount": "500.00",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        transaction = ESewaTransaction.objects.get()

        self.assertEqual(transaction.status, "PENDING")
        self.assertEqual(
            transaction.amount,
            Decimal("500.00"),
        )
        self.assertEqual(
            transaction.invoice,
            self.invoice,
        )

        fields = response.data["fields"]

        self.assertEqual(fields["total_amount"], "500.00")
        self.assertEqual(
            fields["product_code"],
            settings.ESEWA_PRODUCT_CODE,
        )
        self.assertEqual(
            fields["transaction_uuid"],
            transaction.transaction_uuid,
        )
        self.assertEqual(
            fields["signature"],
            esewa.generate_signature(
                esewa.build_signed_message(
                    fields,
                    fields["signed_field_names"],
                )
            ),
        )
        self.assertEqual(
            response.data["payment_url"],
            settings.ESEWA_PAYMENT_URL,
        )

    def test_initiate_defaults_to_remaining_balance(self):
        Payment.objects.create(
            invoice=self.invoice,
            amount=Decimal("500.00"),
            payment_method="CASH",
        )

        self.client.force_authenticate(
            user=self.patient_user
        )

        response = self.client.post(
            self.initiate_url,
            {"invoice_id": self.invoice.id},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(
            Decimal(response.data["amount"]),
            Decimal("1000.00"),
        )

    def test_patient_cannot_initiate_payment_for_other_invoice(self):
        self.client.force_authenticate(
            user=self.patient_user
        )

        response = self.client.post(
            self.initiate_url,
            {"invoice_id": self.other_invoice.id},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_initiate_rejects_amount_above_balance(self):
        self.client.force_authenticate(
            user=self.patient_user
        )

        response = self.client.post(
            self.initiate_url,
            {
                "invoice_id": self.invoice.id,
                "amount": "2000.00",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertFalse(
            ESewaTransaction.objects.exists()
        )

    @patch(
        "apps.payments.esewa.fetch_transaction_status",
        return_value={
            "product_code": "EPAYTEST",
            "transaction_uuid": "unused",
            "total_amount": 500.0,
            "status": "COMPLETE",
            "ref_id": "ESEWA-REF-123",
        },
    )
    def test_verify_records_payment_and_updates_invoice(
        self,
        mocked_status,
    ):
        transaction = ESewaTransaction.objects.create(
            invoice=self.invoice,
            amount=Decimal("500.00"),
            transaction_uuid="HMS-ESEWA-VERIFY",
            initiated_by=self.patient_user,
        )

        mocked_status.return_value["transaction_uuid"] = (
            transaction.transaction_uuid
        )

        data = self.build_callback_data(
            transaction.transaction_uuid
        )

        response = self.client.post(
            self.verify_url,
            {"data": data},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        payment = Payment.objects.get(
            invoice=self.invoice
        )

        self.assertEqual(payment.payment_method, "ESEWA")
        self.assertEqual(
            payment.amount,
            Decimal("500.00"),
        )
        self.assertEqual(
            payment.transaction_reference,
            "ESEWA-CODE-123",
        )

        transaction.refresh_from_db()
        self.invoice.refresh_from_db()

        self.assertEqual(transaction.status, "COMPLETE")
        self.assertEqual(transaction.payment_id, payment.id)
        self.assertEqual(
            transaction.esewa_reference_id,
            "ESEWA-REF-123",
        )
        self.assertEqual(
            self.invoice.status,
            "PARTIALLY_PAID",
        )
        self.assertEqual(
            response.data["remaining_balance"],
            "1000.00",
        )

    @patch(
        "apps.payments.esewa.fetch_transaction_status",
        return_value={
            "total_amount": 500.0,
            "status": "COMPLETE",
            "ref_id": "ESEWA-REF-123",
        },
    )
    def test_verify_is_idempotent(self, mocked_status):
        transaction = ESewaTransaction.objects.create(
            invoice=self.invoice,
            amount=Decimal("500.00"),
            transaction_uuid="HMS-ESEWA-REPLAY",
            initiated_by=self.patient_user,
        )

        mocked_status.return_value["transaction_uuid"] = (
            transaction.transaction_uuid
        )

        data = self.build_callback_data(
            transaction.transaction_uuid
        )

        first_response = self.client.post(
            self.verify_url,
            {"data": data},
            format="json",
        )

        second_response = self.client.post(
            self.verify_url,
            {"data": data},
            format="json",
        )

        self.assertEqual(
            first_response.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            second_response.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            Payment.objects.filter(
                invoice=self.invoice
            ).count(),
            1,
        )

    def test_verify_rejects_invalid_signature(self):
        transaction = ESewaTransaction.objects.create(
            invoice=self.invoice,
            amount=Decimal("500.00"),
            transaction_uuid="HMS-ESEWA-BAD-SIG",
            initiated_by=self.patient_user,
        )

        payload = {
            "transaction_code": "ESEWA-CODE-123",
            "status": "COMPLETE",
            "total_amount": "500.00",
            "transaction_uuid": transaction.transaction_uuid,
            "product_code": settings.ESEWA_PRODUCT_CODE,
            "signed_field_names": (
                "transaction_code,status,total_amount,"
                "transaction_uuid,product_code,"
                "signed_field_names"
            ),
            "signature": "not-a-valid-signature",
        }

        data = base64.b64encode(
            json.dumps(payload).encode("utf-8")
        ).decode("utf-8")

        response = self.client.post(
            self.verify_url,
            {"data": data},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertFalse(
            Payment.objects.filter(
                invoice=self.invoice
            ).exists()
        )

    def test_verify_marks_transaction_failed_when_not_complete(self):
        transaction = ESewaTransaction.objects.create(
            invoice=self.invoice,
            amount=Decimal("500.00"),
            transaction_uuid="HMS-ESEWA-CANCELLED",
            initiated_by=self.patient_user,
        )

        data = self.build_callback_data(
            transaction.transaction_uuid,
            status="CANCELED",
        )

        response = self.client.post(
            self.verify_url,
            {"data": data},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        transaction.refresh_from_db()

        self.assertEqual(transaction.status, "FAILED")
        self.assertFalse(
            Payment.objects.filter(
                invoice=self.invoice
            ).exists()
        )

    def test_patient_cannot_record_esewa_payment_directly(self):
        self.client.force_authenticate(
            user=self.patient_user
        )

        response = self.client.post(
            "/api/payments/",
            {
                "invoice_id": self.invoice.id,
                "amount": "500.00",
                "payment_method": "ESEWA",
                "transaction_reference": "fake",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
