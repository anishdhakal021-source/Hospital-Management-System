import { useQuery } from "@tanstack/react-query";
import { Receipt, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { getInvoices } from "../../services/billingService";
import { getPayments } from "../../services/paymentService";

const formatAmount = (value) =>
  `Rs. ${Number(value || 0).toFixed(2)}`;

const getStatusClass = (status) => {
  if (status === "PAID") {
    return "bg-green-100 text-green-700";
  }

  if (status === "PARTIALLY_PAID") {
    return "bg-blue-100 text-blue-700";
  }

  if (status === "CANCELLED") {
    return "bg-slate-100 text-slate-600";
  }

  return "bg-amber-100 text-amber-700";
};

const MyBills = () => {
  const navigate = useNavigate();

  const {
    data: invoices,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["my-invoices"],
    queryFn: getInvoices,
  });

  const { data: payments } = useQuery({
    queryKey: ["my-payments"],
    queryFn: getPayments,
  });

  const invoiceList = Array.isArray(invoices)
    ? invoices
    : invoices?.results || [];

  const paymentList = Array.isArray(payments)
    ? payments
    : payments?.results || [];

  const paidByInvoice = {};

  paymentList.forEach((payment) => {
    const invoiceId = payment.invoice_id;

    paidByInvoice[invoiceId] =
      (paidByInvoice[invoiceId] || 0) +
      Number(payment.amount || 0);
  });

  if (isLoading) {
    return (
      <div className="flex min-h-75 items-center justify-center">
        <p className="text-slate-500">Loading your bills...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6">
        <p className="text-red-700">
          {error?.response?.data?.detail || "Failed to load your bills."}
        </p>

        <button
          type="button"
          onClick={() => refetch()}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
        >
          <RefreshCw size={16} />
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-emerald-50 p-2">
            <Receipt className="h-6 w-6 text-emerald-600" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              My Bills
            </h1>

            <p className="text-sm text-slate-500">
              View and pay your hospital bills.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw
            size={16}
            className={isFetching ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {/* Empty State */}
      {invoiceList.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Receipt size={40} className="mx-auto text-slate-400" />

          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            No bills found
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            You do not have any hospital bills yet.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Invoice
                  </th>

                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Issued
                  </th>

                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Due Date
                  </th>

                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Total (Rs.)
                  </th>

                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Balance (Rs.)
                  </th>

                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Status
                  </th>

                  <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {invoiceList.map((invoice) => {
                  const paid = paidByInvoice[invoice.id] || 0;
                  const balance =
                    Number(invoice.total_amount || 0) - paid;

                  return (
                    <tr
                      key={invoice.id}
                      className="hover:bg-slate-50"
                    >
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-slate-900">
                        {invoice.invoice_number}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-700">
                        {invoice.issued_at
                          ? new Date(
                              invoice.issued_at
                            ).toLocaleDateString()
                          : "-"}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-700">
                        {invoice.due_date || "-"}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-700">
                        {formatAmount(invoice.total_amount)}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-slate-900">
                        {formatAmount(balance > 0 ? balance : 0)}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${getStatusClass(
                            invoice.status
                          )}`}
                        >
                          {invoice.status.replaceAll("_", " ")}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        <div className="flex justify-end gap-4">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/my-bills/${invoice.id}`)
                            }
                            className="text-sm font-medium text-emerald-600 hover:text-emerald-800"
                          >
                            View Bill
                          </button>

                          {balance > 0 &&
                            invoice.status !== "CANCELLED" && (
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(
                                    `/my-bills/${invoice.id}/pay`
                                  )
                                }
                                className="text-sm font-medium text-blue-600 hover:text-blue-800"
                              >
                                Pay Now
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyBills;
