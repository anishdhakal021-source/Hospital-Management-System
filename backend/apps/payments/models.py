from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models

from apps.billing.models import Invoice


class Payment(models.Model):
    PAYMENT_METHOD_CHOICES = [
        ("CASH", "Cash"),
        ("CARD", "Card"),
        ("ONLINE", "Online"),
        ("ESEWA", "eSewa"),
        ("BANK_TRANSFER", "Bank Transfer"),
    ]

    invoice = models.ForeignKey(
        Invoice,
        on_delete=models.PROTECT,
        related_name="payments",
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[
            MinValueValidator(0),
        ],
    )

    payment_method = models.CharField(
        max_length=20,
        choices=PAYMENT_METHOD_CHOICES,
    )

    transaction_reference = models.CharField(
        max_length=100,
        blank=True,
    )

    paid_at = models.DateTimeField(
        auto_now_add=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        ordering = ["-paid_at"]

    def __str__(self):
        return (
            f"{self.invoice.invoice_number} - "
            f"{self.amount} - "
            f"{self.payment_method}"
        )


class ESewaTransaction(models.Model):
    """Tracks a payment attempt made through the eSewa gateway.

    A :class:`Payment` is only created once eSewa confirms the transaction,
    so pending or failed attempts never affect the invoice balance.
    """

    STATUS_CHOICES = [
        ("PENDING", "Pending"),
        ("COMPLETE", "Complete"),
        ("FAILED", "Failed"),
        ("CANCELLED", "Cancelled"),
    ]

    invoice = models.ForeignKey(
        Invoice,
        on_delete=models.PROTECT,
        related_name="esewa_transactions",
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[
            MinValueValidator(0),
        ],
    )

    transaction_uuid = models.CharField(
        max_length=100,
        unique=True,
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default="PENDING",
    )

    esewa_transaction_code = models.CharField(
        max_length=100,
        blank=True,
    )

    esewa_reference_id = models.CharField(
        max_length=100,
        blank=True,
    )

    response_payload = models.JSONField(
        default=dict,
        blank=True,
    )

    payment = models.OneToOneField(
        Payment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="esewa_transaction",
    )

    initiated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="esewa_transactions",
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return (
            f"{self.transaction_uuid} - "
            f"{self.invoice.invoice_number} - "
            f"{self.status}"
        )