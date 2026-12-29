import { addDays, isDone, isScheduled, todayKey, type Checkin, type Habit } from './habits.ts';

// Local reminder scheduling is the safety net under Web Push: while the app
// is alive (open or recently backgrounded) a timer fires the notification at
// the habit's configured time through the service worker, using the same tag
// the server payload uses, so a push arriving later replaces it instead of
// duplicating. With the app fully closed, only the server push can wake the
// device; this module never pretends otherwise.

export type LocalReminder = {
  habitId: string;
  name: string;
  /** Day the reminder belongs to, in the habit's timezone (YYYY-MM-DD). */
  dueDate: string;
  /** Epoch milliseconds when it should fire. */
  at: number;
  /** Same tag the push payload carries, for de-duplication. */
  tag: string;
};

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/;

/** Offset (ms) of `timeZone` from UTC at the given instant. */
function timeZoneOffsetMs(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find(part => part.type === type)!.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/** Epoch ms of `HH:MM` on `day` (YYYY-MM-DD) in `timeZone`. */
export function zonedTimeToEpoch(day: string, time: string, timeZone: string): number | null {
  const match = TIME_PATTERN.exec(time);
  if (!match) return null;
  const [year, month, date] = day.split('-').map(Number);
  const wallAsUtc = Date.UTC(year, month - 1, date, Number(match[1]), Number(match[2]));
  try {
    // Two passes settle DST transitions around the target wall time.
    let epoch = wallAsUtc - timeZoneOffsetMs(wallAsUtc, timeZone);
    epoch = wallAsUtc - timeZoneOffsetMs(epoch, timeZone);
    return epoch;
  } catch {
    return null;
  }
}

function resolveValidTimeZone(candidate: string | undefined): string {
  const fallback = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  if (!candidate) return fallback;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return fallback;
  }
}

/**
 * Reminders still ahead of `now`, looking at today and tomorrow in each
 * habit's own timezone so an early-morning reminder is armed the night
 * before. Suppressed: archived, not scheduled that day, already done.
 * A reminder up to `graceMs` in the past still counts, so returning to the
 * app moments after the configured time notifies instead of skipping.
 */
export function upcomingReminders(
  habits: Habit[],
  checkins: Checkin[],
  now: number,
  graceMs = 5 * 60_000,
): LocalReminder[] {
  const reminders: LocalReminder[] = [];
  for (const habit of habits) {
    if (!habit.remind_at || habit.archived_at) continue;
    const timeZone = resolveValidTimeZone(habit.remind_timezone);
    const today = todayKey(new Date(now), timeZone);
    for (const dueDate of [today, addDays(today, 1)]) {
      if (!isScheduled(habit, dueDate) || isDone(checkins, habit.id, dueDate)) continue;
      const at = zonedTimeToEpoch(dueDate, habit.remind_at, timeZone);
      if (at === null || at < now - graceMs) continue;
      reminders.push({
        habitId: habit.id,
        name: habit.name,
        dueDate,
        at,
        tag: `ritmo-${habit.id}-${dueDate}`,
      });
    }
  }
  return reminders.sort((a, b) => a.at - b.at);
}
