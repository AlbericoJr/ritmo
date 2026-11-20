'use client';
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { Archive, ArrowDownToLine, ArrowRight, Award, BarChart3, CalendarDays, Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, CirclePlus, CloudCheck, Ellipsis, Flame, FileText, FolderHeart, Heart, LayoutDashboard, Leaf, LoaderCircle, LogIn, LogOut, Menu, Moon, Pencil, Plus, RotateCcw, Search, Settings2, ShieldCheck, Sparkles, Sprout, Sun, Target, Trash2, TrendingUp, Trophy, WifiOff, X } from 'lucide-react';
import { addDays, checkinFor, dailyGoal, formatDay, formatQuantity, habitStreak, isComplete, isDone, isScheduled, longestActivityStreak, overview, todayKey, weekDays, weeklyProgress, WEEKDAYS, type Habit } from '@/lib/habits';
import { useHabits } from '@/lib/use-habits';
import { supabase } from '@/lib/supabase';
import { AuthForm, Brand, HabitForm, HabitIcon, Modal, ProgressRing, type AuthMode } from './habit-ui';
import ActivityMap from './activity-map';
import { usePwa } from '@/lib/use-pwa';
import { DeviceSettings } from './device-settings';
import { MfaChallenge, MfaSettings } from './account-security';
import { MonthlyReportPanel } from './monthly-report';
import { HabitCard } from './habit-card';
import { ProgressDialog } from './progress-dialog';
import { AccountDelete } from './account-delete';

type Tab='overview'|'habits'|'stats'|'reports'|'achievements';
const navigation=[{id:'overview' as Tab,label:'Visão geral',icon:LayoutDashboard},{id:'habits' as Tab,label:'Meus hábitos',icon:FolderHeart},{id:'stats' as Tab,label:'Estatísticas',icon:BarChart3},{id:'reports' as Tab,label:'Relatórios',icon:FileText},{id:'achievements' as Tab,label:'Conquistas',icon:Trophy}];
export default function HabitsApp() {
  const [today,setToday]=useState(()=>todayKey(new Date(),'UTC')),[tab,setTab]=useState<Tab>('overview');
  const [toast,setToast]=useState<{message:string;error?:boolean;id:number}|null>(null);
  const notify=useCallback((message:string,error=false)=>setToast({message,error,id:Date.now()}),[]);
  const pwa = usePwa();
  const store=useHabits(today,notify);
  const [security, setSecurity] = useState(false);
  const [deleteAccount, setDeleteAccount] = useState(false);
  const [quantityDialog, setQuantityDialog] = useState<{ habit: Habit; day: string } | null>(null);
  const {user,data,loading,busy,loadError}=store;
  const [auth,setAuth]=useState<AuthMode|null>(null),[editing,setEditing]=useState<Habit|null|undefined>(undefined),[settings,setSettings]=useState(false),[help,setHelp]=useState(false),[menu,setMenu]=useState(false);
  const [dark,setDark]=useState(false),[weekOffset,setWeekOffset]=useState(0),[filter,setFilter]=useState('Todos'),[search,setSearch]=useState(''),[archived,setArchived]=useState(false);
  const [selectedDay,setSelectedDay]=useState<string|null>(null),[confirmDelete,setConfirmDelete]=useState<Habit|null>(null),[detail,setDetail]=useState<Habit|null>(null);
  useEffect(()=>{setToday(todayKey());try {setDark(localStorage.getItem('ritmo.theme')==='dark');}catch{}const timer=setInterval(()=>setToday(todayKey()),30000);return()=>clearInterval(timer);},[]);
  useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';try{localStorage.setItem('ritmo.theme',dark?'dark':'light');}catch{}},[dark]);
  useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(null),4200);return()=>clearTimeout(t);},[toast]);
  useEffect(()=>{if(store.recovery)setAuth('reset');},[store.recovery]);
  useEffect(() => {
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.slice(1));
    if (!url.searchParams.has('error') && !hash.has('error')) return;
    for (const key of ['error', 'error_code', 'error_description']) url.searchParams.delete(key);
    if (hash.has('error')) url.hash = '';
    history.replaceState(history.state, '', url);
    notify('O link de autenticação expirou ou foi cancelado. Tente entrar novamente.', true);
  }, [notify]);
  const [profileName,setProfileName]=useState('');
  useEffect(()=>setProfileName(user?.user_metadata?.display_name??''),[user]);
  const stats=overview(data,today),active=data.habits.filter(h=>!h.archived_at);
  const days=weekDays(addDays(today,weekOffset*7));
  const firstName=user?.user_metadata?.display_name?.split(' ')[0]||'Seu espaço';
  const initials=user?(user.user_metadata?.display_name||user.email||'U').slice(0,2).toUpperCase():'V';
  const visibleHabits=data.habits.filter(h=>(archived?!!h.archived_at:!h.archived_at)&&(filter==='Todos'||h.category===filter)&&h.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const doneToday=stats.due?Math.round(stats.done/stats.due*100):0;
  const completionCount = data.checkins.filter(isComplete).length;
  const achievements=[
    {icon:Sprout,title:'Primeiro passo',description:'Conclua seu primeiro hábito.',unlocked:completionCount>=1,progress:Math.min(completionCount,1),total:1,color:'green'},
    {icon:Flame,title:'Pegando o ritmo',description:'Registre hábitos por 7 dias seguidos.',unlocked:longestActivityStreak(data.checkins,today)>=7,progress:Math.min(longestActivityStreak(data.checkins,today),7),total:7,color:'orange'},
    {icon:Heart,title:'Cuidando de você',description:'Acumule 30 hábitos concluídos.',unlocked:completionCount>=30,progress:Math.min(completionCount,30),total:30,color:'pink'},
    {icon:Award,title:'Constância de ouro',description:'Chegue a 100 hábitos concluídos.',unlocked:completionCount>=100,progress:Math.min(completionCount,100),total:100,color:'purple'},
    {icon:Trophy,title:'Um mês em movimento',description:'Mantenha uma sequência de 30 dias.',unlocked:longestActivityStreak(data.checkins,today)>=30,progress:Math.min(longestActivityStreak(data.checkins,today),30),total:30,color:'teal'},
    {icon:Sparkles,title:'Mil pequenos passos',description:'Complete 1.000 marcações de hábitos.',unlocked:completionCount>=1000,progress:Math.min(completionCount,1000),total:1000,color:'blue'},
  ];
  function openHabitDay(habit: Habit, day: string) {
    const entry = checkinFor(data.checkins, habit.id, day);
    if (dailyGoal(habit, entry).unit) setQuantityDialog({ habit, day });
    else void store.toggle(habit, day);
  }
  function navigate(next:Tab){setTab(next);setMenu(false);setArchived(false);setFilter('Todos');setSearch('');}
  function exportData(){const blob=new Blob([JSON.stringify({app:'Ritmo',version:1,exported_at:new Date().toISOString(),...data},null,2)],{type:'application/json'});const href=URL.createObjectURL(blob);const a=document.createElement('a');a.href=href;a.download=`ritmo-habitos-${today}.json`;a.click();URL.revokeObjectURL(href);notify('Seu histórico foi exportado.');}
  async function saveProfile(e:FormEvent){e.preventDefault();if(!user)return;const {error}=await supabase.auth.updateUser({data:{display_name:profileName.trim()}});notify(error?'Não foi possível atualizar seu nome.':'Nome atualizado!',!!error);}
  const weekLabel=`${formatDay(days[0],{day:'2-digit',month:'short'}).replace('.','')} — ${formatDay(days[6],{day:'2-digit',month:'short'}).replace('.','')}`;
  return <div className="app-shell">
    {menu&&<button className="mobile-backdrop" aria-label="Fechar menu" onClick={()=>setMenu(false)}/>}
    <aside id="main-sidebar" className={`sidebar ${menu?'is-open':''}`}>
      <div className="sidebar-brand"><Brand/><button className="icon-button mobile-only" aria-label="Fechar menu" onClick={()=>setMenu(false)}><X size={20}/></button></div>
      <div className="workspace-label"><span className="workspace-icon"><Sprout size={16}/></span><span>Meu espaço pessoal</span><span className="workspace-dot"/></div>
      <p className="nav-label">SEU DIA A DIA</p>
      <nav aria-label="Navegação principal">{navigation.map(n=><button key={n.id} className={`nav-item ${tab===n.id?'active':''}`} onClick={()=>navigate(n.id)}><n.icon size={19} strokeWidth={1.8}/><span>{n.label}</span>{n.id==='habits'&&<span className="nav-count">{stats.active}</span>}{n.id==='achievements'&&<span className="new-dot"/>}</button>)}</nav>
      <div className="sidebar-tip"><span className="tip-icon"><Leaf size={23} strokeWidth={1.6}/></span><p>O segredo é<br/><strong>continuar.</strong></p><span>Pequenos passos também<br/>levam a grandes lugares.</span><div className="tip-decoration"><span/><span/><span/></div></div>
      <div className="sidebar-bottom"><button className="nav-item" onClick={()=>{setSettings(true);setMenu(false);}}><Settings2 size={19}/><span>Configurações</span></button><button className="nav-item" onClick={()=>{setHelp(true);setMenu(false);}}><CircleHelp size={19}/><span>Ajuda e dicas</span></button><div className="sidebar-user"><span className="avatar">{initials}</span><div><strong>{user?firstName:'Visitante'}</strong><span>{user?'Seu espaço, seu ritmo':'Explorando o Ritmo'}</span></div><button className="icon-button" aria-label={user?'Sair da conta':'Entrar na conta'} onClick={()=>user?void store.logout():setAuth('login')}>{user?<LogOut size={17}/>:<LogIn size={17}/>}</button></div></div>
    </aside>
    <div className="app-main">
      <header className="topbar"><div className="breadcrumb"><button className="icon-button mobile-only" aria-label="Abrir menu" aria-expanded={menu} aria-controls="main-sidebar" onClick={()=>setMenu(true)}><Menu size={22}/></button><span className="breadcrumb-home">Meu espaço</span><span className="breadcrumb-slash">/</span><strong>{navigation.find(n=>n.id===tab)?.label}</strong></div><div className="topbar-right"><span className="topbar-date"><CalendarDays size={16}/>{formatDay(today,{day:'numeric',month:'long'})}</span><span className="topbar-divider"/><button className="icon-button" aria-label={dark?'Ativar tema claro':'Ativar tema escuro'} onClick={()=>setDark(!dark)}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button>{user?<span className="avatar small">{initials}</span>:<button className="topbar-login" onClick={()=>setAuth('login')}>Entrar <ArrowRight size={15}/></button>}</div></header>
      <main className="main-content">
        <section className="page-heading"><div><div className="eyebrow"><span/> UM DIA DE CADA VEZ</div><h1>{tab==='overview'?<>Pequenos hábitos. <span>Grandes mudanças.</span></>:tab==='habits'?'Construa a sua melhor rotina.':tab==='stats'?'Veja o quanto você já evoluiu.':tab==='reports'?'Acompanhe sua evolução mensal.':'Cada passo merece ser celebrado.'}</h1><p>{tab==='overview'?'Seu progresso é a soma dos pequenos passos que você dá todos os dias.':tab==='habits'?'Hábitos que fazem sentido para você, no seu ritmo.':tab==='stats'?'Transforme seus registros em motivação para continuar.':tab==='reports'?'Escolha um mês para consultar e exportar suas metas.':'Conquistas que contam a história da sua constância.'}</p></div><button className="button primary new-habit" onClick={()=>setEditing(null)} disabled={loading||loadError||store.mfaRequired}><Plus size={18}/> Novo hábito</button></section>
        {!user&&!loading&&<div className="demo-banner"><div><span className="demo-pill">DEMONSTRAÇÃO</span><p>Um gostinho do seu novo ritmo. <span>Crie uma conta para ter seu espaço na nuvem.</span></p></div><button onClick={()=>setAuth('signup')}>Criar minha conta <ArrowRight size={15}/></button></div>}
        {(store.offline || store.pending > 0 || store.syncError) && !store.mfaRequired && <div className="network-banner" role="status">
          {store.offline ? <WifiOff size={17}/> : <CloudCheck size={17}/>}
          <span>{store.offline
            ? user ? 'Sem conexão. As alterações ficam guardadas neste dispositivo.' : 'Você está offline. A demonstração fica neste navegador.'
            : store.syncError ? 'A sincronização encontrou um problema.' : 'Sincronizando suas alterações.'}
            {store.pending > 0 && ` ${store.pending} ${store.pending === 1 ? 'alteração pendente' : 'alterações pendentes'}.`}</span>
          {user && (store.syncError || store.offline) && <button className="button secondary sync-retry" disabled={store.syncing} onClick={() => void store.reload()}>Tentar sincronizar</button>}
        </div>}
        {store.mfaRequired ? <section className="panel empty-state"><ShieldCheck size={32}/><h2>Confirme o segundo fator</h2><p>Seus hábitos aparecem após validar o código.</p></section> : loadError?<section className="empty-state panel"><CloudCheck size={35}/><h2>Vamos tentar de novo?</h2><p>Não conseguimos carregar seus hábitos. Confira a conexão para acessar seus dados.</p><button className="button primary" onClick={()=>void store.reload()}><RotateCcw size={17}/>Tentar novamente</button></section>:loading?<div className="loading-state"><LoaderCircle className="spin" size={28}/><p>Preparando seu espaço…</p></div>:<>
        {(tab==='overview'||tab==='stats')&&<>
          <section className="stats-grid" aria-label="Resumo dos hábitos"><div className="stat-card"><div className="stat-label"><span>Hábitos de hoje</span><span className="stat-icon tone-green"><CheckCheck size={19}/></span></div><div className="stat-value">{stats.done}<span className="stat-denominator">/ {stats.due}</span><span className="stat-status">{stats.done===stats.due&&stats.due?'Tudo feito!':'concluídos'}</span></div><div className="stat-bottom"><span className="tiny-progress"><i style={{width:`${doneToday}%`}}/></span><span>{doneToday}% do dia</span></div></div>
          <div className="stat-card"><div className="stat-label"><span>Sequência atual</span><span className="stat-icon tone-orange"><Flame size={19}/></span></div><div className="stat-value">{stats.streak}<span className="stat-unit">{stats.streak===1?'dia':'dias'}</span></div><div className="stat-bottom"><span className="orange-dot"/><span>{stats.streak?'Um compromisso com você':'O primeiro passo pode ser hoje'}</span></div></div>
          <div className="stat-card"><div className="stat-label"><span>Progresso da semana</span><span className="stat-icon tone-purple"><TrendingUp size={19}/></span></div><div className="stat-value">{stats.percent}<span className="stat-unit">%</span><span className="stat-status purple">da meta semanal</span></div><div className="stat-bottom"><CalendarDays size={13}/><span>{stats.weeklyDone} de {stats.weeklyTotal} marcações previstas</span></div></div>
          <div className="stat-card"><div className="stat-label"><span>Hábitos ativos</span><span className="stat-icon tone-blue"><Target size={19}/></span></div><div className="stat-value">{stats.active}<span className="stat-unit">{stats.active===1?'hábito':'hábitos'}</span></div><div className="stat-bottom"><Sprout size={14}/><span>Cultivando sua melhor versão</span></div></div></section>
          <ActivityMap data={data} today={today} onSelect={setSelectedDay}/>
        </>}
        {(tab==='overview'||tab==='habits')&&<section className="habits-section"><div className="habits-section-heading"><div><h2>{archived?'Seu histórico continua aqui.':'Meus hábitos'}<span className="heading-count">{visibleHabits.length}</span></h2><p>{archived?'Reative um hábito quando fizer sentido para você.':'Consistência é fazer um pouquinho, sempre.'}</p></div><div className="week-navigation"><button className="icon-button" aria-label="Semana anterior" onClick={()=>setWeekOffset(weekOffset-1)}><ChevronLeft size={17}/></button><span><CalendarDays size={15}/>{weekLabel}</span><button className="icon-button" aria-label="Próxima semana" disabled={weekOffset>=0} onClick={()=>setWeekOffset(weekOffset+1)}><ChevronRight size={17}/></button><button className="today-button" onClick={()=>setWeekOffset(0)}>Hoje</button></div></div>
        <div className="habits-toolbar"><div className="filter-tabs" aria-label="Filtrar hábitos por categoria">{['Todos','Saúde','Aprendizado','Bem-estar'].map(category=><button key={category} className={filter===category?'active':''} aria-pressed={filter===category} onClick={()=>setFilter(category)}>{category}</button>)}</div><div className="habits-tools"><label className="habit-search"><Search size={15}/><input aria-label="Buscar hábitos" placeholder="Buscar hábito…" value={search} onChange={e=>setSearch(e.target.value)}/></label><button className={`icon-button ${archived?'active-filter':''}`} title={archived?'Ver hábitos ativos':'Ver hábitos arquivados'} aria-label={archived?'Ver hábitos ativos':'Ver hábitos arquivados'} aria-pressed={archived} onClick={()=>setArchived(!archived)}><Archive size={17}/></button></div></div>
        {visibleHabits.length?<div className="habit-grid">{visibleHabits.map(habit => <HabitCard key={habit.id} habit={habit} checkins={data.checkins} days={days}
          today={today} busy={busy} onDay={day => openHabitDay(habit, day)} onEdit={() => setEditing(habit)}
          onArchive={() => void store.archive(habit)} onDetails={() => setDetail(habit)} onDelete={() => setConfirmDelete(habit)}/>)}
        <button className="add-habit-card" onClick={()=>setEditing(null)}><span><Plus size={24}/></span><strong>Espaço para um novo hábito</strong><p>O próximo passo começa com você.</p></button></div>:<div className="empty-state panel"><Sprout size={37}/><h3>{search||filter!=='Todos'?'Nenhum hábito encontrado':archived?'Nenhum hábito arquivado':'Seu primeiro passo começa aqui'}</h3><p>{search||filter!=='Todos'?'Experimente outra busca ou categoria.':archived?'Seus hábitos arquivados aparecerão aqui.':'Escolha algo pequeno que você quer fazer por você.'}</p><button className="button primary" onClick={()=>{if(search||filter!=='Todos'){setSearch('');setFilter('Todos');}else setEditing(null);}}>{search||filter!=='Todos'?'Limpar filtros':'Criar meu primeiro hábito'}</button></div>}</section>}
        {(tab==='overview'||tab==='stats')&&<section className="insights-grid"><div className="panel weekly-panel"><div className="section-heading"><div><h2>Um olhar para sua semana</h2><p>Todo pequeno esforço merece ser visto.</p></div><span className="subtle-badge">Esta semana</span></div><div className="week-chart">{weekDays(today).map((day,i)=>{const due=active.filter(h=>isScheduled(h,day)).length,complete=active.filter(h=>isScheduled(h,day)&&isDone(data.checkins,h.id,day)).length;const value=due?Math.round(complete/due*100):0;return <button key={day} disabled={day>today} onClick={()=>setSelectedDay(day)} className={`chart-column ${day===today?'current':''}`} aria-label={`${WEEKDAYS[i]}: ${complete} de ${due} hábitos concluídos`}><span className="chart-value">{day>today?'—':`${value}%`}</span><span className="chart-track"><i style={{height:`${value}%`}}/>{day>today&&<span/>}</span><span className="chart-day">{WEEKDAYS[i]}</span></button>;})}</div><div className="chart-note"><span className="green-dot"/> Hábitos concluídos <span className="chart-note-right">Um dia de cada vez.</span></div></div><div className="growth-card"><div className="growth-copy"><span className="growth-eyebrow"><Sparkles size={14}/> LEMBRETE GENTIL</span><h2>Você não precisa<br/>ser perfeito.<br/><em>Só precisa continuar.</em></h2><p>O que você faz um pouco a cada dia<br/>muda muito ao longo do tempo.</p><button onClick={()=>setHelp(true)}>Encontre o seu ritmo <ArrowRight size={16}/></button></div><svg className="plant-art" viewBox="0 0 180 230" fill="none" aria-hidden="true"><ellipse cx="100" cy="219" rx="57" ry="8" fill="#b8cdb8" opacity=".35"/><path d="M96 189C88 137 104 102 102 64" stroke="#588760" strokeWidth="3" strokeLinecap="round"/><path d="M101 139C139 141 156 116 151 94C119 90 101 110 101 139Z" fill="#8eb991"/><path d="M97 165C57 159 39 133 46 110C78 111 100 132 97 165Z" fill="#b0ccb0"/><path d="M101 103C75 96 65 75 72 56C98 63 107 82 101 103Z" fill="#709f76"/><path d="M103 79C128 63 135 43 128 27C104 36 96 57 103 79Z" fill="#a1c2a0"/><path d="M102 138L139 108M95 162L59 124M101 98L79 69M103 76L122 42" stroke="#588760" strokeWidth="1.3" strokeLinecap="round"/><path d="M65 178H130L120 213H76L65 178Z" fill="#d1bca1"/><path d="M66 179H131" stroke="#b5a085" strokeWidth="4" strokeLinecap="round"/><path d="M84 184L88 207M110 184L106 207" stroke="#c2ac90" strokeWidth="2"/><circle cx="48" cy="63" r="3" fill="#bdd1b6"/><path d="M153 69V79M148 74H158" stroke="#a0bd94" strokeWidth="2" strokeLinecap="round"/></svg></div></section>}
        {tab==='stats'&&<section className="panel rankings"><div className="section-heading"><div><h2>Cada hábito tem a sua história</h2><p>Desempenho na semana atual.</p></div><button className="button secondary" onClick={exportData}><ArrowDownToLine size={16}/>Exportar</button></div>{active.length?active.map(h=>{const w=weeklyProgress(h,data.checkins,today);return <button className={`ranking-row tone-${h.color}`} key={h.id} onClick={()=>setDetail(h)}><span className="habit-icon"><HabitIcon name={h.icon}/></span><div><strong>{h.name}</strong><span>{habitStreak(h,data.checkins,today)} práticas em sequência</span></div><div className="ranking-progress"><div className="habit-progress"><i style={{width:`${w.percent}%`}}/></div><span>{w.done}/{w.total}</span></div><strong>{w.percent}%</strong><ChevronRight size={17}/></button>;}):<p className="empty-inline">Crie um hábito para começar a acompanhar sua evolução.</p>}</section>}
        {tab === 'reports' && <MonthlyReportPanel data={data} today={today} notify={notify}/>}
        {tab==='achievements'&&<><div className="achievement-summary panel"><span className="achievement-trophy"><Trophy size={38}/></span><div><h2>{achievements.filter(a=>a.unlocked).length} de {achievements.length} conquistas desbloqueadas</h2><p>A melhor comparação é com quem você era ontem.</p></div><ProgressRing percent={Math.round(achievements.filter(a=>a.unlocked).length/achievements.length*100)} size={65}/></div><section className="achievements-grid">{achievements.map(a=><article key={a.title} className={`achievement-card tone-${a.color} ${a.unlocked?'unlocked':''}`}><div className="achievement-icon"><a.icon size={31} strokeWidth={1.6}/></div><span className="achievement-state">{a.unlocked?<><Check size={13}/>Conquistado</>:'Seu próximo passo'}</span><h2>{a.title}</h2><p>{a.description}</p><div className="habit-progress"><i style={{width:`${a.progress/a.total*100}%`}}/></div><span className="achievement-progress">{a.progress} / {a.total}</span></article>)}</section></>}
        <footer className="app-footer"><div className="footer-brand"><Brand/> <span>Feito para o seu ritmo.</span> <a href="/privacidade">Privacidade</a></div><span>{user?<><CloudCheck size={14}/> {store.pending ? 'Guardado neste dispositivo' : 'Hábitos sincronizados com sua conta'}</>:<><ShieldCheck size={14}/> Demonstração salva neste navegador</>}</span></footer>
        </>}
      </main>
    </div>
    {editing!==undefined&&!store.mfaRequired&&<HabitForm habit={editing??undefined} onClose={()=>setEditing(undefined)} onSave={store.saveHabit} busy={busy}/>}
    {store.mfaRequired && <MfaChallenge onVerified={() => notify('Segundo fator verificado.')} onExit={() => void store.logout()}/>}
    {security && user && !store.mfaRequired && <MfaSettings onClose={() => setSecurity(false)}/>}
    {auth&&!store.mfaRequired&&!(auth==='reset'&&loading)&&<AuthForm key={auth} initialMode={auth} onClose={()=>{setAuth(null);store.setRecovery(false);}} onResetDone={()=>{store.setRecovery(false);notify('Senha atualizada com sucesso.');}}/>}
    {selectedDay && !quantityDialog && !store.mfaRequired && <Modal
      title={formatDay(selectedDay, { weekday: 'long', day: 'numeric', month: 'long' })}
      description={selectedDay === today ? 'O que você já fez por você hoje?' : 'Consulte ou ajuste suas marcações anteriores.'}
      onClose={() => setSelectedDay(null)}>
      <div className="day-detail-list">
        {data.habits.filter(habit => isScheduled(habit, selectedDay) || checkinFor(data.checkins, habit.id, selectedDay)).map(habit => {
          const entry = checkinFor(data.checkins, habit.id, selectedDay);
          const goal = dailyGoal(habit, entry);
          const done = !!entry && isComplete(entry);
          return <button key={habit.id} className={`day-detail-row tone-${habit.color}`} disabled={busy || selectedDay > today}
            onClick={() => openHabitDay(habit, selectedDay)}>
            <span className="habit-icon"><HabitIcon name={habit.icon}/></span>
            <span><strong>{habit.name}</strong><small>{goal.unit
              ? `${formatQuantity(goal.amount)} / ${formatQuantity(goal.target)} ${goal.unit}` : habit.description || habit.category}</small></span>
            <span className={`day-detail-check ${done ? 'done' : ''}`}>{done ? <Check size={18}/> : goal.unit ? <Plus size={15}/> : null}</span>
          </button>;
        })}
        {!data.habits.some(habit => isScheduled(habit, selectedDay) || checkinFor(data.checkins, habit.id, selectedDay))
          && <p className="empty-inline">Nenhum hábito previsto para este dia.</p>}
      </div>
    </Modal>}
    {quantityDialog && !store.mfaRequired && <ProgressDialog habit={quantityDialog.habit} day={quantityDialog.day}
      entry={checkinFor(data.checkins, quantityDialog.habit.id, quantityDialog.day)} busy={busy}
      onClose={() => setQuantityDialog(null)}
      onSave={amount => store.recordProgress(quantityDialog.habit, quantityDialog.day, amount)}/>}
    {confirmDelete&&<Modal title="Excluir este hábito?" description={`“${confirmDelete.name}” e todas as suas marcações serão excluídos permanentemente. Para guardar seu histórico, prefira arquivar.`} onClose={()=>setConfirmDelete(null)}><div className="modal-actions"><button className="button secondary" onClick={()=>setConfirmDelete(null)}>Manter hábito</button><button className="button danger-button" disabled={busy} onClick={async()=>{const ok=await store.remove(confirmDelete);if(ok)setConfirmDelete(null);}}><Trash2 size={16}/>Excluir hábito</button></div></Modal>}
    {detail&&<Modal title={detail.name} description={detail.description||'Cada prática conta para a sua evolução.'} onClose={()=>setDetail(null)}><div className={`detail-hero tone-${detail.color}`}><span className="habit-icon"><HabitIcon name={detail.icon} size={33}/></span><span>{detail.category}</span></div><div className="detail-stats"><div><strong>{data.checkins.filter(c=>c.habit_id===detail.id&&isComplete(c)).length}</strong><span>conclusões</span></div><div><strong>{habitStreak(detail,data.checkins,today)}</strong><span>em sequência</span></div><div><strong>{weeklyProgress(detail,data.checkins,today).percent}%</strong><span>nesta semana</span></div></div><p className="detail-schedule"><CalendarDays size={17}/>{detail.weekdays.map(d=>WEEKDAYS[d]).join(' · ')}</p><p className="privacy-note">Seu hábito começou em {formatDay(detail.start_date,{day:'numeric',month:'long',year:'numeric'})}.</p><div className="modal-actions"><button className="button secondary" onClick={()=>setDetail(null)}>Fechar</button><button className="button primary" onClick={()=>{setEditing(detail);setDetail(null);}}><Pencil size={16}/>Editar hábito</button></div></Modal>}
    {settings&&!store.mfaRequired&&<Modal title="Do seu jeito." description="Um espaço que acompanha o seu ritmo." onClose={()=>setSettings(false)}><div className="settings-stack"><DeviceSettings pwa={pwa} owner={user?.id} onSecurity={() => { setSettings(false); setSecurity(true); }}/>{user?<form className="form-stack" onSubmit={saveProfile}><label>Como podemos chamar você?<input value={profileName} required minLength={2} maxLength={60} onChange={e=>setProfileName(e.target.value)}/></label><button className="button secondary" type="submit">Salvar nome</button><p className="settings-email"><ShieldCheck size={15}/>{user.email}</p></form>:<div className="settings-signup"><p>Crie uma conta para sincronizar seus hábitos entre dispositivos.</p><button className="button primary" onClick={()=>{setSettings(false);setAuth('signup');}}>Criar minha conta <ArrowRight size={15}/></button></div>}<div className="setting-row"><div><strong>Tema escuro</strong><p>Um pouco mais de conforto para os olhos.</p></div><button className={`switch ${dark?'checked':''}`} role="switch" aria-checked={dark} aria-label="Tema escuro" onClick={()=>setDark(!dark)}><span/></button></div><div className="setting-row"><div><strong>Seu histórico, com você</strong><p>Baixe hábitos e marcações em JSON.</p></div><button className="icon-button" aria-label="Exportar histórico em JSON" onClick={exportData}><ArrowDownToLine size={20}/></button></div><p className="timezone-note"><CalendarDays size={15}/> Datas no fuso do seu dispositivo: {Intl.DateTimeFormat().resolvedOptions().timeZone}.</p>{user&&<button className="button secondary" onClick={()=>{setSettings(false);void store.logout();}}><LogOut size={17}/>Sair da conta</button>}
      <a className="privacy-link" href="/privacidade">Aviso de privacidade</a>
      {user && <button className="account-delete-link" onClick={() => {
        setSettings(false);
        setDeleteAccount(true);
      }}>Excluir minha conta</button>}
    </div></Modal>}
    {deleteAccount && user && !store.mfaRequired && <AccountDelete
      onClose={() => setDeleteAccount(false)} onDelete={store.deleteAccount}/>}
    {help&&<Modal title="Encontre o seu ritmo." description="Você não precisa mudar tudo de uma vez. Comece pequeno." onClose={()=>setHelp(false)}><div className="help-steps"><div><span>01</span><section><h3>Escolha algo que importa</h3><p>Crie um hábito com uma meta simples e escolha em quais dias quer praticar. Nome, ícone e cor ficam do seu jeito.</p></section></div><div><span>02</span><section><h3>Marque cada pequeno passo</h3><p>Toque no dia da semana para concluir um hábito ou registrar uma quantidade. Nas metas quantitativas, a conclusão conta quando o total atinge a meta do dia.</p></section></div><div><span>03</span><section><h3>Olhe para a sua evolução</h3><p>O mapa mostra a proporção de hábitos concluídos em cada dia. Clique em um quadrado para consultar ou ajustar esse dia.</p></section></div></div><div className="help-note"><Flame size={21}/><p>A sequência de um hábito conta as práticas nos dias escolhidos. Dias de descanso são ignorados. A sequência geral conta dias consecutivos com pelo menos uma conclusão.</p></div><p className="privacy-note">A porcentagem semanal considera os hábitos previstos de segunda a domingo, incluindo os dias que ainda vão chegar. Mudar a frequência recalcula essa porcentagem.</p><button className="button primary full-width" onClick={()=>setHelp(false)}>Vou no meu ritmo <ArrowRight size={16}/></button></Modal>}
    {toast&&<div className={`toast ${toast.error?'error':''}`} role={toast.error?'alert':'status'}>{toast.error?<WifiOff size={18}/>:<Check size={18}/>}<span>{toast.message}</span><button aria-label="Fechar aviso" onClick={()=>setToast(null)}><X size={15}/></button></div>}
  </div>;
}
