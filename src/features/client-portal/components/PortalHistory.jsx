import { fmtDate } from "@/lib/format";
import PortalStatus from "@/features/client-portal/components/PortalStatus";

export default function PortalHistory({ history }) {
  if (!history.length) return null;

  return (
    <section className="surface p-5 sm:p-6">
      <h2 className="font-heading text-[15px] font-semibold text-ink">What you have sent</h2>
      <p className="mt-1 text-[12px] text-muted-foreground">
        Every file received against this request. Items marked “Replacement Required” need another copy.
      </p>
      <ul className="mt-3 divide-y divide-border">
        {history.map((entry) => (
          <li key={entry.id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-medium text-ink">{entry.label}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {entry.name} · {entry.uploadedAt ? fmtDate(entry.uploadedAt) : "received"}
              </p>
            </div>
            <PortalStatus
              status={
                entry.status === "Accepted"
                  ? "Accepted"
                  : entry.status === "Under Review"
                    ? "Under Review"
                    : "Uploaded"
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
