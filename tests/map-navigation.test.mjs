import test from 'node:test';
import assert from 'node:assert/strict';
import { clampMapDay, initialMapDay, mapRange, nextMapDay } from '../lib/map-navigation.ts';

// 2026-12-21 é uma segunda-feira; o ano corrente termina "hoje" no mapa.
const range2026 = mapRange(2026, '2026-12-21');
const range2025 = mapRange(2025, '2026-12-21');

test('intervalo do ano corrente termina hoje e o de ano passado em 31/12', () => {
  assert.deepEqual(range2026, { first: '2026-01-01', last: '2026-12-21' });
  assert.deepEqual(range2025, { first: '2025-01-01', last: '2025-12-31' });
});

test('ponto de Tab inicial é hoje no ano corrente e 1º de janeiro em ano passado', () => {
  assert.equal(initialMapDay(2026, '2026-12-21'), '2026-12-21');
  assert.equal(initialMapDay(2025, '2026-12-21'), '2025-01-01');
});

test('trocar de ano mantém mês e dia do último foco, parando em hoje', () => {
  assert.equal(initialMapDay(2025, '2026-12-21', '2026-06-15'), '2025-06-15');
  assert.equal(initialMapDay(2026, '2026-12-21', '2025-12-25'), '2026-12-21');
  assert.equal(initialMapDay(2025, '2026-12-21', '2024-02-29'), '2025-02-28');
});

test('setas seguem a geometria: baixo/cima é o dia, direita/esquerda é a semana', () => {
  assert.equal(nextMapDay('2026-06-15', 'ArrowDown', range2026), '2026-06-16');
  assert.equal(nextMapDay('2026-06-15', 'ArrowUp', range2026), '2026-06-14');
  assert.equal(nextMapDay('2026-06-15', 'ArrowRight', range2026), '2026-06-22');
  assert.equal(nextMapDay('2026-06-15', 'ArrowLeft', range2026), '2026-06-08');
});

test('baixo no domingo vira a semana e cima na segunda volta', () => {
  assert.equal(nextMapDay('2026-12-20', 'ArrowDown', range2026), '2026-12-21');
  assert.equal(nextMapDay('2026-12-21', 'ArrowUp', range2026), '2026-12-20');
});

test('setas param nas bordas do intervalo, sem dar a volta', () => {
  assert.equal(nextMapDay('2026-01-01', 'ArrowUp', range2026), null);
  assert.equal(nextMapDay('2026-01-05', 'ArrowLeft', range2026), null);
  assert.equal(nextMapDay('2026-12-21', 'ArrowDown', range2026), null);
  assert.equal(nextMapDay('2026-12-21', 'ArrowRight', range2026), null);
  assert.equal(nextMapDay('2025-12-31', 'ArrowDown', range2025), null);
  assert.equal(nextMapDay('2025-12-25', 'ArrowRight', range2025), null);
});

test('Home e End vão ao início e ao fim do ano exibido', () => {
  assert.equal(nextMapDay('2026-06-15', 'Home', range2026), '2026-01-01');
  assert.equal(nextMapDay('2026-06-15', 'End', range2026), '2026-12-21');
  assert.equal(nextMapDay('2025-06-15', 'End', range2025), '2025-12-31');
});

test('PageDown e PageUp movem quatro semanas e param na borda', () => {
  assert.equal(nextMapDay('2026-06-15', 'PageDown', range2026), '2026-07-13');
  assert.equal(nextMapDay('2026-06-15', 'PageUp', range2026), '2026-05-18');
  assert.equal(nextMapDay('2026-12-01', 'PageDown', range2026), '2026-12-21');
  assert.equal(nextMapDay('2026-01-15', 'PageUp', range2026), '2026-01-01');
});

test('tecla fora da navegação não move e clamp mantém o dia no intervalo', () => {
  assert.equal(nextMapDay('2026-06-15', 'Enter', range2026), null);
  assert.equal(nextMapDay('2026-06-15', 'a', range2026), null);
  assert.equal(clampMapDay('2025-12-31', range2026), '2026-01-01');
  assert.equal(clampMapDay('2027-01-01', range2026), '2026-12-21');
  assert.equal(clampMapDay('2026-06-15', range2026), '2026-06-15');
});
