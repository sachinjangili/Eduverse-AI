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
  Loader2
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
  const [questionCount, setQuestionCount] = useState<number>(3);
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
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-600 font-bold text-xs uppercase tracking-wider mb-1">
            <Award className="w-4 h-4" />
            <span>Assessment & Verification Engine</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Concept Mastery Assessments</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            disabled={isLoading || isSubmitting}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden"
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
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-emerald-200 flex items-center gap-1.5 transition-all disabled:opacity-50"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{quiz ? 'Regenerate Quiz' : 'Generate Assessment'}</span>
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-24 text-center text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto mb-3" />
          <p className="text-xs font-semibold">Generating verified questions from document content...</p>
        </div>
      ) : quizResult ? (
        /* Graded Results View */
        <div className="space-y-6">
          <div className="bg-white p-8 rounded-2xl border border-slate-200/80 shadow-xs text-center space-y-4">
            <span
              className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                quizResult.percentage >= 80
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : quizResult.percentage >= 50
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              Assessment Completed
            </span>
            <div className="text-4xl font-black text-slate-900">
              {quizResult.score.toFixed(0)} / {quizResult.max_score.toFixed(0)}{' '}
              <span className="text-xl text-slate-400">({quizResult.percentage}%)</span>
            </div>
            <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">{quizResult.feedback}</p>

            {/* BKT Mastery Impact Breakdown */}
            {Object.keys(quizResult.updated_mastery).length > 0 && (
              <div className="mt-6 pt-6 border-t border-slate-100 max-w-md mx-auto text-left">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-2">
                  <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Bayesian Knowledge Tracing (BKT) Updates:</span>
                </div>
                <div className="space-y-1.5">
                  {Object.entries(quizResult.updated_mastery).map(([cName, pVal]) => (
                    <div key={cName} className="flex items-center justify-between text-xs bg-slate-50 p-2 rounded-lg">
                      <span className="text-slate-700 font-medium">{cName}</span>
                      <span className="font-bold text-indigo-700">{(pVal * 100).toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-center gap-3 pt-4">
              <button
                onClick={handleGenerateQuiz}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all"
              >
                Retake Assessment
              </button>
              <Link
                to="/mastery"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-indigo-200 transition-all flex items-center gap-1.5"
              >
                <span>View Mastery Profile</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Question Breakdown */}
          <div className="space-y-4">
            <h3 className="font-bold text-slate-900 text-sm">Question-by-Question Breakdown</h3>
            {quizResult.results.map((r, idx) => (
              <div
                key={idx}
                className={`p-5 rounded-2xl border ${
                  r.is_correct ? 'bg-emerald-50/40 border-emerald-200' : 'bg-rose-50/40 border-rose-200'
                } space-y-3`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {r.is_correct ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    )}
                    <span className="font-bold text-slate-900 text-xs">Question {idx + 1}</span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                    Source Page {r.source_page}
                  </span>
                </div>

                <p className="text-xs font-semibold text-slate-800 whitespace-pre-line">{r.prompt}</p>

                <div className="text-xs space-y-1 bg-white p-3 rounded-xl border border-slate-200/80">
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
                  <p className="pt-2 text-[11px] text-slate-600 border-t border-slate-100">
                    <span className="font-bold">Explanation:</span> {r.explanation}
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
            <span>{quiz.questions.length} Questions</span>
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-indigo-600" />
              <span>{quiz.time_limit_minutes} Min Limit</span>
            </span>
          </div>

          <div className="space-y-5">
            {quiz.questions.map((q, idx) => (
              <div key={q.id} className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-indigo-600">Question {idx + 1}</span>
                  <span className="text-[10px] uppercase font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                    {q.question_type}
                  </span>
                </div>

                <p className="text-xs font-semibold text-slate-800 leading-relaxed whitespace-pre-line">{q.prompt}</p>

                {/* Options */}
                <div className="space-y-2 pt-2">
                  {q.options.map((opt, oIdx) => {
                    const isSelected = studentAnswers[q.id] === opt;
                    return (
                      <div
                        key={oIdx}
                        onClick={() => handleSelectOption(q.id, opt)}
                        className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between ${
                          isSelected
                            ? 'bg-indigo-50 border-indigo-400 text-indigo-900 font-bold'
                            : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <span>{opt}</span>
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                            isSelected ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'
                          }`}
                        >
                          {isSelected && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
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
              className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-emerald-200 flex items-center gap-2 transition-all disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Evaluating Answers...</span>
                </>
              ) : (
                <span>Submit Assessment</span>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
          <Award className="w-10 h-10 text-emerald-600 mx-auto mb-3" />
          <h3 className="font-bold text-slate-900 text-base">Ready for an Assessment?</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Choose a document and click "Generate Assessment" to create a concept-mapped test derived directly from your
            source content.
          </p>
        </div>
      )}
    </div>
  );
};
