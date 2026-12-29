'use client';
import {
  addDays,
  formatDay,
  isComplete,
  mapFilterHabits,
  weekday,
  type HabitData,
} from '@/lib/habits';
import {
  initialMapDay,
  mapRange,
  nextMapDay,
  MAP_NAV_KEYS,
} from '@/lib/map-navigation';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';

const ActivityMap = memo(function ActivityMap({
  data,
  today,
  onSelect,
}: {
  data: HabitData;
  today: string;
  onSelect: (day: string) => void;
}) {
  const [year, setYear] = useState(Number(today.slice(0, 4))),
    [habitId, setHabitId] = useState('all'),
    [showInfo, setShowInfo] = useState(false),
    [focusedDay, setFocusedDay] = useState(() =>
      initialMapDay(Number(today.slice(0, 4)), today),
    );
  const currentYear = Number(today.slice(0, 4));
  const scrollRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef(new Map<string, HTMLButtonElement>());
  useEffect(() => {
    const el = scrollRef.current;
    if (el && year === currentYear && el.scrollWidth > el.clientWidth) {
      const startDay = addDays(`${year}-01-01`, -weekday(`${year}-01-01`));
      const week = Math.floor(
        (Date.parse(`${today}T12:00Z`) - Date.parse(`${startDay}T12:00Z`)) / 604800000,
      );
      el.scrollLeft = Math.max(0, week * 17 - el.clientWidth * 0.65);
    } else if (el) el.scrollLeft = 0;
  }, [year, currentYear, today]);

  const filterHabits = useMemo(() => mapFilterHabits(data.habits), [data.habits]);
  const activeHabitId =
    habitId === 'all' || filterHabits.some((h) => h.id === habitId) ? habitId : 'all';

  const { columns, weekGrid, yearlyCount, activeDays } = useMemo(() => {
    const selectedHabits =
      activeHabitId === 'all' ? data.habits : data.habits.filter((h) => h.id === activeHabitId);
    const ids = new Set(selectedHabits.map((h) => h.id));
    const habitsByWeekday: Array<Array<{ start_date: string; archived_at: string | null }>> =
      Array.from({ length: 7 }, () => []);
    for (const h of selectedHabits) {
      for (const dow of h.weekdays) {
        if (dow >= 0 && dow < 7) habitsByWeekday[dow].push(h);
      }
    }

    const counts = new Map<string, number>();
    const yearPrefix = String(year);
    let totalYearly = 0;
    const yearActiveDates = new Set<string>();
    for (const c of data.checkins) {
      if (!isComplete(c) || c.completed_on > today) continue;
      if (activeHabitId !== 'all' && c.habit_id !== activeHabitId) continue;
      counts.set(c.completed_on, (counts.get(c.completed_on) ?? 0) + 1);
      if (ids.has(c.habit_id) && c.completed_on.startsWith(yearPrefix)) {
        totalYearly++;
        yearActiveDates.add(c.completed_on);
      }
    }

    const first = `${year}-01-01`;
    const last = `${year}-12-31`;
    const start = addDays(first, -weekday(first));
    const cols = Math.ceil(
      ((Date.parse(`${last}T12:00Z`) - Date.parse(`${start}T12:00Z`)) / 86400000 + 1) / 7,
    );

    const grid = Array.from({ length: cols }, (_, w) => {
      const days = Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d));
      const monthDay = days.find((d) => d.slice(8) === '01' && d >= first && d <= last);
      const monthLabel = monthDay
        ? formatDay(monthDay, { month: 'short' }).replace('.', '')
        : w === 0
          ? 'jan'
          : '';
      const cells = days.map((day, dow) => {
        const outside = day < first || day > last;
        const count = counts.get(day) ?? 0;
        let due = 0;
        if (count > 0) {
          for (const h of habitsByWeekday[dow]) {
            if (day >= h.start_date && (!h.archived_at || day <= h.archived_at)) due++;
          }
        }
        const level = !count
          ? 0
          : Math.min(4, Math.max(1, Math.ceil((count / Math.max(due, count)) * 4)));
        const label = `${formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' })}: ${count} ${count === 1 ? 'hábito concluído' : 'hábitos concluídos'}`;
        return { day, dow, outside, level, label };
      });
      return { key: days[0], monthLabel, cells };
    });

    return {
      columns: cols,
      weekGrid: grid,
      yearlyCount: totalYearly,
      activeDays: yearActiveDates.size,
    };
  }, [data.habits, data.checkins, activeHabitId, year, today]);

  // Roving tabindex: um único ponto de Tab para a grade inteira. O dia do
  // ponto de Tab é o último focado trazido para o ano exibido, então trocar
  // de ano ou de filtro nunca deixa o Tab apontando para célula inexistente.
  const range = mapRange(year, today);
  const tabDay =
    focusedDay >= range.first && focusedDay <= range.last
      ? focusedDay
      : initialMapDay(year, today, focusedDay);
  const onGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(MAP_NAV_KEYS as readonly string[]).includes(event.key)) return;
    const cell = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-day]');
    if (!cell?.dataset.day) return;
    event.preventDefault();
    const next = nextMapDay(cell.dataset.day, event.key, range);
    if (!next || next === cell.dataset.day) return;
    setFocusedDay(next);
    cellRefs.current.get(next)?.focus();
  };

  return (
    <section className="panel activity-panel" aria-label="Mapa de atividade anual">
      <div className="section-heading">
        <div>
          <div className="title-with-info">
            <h2>Sua constância, em cores</h2>
            <button
              type="button"
              className="info-button"
              aria-label="Como ler o mapa de atividade"
              aria-expanded={showInfo}
              aria-controls="activity-map-info"
              title="Cada quadrado representa um dia; a intensidade indica a proporção de hábitos concluídos."
              onClick={() => setShowInfo((open) => !open)}
            >
              <Info size={15} aria-hidden="true" />
            </button>
          </div>
          <p>Cada quadradinho é um passo na direção de quem você quer ser.</p>
          {showInfo && (
            <p id="activity-map-info" className="map-info-note" role="note">
              Cada quadrado representa um dia; a intensidade indica a proporção de hábitos
              concluídos.
            </p>
          )}
        </div>
        <div className="map-controls">
          <select
            aria-label="Filtrar mapa por hábito"
            value={activeHabitId}
            onChange={(e) => setHabitId(e.target.value)}
          >
            <option value="all">Todos os hábitos</option>
            {filterHabits.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
          <div className="year-control">
            <button
              className="icon-button"
              aria-label="Ano anterior"
              onClick={() => setYear(year - 1)}
              disabled={year <= currentYear - 5}
            >
              <ChevronLeft size={15} />
            </button>
            <strong>{year}</strong>
            <button
              className="icon-button"
              aria-label="Próximo ano"
              disabled={year >= currentYear}
              onClick={() => setYear(year + 1)}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>
      <div className="map-scroll" ref={scrollRef}>
        <div className="contribution-map" style={{ minWidth: columns * 17 + 48 }}>
          <div className="map-labels">
            <span>Seg</span>
            <span>Qua</span>
            <span>Sex</span>
          </div>
          <p className="sr-only" id="map-keyboard-help">
            Grade de dias do ano. Use as setas para navegar entre os dias: para baixo e
            para cima muda o dia, para a direita e para a esquerda muda a semana. Home e
            End vão ao início e ao fim do ano; Page Down e Page Up avançam ou voltam
            quatro semanas. Pressione Enter para ver o dia focado.
          </p>
          <div
            className="map-weeks"
            role="grid"
            aria-label={`Dias de ${year}`}
            aria-describedby="map-keyboard-help"
            aria-rowcount={7}
            aria-colcount={columns}
            onKeyDown={onGridKeyDown}
          >
            {weekGrid.map((week, index) => (
              <div className="map-week" role="presentation" key={week.key}>
                <span className="month-label">{week.monthLabel}</span>
                {week.cells.map(({ day, dow, outside, level, label }) => (
                  <span
                    key={day}
                    className="map-cell-wrap"
                    role="gridcell"
                    aria-rowindex={dow + 1}
                    aria-colindex={index + 1}
                  >
                    <button
                      ref={(el) => {
                        if (el) cellRefs.current.set(day, el);
                        else cellRefs.current.delete(day);
                      }}
                      data-day={day}
                      className={`map-cell level-${level} ${outside ? 'outside' : ''} ${day > today ? 'future' : ''} ${day === today ? 'today' : ''}`}
                      disabled={outside || day > today}
                      tabIndex={day === tabDay ? 0 : -1}
                      title={label}
                      aria-label={label}
                      onFocus={() => setFocusedDay(day)}
                      onClick={() => onSelect(day)}
                    />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="map-footer">
        <p>
          <strong>{yearlyCount.toLocaleString('pt-BR')}</strong> hábitos concluídos em{' '}
          <strong>{activeDays}</strong> dias{year === currentYear ? ' neste ano' : ` em ${year}`}
        </p>
        <div className="map-legend">
          <span>Menos</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <i className={`map-cell level-${l}`} key={l} />
          ))}
          <span>Mais</span>
        </div>
      </div>
    </section>
  );
});

export default ActivityMap;
