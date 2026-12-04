"use client";
import { Lock, Mail, UserPlus } from "lucide-react";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { AuthError, AuthLink, SubmitButton } from "@/features/auth/components/parts";
import { Input } from "@/components/ui/input";
import PasswordInput from "@/components/common/PasswordInput";
import { Label } from "@/components/ui/label";
import { useReturnTo } from "@/features/auth/lib/use-return-to";

export function RegisterPage() {
  const returnTo = useReturnTo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [practiceName, setPracticeName] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationStep, setVerificationStep] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function register(event) {
    event.preventDefault();
    setError("");
    if (password !== confirm) return setError("Passwords do not match");
    if (password.length < 12) return setError("Use at least 12 characters for your password");

    setBusy(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, practiceName }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to create your account");
      setMessage(
        result.deliveryConfigured
          ? "If this email is correct, a verification code has been sent. Check your inbox."
          : "Your account was created, but we could not send the email. Check the SMTP settings, then request a new code.",
      );
      setVerificationStep(true);
      setBusy(false);
    } catch (registrationError) {
      setError(registrationError.message || "Registration failed");
      setBusy(false);
    }
  }

  async function verifyEmail(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: verificationCode }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The code could not be verified");
      const signedIn = await signIn("credentials", { email, password, redirect: false });
      if (!signedIn || signedIn.error) throw new Error("Email verified. Please sign in to continue.");
      window.location.href = returnTo;
    } catch (verificationError) {
      setError(verificationError.message || "The code could not be verified");
      setBusy(false);
    }
  }

  async function resendCode() {
    setError("");
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "A new code could not be sent");
      setMessage(result.message || "If the account needs verification, a new code will be sent.");
    } catch (resendError) {
      setError(resendError.message || "A new code could not be sent");
    }
  }

  return (
    <AuthLayout icon={UserPlus} title="Create your account" subtitle="Sign up to get started">
      <AuthError>{error}</AuthError>
      {message && (
        <p role="status" className="mb-3 rounded-lg bg-brand-soft/60 px-3 py-2 text-sm text-slate-700">
          {message}
        </p>
      )}
      {verificationStep ? (
        <form onSubmit={verifyEmail} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            If <strong>{email}</strong> is correct and email delivery is configured, you’ll receive a
            six-digit code. Enter it below to verify your email.
          </p>
          <div className="space-y-2">
            <Label htmlFor="verification-code">Verification code</Label>
            <Input
              id="verification-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={verificationCode}
              onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              className="h-12 text-center text-xl tracking-[0.4em]"
              required
            />
          </div>
          <SubmitButton busy={busy} busyLabel="Verifying...">
            Verify email
          </SubmitButton>
          <button
            type="button"
            onClick={resendCode}
            className="w-full text-sm text-brand-strong hover:underline"
          >
            Resend code
          </button>
        </form>
      ) : (
        <form onSubmit={register} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="practice-name">Practice name</Label>
            <Input
              id="practice-name"
              autoComplete="organization"
              placeholder="e.g. Ayesha Tax Practice"
              value={practiceName}
              onChange={(event) => setPracticeName(event.target.value)}
              className="h-12"
              minLength={2}
              maxLength={120}
              required
            />
            <p className="text-[11px] text-muted-foreground">
              For your solo practice. You can change its name later in Settings.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="register-email">Email</Label>
            <div className="relative">
              <Mail
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="register-email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-12 pl-10"
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="register-password">Password</Label>
            <div className="relative">
              <Lock
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <PasswordInput
                id="register-password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-12 pl-10"
                minLength={12}
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="register-confirm">Confirm password</Label>
            <PasswordInput
              id="register-confirm"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              className="h-12"
              minLength={12}
              required
            />
          </div>
          <SubmitButton busy={busy} busyLabel="Creating account...">
            Create account
          </SubmitButton>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <AuthLink to="/login" returnTo={returnTo}>
          Log in
        </AuthLink>
      </p>
    </AuthLayout>
  );
}
