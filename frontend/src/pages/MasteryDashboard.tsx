import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, MasteryOverview, RecommendationItem } from '../services/api';
import {
  TrendingUp,
  Award,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Sparkles,
  Layers,
  Loader2,
  X
} from 'lucide-react';

export const MasteryDashboard: React.FC = () => {
  const [mastery, setMastery] = useState<MasteryOverview | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [mast, recs] = await Promise.all([api.getMastery(), api.getRecommendations()]);
      setMastery(mast);
      setRecommendations(recs);
    } catch (err) {
      console.error('Failed to load mastery:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDismiss = async (recId: string) => {
    try {
      await api.dismissRecommendation(recId);
      setRecommendations((prev) => prev.filter((r) => r.id !== recId));
    } catch (err) {
      console.error('Failed to dismiss recommendation:', err);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="glass-panel p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-xs uppercase tracking-wider mb-1">
            <TrendingUp className="w-4 h-4" />
            <span>Bayesian Knowledge Tracing (BKT)</span>
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Student Concept Mastery Profile</h1>
        </div>
        <Link
          to="/quizzes"
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-emerald-200 flex items-center gap-1.5 transition-all self-start"
        >
          <Award className="w-4 h-4" />
          <span>Practice Assessments</span>
        </Link>
      </div>

      {isLoading ? (
        <div className="py-24 text-center text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-3" />
          <p className="text-xs font-semibold">Calculating Bayesian concept mastery curves...</p>
        </div>
      ) : !mastery || mastery.concepts.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200 max-w-lg mx-auto">
          <TrendingUp className="w-12 h-12 text-indigo-600 mx-auto mb-3" />
          <h3 className="font-bold text-slate-900 text-base">No Concept Assessments Yet</h3>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            As you take assessments in the Quiz Center, our Bayesian Knowledge Tracing engine models your latent
            understanding of each individual concept.
          </p>
          <Link
            to="/quizzes"
            className="mt-6 inline-flex px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all"
          >
            Take Your First Quiz
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500">Overall Latent Mastery</span>
              <div className="text-3xl font-black text-slate-900 mt-2">
                {(mastery.overall_mastery * 100).toFixed(1)}%
              </div>
              <div className="w-full bg-slate-100 rounded-full h-1.5 mt-3 overflow-hidden">
                <div
                  className="bg-indigo-600 h-1.5 rounded-full"
                  style={{ width: `${mastery.overall_mastery * 100}%` }}
                />
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-emerald-600">Strong Concepts (≥75%)</span>
              <div className="text-3xl font-black text-emerald-600 mt-2">{mastery.strong_concepts_count}</div>
              <p className="text-[11px] text-slate-500 mt-2">High concept retention</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-indigo-600">Moderate (50-74%)</span>
              <div className="text-3xl font-black text-indigo-600 mt-2">{mastery.moderate_concepts_count}</div>
              <p className="text-[11px] text-slate-500 mt-2">Proficient with minor slips</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-amber-600">Weak Concepts (&lt;50%)</span>
              <div className="text-3xl font-black text-amber-600 mt-2">{mastery.weak_concepts_count}</div>
              <p className="text-[11px] text-slate-500 mt-2">Targeted review recommended</p>
            </div>
          </div>

          {/* Active Remediation Center */}
          {recommendations.length > 0 && (
            <div className="bg-amber-50/70 rounded-2xl border border-amber-200/80 p-6 space-y-4">
              <div className="flex items-center gap-2 text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <h2 className="text-sm font-bold uppercase tracking-wider">Active Remediation Paths</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {recommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className="bg-white p-4 rounded-xl border border-amber-200 shadow-xs flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-slate-900 text-xs">{rec.title}</span>
                        <button
                          onClick={() => handleDismiss(rec.id)}
                          className="text-slate-400 hover:text-slate-600 p-1"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{rec.reason}</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-500">Concept: {rec.concept_name}</span>
                      <Link
                        to="/studio"
                        className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
                      >
                        <span>Study in Studio</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Detailed Concept Mastery Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm">Fine-Grained Concept Breakdown</h3>
              <span className="text-xs text-slate-500">{mastery.concepts.length} Concepts Tracked</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-5">Concept</th>
                    <th className="py-3 px-5">Chapter</th>
                    <th className="py-3 px-5">Latent Mastery</th>
                    <th className="py-3 px-5">Status Tier</th>
                    <th className="py-3 px-5 text-center">Attempts</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {mastery.concepts.map((item) => (
                    <tr key={item.concept_id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-5 font-bold text-slate-900">{item.concept_name}</td>
                      <td className="py-3.5 px-5 text-slate-500">{item.chapter_title}</td>
                      <td className="py-3.5 px-5 font-mono font-bold text-indigo-600">
                        {(item.mastery_probability * 100).toFixed(1)}%
                      </td>
                      <td className="py-3.5 px-5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            item.mastery_level === 'Strong'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : item.mastery_level === 'Moderate'
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {item.mastery_level}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        <span className="font-bold text-slate-800">{item.correct_count}</span>
                        <span className="text-slate-400"> / {item.attempts_count}</span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <Link
                          to="/studio"
                          className="text-xs font-bold text-indigo-600 hover:underline"
                        >
                          Revise Concept
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
