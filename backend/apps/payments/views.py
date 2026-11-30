from django.db import transaction
from rest_framework import generics
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated

from .models import Payment
from .permissions import CanManagePayments
from .serializers import PaymentSerializer


PATIENT_READ_METHODS = {"GET", "HEAD", "OPTIONS"}
PATIENT_PAYMENT_METHODS = PATIENT_READ_METHODS | {"POST"}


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
        invoice = serializer.validated_data["invoice"]

        if (
            self.request.user.role == "PATIENT"
            and invoice.patient.user_id != self.request.user.id
        ):
            raise PermissionDenied(
                "You can only pay your own invoices."
            )

        with transaction.atomic():
            payment = serializer.save()

            self.update_invoice_status(payment.invoice)

    def update_invoice_status(self, invoice):
        paid_amount = sum(
            payment.amount
            for payment in invoice.payments.all()
        )

        if paid_amount == 0:
            new_status = "UNPAID"
        elif paid_amount < invoice.total_amount:
            new_status = "PARTIALLY_PAID"
        else:
            new_status = "PAID"

        if invoice.status != "CANCELLED":
            invoice.status = new_status
            invoice.save(update_fields=["status", "updated_at"])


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

            self.update_invoice_status(payment.invoice)

    def perform_destroy(self, instance):
        invoice = instance.invoice

        with transaction.atomic():
            instance.delete()

            self.update_invoice_status(invoice)

    def update_invoice_status(self, invoice):
        paid_amount = sum(
            payment.amount
            for payment in invoice.payments.all()
        )

        if paid_amount == 0:
            new_status = "UNPAID"
        elif paid_amount < invoice.total_amount:
            new_status = "PARTIALLY_PAID"
        else:
            new_status = "PAID"

        if invoice.status != "CANCELLED":
            invoice.status = new_status
            invoice.save(update_fields=["status", "updated_at"])
