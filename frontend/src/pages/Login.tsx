import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Sparkles,
  AlertCircle,
  Loader2,
  Cpu,
  Award,
  Film,
  FileSearch,
  ArrowRight
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await login({ email, password });
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoStudent = () => {
    setEmail('student@eduverse.ai');
    setPassword('Password123!');
  };

  const handleDemoTeacher = () => {
    setEmail('prof.sharma@eduverse.ai');
    setPassword('Password123!');
  };

  return (
    <div className="min-h-screen login-bg-canvas flex items-center justify-center p-4 lg:p-10">
      <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Showcase Hero over Background Image */}
        <div className="lg:col-span-7 text-white space-y-6 p-4 lg:p-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-bold text-cyan-300 shadow-lg">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Next-Gen Multimodal Learning Sanctuary</span>
          </div>

          <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.12] drop-shadow-md">
            Transform Any PDF Into{' '}
            <span className="bg-gradient-to-r from-teal-300 via-emerald-300 to-amber-300 bg-clip-text text-transparent">
              Interactive Mastery
            </span>
          </h1>

          <p className="text-sm lg:text-base text-slate-200/90 max-w-xl leading-relaxed font-normal drop-shadow-xs">
            Upload textbooks, handwritten notes, or research papers. EDUVERSE AI extracts formulas, tables,
            and diagrams using free local neural OCR & NLP—then teaches you with personalized lessons,
            narrated video scenes, and grounded quizzes.
          </p>

          {/* Feature Highlights Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 max-w-xl">
            <div className="bg-slate-950/50 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300 shrink-0">
                <FileSearch className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">Neural OCR & Tables</p>
                <p className="text-[11px] text-slate-300/80 mt-0.5">RapidOCR + PyMuPDF TableFinder</p>
              </div>
            </div>

            <div className="bg-slate-950/50 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">NLP Grounded Quizzes</p>
                <p className="text-[11px] text-slate-300/80 mt-0.5">TF-IDF + SymPy & BKT Mastery</p>
              </div>
            </div>

            <div className="bg-slate-950/50 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-violet-500/20 border border-violet-400/30 flex items-center justify-center text-violet-300 shrink-0">
                <Film className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">AI Video Explanations</p>
                <p className="text-[11px] text-slate-300/80 mt-0.5">Voice narration in EN / TE / HI</p>
              </div>
            </div>

            <div className="bg-slate-950/50 backdrop-blur-md border border-white/15 rounded-2xl p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
                <Cpu className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">100% Free AI Stack</p>
                <p className="text-[11px] text-slate-300/80 mt-0.5">Runs offline + Ollama compatible</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Frosted Dark-Glass Login Card */}
        <div className="lg:col-span-5">
          <div className="glass-dark rounded-3xl p-8 text-white">
            {/* Brand */}
            <div className="text-center mb-7">
              <div className="flex justify-center mb-3">
                <BrandLogo size="lg" />
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-white">Welcome Back</h2>
              <p className="text-xs text-slate-300 mt-1">Sign in to continue your adaptive learning journey</p>
            </div>

            {error && (
              <div className="mb-5 p-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-200 mb-1.5">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  required
                  className="w-full px-4 py-3 bg-white/10 border border-white/15 rounded-xl text-xs text-white placeholder:text-slate-400 focus:outline-hidden focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/30 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-200 mb-1.5">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full px-4 py-3 bg-white/10 border border-white/15 rounded-xl text-xs text-white placeholder:text-slate-400 focus:outline-hidden focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/30 transition-all"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 bg-gradient-to-r from-teal-500 via-emerald-600 to-amber-500 hover:from-teal-400 hover:to-amber-400 text-white font-bold text-xs rounded-xl shadow-lg shadow-teal-500/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50 mt-2 cursor-pointer"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>Sign In to Eduverse</span>
                {!isLoading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            {/* Demo Fast Logins */}
            <div className="mt-6 pt-5 border-t border-white/12">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider text-center mb-3">
                Quick Testing Accounts
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDemoStudent}
                  className="py-2 px-3 bg-white/8 hover:bg-white/15 border border-white/15 rounded-xl text-slate-200 font-semibold text-[11px] transition-all cursor-pointer"
                >
                  Demo Student
                </button>
                <button
                  type="button"
                  onClick={handleDemoTeacher}
                  className="py-2 px-3 bg-white/8 hover:bg-white/15 border border-white/15 rounded-xl text-slate-200 font-semibold text-[11px] transition-all cursor-pointer"
                >
                  Demo Teacher
                </button>
              </div>
            </div>

            <p className="text-center text-xs text-slate-300 mt-6">
              Don't have an account?{' '}
              <Link to="/register" className="font-bold text-cyan-300 hover:text-cyan-200 hover:underline">
                Register now
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
