import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api, DocumentItem } from '../services/api';
import { UploadCloud, X, FileText, CheckCircle2, AlertCircle, Loader2, Sparkles, Eye, ArrowRight } from 'lucide-react';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadSuccess: () => void;
}

const MAX_UPLOAD_SIZE_MB = 250;
const MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_SIZE_MB * 1024 * 1024;

export const UploadModal: React.FC<UploadModalProps> = ({ isOpen, onClose, onUploadSuccess }) => {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [completedDoc, setCompletedDoc] = useState<DocumentItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollIntervalRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      if (selected.size > MAX_UPLOAD_SIZE_BYTES) {
        setError(`File size exceeds the ${MAX_UPLOAD_SIZE_MB}MB maximum limit.`);
        return;
      }
      setFile(selected);
      setError(null);
      setCompletedDoc(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const selected = e.dataTransfer.files[0];
      if (selected.size > MAX_UPLOAD_SIZE_BYTES) {
        setError(`File size exceeds the ${MAX_UPLOAD_SIZE_MB}MB maximum limit.`);
        return;
      }
      setFile(selected);
      setError(null);
      setCompletedDoc(null);
    }
  };

  const pollDocumentStatus = (docId: string) => {
    let attempts = 0;
    pollIntervalRef.current = setInterval(async () => {
      attempts++;
      try {
        const doc = await api.getDocument(docId);
        if (doc.processing_status === 'READY') {
          clearInterval(pollIntervalRef.current);
          setIsUploading(false);
          setCompletedDoc(doc);
          onUploadSuccess();
        } else if (doc.processing_status === 'FAILED') {
          clearInterval(pollIntervalRef.current);
          setIsUploading(false);
          setError(doc.error_message || 'Document processing failed.');
          onUploadSuccess();
        } else if (doc.processing_status === 'EXTRACTING') {
          setStatusMessage('Extracting pages, handwriting, and visual assets...');
        } else if (doc.processing_status === 'ANALYZING') {
          setStatusMessage('Identifying syllabus units and knowledge concepts...');
        } else if (doc.processing_status === 'INDEXING') {
          setStatusMessage('Indexing multimodal chunks and search vectors...');
        }

        // If processing takes longer than 60s, stop polling in modal and notify user
        if (attempts > 40) {
          clearInterval(pollIntervalRef.current);
          setIsUploading(false);
          setCompletedDoc(doc);
          onUploadSuccess();
        }
      } catch (e) {
        console.error('Polling error:', e);
      }
    }, 1500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a file to upload.');
      return;
    }

    setIsUploading(true);
    setError(null);
    setCompletedDoc(null);
    setStatusMessage('Uploading educational material to sandbox...');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const uploadedDoc = await api.uploadDocument(formData);
      setStatusMessage('File uploaded! Starting multimodal extraction & analysis...');
      pollDocumentStatus(uploadedDoc.id);
    } catch (err: any) {
      setError(err.message || 'Upload failed. Please check file format.');
      setIsUploading(false);
    }
  };

  const handleModalClose = () => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
    }
    setFile(null);
    setIsUploading(false);
    setError(null);
    setCompletedDoc(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="glass-card rounded-3xl max-w-lg w-full p-6 lg:p-7 shadow-2xl border border-slate-100">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h3 className="font-extrabold text-slate-900 text-base">Upload Educational Material</h3>
            <p className="text-xs text-slate-500 font-medium">Multimodal ingestion parses text, tables, handwriting, formulas & diagrams.</p>
          </div>
          <button onClick={handleModalClose} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 cursor-pointer transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {completedDoc ? (
          <div className="mt-5 space-y-4 text-center py-4">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-2">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 text-base">Analysis Complete & Ready!</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                <span className="font-semibold text-slate-800">{completedDoc.filename}</span> has been processed into structured pages, formulas, and concepts.
              </p>
              {completedDoc.total_pages > 0 && (
                <div className="mt-3 inline-flex items-center gap-3 px-3 py-1 rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                  <span>{completedDoc.total_pages} Pages Rendered</span>
                  <span>•</span>
                  <span className="text-emerald-700">Multimodal Indexed</span>
                </div>
              )}
            </div>

            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <Link
                to={`/viewer?id=${completedDoc.id}`}
                onClick={handleModalClose}
                className="w-full sm:w-auto px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-indigo-200 inline-flex items-center justify-center gap-2 transition-all"
              >
                <Eye className="w-4 h-4" />
                <span>Open in Viewer</span>
              </Link>
              <Link
                to={`/studio?id=${completedDoc.id}`}
                onClick={handleModalClose}
                className="w-full sm:w-auto px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs rounded-xl inline-flex items-center justify-center gap-2 transition-all"
              >
                <Sparkles className="w-4 h-4" />
                <span>Learning Studio</span>
              </Link>
              <button
                type="button"
                onClick={handleModalClose}
                className="w-full sm:w-auto px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Dropzone */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => !isUploading && fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                isUploading
                  ? 'border-indigo-300 bg-indigo-50/20 cursor-wait'
                  : file
                  ? 'border-indigo-400 bg-indigo-50/40 cursor-pointer'
                  : 'border-slate-200 hover:border-indigo-400 hover:bg-slate-50 cursor-pointer'
              }`}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                disabled={isUploading}
                accept=".pdf,.docx,.pptx,.txt,.md,.png,.jpg,.jpeg,.xlsx"
                className="hidden"
              />
              {file ? (
                <div className="flex flex-col items-center">
                  <FileText className="w-10 h-10 text-indigo-600 mb-2" />
                  <p className="font-bold text-sm text-slate-800">{file.name}</p>
                  <p className="text-xs text-slate-500 mt-1">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                  {!isUploading && (
                    <span className="text-[11px] text-indigo-600 font-semibold mt-2 hover:underline">
                      Click to select a different file
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 mb-3">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <p className="font-bold text-sm text-slate-800">Drag & drop your educational document</p>
                  <p className="text-xs text-slate-500 mt-1">Supports PDF, PPTX, DOCX, TXT, Images, Spreadsheets (Max {MAX_UPLOAD_SIZE_MB}MB)</p>
                </div>
              )}
            </div>

            {/* Live Progress Stage Feedback */}
            {isUploading && (
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200/80 space-y-2">
                <div className="flex items-center gap-2 text-indigo-800 text-xs font-bold">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0 text-indigo-600" />
                  <span>{statusMessage}</span>
                </div>
                <div className="w-full bg-indigo-200/60 rounded-full h-1.5 overflow-hidden">
                  <div className="bg-indigo-600 h-1.5 rounded-full animate-pulse w-3/4" />
                </div>
                <p className="text-[11px] text-indigo-600">
                  Large or handwritten documents are analyzed page-by-page. You can safely close this dialog; processing continues in the background.
                </p>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-rose-700 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleModalClose}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-all"
              >
                {isUploading ? 'Run in Background' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={!file || isUploading}
                className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-sm shadow-indigo-200 flex items-center gap-2 transition-all"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <span>Upload & Analyze</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
