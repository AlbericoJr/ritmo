'use client';
import { AvatarImage } from '@/components/profile/profile-avatar';
import { Brand } from '@/components/shared/brand';
import { CircleHelp, Leaf, LogIn, LogOut, Settings2, Sprout, X } from 'lucide-react';

import { navigation, type Tab } from '@/config/navigation';
import type { ProfileAvatar } from '@/lib/profile-avatar';
import type { User } from '@supabase/supabase-js';
export function AppSidebar({
  menu,
  tab,
  activeCount,
  user,
  demo,
  firstName,
  initials,
  avatar,
  canEditAvatar,
  onClose,
  onNavigate,
  onSettings,
  onHelp,
  onAvatar,
  onLogin,
  onLogout,
  onExitDemo,
}: {
  menu: boolean;
  tab: Tab;
  activeCount: number;
  user: User | null;
  demo: boolean;
  firstName: string;
  initials: string;
  avatar: ProfileAvatar | null;
  canEditAvatar: boolean;
  onClose: () => void;
  onNavigate: (tab: Tab) => void;
  onSettings: () => void;
  onHelp: () => void;
  onAvatar: () => void;
  onLogin: () => void;
  onLogout: () => void;
  onExitDemo: () => void;
}) {
  return (
    <aside id="main-sidebar" className={`sidebar ${menu ? 'is-open' : ''}`}>
      <div className="sidebar-brand">
        <Brand />
        <button className="icon-button mobile-only" aria-label="Fechar menu" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      <div className="workspace-label">
        <span className="workspace-icon">
          <Sprout size={16} />
        </span>
        <span>Meu espaço pessoal</span>
      </div>
      <p className="nav-label">Seu dia a dia</p>
      <nav aria-label="Navegação principal">
        {navigation.map((n) => (
          <button
            key={n.id}
            type="button"
            className={`nav-item ${tab === n.id ? 'active' : ''}`}
            aria-current={tab === n.id ? 'page' : undefined}
            onClick={() => onNavigate(n.id)}
          >
            <n.icon size={19} strokeWidth={1.8} />
            <span>{n.label}</span>
            {n.id === 'habits' && <span className="nav-count">{activeCount}</span>}
          </button>
        ))}
      </nav>
      <div className="sidebar-tip">
        <span className="tip-icon">
          <Leaf size={23} strokeWidth={1.6} />
        </span>
        <p>
          O segredo é<br />
          <strong>continuar.</strong>
        </p>
        <span>
          Pequenos passos também
          <br />
          levam a grandes lugares.
        </span>
      </div>
      <div className="sidebar-bottom">
        <button className="nav-item" onClick={onSettings}>
          <Settings2 size={19} />
          <span>Configurações</span>
        </button>
        <button className="nav-item" onClick={onHelp}>
          <CircleHelp size={19} />
          <span>Ajuda e dicas</span>
        </button>
        <div className="sidebar-user">
          {canEditAvatar ? (
            <button
              type="button"
              className="profile-avatar-button"
              aria-label="Alterar foto ou avatar"
              onClick={onAvatar}
            >
              <AvatarImage avatar={avatar} initials={initials} />
            </button>
          ) : (
            <AvatarImage avatar={null} initials={initials} />
          )}
          <div>
            <strong>{user ? firstName : 'Demonstração'}</strong>
            <span>{user ? 'Seu espaço, seu ritmo' : 'Explorando sem conta'}</span>
          </div>
          <button
            className="icon-button"
            aria-label={user ? 'Sair da conta' : demo ? 'Sair da demonstração' : 'Entrar na conta'}
            onClick={user ? onLogout : demo ? onExitDemo : onLogin}
          >
            {user || demo ? <LogOut size={17} /> : <LogIn size={17} />}
          </button>
        </div>
      </div>
    </aside>
  );
}
