import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, Plus, RefreshCw } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import {
  deleteInvoice,
  deleteInvoiceItem,
  getInvoice,
  getInvoiceItems,
} from "../../services/billingService";
import { getPatients } from "../../services/patientService";

const getPatientName = (patient) => {
  const fullName = `${patient.first_name || ""} ${
    patient.last_name || ""
  }`.trim();

  return fullName || patient.username;
};

const InvoiceDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const canManageInvoices =
    user?.role === "ADMIN" || user?.role === "ACCOUNTANT";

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

  const { data: patients } = useQuery({
    queryKey: ["patients"],
    queryFn: getPatients,
  });

  const {
    data: invoiceItems,
    isLoading: isItemsLoading,
    isError: isItemsError,
  } = useQuery({
    queryKey: ["invoice-items"],
    queryFn: getInvoiceItems,
  });

  const deleteItemMutation = useMutation({
    mutationFn: deleteInvoiceItem,

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["invoice-items"],
      });

      queryClient.invalidateQueries({
        queryKey: ["invoices"],
      });

      queryClient.invalidateQueries({
        queryKey: ["invoice", id],
      });
    },
  });

  const deleteInvoiceMutation = useMutation({
    mutationFn: deleteInvoice,

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["invoices"],
      });

      navigate("/billing");
    },
  });

  const patientList = Array.isArray(patients)
    ? patients
    : patients?.results || [];

  const patient = patientList.find(
    (item) => item.id === invoice?.patient_id
  );

  const items = Array.isArray(invoiceItems)
    ? invoiceItems.filter((item) => item.invoice === Number(id))
    : [];

  if (isLoading) {
    return (
      <div className="flex min-h-75 items-center justify-center">
        <p className="text-slate-500">Loading invoice...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6">
        <div className="flex items-center gap-3 text-red-700">
          <AlertCircle size={20} />

          <p>
            {error?.response?.data?.detail || "Failed to load invoice."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
        >
          <RefreshCw
            size={16}
            className={isFetching ? "animate-spin" : ""}
          />
          Try Again
        </button>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <p className="text-slate-500">Invoice not found.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate("/billing")}
          className="rounded-lg border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50"
          aria-label="Back to billing"
        >
          <ArrowLeft size={20} />
        </button>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">Invoice</h1>

          <p className="mt-1 text-sm text-slate-500">
            {invoice.invoice_number}
          </p>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {canManageInvoices && (
            <button
              type="button"
              onClick={() => navigate(`/billing/${id}/items/new`)}
              className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
            >
              <Plus size={16} />
              Add Item
            </button>
          )}

          {canManageInvoices && (
            <button
              type="button"
              onClick={() => navigate(`/billing/${id}/edit`)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Edit
            </button>
          )}

          {canManageInvoices && (
            <button
              type="button"
              onClick={() => {
                const confirmed = window.confirm(
                  "Are you sure you want to delete this invoice?"
                );

                if (confirmed) {
                  deleteInvoiceMutation.mutate(Number(id));
                }
              }}
              disabled={deleteInvoiceMutation.isPending}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleteInvoiceMutation.isPending
                ? "Deleting..."
                : "Delete"}
            </button>
          )}
        </div>
      </div>

      {/* Invoice Information */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-slate-900">
          Invoice Information
        </h2>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-sm text-slate-500">Patient</p>
            <p className="mt-1 font-medium text-slate-900">
              {patient
                ? getPatientName(patient)
                : `Patient #${invoice.patient_id}`}
            </p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Invoice Number</p>
            <p className="mt-1 font-medium text-slate-900">
              {invoice.invoice_number}
            </p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Status</p>
            <p className="mt-1 font-medium text-slate-900">
              {invoice.status.replaceAll("_", " ")}
            </p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Issued At</p>
            <p className="mt-1 font-medium text-slate-900">
              {invoice.issued_at
                ? new Date(invoice.issued_at).toLocaleString()
                : "-"}
            </p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Due Date</p>
            <p className="mt-1 font-medium text-slate-900">
              {invoice.due_date || "-"}
            </p>
          </div>

          <div>
            <p className="text-sm text-slate-500">Total Amount (Rs.)</p>
            <p className="mt-1 font-medium text-slate-900">
              {`Rs. ${Number(invoice.total_amount).toFixed(2)}`}
            </p>
          </div>
        </div>
      </div>

      {/* Invoice Items */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-slate-900">Items</h2>

        {isItemsLoading ? (
          <p className="mt-4 text-sm text-slate-500">Loading items...</p>
        ) : isItemsError ? (
          <p className="mt-4 text-sm text-red-600">
            Failed to load invoice items.
          </p>
        ) : items.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No items added to this invoice.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Description
                  </th>

                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Quantity
                  </th>

                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Unit Price (Rs.)
                  </th>

                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">
                    Subtotal (Rs.)
                  </th>

                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 text-sm text-slate-900">
                      {item.description}
                    </td>

                    <td className="px-4 py-3 text-sm text-slate-700">
                      {item.quantity}
                    </td>

                    <td className="px-4 py-3 text-sm text-slate-700">
                      {`Rs. ${Number(item.unit_price).toFixed(2)}`}
                    </td>

                    <td className="px-4 py-3 text-sm text-slate-700">
                      {`Rs. ${Number(item.subtotal).toFixed(2)}`}
                    </td>

                    <td className="px-4 py-3 text-right">
                      {canManageInvoices && (
                        <div className="flex justify-end gap-4">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/billing/${id}/items/${item.id}/edit`
                              )
                            }
                            className="text-sm font-medium text-blue-600 hover:text-blue-800"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              deleteItemMutation.mutate(item.id)
                            }
                            disabled={deleteItemMutation.isPending}
                            className="text-sm font-medium text-red-600 hover:text-red-800 disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default InvoiceDetails;
