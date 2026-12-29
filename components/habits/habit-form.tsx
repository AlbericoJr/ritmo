'use client';

import {
  CATEGORIES,
  COLORS,
  ICON_NAMES,
  QUANTITY_UNITS,
  WEEKDAYS,
  parseQuantity,
  suggestedStyle,
  type Habit,
  type HabitInput,
} from '@/lib/habits';
import { Bell, Check, LoaderCircle } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';

import { HabitIcon } from '@/components/shared/habit-icon';
import { Modal } from '@/components/shared/modal';
const iconLabels = [
  'Água',
  'Livro',
  'Exercício',
  'Código',
  'Sono',
  'Mente',
  'Caminhada',
  'Coração',
  'Natureza',
  'Café',
  'Sol',
  'Pessoal',
  'Escrita',
  'Música',
  'Bicicleta',
  'Alimentação',
];
const colorLabels = ['Verde', 'Azul', 'Laranja', 'Roxo', 'Rosa', 'Turquesa'];
export function HabitForm({
  habit,
  onClose,
  onSave,
  busy,
}: {
  habit?: Habit;
  onClose: () => void;
  onSave: (input: HabitInput, existing?: Habit) => Promise<boolean>;
  busy: boolean;
}) {
  const [name, setName] = useState(habit?.name ?? ''),
    [description, setDescription] = useState(habit?.description ?? '');
  const [category, setCategory] = useState(habit?.category ?? 'Pessoal'),
    [color, setColor] = useState(habit?.color ?? 'blue'),
    [icon, setIcon] = useState(habit?.icon ?? 'sparkles');
  const [weekdays, setWeekdays] = useState(habit?.weekdays ?? [0, 1, 2, 3, 4, 5, 6]);
  const [quantitative, setQuantitative] = useState(!!habit?.goal_amount);
  const [quantity, setQuantity] = useState(
    habit?.goal_amount ? String(habit.goal_amount).replace('.', ',') : '',
  );
  const [unit, setUnit] = useState(habit?.goal_unit ?? 'min');
  const [reminder, setReminder] = useState(habit?.remind_at?.slice(0, 5) ?? '');
  const deviceTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Recife';
  const [timezone, setTimezone] = useState(habit?.remind_timezone ?? deviceTimezone);
  const [manualStyle, setManualStyle] = useState(!!habit);
  const [errors, setErrors] = useState<{ name?: string; weekdays?: string; quantity?: string }>({});
  const summaryRef = useRef<HTMLDivElement>(null);
  const errorEntries = [
    errors.name && { id: 'habit-name', message: errors.name },
    errors.quantity && { id: 'habit-quantity', message: errors.quantity },
    errors.weekdays && { id: 'habit-weekdays', message: errors.weekdays },
  ].filter(Boolean) as Array<{ id: string; message: string }>;
  function focusField(id: string) {
    const target =
      id === 'habit-weekdays'
        ? document.querySelector<HTMLButtonElement>('#habit-weekdays button')
        : document.getElementById(id);
    target?.focus();
  }
  function changeName(value: string) {
    setName(value);
    if (!manualStyle) {
      const style = suggestedStyle(value);
      setColor(style.color);
      setIcon(style.icon);
      setCategory(style.category);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = parseQuantity(quantity);
    const nextErrors: typeof errors = {};
    if (!name.trim()) nextErrors.name = 'Dê um nome ao seu hábito.';
    if (!weekdays.length) nextErrors.weekdays = 'Escolha pelo menos um dia da semana.';
    if (quantitative && (!Number.isFinite(amount) || amount === 0 || !unit.trim()))
      nextErrors.quantity =
        'Informe uma meta maior que zero e uma unidade. Use até três casas decimais.';
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setErrors({});
    const remindAt = String(new FormData(event.currentTarget).get('reminder') ?? '');
    const ok = await onSave(
      {
        name: name.trim(),
        description: description.trim(),
        category,
        color,
        icon,
        weekdays: [...new Set(weekdays)].sort(),
        goal_amount: quantitative ? amount : null,
        goal_unit: quantitative ? unit.trim() : null,
        remind_at: remindAt || null,
        remind_timezone: timezone,
      },
      habit,
    );
    if (ok) onClose();
  }
  return (
    <Modal
      title={habit ? 'Editar hábito' : 'Um pequeno passo, todo dia.'}
      description={
        habit
          ? 'Ajuste seu hábito para acompanhar sua rotina.'
          : 'Escolha o que você quer cultivar. O resto vem com a constância.'
      }
      onClose={onClose}
      initialFocus="input"
    >
      <form onSubmit={submit} className="form-stack" noValidate>
        {errorEntries.length > 0 && (
          <div className="form-error-summary" role="alert" tabIndex={-1} ref={summaryRef}>
            <p>Confira os campos destacados:</p>
            <ul>
              {errorEntries.map((entry) => (
                <li key={entry.id}>
                  <a
                    href={`#${entry.id}`}
                    onClick={(event) => {
                      event.preventDefault();
                      focusField(entry.id);
                    }}
                  >
                    {entry.message}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="form-required-note">Campos marcados com * são obrigatórios.</p>
        <div className={`habit-preview tone-${color}`}>
          <span className="habit-icon">
            <HabitIcon name={icon} size={26} />
          </span>
          <div>
            <strong>{name.trim() || 'Seu próximo hábito'}</strong>
            <span>{description || 'Tudo começa com o primeiro passo'}</span>
          </div>
        </div>
        <label>
          Nome do hábito{' '}
          <span className="required-mark" aria-hidden="true">
            *
          </span>
          <input
            id="habit-name"
            autoFocus
            required
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'habit-name-error' : undefined}
            maxLength={80}
            value={name}
            onChange={(e) => {
              changeName(e.target.value);
              if (errors.name) setErrors({ ...errors, name: undefined });
            }}
            placeholder="Ex.: ler 20 minutos"
          />
          {errors.name && (
            <span className="field-error" id="habit-name-error">
              {errors.name}
            </span>
          )}
        </label>
        <label>
          Uma pequena meta <span className="optional">opcional</span>
          <input
            maxLength={200}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex.: 10 páginas antes de dormir"
          />
        </label>
        <label>
          Categoria
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setManualStyle(true);
            }}
          >
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <fieldset className="feature-box">
          <legend>Meta diária</legend>
          <label>
            Como registrar
            <select
              value={quantitative ? 'quantity' : 'binary'}
              onChange={(event) => setQuantitative(event.target.value === 'quantity')}
            >
              <option value="binary">Marcar como concluído</option>
              <option value="quantity">Registrar uma quantidade</option>
            </select>
          </label>
          {quantitative && (
            <>
            <div className="form-columns">
              <label>
                Quantidade da meta{' '}
                <span className="required-mark" aria-hidden="true">
                  *
                </span>
                <input
                  id="habit-quantity"
                  required
                  aria-invalid={!!errors.quantity}
                  aria-describedby={errors.quantity ? 'habit-quantity-error' : undefined}
                  inputMode="decimal"
                  value={quantity}
                  maxLength={14}
                  placeholder="Ex.: 2,5"
                  onChange={(event) => {
                    setQuantity(event.target.value);
                    if (errors.quantity) setErrors({ ...errors, quantity: undefined });
                  }}
                />
              </label>
              <label>
                Unidade{' '}
                <span className="required-mark" aria-hidden="true">
                  *
                </span>
                <input
                  id="habit-unit"
                  required
                  aria-invalid={!!errors.quantity}
                  aria-describedby={errors.quantity ? 'habit-quantity-error' : undefined}
                  value={unit}
                  maxLength={24}
                  list="ritmo-quantity-units"
                  onChange={(event) => {
                    setUnit(event.target.value);
                    if (errors.quantity) setErrors({ ...errors, quantity: undefined });
                  }}
                  placeholder="Ex.: litros"
                />
                <datalist id="ritmo-quantity-units">
                  {QUANTITY_UNITS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </label>
            </div>
            {errors.quantity && (
              <p className="field-error" id="habit-quantity-error">
                {errors.quantity}
              </p>
            )}
            </>
          )}
          {habit && (
            <small>
              Mudanças na meta valem para os próximos registros. O histórico conserva a meta
              registrada.
            </small>
          )}
        </fieldset>
        <fieldset className="feature-box">
          <legend>
            <Bell size={14} /> Lembrete
          </legend>
          <label>
            Horário do lembrete <span className="optional">opcional</span>
            <input
              type="time"
              name="reminder"
              value={reminder}
              onInput={(event) => setReminder(event.currentTarget.value)}
              onChange={(event) => setReminder(event.currentTarget.value)}
            />
          </label>
          {reminder && (
            <small>
              Fuso {timezone}. Ative as notificações em Configurações para receber avisos nos dias
              deste hábito.
            </small>
          )}
          {reminder && timezone !== deviceTimezone && (
            <button type="button" className="text-link" onClick={() => setTimezone(deviceTimezone)}>
              Usar o fuso deste dispositivo
            </button>
          )}
          {reminder && (
            <button type="button" className="text-link" onClick={() => setReminder('')}>
              Remover horário
            </button>
          )}
        </fieldset>
        <fieldset
          id="habit-weekdays"
          aria-describedby={errors.weekdays ? 'habit-weekdays-error' : undefined}
        >
          <legend>
            Em quais dias?{' '}
            <span className="required-mark" aria-hidden="true">
              *
            </span>
          </legend>
          <div className="day-picker">
            {WEEKDAYS.map((day, i) => (
              <button
                type="button"
                className={weekdays.includes(i) ? 'selected' : ''}
                aria-pressed={weekdays.includes(i)}
                key={day}
                onClick={() => {
                  setWeekdays(
                    weekdays.includes(i) ? weekdays.filter((d) => d !== i) : [...weekdays, i],
                  );
                  if (errors.weekdays) setErrors({ ...errors, weekdays: undefined });
                }}
              >
                {day}
              </button>
            ))}
          </div>
          {errors.weekdays && (
            <p className="field-error" id="habit-weekdays-error">
              {errors.weekdays}
            </p>
          )}
          <small>Os dias de descanso não interrompem a sequência do hábito.</small>
        </fieldset>
        <fieldset>
          <legend>Ícone</legend>
          <div className="icon-picker">
            {ICON_NAMES.map((name, i) => (
              <button
                key={name}
                type="button"
                aria-pressed={icon === name}
                className={icon === name ? 'selected' : ''}
                onClick={() => {
                  setIcon(name);
                  setManualStyle(true);
                }}
              >
                <HabitIcon name={name} />
                <span className="picker-label">{iconLabels[i]}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Cor</legend>
          <div className="color-picker">
            {COLORS.map((c, i) => (
              <button
                key={c}
                type="button"
                aria-pressed={color === c}
                className={`color-swatch tone-${c} ${color === c ? 'selected' : ''}`}
                onClick={() => {
                  setColor(c);
                  setManualStyle(true);
                }}
              >
                <span className="swatch-dot">{color === c && <Check size={17} />}</span>
                <span className="picker-label">{colorLabels[i]}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="button primary" disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />}{' '}
            {habit ? 'Salvar alterações' : 'Criar hábito'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
