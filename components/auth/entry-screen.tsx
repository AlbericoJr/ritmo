'use client';

import { Brand } from '@/components/shared/brand';
import { ArrowRight, CalendarRange, Check, LogIn, Moon, ShieldCheck, Sprout, Sun, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';

// Signed-out entry screen. It deliberately has no app navigation: the
// sidebar/menu only exists inside the authenticated shell (or after the
// visitor explicitly enters the demonstration).
export function EntryScreen({
  dark,
  accountAvailable,
  onTheme,
  onLogin,
  onSignup,
  onDemo,
}: {
  dark: boolean;
  accountAvailable: boolean;
  onTheme: () => void;
  onLogin: () => void;
  onSignup: () => void;
  onDemo: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Land keyboard and screen-reader focus on the entry heading whenever
  // this screen appears (first load, logout, leaving the demonstration).
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <main className="entry-screen" aria-labelledby="entry-title">
      <header className="entry-topbar">
        <Brand />
        <button
          className="icon-button"
          aria-label={dark ? 'Ativar tema claro' : 'Ativar tema escuro'}
          onClick={onTheme}
        >
          {dark ? <Sun size={19} /> : <Moon size={19} />}
        </button>
      </header>

      <section className="entry-card">
        <span className="entry-pill">
          <Sprout size={15} /> Seu espaço de hábitos
        </span>
        <h1 id="entry-title" ref={headingRef} tabIndex={-1}>
          Pequenos hábitos. <span>Grandes mudanças.</span>
        </h1>
        <p className="entry-copy">
          Entre para ver seus hábitos, sua constância e seus relatórios. O menu do Ritmo aparece
          depois do login, com tudo no seu lugar.
        </p>

        <ul className="entry-features">
          <li>
            <Check size={17} /> Check-in diário e sequências
          </li>
          <li>
            <CalendarRange size={17} /> Mapa anual da sua constância
          </li>
          <li>
            <ShieldCheck size={17} /> Conta protegida, com opção de duas etapas
          </li>
        </ul>

        {accountAvailable ? (
          <>
            <div className="entry-actions">
              <button className="button primary entry-primary" onClick={onLogin}>
                <LogIn size={17} /> Entrar na minha conta
              </button>
              <button className="button secondary" onClick={onSignup}>
                <UserPlus size={17} /> Criar conta
              </button>
            </div>
            <div className="entry-divider" aria-hidden="true">
              <span>ou</span>
            </div>
            <button className="button secondary entry-demo" onClick={onDemo}>
              Explorar a demonstração <ArrowRight size={16} />
            </button>
            <p className="entry-note">
              Na demonstração você navega com dados de exemplo salvos neste navegador. Ao criar uma
              conta, seus hábitos ficam sincronizados entre dispositivos.
            </p>
          </>
        ) : (
          <>
            <div className="entry-actions">
              <button className="button primary entry-primary" onClick={onDemo}>
                Explorar a demonstração <ArrowRight size={16} />
              </button>
              <a className="button secondary" href="https://ritmo-seven-sage.vercel.app/">
                Acessar o Ritmo publicado
              </a>
            </div>
            <p className="entry-note">
              Nesta prévia, a demonstração fica salva apenas neste navegador.
            </p>
          </>
        )}

        <Link className="entry-privacy" href="/privacidade">
          Aviso de privacidade
        </Link>
      </section>
    </main>
  );
}
