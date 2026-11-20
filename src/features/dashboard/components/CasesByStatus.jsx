import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const COLORS = {
  Open: "#71B9A5",
  "Information Requested": "#F0A72E",
  "Waiting for Client": "#F2C45D",
  "Documents Received": "#858FCB",
  "In Progress": "#317F6A",
  "Under Review": "#A03C91",
  "Ready for Official Action": "#64B6D7",
  Completed: "#348D73",
  "On Hold": "#AAB7B2",
};

export default function CasesByStatus({ cases }) {
  const counts = {};
  cases.forEach((item) => {
    counts[item.status] = (counts[item.status] || 0) + 1;
  });
  const data = Object.entries(counts)
    .map(([name, value]) => ({ name, value, color: COLORS[name] || "#94A3B8" }))
    .sort((a, b) => b.value - a.value);
  const total = cases.length;

  if (!total) {
    return <p className="py-10 text-center text-[12.5px] text-muted-foreground">No cases yet.</p>;
  }

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-2">
      <div className="relative h-[172px] w-[172px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={58}
              outerRadius={80}
              paddingAngle={2}
              strokeWidth={0}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                borderRadius: 10,
                border: "1px solid hsl(var(--border))",
                fontSize: 12,
                boxShadow: "0 8px 24px -12px rgba(15,23,42,.3)",
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-center">
            <p className="num font-heading text-[22px] font-semibold leading-none text-ink">{total}</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Cases</p>
          </div>
        </div>
      </div>

      <ul className="w-full min-w-0 flex-1 space-y-1.5">
        {data.map((entry) => (
          <li key={entry.name} className="flex items-center gap-2 text-[12px]">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} />
            <span className="min-w-0 flex-1 truncate text-slate-600">{entry.name}</span>
            <span className="num font-medium text-ink">{entry.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
