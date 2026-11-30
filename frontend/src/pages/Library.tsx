import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, DocumentItem } from '../services/api';
import { UploadModal } from '../components/UploadModal';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from '../utils/i18n';
import {
  FolderOpen,
  UploadCloud,
  FileText,
  Trash2,
  RotateCcw,
  Sparkles,
  MessageSquare,
  Award,
  Eye,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Table as TableIcon,
  Search
} from 'lucide-react';

export const Library: React.FC = () => {
  const { user } = useAuth();
  const { t } = useTranslation(user?.preferred_language);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const fetchDocuments = async () => {
    try {
      setIsLoading(true);
      const docs = await api.getDocuments();
      setDocuments(docs);
    } catch (err) {
      console.error('Failed to load documents:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
    const interval = setInterval(async () => {
      try {
        const docs = await api.getDocuments();
        setDocuments(docs);
      } catch (_) {}
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to permanently delete "${name}"?`)) {
      try {
        await api.deleteDocument(id);
        setDocuments((prev) => prev.filter((d) => d.id !== id));
      } catch (err: any) {
        alert(err.message || 'Failed to delete document.');
      }
    }
  };

  const handleRetry = async (id: string) => {
    try {
      setRetryingId(id);
      await api.retryDocument(id);
      await fetchDocuments();
    } catch (err: any) {
      alert(err.message || 'Failed to retry document processing.');
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Search */}
      <div className="glass-panel p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">{t('library_title')}</h1>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            {t('library_subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('search_docs')}
              className="pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500 w-56"
            />
          </div>
          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="px-5 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-2 transition-all cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            <span>{t('btn_upload')}</span>
          </button>
        </div>
      </div>

      {/* Documents Grid / Empty State */}
      {isLoading && documents.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mb-3" />
          <p className="text-xs font-semibold">Loading document library...</p>
        </div>
      ) : documents.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center max-w-lg mx-auto shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 mx-auto mb-4 shadow-2xs">
            <FolderOpen className="w-7 h-7" />
          </div>
          <h3 className="font-extrabold text-slate-900 text-base">Your Library is Empty</h3>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            Upload your physics, chemistry, mathematics, or computer science notes (PDF, PPTX, DOCX) to generate
            interactive visual lessons, extracted tables, formulas, and assessments.
          </p>
          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="mt-6 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm shadow-indigo-200 inline-flex items-center gap-2 transition-all cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Upload Your First File</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {documents
            .filter((d) => d.filename.toLowerCase().includes(searchQuery.toLowerCase()))
            .map((doc) => {
            const isReady = doc.processing_status === 'READY';
            const isFailed = doc.processing_status === 'FAILED';
            const isProcessing = !isReady && !isFailed;
            const quality = doc.quality_report_json || {};

            return (
              <div
                key={doc.id}
                className="glass-card glass-card-hover rounded-3xl p-6 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100/80 flex items-center justify-center text-indigo-600 shrink-0 shadow-2xs">
                      <FileText className="w-5 h-5" />
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 ${
                        isReady
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : isFailed
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-indigo-50 text-indigo-700 border border-indigo-200 animate-pulse'
                      }`}
                    >
                      {isReady && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {isFailed && <AlertCircle className="w-3.5 h-3.5" />}
                      <span>{doc.processing_status}</span>
                    </span>
                  </div>

                  <h3 className="font-extrabold text-slate-900 text-sm line-clamp-2 leading-snug" title={doc.filename}>
                    {doc.filename}
                  </h3>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-500 font-medium">
                    <div className="flex items-center justify-between">
                      <span>Size:</span>
                      <span className="font-semibold text-slate-700">{(doc.file_size / (1024 * 1024)).toFixed(2)} MB</span>
                    </div>
                    {isReady && (
                      <>
                        <div className="flex items-center justify-between">
                          <span>Total Pages:</span>
                          <span className="font-semibold text-slate-700">{doc.total_pages}</span>
                        </div>
                        {quality.total_tables_detected ? (
                          <div className="flex items-center justify-between">
                            <span>Tables Extracted:</span>
                            <span className="font-bold text-indigo-700 flex items-center gap-1">
                              <TableIcon className="w-3 h-3" />
                              {quality.total_tables_detected}
                            </span>
                          </div>
                        ) : null}
                        <div className="flex items-center justify-between">
                          <span>Formulas Detected:</span>
                          <span className="font-semibold text-violet-700">
                            {quality.total_equations_detected || 0}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Visual Assets:</span>
                          <span className="font-semibold text-slate-700">
                            {quality.total_assets_extracted || 0}
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  {isFailed && doc.error_message && (
                    <div className="mt-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
                      {doc.error_message}
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 space-y-2">
                  {isReady ? (
                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        to={`/viewer?id=${doc.id}`}
                        className="px-2.5 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl text-center flex items-center justify-center gap-1.5 border border-slate-200/80 shadow-2xs transition-all"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Viewer</span>
                      </Link>
                      <Link
                        to={`/studio?id=${doc.id}`}
                        className="px-2.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-xl text-center flex items-center justify-center gap-1.5 border border-indigo-200/80 shadow-2xs transition-all"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Studio</span>
                      </Link>
                      <Link
                        to={`/tutor?id=${doc.id}`}
                        className="px-2.5 py-2 bg-violet-50 hover:bg-violet-100 text-violet-700 font-bold text-xs rounded-xl text-center flex items-center justify-center gap-1.5 border border-violet-200/80 shadow-2xs transition-all"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Tutor</span>
                      </Link>
                      <Link
                        to={`/quizzes?id=${doc.id}`}
                        className="px-2.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs rounded-xl text-center flex items-center justify-center gap-1.5 border border-emerald-200/80 shadow-2xs transition-all"
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>Quiz</span>
                      </Link>
                    </div>
                  ) : isFailed ? (
                    <button
                      onClick={() => handleRetry(doc.id)}
                      disabled={retryingId === doc.id}
                      className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{retryingId === doc.id ? 'Retrying...' : 'Retry Processing'}</span>
                    </button>
                  ) : (
                    <div className="text-center py-2 px-3 bg-indigo-50/70 border border-indigo-100 rounded-xl text-xs text-indigo-700 font-semibold flex items-center justify-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-indigo-600" />
                      <span>{doc.processing_status}: Ingesting & Analyzing...</span>
                    </div>
                  )}

                  <div className="flex justify-end pt-2">
                    <button
                      onClick={() => handleDelete(doc.id, doc.filename)}
                      className="text-xs text-slate-400 hover:text-rose-600 flex items-center gap-1 font-semibold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Modal */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onUploadSuccess={fetchDocuments}
      />
    </div>
  );
};
