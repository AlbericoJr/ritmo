'use client';

import { HabitIcon } from '@/components/shared/habit-icon';
import { milestonePulse, popIn, useGSAP } from '@/lib/motion';
import {
  checkinFor,
  dailyGoal,
  formatDay,
  formatQuantity,
  habitStreak,
  isComplete,
  isScheduled,
  isStreakMilestone,
  WEEKDAYS,
  weeklyProgress,
  type Checkin,
  type Habit,
} from '@/lib/habits';
import {
  Archive,
  BarChart3,
  Bell,
  Check,
  CheckCheck,
  CirclePlus,
  Ellipsis,
  Flame,
  Pencil,
  Target,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export function HabitCard({
  habit,
  checkins,
  days,
  today,
  busy,
  highlighted = false,
  onDay,
  onEdit,
  onArchive,
  onDetails,
  onDelete,
}: {
  habit: Habit;
  checkins: Checkin[];
  days: string[];
  today: string;
  busy: boolean;
  highlighted?: boolean;
  onDay: (day: string) => void;
  onEdit: () => void;
  onArchive: () => void;
  onDetails: () => void;
  onDelete: () => void;
}) {
  const progress = weeklyProgress(habit, checkins, days[0]);
  const todayEntry = checkinFor(checkins, habit.id, today);
  const goal = dailyGoal(habit, todayEntry);
  const done = !!todayEntry && isComplete(todayEntry);
  const due = isScheduled(habit, today);
  const goalPercent = Math.min(100, Math.round((goal.amount / goal.target) * 100));
  const streak = habitStreak(habit, checkins, today);
  const cardRef = useRef<HTMLElement>(null);
  const flameRef = useRef<HTMLSpanElement>(null);
  const menuRef = useRef<HTMLDetailsElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        menuRef.current?.removeAttribute('open');
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        menuRef.current?.removeAttribute('open');
        menuRef.current?.querySelector<HTMLElement>('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  // Check-in pop: only days that newly complete while the card is on screen
  // animate; the initial set is seeded so mounting never pops.
  const completedDays = days.filter((day) => {
    const entry = checkinFor(checkins, habit.id, day);
    return !!entry && isComplete(entry);
  });
  const completedKey = completedDays.join(',');
  const weekStart = days[0];
  const seenWeek = useRef<string | null>(null);
  const seenCompleted = useRef<Set<string> | null>(null);
  const seenStreak = useRef<number | null>(null);
  useGSAP(
    () => {
      if (seenCompleted.current === null || seenWeek.current !== weekStart) {
        seenWeek.current = weekStart;
        seenCompleted.current = new Set(completedDays);
      } else {
        for (const day of completedDays) {
          if (!seenCompleted.current.has(day)) {
            popIn(cardRef.current?.querySelector(`[data-day="${day}"]`) ?? null);
            if (day === today) popIn(cardRef.current?.querySelector('.complete-button') ?? null);
          }
        }
        seenCompleted.current = new Set(completedDays);
      }
      if (seenStreak.current === null) {
        seenStreak.current = streak;
      } else {
        if (streak > seenStreak.current && isStreakMilestone(streak)) {
          milestonePulse(flameRef.current);
        }
        seenStreak.current = streak;
      }
    },
    { scope: cardRef, dependencies: [weekStart, completedKey, streak] },
  );

  function menuAction(event: React.MouseEvent<HTMLButtonElement>, action: () => void) {
    event.currentTarget.closest('details')?.removeAttribute('open');
    action();
  }

  return (
    <article
      ref={cardRef}
      data-habit-id={habit.id}
      className={`habit-card tone-${habit.color} ${highlighted ? 'is-highlighted' : ''}`}
    >
      <div className="habit-card-top">
        <span className="habit-icon">
          <HabitIcon name={habit.icon} />
        </span>
        <span className="habit-category">{habit.category}</span>
        {habit.remind_at && (
          <span className="habit-reminder" title={habit.remind_timezone}>
            <Bell size={12} />
            {habit.remind_at.slice(0, 5)}
          </span>
        )}
        <details
          ref={menuRef}
          className="habit-menu"
          onToggle={(event) => setMenuOpen(event.currentTarget.open)}
        >
          <summary aria-label={`Opções de ${habit.name}`}>
            <Ellipsis size={20} />
          </summary>
          <div className="habit-menu-items">
            <button onClick={(event) => menuAction(event, onEdit)}>
              <Pencil size={14} />
              Editar hábito
            </button>
            <button disabled={busy} onClick={(event) => menuAction(event, onArchive)}>
              <Archive size={14} />
              {habit.archived_at ? 'Reativar' : 'Arquivar'}
            </button>
            <button onClick={(event) => menuAction(event, onDetails)}>
              <BarChart3 size={14} />
              Ver detalhes
            </button>
            <button className="danger" onClick={(event) => menuAction(event, onDelete)}>
              <Trash2 size={14} />
              Excluir
            </button>
          </div>
        </details>
      </div>
      <h3>{habit.name}</h3>
      {habit.description && <p className="habit-description">{habit.description}</p>}
      {goal.unit && (
        <div className="habit-quantity">
          <div>
            <Target size={14} />
            <span>Meta diária</span>
            <strong>
              {formatQuantity(goal.amount)} / {formatQuantity(goal.target)} {goal.unit}
            </strong>
          </div>
          <progress max={100} value={goalPercent} aria-label="Progresso da meta diária" />
        </div>
      )}
      <div className="habit-week">
        {days.map((day, index) => {
          const entry = checkinFor(checkins, habit.id, day);
          const completed = !!entry && isComplete(entry);
          const scheduled = isScheduled(habit, day);
          const quantity = !!dailyGoal(habit, entry).unit;
          const status =
            day > today
              ? 'dia futuro'
              : !scheduled && !entry
                ? day < habit.start_date
                  ? 'antes do início'
                  : 'dia de descanso'
                : quantity
                  ? 'registrar quantidade'
                  : completed
                    ? 'concluído, desfazer'
                    : 'marcar como concluído';
          const dayClass = completed ? 'completed' : entry ? 'partial' : !scheduled ? 'rest' : '';
          return (
            <div className={`habit-day ${day === today ? 'current' : ''}`} key={day}>
              <span>{WEEKDAYS[index]}</span>
              <button
                data-day={day}
                disabled={busy || day > today || (!scheduled && !entry) || !!habit.archived_at}
                aria-pressed={quantity ? undefined : completed}
                aria-haspopup={quantity ? 'dialog' : undefined}
                aria-label={`${habit.name}, ${formatDay(day)}: ${status}`}
                title={formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}
                className={`${dayClass} ${day > today ? 'future' : ''}`}
                onClick={() => onDay(day)}
              >
                {completed ? (
                  <Check size={17} strokeWidth={2.8} />
                ) : scheduled || entry ? (
                  day.slice(8)
                ) : (
                  '–'
                )}
              </button>
            </div>
          );
        })}
      </div>
      <div className="habit-card-bottom">
        <span className="streak-label">
          <span className="streak-flame" ref={flameRef}>
            <Flame size={14} />
          </span>
          <strong>{streak}</strong> em sequência
        </span>
        <span className="weekly-label">
          {progress.percent}% <span>na semana</span>
        </span>
      </div>
      <div className="habit-progress">
        <i style={{ transform: `scaleX(${progress.percent / 100})` }} />
      </div>
      {!habit.archived_at && (
        <button
          className={`complete-button ${done ? 'is-complete' : ''}`}
          disabled={busy || (!due && !todayEntry)}
          onClick={() => onDay(today)}
        >
          {goal.unit && (due || todayEntry) ? (
            <>
              <Target size={16} />
              {done ? 'Meta atingida • editar' : 'Registrar quantidade'}
            </>
          ) : done ? (
            <>
              <CheckCheck size={16} />
              Concluído hoje
            </>
          ) : due ? (
            <>
              <CirclePlus size={16} />
              Concluir hoje
            </>
          ) : (
            'Hoje é dia de descanso'
          )}
        </button>
      )}
    </article>
  );
}
