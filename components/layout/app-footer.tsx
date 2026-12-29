'use client';
import { Brand } from '@/components/shared/brand';
import { CloudCheck, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

export function AppFooter({ signedIn, pending }: { signedIn: boolean; pending: number }) {
  return (
    <footer className="app-footer">
      <div className="footer-brand">
        <Brand /> <span>Feito para o seu ritmo.</span> <Link href="/privacidade">Privacidade</Link>
      </div>
      <span>
        {signedIn ? (
          <>
            <CloudCheck size={14} />{' '}
            {pending ? 'Guardado neste dispositivo' : 'Hábitos sincronizados com sua conta'}
          </>
        ) : (
          <>
            <ShieldCheck size={14} /> Demonstração salva neste navegador
          </>
        )}
      </span>
    </footer>
  );
}
