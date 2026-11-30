import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CreditCard, Save } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import { getInvoice } from "../../services/billingService";
import {
  createPayment,
  getPayments,
  initiateESewaPayment,
} from "../../services/paymentService";

const formatAmount = (value) =>
  `Rs. ${Number(value || 0).toFixed(2)}`;

const formatApiError = (error, fallback) => {
  const data = error?.response?.data;

  if (data && typeof data === "object") {
    const messages = Object.entries(data)
      .map(([field, message]) => {
        const formattedMessage = Array.isArray(message)
          ? message.join(", ")
          : String(message);

        return `${field}: ${formattedMessage}`;
      })
      .join(" | ");

    return messages || fallback;
  }

  return data || fallback;
};

// eSewa expects a regular form POST from the browser so that the
// customer is redirected to its payment page.
const submitESewaForm = ({ payment_url, fields }) => {
  const form = document.createElement("form");

  form.method = "POST";
  form.action = payment_url;
  form.style.display = "none";

  Object.entries(fields).forEach(([name, value]) => {
    const input = document.createElement("input");

    input.type = "hidden";
    input.name = name;
    input.value = value;

    form.appendChild(input);
  });

  document.body.appendChild(form);
  form.submit();
};

const PayBill = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState(null);
  const [formError, setFormError] = useState("");

  const {
    data: invoice,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["invoice", id],
    queryFn: () => getInvoice(id),
    enabled: Boolean(id),
  });

  const { data: payments } = useQuery({
    queryKey: ["my-payments"],
    queryFn: getPayments,
  });

  const paymentList = Array.isArray(payments)
    ? payments.filter(
        (payment) => payment.invoice_id === Number(id)
      )
    : [];

  const paid = paymentList.reduce(
    (total, payment) => total + Number(payment.amount || 0),
    0
  );

  const balance = Number(invoice?.total_amount || 0) - paid;

  const values = formData ?? {
    amount: balance > 0 ? balance.toFixed(2) : "",
    payment_method: "ESEWA",
    transaction_reference: "",
  };

  const createMutation = useMutation({
    mutationFn: createPayment,

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["my-invoices"],
      });

      queryClient.invalidateQueries({
        queryKey: ["my-payments"],
      });

      queryClient.invalidateQueries({
        queryKey: ["invoice", id],
      });

      navigate(`/my-bills/${id}`);
    },

    onError: (mutationError) => {
      setFormError(
        formatApiError(
          mutationError,
          "Failed to record payment."
        )
      );
    },
  });

  const esewaMutation = useMutation({
    mutationFn: initiateESewaPayment,

    onSuccess: (data) => {
      submitESewaForm(data);
    },

    onError: (mutationError) => {
      setFormError(
        formatApiError(
          mutationError,
          "Failed to start the eSewa payment."
        )
      );
    },
  });

  const isSubmitting =
    createMutation.isPending || esewaMutation.isPending;

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...(previous ?? values),
      [name]: value,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setFormError("");

    const amount = Number(values.amount);

    if (!values.amount || amount <= 0) {
      setFormError("Please enter a valid payment amount.");
      return;
    }

    if (amount > balance) {
      setFormError(
        `Payment amount cannot exceed the balance of ${formatAmount(
          balance
        )}.`
      );
      return;
    }

    if (values.payment_method === "ESEWA") {
      esewaMutation.mutate({
        invoice_id: Number(id),
        amount,
      });
      return;
    }

    createMutation.mutate({
      invoice_id: Number(id),
      amount,
      payment_method: values.payment_method,
      transaction_reference: values.transaction_reference,
    });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-75 items-center justify-center">
        <p className="text-slate-500">Loading bill...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6">
        <p className="text-red-700">
          {error?.response?.data?.detail || "Failed to load your bill."}
        </p>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <p className="text-slate-500">Bill not found.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => navigate(`/my-bills/${id}`)}
          className="rounded-lg border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft size={20} />
        </button>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Pay Bill
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Pay invoice {invoice.invoice_number}.
          </p>
        </div>
      </div>

      {/* Summary */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-slate-900">
          Bill Summary
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-sm text-slate-500">Total Amount</p>
            <p className="mt-1 font-medium text-slate-900">
              {formatAmount(invoice.total_amount)}
            </p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Paid</p>
            <p className="mt-1 font-medium text-slate-900">
              {formatAmount(paid)}
            </p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Amount Due</p>
            <p className="mt-1 font-bold text-emerald-700">
              {formatAmount(balance > 0 ? balance : 0)}
            </p>
          </div>
        </div>
      </div>

      {balance <= 0 || invoice.status === "CANCELLED" ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
          <p className="text-sm text-slate-600">
            {invoice.status === "CANCELLED"
              ? "This bill has been cancelled."
              : "This bill has already been paid."}
          </p>

          <button
            type="button"
            onClick={() => navigate(`/my-bills/${id}`)}
            className="mt-4 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            View Bill
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-6">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {formError}
              </div>
            )}

            {/* Amount */}
            <div>
              <label
                htmlFor="amount"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Amount (Rs.)
              </label>

              <input
                id="amount"
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                max={balance.toFixed(2)}
                value={values.amount}
                onChange={handleChange}
                required
                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            {/* Payment Method */}
            <div>
              <label
                htmlFor="payment_method"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Payment Method
              </label>

              <select
                id="payment_method"
                name="payment_method"
                value={values.payment_method}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              >
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="ONLINE">Online</option>
                <option value="ESEWA">eSewa (Sandbox)</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </div>

            {/* eSewa notice */}
            {values.payment_method === "ESEWA" && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                <p className="font-medium">
                  You will be redirected to eSewa (sandbox).
                </p>

                <p className="mt-1">
                  The payment is only recorded in your bill after
                  eSewa confirms the transaction.
                </p>
              </div>
            )}

            {/* Transaction Reference */}
            {values.payment_method !== "ESEWA" && (
              <div>
                <label
                  htmlFor="transaction_reference"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Transaction Reference (optional)
                </label>

                <input
                  id="transaction_reference"
                  name="transaction_reference"
                  type="text"
                  value={values.transaction_reference}
                  onChange={handleChange}
                  placeholder="e.g. Transaction ID"
                  className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            )}

            <div className="flex justify-end gap-3 border-t border-slate-200 pt-5">
              <button
                type="button"
                onClick={() => navigate(`/my-bills/${id}`)}
                className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <CreditCard size={17} />
                ) : (
                  <Save size={17} />
                )}

                {isSubmitting
                  ? "Processing..."
                  : values.payment_method === "ESEWA"
                    ? "Pay with eSewa"
                    : "Pay Now"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default PayBill;
