"use client";
import { createContext, useContext, useMemo } from "react";
import { signOut, useSession } from "next-auth/react";
import { currentUrl } from "@/features/auth/lib/return-to";

const AuthContext = createContext(null);

/** Client-side view of the HttpOnly Auth.js session cookie. */
export function AuthProvider({ children }) {
  const { data, status, update } = useSession();
  const value = useMemo(
    () => ({
      user: data?.user ?? null,
      isAuthenticated: status === "authenticated",
      isLoadingAuth: status === "loading",
      authError: null,
      refresh: update,
      logout: () => signOut({ callbackUrl: "/login" }),
      navigateToLogin: () => {
        window.location.href = `/login?returnTo=${encodeURIComponent(currentUrl())}`;
      },
    }),
    [data, status, update],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within <AuthProvider>");
  return context;
}
