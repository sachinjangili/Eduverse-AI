import React, { useEffect, useState } from 'react';
import { api, ClassroomItem, ClassroomAnalytics } from '../services/api';
import {
  GraduationCap,
  Users,
  Plus,
  TrendingUp,
  AlertTriangle,
  Copy,
  Check,
  BookOpen,
  Loader2
} from 'lucide-react';

export const TeacherDashboard: React.FC = () => {
  const [classrooms, setClassrooms] = useState<ClassroomItem[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [analytics, setAnalytics] = useState<ClassroomAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // New classroom form
  const [newClassName, setNewClassName] = useState<string>('');
  const [newClassSubject, setNewClassSubject] = useState<string>('');

  const loadClassrooms = async () => {
    try {
      setIsLoading(true);
      const classes = await api.getClassrooms();
      setClassrooms(classes);
      if (classes.length > 0 && !selectedClassId) {
        setSelectedClassId(classes[0].id);
      }
    } catch (err) {
      console.error('Failed to load classrooms:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadClassrooms();
  }, []);

  useEffect(() => {
    if (!selectedClassId) return;
    async function loadAnalytics() {
      try {
        const data = await api.getClassroomAnalytics(selectedClassId);
        setAnalytics(data);
      } catch (err) {
        console.error('Failed to load analytics:', err);
      }
    }
    loadAnalytics();
  }, [selectedClassId]);

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim() || !newClassSubject.trim()) return;

    try {
      setIsCreating(true);
      const created = await api.createClassroom({
        name: newClassName.trim(),
        subject: newClassSubject.trim(),
      });
      setNewClassName('');
      setNewClassSubject('');
      await loadClassrooms();
      setSelectedClassId(created.id);
    } catch (err: any) {
      alert(err.message || 'Failed to create classroom.');
    } finally {
      setIsCreating(false);
    }
  };

  const copyInvite = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-xs uppercase tracking-wider mb-1">
            <GraduationCap className="w-4 h-4" />
            <span>Teacher Workspace & Cohort Analytics</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Classroom Oversight & Insights</h1>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Classrooms List & Create */}
        <div className="lg:col-span-4 space-y-5">
          {/* Create Classroom Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
            <h3 className="font-bold text-slate-900 text-sm mb-3">Create New Classroom</h3>
            <form onSubmit={handleCreateClass} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Classroom Name</label>
                <input
                  type="text"
                  value={newClassName}
                  onChange={(e) => setNewClassName(e.target.value)}
                  placeholder="e.g. Physics 101 - Section A"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Subject</label>
                <input
                  type="text"
                  value={newClassSubject}
                  onChange={(e) => setNewClassSubject(e.target.value)}
                  placeholder="e.g. Physics / Mechanics"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden"
                />
              </div>
              <button
                type="submit"
                disabled={isCreating}
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-indigo-200 flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
              >
                {isCreating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>Create Classroom</span>
              </button>
            </form>
          </div>

          {/* Classrooms Roster */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
            <h3 className="font-bold text-slate-900 text-sm">Active Classrooms ({classrooms.length})</h3>
            <div className="space-y-2">
              {classrooms.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setSelectedClassId(c.id)}
                  className={`p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                    selectedClassId === c.id
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-900 font-bold'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span>{c.name}</span>
                    <span className="text-[10px] text-slate-500 font-normal">{c.subject}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                    <span>{c.student_count} Students Enrolled</span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        copyInvite(c.invite_code);
                      }}
                      className="text-indigo-600 font-bold hover:underline flex items-center gap-1"
                    >
                      {copiedCode === c.invite_code ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{c.invite_code}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Cohort Analytics */}
        <div className="lg:col-span-8 space-y-6">
          {analytics ? (
            <div className="space-y-6">
              {/* Top Overview Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
                  <span className="text-xs font-semibold text-slate-500">Cohort Enrolled Students</span>
                  <div className="text-3xl font-black text-slate-900 mt-2">{analytics.total_students}</div>
                  <p className="text-[11px] text-slate-500 mt-1">Active participants</p>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
                  <span className="text-xs font-semibold text-slate-500">Cohort Average Mastery</span>
                  <div className="text-3xl font-black text-indigo-600 mt-2">
                    {(analytics.average_mastery * 100).toFixed(1)}%
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Bayesian average</p>
                </div>
              </div>

              {/* Weak Concepts Heatmap */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <h3 className="font-bold text-slate-900 text-sm">Common Weak Concepts Across Cohort</h3>
                </div>
                {analytics.common_weak_concepts.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">No common weak concepts flagged.</p>
                ) : (
                  <div className="space-y-2">
                    {analytics.common_weak_concepts.map((wc) => (
                      <div
                        key={wc.concept_id}
                        className="p-3 bg-amber-50/60 rounded-xl border border-amber-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-bold text-amber-900">{wc.concept_name}</span>
                          <span className="text-[11px] text-amber-700 block">
                            {wc.students_struggling} students struggling
                          </span>
                        </div>
                        <span className="font-bold text-amber-800 font-mono">
                          {(wc.cohort_average_mastery * 100).toFixed(0)}% avg
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Students Progress Table */}
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-sm">Enrolled Student Roster</h3>
                  <span className="text-xs text-slate-500">{analytics.student_progress.length} Students</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-5">Student Name</th>
                        <th className="py-3 px-5">Email</th>
                        <th className="py-3 px-5">Concepts Evaluated</th>
                        <th className="py-3 px-5 text-right">Avg Mastery</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {analytics.student_progress.map((st) => (
                        <tr key={st.student_id} className="hover:bg-slate-50/60">
                          <td className="py-3.5 px-5 font-bold text-slate-900">{st.student_name}</td>
                          <td className="py-3.5 px-5 text-slate-500">{st.email}</td>
                          <td className="py-3.5 px-5">{st.concepts_evaluated}</td>
                          <td className="py-3.5 px-5 text-right font-mono font-bold text-indigo-600">
                            {(st.average_mastery * 100).toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <p className="text-xs text-slate-400">Select a classroom to inspect analytics.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
