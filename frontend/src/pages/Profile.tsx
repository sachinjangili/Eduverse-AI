import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  User as UserIcon,
  GraduationCap,
  Globe,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogOut,
  Briefcase
} from 'lucide-react';

type ProfessionType = 'student' | 'employee' | 'other';

export const Profile: React.FC = () => {
  const { user, updateProfile, logout } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [profession, setProfession] = useState<ProfessionType>('student');
  const [educationLevel, setEducationLevel] = useState(user?.education_level || 'Intermediate');
  const [grade, setGrade] = useState(user?.grade || '1st Year');
  const [board, setBoard] = useState(user?.board || 'State Board');
  const [employeeRole, setEmployeeRole] = useState(user?.specialization || 'Developer');
  const [learningGoals, setLearningGoals] = useState(
    user?.learning_goals || 'Master core concepts and practical problem-solving.'
  );

  // Independent language configuration
  const [preferredLanguage, setPreferredLanguage] = useState(user?.preferred_language || 'en');
  const [explanationLanguage, setExplanationLanguage] = useState(user?.explanation_language || 'en');
  const [narrationLanguage, setNarrationLanguage] = useState(user?.narration_language || 'en');
  const [subtitleLanguage, setSubtitleLanguage] = useState(user?.subtitle_language || 'en');
  const [assessmentLanguage, setAssessmentLanguage] = useState(user?.assessment_language || 'en');

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      const lvl = user.education_level || 'Intermediate';
      if (lvl === 'Employee') {
        setProfession('employee');
        setEmployeeRole(user.specialization || 'Developer');
      } else if (lvl === 'Other') {
        setProfession('other');
      } else {
        setProfession('student');
        setEducationLevel(lvl);
        setGrade(user.grade || (lvl === 'Intermediate' ? '1st Year' : '1st Year'));
      }
      setBoard(user.board || 'State Board');
      setLearningGoals(user.learning_goals || 'Master core concepts and practical problem-solving.');
      setPreferredLanguage(user.preferred_language || 'en');
      setExplanationLanguage(user.explanation_language || 'en');
      setNarrationLanguage(user.narration_language || 'en');
      setSubtitleLanguage(user.subtitle_language || 'en');
      setAssessmentLanguage(user.assessment_language || 'en');
    }
  }, [user]);

  const getYearOptions = (lvl: string): string[] => {
    if (lvl === 'Intermediate') return ['1st Year', '2nd Year'];
    if (lvl === 'B.Tech / Engineering') return ['1st Year', '2nd Year', '3rd Year', '4th Year'];
    if (lvl === 'Degree / Undergraduate') return ['1st Year', '2nd Year', '3rd Year'];
    if (lvl === 'School') return ['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'];
    if (lvl === 'Competitive') return ['JEE', 'NEET', 'GATE', 'UPSC', 'Placements'];
    return ['1st Year', '2nd Year'];
  };

  const handleEducationLevelChange = (newLevel: string) => {
    setEducationLevel(newLevel);
    const opts = getYearOptions(newLevel);
    if (!opts.includes(grade)) {
      setGrade(opts[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setSaveSuccess(false);

    try {
      await updateProfile({
        full_name: fullName,
        education_level:
          profession === 'employee'
            ? 'Employee'
            : profession === 'other'
            ? 'Other'
            : educationLevel,
        grade: profession === 'student' ? grade : '',
        board: profession === 'student' ? board : '',
        specialization: profession === 'employee' ? employeeRole : '',
        learning_goals: learningGoals,
        preferred_language: preferredLanguage,
        explanation_language: explanationLanguage,
        narration_language: narrationLanguage,
        subtitle_language: subtitleLanguage,
        assessment_language: assessmentLanguage,
      });

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update profile. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const languages = [
    { code: 'en', label: 'English (EN)' },
    { code: 'te', label: 'తెలుగు (Telugu)' },
    { code: 'hi', label: 'हिन्दी (Hindi)' },
  ];

  const yearOptions = getYearOptions(educationLevel);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header Profile Card */}
      <div className="glass-card p-6 lg:p-7 rounded-3xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-teal-500 via-emerald-500 to-amber-500 text-white font-extrabold text-2xl flex items-center justify-center shadow-lg shrink-0">
              {user?.full_name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white"></span>
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">{user?.full_name}</h1>
              <span className="px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-teal-50 text-teal-700 border border-teal-200 shadow-2xs">
                {profession === 'employee' ? employeeRole : profession === 'other' ? 'Learner' : user?.role}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 font-medium">{user?.email}</p>
          </div>
        </div>

        <button
          onClick={logout}
          className="px-4 py-2 border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-xs rounded-xl flex items-center gap-2 transition-all self-start sm:self-auto cursor-pointer shadow-2xs"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Identity & Dynamic Profession Card */}
        <div className="glass-card rounded-3xl p-6 lg:p-7 shadow-sm space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
            <UserIcon className="w-5 h-5 text-teal-600" />
            <h2 className="font-extrabold text-slate-900 text-base">Identity & Profession</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500 focus:bg-white transition-all shadow-2xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Email Address</label>
              <div className="relative">
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="w-full px-4 py-2.5 bg-slate-100/80 border border-slate-200 rounded-xl text-xs font-semibold text-slate-500 cursor-not-allowed"
                />
                <span className="absolute right-3 top-2.5 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  Verified
                </span>
              </div>
            </div>
          </div>

          {/* Profession Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">Profession</label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: 'student', label: 'Student', icon: GraduationCap },
                { id: 'employee', label: 'Employee', icon: Briefcase },
                { id: 'other', label: 'Other', icon: UserIcon },
              ].map((item) => {
                const Icon = item.icon;
                const active = profession === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setProfession(item.id as ProfessionType)}
                    className={`py-3 px-4 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white border-transparent shadow-md'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Block: Student */}
          {profession === 'student' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-teal-50/50 border border-teal-100">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Education Level</label>
                <select
                  value={educationLevel}
                  onChange={(e) => handleEducationLevelChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500 cursor-pointer shadow-2xs"
                >
                  <option value="School">School (Grades 6–10)</option>
                  <option value="Intermediate">Intermediate (+2)</option>
                  <option value="B.Tech / Engineering">B.Tech / Engineering</option>
                  <option value="Degree / Undergraduate">Degree / Undergraduate</option>
                  <option value="Competitive">Competitive Exams</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {educationLevel === 'School'
                    ? 'Class'
                    : educationLevel === 'Competitive'
                    ? 'Target Exam'
                    : 'Year of Study'}
                </label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500 cursor-pointer shadow-2xs"
                >
                  {yearOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Board / University</label>
                <input
                  type="text"
                  value={board}
                  onChange={(e) => setBoard(e.target.value)}
                  placeholder="e.g. CBSE, State Board, JNTU"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500 shadow-2xs"
                />
              </div>
            </div>
          )}

          {/* Dynamic Block: Employee */}
          {profession === 'employee' && (
            <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/70 space-y-2">
              <label className="block text-xs font-bold text-slate-800">Role / Specialization</label>
              <select
                value={employeeRole}
                onChange={(e) => setEmployeeRole(e.target.value)}
                className="w-full sm:w-1/2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500 cursor-pointer shadow-2xs"
              >
                <option value="Developer">Developer</option>
                <option value="Software Engineer">Software Engineer</option>
                <option value="Tester / QA">Tester / QA</option>
                <option value="Data / AI Engineer">Data / AI Engineer</option>
                <option value="Other Tech Role">Other Tech Role</option>
              </select>
            </div>
          )}

          {/* Note: When profession === 'other', no extra student/employee questions are asked */}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Learning Goals
            </label>
            <textarea
              rows={2}
              value={learningGoals}
              onChange={(e) => setLearningGoals(e.target.value)}
              placeholder="e.g. Prepare for DBMS interviews and master SQL."
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500 focus:bg-white transition-all shadow-2xs"
            />
          </div>
        </div>

        {/* Independent Multimodal Language Configuration */}
        <div className="glass-card rounded-3xl p-6 lg:p-7 shadow-sm space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-teal-600" />
              <div>
                <h2 className="font-extrabold text-slate-900 text-base">Multimodal Language Preferences</h2>
                <p className="text-xs text-slate-500">Configure language channels across text, audio, and quizzes.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { label: 'Interface Language', val: preferredLanguage, set: setPreferredLanguage },
              { label: 'Explanation Language', val: explanationLanguage, set: setExplanationLanguage },
              { label: 'Narration / Audio Language', val: narrationLanguage, set: setNarrationLanguage },
              { label: 'Subtitle Language', val: subtitleLanguage, set: setSubtitleLanguage },
              { label: 'Assessment Language', val: assessmentLanguage, set: setAssessmentLanguage },
            ].map((item, idx) => (
              <div key={idx}>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">{item.label}</label>
                <select
                  value={item.val}
                  onChange={(e) => item.set(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500 focus:bg-white transition-all cursor-pointer shadow-2xs"
                >
                  {languages.map((l) => (
                    <option key={l.code} value={l.code}>{l.label}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-700 text-xs shadow-2xs">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {saveSuccess && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-emerald-800 text-xs font-bold shadow-2xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>Profile preferences saved successfully!</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-3 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded-2xl shadow-md flex items-center gap-2 transition-all cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Profile Changes</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
