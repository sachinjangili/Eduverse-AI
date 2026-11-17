import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, DocumentItem, MasteryOverview, RecommendationItem } from '../services/api';
import { UploadModal } from '../components/UploadModal';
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
  Layers,
  Award
} from 'lucide-react';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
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

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-700 via-indigo-600 to-violet-700 text-white p-8 shadow-lg shadow-indigo-100">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold text-indigo-100 mb-3 border border-white/10">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            Adaptive Knowledge Model Active
          </span>
          <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight">
            Welcome back, {user?.full_name}!
          </h1>
          <p className="mt-2 text-indigo-100 text-sm leading-relaxed">
            {user?.education_level || 'Intermediate'} Track • Grade {user?.grade || '11'} • Preferred Language:{' '}
            <span className="font-bold uppercase">{user?.preferred_language || 'EN'}</span>
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => setIsUploadModalOpen(true)}
              className="px-4 py-2 bg-white text-indigo-700 hover:bg-indigo-50 font-bold text-xs rounded-xl shadow-sm flex items-center gap-2 transition-all"
            >
              <UploadCloud className="w-4 h-4" />
              Upload New Document
            </button>
            <Link
              to="/library"
              className="px-4 py-2 bg-indigo-800/60 hover:bg-indigo-800 text-white font-semibold text-xs rounded-xl border border-white/20 flex items-center gap-2 transition-all"
            >
              <BookOpen className="w-4 h-4" />
              Document Library
            </Link>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Overall Mastery Gauge */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Overall BKT Mastery</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="my-3">
            <div className="text-3xl font-black text-slate-900">
              {mastery ? `${(mastery.overall_mastery * 100).toFixed(0)}%` : '0%'}
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 mt-2 overflow-hidden">
              <div
                className="bg-indigo-600 h-2 rounded-full transition-all duration-500"
                style={{ width: `${mastery ? mastery.overall_mastery * 100 : 0}%` }}
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-500">Bayesian latent mastery probability</p>
        </div>

        {/* Uploaded Materials */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Uploaded Materials</span>
            <FileText className="w-4 h-4 text-blue-600" />
          </div>
          <div className="my-3">
            <div className="text-3xl font-black text-slate-900">{documents.length}</div>
            <p className="text-xs text-slate-600 mt-1">Processed & Indexed</p>
          </div>
          <Link to="/library" className="text-[11px] font-bold text-indigo-600 hover:underline flex items-center gap-1">
            <span>View library</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {/* Strong Concepts */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Strong Concepts (≥75%)</span>
            <CheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="my-3">
            <div className="text-3xl font-black text-emerald-600">
              {mastery ? mastery.strong_concepts_count : 0}
            </div>
            <p className="text-xs text-slate-600 mt-1">High retention verified</p>
          </div>
          <Link to="/mastery" className="text-[11px] font-bold text-emerald-700 hover:underline flex items-center gap-1">
            <span>Inspect concept tree</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {/* Remediation Needed */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Diagnosed Weak Points</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="my-3">
            <div className="text-3xl font-black text-amber-600">
              {mastery ? mastery.weak_concepts_count : 0}
            </div>
            <p className="text-xs text-slate-600 mt-1">Requiring targeted review</p>
          </div>
          <span className="text-[11px] text-slate-500">Auto-generated remedial paths</span>
        </div>
      </div>

      {/* Continue Learning Card */}
      {recentDoc && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Continue Learning</h2>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                recentDoc.processing_status === 'READY'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}
            >
              {recentDoc.processing_status}
            </span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-slate-50/70 p-5 rounded-xl border border-slate-200/60">
            <div>
              <h3 className="font-bold text-slate-900 text-base">{recentDoc.filename}</h3>
              <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500">
                <span>{recentDoc.total_pages} Pages / Slides</span>
                <span>•</span>
                <span>{(recentDoc.file_size / (1024 * 1024)).toFixed(2)} MB</span>
                <span>•</span>
                <span>Multimodal IR Ready</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={`/viewer?id=${recentDoc.id}`}
                className="px-3.5 py-2 bg-white text-slate-700 hover:bg-slate-100 font-bold text-xs rounded-xl border border-slate-200 shadow-2xs transition-all"
              >
                Inspect Content
              </Link>
              <Link
                to={`/studio?id=${recentDoc.id}`}
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-indigo-200 flex items-center gap-1.5 transition-all"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Learning Studio</span>
              </Link>
              <Link
                to={`/tutor?id=${recentDoc.id}`}
                className="px-3.5 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-violet-200 transition-all"
              >
                Ask Tutor
              </Link>
              <Link
                to={`/quizzes?id=${recentDoc.id}`}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-emerald-200 flex items-center gap-1.5 transition-all"
              >
                <Award className="w-3.5 h-3.5" />
                <span>Take Quiz</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Adaptive Remediation Recommendations */}
      {recommendations.length > 0 && (
        <div className="bg-amber-50/60 rounded-2xl border border-amber-200/80 p-6">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <h2 className="text-sm font-bold text-amber-900 uppercase tracking-wider">
              Adaptive Remediation Recommendations
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recommendations.map((rec) => (
              <div key={rec.id} className="bg-white p-4 rounded-xl border border-amber-200/80 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-900 text-xs">{rec.title}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                      {rec.action_type}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1.5">{rec.reason}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-500">Concept: {rec.concept_name}</span>
                  <Link
                    to={recentDoc ? `/studio?id=${recentDoc.id}` : '/library'}
                    className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
                  >
                    <span>Remediate Now</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upload Modal */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUploadSuccess={loadDashboardData}
      />
    </div>
  );
};
