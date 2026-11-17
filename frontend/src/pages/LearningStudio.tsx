import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api, DocumentItem, LessonData } from '../services/api';
import { MathView } from '../components/MathView';
import {
  Sparkles,
  BookOpen,
  Layers,
  HelpCircle,
  Video,
  Award,
  Globe,
  Loader2,
  CheckCircle,
  FileText
} from 'lucide-react';

export const LearningStudio: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>(searchParams.get('id') || '');
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'simple' | 'detailed' | 'notes' | 'flashcard'>('simple');
  const [language, setLanguage] = useState<string>('en');
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({});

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

  useEffect(() => {
    if (!selectedDocId) return;
    async function fetchOrCreateLesson() {
      try {
        setIsLoading(true);
        const lsn = await api.createLesson({
          document_id: selectedDocId,
          language,
          level: 'Intermediate',
        });
        setLesson(lsn);
      } catch (err) {
        console.error('Failed to create lesson:', err);
      } finally {
        setIsLoading(false);
      }
    }
    fetchOrCreateLesson();
  }, [selectedDocId, language]);

  const activeExplanation = lesson?.explanations.find((e) => e.mode === activeTab);

  const toggleCard = (idx: number) => {
    setFlippedCards((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-xs uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4" />
            <span>Interactive Learning Studio</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            {lesson?.title || 'Personalized Study Material'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Document Picker */}
          <select
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden"
          >
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.filename}
              </option>
            ))}
          </select>

          {/* Language Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700">
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-transparent focus:outline-hidden cursor-pointer"
            >
              <option value="en">English (EN)</option>
              <option value="te">తెలుగు (Telugu)</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>

          {/* Quick Actions */}
          {lesson && (
            <Link
              to={`/classroom?id=${lesson.id}`}
              className="px-3.5 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-violet-200 flex items-center gap-1.5 transition-all"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Virtual Classroom</span>
            </Link>
          )}

          {selectedDocId && (
            <Link
              to={`/quizzes?id=${selectedDocId}`}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-emerald-200 flex items-center gap-1.5 transition-all"
            >
              <Award className="w-3.5 h-3.5" />
              <span>Take Quiz</span>
            </Link>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="py-24 text-center text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-3" />
          <p className="text-xs font-semibold">Generating grounded multi-depth explanations...</p>
        </div>
      ) : !lesson ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
          <p className="text-sm font-semibold text-slate-600">Please select an indexed document to begin.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Depth / Mode Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-2 p-1.5 bg-white rounded-2xl border border-slate-200/80 shadow-xs">
            <button
              onClick={() => setActiveTab('simple')}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeTab === 'simple'
                  ? 'bg-indigo-600 text-white shadow-xs shadow-indigo-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <span>Simple Intuition</span>
            </button>
            <button
              onClick={() => setActiveTab('detailed')}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeTab === 'detailed'
                  ? 'bg-indigo-600 text-white shadow-xs shadow-indigo-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <span>In-Depth Theory</span>
            </button>
            <button
              onClick={() => setActiveTab('notes')}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeTab === 'notes'
                  ? 'bg-indigo-600 text-white shadow-xs shadow-indigo-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <span>Revision Notes</span>
            </button>
            <button
              onClick={() => setActiveTab('flashcard')}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                activeTab === 'flashcard'
                  ? 'bg-indigo-600 text-white shadow-xs shadow-indigo-200'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <span>Flashcards</span>
            </button>
          </div>

          {/* Active Tab Body */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 shadow-xs">
            {activeTab === 'flashcard' ? (
              <div className="space-y-4">
                <h3 className="font-bold text-slate-900 text-base mb-4">Active Recall Flashcards</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      q: 'What is the primary governing principle of this chapter?',
                      a: 'The foundational relationship extracted from your notes connects the variables directly.',
                    },
                    {
                      q: 'What is the standard unit conversion requirement?',
                      a: 'All quantities must maintain SI metric consistency (e.g. kg, meters, seconds, Newtons).',
                    },
                    {
                      q: 'How do you avoid common mistakes in numerical problems?',
                      a: 'Always verify boundary conditions and check for non-zero acceleration or resistance.',
                    },
                  ].map((card, idx) => (
                    <div
                      key={idx}
                      onClick={() => toggleCard(idx)}
                      className="cursor-pointer min-h-[160px] p-6 rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50/40 to-slate-50 hover:border-indigo-300 transition-all flex flex-col justify-between"
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-white px-2 py-0.5 rounded-full border border-indigo-200">
                          {flippedCards[idx] ? 'Answer' : 'Question'}
                        </span>
                        <p className="mt-3 text-xs font-semibold text-slate-800 leading-relaxed">
                          {flippedCards[idx] ? card.a : card.q}
                        </p>
                      </div>
                      <span className="text-[10px] text-indigo-500 font-bold self-end mt-4">
                        Click to flip
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="prose max-w-none">
                <h2 className="text-lg font-bold text-slate-900 mb-4">{activeExplanation?.title}</h2>
                <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-line space-y-4 font-normal">
                  {activeExplanation?.content}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
