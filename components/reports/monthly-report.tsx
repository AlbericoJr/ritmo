'use client';

import { addDays, formatDay, type HabitData } from '@/lib/habits';
import { measuredText, monthlyReport, reportCsv, type MonthlyReport } from '@/lib/monthly-report';
import { CalendarDays, FileDown, FileSpreadsheet, FileText } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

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
  const [pdf, setPdf] = useState<{ report: MonthlyReport; href: string | null } | null>(null);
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

  const pdfHref = pdf?.report === report ? pdf.href : null;
  const pdfError = pdf?.report === report && !pdf.href;

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    void import('@/lib/report-pdf')
      .then(async ({ createReportPdf, loadReportFonts }) => {
        const fonts = await loadReportFonts();
        if (!active) return;
        url = URL.createObjectURL(createReportPdf(report, fonts).output('blob'));
        setPdf({ report, href: url });
      })
      .catch(() => {
        if (active) setPdf({ report, href: null });
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [report]);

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
            onChange={(event) => setSelectedMonth(event.target.value)}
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
          {pdfHref ? (
            <a
              className="button secondary report-download"
              aria-label="Baixar PDF"
              href={pdfHref}
              download={`ritmo-relatorio-${month}.pdf`}
            >
              <FileDown size={16} /> PDF
            </a>
          ) : (
            <button className="button secondary" disabled>
              <FileDown size={16} /> {pdfError ? 'PDF indisponível' : 'Preparando PDF…'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
