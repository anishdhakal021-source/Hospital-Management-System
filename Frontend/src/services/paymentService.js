import apiClient from "../api/apiClient";

// Get payments visible to the currently logged-in user
export const getPayments = async () => {
  const response = await apiClient.get("/payments/");
  return response.data;
};

// Pay an invoice
export const createPayment = async (paymentData) => {
  const response = await apiClient.post("/payments/", paymentData);
  return response.data;
};
