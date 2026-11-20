import "@/index.css";
import Providers from "@/app/providers";

export const metadata = {
  title: { default: "FilerFrame — Tax Practice Demonstration", template: "%s | FilerFrame" },
  description: "A workspace for tax professionals to manage clients, cases, documents and deadlines.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&family=Inter:wght@400;450;500;600&display=swap"
        />
      </head>
      <body data-react-root="true">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
