"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { CheckCircle2, Loader2, Lock, MailCheck, ShieldCheck } from "lucide-react";
import {
  getClientPortal,
  requestPortalCode,
  verifyPortalCode,
} from "@/features/client-portal/services/portal";
import PortalHeader from "@/features/client-portal/components/PortalHeader";
import PortalItemCard from "@/features/client-portal/components/PortalItemCard";
import PortalQuestions from "@/features/client-portal/components/PortalQuestions";
import PortalHistory from "@/features/client-portal/components/PortalHistory";
export default function ClientPortalPage() {
  const { token } = useParams();
  const [state, setState] = useState({ status: "loading" });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [resendAfterSeconds, setResendAfterSeconds] = useState(0);

  useEffect(() => {
    let alive = true;
    setState({ status: "loading" });
    getClientPortal({ data: { token } })
      .then(async (result) => {
        if (!alive) return;
        if (result?.ok) {
          setState({ status: "ready", portal: result.portal });
          return;
        }
        if (result?.verificationRequired) {
          const challenge = await requestPortalCode({ data: { token } });
          if (!alive) return;
          if (challenge?.ok) {
            setResendAfterSeconds(challenge.resendAfterSeconds || 0);
            setState({ status: "verification", maskedEmail: challenge.maskedEmail });
          } else {
            setState({
              status: "denied",
              message: challenge?.message || "We could not send a verification code.",
            });
          }
          return;
        }
        setState({
          status: "denied",
          message: result?.message || "This link could not be verified.",
        });
      })
      .catch(() => {
        if (alive) setState({ status: "error" });
      });
    return () => {
      alive = false;
    };
  }, [token]);

  useEffect(() => {
    if (state.status !== "verification" || resendAfterSeconds <= 0) return;
    const timer = setTimeout(() => setResendAfterSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendAfterSeconds, state.status]);

  const verifyCode = async (event) => {
    event.preventDefault();
    setBusy(true);
    const result = await verifyPortalCode({ data: { token, code } }).catch(() => ({ ok: false }));
    if (!result?.ok) {
      setState((current) => ({ ...current, error: result?.message || "The code could not be verified." }));
      setBusy(false);
      return;
    }
    const portalResult = await getClientPortal({ data: { token } }).catch(() => ({ ok: false }));
    if (portalResult?.ok) setState({ status: "ready", portal: portalResult.portal });
    else setState({ status: "denied", message: portalResult?.message || "The portal could not be opened." });
    setBusy(false);
  };

  const resendCode = async () => {
    if (busy || resendAfterSeconds > 0) return;
    setBusy(true);
    const result = await requestPortalCode({ data: { token } }).catch(() => ({ ok: false }));
    if (result?.ok) {
      setResendAfterSeconds(result.resendAfterSeconds || 60);
      setState((current) => ({ ...current, error: "A new code was sent." }));
    } else {
      setState((current) => ({
        ...current,
        error: result?.message || "We could not send another code.",
      }));
    }
    setBusy(false);
  };

  if (state.status === "loading") {
    return (
      <Centered>
        <Loader2 className="h-5 w-5 animate-spin text-brand" />
        <p className="text-[13px] text-muted-foreground">Checking your link…</p>
      </Centered>
    );
  }

  if (state.status === "verification") {
    return (
      <Centered>
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand/10 text-brand-strong">
          <MailCheck className="h-5 w-5" />
        </div>
        <h1 className="font-heading text-[18px] font-semibold text-ink">Check your email</h1>
        <p className="max-w-sm text-[12.5px] leading-relaxed text-muted-foreground">
          We sent a six-digit security code to <strong>{state.maskedEmail}</strong>. Enter it to open this
          request. The code expires in 10 minutes.
        </p>
        <form onSubmit={verifyCode} className="mt-2 flex w-full max-w-xs flex-col gap-3">
          <input
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            aria-label="Six-digit email verification code"
            placeholder="000000"
            className="h-12 rounded-xl border border-slate-200 bg-white px-4 text-center text-lg tracking-[0.45em] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            required
          />
          {state.error && <p className="text-[12px] text-rose-600">{state.error}</p>}
          <button
            type="submit"
            disabled={busy || code.length !== 6}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-strong px-4 text-[13px] font-medium text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            Verify and open portal
          </button>
        </form>
        <button
          type="button"
          onClick={resendCode}
          disabled={busy || resendAfterSeconds > 0}
          className="mt-1 text-[12px] font-medium text-brand-strong hover:underline disabled:cursor-not-allowed disabled:text-slate-400"
        >
          {resendAfterSeconds > 0 ? `Send another code in ${resendAfterSeconds}s` : "Send another code"}
        </button>
      </Centered>
    );
  }

  if (state.status === "denied" || state.status === "error") {
    return (
      <Centered>
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="font-heading text-[17px] font-semibold text-ink">This link cannot be used</h1>
        <p className="max-w-sm text-[12.5px] leading-relaxed text-muted-foreground">
          {state.status === "denied"
            ? state.message
            : "We could not reach the portal. Please check your connection and try again."}
        </p>
        <p className="max-w-sm text-[11.5px] leading-relaxed text-muted-foreground">
          Links expire after seven days and can be withdrawn at any time. Contact your consultant for a new
          one.
        </p>
      </Centered>
    );
  }

  const { portal } = state;
  const update = (next) => setState({ status: "ready", portal: next });
  const outstanding = portal.items.filter(
    (item) => item.required && !["Uploaded", "Under Review", "Accepted"].includes(item.status),
  );

  return (
    <div className="min-h-screen bg-background pb-14">
      <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-10">
        <PortalHeader portal={portal} />

        <div className="mt-4 space-y-4">
          {portal.purpose && (
            <section className="surface p-5 sm:p-6">
              <h2 className="font-heading text-[15px] font-semibold text-ink">What this request is for</h2>
              <p className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-relaxed text-slate-600">
                {portal.purpose}
              </p>
            </section>
          )}

          {!outstanding.length && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12.5px] text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Everything requested has been received. Your consultant will review it and contact you if
                anything else is needed.
              </span>
            </div>
          )}

          <section className="surface p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-heading text-[15px] font-semibold text-ink">Documents we need</h2>
              <span className="text-[11px] text-muted-foreground">
                PDF, JPG, PNG or WEBP · up to 5 MB each
              </span>
            </div>
            <ul className="mt-3 space-y-3">
              {portal.items.map((item) => (
                <PortalItemCard key={item.label} item={item} token={token} onUpdated={update} />
              ))}
              {!portal.items.length && (
                <li className="text-[12px] text-muted-foreground">
                  No documents were requested on this link.
                </li>
              )}
            </ul>
          </section>

          {portal.questions.length > 0 && (
            <PortalQuestions
              key={portal.questions.map((entry) => entry.answer).join("|")}
              token={token}
              questions={portal.questions}
              onSaved={update}
            />
          )}

          <PortalHistory history={portal.history} />

          <footer className="flex items-start gap-2 px-1 text-[11px] leading-relaxed text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-strong" />
            <span>
              This page shows only what was requested for this matter. Your documents are stored privately and
              are visible to your consultant only.
            </span>
          </footer>
        </div>
      </div>
    </div>
  );
}

function Centered({ children }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-6 text-center">
      {children}
    </div>
  );
}
