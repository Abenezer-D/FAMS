import * as XLSX from 'xlsx';

interface ExcelExportOptions {
  title: string;
  columns: { header: string; dataKey: string }[];
  data: Record<string, any>[];
  filename?: string;
}

export const generateExcelReport = ({
  title,
  columns,
  data,
  filename = 'fams_report.xlsx'
}: ExcelExportOptions) => {
  // Format data into clean array of objects with header keys
  const formattedRows = data.map(row => {
    const obj: Record<string, any> = {};
    columns.forEach(col => {
      const val = row[col.dataKey];
      obj[col.header] = val !== undefined && val !== null ? val : '';
    });
    return obj;
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedRows);

  // Set column widths
  const colWidths = columns.map(c => ({
    wch: Math.max(c.header.length + 5, 15)
  }));
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, title.substring(0, 30));

  XLSX.writeFile(workbook, filename);
};
