import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";

import {
  getInvoiceItem,
  updateInvoiceItem,
} from "../../services/billingService";

const EditInvoiceItem = () => {
  const { id, itemId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState(null);

  const [formError, setFormError] = useState("");

  const {
    data: item,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["invoice-item", itemId],
    queryFn: () => getInvoiceItem(itemId),
    enabled: Boolean(itemId),
  });

  const values = formData ?? {
    description: item?.description || "",
    quantity: item?.quantity ?? "",
    unit_price: item?.unit_price ?? "",
  };

  const updateMutation = useMutation({
    mutationFn: (data) => updateInvoiceItem(itemId, data),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["invoice-items"],
      });

      queryClient.invalidateQueries({
        queryKey: ["invoice-item", itemId],
      });

      queryClient.invalidateQueries({
        queryKey: ["invoice", id],
      });

      queryClient.invalidateQueries({
        queryKey: ["invoices"],
      });

      navigate(`/billing/${id}`);
    },

    onError: (error) => {
      setFormError(
        JSON.stringify(error?.response?.data) ||
          "Failed to update item."
      );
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

    updateMutation.mutate({
      description: values.description.trim(),
      quantity: Number(values.quantity),
      unit_price: Number(values.unit_price),
    });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-75 items-center justify-center">
        <p className="text-slate-500">Loading item...</p>
      </div>
    );
  }

  if (isError || !item) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6">
        <p className="text-red-700">Failed to load invoice item.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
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
            Edit Item
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Update the invoice item details.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Description */}
          <div>
            <label
              htmlFor="description"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Description
            </label>

            <input
              id="description"
              name="description"
              type="text"
              value={values.description}
              onChange={handleChange}
              required
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          {/* Quantity */}
          <div>
            <label
              htmlFor="quantity"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Quantity
            </label>

            <input
              id="quantity"
              name="quantity"
              type="number"
              min="1"
              value={values.quantity}
              onChange={handleChange}
              required
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          {/* Unit Price */}
          <div>
            <label
              htmlFor="unit_price"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Unit Price (Rs.)
            </label>

            <input
              id="unit_price"
              name="unit_price"
              type="number"
              min="0"
              step="0.01"
              value={values.unit_price}
              onChange={handleChange}
              required
              className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            />
          </div>

          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-5">
            <button
              type="button"
              onClick={() => navigate(`/billing/${id}`)}
              className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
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

export default EditInvoiceItem;
