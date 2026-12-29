export const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export const COLORS = ['green', 'blue', 'orange', 'purple', 'pink', 'teal'] as const;
export const CATEGORIES = ['Saúde', 'Aprendizado', 'Bem-estar', 'Produtividade', 'Pessoal'];
export const ICON_NAMES = ['droplet', 'book', 'dumbbell', 'code', 'moon', 'brain', 'footprints', 'heart', 'leaf', 'coffee', 'sun', 'sparkles', 'pencil', 'music', 'bike', 'apple'];
export type Habit = {
  id: string; user_id: string; name: string; description: string; category: string;
  icon: string; color: string; weekdays: number[]; start_date: string;
  archived_at: string | null; created_at: string;
  goal_amount?: number | null;
  goal_unit?: string | null;
  remind_at?: string | null;
  remind_timezone?: string;
};
export type Checkin = {
  habit_id: string; user_id: string; completed_on: string; created_at?: string;
  amount?: number; target_amount?: number; unit?: string | null;
};
export type HabitData = { habits: Habit[]; checkins: Checkin[] };
export type HabitInput = Pick<Habit, 'name' | 'description' | 'category' | 'icon' | 'color' | 'weekdays' | 'goal_amount' | 'goal_unit' | 'remind_at' | 'remind_timezone'>;
export const QUANTITY_UNITS = ['L', 'mL', 'min', 'páginas', 'copos', 'km', 'passos', 'vezes'];
export const formatQuantity = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format;
const todayFormatters = new Map<string, Intl.DateTimeFormat>();
export function todayKey(date = new Date(), timeZone?: string): string {
  const key = timeZone ?? '__local__';
  let formatter = todayFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
    if (todayFormatters.size < 32) todayFormatters.set(key, formatter);
  }
  const p = formatter.formatToParts(date);
  const get = (type: string) => p.find(x => x.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
export function parseDay(day: string) { return new Date(`${day}T12:00:00.000Z`); }
export function addDays(day: string, count: number): string {
  const date = parseDay(day); date.setUTCDate(date.getUTCDate() + count); return date.toISOString().slice(0, 10);
}
export function weekday(day: string) { return (parseDay(day).getUTCDay() + 6) % 7; }
export function weekDays(day: string) { const monday = addDays(day, -weekday(day)); return Array.from({ length: 7 }, (_, i) => addDays(monday, i)); }
const dayFormatters = new Map<string, Intl.DateTimeFormat>();
export function formatDay(day: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) {
  const key = JSON.stringify(Object.entries(options).sort(([a], [b]) => a.localeCompare(b)));
  let formatter = dayFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('pt-BR', { ...options, timeZone: 'UTC' });
    if (dayFormatters.size < 32) dayFormatters.set(key, formatter);
  }
  return formatter.format(parseDay(day));
}
export function isScheduled(habit: Habit, day: string): boolean {
  return day >= habit.start_date && (!habit.archived_at || day <= habit.archived_at) && habit.weekdays.includes(weekday(day));
}
export function checkinFor(checkins: Checkin[], id: string, day: string) {
  return checkins.find(checkin => checkin.habit_id === id && checkin.completed_on === day);
}
export function isComplete(checkin: Checkin) {
  return (checkin.amount ?? 1) >= (checkin.target_amount ?? 1);
}
export function isDone(checkins: Checkin[], id: string, day: string) {
  const entry = checkinFor(checkins, id, day);
  return !!entry && isComplete(entry);
}
function completedSetForHabit(checkins: Checkin[], habitId: string): Set<string> {
  const dates = new Set<string>();
  for (const c of checkins) {
    if (c.habit_id === habitId && isComplete(c)) dates.add(c.completed_on);
  }
  return dates;
}
function completedByHabitMap(checkins: Checkin[]): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const c of checkins) {
    if (!isComplete(c)) continue;
    let dates = map.get(c.habit_id);
    if (!dates) {
      dates = new Set<string>();
      map.set(c.habit_id, dates);
    }
    dates.add(c.completed_on);
  }
  return map;
}
export function dailyGoal(habit: Habit, entry?: Checkin) {
  return {
    amount: entry ? entry.amount ?? 1 : 0,
    target: entry ? entry.target_amount ?? 1 : habit.goal_amount ?? 1,
    unit: entry ? entry.unit ?? null : habit.goal_unit ?? null,
  };
}
export function validQuantity(amount: number) {
  return Number.isFinite(amount) && amount >= 0 && amount <= 1000000 && amount === Number(amount.toFixed(3));
}
export function parseQuantity(value: string) {
  const decimal = value.trim();
  if (!/^(?:[0-9]+(?:[,.][0-9]{1,3})?|[,.][0-9]{1,3})$/.test(decimal)) return NaN;
  const amount = Number(decimal.replace(',', '.'));
  return validQuantity(amount) ? amount : NaN;
}
export function weeklyProgress(habit: Habit, checkins: Checkin[], reference: string) {
  const due = weekDays(reference).filter(day => isScheduled(habit, day));
  if (!due.length) return { done: 0, total: 0, percent: 0 };
  const completed = completedSetForHabit(checkins, habit.id);
  const done = due.filter(day => completed.has(day)).length;
  return { done, total: due.length, percent: Math.round(done / due.length * 100) };
}
// An unfinished current day does not break a streak until the day ends.
// Rest days are skipped, so three scheduled workouts form a streak of three.
export function habitStreak(habit: Habit, checkins: Checkin[], today: string) {
  const completed = completedSetForHabit(checkins, habit.id);
  const scheduledWeekdays = new Set(habit.weekdays);
  let count = 0;
  let day = habit.archived_at && habit.archived_at < today ? habit.archived_at : today;
  let dayOfWeek = weekday(day);
  for (; day >= habit.start_date; day = addDays(day, -1), dayOfWeek = (dayOfWeek + 6) % 7) {
    if (!scheduledWeekdays.has(dayOfWeek)) continue;
    if (completed.has(day)) count++;
    else if (day !== today) break;
  }
  return count;
}
export function activityStreak(checkins: Checkin[], today: string) {
  const dates = new Set(checkins.filter(isComplete).map(c => c.completed_on).filter(d => d <= today));
  let day = dates.has(today) ? today : addDays(today, -1), count = 0;
  while (dates.has(day)) { count++; day = addDays(day, -1); }
  return count;
}
export function longestActivityStreak(checkins: Checkin[], today: string) {
  const dates = [...new Set(checkins.filter(isComplete).map(c => c.completed_on).filter(d => d <= today))].sort();
  let best = 0, run = 0, previous = '';
  for (const day of dates) { run = previous && addDays(previous, 1) === day ? run + 1 : 1; best = Math.max(best, run); previous = day; }
  return best;
}
export function overview(data: HabitData, today: string) {
  const active = data.habits.filter(h => !h.archived_at);
  const completedByHabit = completedByHabitMap(data.checkins);
  const currentWeek = weekDays(today);
  const todayDow = weekday(today);
  let due = 0;
  let done = 0;
  let weeklyDone = 0;
  let weeklyTotal = 0;
  for (const h of active) {
    const completed = completedByHabit.get(h.id);
    if (today >= h.start_date && h.weekdays.includes(todayDow)) {
      due++;
      if (completed?.has(today)) done++;
    }
    for (let i = 0; i < 7; i++) {
      const day = currentWeek[i];
      if (day >= h.start_date && h.weekdays.includes(i)) {
        weeklyTotal++;
        if (completed?.has(day)) weeklyDone++;
      }
    }
  }
  return { active: active.length, due, done, streak: activityStreak(data.checkins, today), weeklyDone, weeklyTotal, percent: weeklyTotal ? Math.round(weeklyDone / weeklyTotal * 100) : 0 };
}
// A day only closes at 100% when every habit scheduled for it is done;
// archived habits still count for days up to their archive date.
export function isDayComplete(habits: Habit[], checkins: Checkin[], day: string) {
  const due = habits.filter(h => isScheduled(h, day));
  return due.length > 0 && due.every(h => isDone(checkins, h.id, day));
}
// Feedback after recording progress: "Meta do dia atingida" is reserved for
// a fully closed day; a single completed habit is named instead.
export function progressMessage(habit: Habit, entry: Checkin | null, habits: Habit[], checkins: Checkin[], day: string) {
  if (!entry) return 'Registro removido.';
  if (!isComplete(entry)) return 'Progresso registrado.';
  return isDayComplete(habits, checkins, day) ? 'Meta do dia atingida!' : `${habit.name}: feito hoje`;
}
export function streakLabel(count: number) {
  return `${count} ${count === 1 ? 'prática' : 'práticas'} em sequência`;
}
// Streak milestones worth a contained celebration pulse; every other day
// gets only the plain check-in feedback.
export const STREAK_MILESTONES = [7, 30, 100];
export function isStreakMilestone(count: number) {
  return STREAK_MILESTONES.includes(count);
}
// The annual map filter only offers habits that are still active; archived
// history remains visible in the "Todos os hábitos" mode.
export function mapFilterHabits(habits: Habit[]) {
  return habits.filter(h => !h.archived_at);
}
export function makeDemo(today: string): HabitData {
  const start = addDays(today, -180);
  const base: Array<[string, string, string, string, string, string, number[]]> = [
    ['water', 'Beber mais água', '2 litros para cuidar de mim', 'Saúde', 'droplet', 'blue', [0,1,2,3,4,5,6]],
    ['read', 'Ler 20 minutos', 'Uma página de cada vez', 'Aprendizado', 'book', 'orange', [0,1,2,3,4,5,6]],
    ['move', 'Movimentar o corpo', '30 minutos de movimento', 'Saúde', 'dumbbell', 'purple', [0,2,4]],
    ['code', 'Estudar programação', 'Praticar e aprender algo novo', 'Aprendizado', 'code', 'green', [0,1,2,3,4]],
    ['mind', 'Meditar 10 minutos', 'Uma pausa para respirar', 'Bem-estar', 'leaf', 'teal', [0,1,2,3,4,5,6]],
    ['sleep', 'Dormir até as 23h', 'Descansar também é evoluir', 'Bem-estar', 'moon', 'pink', [0,1,2,3,4,5,6]],
  ];
  const habits: Habit[] = base.map(([id,name,description,category,icon,color,weekdays]) => ({ id, name, description, category, icon, color, weekdays, user_id: 'demo', start_date: start, archived_at: null, created_at: `${start}T12:00:00Z` }));
  Object.assign(habits[0], { goal_amount: 2, goal_unit: 'L' });
  Object.assign(habits[1], { goal_amount: 20, goal_unit: 'min' });
  const checkins: Checkin[] = [];
  habits.forEach((h, i) => { for(let offset = 0; offset <= 180; offset++) {
    const day = addDays(today, -offset);
    if (offset === 12 || (offset > 20 && offset % 29 === 0) || (offset > 60 && offset % 11 === 0)) continue;
    const hash = ((offset * 37 + i * 19 + Math.floor(offset / 7) * 11) % 100);
    if (isScheduled(h, day) && (offset === 0 ? i < 2 || i === 4 : hash < (offset < 40 ? 85 : 67))) {
      const target = h.goal_amount ?? 1;
      checkins.push({ habit_id: h.id, user_id: 'demo', completed_on: day,
        amount: offset === 0 && i === 0 ? 1.25 : target, target_amount: target, unit: h.goal_unit ?? null });
    }
  }});
  return { habits, checkins };
}
export function normalizeSearchText(value: string) {
  return value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
export function suggestedStyle(name: string): Pick<HabitInput, 'category' | 'color' | 'icon'> {
  const text = normalizeSearchText(name);
  if (/agua|hidrat/.test(text)) return { category: 'Saúde', color: 'blue', icon: 'droplet' };
  if (/ler|leitura|livro/.test(text)) return { category: 'Aprendizado', color: 'orange', icon: 'book' };
  if (/cod|program|react|estud|ingles|espanhol|typescript|javascript|python|flutter|kotlin/.test(text)) return { category: 'Aprendizado', color: 'green', icon: 'code' };
  if (/trein|academia|exerc/.test(text)) return { category: 'Saúde', color: 'purple', icon: 'dumbbell' };
  if (/dorm|sono/.test(text)) return { category: 'Bem-estar', color: 'purple', icon: 'moon' };
  if (/medit|respir/.test(text)) return { category: 'Bem-estar', color: 'teal', icon: 'leaf' };
  if (/corr|caminh/.test(text)) return { category: 'Saúde', color: 'orange', icon: 'footprints' };
  if (/aliment|fruta|comer/.test(text)) return { category: 'Saúde', color: 'green', icon: 'apple' };
  return { category: 'Pessoal', color: 'blue', icon: 'sparkles' };
}
export function newHabitId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const value = Array.from(bytes, byte => byte.toString(16).padStart(2,'0')).join('');
  return `${value.slice(0,8)}-${value.slice(8,12)}-${value.slice(12,16)}-${value.slice(16,20)}-${value.slice(20)}`;
}
