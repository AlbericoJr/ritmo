'use client';

import { HabitIcon } from '@/components/shared/habit-icon';
import { Modal } from '@/components/shared/modal';
import {
  dailyGoal,
  formatDay,
  formatQuantity,
  parseQuantity,
  type Checkin,
  type Habit,
} from '@/lib/habits';
import { Check, Minus, Plus, Target } from 'lucide-react';
import { useState, type FormEvent } from 'react';

export function ProgressDialog({
  habit,
  day,
  entry,
  busy,
  onClose,
  onSave,
}: {
  habit: Habit;
  day: string;
  entry?: Checkin;
  busy: boolean;
  onClose: () => void;
  onSave: (amount: number) => Promise<boolean>;
}) {
  const goal = dailyGoal(habit, entry);
  const [value, setValue] = useState(goal.amount ? String(goal.amount).replace('.', ',') : '');
  const [error, setError] = useState('');
  const amount = parseQuantity(value);
  const valid = Number.isFinite(amount);
  const step = goal.target < 10 ? 0.25 : goal.target < 50 ? 1 : 5;
  const percent = valid ? Math.min(100, Math.round((amount / goal.target) * 100)) : 0;

  function adjust(direction: number) {
    const next = Math.max(0, Math.min(1000000, (valid ? amount : 0) + step * direction));
    setValue(Number(next.toFixed(3)).toString().replace('.', ','));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid) {
      setError('Digite uma quantidade entre 0 e 1.000.000, com até três casas decimais.');
      return;
    }
    if (await onSave(amount)) onClose();
  }
  return (
    <Modal
      title="Registrar progresso"
      description={formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}
      onClose={onClose}
      initialFocus="input"
    >
      <form className="form-stack" onSubmit={submit}>
        <div className={`habit-preview tone-${habit.color}`}>
          <span className="habit-icon">
            <HabitIcon name={habit.icon} />
          </span>
          <div>
            <strong>{habit.name}</strong>
            <span>
              Meta do dia de {formatQuantity(goal.target)} {goal.unit}
            </span>
          </div>
        </div>
        <div className="quantity-control">
          <button
            type="button"
            className="button secondary"
            aria-label="Diminuir quantidade"
            onClick={() => adjust(-1)}
          >
            <Minus size={17} />
          </button>
          <label>
            Quantidade total no dia
            <input
              autoFocus
              inputMode="decimal"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="0"
              maxLength={14}
            />
          </label>
          <button
            type="button"
            className="button secondary"
            aria-label="Aumentar quantidade"
            onClick={() => adjust(1)}
          >
            <Plus size={17} />
          </button>
        </div>
        <div className={`quantity-meter tone-${habit.color}`}>
          <div>
            <Target size={16} /> <span>{percent}% da meta</span>
            <strong>{goal.unit}</strong>
          </div>
          <progress max={100} value={percent} aria-label="Percentual da meta diária" />
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-actions">
          {entry && (
            <button
              type="button"
              className="text-link remove-progress"
              disabled={busy}
              onClick={async () => {
                if (await onSave(0)) onClose();
              }}
            >
              Limpar registro
            </button>
          )}
          <button className="button primary" disabled={busy}>
            <Check size={17} /> Salvar progresso
          </button>
        </div>
      </form>
    </Modal>
  );
}
