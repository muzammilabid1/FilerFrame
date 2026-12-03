"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { toast } from "sonner";
import { Ban, Copy, ExternalLink, Link2, Loader2, MessageCircle, RefreshCw } from "lucide-react";
import SectionCard from "@/components/common/SectionCard";
import { Button } from "@/components/ui/button";
import { activeClientLink, clientLinkUrl, useClientLinks } from "@/features/requests/lib/client-links";
import { createClientLink, revokeClientLink } from "@/features/client-portal/services/portal";
import { buildRequestMessage, logCommunication, openWhatsApp } from "@/features/communication/lib/messages";
import { WHATSAPP_NUMBER_HELP } from "@/features/communication/lib/whatsapp";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";
import { fmtDate } from "@/lib/format";

const LINK_DAYS = 7;

export default function ClientLinkCard({ request, client, linkedCase, language = "English" }) {
  const { practiceName, lawyerName } = usePracticeProfile();
  const queryClient = useQueryClient();
  const createLink = createClientLink;
  const revoke = revokeClientLink;
  const { data: links = [] } = useClientLinks(request.id);
  const [busy, setBusy] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [linkToken, setLinkToken] = useState("");

  const active = activeClientLink(links);
  const url = active && linkToken ? clientLinkUrl(linkToken) : "";
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["client-links", request.id] });

  const generate = async () => {
    setBusy("generate");
    try {
      const result = await createLink({
        data: { requestId: request.id, days: LINK_DAYS },
      });
      if (!result?.ok) {
        toast.error(result?.message || "The link could not be created.");
        return;
      }
      setLinkToken(result.token || result.link?.token || "");
      await refresh();
      toast.success("Client portal link ready — copy it or send it on WhatsApp");
    } catch {
      toast.error("The link could not be created.");
    } finally {
      setBusy("");
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    await logCommunication({
      actor: lawyerName,
      clientId: request.client_id,
      clientName: request.client_name,
      caseId: request.case_id,
      channel: "Portal",
      messageType: "Client portal link",
      message: url,
      status: "Copied",
    });
    toast.success("Link copied");
  };

  const whatsapp = async () => {
    const message = buildRequestMessage({
      request,
      practiceName,
      serviceLabel: linkedCase?.service_type || request.case_title,
      language,
      portalLink: url,
    });
    if (!openWhatsApp(client?.whatsapp || client?.phone, message)) {
      toast.error(WHATSAPP_NUMBER_HELP);
      return;
    }
    await logCommunication({
      actor: lawyerName,
      clientId: request.client_id,
      clientName: request.client_name,
      caseId: request.case_id,
      messageType: "Document request",
      language,
      message,
      status: "WhatsApp opened",
    });
    toast.success("WhatsApp opened with a prepared draft — nothing was sent automatically");
  };

  const revokeLink = async () => {
    setBusy("revoke");
    try {
      const result = await revoke({
        data: { linkId: active.id },
      });
      if (!result?.ok) {
        toast.error("The link could not be withdrawn.");
        return;
      }
      setLinkToken("");
      await refresh();
      toast.success("Link withdrawn — it can no longer be opened");
    } finally {
      setBusy("");
      setConfirming(false);
    }
  };

  const previous = links.filter((link) => !active || link.id !== active.id);

  return (
    <SectionCard
      title="Client portal link"
      subtitle="Token-checked guest access to this one request"
      action={<Link2 className="h-4 w-4 text-slate-400" />}
    >
      {active ? (
        <>
          <p className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
            Active until {fmtDate(active.expires_at)}
          </p>
          {url ? (
            <code className="mt-3 block break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-[10.5px] leading-relaxed text-slate-600">
              {url}
            </code>
          ) : (
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
              The secure URL is shown only when generated. Regenerate the link to reveal a fresh URL.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {url && (
              <>
                <Button size="sm" variant="outline" onClick={copy} className="h-8 gap-1.5 text-[12px]">
                  <Copy className="h-3.5 w-3.5" /> Copy
                </Button>
                <Button size="sm" variant="outline" onClick={whatsapp} className="h-8 gap-1.5 text-[12px]">
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </Button>
                <a href={url} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="outline" className="h-8 gap-1.5 text-[12px]">
                    <ExternalLink className="h-3.5 w-3.5" /> Open
                  </Button>
                </a>
              </>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={generate}
              disabled={!!busy}
              className="h-8 gap-1.5 text-[12px]"
            >
              {busy === "generate" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {url ? "Regenerate" : "Regenerate and show link"}
            </Button>
            {confirming ? (
              <Button size="sm" variant="destructive" onClick={revokeLink} className="h-8 text-[12px]">
                {busy === "revoke" ? "Withdrawing…" : "Confirm withdraw"}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirming(true)}
                className="h-8 gap-1.5 text-[12px]"
              >
                <Ban className="h-3.5 w-3.5" /> Withdraw
              </Button>
            )}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            {active.access_count || 0} open
            {(active.access_count || 0) === 1 ? "" : "s"}
            {active.last_used_at ? ` · last opened ${fmtDate(active.last_used_at)}` : ""}. The link opens this
            request only — never the dashboard.
          </p>
        </>
      ) : (
        <>
          <p className="text-[12px] leading-relaxed text-slate-600">
            No active link. Generate one to let the client upload the requested documents without an account.
            It expires automatically after {LINK_DAYS} days.
          </p>
          <Button
            onClick={generate}
            disabled={!!busy}
            className="mt-3 h-8 gap-1.5 bg-ink text-[12px] text-white hover:bg-ink/90"
          >
            {busy === "generate" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Link2 className="h-3.5 w-3.5" />
            )}
            Generate {LINK_DAYS}-day link
          </Button>
          {previous.length > 0 && (
            <p className="mt-3 text-[11px] text-muted-foreground">
              {previous.length} earlier link{previous.length === 1 ? "" : "s"} on this request — expired or
              withdrawn.
            </p>
          )}
        </>
      )}
    </SectionCard>
  );
}
