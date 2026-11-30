import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api, DocumentItem, LessonData } from '../services/api';
import { MathView } from '../components/MathView';
import { VideoPlayer, VideoScene } from '../components/VideoPlayer';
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
  FileText,
  Film,
  Play,
  Download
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
  const [cardStatus, setCardStatus] = useState<Record<number, 'known' | 'review'>>({});
  const [isVideoModalOpen, setIsVideoModalOpen] = useState<boolean>(false);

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

  /**
   * Renders formal, ChatGPT/Gemini-style structured explanations
   * with zero raw markdown hashtags (#) or asterisks (*).
   */
  const renderFormalExplanation = (rawContent: string) => {
    if (!rawContent) return null;

    // Strip any accidental # headings, **bold**, *italic*, or --- separators
    const sanitized = rawContent
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/\*\*/g, '')
      .replace(/__/g, '')
      .replace(/(^|\s)\*([^\s*])/g, '$1$2')
      .replace(/([^\s*])\*(\s|$)/g, '$1$2')
      .replace(/^-{3,}$/gm, '');

    // Split by code blocks first
    const segments = sanitized.split(/(```[\s\S]*?```)/g);

    return (
      <div className="space-y-4">
        {segments.map((seg, sIdx) => {
          if (seg.startsWith('```') && seg.endsWith('```')) {
            const inner = seg.replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '').trim();
            return (
              <pre
                key={sIdx}
                className="bg-slate-900 text-cyan-200 p-5 rounded-2xl text-xs font-mono overflow-x-auto border border-slate-700/80 shadow-inner leading-relaxed"
              >
                <code>{inner}</code>
              </pre>
            );
          }

          const lines = seg.split('\n');
          return (
            <div key={sIdx} className="space-y-3">
              {lines.map((line, lIdx) => {
                const trimmed = line.trim();
                if (!trimmed) return null;

                // Section Heading (ends with colon and is concise, or starts with known header keywords)
                const isHeading =
                  (trimmed.endsWith(':') && trimmed.length < 75 && !trimmed.match(/^\d+\./)) ||
                  /^(Overview|Theoretical Overview|Real-World Mental Model|Practical Worked Example|Essential Concept Checklist|Common Misconceptions|Quick Review Summary|Complete Point-by-Point Breakdown|How These Concepts Connect)/i.test(
                    trimmed
                  );

                if (isHeading) {
                  return (
                    <h3
                      key={lIdx}
                      className="text-sm font-extrabold text-indigo-900 pt-3 pb-1 border-b border-indigo-100/80 tracking-tight"
                    >
                      {trimmed.replace(/:$/, '')}
                    </h3>
                  );
                }

                // Numbered list item
                const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
                if (numMatch) {
                  const rest = numMatch[2];
                  const colonIdx = rest.indexOf(':');
                  return (
                    <div
                      key={lIdx}
                      className="flex items-start gap-3 bg-slate-50/90 p-3.5 rounded-xl border border-slate-200/70"
                    >
                      <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {numMatch[1]}
                      </span>
                      <p className="text-[13px] text-slate-700 leading-relaxed">
                        {colonIdx > 0 && colonIdx < 45 ? (
                          <>
                            <span className="font-bold text-slate-900">{rest.slice(0, colonIdx + 1)}</span>
                            {rest.slice(colonIdx + 1)}
                          </>
                        ) : (
                          rest
                        )}
                      </p>
                    </div>
                  );
                }

                // Bullet item
                if (trimmed.startsWith('•') || trimmed.startsWith('- ')) {
                  const body = trimmed.replace(/^[•\-]\s*/, '');
                  const colonIdx = body.indexOf(':');
                  return (
                    <div key={lIdx} className="flex items-start gap-2.5 pl-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 mt-2 shrink-0" />
                      <p className="text-[13px] text-slate-700 leading-relaxed">
                        {colonIdx > 0 && colonIdx < 45 ? (
                          <>
                            <span className="font-bold text-slate-900">{body.slice(0, colonIdx + 1)}</span>
                            {body.slice(colonIdx + 1)}
                          </>
                        ) : (
                          body
                        )}
                      </p>
                    </div>
                  );
                }

                // Source Reference footer
                if (trimmed.startsWith('Source Reference:')) {
                  return (
                    <div
                      key={lIdx}
                      className="mt-4 pt-3 border-t border-slate-100 text-[11px] font-semibold text-indigo-700 bg-indigo-50/60 px-3.5 py-2 rounded-xl"
                    >
                      {trimmed}
                    </div>
                  );
                }

                // Standard formal prose paragraph
                return (
                  <p key={lIdx} className="text-[13.5px] text-slate-700 leading-7 font-normal">
                    {trimmed}
                  </p>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Studio Header */}
      <div className="glass-panel p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-xs uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4" />
            <span>Interactive Learning Studio</span>
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
            {lesson?.title || 'Personalized Study Material'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Document Picker */}
          <select
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden shadow-2xs cursor-pointer"
          >
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.filename}
              </option>
            ))}
          </select>

          {/* Language Selector */}
          <div className="flex items-center gap-1.5 bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs">
            <Globe className="w-3.5 h-3.5 text-indigo-600" />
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
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const text = lesson.explanations
                    .filter((e) => e.mode !== 'flashcard')
                    .map((e) => `${e.title}\n${'='.repeat(e.title.length)}\n${e.content}\n`)
                    .join('\n\n');
                  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${lesson.title.replace(/[^a-zA-Z0-9]/g, '_')}_Notes.txt`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer"
                title="Download Study Notes"
              >
                <Download className="w-3.5 h-3.5 text-teal-600" />
                <span>Notes (.txt)</span>
              </button>
              <button
                type="button"
                onClick={() => setIsVideoModalOpen(true)}
                className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-indigo-200 flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Film className="w-3.5 h-3.5 text-amber-300" />
                <span>Watch Video Lesson</span>
              </button>
              <Link
                to={`/classroom?id=${lesson.id}`}
                className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Video className="w-3.5 h-3.5 text-indigo-600" />
                <span>Classroom</span>
              </Link>
            </div>
          )}

          {selectedDocId && (
            <Link
              to={`/quizzes?id=${selectedDocId}`}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-emerald-200 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Award className="w-3.5 h-3.5" />
              <span>Take Quiz</span>
            </Link>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="py-24 text-center text-slate-400 glass-card rounded-3xl p-12">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-3" />
          <p className="text-xs font-semibold">Generating grounded multi-depth explanations...</p>
        </div>
      ) : !lesson ? (
        <div className="glass-card p-12 text-center rounded-3xl shadow-sm">
          <p className="text-sm font-semibold text-slate-600">Please select an indexed document to begin.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Depth / Mode Navigation Tabs */}
          <div className="flex flex-wrap items-center gap-2 p-1.5 glass-panel rounded-2xl shadow-xs">
            <button
              onClick={() => setActiveTab('simple')}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'simple'
                  ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-xs font-extrabold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <span>Overview & Simple Guide</span>
            </button>
            <button
              onClick={() => setActiveTab('detailed')}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'detailed'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs shadow-indigo-200 font-extrabold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <span>In-Depth Theory</span>
            </button>
            <button
              onClick={() => setActiveTab('notes')}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'notes'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs shadow-indigo-200 font-extrabold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <span>Revision Notes</span>
            </button>
            <button
              onClick={() => setActiveTab('flashcard')}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === 'flashcard'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs shadow-indigo-200 font-extrabold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <span>Flashcards</span>
            </button>
          </div>

          {/* Active Tab Body */}
          <div className="glass-card rounded-3xl p-8 lg:p-10 shadow-sm">
            {activeTab === 'flashcard' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-extrabold text-slate-900 text-base">
                    PDF-Grounded Active Recall Flashcards
                  </h3>
                  <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
                    Linked to Uploaded PDF
                  </span>
                </div>
                {(() => {
                  const flashObj = lesson.explanations.find((e) => e.mode === 'flashcard');
                  let cards: Array<{ q: string; a: string; page?: string }> = [];
                  if (flashObj?.content) {
                    try {
                      const parsed = JSON.parse(flashObj.content);
                      if (Array.isArray(parsed)) cards = parsed;
                    } catch {
                      // Parse Q:/A: blocks if legacy text format
                      const blocks = flashObj.content.split(/\n\n+/);
                      cards = blocks
                        .map((b) => {
                          const qMatch = b.match(/Q:\s*(.+)/);
                          const aMatch = b.match(/A:\s*(.+)/);
                          return qMatch && aMatch ? { q: qMatch[1], a: aMatch[1] } : null;
                        })
                        .filter(Boolean) as Array<{ q: string; a: string }>;
                    }
                  }
                  if (cards.length === 0) {
                    return (
                      <p className="text-xs text-slate-500 text-center py-8">
                        No flashcards extracted for this document yet.
                      </p>
                    );
                  }
                  return (
                    <div className="space-y-4">
                      {/* Flashcard Mastery Tracker Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-2.5 rounded-2xl border border-slate-200/80 text-xs">
                        <span className="font-bold text-slate-700">
                          Mastered: {Object.values(cardStatus).filter((s) => s === 'known').length} / {cards.length}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Click any card to flip, then mark your confidence
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {cards.map((card, idx) => (
                          <div
                            key={idx}
                            onClick={() => toggleCard(idx)}
                            className={`cursor-pointer min-h-[185px] p-6 rounded-2xl border transition-all flex flex-col justify-between ${
                              cardStatus[idx] === 'known'
                                ? 'border-emerald-300 bg-emerald-50/40'
                                : cardStatus[idx] === 'review'
                                ? 'border-amber-300 bg-amber-50/40'
                                : 'border-teal-100 bg-gradient-to-br from-teal-50/40 via-white to-slate-50 hover:border-teal-300 hover:shadow-md'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 bg-white px-2.5 py-0.5 rounded-full border border-teal-200 shadow-2xs">
                                  {flippedCards[idx] ? 'Answer' : 'Question'}
                                </span>
                                {card.page && (
                                  <span className="text-[10px] font-semibold text-slate-400">
                                    Page {card.page}
                                  </span>
                                )}
                              </div>
                              <p className="mt-3 text-xs font-semibold text-slate-800 leading-relaxed">
                                {flippedCards[idx] ? card.a : card.q}
                              </p>
                            </div>
                            <div className="flex items-center justify-between mt-4 pt-2 border-t border-slate-100">
                              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => setCardStatus((prev) => ({ ...prev, [idx]: 'known' }))}
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-all ${
                                    cardStatus[idx] === 'known'
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-white border border-slate-200 text-slate-600 hover:border-emerald-400'
                                  }`}
                                >
                                  Know It
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setCardStatus((prev) => ({ ...prev, [idx]: 'review' }))}
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-all ${
                                    cardStatus[idx] === 'review'
                                      ? 'bg-amber-500 text-white'
                                      : 'bg-white border border-slate-200 text-slate-600 hover:border-amber-400'
                                  }`}
                                >
                                  Review
                                </button>
                              </div>
                              <span className="text-[10px] text-teal-600 font-bold">
                                Click to flip
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="max-w-none">
                <h2 className="text-xl font-extrabold text-slate-900 mb-5 pb-3 border-b border-slate-200/80">
                  {activeExplanation?.title}
                </h2>
                {renderFormalExplanation(activeExplanation?.content || '')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Video Lesson Modal */}
      {isVideoModalOpen && lesson && (
        <VideoPlayer
          isModal={true}
          isOpen={true}
          scenes={lesson.scenes as VideoScene[]}
          title={lesson.title}
          language={language}
          onClose={() => setIsVideoModalOpen(false)}
        />
      )}
    </div>
  );
};
