import { cn } from "@/lib/utils";

export const inputClass =
  "h-10 w-full rounded-xl border border-input bg-card px-3.5 text-[13px] text-foreground shadow-sm transition-colors duration-200 placeholder:text-muted-foreground focus:border-brand/55 focus:outline-none focus:ring-4 focus:ring-brand/10 disabled:bg-muted disabled:text-muted-foreground";

export const textareaClass = cn(inputClass, "h-auto min-h-[78px] resize-y py-2 leading-relaxed");

export default function FormField({ label, children, hint, className, required }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-center gap-1 text-[12px] font-medium text-foreground/80">
        {label}
        {required && <span className="text-rose-500">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted-foreground">{hint}</span>}
    </label>
  );
}
