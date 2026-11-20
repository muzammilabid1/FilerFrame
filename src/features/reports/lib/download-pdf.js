export async function downloadPdf(report, type, practiceName) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 42;
  let y = 56;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(14, 138, 128);
  doc.text(`${practiceName.toUpperCase()} - PRACTICE REPORT`, margin, y);
  y += 20;
  doc.setFontSize(16);
  doc.setTextColor(20, 32, 48);
  doc.text(report.title, margin, y);
  y += 16;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(110, 120, 134);
  doc.text(doc.splitTextToSize(report.subtitle, 500), margin, y);
  y += 24;

  report.sections.forEach((section) => {
    if (y > 760) {
      doc.addPage();
      y = 56;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(60, 72, 88);
    doc.text(section.heading.toUpperCase(), margin, y);
    y += 14;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);

    (section.lines || []).forEach(([label, value]) => {
      if (y > 780) {
        doc.addPage();
        y = 56;
      }
      doc.text(`${label}:`, margin, y);
      doc.text(String(value), margin + 170, y);
      y += 14;
    });

    if (section.table) {
      if (y > 740) {
        doc.addPage();
        y = 56;
      }
      doc.setFont("helvetica", "bold");
      doc.text(section.table.headers.join("  |  "), margin, y);
      y += 12;
      doc.setFont("helvetica", "normal");
      section.table.rows.forEach((row) => {
        if (y > 780) {
          doc.addPage();
          y = 56;
        }
        const line = doc.splitTextToSize(row.join("  |  "), 510);
        doc.text(line, margin, y);
        y += 12 * line.length;
      });
    }
    y += 10;
  });

  doc.setFontSize(8);
  doc.setTextColor(150, 158, 170);
  doc.text(
    doc.splitTextToSize(
      "Generated from workspace records. Verify all figures before sharing. This workpaper is not a filed tax return and does not submit anything to an authority.",
      500,
    ),
    margin,
    800,
  );
  doc.save(`${type}.pdf`);
}
