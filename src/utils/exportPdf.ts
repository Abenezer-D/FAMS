import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface PdfExportOptions {
  title: string;
  subtitle?: string;
  columns: { header: string; dataKey: string }[];
  data: Record<string, any>[];
  filename?: string;
  appliedFilters?: Record<string, string>;
}

export const generatePdfReport = ({
  title,
  subtitle,
  columns,
  data,
  filename = 'fams_report.pdf',
  appliedFilters
}: PdfExportOptions) => {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  // Enterprise Header Styling
  doc.setFillColor(15, 23, 42); // slate-900 Navy
  doc.rect(0, 0, 297, 24, 'F');

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('FIXED ASSET MANAGEMENT SYSTEM (FAMS)', 14, 12);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generated: ${new Date().toLocaleString()}`, 220, 12);

  // Subtitle
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(title.toUpperCase(), 14, 32);

  let currentY = 36;

  if (subtitle) {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(100, 116, 139);
    doc.text(subtitle, 14, currentY);
    currentY += 6;
  }

  // Applied filters summary
  if (appliedFilters && Object.keys(appliedFilters).length > 0) {
    const filterTexts = Object.entries(appliedFilters)
      .filter(([_, v]) => v)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' | ');

    if (filterTexts) {
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(`Active Filters: ${filterTexts}`, 14, currentY);
      currentY += 6;
    }
  }

  // Draw table
  const tableRows = data.map(row =>
    columns.map(col => {
      const val = row[col.dataKey];
      return val !== undefined && val !== null ? String(val) : '-';
    })
  );

  const headers = columns.map(c => c.header);

  autoTable(doc, {
    startY: currentY + 2,
    head: [headers],
    body: tableRows,
    theme: 'striped',
    headStyles: {
      fillColor: [30, 41, 59], // Slate 800
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [51, 65, 85]
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252]
    },
    margin: { left: 14, right: 14 },
    didDrawPage: (dataArg) => {
      // Footer page numbering
      const pageCount = (doc as any).internal.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Page ${dataArg.pageNumber} of ${pageCount} | Confidential Enterprise Asset Record`,
        14,
        202
      );
    }
  });

  doc.save(filename);
};
