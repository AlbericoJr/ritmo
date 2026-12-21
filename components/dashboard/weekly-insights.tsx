'use client';
import { isDone, isScheduled, weekDays, WEEKDAYS } from '@/lib/habits';
import { ArrowRight, Sparkles } from 'lucide-react';

import type { HabitData } from '@/lib/habits';
export function WeeklyInsights({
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
  const active = data.habits.filter((h) => !h.archived_at);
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
          {weekDays(today).map((day, i) => {
            const due = active.filter((h) => isScheduled(h, day)).length,
              complete = active.filter(
                (h) => isScheduled(h, day) && isDone(data.checkins, h.id, day),
              ).length;
            const value = due ? Math.round((complete / due) * 100) : 0;
            return (
              <button
                key={day}
                disabled={day > today}
                onClick={() => onDay(day)}
                className={`chart-column ${day === today ? 'current' : ''}`}
                aria-label={`${WEEKDAYS[i]}: ${complete} de ${due} hábitos concluídos`}
              >
                <span className="chart-value">{day > today ? '—' : `${value}%`}</span>
                <span className="chart-track">
                  <i style={{ transform: `scaleY(${Math.max(value, 3) / 100})` }} />
                  {day > today && <span />}
                </span>
                <span className="chart-day">{WEEKDAYS[i]}</span>
              </button>
            );
          })}
        </div>
        <div className="chart-note">
          <span className="accent-dot" /> Hábitos concluídos{' '}
          <span className="chart-note-right">Um dia de cada vez.</span>
        </div>
      </div>
      <div className="growth-card">
        <div className="growth-copy">
          <span className="growth-eyebrow">
            <Sparkles size={14} /> LEMBRETE GENTIL
          </span>
          <h2>
            Você não precisa
            <br />
            ser perfeito.
            <br />
            <em>Só precisa continuar.</em>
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
          <ellipse cx="100" cy="219" rx="57" ry="8" fill="#b8bbcd" opacity=".35" />
          <path
            d="M96 189C88 137 104 102 102 64"
            stroke="#585f87"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M101 139C139 141 156 116 151 94C119 90 101 110 101 139Z" fill="#8e94b9" />
          <path d="M97 165C57 159 39 133 46 110C78 111 100 132 97 165Z" fill="#b0b4cc" />
          <path d="M101 103C75 96 65 75 72 56C98 63 107 82 101 103Z" fill="#70779f" />
          <path d="M103 79C128 63 135 43 128 27C104 36 96 57 103 79Z" fill="#a0a5c2" />
          <path
            d="M102 138L139 108M95 162L59 124M101 98L79 69M103 76L122 42"
            stroke="#585f87"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <path d="M65 178H130L120 213H76L65 178Z" fill="#d1bca1" />
          <path d="M66 179H131" stroke="#b5a085" strokeWidth="4" strokeLinecap="round" />
          <path d="M84 184L88 207M110 184L106 207" stroke="#c2ac90" strokeWidth="2" />
          <circle cx="48" cy="63" r="3" fill="#b6bad1" />
          <path d="M153 69V79M148 74H158" stroke="#949abd" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
    </section>
  );
}
