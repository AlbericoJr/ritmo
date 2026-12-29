import assert from 'node:assert/strict';
import test from 'node:test';
import { upcomingReminders, zonedTimeToEpoch } from '../lib/reminder-schedule.ts';

const habit = (overrides = {}) => ({
  id: 'h1',
  user_id: 'u1',
  name: 'Ler',
  description: '',
  category: 'Aprendizado',
  icon: 'book',
  color: 'green',
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  start_date: '2026-01-01',
  archived_at: null,
  created_at: '2026-01-01T00:00:00Z',
  remind_at: '07:30',
  remind_timezone: 'America/Recife',
  ...overrides,
});

// 2026-12-22 is a Tuesday; Recife is UTC-3 year-round.
const at = (iso) => Date.parse(iso);

test('converte horário do hábito no fuso dele para o instante certo', () => {
  assert.equal(
    zonedTimeToEpoch('2026-12-22', '07:30', 'America/Recife'),
    at('2026-12-22T10:30:00Z'),
  );
  assert.equal(zonedTimeToEpoch('2026-12-22', '25:00', 'America/Recife'), null);
  assert.equal(zonedTimeToEpoch('2026-12-22', '', 'America/Recife'), null);
});

test('agenda o lembrete de hoje ainda pendente com a tag do servidor', () => {
  const [reminder] = upcomingReminders([habit()], [], at('2026-12-22T09:00:00Z'));
  assert.equal(reminder.at, at('2026-12-22T10:30:00Z'));
  assert.equal(reminder.dueDate, '2026-12-22');
  assert.equal(reminder.tag, 'ritmo-h1-2026-12-22');
});

test('não agenda hábito concluído, arquivado ou fora do dia programado', () => {
  const now = at('2026-12-22T09:00:00Z');
  const done = [{ habit_id: 'h1', user_id: 'u1', completed_on: '2026-12-22' }];
  // Tomorrow is still armed even when today is done.
  assert.equal(upcomingReminders([habit()], done, now)[0].dueDate, '2026-12-23');
  assert.deepEqual(upcomingReminders([habit({ archived_at: '2026-12-20' })], [], now), []);
  // Tuesday is weekday 1; a Monday-only habit fires next on Monday 28/12,
  // outside the today+tomorrow window.
  assert.deepEqual(upcomingReminders([habit({ weekdays: [0] })], [], now), []);
  assert.deepEqual(upcomingReminders([habit({ remind_at: null })], [], now), []);
});

test('lembrete de minutos atrás ainda dispara ao voltar ao app', () => {
  const [reminder] = upcomingReminders([habit()], [], at('2026-12-22T10:33:00Z'));
  assert.equal(reminder.dueDate, '2026-12-22');
  // Past the grace window, only tomorrow remains.
  const [next] = upcomingReminders([habit()], [], at('2026-12-22T11:00:00Z'));
  assert.equal(next.dueDate, '2026-12-23');
});

test('virada de dia arma o lembrete da manhã seguinte', () => {
  const [reminder] = upcomingReminders(
    [habit({ remind_at: '06:00' })],
    [],
    at('2026-12-23T02:00:00Z'), // 23:00 on 22/12 in Recife
  );
  assert.equal(reminder.dueDate, '2026-12-23');
  assert.equal(reminder.at, at('2026-12-23T09:00:00Z'));
});

test('ordena vários hábitos pelo horário', () => {
  const reminders = upcomingReminders(
    [habit({ id: 'tarde', remind_at: '18:00' }), habit({ id: 'cedo', remind_at: '07:30' })],
    [],
    at('2026-12-22T09:00:00Z'),
  );
  assert.deepEqual(reminders.slice(0, 2).map((r) => r.habitId), ['cedo', 'tarde']);
});

test('fuso inválido não interrompe o agendamento dos outros hábitos', () => {
  assert.equal(zonedTimeToEpoch('2026-12-22', '07:30', 'Invalid/Timezone'), null);
  const reminders = upcomingReminders(
    [habit({ id: 'invalido', remind_timezone: 'Invalid/Timezone' }), habit({ id: 'valido' })],
    [],
    at('2026-12-22T09:00:00Z'),
  );
  assert.ok(reminders.some((r) => r.habitId === 'valido'));
});
