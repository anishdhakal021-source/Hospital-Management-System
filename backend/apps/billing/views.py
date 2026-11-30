from decimal import Decimal

from django.db.models import Sum
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from .models import Invoice, InvoiceItem
from .permissions import CanManageInvoices
from .serializers import InvoiceSerializer, InvoiceItemSerializer


PATIENT_READ_METHODS = {"GET", "HEAD", "OPTIONS"}


class InvoiceListCreateView(generics.ListCreateAPIView):
    serializer_class = InvoiceSerializer

    def get_queryset(self):
        queryset = Invoice.objects.select_related("patient").all()
        user = self.request.user

        if getattr(user, "role", None) == "PATIENT":
            return queryset.filter(patient__user=user)

        return queryset

    def get_permissions(self):
        if (
            self.request.method in PATIENT_READ_METHODS
            and getattr(self.request.user, "role", None) == "PATIENT"
        ):
            return [IsAuthenticated()]

        return [CanManageInvoices()]


class InvoiceDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = InvoiceSerializer

    def get_queryset(self):
        queryset = Invoice.objects.select_related("patient").all()
        user = self.request.user

        if getattr(user, "role", None) == "PATIENT":
            return queryset.filter(patient__user=user)

        return queryset

    def get_permissions(self):
        if (
            self.request.method in PATIENT_READ_METHODS
            and getattr(self.request.user, "role", None) == "PATIENT"
        ):
            return [IsAuthenticated()]

        return [CanManageInvoices()]


class InvoiceItemListCreateView(generics.ListCreateAPIView):
    serializer_class = InvoiceItemSerializer

    def get_queryset(self):
        queryset = InvoiceItem.objects.select_related("invoice").all()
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

        return [CanManageInvoices()]


class InvoiceItemDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = InvoiceItemSerializer

    def get_queryset(self):
        queryset = InvoiceItem.objects.select_related("invoice").all()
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

        return [CanManageInvoices()]

    def perform_destroy(self, instance):
        invoice = instance.invoice

        instance.delete()

        total = invoice.items.aggregate(
            total=Sum("subtotal")
        )["total"]

        invoice.total_amount = total or Decimal("0.00")

        invoice.save(
            update_fields=["total_amount", "updated_at"]
        )
