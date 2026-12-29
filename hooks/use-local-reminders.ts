'use client';

import { deviceFlagEnabled, reconcileDevicePush } from '@/lib/device-push';
import type { HabitData } from '@/lib/habits';
import { upcomingReminders } from '@/lib/reminder-schedule';
import { useEffect, useRef, useState } from 'react';

// Safety net under Web Push: while the app is alive, a timer fires each
// pending habit's reminder at its configured time through the service
// worker. The notification tag matches the server payload tag, so if the
// push also arrives it replaces this one instead of duplicating. With the
// app fully closed only the server push can wake the device.
//
// Timers are never trusted for long: Android suspends background pages, so
// the schedule is recomputed on data changes, on return to the foreground
// and at most every 15 minutes, and a reminder a few minutes late still
// fires on return instead of being skipped.
const RECHECK_MS = 15 * 60_000;

export function useLocalReminders({
  registration,
  owner,
  data,
  knownEnabled,
}: {
  registration: ServiceWorkerRegistration | null;
  owner?: string;
  data: HabitData;
  knownEnabled?: boolean;
}) {
  const [reconciled, setReconciled] = useState<{ owner: string; registration: ServiceWorkerRegistration; armed: boolean } | null>(null);
  const reconciledArmed =
    !!reconciled && reconciled.owner === owner && reconciled.registration === registration && reconciled.armed;
  const armed = knownEnabled ?? reconciledArmed;
  const firedRef = useRef(new Set<string>());
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // Rebuild any missing piece of the push setup (rotated subscription,
  // expired server row, evicted consent flag) before trusting it.
  useEffect(() => {
    let active = true;
    if (!registration || !owner) return;
    void reconcileDevicePush(registration, owner)
      .then((enabled) => {
        if (active) setReconciled({ owner, registration, armed: enabled });
      })
      .catch(() => {
        // Settings still surfaces the state; scheduling just stays off.
      });
    return () => {
      active = false;
    };
  }, [registration, owner]);

  useEffect(() => {
    if (!armed || !registration || !owner) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const fireKey = (tag: string, at: number) => `${tag}:${at}`;

    const schedule = () => {
      if (cancelled) return;
      clearTimeout(timer);
      const now = Date.now();
      const next = upcomingReminders(dataRef.current.habits, dataRef.current.checkins, now)
        .find((reminder) => !firedRef.current.has(fireKey(reminder.tag, reminder.at)));
      if (!next) {
        timer = setTimeout(schedule, RECHECK_MS);
        return;
      }
      const delay = Math.min(Math.max(next.at - now, 0), RECHECK_MS);
      timer = setTimeout(() => {
        if (Date.now() < next.at - 1000) {
          schedule();
          return;
        }
        // Re-validate at fire time: the habit may have been completed,
        // archived or rescheduled while the timer slept.
        const stillDue = upcomingReminders(dataRef.current.habits, dataRef.current.checkins, Date.now())
          .some((reminder) => reminder.tag === next.tag && reminder.at === next.at);
        if (stillDue && Notification.permission === 'granted') {
          firedRef.current.add(fireKey(next.tag, next.at));
          void deviceFlagEnabled().then((enabled) => {
            if (!enabled) return;
            // Keep the lock-screen notice generic, matching Web Push and the privacy policy.
            return registration.showNotification('Ritmo • lembrete', {
              body: 'Abra o Ritmo para registrar seu progresso.',
              icon: '/ritmo-192.png',
              badge: '/ritmo-192.png',
              tag: next.tag,
            });
          }).catch(() => {});
        }
        schedule();
      }, delay);
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') schedule();
    };
    schedule();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', schedule);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', schedule);
    };
  }, [armed, registration, owner, data]);
}
