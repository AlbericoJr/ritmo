'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Modal } from './habit-ui';

type Factor = { id: string; friendly_name?: string };
type Enrollment = { id: string; qr: string; secret: string };

function CodeField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <label>Código de seis dígitos
    <input inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}"
      value={value} onChange={event => onChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
      placeholder="000000" />
  </label>;
}

export function MfaChallenge({ onVerified, onExit }: { onVerified: () => void; onExit: () => void }) {
  const [factors, setFactors] = useState<Factor[]>([]);
  const [factorId, setFactorId] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void supabase.auth.mfa.listFactors().then(({ data, error }) => {
      if (!active) return;
      if (error || !data?.totp.length) {
        setError('Não foi possível carregar seus autenticadores. Confira sua conexão ou entre novamente.');
        return;
      }
      setFactors(data.totp);
      setFactorId(data.totp[0].id);
    });
    return () => { active = false; };
  }, []);

  async function verify(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
      if (error) throw error;
      onVerified();
    } catch {
      setError('Não foi possível validar o código. Use o código atual do autenticador e tente novamente.');
    } finally {
      setBusy(false);
    }
  }
  return <Modal title="Confirme que é você" description="Use o código do seu app autenticador para acessar seus hábitos." onClose={() => {}} dismissible={false}>
    <form className="form-stack" onSubmit={verify}>
      {factors.length > 1 && <label>Autenticador
        <select value={factorId} onChange={event => setFactorId(event.target.value)}>
          {factors.map((factor, index) => <option key={factor.id} value={factor.id}>{factor.friendly_name || `Autenticador ${index + 1}`}</option>)}
        </select>
      </label>}
      <CodeField value={code} onChange={setCode}/>
      {error && <p role="alert" className="form-error">{error}</p>}
      <button className="button primary" disabled={busy || !factorId || code.length !== 6}><ShieldCheck size={17}/> Verificar e entrar</button>
      <button type="button" className="text-link" disabled={busy} onClick={onExit}>Sair da conta</button>
    </form>
  </Modal>;
}

export function MfaSettings({ onClose }: { onClose: () => void }) {
  const [factors, setFactors] = useState<Factor[]>([]);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function list() {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) throw error;
    return { factors: data.totp, all: data.all };
  }
  useEffect(() => {
    void list()
      .then(({ factors }) => setFactors(factors))
      .catch(() => setError('Não foi possível carregar a verificação em duas etapas.'))
      .finally(() => setLoading(false));
  }, []);

  async function enroll() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { factors, all } = await list();
      setFactors(factors);
      // An abandoned enrollment has no effect on login and can be safely replaced.
      for (const factor of all.filter(f => f.factor_type === 'totp' && f.status === 'unverified')) {
        const result = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (result.error) throw result.error;
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: 'Ritmo', friendlyName: 'Ritmo' });
      if (error) throw error;
      setEnrollment({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    } catch {
      setError('Não foi possível criar o autenticador. Confira sua conexão e tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    if (!enrollment) return;
    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enrollment.id, code });
      if (error) throw error;
      setEnrollment(null);
      setCode('');
      const { factors } = await list();
      setFactors(factors);
      setNotice('Verificação em duas etapas ativada.');
    } catch {
      setError('Não foi possível validar. Confira o código atual do autenticador.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!removeId) return;
    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: removeId });
      if (error) throw error;
      setRemoveId(null);
      const { factors } = await list();
      setFactors(factors);
      setNotice('Autenticador removido.');
    } catch {
      setError('Não foi possível remover o autenticador. Entre novamente e valide o segundo fator.');
    } finally {
      setBusy(false);
    }
  }

  return <Modal title="Verificação em duas etapas" description="Proteja seu acesso com um código gerado por um app autenticador." onClose={() => { if (!busy) onClose(); }}>
    <div className="form-stack">
      {loading && <p className="privacy-note">Consultando a segurança da conta…</p>}
      {enrollment ? <form className="form-stack" onSubmit={verify}>
        <p className="feature-copy">Escaneie o QR code no seu autenticador ou digite a chave manualmente. Guarde-a em um local seguro para recuperar o acesso se trocar de aparelho.</p>
        <div className="mfa-qr"><Image src={enrollment.qr} width={172} height={172} unoptimized alt="QR code para cadastrar o Ritmo no autenticador"/></div>
        <code className="mfa-secret">{enrollment.secret}</code>
        <CodeField value={code} onChange={setCode}/>
        <button className="button primary" disabled={busy || code.length !== 6}><ShieldCheck size={17}/> Confirmar ativação</button>
      </form> : !loading && (factors.length ? factors.map(factor => <div key={factor.id} className="feature-box">
        <strong><ShieldCheck size={17}/> {factor.friendly_name || 'Autenticador ativo'}</strong>
        {removeId === factor.id
          ? <div className="feature-actions"><button className="button secondary" onClick={() => setRemoveId(null)}>Cancelar</button><button className="button danger-button" disabled={busy} onClick={() => void remove()}>Confirmar remoção</button></div>
          : <button className="button secondary" disabled={busy} onClick={() => setRemoveId(factor.id)}>Remover autenticador</button>}
      </div>) : <button className="button primary" disabled={busy} onClick={() => void enroll()}><KeyRound size={17}/> Ativar segundo fator</button>)}
      {error && <p role="alert" className="form-error">{error}</p>}
      {notice && <p role="status" className="form-success">{notice}</p>}
    </div>
  </Modal>;
}
