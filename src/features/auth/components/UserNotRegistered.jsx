"use client";
import { UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/components/AuthProvider";
import { AuthLayout } from "@/features/auth/components/AuthLayout";

// Signed in without an active membership in the selected workspace.
export function UserNotRegistered() {
  const { logout } = useAuth();
  return (
    <AuthLayout
      icon={UserX}
      title="Access not granted"
      subtitle="Your account does not have access to this workspace."
    >
      <p className="mb-6 text-center text-sm text-foreground">
        Ask a workspace owner for access, or sign in with a different account.
      </p>
      <Button variant="outline" className="h-12 w-full font-medium" onClick={logout}>
        Sign out
      </Button>
    </AuthLayout>
  );
}
