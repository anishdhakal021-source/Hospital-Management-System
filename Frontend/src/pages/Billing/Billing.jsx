import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Receipt } from "lucide-react";

import { deleteInvoice, getInvoices } from "../../services/billingService";
import { getPatients } from "../../services/patientService";
import { useAuth } from "../../context/AuthContext";

const getPatientName = (patient) => {
  const fullName = `${patient.first_name || ""} ${
    patient.last_name || ""
  }`.trim();

  return fullName || patient.username;
};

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

const Billing = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const canManageInvoices =
    user?.role === "ADMIN" || user?.role === "ACCOUNTANT";

  const {
    data: invoices,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["invoices"],
    queryFn: getInvoices,
  });

  const { data: patients } = useQuery({
    queryKey: ["patients"],
    queryFn: getPatients,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteInvoice,

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["invoices"],
      });
    },
  });

  const patientList = Array.isArray(patients)
    ? patients
    : patients?.results || [];

  const patientNames = Object.fromEntries(
    patientList.map((patient) => [patient.id, getPatientName(patient)])
  );

  const invoiceList = Array.isArray(invoices)
    ? invoices
    : invoices?.results || [];

  const handleDelete = (invoice) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete invoice "${invoice.invoice_number}"?`
    );

    if (!confirmed) {
      return;
    }

    deleteMutation.mutate(invoice.id);
  };

  if (isLoading) {
    return (
      <div className="flex min-h-75 items-center justify-center">
        <p className="text-slate-500">Loading invoices...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6">
        <p className="text-red-700">
          {error?.response?.data?.detail || "Failed to load invoices."}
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
            <h1 className="text-2xl font-bold text-slate-900">Billing</h1>

            <p className="text-sm text-slate-500">
              Manage patient invoices.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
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

          {canManageInvoices && (
            <button
              type="button"
              onClick={() => navigate("/billing/new")}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              New Invoice
            </button>
          )}
        </div>
      </div>

      {deleteMutation.isError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {deleteMutation.error?.response?.data?.detail ||
            "This invoice could not be deleted."}
        </div>
      )}

      {/* Empty State */}
      {invoiceList.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Receipt size={40} className="mx-auto text-slate-400" />

          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            No invoices found
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            There are no invoices available yet.
          </p>
        </div>
      ) : (
        /* Invoice Table */
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Invoice
                  </th>

                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Patient
                  </th>

                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Total Amount (Rs.)
                  </th>

                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Status
                  </th>

                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Due Date
                  </th>

                  <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {invoiceList.map((invoice) => (
                  <tr
                    key={invoice.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-slate-900">
                      {invoice.invoice_number}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-700">
                      {patientNames[invoice.patient_id] ||
                        `Patient #${invoice.patient_id}`}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-700">
                      {`Rs. ${Number(invoice.total_amount).toFixed(2)}`}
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

                    <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-700">
                      {invoice.due_date || "-"}
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 text-right">
                      <div className="flex justify-end gap-4">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/billing/${invoice.id}`)
                          }
                          className="text-sm font-medium text-emerald-600 hover:text-emerald-800"
                        >
                          View
                        </button>

                        {canManageInvoices && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                navigate(
                                  `/billing/${invoice.id}/edit`
                                )
                              }
                              className="text-sm font-medium text-blue-600 hover:text-blue-800"
                            >
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(invoice)}
                              disabled={deleteMutation.isPending}
                              className="text-sm font-medium text-red-600 hover:text-red-800 disabled:opacity-50"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default Billing;
