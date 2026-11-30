from django.contrib import admin

from .models import ESewaTransaction, Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        "invoice",
        "amount",
        "payment_method",
        "transaction_reference",
        "paid_at",
    )
    list_filter = ("payment_method",)
    search_fields = (
        "invoice__invoice_number",
        "transaction_reference",
    )


@admin.register(ESewaTransaction)
class ESewaTransactionAdmin(admin.ModelAdmin):
    list_display = (
        "transaction_uuid",
        "invoice",
        "amount",
        "status",
        "esewa_reference_id",
        "created_at",
    )
    list_filter = ("status",)
    search_fields = (
        "transaction_uuid",
        "invoice__invoice_number",
        "esewa_transaction_code",
        "esewa_reference_id",
    )
    readonly_fields = (
        "transaction_uuid",
        "response_payload",
        "created_at",
        "updated_at",
    )
