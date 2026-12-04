export default {
  // PDF.js resolves its worker relative to the package at runtime. Keep it
  // external so Next's route bundling does not break that relative path.
  serverExternalPackages: ["pdfjs-dist"],
  // PDF.js loads its worker through a runtime import, which Next's file tracer
  // may not detect automatically. Include it in the deployed extraction route.
  outputFileTracingIncludes: {
    "/api/ai/extract": ["./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"],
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
