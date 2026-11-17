import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, DocumentItem, TutorResponse } from '../services/api';
import { MathView } from '../components/MathView';
import {
  MessageSquare,
  Sparkles,
  Send,
  Loader2,
  Globe,
  BookOpen,
  HelpCircle,
  FileText
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: any[];
  formula_breakdowns?: any[];
  suggested_followups?: string[];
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
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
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
        formula_breakdowns: res.formula_breakdowns,
        suggested_followups: res.suggested_followups,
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
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-50 flex items-center justify-center text-violet-600">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-slate-900 text-base">Multimodal AI Tutor</h1>
            <p className="text-xs text-slate-500">Source-grounded RAG retrieval across text, diagrams & formulas.</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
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
        </div>
      </div>

      {/* Chat Messages Screen */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-col h-[580px]">
        <div className="flex-1 p-6 overflow-y-auto space-y-5">
          {messages.length === 0 ? (
            <div className="py-20 text-center max-w-md mx-auto space-y-3">
              <div className="w-12 h-12 rounded-full bg-violet-50 flex items-center justify-center text-violet-600 mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Ask anything about this document</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                The tutor retrieves exact text passages and verified equations from your document to answer your questions.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {[
                  'What are the core physical laws defined here?',
                  'Explain the primary formulas and their SI units',
                  'Give me a step-by-step worked example',
                ].map((prompt, i) => (
                  <button
                    key={i}
                    onClick={() => handleSend(prompt)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-violet-50 hover:text-violet-700 text-slate-600 text-[11px] font-semibold transition-all"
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
                  <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center text-violet-700 font-bold text-xs shrink-0 mt-1">
                    AI
                  </div>
                )}
                <div
                  className={`max-w-2xl rounded-2xl p-4 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-xs'
                      : 'bg-slate-50 border border-slate-200/80 text-slate-800 rounded-bl-xs space-y-3'
                  }`}
                >
                  <div className="whitespace-pre-line">{m.content}</div>

                  {/* Citations Pills */}
                  {m.citations && m.citations.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/60 flex flex-wrap gap-2 items-center">
                      <span className="text-[10px] uppercase font-bold text-slate-500">Source Evidence:</span>
                      {m.citations.map((c: any, ci: number) => (
                        <span
                          key={ci}
                          className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-indigo-700 font-bold text-[10px]"
                        >
                          Page {c.page_number}
                        </span>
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
                          className="px-2.5 py-1 bg-white hover:bg-violet-50 text-slate-600 hover:text-violet-700 rounded-md border border-slate-200 text-[10px] font-semibold transition-all"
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
              <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center text-violet-700 font-bold text-xs shrink-0">
                AI
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs text-slate-500 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                <span>Retrieving document evidence & synthesizing response...</span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Bar */}
        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="p-4 border-t border-slate-100 flex gap-2">
          <input
            type="text"
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            placeholder="Ask a question about this document..."
            className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden"
          />
          <button
            type="submit"
            disabled={isLoading || !inputQuery.trim() || !selectedDocId}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-xs shadow-indigo-200 flex items-center gap-1.5 transition-all"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
