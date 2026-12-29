'use client';

import { disableDevicePush,unsubscribeDevicePush } from '@/lib/device-push';
import {
checkinFor,
dailyGoal,
isDone,
isScheduled,
makeDemo,
newHabitId,
progressMessage,
validQuantity,
type Checkin,
type Habit,
type HabitData,
type HabitInput,
} from '@/lib/habits';
import {
  applyChange,
  cacheView,
  EMPTY_DATA,
  isPermanentSyncConflict,
  readCache,
  writeCache,
  type AccountCache,
  type Change,
} from '@/lib/offline-data';
import { getSupabase, supabaseClient } from '@/lib/supabase';
import { FunctionsHttpError,type Session,type User } from '@supabase/supabase-js';
import { useCallback,useEffect,useRef,useState } from 'react';

const DEMO_KEY = 'ritmo.demo.v1';

function accessKey(session: Session) {
  try {
    const payload = session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(payload));
    return typeof claims.session_id === 'string'
      ? `${claims.session_id}:${claims.aal ?? 'aal1'}`
      : '';
  } catch {
    return '';
  }
}

function demoData(today: string) {
  try {
    const stored = localStorage.getItem(DEMO_KEY);
    const parsed = stored ? JSON.parse(stored) : null;
    if (Array.isArray(parsed?.habits) && Array.isArray(parsed?.checkins))
      return parsed as HabitData;
  } catch {
    /* A corrupt demo snapshot can be recreated. */
  }
  return makeDemo(today);
}

async function cloudData(owner: string): Promise<HabitData> {
  const habits: Habit[] = [];
  const checkins: Checkin[] = [];
  for (let offset = 0; ; offset += 1000) {
    const result = await getSupabase()
      .from('habits')
      .select('*')
      .eq('user_id', owner)
      .order('created_at')
      .order('id')
      .range(offset, offset + 999);
    if (result.error) throw result.error;
    habits.push(...result.data);
    if (result.data.length < 1000) break;
  }
  for (let offset = 0; ; offset += 1000) {
    const result = await getSupabase()
      .from('habit_checkins')
      .select('*')
      .eq('user_id', owner)
      .order('completed_on')
      .order('habit_id')
      .range(offset, offset + 999);
    if (result.error) throw result.error;
    checkins.push(...result.data);
    if (result.data.length < 1000) break;
  }
  return { habits, checkins };
}

async function sendChange(owner: string, change: Change) {
  switch (change.kind) {
    case 'create':
      return (
        await getSupabase()
          .from('habits')
          .upsert(change.habit, { onConflict: 'id', ignoreDuplicates: true })
      ).error;
    case 'update':
      return (
        await getSupabase()
          .from('habits')
          .update(change.fields)
          .eq('id', change.habitId)
          .eq('user_id', owner)
      ).error;
    case 'remove':
      return (await getSupabase().from('habits').delete().eq('id', change.habitId).eq('user_id', owner))
        .error;
    case 'progress':
      return (
        await getSupabase().rpc('ritmo_record_progress', {
          p_habit_id: change.habitId,
          p_day: change.day,
          p_amount: change.entry?.amount ?? 0,
        })
      ).error;
  }
}

function networkFailure(error: unknown) {
  if (!navigator.onLine || error instanceof TypeError) return true;
  if (!error || typeof error !== 'object') return false;
  return (
    'message' in error &&
    /failed to fetch|fetch failed|networkerror|load failed|network request failed/i.test(
      String(error.message),
    )
  );
}

export function useHabits(today: string, notify: (message: string, error?: boolean) => void) {
  const [user, setUser] = useState<User | null>(null);
  // Until Supabase reports the initial session, the shell must not guess
  // between the signed-out entry screen and the authenticated menu.
  const [authResolved, setAuthResolved] = useState(!supabaseClient);
  // Bumps whenever the authenticated identity changes, so an explicit demo
  // entry cannot silently resume after a login/logout cycle.
  const [authGeneration, setAuthGeneration] = useState(0);
  const [data, setData] = useState<HabitData>(() => supabaseClient ? EMPTY_DATA : demoData(today));
  const [loading, setLoading] = useState(!!supabaseClient);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [pending, setPending] = useState(0);
  const [recovery, setRecovery] = useState(false);
  const [offline, setOffline] = useState(() => !navigator.onLine);
  const [mfaRequired, setMfaRequired] = useState(false);
  const dataRef = useRef<HabitData>(data);
  const sessionRef = useRef<Session | null>(null);
  const syncRef = useRef<{ key: string; task: Promise<void> } | null>(null);
  const accountActionRef = useRef(false);
  const pendingSavesRef = useRef(0);
  const queueChainRef = useRef(Promise.resolve());
  const todayRef = useRef(today);
  useEffect(() => {
    todayRef.current = today;
  }, [today]);

  const publish = useCallback((next: HabitData, count = 0) => {
    dataRef.current = next;
    setData(next);
    setPending(count);
  }, []);

  const refresh = useCallback(
    async (session = sessionRef.current) => {
      if (!session) {
        publish(demoData(todayRef.current));
        setLoadError(false);
        setLoading(false);
        return;
      }
      const owner = session.user.id;
      const key = accessKey(session);
      const current = () =>
        !!sessionRef.current &&
        sessionRef.current.user.id === owner &&
        accessKey(sessionRef.current) === key;
      const syncKey = owner + ':' + key;
      if (syncRef.current?.key === syncKey) return syncRef.current.task;

      const task = (async () => {
        setSyncing(true);
        setSyncError(false);
        let cached: AccountCache | undefined;
        let authorized = false;
        const show = (record: AccountCache) => {
          if (!current()) return;
          publish(cacheView(record), record.pending.length);
          setLoadError(false);
          setLoading(false);
        };
        try {
          cached = await readCache(owner);
          if (!current()) return;
          if (!navigator.onLine) {
            setOffline(true);
            if (key && cached?.sessionKey === key) show(cached);
            else setLoadError(true);
            return;
          }
          const assurance = await getSupabase().rpc('ritmo_requires_mfa');
          if (assurance.error) throw assurance.error;
          if (!current()) return;
          setMfaRequired(assurance.data);
          setOffline(false);
          if (assurance.data) {
            publish(EMPTY_DATA);
            setLoadError(false);
            return;
          }
          authorized = true;
          if (cached?.sessionKey === key) show(cached);
          const sync = async () => {
            let conflicts = 0;
            while (current()) {
              const record = await readCache(owner);
              const next = record?.pending[0];
              if (!next) break;
              if (!current()) return;
              const error = await sendChange(owner, next);
              if (!current()) return;
              const conflict = isPermanentSyncConflict(error);
              if (error && !conflict) throw error;
              if (conflict) conflicts++;
              cached = await writeCache(
                owner,
                (old) =>
                  old && {
                    ...old,
                    snapshot: conflict ? old.snapshot : applyChange(old.snapshot, next),
                    pending: old.pending.filter((change) => change.id !== next.id),
                  },
              );
              if (cached?.sessionKey === key) show(cached);
            }
            if (!current()) return;
            const snapshot = await cloudData(owner);
            if (!current()) return;
            cached = await writeCache(owner, (old) => ({
              sessionKey: key,
              snapshot,
              pending: old?.pending ?? [],
            }));
            if (cached) show(cached);
            if (conflicts)
              notify(
                'Algumas alterações foram ignoradas porque o hábito ou seus dados mudaram em outro dispositivo.',
                true,
              );
          };
          if (navigator.locks) await navigator.locks.request(`ritmo-sync-${owner}`, sync);
          else await sync();
        } catch (error) {
          if (!current()) return;
          const disconnected = networkFailure(error);
          setOffline(disconnected);
          setSyncError(!disconnected);
          if (key && cached?.sessionKey === key && (disconnected || authorized)) show(cached);
          else {
            publish(EMPTY_DATA);
            setLoadError(true);
          }
        } finally {
          if (current()) {
            setSyncing(false);
            setLoading(false);
          }
        }
      })();
      syncRef.current = { key: syncKey, task };
      try {
        await task;
      } finally {
        if (syncRef.current?.task === task) syncRef.current = null;
      }
    },
    [notify, publish],
  );

  useEffect(() => {
    let mounted = true;
    const listener = supabaseClient?.auth.onAuthStateChange((event, session) => {
      // Keep SDK calls outside its auth event lock.
      setTimeout(() => {
        if (!mounted) return;
        const previous = sessionRef.current;
        const changed =
          previous?.user.id !== session?.user.id ||
          (previous && session && accessKey(previous) !== accessKey(session));
        sessionRef.current = session;
        setUser(session?.user ?? null);
        setAuthResolved(true);
        if (changed || event === 'SIGNED_OUT') setAuthGeneration((value) => value + 1);
        if (event === 'PASSWORD_RECOVERY') setRecovery(true);
        if (
          changed ||
          event === 'INITIAL_SESSION' ||
          event === 'SIGNED_OUT' ||
          event === 'PASSWORD_RECOVERY'
        ) {
          if (changed || event === 'SIGNED_OUT') {
            publish(EMPTY_DATA);
            setMfaRequired(false);
            setLoadError(false);
            setLoading(true);
          }
          void refresh(session);
        }
      }, 0);
    });
    const online = () => {
      setOffline(false);
      if (sessionRef.current) void refresh();
    };
    const offline = () => setOffline(true);
    const visible = () => {
      if (document.visibilityState === 'visible' && sessionRef.current) void refresh();
    };
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', visible);
    return () => {
      mounted = false;
      listener?.data.subscription.unsubscribe();
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [publish, refresh]);

  useEffect(() => {
    if (user && pending && !offline && !syncing && !syncError && !mfaRequired) void refresh();
  }, [user, pending, offline, syncing, syncError, mfaRequired, refresh]);

  async function queue(change: Change, message: string | ((next: HabitData) => string)) {
    if (accountActionRef.current || loading || loadError || mfaRequired) return false;
    pendingSavesRef.current += 1;
    setBusy(true);
    const run = async () => {
      try {
        if (accountActionRef.current) return false;
        const session = sessionRef.current;
        let published: HabitData = dataRef.current;
        if (!session) {
          published = applyChange(dataRef.current, change);
          localStorage.setItem(DEMO_KEY, JSON.stringify(published));
          publish(published);
        } else {
          const key = accessKey(session);
          const next = await writeCache(session.user.id, (old) => ({
            sessionKey: key,
            snapshot: old?.snapshot ?? EMPTY_DATA,
            pending: [...(old?.pending ?? []), change],
          }));
          if (
            next &&
            sessionRef.current?.user.id === session.user.id &&
            accessKey(sessionRef.current) === key
          ) {
            published = cacheView(next);
            publish(published, next.pending.length);
          }
        }
        notify(typeof message === 'function' ? message(published) : message);
        return true;
      } catch {
        notify('Não foi possível guardar a alteração neste dispositivo. Tente novamente.', true);
        return false;
      } finally {
        pendingSavesRef.current -= 1;
        if (pendingSavesRef.current === 0 && !accountActionRef.current) setBusy(false);
      }
    };
    const result = queueChainRef.current.then(run, run);
    queueChainRef.current = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  async function saveHabit(input: HabitInput, existing?: Habit) {
    if (existing)
      return queue(
        { id: newHabitId(), kind: 'update', habitId: existing.id, fields: input },
        'Hábito atualizado.',
      );
    if (dataRef.current.habits.filter((h) => !h.archived_at).length >= 100) {
      notify('Você já tem 100 hábitos ativos. Arquive um hábito para criar outro.', true);
      return false;
    }
    const habit: Habit = {
      ...input,
      id: newHabitId(),
      user_id: sessionRef.current?.user.id ?? 'demo',
      start_date: today,
      archived_at: null,
      created_at: new Date().toISOString(),
    };
    // The created id lets the shell scroll to and highlight the new card.
    const created = await queue({ id: newHabitId(), kind: 'create', habit }, 'Hábito criado.');
    return created ? habit.id : false;
  }

  async function recordProgress(habit: Habit, day: string, amount: number) {
    const previous = checkinFor(dataRef.current.checkins, habit.id, day);
    if (day > today || (!previous && !isScheduled(habit, day)) || !validQuantity(amount))
      return false;
    const goal = dailyGoal(habit, previous);
    const entry: Checkin | null = amount
      ? {
          habit_id: habit.id,
          completed_on: day,
          user_id: sessionRef.current?.user.id ?? 'demo',
          amount,
          target_amount: goal.target,
          unit: goal.unit,
        }
      : null;
    return queue({ id: newHabitId(), kind: 'progress', habitId: habit.id, day, entry }, (next) =>
      progressMessage(habit, entry, next.habits, next.checkins, day),
    );
  }

  async function toggle(habit: Habit, day: string) {
    return recordProgress(habit, day, isDone(dataRef.current.checkins, habit.id, day) ? 0 : 1);
  }

  async function archive(habit: Habit) {
    if (habit.archived_at && dataRef.current.habits.filter((h) => !h.archived_at).length >= 100) {
      notify('Você já tem 100 hábitos ativos. Arquive um hábito para reativar outro.', true);
      return false;
    }
    const archived_at = habit.archived_at ? null : today;
    return queue(
      { id: newHabitId(), kind: 'update', habitId: habit.id, fields: { archived_at } },
      archived_at ? 'Hábito arquivado. Seu histórico foi preservado.' : 'Hábito reativado.',
    );
  }

  async function remove(habit: Habit) {
    return queue(
      { id: newHabitId(), kind: 'remove', habitId: habit.id },
      'Hábito e marcações excluídos.',
    );
  }

  async function logout() {
    const session = sessionRef.current;
    if (!session || accountActionRef.current || pendingSavesRef.current > 0) return;
    accountActionRef.current = true;
    setBusy(true);
    try {
      const cached = await readCache(session.user.id);
      if (cached?.pending.length) {
        notify('Sincronize as alterações deste dispositivo antes de sair.', true);
        return;
      }
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration().catch(() => undefined);
        if (registration?.active)
          await disableDevicePush(registration, session.user.id).catch(() => {});
      }
      const { error } = await getSupabase().auth.signOut({ scope: 'local' });
      if (error) throw error;
      await writeCache(session.user.id, (old) =>
        old?.pending.length ? { ...old, sessionKey: '', snapshot: EMPTY_DATA } : undefined,
      );
    } catch {
      notify('Não foi possível sair. Confira sua conexão e tente novamente.', true);
    } finally {
      accountActionRef.current = false;
      if (pendingSavesRef.current === 0) setBusy(false);
    }
  }

  async function deleteAccount() {
    const session = sessionRef.current;
    if (!session || accountActionRef.current || pendingSavesRef.current > 0)
      return 'Entre na sua conta e tente novamente.';
    if (!navigator.onLine) return 'Conecte-se à internet para excluir a conta.';
    accountActionRef.current = true;
    setBusy(true);
    try {
      const { data: result, error } = await getSupabase().functions.invoke<{ code: string }>(
        'ritmo-account',
        {
          body: { confirmation: 'EXCLUIR' },
          headers: { Authorization: `Bearer ${session.access_token}` },
        },
      );
      if (error instanceof FunctionsHttpError) {
        const failure = await error.context.json().catch(() => null);
        if (failure?.code === 'recent_login_required' || failure?.code === 'sign_in_required') {
          return 'Saia da conta, entre novamente e confirme a exclusão em até 15 minutos.';
        }
        if (failure?.code === 'mfa_required')
          return 'Entre novamente e confirme seu código de duas etapas.';
      }
      if (error || result?.code !== 'account_deleted')
        return 'Não foi possível confirmar a exclusão. Tente novamente.';

      const cleanup: Promise<unknown>[] = [writeCache(session.user.id, () => undefined)];
      if (sessionRef.current?.user.id === session.user.id) {
        sessionRef.current = null;
        setUser(null);
        publish(EMPTY_DATA);
        cleanup.push(
          getSupabase().auth.signOut({ scope: 'local' }).then(({ error }) => {
            if (error) throw error;
          }),
        );
        cleanup.push(
          (async () => {
            const registration =
              'serviceWorker' in navigator
                ? await navigator.serviceWorker.getRegistration()
                : undefined;
            await unsubscribeDevicePush(registration);
          })(),
        );
      }
      const cleared = (await Promise.allSettled(cleanup)).every(
        (item) => item.status === 'fulfilled',
      );
      notify(
        cleared
          ? 'Sua conta foi excluída.'
          : 'Conta excluída. Limpe os dados do Ritmo neste navegador.',
        !cleared,
      );
    } catch {
      return 'Não foi possível confirmar a exclusão. Confira sua conexão e tente novamente.';
    } finally {
      accountActionRef.current = false;
      if (pendingSavesRef.current === 0) setBusy(false);
    }
  }

  return {
    user,
    authResolved,
    authGeneration,
    data,
    loading,
    loadError,
    busy,
    offline,
    syncing,
    syncError,
    pending,
    mfaRequired,
    recovery,
    setRecovery,
    saveHabit,
    toggle,
    recordProgress,
    archive,
    remove,
    logout,
    deleteAccount,
    reload: () => refresh(),
  };
}
