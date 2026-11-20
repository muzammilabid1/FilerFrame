import { cn } from "@/lib/utils";
import { usePracticeProfile } from "@/features/workspace/lib/usePracticeProfile";

export default function ReportPreview({ report }) {
  const { practiceName } = usePracticeProfile();
  if (!report) return null;
  return (
    <div className="rounded-2xl border border-border bg-white p-6 sm:p-8">
      <div className="border-b border-border pb-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-strong">
          {practiceName} · Workpaper
        </p>
        <h3 className="mt-1 font-heading text-[19px] font-semibold text-ink">{report.title}</h3>
        <p className="mt-1 text-[12px] text-muted-foreground">{report.subtitle}</p>
      </div>

      <div className="mt-5 space-y-6">
        {report.sections.map((section) => (
          <section key={section.heading}>
            <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">
              {section.heading}
            </h4>
            {section.lines && (
              <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                {section.lines.map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-baseline justify-between gap-3 border-b border-border/50 pb-1.5"
                  >
                    <dt className="text-[12px] text-slate-500">{label}</dt>
                    <dd
                      className={cn(
                        "text-right text-[12px] font-medium text-ink",
                        label.match(/amount|total|excess|difference|value/i) && "num",
                      )}
                    >
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {section.table && (
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[420px]">
                  <thead>
                    <tr className="border-b border-border bg-slate-50/70 text-left">
                      {section.table.headers.map((header) => (
                        <th
                          key={header}
                          className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.table.rows.map((row, index) => (
                      <tr key={index} className="border-b border-border/50 last:border-0">
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex} className="px-3 py-2 text-[11.5px] text-slate-700">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {!section.table.rows.length && (
                      <tr>
                        <td
                          colSpan={section.table.headers.length}
                          className="px-3 py-4 text-center text-[11.5px] text-slate-400"
                        >
                          No records.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
      </div>

      <p className="mt-6 border-t border-border pt-3 text-[10.5px] leading-relaxed text-slate-400">
        Generated from records saved in this workspace. Verify all figures and supporting documents before
        sharing; this workpaper does not submit anything to an authority.
      </p>
    </div>
  );
}
