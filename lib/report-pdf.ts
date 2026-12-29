import { jsPDF } from 'jspdf';
import { formatDay } from './habits.ts';
import { measuredText, type MonthlyReport } from './monthly-report.ts';

type ReportFonts = { regular: string; bold: string };
export const REPORT_FONT_PATHS = ['/fonts/ritmo-report-regular.ttf', '/fonts/ritmo-report-bold.ttf'] as const;

export function bytesToBase64(bytes: Uint8Array): string {
  const chunks: string[] = [];
  const step = 0x2000;
  for (let offset = 0; offset < bytes.length; offset += step) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + step)));
  }
  return btoa(chunks.join(''));
}

let cachedFonts: Promise<ReportFonts> | undefined;
export function loadReportFonts() {
  if (!cachedFonts) {
    cachedFonts = Promise.all(REPORT_FONT_PATHS.map(async path => {
      const response = await fetch(path);
      if (!response.ok) throw new Error('Report font unavailable');
      const bytes = new Uint8Array(await response.arrayBuffer());
      return bytesToBase64(bytes);
    })).then(([regular, bold]) => ({ regular, bold }));
    cachedFonts.catch(() => { cachedFonts = undefined; });
  }
  return cachedFonts;
}

export function createReportPdf(report: MonthlyReport, fonts: ReportFonts) {
  const pdf = new jsPDF({ format: 'a4', unit: 'mm', putOnlyUsedFonts: true, compress: true });
  const family = 'RitmoReport';
  pdf.addFileToVFS('RitmoReport-Regular.ttf', fonts.regular);
  pdf.addFileToVFS('RitmoReport-Bold.ttf', fonts.bold);
  pdf.addFont('RitmoReport-Regular.ttf', family, 'normal');
  pdf.addFont('RitmoReport-Bold.ttf', family, 'bold');
  const left = 16;
  const right = 194;
  let y = 0;
  function heading(first: boolean) {
    pdf.setTextColor('#2f6b45').setFont(family, 'bold').setFontSize(first ? 25 : 17);
    pdf.text('Ritmo', left, 20);
    pdf.setTextColor('#203126').setFontSize(first ? 17 : 13);
    pdf.text('Relatório mensal', left, first ? 31 : 28);
    pdf.setFont(family, 'normal').setFontSize(10).setTextColor('#526254');
    pdf.text(report.label, left, first ? 39 : 35);
    if (first) {
      pdf.setFillColor('#f0e9da').roundedRect(left, 46, right - left, 22, 3, 3, 'F');
      pdf.setFontSize(12).setTextColor('#2f6b45');
      pdf.text(`${report.completed} de ${report.planned} metas atingidas  |  ${report.percent}%  |  ${report.activeDays} dias ativos`, left + 5, 55);
      pdf.setFontSize(9).setTextColor('#526254');
      pdf.text(`Período: ${formatDay(report.first)} a ${formatDay(report.last)}`, left + 5, 63);
    }
    y = first ? 80 : 43;
    pdf.setFillColor('#f0e9da').rect(left, y - 5, right - left, 9, 'F');
    pdf.setFont(family, 'bold').setFontSize(9).setTextColor('#2f6b45');
    pdf.text('Hábito', left + 2, y);
    pdf.text('Metas', 100, y, { align: 'right' });
    pdf.text('Taxa', 121, y, { align: 'right' });
    pdf.text('Quantidade registrada', 129, y);
    y += 10;
  }
  heading(true);
  pdf.setFont(family, 'normal');
  if (!report.rows.length) pdf.text('Nenhum hábito previsto neste período.', left, y);
  for (const row of report.rows) {
    pdf.setFont(family, 'normal').setFontSize(10);
    const name = pdf.splitTextToSize(row.name, 65);
    const totals = pdf.splitTextToSize(measuredText(row.totals).replaceAll(' · ', ', ') || '-', 63);
    const height = Math.max(name.length, totals.length, 1) * 4.5 + 6;
    if (y + height > 277) { pdf.addPage(); heading(false); }
    pdf.setTextColor('#203126').setFont(family, 'normal').setFontSize(10);
    pdf.text(name, left + 2, y);
    pdf.text(`${row.completed}/${row.planned}`, 100, y, { align: 'right' });
    pdf.text(`${row.percent}%`, 121, y, { align: 'right' });
    pdf.text(totals, 129, y);
    y += height - 5;
    pdf.setDrawColor('#d9cfbb').line(left, y, right, y);
    y += 5;
  }
  for (let page = 1; page <= pdf.getNumberOfPages(); page++) {
    pdf.setPage(page).setFontSize(8).setTextColor('#526254');
    pdf.text('Ritmo  |  Relatório de hábitos', left, 287);
    pdf.text(`${page} / ${pdf.getNumberOfPages()}`, right, 287, { align: 'right' });
  }
  return pdf;
}
