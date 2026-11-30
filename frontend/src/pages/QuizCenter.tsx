import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api, DocumentItem, QuizData, QuizResult } from '../services/api';
import {
  Award,
  CheckCircle2,
  XCircle,
  HelpCircle,
  TrendingUp,
  RotateCcw,
  Sparkles,
  ArrowRight,
  Clock,
  Loader2,
  Sliders,
  Check,
  ShieldCheck
} from 'lucide-react';

export const QuizCenter: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>(searchParams.get('id') || '');
  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [studentAnswers, setStudentAnswers] = useState<Record<string, string>>({});
  const [quizResult, setQuizResult] = useState<QuizResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<string>('medium');

  useEffect(() => {
    async function loadDocs() {
      try {
        const docs = await api.getDocuments();
        const ready = docs.filter((d) => d.processing_status === 'READY');
        setDocuments(ready);
        if (!selectedDocId && ready.length > 0) {
          setSelectedDocId(ready[0].id);
        }
      } catch (err) {
        console.error('Failed to load documents:', err);
      }
    }
    loadDocs();
  }, []);

  const handleGenerateQuiz = async () => {
    if (!selectedDocId) return;
    try {
      setIsLoading(true);
      setQuizResult(null);
      setStudentAnswers({});
      const newQuiz = await api.createQuiz({
        document_id: selectedDocId,
        question_count: questionCount,
        difficulty,
        include_numerical: true,
      });
      setQuiz(newQuiz);
    } catch (err: any) {
      alert(err.message || 'Failed to generate quiz.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectOption = (questionId: string, option: string) => {
    setStudentAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleSubmitQuiz = async () => {
    if (!quiz) return;
    const answeredCount = Object.keys(studentAnswers).length;
    if (answeredCount < quiz.questions.length) {
      if (!window.confirm(`You answered ${answeredCount} of ${quiz.questions.length} questions. Submit anyway?`)) {
        return;
      }
    }

    try {
      setIsSubmitting(true);
      const payload = {
        answers: quiz.questions.map((q) => ({
          question_id: q.id,
          answer: studentAnswers[q.id] || '',
        })),
      };
      const result = await api.submitQuizAttempt(quiz.id, payload);
      setQuizResult(result);
    } catch (err: any) {
      alert(err.message || 'Failed to submit quiz attempt.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12">
      {/* Header Panel */}
      <div className="glass-panel p-6 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-emerald-600 font-bold text-xs uppercase tracking-wider mb-1.5">
            <Award className="w-4 h-4 text-emerald-500" />
            <span>Document-Grounded Assessment Engine</span>
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Concept Mastery Verification</h1>
          <p className="text-xs text-slate-500 mt-0.5 font-normal">
            Realistic scenarios, table data interpretation, and formula calculations anchored in your material.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            disabled={isLoading || isSubmitting}
            className="px-3.5 py-2.5 bg-white border border-slate-200/90 rounded-2xl text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 shadow-2xs cursor-pointer max-w-xs truncate"
          >
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.filename}
              </option>
            ))}
          </select>

          <button
            onClick={handleGenerateQuiz}
            disabled={!selectedDocId || isLoading}
            className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs rounded-2xl shadow-sm shadow-emerald-200 flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-amber-300" />}
            <span>{quiz ? 'Regenerate Quiz' : 'Generate Assessment'}</span>
          </button>
        </div>
      </div>

      {/* Quiz Options Drawer (Question Count & Difficulty) */}
      {!quiz && !quizResult && (
        <div className="glass-card p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-slate-700">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <span>Assessment Settings:</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-semibold">Questions:</span>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {[3, 5, 8, 10].map((num) => (
                  <button
                    key={num}
                    onClick={() => setQuestionCount(num)}
                    className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer transition-all ${
                      questionCount === num ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-semibold">Difficulty:</span>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {['easy', 'medium', 'hard'].map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setDifficulty(lvl)}
                    className={`px-3 py-1 rounded-lg font-bold text-xs capitalize cursor-pointer transition-all ${
                      difficulty === lvl ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="py-24 text-center text-slate-400 glass-card rounded-3xl p-12 shadow-sm">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto mb-3" />
          <p className="text-xs font-bold text-slate-700">
            Analyzing source chapters, tables, and formulas to synthesize deep assessment questions...
          </p>
        </div>
      ) : quizResult ? (
        /* Graded Results View */
        <div className="space-y-6">
          <div className="glass-card p-8 lg:p-10 rounded-3xl shadow-sm text-center space-y-4">
            <span
              className={`inline-block px-3.5 py-1 rounded-full text-xs font-bold ${
                quizResult.percentage >= 80
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : quizResult.percentage >= 50
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              Assessment Completed
            </span>
            <div className="text-5xl font-extrabold text-slate-900 tracking-tight">
              {quizResult.score.toFixed(0)} / {quizResult.max_score.toFixed(0)}{' '}
              <span className="text-2xl text-slate-400 font-semibold">({quizResult.percentage}%)</span>
            </div>
            <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed font-normal">{quizResult.feedback}</p>

            {/* BKT Mastery Impact Breakdown */}
            {Object.keys(quizResult.updated_mastery).length > 0 && (
              <div className="mt-6 pt-6 border-t border-slate-100 max-w-md mx-auto text-left">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-2.5">
                  <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Bayesian Knowledge Tracing (BKT) Latent Updates:</span>
                </div>
                <div className="space-y-2">
                  {Object.entries(quizResult.updated_mastery).map(([cName, pVal]) => (
                    <div key={cName} className="flex items-center justify-between text-xs bg-slate-50/80 p-2.5 rounded-xl border border-slate-200/60 shadow-2xs">
                      <span className="text-slate-700 font-medium">{cName}</span>
                      <span className="font-extrabold text-indigo-700">{(pVal * 100).toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-center gap-3 pt-4">
              <button
                onClick={handleGenerateQuiz}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all cursor-pointer shadow-2xs"
              >
                Retake Assessment
              </button>
              <Link
                to="/mastery"
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-indigo-200 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>View Mastery Profile</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Question-by-Question Breakdown */}
          <div className="space-y-4">
            <h3 className="font-extrabold text-slate-900 text-sm">Question-by-Question Comprehensive Breakdown</h3>
            {quizResult.results.map((r, idx) => (
              <div
                key={idx}
                className={`p-6 rounded-3xl border ${
                  r.is_correct ? 'bg-emerald-50/40 border-emerald-200' : 'bg-rose-50/40 border-rose-200'
                } space-y-3.5 shadow-2xs`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {r.is_correct ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                    <span className="font-extrabold text-slate-900 text-xs">Question {idx + 1}</span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-600 bg-white px-2.5 py-0.5 rounded-full border border-slate-200 shadow-2xs">
                    Source Page {r.source_page}
                  </span>
                </div>

                <p className="text-xs font-bold text-slate-800 whitespace-pre-line leading-relaxed">{r.prompt}</p>

                <div className="text-xs space-y-1.5 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
                  <p>
                    <span className="font-semibold text-slate-500">Your Answer:</span>{' '}
                    <span className={r.is_correct ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>
                      {r.student_answer || '(Blank)'}
                    </span>
                  </p>
                  {!r.is_correct && (
                    <p>
                      <span className="font-semibold text-slate-500">Correct Answer:</span>{' '}
                      <span className="font-bold text-emerald-700">{r.correct_answer}</span>
                    </p>
                  )}
                  <p className="pt-2 text-[11px] text-slate-600 border-t border-slate-100 leading-relaxed">
                    <span className="font-bold text-indigo-700">Detailed Explanation:</span> {r.explanation}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : quiz ? (
        /* Active Quiz Taking View */
        <div className="space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-2">
            <span className="font-bold text-slate-700">{quiz.questions.length} Questions</span>
            <span className="flex items-center gap-1.5 bg-white px-3 py-1 rounded-full border border-slate-200 shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-indigo-600" />
              <span>{quiz.time_limit_minutes} Min Limit</span>
            </span>
          </div>

          <div className="space-y-5">
            {quiz.questions.map((q, idx) => (
              <div key={q.id} className="glass-card p-6 lg:p-7 rounded-3xl shadow-sm space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-indigo-600">Question {idx + 1}</span>
                  <span className="text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                    {q.question_type}
                  </span>
                </div>

                <p className="text-xs font-bold text-slate-900 leading-relaxed whitespace-pre-line">{q.prompt}</p>

                {/* Options */}
                <div className="space-y-2.5 pt-2">
                  {q.options.map((opt, oIdx) => {
                    const isSelected = studentAnswers[q.id] === opt;
                    return (
                      <div
                        key={oIdx}
                        onClick={() => handleSelectOption(q.id, opt)}
                        className={`p-3.5 rounded-2xl border text-xs cursor-pointer transition-all flex items-center justify-between ${
                          isSelected
                            ? 'bg-indigo-50/80 border-indigo-500 text-indigo-950 font-bold shadow-xs ring-2 ring-indigo-300'
                            : 'bg-white border-slate-200/90 hover:border-indigo-300 hover:bg-slate-50/70 text-slate-700'
                        }`}
                      >
                        <span className="leading-relaxed">{opt}</span>
                        <div
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ml-3 transition-colors ${
                            isSelected ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-4">
            <button
              onClick={handleSubmitQuiz}
              disabled={isSubmitting}
              className="px-7 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs rounded-2xl shadow-sm shadow-emerald-200 flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Evaluating Answers with BKT...</span>
                </>
              ) : (
                <span>Submit Assessment</span>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="glass-card p-12 text-center rounded-3xl shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3 shadow-2xs">
            <Award className="w-7 h-7" />
          </div>
          <h3 className="font-extrabold text-slate-900 text-base">Ready for an Assessment?</h3>
          <p className="text-xs text-slate-500 mt-2 max-w-md mx-auto leading-relaxed">
            Select a document and click "Generate Assessment" to synthesize realistic scenario questions, table data
            checks, and formula calculations directly from your material.
          </p>
        </div>
      )}
    </div>
  );
};
