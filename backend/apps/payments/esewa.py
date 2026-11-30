"""Helpers for the eSewa ePay v2 payment gateway.

The flow implemented here is:

1. The backend builds a signed payment form for a pending transaction.
2. The browser posts that form to eSewa.
3. eSewa redirects back to the frontend with a signed, base64 encoded
   ``data`` query parameter.
4. The backend verifies the signature, checks the transaction status with
   eSewa and only then records a :class:`~apps.payments.models.Payment`.
"""

import base64
import binascii
import hashlib
import hmac
import json
import logging
import urllib.error
import urllib.parse
import urllib.request
from decimal import Decimal

from django.conf import settings

logger = logging.getLogger(__name__)


class ESewaError(Exception):
    """Raised when an eSewa request or response cannot be trusted."""


def format_amount(amount):
    """Return an amount in the two decimal places eSewa expects."""

    return f"{Decimal(amount):.2f}"


def generate_signature(message):
    """Return the base64 encoded HMAC-SHA256 signature for ``message``."""

    digest = hmac.new(
        settings.ESEWA_SECRET_KEY.encode("utf-8"),
        message.encode("utf-8"),
        hashlib.sha256,
    ).digest()

    return base64.b64encode(digest).decode("utf-8")


def build_signed_message(fields, signed_field_names):
    """Build the comma separated message eSewa signs."""

    names = [
        name.strip()
        for name in signed_field_names.split(",")
        if name.strip()
    ]

    return ",".join(
        f"{name}={fields[name]}"
        for name in names
    )


def build_payment_form(transaction):
    """Build the signed form fields for a pending eSewa transaction."""

    amount = format_amount(transaction.amount)

    fields = {
        "amount": amount,
        "tax_amount": "0",
        "total_amount": amount,
        "transaction_uuid": transaction.transaction_uuid,
        "product_code": settings.ESEWA_PRODUCT_CODE,
        "product_service_charge": "0",
        "product_delivery_charge": "0",
        "success_url": settings.ESEWA_SUCCESS_URL,
        "failure_url": settings.ESEWA_FAILURE_URL,
        "signed_field_names": (
            "total_amount,transaction_uuid,product_code"
        ),
    }

    fields["signature"] = generate_signature(
        build_signed_message(
            fields,
            fields["signed_field_names"],
        )
    )

    return fields


def decode_response_data(data):
    """Decode the base64 ``data`` parameter sent back by eSewa."""

    if not data:
        raise ESewaError("Missing eSewa response data.")

    cleaned = urllib.parse.unquote(str(data)).replace(" ", "+")

    # Base64 payloads are often sent without padding.
    padding = "=" * (-len(cleaned) % 4)

    try:
        try:
            decoded = base64.b64decode(
                cleaned + padding,
                validate=True,
            )
        except binascii.Error:
            decoded = base64.urlsafe_b64decode(cleaned + padding)

        payload = json.loads(decoded.decode("utf-8"))
    except (
        ValueError,
        binascii.Error,
        UnicodeDecodeError,
        json.JSONDecodeError,
    ) as exc:
        raise ESewaError("Invalid eSewa response data.") from exc

    if not isinstance(payload, dict):
        raise ESewaError("Invalid eSewa response data.")

    return payload


def verify_response_signature(payload):
    """Return ``True`` when the signed eSewa response is authentic."""

    signed_field_names = payload.get("signed_field_names")
    signature = payload.get("signature")

    if not signed_field_names or not signature:
        return False

    names = [
        name.strip()
        for name in signed_field_names.split(",")
        if name.strip()
    ]

    # These fields drive the payment decision, so they must be signed.
    required_fields = {
        "transaction_uuid",
        "total_amount",
        "status",
        "product_code",
    }

    if not required_fields.issubset(set(names)):
        return False

    if any(name not in payload for name in names):
        return False

    expected_signature = generate_signature(
        build_signed_message(payload, signed_field_names)
    )

    return hmac.compare_digest(
        expected_signature,
        str(signature),
    )


def fetch_transaction_status(transaction_uuid, total_amount):
    """Ask eSewa for the authoritative status of a transaction."""

    query = urllib.parse.urlencode(
        {
            "product_code": settings.ESEWA_PRODUCT_CODE,
            "total_amount": format_amount(total_amount),
            "transaction_uuid": transaction_uuid,
        }
    )

    url = f"{settings.ESEWA_STATUS_URL}?{query}"

    request = urllib.request.Request(
        url,
        headers={"Accept": "application/json"},
    )

    try:
        with urllib.request.urlopen(
            request,
            timeout=settings.ESEWA_HTTP_TIMEOUT,
        ) as response:
            body = response.read().decode("utf-8")
    except (urllib.error.URLError, OSError) as exc:
        logger.warning(
            "eSewa status check failed for %s: %s",
            transaction_uuid,
            exc,
        )
        raise ESewaError(
            "Unable to verify the payment with eSewa. "
            "Please try again."
        ) from exc

    try:
        return json.loads(body)
    except json.JSONDecodeError as exc:
        raise ESewaError(
            "eSewa returned an invalid status response."
        ) from exc
