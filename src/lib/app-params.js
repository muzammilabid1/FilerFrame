// Public identifiers only. No service credentials belong in this application.
export function getAppParams() {
  return {
    appId: process.env.NEXT_PUBLIC_BASE44_APP_ID || "",
    functionsVersion: process.env.NEXT_PUBLIC_BASE44_FUNCTIONS_VERSION || undefined,
    appBaseUrl: process.env.NEXT_PUBLIC_BASE44_APP_BASE_URL || "https://base44.app",
  };
}
