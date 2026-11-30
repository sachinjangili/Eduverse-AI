import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../utils/i18n';
import { Globe, LogOut } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export const Navbar: React.FC = () => {
  const { user, logout, updatePreferences } = useAuth();
  const { t } = useTranslation(user?.preferred_language);

  const handleLanguageChange = (lang: string) => {
    updatePreferences({
      preferred_language: lang,
      explanation_language: lang,
      subtitle_language: lang,
      narration_language: lang,
      assessment_language: lang,
    });
  };

  return (
    <header className="h-16 spatial-dock rounded-2xl px-5 flex items-center justify-between">
      {/* Brand Logo -> Navigates to Dashboard (/) */}
      <Link to="/" className="flex items-center gap-3 group transition-transform duration-200 hover:scale-[1.01]">
        <BrandLogo size="md" />
        <div>
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-base sm:text-lg text-white tracking-tight">
              EDUVERSE <span className="text-amber-400">AI</span>
            </span>
            <span className="hidden sm:inline-flex px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-teal-500/15 text-teal-300 rounded-full border border-teal-400/30 items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              v2.5 Spatial
            </span>
          </div>
          <p className="text-[11px] text-teal-200/75 font-medium tracking-tight hidden sm:block">
            {t('brand_subtitle')}
          </p>
        </div>
      </Link>

      {/* Right Controls */}
      <div className="flex items-center gap-3">
        {/* Live Multilingual Switcher (EN / TE / HI) */}
        <div className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-xl border border-white/15 hover:border-teal-400/50 transition-colors">
          <Globe className="w-4 h-4 text-teal-300" />
          <select
            value={user?.preferred_language || 'en'}
            onChange={(e) => handleLanguageChange(e.target.value)}
            aria-label="Interface Language"
            className="bg-transparent text-xs font-semibold text-white focus:outline-hidden cursor-pointer [&>option]:text-slate-900"
          >
            <option value="en">English (EN)</option>
            <option value="te">తెలుగు (Telugu)</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>

        {/* User Badge / Profile Navigation */}
        {user ? (
          <div className="flex items-center gap-2.5 pl-3 border-l border-white/15">
            <Link
              to="/profile"
              className="flex items-center gap-2.5 hover:opacity-95 transition-all group cursor-pointer"
              title="View & Edit Profile"
            >
              <div className="text-right hidden md:block">
                <p className="text-xs font-bold text-white leading-tight group-hover:text-amber-300 transition-colors">
                  {user.full_name}
                </p>
                <div className="flex items-center justify-end gap-1 text-[10px] uppercase font-semibold text-teal-300 tracking-wider">
                  <span>{user.role}</span>
                  {user.grade && <span>• {user.grade}</span>}
                </div>
              </div>
              <div className="relative">
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-teal-500 via-emerald-500 to-amber-400 text-slate-950 border-2 border-white/30 flex items-center justify-center font-extrabold text-sm shadow-md group-hover:ring-2 group-hover:ring-amber-300 group-hover:scale-105 transition-all">
                  {user.full_name.charAt(0).toUpperCase()}
                </div>
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950"></span>
              </div>
            </Link>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-2 text-slate-300 hover:text-rose-400 rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
};
