import { base44 } from "@/api/base44Client";
export async function invokeBackend(name, data) {
  try {
    const response = await base44.functions.invoke(name, data);
    return response.data;
  } catch (error) {
    const status = error.response?.status || error.status;
    const message =
      status === 404
        ? "The Base44 backend function is not available. Deploy the backend functions for this app first."
        : error.response?.data?.message ||
          error.response?.data?.error ||
          "The request could not be completed. Please try again.";
    throw Object.assign(
      new Error(typeof message === "string" ? message : "The request could not be completed."),
      { status },
    );
  }
}
