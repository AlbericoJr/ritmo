'use client';
import { HabitCard } from '@/components/habits/habit-card';
import { CATEGORIES, type Checkin, type Habit } from '@/lib/habits';
import {
  Archive,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Sprout,
} from 'lucide-react';

export function HabitsSection({
  visibleHabits,
  checkins,
  days,
  today,
  busy,
  highlightedId,
  archived,
  filter,
  search,
  weekLabel,
  weekOffset,
  onWeekChange,
  onFilterChange,
  onSearchChange,
  onArchivedChange,
  onNew,
  onDay,
  onEdit,
  onArchive,
  onDetails,
  onDelete,
}: {
  visibleHabits: Habit[];
  checkins: Checkin[];
  days: string[];
  today: string;
  busy: boolean;
  highlightedId?: string | null;
  archived: boolean;
  filter: string;
  search: string;
  weekLabel: string;
  weekOffset: number;
  onWeekChange: (offset: number) => void;
  onFilterChange: (value: string) => void;
  onSearchChange: (value: string) => void;
  onArchivedChange: (value: boolean) => void;
  onNew: () => void;
  onDay: (habit: Habit, day: string) => void;
  onEdit: (habit: Habit) => void;
  onArchive: (habit: Habit) => void;
  onDetails: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
}) {
  return (
    <section className="habits-section">
      <div className="habits-section-heading">
        <div>
          <h2>
            {archived ? 'Seu histórico continua aqui.' : 'Meus hábitos'}
            <span className="heading-count">{visibleHabits.length}</span>
          </h2>
          <p>
            {archived
              ? 'Reative um hábito quando fizer sentido para você.'
              : 'Consistência é fazer um pouquinho, sempre.'}
          </p>
        </div>
        <div className="week-navigation">
          <button
            className="icon-button"
            aria-label="Semana anterior"
            onClick={() => onWeekChange(weekOffset - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <span>
            <CalendarDays size={15} />
            {weekLabel}
          </span>
          <button
            className="icon-button"
            aria-label="Próxima semana"
            disabled={weekOffset >= 0}
            onClick={() => onWeekChange(weekOffset + 1)}
          >
            <ChevronRight size={17} />
          </button>
          <button className="today-button" onClick={() => onWeekChange(0)}>
            Hoje
          </button>
        </div>
      </div>
      <div className="habits-toolbar">
        <div className="filter-tabs" aria-label="Filtrar hábitos por categoria">
          {['Todos', ...CATEGORIES].map((category) => (
            <button
              key={category}
              className={filter === category ? 'active' : ''}
              aria-pressed={filter === category}
              onClick={() => onFilterChange(category)}
            >
              {category}
            </button>
          ))}
        </div>
        <div className="habits-tools">
          <label className="habit-search">
            <Search size={15} />
            <input
              aria-label="Buscar hábitos"
              placeholder="Buscar hábito…"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </label>
          <button
            className={`icon-button ${archived ? 'active-filter' : ''}`}
            title={archived ? 'Ver hábitos ativos' : 'Ver hábitos arquivados'}
            aria-label={archived ? 'Ver hábitos ativos' : 'Ver hábitos arquivados'}
            aria-pressed={archived}
            onClick={() => onArchivedChange(!archived)}
          >
            <Archive size={17} />
          </button>
        </div>
      </div>
      {visibleHabits.length ? (
        <div className="habit-grid">
          {visibleHabits.map((habit) => (
            <HabitCard
              key={habit.id}
              habit={habit}
              checkins={checkins}
              days={days}
              today={today}
              busy={busy}
              highlighted={habit.id === highlightedId}
              onDay={(day) => onDay(habit, day)}
              onEdit={() => onEdit(habit)}
              onArchive={() => onArchive(habit)}
              onDetails={() => onDetails(habit)}
              onDelete={() => onDelete(habit)}
            />
          ))}
          <button className="add-habit-card" onClick={onNew}>
            <span>
              <Plus size={24} />
            </span>
            <strong>Espaço para um novo hábito</strong>
            <p>O próximo passo começa com você.</p>
          </button>
        </div>
      ) : (
        <div className="empty-state panel">
          <Sprout size={37} />
          <h3>
            {search || filter !== 'Todos'
              ? 'Nenhum hábito encontrado'
              : archived
                ? 'Nenhum hábito arquivado'
                : 'Seu primeiro passo começa aqui'}
          </h3>
          <p>
            {search || filter !== 'Todos'
              ? 'Experimente outra busca ou categoria.'
              : archived
                ? 'Seus hábitos arquivados aparecerão aqui.'
                : 'Escolha algo pequeno que você quer fazer por você.'}
          </p>
          <button
            className="button primary"
            onClick={() => {
              if (search || filter !== 'Todos') {
                onSearchChange('');
                onFilterChange('Todos');
              } else if (archived) {
                onArchivedChange(false);
              } else onNew();
            }}
          >
            {search || filter !== 'Todos'
              ? 'Limpar filtros'
              : archived
                ? 'Ver hábitos ativos'
                : 'Criar meu primeiro hábito'}
          </button>
        </div>
      )}
    </section>
  );
}
