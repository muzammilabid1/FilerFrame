const csvCell = (value) => {
  let text = String(value ?? "");
  if (/^[\t\r\n ]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export function downloadCsv(report, type) {
  const lines = [csvCell(`${report.title} (workpaper)`)];
  report.sections.forEach((section) => {
    lines.push("", csvCell(section.heading));
    (section.lines || []).forEach(([label, value]) => lines.push(`${csvCell(label)},${csvCell(value)}`));
    if (section.table) {
      lines.push(section.table.headers.map(csvCell).join(","));
      section.table.rows.forEach((row) => lines.push(row.map(csvCell).join(",")));
    }
  });
  const blob = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${type}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
