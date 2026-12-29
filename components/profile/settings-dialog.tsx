'use client';
import { DeviceSettings } from '@/components/profile/device-settings';
import { AvatarImage } from '@/components/profile/profile-avatar';
import { Modal } from '@/components/shared/modal';
import { usePwa } from '@/hooks/use-pwa';
import { ArrowDownToLine, ArrowRight, CalendarDays, LogOut, ShieldCheck } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { ProfileAvatar } from '@/lib/profile-avatar';
import Link from 'next/link';
import { type FormEvent } from 'react';

export function SettingsDialog({
  user,
  pwa,
  avatar,
  initials,
  canEditAvatar,
  profileName,
  savingProfile = false,
  dark,
  onClose,
  onSecurity,
  onAvatar,
  onNameChange,
  onSaveProfile,
  onSignup,
  onTheme,
  onExport,
  onLogout,
  onDelete,
  onPushChange,
}: {
  user: User | null;
  pwa: ReturnType<typeof usePwa>;
  avatar: ProfileAvatar | null;
  initials: string;
  canEditAvatar: boolean;
  profileName: string;
  savingProfile?: boolean;
  dark: boolean;
  onClose: () => void;
  onSecurity: () => void;
  onAvatar: () => void;
  onNameChange: (name: string) => void;
  onSaveProfile: (event: FormEvent) => void;
  onSignup: () => void;
  onTheme: () => void;
  onExport: () => void;
  onLogout: () => void;
  onDelete: () => void;
  onPushChange?: (enabled: boolean) => void;
}) {
  return (
    <Modal
      title="Do seu jeito."
      description="Um espaço que acompanha o seu ritmo."
      onClose={onClose}
    >
      <div className="settings-stack">
        <DeviceSettings pwa={pwa} owner={user?.id} onSecurity={onSecurity} onPushChange={onPushChange} />
        {user ? (
          <>
            <div className="avatar-settings">
              <AvatarImage avatar={avatar} initials={initials} />
              <button
                type="button"
                className="button secondary"
                disabled={!canEditAvatar}
                onClick={onAvatar}
              >
                Alterar foto ou avatar
              </button>
            </div>
            <form className="form-stack" onSubmit={onSaveProfile}>
              <label>
                Como podemos chamar você?
                <input
                  value={profileName}
                  required
                  minLength={2}
                  maxLength={60}
                  disabled={savingProfile}
                  onChange={(e) => onNameChange(e.target.value)}
                />
              </label>
              <button className="button secondary" type="submit" disabled={savingProfile}>
                {savingProfile ? 'Salvando…' : 'Salvar nome'}
              </button>
              <p className="settings-email">
                <ShieldCheck size={15} />
                {user.email}
              </p>
            </form>
          </>
        ) : (
          <div className="settings-signup">
            <p>Crie uma conta para sincronizar seus hábitos entre dispositivos.</p>
            <button className="button primary" onClick={onSignup}>
              Criar minha conta <ArrowRight size={15} />
            </button>
          </div>
        )}
        <div className="setting-row">
          <div>
            <strong>Tema escuro</strong>
            <p>Um pouco mais de conforto para os olhos.</p>
          </div>
          <button
            className={`switch ${dark ? 'checked' : ''}`}
            role="switch"
            aria-checked={dark}
            aria-label="Tema escuro"
            onClick={onTheme}
          >
            <span />
          </button>
        </div>
        <div className="setting-row">
          <div>
            <strong>Seu histórico, com você</strong>
            <p>Baixe hábitos e marcações em JSON.</p>
          </div>
          <button
            className="icon-button"
            aria-label="Exportar histórico em JSON"
            onClick={onExport}
          >
            <ArrowDownToLine size={20} />
          </button>
        </div>
        <p className="timezone-note">
          <CalendarDays size={15} /> Datas no fuso do seu dispositivo:{' '}
          {Intl.DateTimeFormat().resolvedOptions().timeZone}.
        </p>
        {user && (
          <button className="button secondary" onClick={onLogout}>
            <LogOut size={17} />
            Sair da conta
          </button>
        )}
        <Link className="privacy-link" href="/privacidade">
          Aviso de privacidade
        </Link>
        {user && (
          <button className="account-delete-link" onClick={onDelete}>
            Excluir minha conta
          </button>
        )}
      </div>
    </Modal>
  );
}
