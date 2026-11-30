import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Receipt,
  XCircle,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

import { verifyESewaPayment } from "../../services/paymentService";

const formatAmount = (value) =>
  `Rs. ${Number(value || 0).toFixed(2)}`;

const getCallbackData = () => {
  const params = new URLSearchParams(window.location.search);
  const data = params.get("data") || "";

  // eSewa returns a base64 payload. URLSearchParams turns any "+"
  // into a space, so restore it before sending the data to the API.
  return data.replace(/ /g, "+");
};

const formatError = (error, fallback) => {
  const data = error?.response?.data;

  if (data && typeof data === "object") {
    return data.detail || fallback;
  }

  return data || fallback;
};

const ESewaCallback = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const isSuccessRoute = location.pathname.endsWith("/success");
  const callbackData = getCallbackData();

  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const hasVerified = useRef(false);

  const verifyMutation = useMutation({
    mutationFn: verifyESewaPayment,

    onSuccess: (response) => {
      setResult(response);

      queryClient.invalidateQueries({
        queryKey: ["my-invoices"],
      });

      queryClient.invalidateQueries({
        queryKey: ["my-payments"],
      });

      queryClient.invalidateQueries({
        queryKey: ["invoice"],
      });
    },

    onError: (mutationError) => {
      setError(
        formatError(
          mutationError,
          "We could not verify this eSewa payment."
        )
      );
    },
  });

  const { mutate: verifyPayment } = verifyMutation;

  useEffect(() => {
    if (!isSuccessRoute || hasVerified.current) {
      return;
    }

    if (!callbackData) {
      return;
    }

    hasVerified.current = true;

    verifyPayment(callbackData);
  }, [callbackData, isSuccessRoute, verifyPayment]);

  const verificationError =
    error ||
    (!callbackData
      ? "eSewa did not return payment details."
      : "");

  const retryVerification = () => {
    if (!callbackData) {
      return;
    }

    setError("");
    verifyPayment(callbackData);
  };

  const renderSuccess = () => {
    if (verifyMutation.isPending) {
      return (
        <div className="text-center">
          <Loader2
            size={44}
            className="mx-auto animate-spin text-emerald-600"
          />

          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Verifying your payment
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Please wait while we confirm the transaction with eSewa.
          </p>
        </div>
      );
    }

    if (verificationError) {
      return (
        <div className="text-center">
          <XCircle size={44} className="mx-auto text-red-500" />

          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Payment not verified
          </h1>

          <p className="mt-2 text-sm text-slate-600">
            {verificationError}
          </p>

          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            {callbackData && (
              <button
                type="button"
                onClick={retryVerification}
                className="rounded-lg bg-slate-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-900"
              >
                Try Again
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate("/my-bills")}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Back to My Bills
            </button>
          </div>
        </div>
      );
    }

    if (!result) {
      return (
        <div className="text-center">
          <Loader2
            size={44}
            className="mx-auto animate-spin text-emerald-600"
          />

          <p className="mt-4 text-sm text-slate-500">
            Preparing your payment result...
          </p>
        </div>
      );
    }

    return (
      <div className="text-center">
        <CheckCircle2
          size={44}
          className="mx-auto text-emerald-600"
        />

        <h1 className="mt-4 text-xl font-bold text-slate-900">
          Payment successful
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          {result.detail}
        </p>

        <div className="mt-6 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-5 text-left text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Amount paid</span>
            <span className="font-semibold text-slate-900">
              {formatAmount(result.amount)}
            </span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Invoice</span>
            <span className="font-medium text-slate-900">
              {result.invoice_number}
            </span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Transaction code</span>
            <span className="break-all font-medium text-slate-900">
              {result.transaction_code || "-"}
            </span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-slate-500">Remaining balance</span>
            <span className="font-semibold text-slate-900">
              {formatAmount(result.remaining_balance)}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() =>
              navigate(`/my-bills/${result.invoice_id}`)
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Receipt size={17} />
            View Bill
          </button>

          <button
            type="button"
            onClick={() => navigate("/my-bills")}
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            All Bills
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center justify-center gap-2 text-slate-700">
          <Receipt size={20} className="text-emerald-600" />
          <span className="text-sm font-semibold uppercase tracking-wide">
            HMS Billing
          </span>
        </div>

        {isSuccessRoute ? (
          renderSuccess()
        ) : (
          <div className="text-center">
            <XCircle size={44} className="mx-auto text-amber-500" />

            <h1 className="mt-4 text-xl font-bold text-slate-900">
              Payment cancelled
            </h1>

            <p className="mt-2 text-sm text-slate-600">
              The eSewa payment was cancelled or could not be
              completed. No amount has been charged to your bill.
            </p>

            <button
              type="button"
              onClick={() => navigate("/my-bills")}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-slate-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-900"
            >
              <ArrowLeft size={17} />
              Back to My Bills
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ESewaCallback;
