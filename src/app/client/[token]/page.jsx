import ClientPortalPage from "@/features/client-portal/pages/ClientPortalPage";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Client document portal",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <ClientPortalPage />;
}
