import AuthGate from "@/features/auth/components/AuthGate";
import Layout from "@/components/layout/Layout";
export default function PracticeLayout({ children }) {
  return (
    <AuthGate>
      <Layout>{children}</Layout>
    </AuthGate>
  );
}
