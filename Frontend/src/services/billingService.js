import apiClient from "../api/apiClient";

// Get all invoices
export const getInvoices = async () => {
  const response = await apiClient.get("/billing/invoices/");
  return response.data;
};

// Get one invoice
export const getInvoice = async (invoiceId) => {
  const response = await apiClient.get(`/billing/invoices/${invoiceId}/`);
  return response.data;
};

// Create an invoice
export const createInvoice = async (invoiceData) => {
  const response = await apiClient.post("/billing/invoices/", invoiceData);
  return response.data;
};

// Update an invoice
export const updateInvoice = async (invoiceId, invoiceData) => {
  const response = await apiClient.patch(
    `/billing/invoices/${invoiceId}/`,
    invoiceData
  );
  return response.data;
};

// Delete an invoice
export const deleteInvoice = async (invoiceId) => {
  const response = await apiClient.delete(`/billing/invoices/${invoiceId}/`);
  return response.data;
};

// Get all invoice items
export const getInvoiceItems = async () => {
  const response = await apiClient.get("/billing/invoice-items/");
  return response.data;
};

// Get one invoice item
export const getInvoiceItem = async (itemId) => {
  const response = await apiClient.get(`/billing/invoice-items/${itemId}/`);
  return response.data;
};

// Create an invoice item
export const createInvoiceItem = async (itemData) => {
  const response = await apiClient.post("/billing/invoice-items/", itemData);
  return response.data;
};

// Update an invoice item
export const updateInvoiceItem = async (itemId, itemData) => {
  const response = await apiClient.patch(
    `/billing/invoice-items/${itemId}/`,
    itemData
  );
  return response.data;
};

// Delete an invoice item
export const deleteInvoiceItem = async (itemId) => {
  const response = await apiClient.delete(`/billing/invoice-items/${itemId}/`);
  return response.data;
};
