import React, { useState, useEffect, useRef } from 'react';
import { MathView } from './MathView';
import { DocumentStructure } from '../services/api';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  X,
  Sparkles,
  CheckCircle2,
  Code2,
  Film,
  Layers,
  Sliders,
  Eye,
  Table as TableIcon,
  ArrowRight,
  Cpu
} from 'lucide-react';

export interface VideoScene {
  id: string;
  scene_index: number;
  title: string;
  script: string;
  visual_plan: {
    badge?: string;
    title?: string;
    subtitle?: string;
    bullets?: string[];
    code_snippet?: string;
    latex?: string;
    concepts?: string[];
    accent_color?: string;
    ai_image_url?: string | null;
  };
  duration_seconds?: number;
}

interface VideoPlayerProps {
  scenes: VideoScene[];
  title?: string;
  language?: string;
  isOpen?: boolean;
  onClose?: () => void;
  isModal?: boolean;
  documentStructure?: DocumentStructure | null;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  scenes,
  title = 'AI Multimodal Video Explanation',
  language = 'en',
  isOpen = true,
  onClose,
  isModal = false,
  documentStructure = null,
}) => {
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<any>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const activeScene = scenes[currentIdx] || scenes[0];

  // Stop any active speech synthesis
  const stopSpeech = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
  };

  // Speak the script of the current scene using Web Speech API
  const speakCurrentScene = () => {
    if (!('speechSynthesis' in window) || isMuted || !activeScene) return;

    stopSpeech();

    const textToSpeak = activeScene.script;
    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utteranceRef.current = utterance;

    // Configure language voice
    const langCode = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
    utterance.lang = langCode;
    utterance.rate = speechRate;
    utterance.pitch = 1.0;

    // Pick appropriate voice if available
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice = voices.find(
      (v) => v.lang.startsWith(langCode.slice(0, 2)) || v.lang.includes(langCode)
    );
    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    utterance.onstart = () => {
      setIsSpeaking(true);
      setProgress(0);
      // Progress ticker
      const approxDurationMs = Math.max(8000, (textToSpeak.split(' ').length / (2.5 * speechRate)) * 1000);
      const startTime = Date.now();
      timerRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const pct = Math.min(100, (elapsed / approxDurationMs) * 100);
        setProgress(pct);
      }, 100);
    };

    utterance.onend = () => {
      setIsSpeaking(false);
      setProgress(100);
      if (timerRef.current) clearInterval(timerRef.current);

      // Auto-advance to next scene if more exist
      if (currentIdx < scenes.length - 1) {
        setTimeout(() => {
          setCurrentIdx((prev) => prev + 1);
        }, 800);
      } else {
        setIsPlaying(false);
      }
    };

    utterance.onerror = () => {
      setIsSpeaking(false);
      if (timerRef.current) clearInterval(timerRef.current);
    };

    window.speechSynthesis.speak(utterance);
  };

  // Handle play / pause toggle
  useEffect(() => {
    if (isPlaying) {
      speakCurrentScene();
    } else {
      stopSpeech();
    }
    return () => {
      stopSpeech();
    };
  }, [isPlaying, currentIdx, isMuted, speechRate]);

  // Clean up when component unmounts or modal closes
  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, []);

  const handleNext = () => {
    if (currentIdx < scenes.length - 1) {
      setCurrentIdx((prev) => prev + 1);
      setProgress(0);
    }
  };

  const handlePrev = () => {
    if (currentIdx > 0) {
      setCurrentIdx((prev) => prev - 1);
      setProgress(0);
    }
  };

  const handleReplay = () => {
    stopSpeech();
    setProgress(0);
    if (isPlaying) {
      speakCurrentScene();
    } else {
      setIsPlaying(true);
    }
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  if (isModal && !isOpen) return null;

  const playerContent = (
    <div
      ref={containerRef}
      className={`bg-slate-950 text-white rounded-2xl overflow-hidden shadow-2xl border border-slate-800 flex flex-col justify-between ${
        isFullscreen ? 'w-screen h-screen rounded-none' : 'w-full'
      }`}
    >
      {/* Top Video Header */}
      <div className="p-4 bg-slate-900/90 backdrop-blur-md border-b border-slate-800/80 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
            <Film className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-100 tracking-tight leading-none">{title}</h3>
            <span className="text-[11px] text-indigo-400 font-semibold">
              Scene {currentIdx + 1} of {scenes.length}: {activeScene?.title}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Virtual Teacher Avatar Animation */}
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800/90 border border-slate-700/80 text-xs">
            <div className="relative">
              <div
                className={`w-5 h-5 rounded-full bg-gradient-to-tr from-indigo-500 to-violet-500 flex items-center justify-center text-[10px] font-bold ${
                  isSpeaking ? 'ring-2 ring-indigo-400 ring-offset-1 ring-offset-slate-900' : ''
                }`}
              >
                AI
              </div>
              {isSpeaking && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              )}
            </div>
            <span className="text-[11px] font-semibold text-slate-300">
              {isSpeaking ? 'Teacher Speaking...' : 'AI Teacher'}
            </span>
          </div>

          <button
            onClick={toggleFullscreen}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {isModal && onClose && (
            <button
              onClick={() => {
                stopSpeech();
                onClose();
              }}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              title="Close Player"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Animated Visual & Practical Presentation Canvas */}
      <div className="relative min-h-[420px] md:min-h-[480px] flex flex-col justify-between p-5 md:p-7 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 overflow-hidden">
        {/* Dynamic Background Glow */}
        <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Interactive Visual Step Flow Bar (Replaces plain text reading) */}
        <div className="flex flex-wrap items-center justify-between gap-3 z-10 mb-4 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 overflow-x-auto py-1">
            {scenes.map((sc, idx) => {
              const isCurrent = idx === currentIdx;
              const isDone = idx < currentIdx;
              return (
                <React.Fragment key={sc.id || idx}>
                  <button
                    onClick={() => {
                      stopSpeech();
                      setCurrentIdx(idx);
                      setProgress(0);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                      isCurrent
                        ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow-md shadow-cyan-500/20 ring-1 ring-white/30'
                        : isDone
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-white/5 text-slate-400 border border-white/10 hover:text-white'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-black/25 flex items-center justify-center text-[10px]">
                      {idx + 1}
                    </span>
                    <span className="truncate max-w-[110px]">{sc.visual_plan?.badge || sc.title}</span>
                  </button>
                  {idx < scenes.length - 1 && (
                    <ArrowRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  )}
                </React.Fragment>
              );
            })}
          </div>
          <span className="text-[11px] text-cyan-300 font-semibold flex items-center gap-1.5 shrink-0">
            <Cpu className="w-3.5 h-3.5" />
            <span>Visual Practical Mode</span>
          </span>
        </div>

        {/* 2-Column Practical Visual Stage: Left = Realistic AI Visual (only if needed), Right = Animated Step Walkthrough */}
        {(() => {
          const pages = documentStructure?.pages || [];
          const contentPages = pages.filter((p) => p.extraction_status !== 'SKIPPED_NON_CONTENT');
          const activePages = contentPages.length > 0 ? contentPages : pages;
          const matchedPage = activePages[currentIdx % Math.max(1, activePages.length)] || activePages[0];
          const pageTable = matchedPage?.assets?.find((a) => a.asset_type === 'table');
          const pageEq = matchedPage?.equations?.[0];
          const aiImageUrl = activeScene?.visual_plan?.ai_image_url || null;
          const hasLeftVisual = Boolean(aiImageUrl || (pageTable && pageTable.metadata?.headers) || pageEq);

          const bullets = activeScene?.visual_plan?.bullets || [];
          const activeStepIdx = Math.min(
            Math.max(0, bullets.length - 1),
            Math.floor((progress / 100) * Math.max(1, bullets.length))
          );

          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 my-auto z-10 items-stretch">
              {/* Left Visual Canvas: Only shown when AI determines a realistic visual, table, or equation helps */}
              {hasLeftVisual && (
                <div className="lg:col-span-6 bg-slate-950/75 rounded-2xl border border-white/12 p-4 flex flex-col justify-between relative overflow-hidden">
                  <div className="flex items-center justify-between mb-2.5 text-[11px]">
                    <span className="font-bold text-cyan-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {pageTable && pageTable.metadata?.headers && currentIdx % 2 === 1
                          ? 'Interactive Data Table Analysis'
                          : 'AI Concept Visualization'}
                      </span>
                    </span>
                    {isSpeaking && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold animate-pulse">
                        Live Sync
                      </span>
                    )}
                  </div>

                  {pageTable && pageTable.metadata?.headers && currentIdx % 2 === 1 ? (
                    <div className="bg-slate-900/90 rounded-xl border border-cyan-500/30 p-3 overflow-x-auto max-h-[260px]">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-cyan-300 uppercase mb-2">
                        <TableIcon className="w-3.5 h-3.5" />
                        <span>Structured Table Breakdown</span>
                      </div>
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead>
                          <tr className="border-b border-white/15 text-cyan-200">
                            {pageTable.metadata.headers.map((h: string, i: number) => (
                              <th key={i} className="px-2 py-1.5 font-bold">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10 text-slate-200">
                          {(pageTable.metadata.rows || []).slice(0, 6).map((row: string[], rIdx: number) => (
                            <tr
                              key={rIdx}
                              className={
                                isSpeaking && rIdx === activeStepIdx % Math.max(1, (pageTable.metadata?.rows || []).length)
                                  ? 'bg-cyan-500/20 text-white font-semibold'
                                  : ''
                              }
                            >
                              {row.map((cell: string, cIdx: number) => (
                                <td key={cIdx} className="px-2 py-1.5">{cell}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : aiImageUrl ? (
                    <div className="relative flex-1 flex items-center justify-center bg-slate-900/60 rounded-xl overflow-hidden border border-white/10 min-h-[220px] max-h-[270px]">
                      <img
                        src={aiImageUrl}
                        alt={activeScene?.visual_plan?.title || 'AI Educational Illustration'}
                        className="w-full h-full max-h-[265px] object-cover rounded-lg transition-transform duration-700"
                      />
                      {isSpeaking && (
                        <div className="absolute bottom-3 left-3 right-3 px-3 py-2 rounded-xl bg-slate-950/80 backdrop-blur-md border border-cyan-400/30 text-[11px] text-cyan-200 font-semibold flex items-center justify-between">
                          <span>Step {activeStepIdx + 1}: {bullets[activeStepIdx] || activeScene?.title}</span>
                          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                        </div>
                      )}
                    </div>
                  ) : null}

                  {pageEq && (
                    <div className="mt-2.5 py-2 px-3 bg-indigo-950/70 rounded-xl border border-indigo-400/30 flex items-center justify-between">
                      <span className="text-[10px] font-bold text-indigo-300 uppercase">Verified Equation</span>
                      <MathView math={pageEq.latex} block={false} className="text-sm text-white" />
                    </div>
                  )}
                </div>
              )}

              {/* Right Visual Canvas: Practical Step-by-Step Visual Walkthrough (expands full width if no image needed) */}
              <div className={`${hasLeftVisual ? 'lg:col-span-6' : 'lg:col-span-12 max-w-3xl mx-auto w-full'} flex flex-col justify-between space-y-3`}>
                <div>
                  <h2 className="text-xl md:text-2xl font-extrabold text-white tracking-tight leading-snug">
                    {activeScene?.visual_plan?.title || activeScene?.title}
                  </h2>
                  {activeScene?.visual_plan?.subtitle && (
                    <p className="text-xs font-semibold text-cyan-300 mt-1">
                      {activeScene.visual_plan.subtitle}
                    </p>
                  )}
                </div>

                {/* Practical Code / Execution Walkthrough */}
                {activeScene?.visual_plan?.code_snippet && (
                  <div className="bg-slate-950/90 rounded-xl p-3.5 text-left border border-cyan-500/25 shadow-xl overflow-x-auto">
                    <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-white/10 text-[10px] text-cyan-300 font-mono">
                      <span className="flex items-center gap-1">
                        <Code2 className="w-3.5 h-3.5" />
                        <span>Practical Execution Walkthrough</span>
                      </span>
                      <span>Live Demo</span>
                    </div>
                    <pre className="font-mono text-[11px] text-emerald-300 leading-relaxed overflow-x-auto whitespace-pre-wrap">
                      {activeScene.visual_plan.code_snippet}
                    </pre>
                  </div>
                )}

                {/* Math KaTeX Plan */}
                {activeScene?.visual_plan?.latex && (
                  <div className="py-3 px-4 bg-slate-950/80 rounded-xl border border-indigo-500/30 shadow-lg text-center">
                    <MathView math={activeScene.visual_plan.latex} block={true} className="text-lg text-indigo-200" />
                  </div>
                )}

                {/* Animated Sequential Visual Cards (Light up one-by-one during playback) */}
                {bullets.length > 0 && (
                  <div className="space-y-2">
                    {bullets.map((bullet: string, bIdx: number) => {
                      const isActiveStep = isPlaying && bIdx === activeStepIdx;
                      return (
                        <div
                          key={bIdx}
                          className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs transition-all duration-300 ${
                            isActiveStep
                              ? 'bg-cyan-500/15 border-cyan-400/60 text-white shadow-md shadow-cyan-500/15 scale-[1.01]'
                              : 'bg-white/5 border-white/10 text-slate-300'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-lg flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 ${
                              isActiveStep
                                ? 'bg-cyan-400 text-slate-950'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {bIdx + 1}
                          </div>
                          <span className="leading-snug font-medium">{bullet}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Compact Live Voice Subtitles Strip */}
        <div className="z-10 mt-4 bg-slate-950/80 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/10 flex items-center gap-3">
          <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 text-[10px] font-bold uppercase shrink-0">
            Voice Sync
          </span>
          <p className="text-xs text-slate-200 leading-snug line-clamp-2">
            {activeScene?.script}
          </p>
        </div>
      </div>

      {/* Bottom Timeline & Controls Bar */}
      <div className="bg-slate-900/95 border-t border-slate-800 p-4 space-y-3">
        {/* Progress Ticker Bar */}
        <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
          <div
            className="bg-indigo-500 h-1.5 rounded-full transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Main Playback Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              disabled={currentIdx === 0}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Previous Scene"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="p-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-md shadow-indigo-600/30 transition-all cursor-pointer"
              title={isPlaying ? 'Pause Narration' : 'Play Video Lesson'}
            >
              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>
            <button
              onClick={handleNext}
              disabled={currentIdx >= scenes.length - 1}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Next Scene"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              onClick={handleReplay}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
              title="Replay Current Scene"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Scene Jump Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-md py-1">
            {scenes.map((s, idx) => (
              <button
                key={s.id || idx}
                onClick={() => {
                  stopSpeech();
                  setCurrentIdx(idx);
                  setProgress(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  currentIdx === idx
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-700'
                }`}
              >
                Scene {idx + 1}
              </button>
            ))}
          </div>

          {/* Audio & Speed Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsMuted(!isMuted)}
              className={`p-2 rounded-xl transition-colors ${
                isMuted ? 'bg-rose-500/20 text-rose-400' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
              }`}
              title={isMuted ? 'Unmute Audio' : 'Mute Voice Narration'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <select
              value={speechRate}
              onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
              className="bg-slate-800 text-slate-200 px-2 py-1.5 rounded-xl text-xs font-bold focus:outline-hidden cursor-pointer border border-slate-700"
              title="Playback Speed"
            >
              <option value="0.8">0.8x</option>
              <option value="1.0">1.0x</option>
              <option value="1.25">1.25x</option>
              <option value="1.5">1.5x</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
        <div className="max-w-4xl w-full">{playerContent}</div>
      </div>
    );
  }

  return playerContent;
};
