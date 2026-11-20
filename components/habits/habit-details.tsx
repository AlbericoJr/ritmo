'use client';
import { HabitIcon } from '@/components/shared/habit-icon';
import { Modal } from '@/components/shared/modal';
import type { HabitData } from '@/lib/habits';
import {
  formatDay,
  habitStreak,
  isComplete,
  WEEKDAYS,
  weeklyProgress,
  type Habit,
} from '@/lib/habits';
import { CalendarDays, Pencil } from 'lucide-react';

export function HabitDetails({
  habit,
  data,
  today,
  onClose,
  onEdit,
}: {
  habit: Habit;
  data: HabitData;
  today: string;
  onClose: () => void;
  onEdit: () => void;
}) {
  return (
    <Modal
      title={habit.name}
      description={habit.description || 'Cada prática conta para a sua evolução.'}
      onClose={onClose}
    >
      <div className={`detail-hero tone-${habit.color}`}>
        <span className="habit-icon">
          <HabitIcon name={habit.icon} size={33} />
        </span>
        <span>{habit.category}</span>
      </div>
      <div className="detail-stats">
        <div>
          <strong>
            {data.checkins.filter((c) => c.habit_id === habit.id && isComplete(c)).length}
          </strong>
          <span>conclusões</span>
        </div>
        <div>
          <strong>{habitStreak(habit, data.checkins, today)}</strong>
          <span>em sequência</span>
        </div>
        <div>
          <strong>{weeklyProgress(habit, data.checkins, today).percent}%</strong>
          <span>nesta semana</span>
        </div>
      </div>
      <p className="detail-schedule">
        <CalendarDays size={17} />
        {habit.weekdays.map((d) => WEEKDAYS[d]).join(' · ')}
      </p>
      <p className="privacy-note">
        Seu hábito começou em{' '}
        {formatDay(habit.start_date, { day: 'numeric', month: 'long', year: 'numeric' })}.
      </p>
      <div className="modal-actions">
        <button className="button secondary" onClick={onClose}>
          Fechar
        </button>
        <button className="button primary" onClick={onEdit}>
          <Pencil size={16} />
          Editar hábito
        </button>
      </div>
    </Modal>
  );
}
