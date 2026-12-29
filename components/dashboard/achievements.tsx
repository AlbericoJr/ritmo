'use client';
import { ProgressRing } from '@/components/shared/progress-ring';
import { isComplete, longestActivityStreak } from '@/lib/habits';
import { Award, Check, Flame, Heart, Sparkles, Sprout, Trophy } from 'lucide-react';
import { memo, useMemo } from 'react';

import type { HabitData } from '@/lib/habits';
export const Achievements = memo(function Achievements({
  data,
  today,
}: {
  data: HabitData;
  today: string;
}) {
  const { achievements, unlockedCount } = useMemo(() => {
    const completionCount = data.checkins.filter(isComplete).length;
    const bestStreak = longestActivityStreak(data.checkins, today);
    const items = [
      {
        icon: Sprout,
        title: 'Primeiro passo',
        description: 'Conclua seu primeiro hábito.',
        unlocked: completionCount >= 1,
        progress: Math.min(completionCount, 1),
        total: 1,
        color: 'blue',
      },
      {
        icon: Flame,
        title: 'Pegando o ritmo',
        description: 'Registre hábitos por 7 dias seguidos.',
        unlocked: bestStreak >= 7,
        progress: Math.min(bestStreak, 7),
        total: 7,
        color: 'orange',
      },
      {
        icon: Heart,
        title: 'Cuidando de você',
        description: 'Acumule 30 hábitos concluídos.',
        unlocked: completionCount >= 30,
        progress: Math.min(completionCount, 30),
        total: 30,
        color: 'pink',
      },
      {
        icon: Award,
        title: 'Constância de ouro',
        description: 'Chegue a 100 hábitos concluídos.',
        unlocked: completionCount >= 100,
        progress: Math.min(completionCount, 100),
        total: 100,
        color: 'purple',
      },
      {
        icon: Trophy,
        title: 'Um mês em movimento',
        description: 'Mantenha uma sequência de 30 dias.',
        unlocked: bestStreak >= 30,
        progress: Math.min(bestStreak, 30),
        total: 30,
        color: 'teal',
      },
      {
        icon: Sparkles,
        title: 'Mil pequenos passos',
        description: 'Complete 1.000 marcações de hábitos.',
        unlocked: completionCount >= 1000,
        progress: Math.min(completionCount, 1000),
        total: 1000,
        color: 'blue',
      },
    ];
    return {
      achievements: items,
      unlockedCount: items.filter((a) => a.unlocked).length,
    };
  }, [data.checkins, today]);

  return (
    <>
      <div className="achievement-summary panel">
        <span className="achievement-trophy">
          <Trophy size={38} />
        </span>
        <div>
          <h2>
            {unlockedCount} de {achievements.length} conquistas
            desbloqueadas
          </h2>
          <p>A melhor comparação é com quem você era ontem.</p>
        </div>
        <ProgressRing
          percent={Math.round((unlockedCount / achievements.length) * 100)}
          size={65}
        />
      </div>
      <section className="achievements-grid">
        {achievements.map((a) => (
          <article
            key={a.title}
            className={`achievement-card tone-${a.color} ${a.unlocked ? 'unlocked' : ''}`}
          >
            <div className="achievement-icon">
              <a.icon size={31} strokeWidth={1.6} />
            </div>
            <span className="achievement-state">
              {a.unlocked ? (
                <>
                  <Check size={13} />
                  Conquistado
                </>
              ) : (
                'Seu próximo passo'
              )}
            </span>
            <h2>{a.title}</h2>
            <p>{a.description}</p>
            <div className="habit-progress">
              <i style={{ transform: `scaleX(${a.progress / a.total})` }} />
            </div>
            <span className="achievement-progress">
              {a.progress} / {a.total}
            </span>
          </article>
        ))}
      </section>
    </>
  );
});
