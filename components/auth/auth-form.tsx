'use client';

import { getSupabase, supabaseClient } from '@/lib/supabase';
import {
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { Modal } from '@/components/shared/modal';
export type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';
function authError(message: string) {
  if (/invalid login|invalid credentials/i.test(message))
    return 'E-mail ou senha incorretos. Confira seus dados.';
  if (/email not confirmed/i.test(message))
    return 'Confirme seu e-mail antes de entrar. Verifique também a pasta de spam.';
  if (/already registered|already been registered/i.test(message))
    return 'Este e-mail já está cadastrado. Entre na sua conta.';
  if (/rate limit|too many|after \d+ seconds/i.test(message))
    return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
  if (/email.*not.*authorized/i.test(message))
    return 'Este endereço não pode receber mensagens pela configuração atual do Ritmo.';
  if (/email.*not.*allowed|email.*invalid|validation_failed/i.test(message))
    return 'Não foi possível usar este e-mail. Confira o endereço ou tente outro.';
  if (/sending.*email|email.*send/i.test(message))
    return 'O serviço de e-mail não conseguiu enviar a mensagem. Tente mais tarde ou fale com o responsável pelo app.';
  if (/password/i.test(message))
    return 'A senha precisa ter ao menos 10 caracteres e não pode ser uma senha comum.';
  return 'Não foi possível concluir. Verifique sua conexão e tente novamente.';
}
export function AuthForm({
  initialMode,
  onClose,
  onResetDone,
}: {
  initialMode: AuthMode;
  onClose: () => void;
  onResetDone: () => void;
}) {
  const [mode, setMode] = useState(initialMode),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState(''),
    [name, setName] = useState(''),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [success, setSuccess] = useState('');
  function switchMode(m: AuthMode) {
    setMode(m);
    setError('');
    setSuccess('');
    setPassword('');
    setConfirm('');
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if ((mode === 'signup' || mode === 'reset') && password !== confirm) {
      setError('As senhas precisam ser iguais.');
      return;
    }
    setBusy(true);
    try {
      const redirectTo = new URL('/', window.location.origin).href;
      if (mode === 'signup') {
        const { data, error } = await getSupabase().auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: redirectTo },
        });
        if (error) throw error;
        if (data.session) onClose();
        else
          setSuccess(
            'Cadastro enviado! Confira seu e-mail para confirmar a conta. Depois, volte aqui e entre com sua senha.',
          );
      } else if (mode === 'login') {
        const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        onClose();
      } else if (mode === 'forgot') {
        const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), { redirectTo });
        if (error) throw error;
        setSuccess(
          'Se houver uma conta para este e-mail, abra o link de recuperação neste mesmo navegador.',
        );
      } else {
        const { error } = await getSupabase().auth.updateUser({ password });
        if (error) throw error;
        onResetDone();
        onClose();
      }
    } catch (e) {
      setError(authError(e instanceof Error ? e.message : ''));
    } finally {
      setBusy(false);
    }
  }
  if (!supabaseClient) {
    return (
      <Modal title="Conta do Ritmo" description="Esta prévia salva hábitos apenas neste navegador." onClose={onClose}>
        <a className="button primary" href="https://ritmo-seven-sage.vercel.app/">Acessar o Ritmo publicado</a>
      </Modal>
    );
  }
  const titles = {
    login: 'Bom ter você de volta.',
    signup: 'Seu novo ritmo começa aqui.',
    forgot: 'Vamos recuperar seu acesso.',
    reset: 'Escolha uma nova senha.',
  };
  return (
    <Modal
      title={titles[mode]}
      description={
        mode === 'signup'
          ? 'Crie sua conta com o e-mail que você quer usar no Ritmo.'
          : mode === 'login'
            ? 'Entre com o e-mail e a senha que você cadastrou.'
            : 'Cuide da sua conta para seguir em frente.'
      }
      onClose={onClose}
      initialFocus="input"
    >
      {(mode === 'login' || mode === 'signup') && (
        <div className="auth-tabs">
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            aria-pressed={mode === 'login'}
            onClick={() => switchMode('login')}
          >
            Entrar
          </button>
          <button
            type="button"
            className={mode === 'signup' ? 'active' : ''}
            aria-pressed={mode === 'signup'}
            onClick={() => switchMode('signup')}
          >
            Criar conta
          </button>
        </div>
      )}
      <form onSubmit={submit} className="form-stack">
        {mode === 'signup' && (
          <label>
            Seu nome
            <input
              required
              autoComplete="name"
              value={name}
              minLength={2}
              maxLength={60}
              placeholder="Como você gosta de ser chamado?"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        {mode !== 'reset' && (
          <label>
            E-mail
            <div className="input-icon">
              <Mail size={17} />
              <input
                required
                autoFocus={mode !== 'signup'}
                type="email"
                autoComplete="email"
                value={email}
                placeholder="voce@exemplo.com"
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </label>
        )}
        {mode !== 'forgot' && (
          <label>
            Senha
            <div className="input-icon">
              <LockKeyhole size={17} />
              <input
                required
                minLength={mode === 'login' ? 1 : 10}
                maxLength={128}
                type={visible ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                placeholder={mode === 'login' ? 'Sua senha' : 'Pelo menos 10 caracteres'}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
        )}
        {(mode === 'signup' || mode === 'reset') && (
          <label>
            Confirme a senha
            <input
              required
              minLength={10}
              maxLength={128}
              type={visible ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirm}
              placeholder="Repita a senha"
              onChange={(e) => setConfirm(e.target.value)}
            />
          </label>
        )}
        {mode === 'login' && (
          <button type="button" className="text-link forgot" onClick={() => switchMode('forgot')}>
            Esqueci minha senha
          </button>
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        {success && (
          <div role="status" className="form-success">
            <ShieldCheck size={20} />
            <p>{success}</p>
          </div>
        )}
        <button className="button primary auth-submit" disabled={busy}>
          {busy ? <LoaderCircle size={18} className="spin" /> : null}
          {mode === 'login'
            ? 'Entrar na minha conta'
            : mode === 'signup'
              ? 'Criar minha conta'
              : mode === 'forgot'
                ? 'Enviar link de recuperação'
                : 'Salvar nova senha'}
          {!busy && <ArrowRight size={17} />}
        </button>
        {mode === 'forgot' && (
          <button type="button" className="text-link" onClick={() => switchMode('login')}>
            Voltar para o login
          </button>
        )}
        <p className="privacy-note">
          <ShieldCheck size={15} />{' '}
          <span>
            Seus hábitos ficam vinculados à sua conta.{' '}
            <Link href="/privacidade">Aviso de privacidade</Link>
          </span>
        </p>
      </form>
    </Modal>
  );
}
