import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, Save } from "lucide-react";

import { createInvoice } from "../../services/billingService";
import { getPatients } from "../../services/patientService";

const getPatientName = (patient) => {
  const fullName = `${patient.first_name || ""} ${
    patient.last_name || ""
  }`.trim();

  return fullName || patient.username;
};

const CreateInvoice = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    patient_id: "",
    invoice_number: "",
    status: "UNPAID",
    due_date: "",
  });

  const [formError, setFormError] = useState("");

  const {
    data: patients,
    isLoading: patientsLoading,
    isError: patientsError,
  } = useQuery({
    queryKey: ["patients"],
    queryFn: getPatients,
  });

  const createMutation = useMutation({
    mutationFn: createInvoice,

    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["invoices"],
      });

      navigate(`/billing/${data.id}`);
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

        setFormError(messages || "Failed to create invoice.");
        return;
      }

      setFormError(data || "Failed to create invoice.");
    },
  });

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setFormError("");

    if (!formData.patient_id) {
      setFormError("Please select a patient.");
      return;
    }

    if (!formData.invoice_number.trim()) {
      setFormError("Invoice number is required.");
      return;
    }

    createMutation.mutate({
      patient_id: Number(formData.patient_id),
      invoice_number: formData.invoice_number.trim(),
      status: formData.status,
      due_date: formData.due_date || null,
    });
  };

  const patientList = Array.isArray(patients)
    ? patients
    : patients?.results || [];

  if (patientsLoading) {
    return (
      <div className="flex min-h-75 items-center justify-center">
        <p className="text-slate-500">Loading invoice form...</p>
      </div>
    );
  }

  if (patientsError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6">
        <p className="text-red-700">Failed to load patients.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => navigate("/billing")}
          className="rounded-lg border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft size={20} />
        </button>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            New Invoice
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Create an invoice for a patient.
          </p>
        </div>
      </div>

      {formError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <div className="flex items-start gap-3 text-red-700">
            <AlertCircle
              size={20}
              className="mt-0.5 shrink-0"
            />

            <p className="text-sm">{formError}</p>
          </div>
        </div>
      )}

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {/* Patient */}
        <div>
          <label
            htmlFor="patient_id"
            className="mb-2 block text-sm font-medium text-slate-700"
          >
            Patient
          </label>

          <select
            id="patient_id"
            name="patient_id"
            value={formData.patient_id}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
          >
            <option value="">Select patient</option>

            {patientList.map((patient) => (
              <option key={patient.id} value={patient.id}>
                {getPatientName(patient)}
              </option>
            ))}
          </select>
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
            value={formData.invoice_number}
            onChange={handleChange}
            placeholder="e.g. INV-1001"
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
            value={formData.status}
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
            value={formData.due_date}
            onChange={handleChange}
            className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
          />
        </div>

        {/* Submit */}
        <div className="flex justify-end gap-3 border-t border-slate-200 pt-5">
          <button
            type="button"
            onClick={() => navigate("/billing")}
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={createMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save size={17} />

            {createMutation.isPending
              ? "Creating..."
              : "Create Invoice"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateInvoice;
