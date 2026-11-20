"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { UserNotRegistered } from "./UserNotRegistered";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { currentPath } from "@/features/auth/lib/return-to";

// One UI gate. Entity rules and backend handlers authorize HTTP operations.
export default function AuthGate({ children }) {
  const { user, isLoadingAuth, authError } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!isLoadingAuth && !user && !authError)
      router.replace(`/login?${new URLSearchParams({ returnTo: currentPath() })}`);
  }, [isLoadingAuth, user, authError, pathname, router]);
  if (authError?.type === "user_not_registered") return <UserNotRegistered />;
  if (authError) return <DefaultCatchBoundary />;
  if (isLoadingAuth || !user)
    return (
      <div
        role="status"
        className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground"
      >
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading your practice…
      </div>
    );
  return children;
}
