import { cn } from "@/lib/utils";

export const inputClass =
  "h-10 w-full rounded-xl border border-input bg-white/95 px-3.5 text-[13px] text-ink shadow-sm shadow-slate-900/[0.025] transition-all duration-200 placeholder:text-slate-400 focus:border-brand/55 focus:outline-none focus:ring-4 focus:ring-brand/10 focus:shadow-md disabled:bg-slate-50 disabled:text-slate-500";

export const textareaClass = cn(inputClass, "h-auto min-h-[78px] resize-y py-2 leading-relaxed");

export default function FormField({ label, children, hint, className, required }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 flex items-center gap-1 text-[11.5px] font-medium text-slate-600">
        {label}
        {required && <span className="text-rose-500">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-muted-foreground">{hint}</span>}
    </label>
  );
}
