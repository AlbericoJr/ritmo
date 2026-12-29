'use client';
import { isComplete, weekDays, WEEKDAYS, type HabitData } from '@/lib/habits';
import { ArrowRight } from 'lucide-react';
import { memo, useMemo } from 'react';

export const WeeklyInsights = memo(function WeeklyInsights({
  data,
  today,
  onDay,
  onHelp,
}: {
  data: HabitData;
  today: string;
  onDay: (day: string) => void;
  onHelp: () => void;
}) {
  const columns = useMemo(() => {
    const active = data.habits.filter((h) => !h.archived_at);
    const days = weekDays(today);
    const weekSet = new Set(days);
    const completedKeys = new Set<string>();
    for (const c of data.checkins) {
      if (weekSet.has(c.completed_on) && isComplete(c)) {
        completedKeys.add(`${c.habit_id}:${c.completed_on}`);
      }
    }
    return days.map((day, i) => {
      let due = 0;
      let complete = 0;
      for (const h of active) {
        if (day >= h.start_date && h.weekdays.includes(i)) {
          due++;
          if (completedKeys.has(`${h.id}:${day}`)) complete++;
        }
      }
      const value = due ? Math.round((complete / due) * 100) : 0;
      return { day, label: WEEKDAYS[i], due, complete, value };
    });
  }, [data.habits, data.checkins, today]);

  return (
    <section className="insights-grid">
      <div className="panel weekly-panel">
        <div className="section-heading">
          <div>
            <h2>Um olhar para sua semana</h2>
            <p>Todo pequeno esforço merece ser visto.</p>
          </div>
          <span className="subtle-badge">Esta semana</span>
        </div>
        <div className="week-chart">
          {columns.map(({ day, label, due, complete, value }) => (
            <button
              key={day}
              disabled={day > today}
              onClick={() => onDay(day)}
              className={`chart-column ${day === today ? 'current' : ''}`}
              aria-label={`${label}: ${complete} de ${due} hábitos concluídos`}
            >
              <span className="chart-value">{day > today ? '—' : `${value}%`}</span>
              <span className="chart-track">
                <i style={{ transform: `scaleY(${Math.max(value, 3) / 100})` }} />
                {day > today && <span />}
              </span>
              <span className="chart-day">{label}</span>
            </button>
          ))}
        </div>
        <div className="chart-note">
Hábitos concluídos{' '}
          <span className="chart-note-right">Um dia de cada vez.</span>
        </div>
      </div>
      <div className="growth-card">
        <div className="growth-copy">
          <h2>
            Você não precisa
            <br />
            ser perfeito.
            <br />
            <span className="growth-accent">Só precisa continuar.</span>
          </h2>
          <p>
            O que você faz um pouco a cada dia
            <br />
            muda muito ao longo do tempo.
          </p>
          <button onClick={onHelp}>
            Encontre o seu ritmo <ArrowRight size={16} />
          </button>
        </div>
        <svg className="plant-art" viewBox="0 0 180 230" fill="none" aria-hidden="true">
          <ellipse cx="100" cy="219" rx="57" ry="8" fill="var(--track)" opacity=".35" />
          <path
            d="M96 189C88 137 104 102 102 64"
            stroke="var(--accent-text)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M101 139C139 141 156 116 151 94C119 90 101 110 101 139Z" fill="var(--map-2)" />
          <path d="M97 165C57 159 39 133 46 110C78 111 100 132 97 165Z" fill="var(--map-1)" />
          <path d="M101 103C75 96 65 75 72 56C98 63 107 82 101 103Z" fill="var(--map-3)" />
          <path d="M103 79C128 63 135 43 128 27C104 36 96 57 103 79Z" fill="var(--chart-fill)" />
          <path
            d="M102 138L139 108M95 162L59 124M101 98L79 69M103 76L122 42"
            stroke="var(--accent-text)"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <path d="M65 178H130L120 213H76L65 178Z" fill="var(--amber-soft)" />
          <path d="M66 179H131" stroke="var(--amber-fill)" strokeWidth="4" strokeLinecap="round" />
          <path d="M84 184L88 207M110 184L106 207" stroke="var(--amber-fill)" strokeWidth="2" />
        </svg>
      </div>
    </section>
  );
});
