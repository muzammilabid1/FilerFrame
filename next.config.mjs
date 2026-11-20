const appId = process.env.NEXT_PUBLIC_BASE44_APP_ID || process.env.VITE_BASE44_APP_ID || "";
const platformUrl = "https://base44.app";
const appBaseUrl =
  process.env.NEXT_PUBLIC_BASE44_APP_BASE_URL || process.env.VITE_BASE44_APP_BASE_URL || platformUrl;

export default {
  // PDF.js resolves its worker relative to the package at runtime. Keep it
  // external so Next's route bundling does not break that relative path.
  serverExternalPackages: ["pdfjs-dist"],
  env: {
    // Only public configuration is mapped from the original Base44 export.
    NEXT_PUBLIC_BASE44_APP_ID: appId,
    NEXT_PUBLIC_BASE44_APP_BASE_URL: appBaseUrl,
    NEXT_PUBLIC_BASE44_FUNCTIONS_VERSION:
      process.env.NEXT_PUBLIC_BASE44_FUNCTIONS_VERSION || process.env.VITE_BASE44_FUNCTIONS_VERSION || "",
  },
  async rewrites() {
    // Forward existing auth calls to Base44, without implementing its APIs.
    return [
      ...(appId
        ? [{ source: `/api/apps/${appId}/:path*`, destination: `${platformUrl}/api/apps/${appId}/:path*` }]
        : []),
      { source: "/api/apps/auth/:path*", destination: `${platformUrl}/api/apps/auth/:path*` },
      {
        source: "/api/apps/public/login-info/by-id/:id",
        destination: `${platformUrl}/api/apps/public/login-info/by-id/:id`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/client/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};
