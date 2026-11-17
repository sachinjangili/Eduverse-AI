import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  FolderOpen,
  FileSearch,
  Sparkles,
  MessageSquare,
  Video,
  Award,
  TrendingUp,
  GraduationCap
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { user } = useAuth();

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/library', label: 'Document Library', icon: FolderOpen },
    { to: '/viewer', label: 'Document Viewer', icon: FileSearch },
    { to: '/studio', label: 'Learning Studio', icon: Sparkles },
    { to: '/tutor', label: 'AI Tutor & RAG', icon: MessageSquare },
    { to: '/classroom', label: 'Virtual Classroom', icon: Video },
    { to: '/quizzes', label: 'Assessment Center', icon: Award },
    { to: '/mastery', label: 'Mastery & BKT', icon: TrendingUp },
  ];

  if (user?.role === 'teacher' || user?.role === 'admin') {
    navItems.push({ to: '/teacher', label: 'Teacher Workspace', icon: GraduationCap });
  }

  return (
    <aside className="w-64 bg-white border-r border-slate-200 min-h-[calc(100vh-4rem)] p-4 flex flex-col justify-between shrink-0">
      <div className="space-y-1.5">
        <p className="px-3 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
          Platform Modules
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-200'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>

      {/* Grounded AI Badge */}
      <div className="bg-gradient-to-br from-indigo-50/80 to-slate-50 p-3.5 rounded-xl border border-indigo-100/80">
        <div className="flex items-center gap-2 text-indigo-700 font-bold text-xs mb-1">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Source-Grounded AI</span>
        </div>
        <p className="text-[11px] text-slate-600 leading-relaxed">
          Zero simulated data. Every explanation & assessment is anchored to your uploaded source material.
        </p>
      </div>
    </aside>
  );
};
