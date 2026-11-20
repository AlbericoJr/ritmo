import { addDays, formatDay, formatQuantity, isComplete, isScheduled, weekDays, type HabitData } from './habits.ts';

export function monthlyReport(data: HabitData, month: string, today: string) {
  const first = `${month}-01`;
  const days: string[] = [];
  for (let day = first; day.startsWith(month) && day <= today; day = addDays(day, 1)) days.push(day);
  const daySet = new Set(days);
  const weekTotals = new Map<string, { first: string; last: string; completed: number; planned: number }>();
  for (const day of days) {
    const monday = weekDays(day)[0];
    const previous = weekTotals.get(monday);
    if (previous) previous.last = day;
    else weekTotals.set(monday, { first: day, last: day, completed: 0, planned: 0 });
  }
  const activeDays = new Set<string>();
  const rows = data.habits.map(habit => {
    const records = new Map(data.checkins
      .filter(entry => entry.habit_id === habit.id && daySet.has(entry.completed_on))
      .map(entry => [entry.completed_on, entry]));
    let planned = 0;
    let completed = 0;
    const measured = new Map<string, number>();
    for (const day of days) {
      const entry = records.get(day);
      if (!entry && !isScheduled(habit, day)) continue;
      const week = weekTotals.get(weekDays(day)[0])!;
      planned++;
      week.planned++;
      if (entry && isComplete(entry)) {
        completed++;
        week.completed++;
        activeDays.add(day);
      }
      if (entry?.unit) measured.set(entry.unit, (measured.get(entry.unit) ?? 0) + Math.round((entry.amount ?? 1) * 1000));
    }
    return {
      id: habit.id, name: habit.name, category: habit.category, planned, completed,
      percent: planned ? Math.round(completed / planned * 100) : 0,
      totals: [...measured].map(([unit, total]) => ({ unit, amount: total / 1000 })),
    };
  }).filter(row => row.planned > 0);
  const planned = rows.reduce((total, row) => total + row.planned, 0);
  const completed = rows.reduce((total, row) => total + row.completed, 0);
  return {
    month, label: formatDay(first, { month: 'long', year: 'numeric' }), rows, planned, completed,
    percent: planned ? Math.round(completed / planned * 100) : 0,
    activeDays: activeDays.size, first, last: days.at(-1) ?? first, weeks: [...weekTotals.values()],
  };
}

export type MonthlyReport = ReturnType<typeof monthlyReport>;

export function measuredText(totals: MonthlyReport['rows'][number]['totals']) {
  return totals.map(({ unit, amount }) => `${formatQuantity(amount)} ${unit}`).join(' · ');
}

function csvCell(value: string | number) {
  const text = String(value);
  // Spreadsheet apps may execute user-written habit names as formulas.
  const safe = typeof value === 'string' && /^(?:\s*[=+\-@]|[\t\r\n])/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function reportCsv(report: MonthlyReport) {
  const header = ['Mês', 'Hábito', 'Categoria', 'Dias previstos', 'Dias concluídos', 'Taxa (%)', 'Quantidade registrada'];
  const body = report.rows.map(row => [report.month, row.name, row.category, row.planned, row.completed, row.percent, measuredText(row.totals)]);
  return '\uFEFF' + [header, ...body].map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
}
