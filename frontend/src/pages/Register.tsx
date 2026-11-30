import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BookOpen, AlertCircle, Loader2, ArrowRight } from 'lucide-react';

export const Register: React.FC = () => {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [educationLevel, setEducationLevel] = useState<string>('Intermediate');
  const [grade, setGrade] = useState<string>('11');
  const [preferredLanguage, setPreferredLanguage] = useState<string>('en');

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await register({
        full_name: fullName,
        email,
        password,
        role,
        education_level: educationLevel,
        grade,
        preferred_language: preferredLanguage,
      });
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please check inputs.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen login-bg-canvas flex items-center justify-center p-4">
      <div className="max-w-md w-full glass-dark rounded-3xl p-8 text-white my-8">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-violet-600 flex items-center justify-center text-white mx-auto mb-3 shadow-lg shadow-cyan-500/25 ring-1 ring-white/25">
            <BookOpen className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Create Eduverse Account</h1>
          <p className="text-xs text-slate-300 mt-1">Personalized, source-grounded multimodal learning</p>
        </div>

        {error && (
          <div className="mb-5 p-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Sachin Kumar"
              required
              className="w-full px-4 py-2.5 bg-white/10 border border-white/15 rounded-xl text-xs text-white placeholder:text-slate-400 focus:outline-hidden focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sachin@domain.com"
              required
              className="w-full px-4 py-2.5 bg-white/10 border border-white/15 rounded-xl text-xs text-white placeholder:text-slate-400 focus:outline-hidden focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="w-full px-4 py-2.5 bg-white/10 border border-white/15 rounded-xl text-xs text-white placeholder:text-slate-400 focus:outline-hidden focus:border-cyan-400"
            />
          </div>

          {/* Role Picker */}
          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1">I am a</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('student')}
                className={`py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                  role === 'student'
                    ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white border-transparent shadow-md'
                    : 'bg-white/8 border-white/15 text-slate-300 hover:bg-white/15'
                }`}
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => setRole('teacher')}
                className={`py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                  role === 'teacher'
                    ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white border-transparent shadow-md'
                    : 'bg-white/8 border-white/15 text-slate-300 hover:bg-white/15'
                }`}
              >
                Teacher / Educator
              </button>
            </div>
          </div>

          {/* Academic Preferences */}
          {role === 'student' && (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Level</label>
                <select
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="w-full px-3 py-2 bg-white/10 border border-white/15 rounded-xl text-xs text-white focus:outline-hidden [&>option]:text-slate-900"
                >
                  <option value="School">School (6-10)</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="College">College / B.Tech</option>
                  <option value="Competitive">Competitive Exams</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Class / Year</label>
                <input
                  type="text"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  placeholder="11th"
                  className="w-full px-3 py-2 bg-white/10 border border-white/15 rounded-xl text-xs text-white focus:outline-hidden"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-200 mb-1">Preferred Language</label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white/10 border border-white/15 rounded-xl text-xs text-white focus:outline-hidden [&>option]:text-slate-900"
            >
              <option value="en">English (EN)</option>
              <option value="te">తెలుగు (Telugu)</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 bg-gradient-to-r from-cyan-500 via-indigo-600 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50 mt-3 cursor-pointer"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>Create Account</span>
            {!isLoading && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        <p className="text-center text-xs text-slate-300 mt-6">
          Already have an account?{' '}
          <Link to="/login" className="font-bold text-cyan-300 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};
