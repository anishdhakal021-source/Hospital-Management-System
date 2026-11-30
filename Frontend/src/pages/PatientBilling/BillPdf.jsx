import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CreditCard, Printer, Stethoscope } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import {
  getInvoice,
  getInvoiceItems,
} from "../../services/billingService";
import { getPayments } from "../../services/paymentService";

const formatAmount = (value) =>
  `Rs. ${Number(value || 0).toFixed(2)}`;

const BillPdf = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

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

  const { data: invoiceItems } = useQuery({
    queryKey: ["invoice-items"],
    queryFn: getInvoiceItems,
  });

  const { data: payments } = useQuery({
    queryKey: ["my-payments"],
    queryFn: getPayments,
  });

  const items = Array.isArray(invoiceItems)
    ? invoiceItems.filter((item) => item.invoice === Number(id))
    : [];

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

  const patientName =
    `${user?.first_name || ""} ${user?.last_name || ""}`.trim() ||
    user?.username ||
    "Patient";

  if (isLoading) {
    return (
      <div className="flex min-h-75 items-center justify-center">
        <p className="text-slate-500">Loading your bill...</p>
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
    <div className="space-y-6">
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }

          .print-bill,
          .print-bill * {
            visibility: visible !important;
          }

          .print-bill {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            max-width: none;
            margin: 0;
            padding: 0;
            border: 0;
            box-shadow: none;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Actions */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => navigate("/my-bills")}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft size={17} />
          Back to Bills
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900"
        >
          <Printer size={17} />
          Print / Save as PDF
        </button>

        {balance > 0 && invoice.status !== "CANCELLED" && (
          <button
            type="button"
            onClick={() => navigate(`/my-bills/${id}/pay`)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <CreditCard size={17} />
            Pay Now
          </button>
        )}
      </div>

      {/* Bill document */}
      <div className="print-bill mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm sm:p-8">
        {/* Document header */}
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600 text-white">
              <Stethoscope size={24} />
            </div>

            <div>
              <h2 className="text-xl font-black tracking-tight">
                HMS
              </h2>

              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Hospital Management System
              </p>
            </div>
          </div>

          <div className="sm:text-right">
            <h1 className="text-2xl font-bold">BILL</h1>

            <p className="mt-1 text-sm text-slate-600">
              {invoice.invoice_number}
            </p>

            <span className="mt-2 inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              {invoice.status.replaceAll("_", " ")}
            </span>
          </div>
        </div>

        {/* Billing details */}
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Billed To
            </p>

            <p className="mt-2 font-semibold">{patientName}</p>

            <p className="text-sm text-slate-600">
              {user?.username}
            </p>
          </div>

          <div className="sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Issued Date
            </p>

            <p className="mt-2 text-sm font-medium">
              {invoice.issued_at
                ? new Date(invoice.issued_at).toLocaleDateString()
                : "-"}
            </p>

            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Due Date
            </p>

            <p className="mt-1 text-sm font-medium">
              {invoice.due_date || "-"}
            </p>
          </div>
        </div>

        {/* Items */}
        <div className="mt-8 overflow-hidden rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                  Description
                </th>

                <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                  Qty
                </th>

                <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                  Unit Price (Rs.)
                </th>

                <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                  Amount (Rs.)
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan="4"
                    className="px-4 py-6 text-center text-sm text-slate-500"
                  >
                    No items on this bill.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 text-sm font-medium">
                      {item.description}
                    </td>

                    <td className="px-4 py-3 text-right text-sm">
                      {item.quantity}
                    </td>

                    <td className="px-4 py-3 text-right text-sm">
                      {formatAmount(item.unit_price)}
                    </td>

                    <td className="px-4 py-3 text-right text-sm">
                      {formatAmount(item.subtotal)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-6 flex justify-end">
          <div className="w-full max-w-xs space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-medium">
                {formatAmount(invoice.total_amount)}
              </span>
            </div>

            <div className="flex justify-between text-sm">
              <span className="text-slate-600">Paid</span>
              <span className="font-medium">{formatAmount(paid)}</span>
            </div>

            <div className="flex justify-between border-t border-slate-300 pt-3 text-base font-bold">
              <span>Balance Due</span>
              <span>{formatAmount(balance > 0 ? balance : 0)}</span>
            </div>
          </div>
        </div>

        {/* Payment history */}
        {paymentList.length > 0 && (
          <div className="mt-8">
            <h3 className="text-sm font-semibold">Payment History</h3>

            <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-slate-500">
                      Date
                    </th>

                    <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-slate-500">
                      Method
                    </th>

                    <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-slate-500">
                      Reference
                    </th>

                    <th className="px-4 py-2 text-right text-xs font-semibold uppercase text-slate-500">
                      Amount (Rs.)
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200">
                  {paymentList.map((payment) => (
                    <tr key={payment.id}>
                      <td className="px-4 py-2 text-sm">
                        {new Date(
                          payment.paid_at
                        ).toLocaleDateString()}
                      </td>

                      <td className="px-4 py-2 text-sm">
                        {payment.payment_method.replaceAll("_", " ")}
                      </td>

                      <td className="px-4 py-2 text-sm">
                        {payment.transaction_reference || "-"}
                      </td>

                      <td className="px-4 py-2 text-right text-sm">
                        {formatAmount(payment.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="mt-10 border-t border-slate-200 pt-6 text-center text-xs text-slate-500">
          <p>
            Thank you for choosing HMS Hospital Management System.
          </p>

          <p className="mt-1">
            This is a computer-generated bill.
          </p>
        </div>
      </div>
    </div>
  );
};

export default BillPdf;
