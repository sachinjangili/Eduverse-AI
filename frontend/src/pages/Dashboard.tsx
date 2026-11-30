import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, DocumentItem, MasteryOverview, RecommendationItem } from '../services/api';
import { UploadModal } from '../components/UploadModal';
import { useTranslation } from '../utils/i18n';
import {
  BookOpen,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  ArrowRight,
  UploadCloud,
  CheckCircle,
  FileText,
  Clock,
  Award,
  Table as TableIcon,
  Video
} from 'lucide-react';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation(user?.preferred_language);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [mastery, setMastery] = useState<MasteryOverview | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);

  const loadDashboardData = async () => {
    try {
      setIsLoading(true);
      const [docs, mast, recs] = await Promise.all([
        api.getDocuments(),
        api.getMastery(),
        api.getRecommendations(),
      ]);
      setDocuments(docs);
      setMastery(mast);
      setRecommendations(recs);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const recentDoc = documents[0];
  const masteryPct = mastery ? Math.round(mastery.overall_mastery * 100) : 0;
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (masteryPct / 100) * ringCircumference;

  return (
    <div className="space-y-6 pb-12">
      {/* Asymmetric Spatial Bento Top Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Hero Launchpad Tile (8 cols) */}
        <div className="lg:col-span-8 spatial-card rounded-3xl p-7 lg:p-9 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-64 h-64 rounded-full bg-teal-500/15 blur-3xl pointer-events-none" />
          <div className="relative z-10">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-teal-500/15 text-xs font-bold text-teal-300 border border-teal-400/30 mb-4">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              {t('hero_badge')}
            </span>
            <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
              {t('welcome_back')},{' '}
              <span className="bg-gradient-to-r from-teal-300 via-emerald-300 to-amber-300 bg-clip-text text-transparent">
                {user?.full_name}
              </span>
            </h1>
            <p className="mt-3 text-slate-300 text-sm max-w-2xl leading-relaxed">
              {t('hero_subtitle')}
            </p>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3.5 relative z-10">
            <button
              onClick={() => setIsUploadModalOpen(true)}
              className="px-5 py-3 bg-gradient-to-r from-teal-500 via-emerald-500 to-amber-500 hover:from-teal-400 hover:to-amber-400 text-slate-950 font-extrabold text-xs rounded-2xl shadow-lg shadow-teal-500/25 transition-all flex items-center gap-2 cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span>{t('btn_upload')}</span>
            </button>
            <Link
              to="/library"
              className="px-5 py-3 bg-white/10 hover:bg-white/18 text-white font-bold text-xs rounded-2xl border border-white/18 flex items-center gap-2 transition-all"
            >
              <BookOpen className="w-4 h-4 text-teal-300" />
              <span>{t('btn_library')}</span>
            </Link>
          </div>
        </div>

        {/* Radial Mastery Ring Tile (4 cols) */}
        <div className="lg:col-span-4 spatial-card rounded-3xl p-7 text-white flex flex-col items-center justify-center text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-300 mb-3">
            {t('stat_mastery')}
          </p>
          <div className="relative w-28 h-28 flex items-center justify-center">
            <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="9"
                fill="none"
              />
              <circle
                cx="50"
                cy="50"
                r={ringRadius}
                stroke="url(#masteryGrad)"
                strokeWidth="9"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-700"
              />
              <defs>
                <linearGradient id="masteryGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#2dd4bf" />
                  <stop offset="100%" stopColor="#fbbf24" />
                </linearGradient>
              </defs>
            </svg>
            <span className="absolute text-2xl font-extrabold text-white">{masteryPct}%</span>
          </div>
          <p className="text-[11px] text-slate-300 mt-3">Bayesian Knowledge Tracing (BKT)</p>
          <Link
            to="/mastery"
            className="mt-2 text-xs font-bold text-amber-300 hover:text-amber-200 flex items-center gap-1"
          >
            <span>{t('nav_mastery')}</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* Bento Metrics Trio */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="spatial-card rounded-3xl p-6 text-white flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('stat_materials')}</p>
            <div className="text-3xl font-extrabold text-white mt-2">{documents.length}</div>
            <Link to="/library" className="text-[11px] font-bold text-teal-300 hover:underline mt-2 inline-flex items-center gap-1">
              <span>{t('btn_library')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-teal-500/15 border border-teal-400/30 flex items-center justify-center text-teal-300">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        <div className="spatial-card rounded-3xl p-6 text-white flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('stat_strong')}</p>
            <div className="text-3xl font-extrabold text-emerald-400 mt-2">
              {mastery ? mastery.strong_concepts_count : 0}
            </div>
            <span className="text-[11px] text-slate-400 mt-2 inline-block">≥ 75% retention verified</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
            <CheckCircle className="w-6 h-6" />
          </div>
        </div>

        <div className="spatial-card rounded-3xl p-6 text-white flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('stat_gaps')}</p>
            <div className="text-3xl font-extrabold text-amber-400 mt-2">
              {mastery ? mastery.weak_concepts_count : 0}
            </div>
            <span className="text-[11px] text-slate-400 mt-2 inline-block">Auto-targeted study paths</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Continue Learning Bento Panel */}
      {recentDoc && (
        <div className="spatial-card rounded-3xl p-6 lg:p-7 text-white">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-teal-300" />
              <h2 className="text-xs font-bold text-teal-300 uppercase tracking-wider">
                {t('continue_learning')}
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              {recentDoc.processing_status}
            </span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 bg-white/5 p-5 rounded-2xl border border-white/10">
            <div>
              <h3 className="font-extrabold text-white text-lg">{recentDoc.filename}</h3>
              <div className="flex flex-wrap items-center gap-2.5 mt-2 text-xs text-slate-300">
                <span className="bg-white/10 px-2.5 py-1 rounded-lg">{recentDoc.total_pages} Pages</span>
                <span className="bg-white/10 px-2.5 py-1 rounded-lg">
                  {(recentDoc.file_size / (1024 * 1024)).toFixed(2)} MB
                </span>
                {recentDoc.quality_report_json?.total_tables_detected ? (
                  <span className="bg-teal-500/20 text-teal-200 px-2.5 py-1 rounded-lg flex items-center gap-1 font-bold">
                    <TableIcon className="w-3 h-3" />
                    {recentDoc.quality_report_json.total_tables_detected} Tables
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={`/viewer?id=${recentDoc.id}`}
                className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-xl border border-white/15 transition-all"
              >
                {t('inspect_content')}
              </Link>
              <Link
                to={`/studio?id=${recentDoc.id}`}
                className="px-4 py-2.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-all"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('learning_studio')}</span>
              </Link>
              <Link
                to={`/classroom`}
                className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-xl border border-white/15 flex items-center gap-1.5 transition-all"
              >
                <Video className="w-3.5 h-3.5 text-amber-300" />
                <span>{t('nav_classroom')}</span>
              </Link>
              <Link
                to={`/quizzes?id=${recentDoc.id}`}
                className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs rounded-xl flex items-center gap-1.5 transition-all"
              >
                <Award className="w-3.5 h-3.5" />
                <span>{t('take_quiz')}</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Adaptive Recommendations */}
      {recommendations.length > 0 && (
        <div className="spatial-card rounded-3xl p-6 lg:p-7 text-white">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-amber-300" />
            <h2 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
              {t('remediation_title')}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recommendations.map((rec) => (
              <div key={rec.id} className="bg-white/5 p-5 rounded-2xl border border-white/10 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-white text-xs">{rec.title}</span>
                    <span className="text-[10px] font-bold uppercase text-amber-300 bg-amber-500/15 px-2.5 py-0.5 rounded-full border border-amber-400/30">
                      {rec.action_type}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed mt-1">{rec.reason}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">{rec.concept_name}</span>
                  <Link
                    to={recentDoc ? `/studio?id=${recentDoc.id}` : '/library'}
                    className="text-xs font-bold text-teal-300 hover:text-teal-200 flex items-center gap-1"
                  >
                    <span>{t('remediate_now')}</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUploadSuccess={loadDashboardData}
      />
    </div>
  );
};
