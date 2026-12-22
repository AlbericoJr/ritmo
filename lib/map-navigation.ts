import { addDays } from './habits.ts';

/**
 * Navegação por teclado do mapa anual (PR 2B).
 *
 * Geometria real do componente: colunas são semanas (segunda a domingo) e
 * linhas são os dias da semana. As setas seguem o visual:
 * direita/esquerda = semana seguinte/anterior (mesmo dia da semana, ±7),
 * baixo/cima = dia seguinte/anterior (±1).
 *
 * O intervalo válido é o ano exibido até hoje: dias fora do ano e dias
 * futuros não são navegáveis, como já acontece com o clique.
 */
export type MapRange = { first: string; last: string };

export function mapRange(year: number, today: string): MapRange {
  const first = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const last = today < yearEnd ? today : yearEnd;
  return { first, last: last < first ? first : last };
}

export function clampMapDay(day: string, range: MapRange): string {
  if (day < range.first) return range.first;
  if (day > range.last) return range.last;
  return day;
}

function isLeapYear(year: number) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/**
 * Dia que recebe o ponto de Tab do mapa: o dia preferido (último focado)
 * trazido para o ano exibido quando existe; senão hoje, se o ano exibido é
 * o atual; senão 1º de janeiro do ano exibido. Sempre dentro do intervalo.
 */
export function initialMapDay(year: number, today: string, preferred?: string): string {
  const range = mapRange(year, today);
  if (preferred) {
    const monthDay =
      preferred.slice(5) === '02-29' && !isLeapYear(year) ? '02-28' : preferred.slice(5);
    return clampMapDay(`${year}-${monthDay}`, range);
  }
  if (today >= range.first && today <= range.last) return today;
  return range.first;
}

const ARROW_STEPS: Record<string, number> = {
  ArrowDown: 1,
  ArrowUp: -1,
  ArrowRight: 7,
  ArrowLeft: -7,
};

export const MAP_NAV_KEYS = [
  'ArrowDown',
  'ArrowUp',
  'ArrowRight',
  'ArrowLeft',
  'Home',
  'End',
  'PageDown',
  'PageUp',
] as const;

/**
 * Próximo dia focado para uma tecla, ou null quando a tecla não navega ou
 * o movimento sairia do intervalo (setas param na borda, sem dar a volta).
 * Home/End vão ao início/fim do ano exibido; PageDown/PageUp avançam ou
 * voltam quatro semanas, parando na borda.
 */
export function nextMapDay(day: string, key: string, range: MapRange): string | null {
  if (key === 'Home') return range.first;
  if (key === 'End') return range.last;
  if (key === 'PageDown') return clampMapDay(addDays(day, 28), range);
  if (key === 'PageUp') return clampMapDay(addDays(day, -28), range);
  const step = ARROW_STEPS[key];
  if (step === undefined) return null;
  const next = addDays(day, step);
  return next < range.first || next > range.last ? null : next;
}
