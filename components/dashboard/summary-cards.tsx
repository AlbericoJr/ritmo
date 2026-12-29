'use client';
import { overview } from '@/lib/habits';
import { CalendarDays, CheckCheck, Flame, Sprout, Target, TrendingUp } from 'lucide-react';
import { memo } from 'react';

export const SummaryCards = memo(function SummaryCards({
  stats,
}: {
  stats: ReturnType<typeof overview>;
}) {
  const doneToday = stats.due ? Math.round((stats.done / stats.due) * 100) : 0;
  return (
    <section className="stats-grid" aria-label="Resumo dos hábitos">
      <div className="stat-card">
        <div className="stat-label">
          <span>Hábitos de hoje</span>
          <span className="stat-icon tone-blue">
            <CheckCheck size={19} />
          </span>
        </div>
        <div className="stat-value">
          {stats.done}
          <span className="stat-denominator">/ {stats.due}</span>
          <span className="stat-status">
            {stats.done === stats.due && stats.due ? 'Tudo feito!' : 'concluídos'}
          </span>
        </div>
        <div className="stat-bottom">
          <span className="tiny-progress">
            <i style={{ transform: `scaleX(${doneToday / 100})` }} />
          </span>
          <span>{doneToday}% do dia</span>
        </div>
      </div>
      <div className="stat-card">
        <div className="stat-label">
          <span>Sequência atual</span>
          <span className="stat-icon tone-orange">
            <Flame size={19} />
          </span>
        </div>
        <div className="stat-value">
          {stats.streak}
          <span className="stat-unit">{stats.streak === 1 ? 'dia' : 'dias'}</span>
        </div>
        <div className="stat-bottom">
          <span>
            {stats.streak
              ? 'Dias seguidos com pelo menos um hábito feito'
              : 'Nenhum dia marcado ainda'}
          </span>
        </div>
      </div>
      <div className="stat-card">
        <div className="stat-label">
          <span>Progresso da semana</span>
          <span className="stat-icon tone-purple">
            <TrendingUp size={19} />
          </span>
        </div>
        <div className="stat-value">
          {stats.percent}
          <span className="stat-unit">%</span>
          <span className="stat-status purple">da meta semanal</span>
        </div>
        <div className="stat-bottom">
          <CalendarDays size={13} />
          <span>
            {stats.weeklyDone} de {stats.weeklyTotal} marcações previstas
          </span>
        </div>
      </div>
      <div className="stat-card">
        <div className="stat-label">
          <span>Hábitos ativos</span>
          <span className="stat-icon tone-blue">
            <Target size={19} />
          </span>
        </div>
        <div className="stat-value">
          {stats.active}
          <span className="stat-unit">{stats.active === 1 ? 'hábito' : 'hábitos'}</span>
        </div>
        <div className="stat-bottom">
          <Sprout size={14} />
          <span>Em acompanhamento nesta semana</span>
        </div>
      </div>
    </section>
  );
});
