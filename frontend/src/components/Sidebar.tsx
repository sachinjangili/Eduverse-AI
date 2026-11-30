import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../utils/i18n';
import {
  LayoutDashboard,
  FolderOpen,
  FileSearch,
  Sparkles,
  MessageSquare,
  Video,
  Award,
  TrendingUp,
  GraduationCap,
  User
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation(user?.preferred_language);

  const navItems = [
    { to: '/', label: t('nav_dashboard'), icon: LayoutDashboard },
    { to: '/library', label: t('nav_library'), icon: FolderOpen },
    { to: '/viewer', label: t('nav_viewer'), icon: FileSearch },
    { to: '/studio', label: t('nav_studio'), icon: Sparkles },
    { to: '/tutor', label: t('nav_tutor'), icon: MessageSquare },
    { to: '/classroom', label: t('nav_classroom'), icon: Video },
    { to: '/quizzes', label: t('nav_quizzes'), icon: Award },
    { to: '/mastery', label: t('nav_mastery'), icon: TrendingUp },
    { to: '/profile', label: t('nav_profile'), icon: User },
  ];

  if (user?.role === 'teacher' || user?.role === 'admin') {
    navItems.push({ to: '/teacher', label: t('nav_teacher'), icon: GraduationCap });
  }

  return (
    <nav
      aria-label="Spatial Navigation Dock"
      className="spatial-dock rounded-2xl px-2.5 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-200 shrink-0 ${
                isActive
                  ? 'bg-gradient-to-r from-teal-500 via-emerald-500 to-amber-500 text-slate-950 shadow-lg shadow-teal-500/25 font-extrabold'
                  : 'text-slate-200 hover:text-white hover:bg-white/10'
              }`
            }
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
};
