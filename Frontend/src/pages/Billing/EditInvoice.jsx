import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";

import { getInvoice, updateInvoice } from "../../services/billingService";

const EditInvoice = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState(null);

  const [formError, setFormError] = useState("");

  const {
    data: invoice,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["invoice", id],
    queryFn: () => getInvoice(id),
    enabled: Boolean(id),
  });

  const values = formData ?? {
    invoice_number: invoice?.invoice_number || "",
    status: invoice?.status || "UNPAID",
    due_date: invoice?.due_date || "",
  };

  const updateMutation = useMutation({
    mutationFn: (data) => updateInvoice(id, data),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["invoice", id],
      });

      queryClient.invalidateQueries({
        queryKey: ["invoices"],
      });

      navigate(`/billing/${id}`);
    },

    onError: (error) => {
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

        setFormError(messages || "Failed to update invoice.");
        return;
      }

      setFormError(data || "Failed to update invoice.");
    },
  });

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

    if (!values.invoice_number.trim()) {
      setFormError("Invoice number is required.");
      return;
    }

    updateMutation.mutate({
      invoice_number: values.invoice_number.trim(),
      status: values.status,
      due_date: values.due_date || null,
    });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-75 items-center justify-center">
        <p className="text-slate-500">Loading invoice...</p>
      </div>
    );
  }

  if (isError || !invoice) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6">
        <p className="text-red-700">Failed to load invoice.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => navigate(`/billing/${id}`)}
          className="rounded-lg border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft size={20} />
        </button>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Edit Invoice
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Update invoice {invoice.invoice_number}.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-6">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {formError}
            </div>
          )}

          {/* Patient */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Patient
            </label>

            <input
              type="text"
              value={`Patient #${invoice.patient_id}`}
              disabled
              className="w-full rounded-lg border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm text-slate-600"
            />
          </div>

          {/* Invoice Number */}
          <div>
            <label
              htmlFor="invoice_number"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Invoice Number
            </label>

            <input
              id="invoice_number"
              name="invoice_number"
              type="text"
              value={values.invoice_number}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          {/* Status */}
          <div>
            <label
              htmlFor="status"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Status
            </label>

            <select
              id="status"
              name="status"
              value={values.status}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            >
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PAID">Paid</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          {/* Due Date */}
          <div>
            <label
              htmlFor="due_date"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Due Date
            </label>

            <input
              id="due_date"
              name="due_date"
              type="date"
              value={values.due_date}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-5">
            <button
              type="button"
              onClick={() => navigate(`/billing/${id}`)}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save size={17} />

              {updateMutation.isPending
                ? "Saving..."
                : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditInvoice;
