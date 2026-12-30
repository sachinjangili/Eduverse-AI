import React, { useEffect, useState, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, DocumentItem, TutorResponse } from '../services/api';
import { MathView } from '../components/MathView';
import { VideoPlayer, VideoScene } from '../components/VideoPlayer';
import {
  MessageSquare,
  Sparkles,
  Send,
  Loader2,
  Globe,
  BookOpen,
  HelpCircle,
  FileText,
  Film,
  Play,
  Cpu
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: TutorResponse['citations'];
  documentId?: string;
  evidenceCoverage?: number;
  formula_breakdowns?: any[];
  suggested_followups?: string[];
  video_scenes?: VideoScene[];
}

export const TutorChat: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>(searchParams.get('id') || '');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuery, setInputQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [language, setLanguage] = useState<string>('en');
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Video Player Modal State
  const [activeVideoModal, setActiveVideoModal] = useState<{
    isOpen: boolean;
    title: string;
    scenes: VideoScene[];
  } | null>(null);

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
    if (messages.length > 0 || isLoading) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading]);

  const handleSend = async (queryText?: string) => {
    const textToSend = queryText || inputQuery;
    if (!textToSend.trim() || !selectedDocId) return;

    const userMsg: ChatMessage = {
      id: String(Date.now()),
      role: 'user',
      content: textToSend.trim(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!queryText) setInputQuery('');
    setIsLoading(true);

    try {
      const res = await api.askTutor({
        document_id: selectedDocId,
        question: textToSend.trim(),
        language,
        explanation_style: 'balanced',
      });

      const asstMsg: ChatMessage = {
        id: String(Date.now() + 1),
        role: 'assistant',
        content: res.answer,
        citations: res.citations,
        documentId: selectedDocId,
        evidenceCoverage: res.confidence,
        formula_breakdowns: res.formula_breakdowns,
        suggested_followups: res.suggested_followups,
        video_scenes: res.video_scenes as VideoScene[] | undefined,
      };

      setMessages((prev) => [...prev, asstMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          role: 'assistant',
          content: err.message || 'Error retrieving grounded response from tutor.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <div className="glass-panel p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-50 border border-violet-200/80 flex items-center justify-center text-violet-600 shadow-2xs">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-extrabold text-slate-900 text-lg tracking-tight">
              Multimodal AI Tutor & Video Classroom
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              Document excerpts, clearly labeled study explanations and narrated video lessons
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden max-w-xs truncate shadow-2xs cursor-pointer"
          >
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.filename}
              </option>
            ))}
          </select>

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
        </div>
      </div>

      {/* Chat Messages Screen */}
      <div className="glass-card rounded-3xl shadow-sm flex flex-col h-[calc(100vh-14rem)] min-h-[460px] overflow-hidden">
        <div className="flex-1 p-6 overflow-y-auto space-y-6">
          {messages.length === 0 ? (
            <div className="py-16 text-center max-w-xl mx-auto space-y-5">
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-violet-600 via-indigo-600 to-indigo-700 flex items-center justify-center text-white mx-auto shadow-lg shadow-violet-200">
                <Sparkles className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-lg">Ask Anything & Watch Video Explanations</h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed font-normal">
                  Ask questions about your uploaded material. The tutor shows relevant source pages, separates supplementary study context, and acknowledges when evidence is insufficient.
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {[
                  'What is SQL and what are Relational Joins?',
                  'Explain Primary Key vs Foreign Key with examples',
                  'Explain GROUP BY and HAVING clause execution order',
                  'Generate a video explanation of Database Transactions (ACID)',
                ].map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => handleSend(prompt)}
                    className="px-4 py-2.5 rounded-xl bg-white hover:bg-violet-50 hover:text-violet-700 border border-slate-200/90 hover:border-violet-300 text-slate-700 text-xs font-semibold shadow-2xs transition-all text-left cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-white font-extrabold text-xs shrink-0 mt-1 shadow-xs">
                    AI
                  </div>
                )}
                <div
                  className={`max-w-2xl rounded-3xl p-5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-br-xs shadow-md shadow-indigo-100 font-medium'
                      : 'bg-white border border-slate-200/90 text-slate-800 rounded-bl-xs space-y-4 shadow-xs'
                  }`}
                >
                  {m.role === 'assistant' && m.evidenceCoverage !== undefined && (
                    <div className="flex items-center gap-2" role="status">
                      <span className={`rounded-full px-3 py-1 text-[10px] font-bold ${m.evidenceCoverage === 0 ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}`}>
                        {m.evidenceCoverage === 0 ? 'Insufficient source evidence' : 'Source evidence retrieved'}
                      </span>
                      {m.evidenceCoverage > 0 && <span className="text-[10px] text-slate-500" title="Query-term coverage, not a calibrated accuracy score">Lexical match {Math.round(m.evidenceCoverage * 100)}%</span>}
                    </div>
                  )}
                  <div className="whitespace-pre-line leading-relaxed font-sans">{m.content}</div>

                  {/* Watch Video Explanation Action Pill */}
                  {m.video_scenes && m.video_scenes.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveVideoModal({
                            isOpen: true,
                            title: 'AI Teacher Video Lesson',
                            scenes: m.video_scenes!,
                          })
                        }
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-xl text-xs font-bold shadow-xs shadow-indigo-200 transition-all cursor-pointer"
                      >
                        <Film className="w-4 h-4 text-amber-300 animate-pulse" />
                        <span>Watch Video Explanation (4 Scenes • Voice Narration)</span>
                      </button>
                      <span className="text-[10px] text-slate-400 font-semibold hidden sm:inline">
                        Full-screen interactive canvas
                      </span>
                    </div>
                  )}

                  {/* Citations Pills */}
                  {m.citations && m.citations.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2 items-center">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Source Evidence:</span>
                      {m.citations.map((c, ci) => (
                        <Link
                          key={ci}
                          to={`/viewer?id=${encodeURIComponent(m.documentId || selectedDocId)}&page=${c.page_number}`}
                          title={c.snippet}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 focus:outline-indigo-500 font-bold text-[10px] shadow-2xs"
                        >
                          Open page {c.page_number}
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* Suggested Follow-ups */}
                  {m.suggested_followups && m.suggested_followups.length > 0 && (
                    <div className="pt-2 flex flex-wrap gap-1.5">
                      {m.suggested_followups.map((s: string, si: number) => (
                        <button
                          key={si}
                          onClick={() => handleSend(s)}
                          className="px-3 py-1.5 bg-slate-50 hover:bg-violet-50 text-slate-600 hover:text-violet-700 rounded-lg border border-slate-200 text-[10px] font-semibold transition-all text-left cursor-pointer"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {isLoading && (
            <div className="flex gap-3 justify-start">
              <div className="w-9 h-9 rounded-xl bg-violet-100 flex items-center justify-center text-violet-700 font-extrabold text-xs shrink-0 animate-pulse">
                AI
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 text-xs text-slate-600 flex items-center gap-3 shadow-xs">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                <span className="font-medium">Retrieving source evidence, synthesizing in-depth breakdown & generating video lesson...</span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Bar */}
        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="p-4 border-t border-slate-100 bg-white/70 backdrop-blur-sm flex gap-2.5">
          <input
            type="text"
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            placeholder="Ask a conceptual or technical question, or request a video explanation..."
            className="flex-1 px-4 py-3 bg-slate-50/90 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all shadow-2xs"
          />
          <button
            type="submit"
            disabled={isLoading || !inputQuery.trim() || !selectedDocId}
            className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-40 text-white rounded-2xl text-xs font-bold shadow-sm shadow-indigo-200 flex items-center gap-2 transition-all cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Ask Tutor</span>
          </button>
        </form>
      </div>

      {/* Video Player Modal */}
      {activeVideoModal?.isOpen && (
        <VideoPlayer
          isModal={true}
          isOpen={true}
          scenes={activeVideoModal.scenes}
          title={activeVideoModal.title}
          language={language}
          onClose={() => setActiveVideoModal(null)}
        />
      )}
    </div>
  );
};
