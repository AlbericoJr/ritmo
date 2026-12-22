'use client';

import { addDays, formatDay, type HabitData } from '@/lib/habits';
import { measuredText, monthlyReport, reportCsv } from '@/lib/monthly-report';
import { CalendarDays, FileDown, FileSpreadsheet, FileText } from 'lucide-react';
import { useMemo, useState } from 'react';

export function MonthlyReportPanel({
  data,
  today,
  notify,
}: {
  data: HabitData;
  today: string;
  notify: (message: string, error?: boolean) => void;
}) {
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7));
  const [pdfState, setPdfState] = useState<'idle' | 'preparing' | 'error'>('idle');
  const month = selectedMonth <= today.slice(0, 7) ? selectedMonth : today.slice(0, 7);
  const months = useMemo(() => {
    const current = today.slice(0, 7);
    const earliest = data.habits.reduce(
      (first, habit) =>
        habit.start_date.slice(0, 7) < first ? habit.start_date.slice(0, 7) : first,
      current,
    );
    const available: string[] = [];
    for (
      let value = current;
      available.length < 12 || (value >= earliest && available.length < 1200);
      value = addDays(value + '-01', -1).slice(0, 7)
    ) {
      available.push(value);
    }
    return available;
  }, [data.habits, today]);
  const report = useMemo(() => monthlyReport(data, month, today), [data, month, today]);

  // jsPDF is heavy, so it is imported only when the user actually exports:
  // opening the reports tab no longer downloads the chunk or renders a PDF
  // nobody asked for.
  async function exportPdf() {
    if (pdfState === 'preparing') return;
    setPdfState('preparing');
    try {
      const { createReportPdf, loadReportFonts } = await import('@/lib/report-pdf');
      const fonts = await loadReportFonts();
      const url = URL.createObjectURL(createReportPdf(report, fonts).output('blob'));
      const link = document.createElement('a');
      link.href = url;
      link.download = `ritmo-relatorio-${month}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setPdfState('idle');
      notify('Relatório PDF preparado.');
    } catch {
      setPdfState('error');
    }
  }

  function exportCsv() {
    const file = new Blob([reportCsv(report)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ritmo-relatorio-${month}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    notify('Relatório CSV preparado.');
  }

  return (
    <section className="panel monthly-panel" aria-label="Relatório mensal">
      <div className="section-heading report-heading">
        <div>
          <div className="title-with-info">
            <FileText size={17} />
            <h2>Relatório mensal</h2>
          </div>
          <p>Compare dias previstos, metas atingidas e quantidades por hábito.</p>
        </div>
        <label className="report-month">
          <CalendarDays size={16} />
          <span className="sr-only">Mês do relatório</span>
          <select
            aria-label="Mês do relatório"
            value={month}
            onChange={(event) => {
              setSelectedMonth(event.target.value);
              setPdfState('idle');
            }}
          >
            {months.map((value) => (
              <option key={value} value={value}>
                {formatDay(value + '-01', { month: 'long', year: 'numeric' })}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="report-summary">
        <div>
          <span>Metas atingidas</span>
          <strong>
            {report.completed}
            <small> / {report.planned}</small>
          </strong>
        </div>
        <div>
          <span>Taxa no período</span>
          <strong>
            {report.percent}
            <small>%</small>
          </strong>
        </div>
        <div>
          <span>Dias ativos</span>
          <strong>{report.activeDays}</strong>
        </div>
      </div>
      {report.rows.length ? (
        <>
          <div className="report-weeks" aria-label="Progresso por semana no mês">
            {report.weeks.map((week) => {
              const percent = week.planned ? Math.round((week.completed / week.planned) * 100) : 0;
              return (
                <div key={week.first} className="report-week">
                  <span>
                    {formatDay(week.first, { day: 'numeric' })}–
                    {formatDay(week.last, { day: 'numeric' })}
                  </span>
                  <div className="report-week-track">
                    <i style={{ transform: `scaleX(${percent / 100})` }} />
                  </div>
                  <strong>{percent}%</strong>
                </div>
              );
            })}
          </div>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th>Hábito</th>
                  <th>Metas atingidas</th>
                  <th>Taxa</th>
                  <th>Quantidade</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">
                      {row.name}
                      <span>{row.category}</span>
                    </th>
                    <td>
                      {row.completed} / {row.planned}
                    </td>
                    <td>{row.percent}%</td>
                    <td>{measuredText(row.totals) || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="empty-inline">Nenhum hábito previsto neste período.</p>
      )}
      <div className="report-footer">
        <p>O mês atual considera os dias até hoje.</p>
        <div className="feature-actions">
          <button className="button secondary" onClick={exportCsv}>
            <FileSpreadsheet size={16} /> CSV
          </button>
          <button
            className="button secondary"
            onClick={() => void exportPdf()}
            disabled={pdfState === 'preparing'}
            aria-label="Baixar PDF"
          >
            <FileDown size={16} />{' '}
            {pdfState === 'preparing'
              ? 'Preparando PDF…'
              : pdfState === 'error'
                ? 'PDF indisponível, tentar de novo'
                : 'PDF'}
          </button>
        </div>
      </div>
    </section>
  );
}
