from decimal import Decimal

from django.db.models import Sum

from .models import Payment


def get_amount_paid(invoice):
    """Return the total amount paid against an invoice."""

    total = invoice.payments.aggregate(
        total=Sum("amount")
    )["total"]

    return total or Decimal("0.00")


def get_remaining_balance(invoice):
    """Return the outstanding balance for an invoice."""

    return invoice.total_amount - get_amount_paid(invoice)


def update_invoice_status(invoice):
    """Recalculate and persist the invoice status from its payments."""

    if invoice.status == "CANCELLED":
        return invoice

    paid_amount = get_amount_paid(invoice)

    if paid_amount <= 0:
        status = "UNPAID"
    elif paid_amount < invoice.total_amount:
        status = "PARTIALLY_PAID"
    else:
        status = "PAID"

    if invoice.status != status:
        invoice.status = status

        invoice.save(
            update_fields=["status", "updated_at"]
        )

    return invoice
