import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { activityStreak, dailyGoal, habitStreak, isDone, parseQuantity, weeklyProgress } from '../lib/habits.ts';
import { applyChange, cacheView, isPermanentSyncConflict } from '../lib/offline-data.ts';
import { measuredText, monthlyReport, reportCsv } from '../lib/monthly-report.ts';
import { bytesToBase64, createReportPdf } from '../lib/report-pdf.ts';

const habit = {
  id: 'habit', user_id: 'owner', name: 'Beber água', description: '', category: 'Saúde',
  icon: 'droplet', color: 'blue', start_date: '2026-11-02', archived_at: null,
  created_at: '2026-11-02T00:00:00Z', weekdays: [0,1,2,3,4,5,6], goal_amount: 2, goal_unit: 'L',
};
const entry = (date, amount, target = 2, unit = 'L') => ({
  habit_id: 'habit', user_id: 'owner', completed_on: date, amount, target_amount: target, unit,
});

test('progresso parcial não conta como meta nem como sequência', () => {
  const records = [entry('2026-11-02', 2), entry('2026-11-03', 1.25)];
  assert.equal(isDone(records, 'habit', '2026-11-03'), false);
  assert.equal(weeklyProgress(habit, records, '2026-11-03').done, 1);
  assert.equal(activityStreak(records, '2026-11-04'), 0);
  assert.equal(habitStreak(habit, records, '2026-11-04'), 0);
});

test('edição da meta não reclassifica registros antigos ou binários', () => {
  const updated = { ...habit, goal_amount: 3, goal_unit: 'litros' };
  assert.deepEqual(dailyGoal(updated, entry('2026-11-02', 2)), { amount: 2, target: 2, unit: 'L' });
  assert.deepEqual(dailyGoal(updated, { habit_id: habit.id, user_id: 'owner', completed_on: '2026-11-02' }),
    { amount: 1, target: 1, unit: null });
  assert.deepEqual(dailyGoal(updated), { amount: 0, target: 3, unit: 'litros' });
});

test('quantidade admite vírgula e precisão de milésimos, com limites', () => {
  assert.equal(parseQuantity(' 0,125 '), .125);
  assert.equal(parseQuantity('.5'), .5);
  for (const invalid of ['', '0x10', '1e6', '-0,25', '1,1234', '1000001']) assert.ok(Number.isNaN(parseQuantity(invalid)));
});

test('fila offline reaplica quantidades absolutas sem duplicar e preserva ordem', () => {
  const snapshot = { habits: [habit], checkins: [] };
  const first = { id: 'one', kind: 'progress', habitId: habit.id, day: '2026-11-02', entry: entry('2026-11-02', .5) };
  const next = { ...first, id: 'two', entry: entry('2026-11-02', 2.25) };
  assert.deepEqual(applyChange(applyChange(snapshot, first), first).checkins, [first.entry]);
  const view = cacheView({ sessionKey: 'fixture', snapshot, pending: [first, next] });
  assert.deepEqual(view.checkins, [next.entry]);
  assert.deepEqual(applyChange(view, { ...next, entry: null }).checkins, []);
});

test('relatório mensal ignora dias futuros e soma quantidades sem misturar unidades', () => {
  const checkins = [entry('2026-11-02', .125), entry('2026-11-03', 2.1),
    entry('2026-11-04', 400, 500, 'mL'), entry('2026-11-05', 2)];
  const report = monthlyReport({ habits: [habit], checkins }, '2026-11', '2026-11-04');
  assert.deepEqual([report.planned, report.completed, report.activeDays, report.percent], [3, 1, 1, 33]);
  assert.equal(measuredText(report.rows[0].totals), '2,225 L · 400 mL');
});

test('CSV protege fórmulas em nomes e preserva aspas e separadores', () => {
  const report = monthlyReport({ habits: [{ ...habit, name: ' =HYPERLINK("x";"y")' }], checkins: [] }, '2026-11', '2026-11-04');
  const csv = reportCsv(report);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.ok(csv.includes('"\' =HYPERLINK(""x"";""y"")"'));
});

test('PDF exporta documento paginado quando o relatório contém muitos hábitos', () => {
  const habits = Array.from({ length: 44 }, (_, index) => ({ ...habit, id: String(index), name: `Hábito ${index + 1}` }));
  const report = monthlyReport({ habits, checkins: [] }, '2026-11', '2026-11-04');
  const font = style => readFileSync(new URL(`../public/fonts/ritmo-report-${style}.ttf`, import.meta.url), 'base64');
  const document = createReportPdf(report, { regular: font('regular'), bold: font('bold') });
  assert.ok(document.getNumberOfPages() > 1);
  assert.ok(document.output().startsWith('%PDF-'));
});

test('conflitos permanentes do Postgres liberam a fila sem descartar erros de acesso ou rede', () => {
  for (const code of ['P0002', '22023', '22P02', '23503', '23505', '23514']) {
    assert.equal(isPermanentSyncConflict({ code }), true);
  }
  for (const error of [null, undefined, {}, { code: '42501' }, { code: '57014' }, { code: 'PGRST301' }]) {
    assert.equal(isPermanentSyncConflict(error), false);
  }
});

test('bytesToBase64 converte buffers grandes em blocos sem estourar a pilha', () => {
  const bytes = Uint8Array.from({ length: 150_000 }, (_, i) => i % 256);
  assert.equal(bytesToBase64(bytes), Buffer.from(bytes).toString('base64'));
});
