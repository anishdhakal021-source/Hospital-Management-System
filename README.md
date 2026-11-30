# Hospital-Management-System
A Hospital Management System designed to efficiently manage patients, doctors, appointments, medical records,  laboratory services, billing, and other hospital operations through a centralized digital platform.

## Billing and eSewa payments (sandbox)

Patients can open **My Bills** and pay an invoice through eSewa. Selecting
eSewa on the payment page redirects the patient to the eSewa sandbox, and the
bill is only marked paid after eSewa confirms the transaction.

### Payment flow

1. `POST /api/payments/esewa/initiate/` creates a pending
   `ESewaTransaction` and returns a signed eSewa form.
2. The frontend submits that form to the eSewa sandbox.
3. eSewa redirects the browser to `/payment/esewa/success?data=...`.
4. The frontend sends the signed `data` value to
   `POST /api/payments/esewa/verify/`.
5. The backend verifies the HMAC signature, confirms the transaction with
   eSewa's status API, records an `ESEWA` payment, and updates the invoice.

### Configuration

The defaults in `backend/config/settings.py` already point at the eSewa
sandbox (`EPAYTEST`) and use its public test credentials. Override these
environment variables for production:

| Variable | Default |
| --- | --- |
| `ESEWA_ENVIRONMENT` | `sandbox` |
| `ESEWA_PRODUCT_CODE` | `EPAYTEST` |
| `ESEWA_SECRET_KEY` | eSewa's public sandbox test secret |
| `ESEWA_PAYMENT_URL` | `https://rc-epay.esewa.com.np/api/epay/main/v2/form` |
| `ESEWA_STATUS_URL` | `https://rc.esewa.com.np/api/epay/transaction/status/` |
| `FRONTEND_URL` | `http://localhost:5173` |
| `ESEWA_SUCCESS_URL` | `${FRONTEND_URL}/payment/esewa/success` |
| `ESEWA_FAILURE_URL` | `${FRONTEND_URL}/payment/esewa/failure` |

Apply the new migration before running the backend:

```bash
cd backend
python manage.py migrate
```

