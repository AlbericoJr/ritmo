'use client';
import { AvatarImage } from '@/components/profile/profile-avatar';
import { formatDay } from '@/lib/habits';
import { ArrowRight, CalendarDays, Menu, Moon, Sun } from 'lucide-react';

import { navigation, type Tab } from '@/config/navigation';
import type { ProfileAvatar } from '@/lib/profile-avatar';
import type { User } from '@supabase/supabase-js';
export function AppHeader({
  menu,
  tab,
  today,
  dark,
  user,
  initials,
  avatar,
  canEditAvatar,
  onMenu,
  onTheme,
  onAvatar,
  onLogin,
}: {
  menu: boolean;
  tab: Tab;
  today: string;
  dark: boolean;
  user: User | null;
  initials: string;
  avatar: ProfileAvatar | null;
  canEditAvatar: boolean;
  onMenu: () => void;
  onTheme: () => void;
  onAvatar: () => void;
  onLogin: () => void;
}) {
  return (
    <header className="topbar">
      <div className="breadcrumb">
        <button
          className="icon-button mobile-only"
          aria-label="Abrir menu"
          aria-expanded={menu}
          aria-controls="main-sidebar"
          onClick={onMenu}
        >
          <Menu size={22} />
        </button>
        <span className="breadcrumb-home">Meu espaço</span>
        <span className="breadcrumb-slash">/</span>
        <strong>{navigation.find((n) => n.id === tab)?.label}</strong>
      </div>
      <div className="topbar-right">
        <span className="topbar-date">
          <CalendarDays size={16} />
          {formatDay(today, { day: 'numeric', month: 'long' })}
        </span>
        <span className="topbar-divider" />
        <button
          className="icon-button"
          aria-label={dark ? 'Ativar tema claro' : 'Ativar tema escuro'}
          onClick={onTheme}
        >
          {dark ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        {user ? (
          <button
            type="button"
            className="profile-avatar-button"
            aria-label="Alterar foto ou avatar"
            onClick={onAvatar}
            disabled={!canEditAvatar}
          >
            <AvatarImage avatar={avatar} initials={initials} className="small" />
          </button>
        ) : (
          <button className="topbar-login" onClick={onLogin}>
            Entrar <ArrowRight size={15} />
          </button>
        )}
      </div>
    </header>
  );
}
