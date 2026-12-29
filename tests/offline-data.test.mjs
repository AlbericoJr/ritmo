import assert from 'node:assert/strict';
import test from 'node:test';
import { applyChange, cacheView, EMPTY_DATA, isPermanentSyncConflict } from '../lib/offline-data.ts';

const habit = (overrides = {}) => ({
  id: 'h1',
  user_id: 'u1',
  name: 'Ler 20 minutos',
  description: '',
  category: 'Aprendizado',
  icon: 'book',
  color: 'orange',
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  start_date: '2026-11-01',
  archived_at: null,
  created_at: '2026-11-01T12:00:00Z',
  ...overrides,
});

const checkin = (habitId, day, amount = 1) => ({
  habit_id: habitId,
  user_id: 'u1',
  completed_on: day,
  amount,
  target_amount: 1,
  unit: null,
});

test('create é idempotente e não duplica hábito com o mesmo id', () => {
  const first = habit({ id: 'h1', name: 'Original' });
  const duplicate = habit({ id: 'h1', name: 'Duplicado' });
  const state1 = applyChange(EMPTY_DATA, { id: 'c1', kind: 'create', habit: first });
  const state2 = applyChange(state1, { id: 'c2', kind: 'create', habit: duplicate });
  assert.equal(state2.habits.length, 1);
  assert.equal(state2.habits[0].name, 'Original');
});

test('update altera somente o hábito alvo e preserva os demais campos', () => {
  const snapshot = { habits: [habit({ id: 'h1' }), habit({ id: 'h2', name: 'Correr' })], checkins: [] };
  const next = applyChange(snapshot, {
    id: 'c1',
    kind: 'update',
    habitId: 'h1',
    fields: { name: 'Ler 30 minutos', archived_at: '2026-11-10' },
  });
  assert.equal(next.habits[0].name, 'Ler 30 minutos');
  assert.equal(next.habits[0].archived_at, '2026-11-10');
  assert.equal(next.habits[0].category, 'Aprendizado');
  assert.equal(next.habits[1].name, 'Correr');
});

test('remove apaga o hábito e suas marcações sem afetar outros hábitos', () => {
  const snapshot = {
    habits: [habit({ id: 'h1' }), habit({ id: 'h2', name: 'Água' })],
    checkins: [checkin('h1', '2026-11-01'), checkin('h1', '2026-11-02'), checkin('h2', '2026-11-01')],
  };
  const next = applyChange(snapshot, { id: 'c1', kind: 'remove', habitId: 'h1' });
  assert.deepEqual(next.habits.map((h) => h.id), ['h2']);
  assert.deepEqual(next.checkins.map((c) => c.habit_id), ['h2']);
});

test('cacheView reaplica sequência completa sem mutar o snapshot original', () => {
  const snapshot = { habits: [habit({ id: 'h1' })], checkins: [checkin('h1', '2026-11-01')] };
  const h2 = habit({ id: 'h2', name: 'Meditar' });
  const view = cacheView({
    sessionKey: 'sess:aal1',
    snapshot,
    pending: [
      { id: 'c1', kind: 'create', habit: h2 },
      { id: 'c2', kind: 'progress', habitId: 'h2', day: '2026-11-02', entry: checkin('h2', '2026-11-02') },
      { id: 'c3', kind: 'update', habitId: 'h1', fields: { archived_at: '2026-11-02' } },
      { id: 'c4', kind: 'progress', habitId: 'h1', day: '2026-11-01', entry: null },
    ],
  });
  assert.equal(snapshot.habits.length, 1);
  assert.equal(snapshot.habits[0].archived_at, null);
  assert.equal(snapshot.checkins.length, 1);

  assert.equal(view.habits.length, 2);
  assert.equal(view.habits[0].archived_at, '2026-11-02');
  assert.deepEqual(view.checkins.map((c) => `${c.habit_id}:${c.completed_on}`), ['h2:2026-11-02']);
});

test('isPermanentSyncConflict distingue violações permanentes de erros transitórios e RLS', () => {
  assert.equal(isPermanentSyncConflict({ code: 'P0002' }), true);
  assert.equal(isPermanentSyncConflict({ code: '22023' }), true);
  assert.equal(isPermanentSyncConflict({ code: '23514' }), true);
  assert.equal(isPermanentSyncConflict({ code: '42501' }), false);
  assert.equal(isPermanentSyncConflict({ code: '08006' }), false);
  assert.equal(isPermanentSyncConflict(null), false);
});
