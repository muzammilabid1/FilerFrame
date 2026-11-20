import { useRef, useState } from "react";
import { CheckCircle2, FileText, Loader2, Upload } from "lucide-react";
import PortalStatus from "@/features/client-portal/components/PortalStatus";
import { submitClientUpload } from "@/features/client-portal/services/portal";

const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

export default function PortalItemCard({ item, token, onUpdated }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const finished = ["Uploaded", "Under Review", "Accepted"].includes(item.status);

  const handleFile = async (file) => {
    setError("");
    setDone("");
    if (!file) return;
    if (!ALLOWED.includes(file.type)) {
      setError("Please choose a PDF, JPG, PNG or WEBP file.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("That file is larger than 5 MB. Please compress it and try again.");
      return;
    }

    setBusy(true);
    setProgress(5);
    try {
      setProgress(25);
      const result = await submitClientUpload({
        data: {
          token,
          itemLabel: item.label,
          file,
        },
      });
      setProgress(90);
      if (!result?.ok) {
        setError(result?.message || "The upload did not finish. Please try again.");
        return;
      }
      setDone(result.savedAs);
      onUpdated(result.portal);
    } catch {
      setError("The upload did not finish. Please check your connection and try again.");
    } finally {
      setBusy(false);
      setProgress(0);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-ink">{item.label}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {item.required ? "Required" : "Optional"}
            {item.note ? ` · ${item.note}` : ""}
          </p>
        </div>
        <PortalStatus status={item.status} />
      </div>

      {item.file && (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2 py-1 text-[11px] text-slate-600">
          <FileText className="h-3.5 w-3.5" /> {item.file.name}
        </p>
      )}

      {item.status === "Replacement Required" && (
        <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11.5px] text-rose-700">
          The practice asked for a clearer or corrected copy. Please upload it again.
        </p>
      )}
      {item.status === "Accepted" && (
        <p className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" /> Reviewed and accepted
        </p>
      )}

      {busy ? (
        <div className="mt-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin" /> Uploading… please keep this page open
          </p>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(event) => handleFile(event.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-[12px] font-medium text-white transition hover:bg-ink/90"
          >
            <Upload className="h-3.5 w-3.5" />
            {finished ? "Upload a replacement" : "Upload file"}
          </button>
          {item.file && !finished && (
            <span className="text-[11px] text-muted-foreground">A newer file replaces this one.</span>
          )}
        </div>
      )}

      {error && (
        <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11.5px] text-rose-700">{error}</p>
      )}
      {done && (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11.5px] text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" /> Received — {done}
        </p>
      )}
    </li>
  );
}
