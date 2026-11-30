import uuid
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.db import transaction
from rest_framework import generics
from rest_framework import status as drf_status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.billing.models import Invoice

from . import esewa
from .models import ESewaTransaction, Payment
from .permissions import CanManagePayments
from .serializers import (
    ESewaInitiateSerializer,
    ESewaVerifySerializer,
    PaymentSerializer,
)
from .services import get_remaining_balance, update_invoice_status


PATIENT_READ_METHODS = {"GET", "HEAD", "OPTIONS"}
PATIENT_PAYMENT_METHODS = PATIENT_READ_METHODS | {"POST"}

ESEWA_ALLOWED_ROLES = {"PATIENT", "ADMIN", "ACCOUNTANT"}


class PaymentListCreateView(generics.ListCreateAPIView):
    serializer_class = PaymentSerializer

    def get_queryset(self):
        queryset = Payment.objects.select_related(
            "invoice",
            "invoice__patient",
        ).all()
        user = self.request.user

        if getattr(user, "role", None) == "PATIENT":
            return queryset.filter(invoice__patient__user=user)

        return queryset

    def get_permissions(self):
        if (
            self.request.method in PATIENT_PAYMENT_METHODS
            and getattr(self.request.user, "role", None) == "PATIENT"
        ):
            return [IsAuthenticated()]

        return [CanManagePayments()]

    def perform_create(self, serializer):
        user = self.request.user
        invoice = serializer.validated_data["invoice"]

        if (
            user.role == "PATIENT"
            and invoice.patient.user_id != user.id
        ):
            raise PermissionDenied(
                "You can only pay your own invoices."
            )

        # eSewa payments must go through the gateway so that the
        # transaction is actually verified before it is recorded.
        if (
            user.role == "PATIENT"
            and serializer.validated_data.get(
                "payment_method"
            ) == "ESEWA"
        ):
            raise ValidationError(
                {
                    "payment_method": (
                        "Use the eSewa payment gateway to "
                        "complete online payments."
                    )
                }
            )

        with transaction.atomic():
            payment = serializer.save()

            update_invoice_status(payment.invoice)


class PaymentDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PaymentSerializer

    def get_queryset(self):
        queryset = Payment.objects.select_related(
            "invoice",
            "invoice__patient",
        ).all()
        user = self.request.user

        if getattr(user, "role", None) == "PATIENT":
            return queryset.filter(invoice__patient__user=user)

        return queryset

    def get_permissions(self):
        if (
            self.request.method in PATIENT_READ_METHODS
            and getattr(self.request.user, "role", None) == "PATIENT"
        ):
            return [IsAuthenticated()]

        return [CanManagePayments()]

    def perform_update(self, serializer):
        with transaction.atomic():
            payment = serializer.save()

            update_invoice_status(payment.invoice)

    def perform_destroy(self, instance):
        invoice = instance.invoice

        with transaction.atomic():
            instance.delete()

            update_invoice_status(invoice)


class ESewaInitiateView(APIView):
    """Create a pending eSewa transaction and return its signed form."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        user = request.user

        if getattr(user, "role", None) not in ESEWA_ALLOWED_ROLES:
            raise PermissionDenied(
                "You are not allowed to initiate payments."
            )

        serializer = ESewaInitiateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        invoice = serializer.validated_data["invoice"]

        if (
            user.role == "PATIENT"
            and invoice.patient.user_id != user.id
        ):
            raise PermissionDenied(
                "You can only pay your own invoices."
            )

        if invoice.status == "CANCELLED":
            return Response(
                {"detail": "This invoice has been cancelled."},
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        if invoice.status == "PAID":
            return Response(
                {"detail": "This invoice has already been paid."},
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        remaining_balance = get_remaining_balance(invoice)

        if remaining_balance <= 0:
            return Response(
                {"detail": "This invoice has no outstanding balance."},
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        amount = serializer.validated_data.get("amount")

        if amount is None:
            amount = remaining_balance

        if amount > remaining_balance:
            return Response(
                {
                    "amount": [
                        "Payment amount cannot exceed the "
                        "remaining invoice balance."
                    ]
                },
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        esewa_transaction = ESewaTransaction.objects.create(
            invoice=invoice,
            amount=amount,
            transaction_uuid=f"HMS-{invoice.id}-{uuid.uuid4().hex}",
            initiated_by=user,
        )

        fields = esewa.build_payment_form(esewa_transaction)

        return Response(
            {
                "payment_url": settings.ESEWA_PAYMENT_URL,
                "fields": fields,
                "transaction_uuid": (
                    esewa_transaction.transaction_uuid
                ),
                "amount": esewa.format_amount(amount),
                "environment": settings.ESEWA_ENVIRONMENT,
            },
            status=drf_status.HTTP_201_CREATED,
        )


class ESewaVerifyView(APIView):
    """Verify an eSewa callback and record the payment once confirmed."""

    permission_classes = [AllowAny]

    # Verification relies on the signed payload, not on a session, so
    # ignore any (possibly expired) Authorization header sent by the SPA.
    authentication_classes = []

    def post(self, request):
        serializer = ESewaVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            payload = esewa.decode_response_data(
                serializer.validated_data["data"]
            )
        except esewa.ESewaError as exc:
            return Response(
                {"detail": str(exc)},
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        if not esewa.verify_response_signature(payload):
            return Response(
                {"detail": "Invalid eSewa signature."},
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        if payload.get("product_code") != settings.ESEWA_PRODUCT_CODE:
            return Response(
                {"detail": "Unexpected eSewa product code."},
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        transaction_uuid = payload.get("transaction_uuid")

        if not transaction_uuid:
            return Response(
                {"detail": "Missing eSewa transaction reference."},
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        esewa_transaction = (
            ESewaTransaction.objects.select_related(
                "invoice",
                "payment",
            )
            .filter(transaction_uuid=transaction_uuid)
            .first()
        )

        if esewa_transaction is None:
            return Response(
                {"detail": "Unknown eSewa transaction."},
                status=drf_status.HTTP_404_NOT_FOUND,
            )

        if (
            esewa_transaction.status == "COMPLETE"
            and esewa_transaction.payment_id
        ):
            return Response(
                self._success_response(
                    esewa_transaction,
                    "This payment has already been verified.",
                )
            )

        if payload.get("status") != "COMPLETE":
            self._mark_failed(
                esewa_transaction,
                {"callback": payload},
            )

            return Response(
                {
                    "detail": (
                        "eSewa did not complete this payment "
                        f"(status: {payload.get('status')})."
                    )
                },
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        callback_amount = self._parse_amount(
            payload.get("total_amount")
        )

        if callback_amount != esewa_transaction.amount:
            return Response(
                {
                    "detail": (
                        "The paid amount does not match this "
                        "invoice transaction."
                    )
                },
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        try:
            status_payload = esewa.fetch_transaction_status(
                transaction_uuid,
                esewa_transaction.amount,
            )
        except esewa.ESewaError as exc:
            return Response(
                {"detail": str(exc)},
                status=drf_status.HTTP_502_BAD_GATEWAY,
            )

        if status_payload.get("status") != "COMPLETE":
            self._mark_failed(
                esewa_transaction,
                {
                    "callback": payload,
                    "status": status_payload,
                },
            )

            return Response(
                {
                    "detail": (
                        "eSewa has not confirmed this payment yet."
                    )
                },
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        confirmed_amount = self._parse_amount(
            status_payload.get("total_amount")
        )

        if confirmed_amount != esewa_transaction.amount:
            return Response(
                {
                    "detail": (
                        "eSewa confirmed a different amount than "
                        "the invoice transaction."
                    )
                },
                status=drf_status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            esewa_transaction = (
                ESewaTransaction.objects.select_for_update()
                .select_related("invoice")
                .get(pk=esewa_transaction.pk)
            )

            if (
                esewa_transaction.status == "COMPLETE"
                and esewa_transaction.payment_id
            ):
                return Response(
                    self._success_response(
                        esewa_transaction,
                        "This payment has already been verified.",
                    )
                )

            invoice = Invoice.objects.select_for_update().get(
                pk=esewa_transaction.invoice_id
            )

            transaction_reference = (
                payload.get("transaction_code")
                or status_payload.get("ref_id")
                or transaction_uuid
            )

            payment = Payment.objects.create(
                invoice=invoice,
                amount=esewa_transaction.amount,
                payment_method="ESEWA",
                transaction_reference=str(
                    transaction_reference
                )[:100],
            )

            esewa_transaction.status = "COMPLETE"
            esewa_transaction.esewa_transaction_code = str(
                payload.get("transaction_code") or ""
            )[:100]
            esewa_transaction.esewa_reference_id = str(
                status_payload.get("ref_id") or ""
            )[:100]
            esewa_transaction.response_payload = {
                "callback": payload,
                "status": status_payload,
            }
            esewa_transaction.payment = payment
            esewa_transaction.save()

            update_invoice_status(invoice)

        return Response(
            self._success_response(
                esewa_transaction,
                "eSewa payment verified successfully.",
                invoice=invoice,
            )
        )

    def _parse_amount(self, value):
        try:
            cleaned = str(value).replace(",", "").strip()
            return Decimal(cleaned).quantize(
                Decimal("0.01")
            )
        except (InvalidOperation, TypeError, ValueError):
            return None

    def _mark_failed(self, esewa_transaction, response_payload):
        esewa_transaction.status = "FAILED"
        esewa_transaction.response_payload = response_payload
        esewa_transaction.save(
            update_fields=[
                "status",
                "response_payload",
                "updated_at",
            ]
        )

    def _success_response(
        self,
        esewa_transaction,
        detail,
        invoice=None,
    ):
        invoice = invoice or esewa_transaction.invoice

        return {
            "detail": detail,
            "transaction_uuid": (
                esewa_transaction.transaction_uuid
            ),
            "transaction_code": (
                esewa_transaction.esewa_transaction_code
            ),
            "amount": esewa.format_amount(
                esewa_transaction.amount
            ),
            "payment_id": esewa_transaction.payment_id,
            "invoice_id": invoice.id,
            "invoice_number": invoice.invoice_number,
            "invoice_status": invoice.status,
            "remaining_balance": str(
                get_remaining_balance(invoice)
            ),
        }
