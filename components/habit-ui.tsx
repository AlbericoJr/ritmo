'use client';
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { Activity, Apple, ArrowRight, Bell, Bike, BookOpen, Brain, Check, Code2, Coffee, Dumbbell, Eye, EyeOff, Footprints, Heart, Leaf, LockKeyhole, Mail, Moon, Music2, Pencil, ShieldCheck, Sparkles, Sun, X, Droplets, LoaderCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { CATEGORIES, COLORS, ICON_NAMES, QUANTITY_UNITS, WEEKDAYS, suggestedStyle, parseQuantity, type Habit, type HabitInput } from '@/lib/habits';
const icons = { droplet: Droplets, book: BookOpen, dumbbell: Dumbbell, code: Code2, moon: Moon, brain: Brain, footprints: Footprints, heart: Heart, leaf: Leaf, coffee: Coffee, sun: Sun, sparkles: Sparkles, pencil: Pencil, music: Music2, bike: Bike, apple: Apple };
const iconLabels = ['Água','Livro','Exercício','Código','Sono','Mente','Caminhada','Coração','Natureza','Café','Sol','Pessoal','Escrita','Música','Bicicleta','Alimentação'];
const colorLabels = ['Verde','Azul','Laranja','Roxo','Rosa','Turquesa'];
export function HabitIcon({ name, size = 21 }: { name: string; size?: number }) { const Icon = icons[name as keyof typeof icons] ?? Sparkles; return <Icon size={size} strokeWidth={1.8} />; }
export function Brand({ light = false }: { light?: boolean }) { return <div className={`brand ${light ? 'brand-light' : ''}`}><span className="brand-icon"><Activity size={23} strokeWidth={2.6} /></span><span>ritmo<span className="brand-dot">.</span></span></div>; }
export function Modal({title,description,children,onClose,wide=false,dismissible=true}: {title:string;description?:string;children:ReactNode;onClose:()=>void;wide?:boolean;dismissible?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null), titleId=useId(), descId=useId();
  useEffect(() => { const dialog=ref.current; dialog?.showModal(); dialog?.querySelector<HTMLInputElement>('input')?.focus(); return () => {dialog?.close();}; }, []);
  return <dialog ref={ref} className={`modal ${wide?'modal-wide':''}`} aria-labelledby={titleId} aria-describedby={description?descId:undefined} onCancel={e=>{e.preventDefault();if(dismissible)onClose();}} onClick={e=>{if(dismissible&&e.target===e.currentTarget)onClose();}}><div className="modal-inner">{dismissible&&<button className="icon-button modal-close" aria-label="Fechar" onClick={onClose}><X size={20}/></button>}<div className="modal-heading"><h2 id={titleId}>{title}</h2>{description&&<p id={descId}>{description}</p>}</div>{children}</div></dialog>;
}
export function HabitForm({habit,onClose,onSave,busy}: {habit?:Habit;onClose:()=>void;onSave:(input:HabitInput,existing?:Habit)=>Promise<boolean>;busy:boolean}) {
  const [name,setName]=useState(habit?.name??''), [description,setDescription]=useState(habit?.description??'');
  const [category,setCategory]=useState(habit?.category??'Pessoal'),[color,setColor]=useState(habit?.color??'green'),[icon,setIcon]=useState(habit?.icon??'sparkles');
  const [weekdays,setWeekdays]=useState(habit?.weekdays??[0,1,2,3,4,5,6]);
  const [quantitative, setQuantitative] = useState(!!habit?.goal_amount);
  const [quantity, setQuantity] = useState(habit?.goal_amount ? String(habit.goal_amount).replace('.', ',') : '');
  const [unit, setUnit] = useState(habit?.goal_unit ?? 'min');
  const [reminder, setReminder] = useState(habit?.remind_at?.slice(0, 5) ?? '');
  const deviceTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Recife';
  const [timezone, setTimezone] = useState(habit?.remind_timezone ?? deviceTimezone);
  const [manualStyle,setManualStyle]=useState(!!habit), [error,setError]=useState('');
  function changeName(value:string) { setName(value); if(!manualStyle) { const style=suggestedStyle(value);setColor(style.color);setIcon(style.icon);setCategory(style.category); } }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) { setError('Dê um nome ao seu hábito.'); return; }
    if (!weekdays.length) { setError('Escolha pelo menos um dia da semana.'); return; }
    const amount = parseQuantity(quantity);
    const remindAt = String(new FormData(event.currentTarget).get('reminder') ?? '');
    if (quantitative && (!Number.isFinite(amount) || amount === 0 || !unit.trim())) {
      setError('Informe uma meta maior que zero e uma unidade. Use até três casas decimais.');
      return;
    }
    const ok = await onSave({
      name: name.trim(), description: description.trim(), category, color, icon,
      weekdays: [...new Set(weekdays)].sort(),
      goal_amount: quantitative ? amount : null,
      goal_unit: quantitative ? unit.trim() : null,
      remind_at: remindAt || null,
      remind_timezone: timezone,
    }, habit);
    if (ok) onClose();
  }
  return <Modal title={habit?'Editar hábito':'Um pequeno passo, todo dia.'} description={habit?'Ajuste seu hábito para acompanhar sua rotina.':'Escolha o que você quer cultivar. O resto vem com a constância.'} onClose={onClose}><form onSubmit={submit} className="form-stack">
    <div className={`habit-preview tone-${color}`}><span className="habit-icon"><HabitIcon name={icon} size={26}/></span><div><strong>{name.trim()||'Seu próximo hábito'}</strong><span>{description||'Tudo começa com o primeiro passo'}</span></div></div>
    <label>Nome do hábito <input autoFocus required maxLength={80} value={name} onChange={e=>changeName(e.target.value)} placeholder="Ex.: ler 20 minutos" /></label>
    <label>Uma pequena meta <span className="optional">opcional</span><input maxLength={200} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Ex.: 10 páginas antes de dormir"/></label>
    <label>Categoria<select value={category} onChange={e=>{setCategory(e.target.value);setManualStyle(true);}}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label>
    <fieldset className="feature-box">
      <legend>Meta diária</legend>
      <label>Como registrar
        <select value={quantitative ? 'quantity' : 'binary'} onChange={event => setQuantitative(event.target.value === 'quantity')}>
          <option value="binary">Marcar como concluído</option>
          <option value="quantity">Registrar uma quantidade</option>
        </select>
      </label>
      {quantitative && <div className="form-columns">
        <label>Quantidade da meta<input required inputMode="decimal" value={quantity} maxLength={14} placeholder="Ex.: 2,5" onChange={event => setQuantity(event.target.value)}/></label>
        <label>Unidade<input required value={unit} maxLength={24} list="ritmo-quantity-units" onChange={event => setUnit(event.target.value)} placeholder="Ex.: litros"/><datalist id="ritmo-quantity-units">{QUANTITY_UNITS.map(item => <option key={item} value={item}/>)}</datalist></label>
      </div>}
      {habit && <small>Mudanças na meta valem para os próximos registros. O histórico conserva a meta registrada.</small>}
    </fieldset>
    <fieldset className="feature-box">
      <legend><Bell size={14}/> Lembrete</legend>
      <label>Horário do lembrete <span className="optional">opcional</span><input type="time" name="reminder" value={reminder} onInput={event => setReminder(event.currentTarget.value)} onChange={event => setReminder(event.currentTarget.value)}/></label>
      {reminder && <small>Fuso {timezone}. Ative as notificações em Configurações para receber avisos nos dias deste hábito.</small>}
      {reminder && timezone !== deviceTimezone && <button type="button" className="text-link" onClick={() => setTimezone(deviceTimezone)}>Usar o fuso deste dispositivo</button>}
      {reminder && <button type="button" className="text-link" onClick={() => setReminder('')}>Remover horário</button>}
    </fieldset>
    <fieldset><legend>Em quais dias?</legend><div className="day-picker">{WEEKDAYS.map((day,i)=><button type="button" className={weekdays.includes(i)?'selected':''} aria-pressed={weekdays.includes(i)} key={day} onClick={()=>setWeekdays(weekdays.includes(i)?weekdays.filter(d=>d!==i):[...weekdays,i])}>{day}</button>)}</div><small>Os dias de descanso não interrompem a sequência do hábito.</small></fieldset>
    <fieldset><legend>Ícone</legend><div className="icon-picker">{ICON_NAMES.map((name,i)=><button key={name} type="button" aria-label={iconLabels[i]} aria-pressed={icon===name} className={icon===name?'selected':''} onClick={()=>{setIcon(name);setManualStyle(true);}}><HabitIcon name={name}/></button>)}</div></fieldset>
    <fieldset><legend>Cor</legend><div className="color-picker">{COLORS.map((c,i)=><button key={c} type="button" aria-label={colorLabels[i]} aria-pressed={color===c} className={`color-swatch tone-${c} ${color===c?'selected':''}`} onClick={()=>{setColor(c);setManualStyle(true);}}>{color===c&&<Check size={17}/>}</button>)}</div></fieldset>
    {error&&<p role="alert" className="form-error">{error}</p>}
    <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancelar</button><button className="button primary" disabled={busy}>{busy?<LoaderCircle className="spin" size={17}/>:<Check size={17}/>} {habit?'Salvar alterações':'Criar hábito'}</button></div>
  </form></Modal>;
}
export type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';
function authError(message:string) {
  if(/invalid login|invalid credentials/i.test(message))return 'E-mail ou senha incorretos. Confira seus dados.';
  if(/email not confirmed/i.test(message))return 'Confirme seu e-mail antes de entrar. Verifique também a pasta de spam.';
  if(/already registered|already been registered/i.test(message))return 'Este e-mail já está cadastrado. Entre na sua conta.';
  if(/rate limit|too many|after \d+ seconds/i.test(message))return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
  if(/email.*not.*authorized/i.test(message))return 'Este endereço não pode receber mensagens pela configuração atual do Ritmo.';
  if(/email.*not.*allowed|email.*invalid|validation_failed/i.test(message))return 'Não foi possível usar este e-mail. Confira o endereço ou tente outro.';
  if(/sending.*email|email.*send/i.test(message))return 'O serviço de e-mail não conseguiu enviar a mensagem. Tente mais tarde ou fale com o responsável pelo app.';
  if(/password/i.test(message))return 'A senha precisa ter ao menos 10 caracteres e não pode ser uma senha comum.';
  return 'Não foi possível concluir. Verifique sua conexão e tente novamente.';
}
export function AuthForm({initialMode,onClose,onResetDone}: {initialMode:AuthMode;onClose:()=>void;onResetDone:()=>void}) {
  const [mode,setMode]=useState(initialMode),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[name,setName]=useState(''),[visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
  function switchMode(m:AuthMode){setMode(m);setError('');setSuccess('');setPassword('');setConfirm('');}
  async function submit(e:FormEvent) {
    e.preventDefault();setError('');setSuccess('');
    if((mode==='signup'||mode==='reset')&&password!==confirm){setError('As senhas precisam ser iguais.');return;}
    setBusy(true);
    try {
      const redirectTo = new URL('/', window.location.origin).href;
      if(mode==='signup') {
        const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{display_name:name.trim()},emailRedirectTo:redirectTo}});
        if(error) throw error;
        if(data.session)onClose();else setSuccess('Cadastro enviado! Confira seu e-mail para confirmar a conta. Depois, volte aqui e entre com sua senha.');
      } else if(mode==='login') { const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;onClose(); }
      else if(mode==='forgot') { const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo});if(error)throw error;setSuccess('Se houver uma conta para este e-mail, abra o link de recuperação neste mesmo navegador.'); }
      else { const {error}=await supabase.auth.updateUser({password});if(error)throw error;onResetDone();onClose(); }
    } catch(e) {setError(authError(e instanceof Error?e.message:''));} finally {setBusy(false);}
  }
  const titles={login:'Bom ter você de volta.',signup:'Seu novo ritmo começa aqui.',forgot:'Vamos recuperar seu acesso.',reset:'Escolha uma nova senha.'};
  return <Modal title={titles[mode]} description={mode==='signup'?'Crie sua conta com o e-mail que você quer usar no Ritmo.':mode==='login'?'Entre com o e-mail e a senha que você cadastrou.':'Cuide da sua conta para seguir em frente.'} onClose={onClose}>
    {(mode==='login'||mode==='signup')&&<div className="auth-tabs"><button className={mode==='login'?'active':''} onClick={()=>switchMode('login')}>Entrar</button><button className={mode==='signup'?'active':''} onClick={()=>switchMode('signup')}>Criar conta</button></div>}
    <form onSubmit={submit} className="form-stack">
      {mode==='signup'&&<label>Seu nome<input required autoComplete="name" value={name} minLength={2} maxLength={60} placeholder="Como você gosta de ser chamado?" onChange={e=>setName(e.target.value)}/></label>}
      {mode!=='reset'&&<label>E-mail<div className="input-icon"><Mail size={17}/><input required autoFocus={mode!=='signup'} type="email" autoComplete="email" value={email} placeholder="voce@exemplo.com" onChange={e=>setEmail(e.target.value)}/></div></label>}
      {mode!=='forgot'&&<label>Senha<div className="input-icon"><LockKeyhole size={17}/><input required minLength={mode==='login'?1:10} maxLength={128} type={visible?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} value={password} placeholder={mode==='login'?'Sua senha':'Pelo menos 10 caracteres'} onChange={e=>setPassword(e.target.value)}/><button type="button" aria-label={visible?'Ocultar senha':'Mostrar senha'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>}
      {(mode==='signup'||mode==='reset')&&<label>Confirme a senha<input required minLength={10} maxLength={128} type={visible?'text':'password'} autoComplete="new-password" value={confirm} placeholder="Repita a senha" onChange={e=>setConfirm(e.target.value)}/></label>}
      {mode==='login'&&<button type="button" className="text-link forgot" onClick={()=>switchMode('forgot')}>Esqueci minha senha</button>}
      {error&&<p role="alert" className="form-error">{error}</p>}{success&&<div role="status" className="form-success"><ShieldCheck size={20}/><p>{success}</p></div>}
      <button className="button primary auth-submit" disabled={busy}>{busy?<LoaderCircle size={18} className="spin"/>:null}{mode==='login'?'Entrar na minha conta':mode==='signup'?'Criar minha conta':mode==='forgot'?'Enviar link de recuperação':'Salvar nova senha'}{!busy&&<ArrowRight size={17}/>}</button>
      {mode==='forgot'&&<button type="button" className="text-link" onClick={()=>switchMode('login')}>Voltar para o login</button>}
      <p className="privacy-note"><ShieldCheck size={15}/> <span>Seus hábitos ficam vinculados à sua conta. <a href="/privacidade">Aviso de privacidade</a></span></p>
    </form>
  </Modal>;
}
export function ProgressRing({percent,size=56}: {percent:number;size?:number}) {
  return <div className="progress-ring" style={{'--progress':`${Math.max(0,Math.min(100,percent))}%`,width:size,height:size} as CSSProperties}><span>{percent}<small>%</small></span></div>;
}
