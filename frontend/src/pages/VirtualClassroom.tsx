import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, LessonData, DocumentItem, DocumentStructure } from '../services/api';
import { VideoPlayer, VideoScene } from '../components/VideoPlayer';
import {
  Video,
  Sparkles,
  MessageSquare,
  Send,
  Loader2,
  Eye
} from 'lucide-react';

export const VirtualClassroom: React.FC = () => {
  const [searchParams] = useSearchParams();
  const lessonId = searchParams.get('id');
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [docStructure, setDocStructure] = useState<DocumentStructure | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [isCreatingLesson, setIsCreatingLesson] = useState<boolean>(false);

  const [tutorQuery, setTutorQuery] = useState<string>('');
  const [tutorChat, setTutorChat] = useState<Array<{ role: 'user' | 'tutor'; text: string }>>([]);
  const [isAsking, setIsAsking] = useState<boolean>(false);

  useEffect(() => {
    async function loadLessonOrDocs() {
      try {
        setIsLoading(true);
        const docs = await api.getDocuments();
        const ready = docs.filter((d) => d.processing_status === 'READY');
        setDocuments(ready);

        if (lessonId) {
          const lsn = await api.getLesson(lessonId);
          setLesson(lsn);
          setSelectedDocId(lsn.document_id);
          const struct = await api.getDocumentStructure(lsn.document_id);
          setDocStructure(struct);
        } else if (ready.length > 0) {
          setSelectedDocId(ready[0].id);
          setIsCreatingLesson(true);
          const [lsn, struct] = await Promise.all([
            api.createLesson({
              document_id: ready[0].id,
              language: 'en',
              level: 'Intermediate',
            }),
            api.getDocumentStructure(ready[0].id),
          ]);
          setLesson(lsn);
          setDocStructure(struct);
        }
      } catch (err) {
        console.error('Failed to load classroom lesson:', err);
      } finally {
        setIsLoading(false);
        setIsCreatingLesson(false);
      }
    }
    loadLessonOrDocs();
  }, [lessonId]);

  const handleDocumentChange = async (docId: string) => {
    if (!docId) return;
    setSelectedDocId(docId);
    setIsCreatingLesson(true);
    try {
      const [lsn, struct] = await Promise.all([
        api.createLesson({
          document_id: docId,
          language: lesson?.language || 'en',
          level: 'Intermediate',
        }),
        api.getDocumentStructure(docId),
      ]);
      setLesson(lsn);
      setDocStructure(struct);
    } catch (err) {
      console.error('Failed to switch document in classroom:', err);
    } finally {
      setIsCreatingLesson(false);
    }
  };

  const cleanText = (txt: string) =>
    txt.replace(/^#{1,6}\s*/gm, '').replace(/\*\*/g, '').replace(/__/g, '');

  const handleAskTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tutorQuery.trim() || !lesson) return;

    const query = tutorQuery.trim();
    setTutorChat((prev) => [...prev, { role: 'user', text: query }]);
    setTutorQuery('');
    setIsAsking(true);

    try {
      const res = await api.askTutor({
        document_id: lesson.document_id,
        question: query,
        language: lesson.language || 'en',
      });
      setTutorChat((prev) => [...prev, { role: 'tutor', text: cleanText(res.answer) }]);
    } catch (err: any) {
      setTutorChat((prev) => [
        ...prev,
        { role: 'tutor', text: err.message || 'Unable to connect to tutor.' },
      ]);
    } finally {
      setIsAsking(false);
    }
  };

  if (isLoading || isCreatingLesson) {
    return (
      <div className="py-24 text-center glass-card rounded-3xl p-12">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-3" />
        <p className="text-xs font-bold text-slate-700">
          Building visual practical classroom from your uploaded PDF...
        </p>
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="glass-card p-12 text-center rounded-3xl max-w-lg mx-auto">
        <Video className="w-10 h-10 text-indigo-600 mx-auto mb-3" />
        <h3 className="font-bold text-slate-900 text-base">Virtual Classroom</h3>
        <p className="text-xs text-slate-500 mt-1">
          Please upload a PDF document first to launch the visual classroom.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Classroom Title */}
      <div className="glass-panel p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-md">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-slate-900 tracking-tight">{lesson.title}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-200">
                Visual PDF Mode
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Practical visual walkthrough grounded directly in your uploaded PDF pages, tables, and equations.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {documents.length > 0 && (
            <select
              value={selectedDocId}
              onChange={(e) => handleDocumentChange(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden cursor-pointer max-w-xs truncate"
            >
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.filename}
                </option>
              ))}
            </select>
          )}
          <span className="px-3 py-2 bg-indigo-50 text-indigo-700 rounded-xl text-xs font-bold border border-indigo-200 shrink-0">
            {lesson.scenes.length} Visual Scenes
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Visual Practical Player */}
        <div className="lg:col-span-8">
          <VideoPlayer
            scenes={lesson.scenes as VideoScene[]}
            title={lesson.title}
            language={lesson.language}
            isModal={false}
            documentStructure={docStructure}
          />
        </div>

        {/* Right: Live Ask-Teacher Panel */}
        <div className="lg:col-span-4 glass-card rounded-2xl flex flex-col h-[580px]">
          <div className="p-4 border-b border-slate-100 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-indigo-600" />
            <div>
              <h3 className="font-bold text-slate-900 text-xs">Ask Virtual Teacher</h3>
              <p className="text-[10px] text-slate-400">Instant formal answers while visual lesson plays</p>
            </div>
          </div>

          <div className="flex-1 p-4 overflow-y-auto space-y-3">
            {tutorChat.length === 0 ? (
              <div className="text-center py-16 text-slate-400 text-xs space-y-2">
                <Sparkles className="w-6 h-6 text-indigo-400 mx-auto" />
                <p className="font-semibold text-slate-600">Have questions about this visual?</p>
                <p className="text-[11px] text-slate-400">Ask the virtual teacher for real-time clarification.</p>
              </div>
            ) : (
              tutorChat.map((msg, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-xl text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white ml-6 shadow-xs'
                      : 'bg-slate-50 border border-slate-200 text-slate-800 mr-4 whitespace-pre-line'
                  }`}
                >
                  {msg.text}
                </div>
              ))
            )}
            {isAsking && (
              <div className="text-center py-2 text-xs text-indigo-600 flex items-center justify-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Teacher is replying...</span>
              </div>
            )}
          </div>

          <form onSubmit={handleAskTeacher} className="p-3 border-t border-slate-100 flex gap-2">
            <input
              type="text"
              value={tutorQuery}
              onChange={(e) => setTutorQuery(e.target.value)}
              placeholder="Ask about this visual or concept..."
              className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={isAsking || !tutorQuery.trim()}
              className="p-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
