import { toneClass } from "@/components/common/status-tones";
import { cn } from "@/lib/utils";

export default function StatusBadge({ status, dot = true, className }) {
  if (!status) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-[3px] text-[11px] font-medium ring-1 ring-inset",
        toneClass(status),
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {status}
    </span>
  );
}
