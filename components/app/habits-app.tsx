'use client';
import { AccountDelete } from '@/components/auth/account-delete';
import { MfaChallenge, MfaSettings } from '@/components/auth/account-security';
import { AuthForm, type AuthMode } from '@/components/auth/auth-form';
import { EntryScreen } from '@/components/auth/entry-screen';
import { Achievements } from '@/components/dashboard/achievements';
import ActivityMap from '@/components/dashboard/activity-map';
import { HabitRankings } from '@/components/dashboard/habit-rankings';
import { SummaryCards } from '@/components/dashboard/summary-cards';
import { WeeklyInsights } from '@/components/dashboard/weekly-insights';
import { HabitDetails } from '@/components/habits/habit-details';
import { HabitForm } from '@/components/habits/habit-form';
import { HabitsSection } from '@/components/habits/habits-section';
import { ProgressDialog } from '@/components/habits/progress-dialog';
import { AppFooter } from '@/components/layout/app-footer';
import { AppHeader } from '@/components/layout/app-header';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { AvatarEditor } from '@/components/profile/profile-avatar';
import { SettingsDialog } from '@/components/profile/settings-dialog';
import { MonthlyReportPanel } from '@/components/reports/monthly-report';
import { Celebration } from '@/components/shared/celebration';
import { HabitIcon } from '@/components/shared/habit-icon';
import { HelpDialog } from '@/components/shared/help-dialog';
import { LoadingState } from '@/components/shared/loading-state';
import { Modal } from '@/components/shared/modal';
import { useHabits } from '@/hooks/use-habits';
import { useLocalReminders } from '@/hooks/use-local-reminders';
import { useProfileAvatar } from '@/hooks/use-profile-avatar';
import { usePwa } from '@/hooks/use-pwa';
import {
  addDays,
  checkinFor,
  dailyGoal,
  formatDay,
  formatQuantity,
  isComplete,
  isScheduled,
  normalizeSearchText,
  overview,
  todayKey,
  weekDays,
  type Habit,
  type HabitInput,
} from '@/lib/habits';
import { resolveAppAccess, type AppAccess } from '@/lib/app-access';
import { gsap, prefersReducedMotion, useGSAP } from '@/lib/motion';
import { getSupabase, supabaseClient } from '@/lib/supabase';
import { searchForTab, tabFromSearch } from '@/lib/tab-route';
import {
  ArrowRight,
  Check,
  CloudCheck,
  Plus,
  RotateCcw,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';

import { type Tab } from '@/config/navigation';
function hasAuthError(url: URL) {
  return url.searchParams.has('error') || new URLSearchParams(url.hash.slice(1)).has('error');
}

function readDarkTheme() {
  try {
    return localStorage.getItem('ritmo.theme') === 'dark';
  } catch {
    return false;
  }
}

export default function HabitsApp() {
  const [today, setToday] = useState(() => todayKey()),
    [tab, setTab] = useState<Tab>(() => tabFromSearch(window.location.search));
  const [toast, setToast] = useState<{ message: string; error?: boolean; id: number } | null>(() =>
    hasAuthError(new URL(window.location.href))
      ? { message: 'O link de autenticação expirou ou foi cancelado. Tente entrar novamente.', error: true, id: 0 }
      : null,
  );
  const notify = useCallback(
    (message: string, error = false) => setToast({ message, error, id: Date.now() }),
    [],
  );
  const pwa = usePwa();
  const store = useHabits(today, notify);
  const [security, setSecurity] = useState(false);
  const [deleteAccount, setDeleteAccount] = useState(false);
  const [quantityDialog, setQuantityDialog] = useState<{ habit: Habit; day: string } | null>(null);
  const { user, data, loading, busy, loadError } = store;
  const avatarOwner = user && !loading && !store.mfaRequired ? user.id : undefined;
  const [pushSync, setPushSync] = useState<{ owner: string; enabled: boolean } | null>(null);
  const handlePushChange = useCallback(
    (enabled: boolean) => {
      if (avatarOwner) setPushSync({ owner: avatarOwner, enabled });
    },
    [avatarOwner],
  );
  useLocalReminders({
    registration: pwa.registration,
    owner: avatarOwner,
    data,
    knownEnabled: pushSync && pushSync.owner === avatarOwner ? pushSync.enabled : undefined,
  });
  const profileAvatar = useProfileAvatar(avatarOwner);
  const [avatarEditorOwner, setAvatarEditorOwner] = useState<string | null>(null);
  const [requestedAuth, setAuth] = useState<AuthMode | null>(null),
    [editing, setEditing] = useState<Habit | null | undefined>(undefined),
    [settings, setSettings] = useState(false),
    [help, setHelp] = useState(false),
    [menu, setMenu] = useState(false);
  const [dark, setDark] = useState(readDarkTheme),
    [weekOffset, setWeekOffset] = useState(0),
    [filter, setFilter] = useState('Todos'),
    [search, setSearch] = useState(''),
    [archived, setArchived] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null),
    [confirmDelete, setConfirmDelete] = useState<Habit | null>(null),
    [detail, setDetail] = useState<Habit | null>(null);
  // The demonstration is an explicit, in-memory choice: reloading returns
  // to the signed-out entry screen instead of opening the menu by default.
  const [demoGeneration, setDemoGeneration] = useState<number | null>(null);
  useEffect(() => {
    const timer = setInterval(() => setToday(todayKey()), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    try {
      localStorage.setItem('ritmo.theme', dark ? 'dark' : 'light');
    } catch {}
  }, [dark]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);
  const auth = store.recovery ? 'reset' : requestedAuth;
  const demoEntered = demoGeneration !== null && demoGeneration === store.authGeneration;
  const access = resolveAppAccess({
    authResolved: store.authResolved,
    hasUser: !!user,
    demoEntered,
    mfaRequired: store.mfaRequired,
    passwordRecovery: store.recovery,
  });
  const pageHeadingRef = useRef<HTMLHeadingElement>(null);
  const previousAccess = useRef<AppAccess>('loading');
  // Leaving the shell (logout, session end, MFA/recovery gate) closes every
  // app-only surface so no menu or dialog survives into the entry screen.
  // State is adjusted during render when access changes, per React guidance,
  // instead of cascading through an effect.
  const [accessSnapshot, setAccessSnapshot] = useState<AppAccess>('loading');
  if (access !== accessSnapshot) {
    setAccessSnapshot(access);
    if (access !== 'app') {
      setMenu(false);
      setSettings(false);
      setHelp(false);
      setEditing(undefined);
      setSelectedDay(null);
      setQuantityDialog(null);
      setConfirmDelete(null);
      setDetail(null);
      setSecurity(false);
      setDeleteAccount(false);
      setAvatarEditorOwner(null);
    }
  }
  // Entering the shell from the entry screen (login or demonstration)
  // lands focus on the page heading; the tab in the URL is preserved, so
  // a signed-out deep link opens on the requested tab after login.
  useEffect(() => {
    const previous = previousAccess.current;
    previousAccess.current = access;
    if (previous !== 'entry' || access !== 'app') return;
    const frame = requestAnimationFrame(() =>
      pageHeadingRef.current?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [access]);
  useEffect(() => {
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.slice(1));
    if (!hasAuthError(url)) return;
    for (const key of ['error', 'error_code', 'error_description']) url.searchParams.delete(key);
    if (hash.has('error')) url.hash = '';
    history.replaceState(history.state, '', url);
  }, []);
  const savedName: string = user?.user_metadata?.display_name ?? '';
  const [editedName, setEditedName] = useState<{ owner: string; original: string; value: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const profileName = editedName && editedName.owner === user?.id && editedName.original === savedName
    ? editedName.value : savedName;
  const stats = useMemo(() => overview(data, today), [data, today]);
  const days = useMemo(() => weekDays(addDays(today, weekOffset * 7)), [today, weekOffset]);
  const openHelp = useCallback(() => setHelp(true), []);
  const firstName = user?.user_metadata?.display_name?.split(' ')[0] || 'Seu espaço';
  const initials = user
    ? (user.user_metadata?.display_name || user.email || 'U').slice(0, 2).toUpperCase()
    : 'V';
  const query = normalizeSearchText(search.trim());
  const visibleHabits = data.habits.filter(
    (h) =>
      (archived ? !!h.archived_at : !h.archived_at) &&
      (filter === 'Todos' || h.category === filter) &&
      (!query ||
        normalizeSearchText(h.name).includes(query) ||
        normalizeSearchText(h.description).includes(query)),
  );
  function openHabitDay(habit: Habit, day: string) {
    const entry = checkinFor(data.checkins, habit.id, day);
    if (dailyGoal(habit, entry).unit) setQuantityDialog({ habit, day });
    else void store.toggle(habit, day);
  }
  function applyTab(next: Tab) {
    setTab(next);
    setMenu(false);
    setArchived(false);
    setFilter('Todos');
    setSearch('');
  }
  function navigate(next: Tab) {
    applyTab(next);
    const url = `${window.location.pathname}${searchForTab(next, window.location.search)}${window.location.hash}`;
    window.history.pushState(null, '', url);
  }
  // Browser back/forward walks between tabs through the same state reset.
  useEffect(() => {
    const onPopState = () => applyTab(tabFromSearch(window.location.search));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Tab entrance: short stagger over the incoming sections and habit cards.
  // Skips the first mount (skeleton already covered it) and reduced motion.
  const mainRef = useRef<HTMLElement>(null);
  const enteredTab = useRef<Tab | null>(null);
  useGSAP(
    () => {
      if (enteredTab.current === null) {
        enteredTab.current = tab;
        return;
      }
      if (enteredTab.current === tab) return;
      enteredTab.current = tab;
      if (loading || prefersReducedMotion() || !mainRef.current) return;
      const sections = mainRef.current.querySelectorAll(
        ':scope > section, :scope > .demo-banner, :scope > .network-banner',
      );
      gsap.fromTo(
        sections,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.32, ease: 'power1.out', stagger: 0.04, clearProps: 'transform,opacity' },
      );
      const cards = mainRef.current.querySelectorAll('.habit-card');
      if (cards.length) {
        gsap.fromTo(
          cards,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.34, ease: 'power1.out', stagger: 0.03, delay: 0.05, clearProps: 'transform,opacity' },
        );
      }
    },
    { scope: mainRef, dependencies: [tab, loading] },
  );

  // Day-complete celebration: fires only on the transition into a fully
  // closed day, never on initial load with the day already complete.
  const [celebration, setCelebration] = useState(0);
  const dayWasComplete = useRef<boolean | null>(null);
  const dayComplete = stats.due > 0 && stats.done === stats.due;
  useEffect(() => {
    if (loading) return;
    if (dayWasComplete.current === false && dayComplete) {
      setCelebration((key) => key + 1);
    }
    dayWasComplete.current = dayComplete;
  }, [dayComplete, loading]);

  // After creating a habit, take the user to its card: right tab, filters
  // cleared, scrolled into view with a brief highlight ring. Focus is not
  // stolen; the toast already announced the creation.
  const [highlightId, setHighlightId] = useState<string | null>(null);
  async function handleSaveHabit(input: HabitInput, existing?: Habit) {
    const result = await store.saveHabit(input, existing);
    if (!existing && typeof result === 'string') {
      if (tab !== 'overview' && tab !== 'habits') navigate('habits');
      else {
        setArchived(false);
        setFilter('Todos');
        setSearch('');
      }
      setHighlightId(result);
    }
    return !!result;
  }
  useEffect(() => {
    if (!highlightId) return;
    let cancelled = false;
    let attempts = 0;
    const seek = () => {
      if (cancelled) return;
      const card = document.querySelector(`[data-habit-id="${highlightId}"]`);
      if (card) {
        card.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'center',
        });
        return;
      }
      if (++attempts < 20) requestAnimationFrame(seek);
    };
    requestAnimationFrame(seek);
    const clear = setTimeout(() => setHighlightId(null), 2800);
    return () => {
      cancelled = true;
      clearTimeout(clear);
    };
  }, [highlightId, tab, data.habits]);
  function exportData() {
    const blob = new Blob(
      [
        JSON.stringify(
          { app: 'Ritmo', version: 1, exported_at: new Date().toISOString(), ...data },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = `ritmo-habitos-${today}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30000);
    notify('Seu histórico foi exportado.');
  }
  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (!user || savingProfile) return;
    const trimmed = profileName.trim();
    if (trimmed.length < 2) {
      notify('Informe um nome com pelo menos 2 caracteres.', true);
      return;
    }
    setSavingProfile(true);
    try {
      const { error } = await getSupabase().auth.updateUser({
        data: { display_name: trimmed },
      });
      if (!error) setEditedName(null);
      notify(error ? 'Não foi possível atualizar seu nome.' : 'Nome atualizado!', !!error);
    } catch {
      notify('Não foi possível atualizar seu nome.', true);
    } finally {
      setSavingProfile(false);
    }
  }
  function openAvatarEditor() {
    if (!avatarOwner) return;
    setSettings(false);
    setMenu(false);
    setAvatarEditorOwner(avatarOwner);
  }
  const weekLabel = `${formatDay(days[0], { day: '2-digit', month: 'short' }).replace('.', '')} — ${formatDay(days[6], { day: '2-digit', month: 'short' }).replace('.', '')}`;
  function enterDemo() {
    setAuth(null);
    setDemoGeneration(store.authGeneration);
  }
  function exitDemo() {
    setDemoGeneration(null);
    setMenu(false);
    setSettings(false);
    setHelp(false);
  }
  const toastNode = toast && (
    <div
      className={`toast ${toast.error ? 'error' : ''} ${access === 'app' ? '' : 'is-entry'}`}
      role={toast.error ? 'alert' : 'status'}
    >
      {toast.error ? <WifiOff size={18} /> : <Check size={18} />}
      <span>{toast.message}</span>
      <button aria-label="Fechar aviso" onClick={() => setToast(null)}>
        <X size={15} />
      </button>
    </div>
  );
  // While the saved session resolves, only the neutral skeleton shows:
  // neither the entry screen nor the menu flashes first.
  if (access === 'loading') {
    return (
      <>
        <LoadingState />
        {toastNode}
      </>
    );
  }
  return (
    <>
      {access === 'entry' ? (
        <EntryScreen
          dark={dark}
          accountAvailable={!!supabaseClient}
          onTheme={() => setDark(!dark)}
          onLogin={() => setAuth('login')}
          onSignup={() => setAuth('signup')}
          onDemo={enterDemo}
        />
      ) : (
    <div className="app-shell">
      {menu && (
        <button
          className="mobile-backdrop"
          aria-label="Fechar menu"
          onClick={() => setMenu(false)}
        />
      )}
      <AppSidebar
        menu={menu}
        tab={tab}
        activeCount={stats.active}
        user={user}
        demo={demoEntered}
        firstName={firstName}
        initials={initials}
        avatar={profileAvatar.avatar}
        canEditAvatar={!!avatarOwner}
        onClose={() => setMenu(false)}
        onNavigate={navigate}
        onSettings={() => {
          setSettings(true);
          setMenu(false);
        }}
        onHelp={() => {
          setHelp(true);
          setMenu(false);
        }}
        onAvatar={openAvatarEditor}
        onLogin={() => setAuth('login')}
        onLogout={() => void store.logout()}
        onExitDemo={exitDemo}
      />
      <div className="app-main">
        <AppHeader
          menu={menu}
          tab={tab}
          today={today}
          dark={dark}
          user={user}
          initials={initials}
          avatar={profileAvatar.avatar}
          canEditAvatar={!!avatarOwner}
          onMenu={() => setMenu(true)}
          onTheme={() => setDark(!dark)}
          onAvatar={openAvatarEditor}
          onLogin={() => setAuth('login')}
        />
        <main className="main-content" ref={mainRef}>
          <section className="page-heading">
            <div>
              <h1 ref={pageHeadingRef} tabIndex={-1}>
                {tab === 'overview' ? (
                  <>
                    Pequenos hábitos. <span>Grandes mudanças.</span>
                  </>
                ) : tab === 'habits' ? (
                  'Construa a sua melhor rotina.'
                ) : tab === 'stats' ? (
                  'Veja o quanto você já evoluiu.'
                ) : tab === 'reports' ? (
                  'Acompanhe sua evolução mensal.'
                ) : (
                  'Cada passo merece ser celebrado.'
                )}
              </h1>
              <p>
                {tab === 'overview'
                  ? 'Seu progresso é a soma dos pequenos passos que você dá todos os dias.'
                  : tab === 'habits'
                    ? 'Hábitos que fazem sentido para você, no seu ritmo.'
                    : tab === 'stats'
                      ? 'Transforme seus registros em motivação para continuar.'
                      : tab === 'reports'
                        ? 'Escolha um mês para consultar e exportar suas metas.'
                        : 'Conquistas que contam a história da sua constância.'}
              </p>
            </div>
            <button
              className="button primary new-habit"
              onClick={() => setEditing(null)}
              disabled={loading || loadError || store.mfaRequired}
            >
              <Plus size={18} /> Novo hábito
            </button>
          </section>
          {!user && demoEntered && !loading && (
            <div className="demo-banner">
              <div>
                <span className="demo-pill">Demonstração</span>
                <p>
                  Um gostinho do seu novo ritmo.{' '}
                  <span>{supabaseClient ? 'Crie uma conta para ter seu espaço na nuvem.' : 'Nesta prévia, seus hábitos ficam salvos neste navegador.'}</span>
                </p>
              </div>
              {supabaseClient && (
                <button onClick={() => setAuth('signup')}>
                  Criar minha conta <ArrowRight size={15} />
                </button>
              )}
            </div>
          )}
          {(store.offline || store.pending > 0 || store.syncError) && !store.mfaRequired && (
            <div className="network-banner" role="status">
              {store.offline ? <WifiOff size={17} /> : <CloudCheck size={17} />}
              <span>
                {store.offline
                  ? user
                    ? 'Sem conexão. As alterações ficam guardadas neste dispositivo.'
                    : 'Você está offline. A demonstração fica neste navegador.'
                  : store.syncError
                    ? 'A sincronização encontrou um problema.'
                    : 'Sincronizando suas alterações.'}
                {store.pending > 0 &&
                  ` ${store.pending} ${store.pending === 1 ? 'alteração pendente' : 'alterações pendentes'}.`}
              </span>
              {user && (store.syncError || store.offline) && (
                <button
                  className="button secondary sync-retry"
                  disabled={store.syncing}
                  onClick={() => void store.reload()}
                >
                  Tentar sincronizar
                </button>
              )}
            </div>
          )}
          {loadError ? (
            <section className="empty-state panel">
              <CloudCheck size={35} />
              <h2>Vamos tentar de novo?</h2>
              <p>
                Não conseguimos carregar seus hábitos. Confira a conexão para acessar seus dados.
              </p>
              <button className="button primary" onClick={() => void store.reload()}>
                <RotateCcw size={17} />
                Tentar novamente
              </button>
            </section>
          ) : loading ? (
            <LoadingState embedded />
          ) : (
            <>
              {(tab === 'overview' || tab === 'stats') && (
                <>
                  <SummaryCards stats={stats} />
                  <ActivityMap data={data} today={today} onSelect={setSelectedDay} />
                </>
              )}
              {(tab === 'overview' || tab === 'habits') && (
                <HabitsSection
                  visibleHabits={visibleHabits}
                  checkins={data.checkins}
                  days={days}
                  today={today}
                  busy={busy}
                  highlightedId={highlightId}
                  archived={archived}
                  filter={filter}
                  search={search}
                  weekLabel={weekLabel}
                  weekOffset={weekOffset}
                  onWeekChange={setWeekOffset}
                  onFilterChange={setFilter}
                  onSearchChange={setSearch}
                  onArchivedChange={setArchived}
                  onNew={() => setEditing(null)}
                  onDay={openHabitDay}
                  onEdit={setEditing}
                  onArchive={(habit) => void store.archive(habit)}
                  onDetails={setDetail}
                  onDelete={setConfirmDelete}
                />
              )}
              {(tab === 'overview' || tab === 'stats') && (
                <WeeklyInsights
                  data={data}
                  today={today}
                  onDay={setSelectedDay}
                  onHelp={openHelp}
                />
              )}
              {tab === 'stats' && (
                <HabitRankings
                  data={data}
                  today={today}
                  onExport={exportData}
                  onDetail={setDetail}
                />
              )}
              {tab === 'reports' && (
                <MonthlyReportPanel data={data} today={today} notify={notify} />
              )}
              {tab === 'achievements' && <Achievements data={data} today={today} />}
              <AppFooter signedIn={!!user} pending={store.pending} />
            </>
          )}
        </main>
      </div>
    </div>
      )}
      {access === 'app' && editing !== undefined && !store.mfaRequired && (
        <HabitForm
          habit={editing ?? undefined}
          onClose={() => setEditing(undefined)}
          onSave={handleSaveHabit}
          busy={busy}
        />
      )}
      {store.mfaRequired && (
        <MfaChallenge
          onVerified={() => notify('Segundo fator verificado.')}
          onExit={() => void store.logout()}
        />
      )}
      {access === 'app' && security && user && !store.mfaRequired && <MfaSettings onClose={() => setSecurity(false)} />}
      {auth && !store.mfaRequired && !(auth === 'reset' && loading) && (
        <AuthForm
          key={auth}
          initialMode={auth}
          onClose={() => {
            setAuth(null);
            store.setRecovery(false);
          }}
          onResetDone={() => {
            store.setRecovery(false);
            notify('Senha atualizada com sucesso.');
          }}
        />
      )}
      {access === 'app' && selectedDay && !quantityDialog && !store.mfaRequired && (
        <Modal
          title={formatDay(selectedDay, { weekday: 'long', day: 'numeric', month: 'long' })}
          description={
            selectedDay === today
              ? 'O que você já fez por você hoje?'
              : 'Consulte ou ajuste suas marcações anteriores.'
          }
          onClose={() => setSelectedDay(null)}
        >
          <div className="day-detail-list">
            {data.habits
              .filter(
                (habit) =>
                  isScheduled(habit, selectedDay) ||
                  checkinFor(data.checkins, habit.id, selectedDay),
              )
              .map((habit) => {
                const entry = checkinFor(data.checkins, habit.id, selectedDay);
                const goal = dailyGoal(habit, entry);
                const done = !!entry && isComplete(entry);
                return (
                  <button
                    key={habit.id}
                    className={`day-detail-row tone-${habit.color}`}
                    disabled={busy || selectedDay > today}
                    onClick={() => openHabitDay(habit, selectedDay)}
                  >
                    <span className="habit-icon">
                      <HabitIcon name={habit.icon} />
                    </span>
                    <span>
                      <strong>{habit.name}</strong>
                      <small>
                        {goal.unit
                          ? `${formatQuantity(goal.amount)} / ${formatQuantity(goal.target)} ${goal.unit}`
                          : habit.description || habit.category}
                      </small>
                    </span>
                    <span className={`day-detail-check ${done ? 'done' : ''}`}>
                      {done ? <Check size={18} /> : goal.unit ? <Plus size={15} /> : null}
                    </span>
                  </button>
                );
              })}
            {!data.habits.some(
              (habit) =>
                isScheduled(habit, selectedDay) || checkinFor(data.checkins, habit.id, selectedDay),
            ) && <p className="empty-inline">Nenhum hábito previsto para este dia.</p>}
          </div>
        </Modal>
      )}
      {access === 'app' && quantityDialog && !store.mfaRequired && (
        <ProgressDialog
          habit={quantityDialog.habit}
          day={quantityDialog.day}
          entry={checkinFor(data.checkins, quantityDialog.habit.id, quantityDialog.day)}
          busy={busy}
          onClose={() => setQuantityDialog(null)}
          onSave={(amount) =>
            store.recordProgress(quantityDialog.habit, quantityDialog.day, amount)
          }
        />
      )}
      {access === 'app' && confirmDelete && (
        <Modal
          title="Excluir este hábito?"
          description={`“${confirmDelete.name}” e todas as suas marcações serão excluídos permanentemente. Para guardar seu histórico, prefira arquivar.`}
          onClose={() => setConfirmDelete(null)}
        >
          <div className="modal-actions">
            <button className="button secondary" onClick={() => setConfirmDelete(null)}>
              Manter hábito
            </button>
            <button
              className="button danger-button"
              disabled={busy}
              onClick={async () => {
                const ok = await store.remove(confirmDelete);
                if (ok) setConfirmDelete(null);
              }}
            >
              <Trash2 size={16} />
              Excluir hábito
            </button>
          </div>
        </Modal>
      )}
      {access === 'app' && detail && (
        <HabitDetails
          habit={detail}
          data={data}
          today={today}
          onClose={() => setDetail(null)}
          onEdit={() => {
            setEditing(detail);
            setDetail(null);
          }}
        />
      )}
      {access === 'app' && settings && !store.mfaRequired && (
        <SettingsDialog
          user={user}
          pwa={pwa}
          avatar={profileAvatar.avatar}
          initials={initials}
          canEditAvatar={!!avatarOwner}
          profileName={profileName}
          savingProfile={savingProfile}
          dark={dark}
          onClose={() => setSettings(false)}
          onSecurity={() => {
            setSettings(false);
            setSecurity(true);
          }}
          onAvatar={openAvatarEditor}
          onNameChange={(value) => user && setEditedName({ owner: user.id, original: savedName, value })}
          onSaveProfile={saveProfile}
          onSignup={() => {
            setSettings(false);
            setAuth('signup');
          }}
          onTheme={() => setDark(!dark)}
          onExport={exportData}
          onLogout={() => {
            setSettings(false);
            void store.logout();
          }}
          onDelete={() => {
            setSettings(false);
            setDeleteAccount(true);
          }}
          onPushChange={handlePushChange}
        />
      )}
      {access === 'app' &&
        avatarOwner &&
        avatarEditorOwner === avatarOwner &&
        (profileAvatar.loading || profileAvatar.failed ? (
          <Modal title="Foto ou avatar" onClose={() => setAvatarEditorOwner(null)}>
            {profileAvatar.failed ? (
              <div className="form-stack">
                <p className="form-error" role="alert">
                  Não foi possível carregar seu perfil.
                </p>
                <button type="button" className="button secondary" onClick={profileAvatar.retry}>
                  Tentar novamente
                </button>
              </div>
            ) : (
              <p role="status">Carregando seu perfil…</p>
            )}
          </Modal>
        ) : (
          <AvatarEditor
            key={avatarOwner}
            avatar={profileAvatar.avatar}
            initials={initials}
            onClose={() => setAvatarEditorOwner(null)}
            onSave={async (avatar) => {
              const saved = await profileAvatar.save(avatar);
              if (saved) notify('Perfil atualizado!');
              return saved;
            }}
          />
        ))}
      {access === 'app' && deleteAccount && user && !store.mfaRequired && (
        <AccountDelete onClose={() => setDeleteAccount(false)} onDelete={store.deleteAccount} />
      )}
      {access === 'app' && help && <HelpDialog onClose={() => setHelp(false)} />}
      {access === 'app' && <Celebration burstKey={celebration} onDone={() => setCelebration(0)} />}
      {toastNode}
    </>
  );
}
