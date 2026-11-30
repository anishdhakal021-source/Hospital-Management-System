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

// Start an eSewa sandbox payment and receive the signed form fields
export const initiateESewaPayment = async (paymentData) => {
  const response = await apiClient.post(
    "/payments/esewa/initiate/",
    paymentData
  );
  return response.data;
};

// Verify the signed data eSewa sent back after payment
export const verifyESewaPayment = async (data) => {
  const response = await apiClient.post("/payments/esewa/verify/", {
    data,
  });
  return response.data;
};
