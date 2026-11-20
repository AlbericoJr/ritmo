import { BarChart3, FileText, FolderHeart, LayoutDashboard, Trophy } from 'lucide-react';
export type Tab = 'overview' | 'habits' | 'stats' | 'reports' | 'achievements';
export const navigation = [
  { id: 'overview', label: 'Visão geral', icon: LayoutDashboard },
  { id: 'habits', label: 'Meus hábitos', icon: FolderHeart },
  { id: 'stats', label: 'Estatísticas', icon: BarChart3 },
  { id: 'reports', label: 'Relatórios', icon: FileText },
  { id: 'achievements', label: 'Conquistas', icon: Trophy },
] satisfies { id: Tab; label: string; icon: typeof LayoutDashboard }[];
