import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, LessonData, TutorResponse } from '../services/api';
import { MathView } from '../components/MathView';
import {
  Video,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Volume2,
  Sparkles,
  MessageSquare,
  Send,
  Loader2,
  CheckCircle2
} from 'lucide-react';

export const VirtualClassroom: React.FC = () => {
  const [searchParams] = useSearchParams();
  const lessonId = searchParams.get('id');
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [currentSceneIdx, setCurrentSceneIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Ask Teacher side-panel
  const [tutorQuery, setTutorQuery] = useState<string>('');
  const [tutorChat, setTutorChat] = useState<Array<{ role: 'user' | 'tutor'; text: string }>>([]);
  const [isAsking, setIsAsking] = useState<boolean>(false);

  useEffect(() => {
    async function loadLesson() {
      if (!lessonId) {
        setIsLoading(false);
        return;
      }
      try {
        setIsLoading(true);
        const lsn = await api.getLesson(lessonId);
        setLesson(lsn);
      } catch (err) {
        console.error('Failed to load lesson:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadLesson();
  }, [lessonId]);

  const activeScene = lesson?.scenes[currentSceneIdx];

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
      setTutorChat((prev) => [...prev, { role: 'tutor', text: res.answer }]);
    } catch (err: any) {
      setTutorChat((prev) => [
        ...prev,
        { role: 'tutor', text: err.message || 'Unable to connect to tutor.' },
      ]);
    } finally {
      setIsAsking(false);
    }
  };

  if (!lessonId || !lesson) {
    return (
      <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
        <Video className="w-10 h-10 text-indigo-600 mx-auto mb-3" />
        <h3 className="font-bold text-slate-900 text-base">Virtual Classroom</h3>
        <p className="text-xs text-slate-500 mt-1">Please open a lesson from the Learning Studio or Library.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Classroom Title */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-bold text-violet-600 uppercase tracking-wider">
            Interactive Classroom • Virtual Teacher
          </span>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">{lesson.title}</h1>
        </div>
        <span className="px-3 py-1 bg-violet-50 text-violet-700 rounded-full text-xs font-bold border border-violet-200">
          Scene {currentSceneIdx + 1} of {lesson.scenes.length}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Player Screen */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-slate-900 rounded-2xl p-8 min-h-[420px] shadow-xl text-white flex flex-col justify-between border border-slate-800 relative overflow-hidden">
            {/* Slide Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {activeScene?.title}
                </span>
              </div>
              <span className="text-xs text-slate-400 font-mono">1080p HD • Canvas</span>
            </div>

            {/* Slide Dynamic Center Visual */}
            <div className="my-auto py-8 text-center space-y-4">
              <div className="inline-block px-4 py-1.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-xs font-bold">
                Eduverse Teacher Visual
              </div>
              <h2 className="text-2xl font-black text-slate-100 max-w-xl mx-auto leading-tight">
                {activeScene?.title}
              </h2>

              {activeScene?.visual_plan?.latex ? (
                <div className="py-4 bg-slate-800/80 rounded-xl max-w-md mx-auto border border-slate-700">
                  <MathView math={activeScene.visual_plan.latex} block={true} className="text-xl text-indigo-300" />
                </div>
              ) : activeScene?.visual_plan?.concepts ? (
                <div className="flex flex-wrap justify-center gap-2 max-w-md mx-auto">
                  {activeScene.visual_plan.concepts.map((c: string, i: number) => (
                    <span
                      key={i}
                      className="px-3 py-1 bg-slate-800 text-slate-200 rounded-lg text-xs font-semibold border border-slate-700"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Structured pedagogical breakdown connecting source text with visual anchors.
                </p>
              )}
            </div>

            {/* Subtitles & Captions Bar */}
            <div className="bg-slate-950/80 backdrop-blur-md p-4 rounded-xl border border-slate-800 text-xs text-indigo-200 leading-relaxed text-center">
              <span className="font-bold text-white mr-1.5">Teacher Narration:</span>
              "{activeScene?.script}"
            </div>
          </div>

          {/* Timeline & Controls */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentSceneIdx((i) => Math.max(0, i - 1))}
                disabled={currentSceneIdx === 0}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsPlaying((p) => !p)}
                className="p-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-xs shadow-indigo-200"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setCurrentSceneIdx((i) => Math.min(lesson.scenes.length - 1, i + 1))}
                disabled={currentSceneIdx >= lesson.scenes.length - 1}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            {/* Scene Dots */}
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {lesson.scenes.map((s, idx) => (
                <button
                  key={s.id}
                  onClick={() => setCurrentSceneIdx(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    currentSceneIdx === idx
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Scene {idx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Live Ask-Teacher Panel */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-col h-[520px]">
          <div className="p-4 border-b border-slate-100 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-xs">Ask Virtual Teacher</h3>
          </div>

          <div className="flex-1 p-4 overflow-y-auto space-y-3">
            {tutorChat.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                Have questions about this scene? Ask the grounded AI teacher directly.
              </div>
            ) : (
              tutorChat.map((msg, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-xl text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white ml-6'
                      : 'bg-slate-100 text-slate-800 mr-6 whitespace-pre-line'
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
              placeholder="Ask about this concept..."
              className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden"
            />
            <button
              type="submit"
              disabled={isAsking || !tutorQuery.trim()}
              className="p-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
