'use client';
import { HabitIcon } from '@/components/shared/habit-icon';
import { habitStreak, streakLabel, weeklyProgress, type Habit, type HabitData } from '@/lib/habits';
import { ArrowDownToLine, ChevronRight } from 'lucide-react';
import { memo } from 'react';

export const HabitRankings = memo(function HabitRankings({
  data,
  today,
  onExport,
  onDetail,
}: {
  data: HabitData;
  today: string;
  onExport: () => void;
  onDetail: (habit: Habit) => void;
}) {
  const active = data.habits.filter((h) => !h.archived_at);
  return (
    <section className="panel rankings">
      <div className="section-heading">
        <div>
          <h2>Cada hábito tem a sua história</h2>
          <p>Desempenho na semana atual.</p>
        </div>
        <button className="button secondary" onClick={onExport}>
          <ArrowDownToLine size={16} />
          Exportar
        </button>
      </div>
      {active.length ? (
        active.map((h) => {
          const w = weeklyProgress(h, data.checkins, today);
          return (
            <button
              className={`ranking-row tone-${h.color}`}
              key={h.id}
              onClick={() => onDetail(h)}
            >
              <span className="habit-icon">
                <HabitIcon name={h.icon} />
              </span>
              <div>
                <strong>{h.name}</strong>
                <span>{streakLabel(habitStreak(h, data.checkins, today))}</span>
              </div>
              <div className="ranking-progress">
                <div className="habit-progress">
                  <i style={{ transform: `scaleX(${w.percent / 100})` }} />
                </div>
                <span>
                  {w.done}/{w.total}
                </span>
              </div>
              <strong>{w.percent}%</strong>
              <ChevronRight size={17} />
            </button>
          );
        })
      ) : (
        <p className="empty-inline">Crie um hábito para começar a acompanhar sua evolução.</p>
      )}
    </section>
  );
});
