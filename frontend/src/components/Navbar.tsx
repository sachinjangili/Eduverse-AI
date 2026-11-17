import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Globe, User as UserIcon, LogOut, BookOpen, Sparkles } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, logout, updatePreferences } = useAuth();

  const handleLanguageChange = (lang: string) => {
    updatePreferences({
      preferred_language: lang,
      explanation_language: lang,
      subtitle_language: lang,
    });
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 sticky top-0 z-40 px-6 flex items-center justify-between shadow-xs">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-100">
          <BookOpen className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg text-slate-900 tracking-tight">EDUVERSE AI</span>
            <span className="px-2 py-0.5 text-xs font-semibold bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200/60">
              v1.0
            </span>
          </div>
          <p className="text-xs text-slate-500 font-medium">Multimodal Adaptive Learning</p>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-4">
        {/* Language Selector */}
        <div className="flex items-center gap-1.5 bg-slate-100/80 px-3 py-1.5 rounded-lg border border-slate-200">
          <Globe className="w-4 h-4 text-slate-600" />
          <select
            value={user?.preferred_language || 'en'}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-hidden cursor-pointer"
          >
            <option value="en">English (EN)</option>
            <option value="te">తెలుగు (Telugu)</option>
            <option value="hi">हिन्दी (Hindi)</option>
          </select>
        </div>

        {/* User Badge */}
        {user ? (
          <div className="flex items-center gap-3 pl-2 border-l border-slate-200">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-slate-800 leading-tight">{user.full_name}</p>
              <span className="text-[10px] uppercase font-semibold text-indigo-600 tracking-wider">
                {user.role} {user.grade ? `• Gr ${user.grade}` : ''}
              </span>
            </div>
            <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 font-bold text-sm">
              {user.full_name.charAt(0).toUpperCase()}
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="p-2 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
};
