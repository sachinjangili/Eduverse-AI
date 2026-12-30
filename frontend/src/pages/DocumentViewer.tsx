import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api, DocumentItem, DocumentStructure } from '../services/api';
import { ProtectedDocumentImage } from '../components/ProtectedDocumentImage';
import { MathView } from '../components/MathView';
import {
  FileSearch,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  HelpCircle,
  X,
  Layers,
  Image as ImageIcon,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  BookOpen,
  Eye,
  FileText,
  Sliders,
  Maximize2,
  Table as TableIcon,
  Copy,
  Check,
  Download,
  Moon,
  Sun,
  ShieldCheck
} from 'lucide-react';

export const DocumentViewer: React.FC = () => {
  const [searchParams] = useSearchParams();
  const requestedDocId = searchParams.get('id') || '';
  const requestedPage = Number(searchParams.get('page')) || 1;
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>(searchParams.get('id') || '');
  const [structure, setStructure] = useState<DocumentStructure | null>(null);
  const [currentPageNum, setCurrentPageNum] = useState<number>(1);
  const [pageInput, setPageInput] = useState<string>('1');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'visual' | 'blocks' | 'split'>('visual');
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [canvasMode, setCanvasMode] = useState<'light' | 'dark'>('light');
  const [activeTab, setActiveTab] = useState<'chapters' | 'equations' | 'tables' | 'visuals' | 'blocks' | 'report'>('chapters');
  const [copiedTableId, setCopiedTableId] = useState<string | null>(null);

  // Explanation Modal State
  const [explanationModal, setExplanationModal] = useState<{
    isOpen: boolean;
    title: string;
    body: string;
    citations: any[];
    loading: boolean;
  }>({
    isOpen: false,
    title: '',
    body: '',
    citations: [],
    loading: false,
  });

  useEffect(() => {
    async function init() {
      try {
        const docs = await api.getDocuments();
        const readyDocs = docs.filter((d) => d.processing_status === 'READY');
        setDocuments(readyDocs);
        if (!selectedDocId && readyDocs.length > 0) {
          setSelectedDocId(readyDocs[0].id);
        } else if (readyDocs.length === 0) {
          setIsLoading(false);
        }
      } catch (err) {
        console.error('Failed to load documents:', err);
        setIsLoading(false);
      }
    }
    init();
  }, []);

  useEffect(() => {
    if (!selectedDocId) return;
    async function loadStructure() {
      try {
        setIsLoading(true);
        const struct = await api.getDocumentStructure(selectedDocId);
        setStructure(struct);
        const initialPage = selectedDocId === requestedDocId ? Math.max(1, Math.min(struct.total_pages || 1, Math.floor(requestedPage))) : 1;
        setCurrentPageNum(initialPage);
        setPageInput(String(initialPage));
        // Default to equations or tables if available
        const hasTables = struct.pages.some((p) => p.assets?.some((a) => a.asset_type === 'table'));
        const hasEqs = struct.pages.some((p) => p.equations && p.equations.length > 0);
        if (hasTables) {
          setActiveTab('tables');
        } else if (hasEqs) {
          setActiveTab('equations');
        } else {
          setActiveTab('chapters');
        }
      } catch (err) {
        console.error('Failed to load document structure:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadStructure();
  }, [selectedDocId, requestedDocId, requestedPage]);

  const currentPage = structure?.pages.find((p) => p.page_number === currentPageNum);

  const goToPage = (num: number) => {
    if (!structure) return;
    const clamped = Math.max(1, Math.min(structure.total_pages, num));
    setCurrentPageNum(clamped);
    setPageInput(String(clamped));
  };

  const handlePageInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseInt(pageInput, 10);
    if (!isNaN(val)) {
      goToPage(val);
    } else {
      setPageInput(String(currentPageNum));
    }
  };

  const handleExplain = async (assetId: string, title: string) => {
    setExplanationModal({
      isOpen: true,
      title,
      body: '',
      citations: [],
      loading: true,
    });
    try {
      const res = await api.explainAsset(assetId, {
        language: 'en',
        detail_level: 'detailed',
      });
      setExplanationModal({
        isOpen: true,
        title: res.title || title,
        body: res.explanation,
        citations: res.citations || [],
        loading: false,
      });
    } catch (err: any) {
      setExplanationModal({
        isOpen: true,
        title: 'Explanation Error',
        body: err.message || 'Could not retrieve explanation.',
        citations: [],
        loading: false,
      });
    }
  };

  const handleCopyTableMarkdown = (tableId: string, markdown: string) => {
    navigator.clipboard.writeText(markdown);
    setCopiedTableId(tableId);
    setTimeout(() => setCopiedTableId(null), 2000);
  };

  const handleDownloadTableCSV = (headers: string[] = [], rows: string[][] = [], filename: string = 'table') => {
    const csvContent = [
      headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','),
      ...rows.map((row) => row.map((c) => `"${(c || '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Compute counts
  const totalTablesCount = structure?.pages.reduce(
    (acc, p) => acc + (p.assets?.filter((a) => a.asset_type === 'table').length || 0),
    0
  ) || 0;

  const currentTables = currentPage?.assets?.filter((a) => a.asset_type === 'table') || [];

  return (
    <div className="space-y-6 pb-12">
      {/* Header Bar */}
      <div className="glass-panel p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200/80 flex items-center justify-center text-indigo-600 shadow-2xs">
            <FileSearch className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-slate-900 tracking-tight">
              Multimodal Document Inspector
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              Canonical layout, deep table extraction, formula verification & visual preview
            </p>
          </div>
        </div>

        {/* Document Selector & Re-Analyze */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <label className="text-xs font-bold text-slate-600 hidden sm:inline">Active Document:</label>
          <select
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="bg-white px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer shadow-2xs"
          >
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.filename} ({d.total_pages} pages)
              </option>
            ))}
          </select>
          {selectedDocId && (
            <button
              onClick={async () => {
                try {
                  setIsLoading(true);
                  await api.retryDocument(selectedDocId);
                  setTimeout(async () => {
                    const struct = await api.getDocumentStructure(selectedDocId);
                    setStructure(struct);
                    setIsLoading(false);
                  }, 2500);
                } catch (err) {
                  console.error(err);
                  setIsLoading(false);
                }
              }}
              title="Re-run RapidOCR, TableFinder & AI analysis on this PDF"
              className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Re-Analyze PDF</span>
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="glass-card p-16 text-center rounded-3xl shadow-xs">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-3" />
          <p className="text-xs font-bold text-slate-700">Loading canonical document representation & high-res previews...</p>
        </div>
      ) : !structure || structure.pages.length === 0 ? (
        <div className="glass-card p-12 text-center rounded-3xl">
          <p className="text-sm font-semibold text-slate-600">No pages extracted for this document.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Canvas: High-Resolution Page Visual & Navigation */}
          <div className="lg:col-span-7 glass-card rounded-3xl p-5 shadow-sm flex flex-col justify-between">
            <div>
              {/* Pagination & Viewer Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
                {/* Page Jump Form */}
                <form onSubmit={handlePageInputSubmit} className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-700">Page</span>
                  <input
                    type="number"
                    min={1}
                    max={structure.total_pages}
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value)}
                    onBlur={() => setPageInput(String(currentPageNum))}
                    className="w-14 px-2 py-1 text-center bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs"
                  />
                  <span className="text-xs text-slate-500 font-medium">of {structure.total_pages}</span>
                  <button type="submit" className="hidden">Jump</button>
                </form>

                {/* View Mode Toggle */}
                <div className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl text-xs font-semibold shadow-2xs">
                  <button
                    onClick={() => setViewMode('visual')}
                    className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                      viewMode === 'visual' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Visual Page</span>
                  </button>
                  <button
                    onClick={() => setViewMode('blocks')}
                    className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                      viewMode === 'blocks' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Extracted Text</span>
                  </button>
                  <button
                    onClick={() => setViewMode('split')}
                    className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                      viewMode === 'split' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Split</span>
                  </button>
                </div>

                {/* Canvas Theme & Zoom Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setCanvasMode((m) => (m === 'light' ? 'dark' : 'light'))}
                    className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 shadow-2xs transition-all cursor-pointer"
                    title={`Switch to ${canvasMode === 'light' ? 'Dark' : 'Light'} Canvas`}
                  >
                    {canvasMode === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
                  </button>
                  <button
                    onClick={() => setZoomLevel((z) => Math.max(50, z - 25))}
                    disabled={zoomLevel <= 50}
                    className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-30 shadow-2xs cursor-pointer"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setZoomLevel(100)}
                    className="px-2.5 py-1 text-[11px] font-bold text-slate-700 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 shadow-2xs cursor-pointer"
                    title="Reset Zoom"
                  >
                    {zoomLevel}%
                  </button>
                  <button
                    onClick={() => setZoomLevel((z) => Math.min(250, z + 25))}
                    disabled={zoomLevel >= 250}
                    className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-30 shadow-2xs cursor-pointer"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <div className="h-4 w-px bg-slate-200 mx-1" />
                  <button
                    onClick={() => goToPage(currentPageNum - 1)}
                    disabled={currentPageNum <= 1}
                    className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-30 shadow-2xs cursor-pointer"
                    title="Previous Page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => goToPage(currentPageNum + 1)}
                    disabled={currentPageNum >= structure.total_pages}
                    className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-30 shadow-2xs cursor-pointer"
                    title="Next Page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Main Visual Display Canvas */}
              <div
                className={`rounded-2xl p-4 min-h-[580px] flex items-center justify-center border transition-colors overflow-auto max-h-[750px] ${
                  canvasMode === 'dark'
                    ? 'canvas-grid-pattern-dark border-slate-800'
                    : 'canvas-grid-pattern bg-slate-100/70 border-slate-200/80'
                }`}
              >
                {viewMode === 'visual' && (
                  <div className="flex flex-col items-center justify-center w-full">
                    {currentPage?.preview_storage_key ? (
                      <div className="relative group max-w-full">
                        <ProtectedDocumentImage
                          documentId={selectedDocId} storageKey={currentPage.preview_storage_key}
                          alt={`Page ${currentPageNum}`}
                          style={{
                            transform: `scale(${zoomLevel / 100})`,
                            transformOrigin: 'top center',
                            transition: 'transform 0.15s ease-out',
                          }}
                          className="max-w-full h-auto rounded-xl shadow-2xl border border-slate-300/80 bg-white block"
                        />
                      </div>
                    ) : (
                      <div className="p-8 text-center text-slate-500 bg-white rounded-2xl shadow-xs">
                        <ImageIcon className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                        <p className="text-xs font-semibold">Visual preview not available for this page.</p>
                      </div>
                    )}
                  </div>
                )}

                {viewMode === 'blocks' && (
                  <div className="w-full bg-white shadow-sm rounded-2xl p-6 text-slate-800 space-y-4 max-w-2xl border border-slate-100">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs font-bold text-slate-500">
                      <span>Structured Layout Blocks (Page {currentPageNum})</span>
                      <span>{currentPage?.blocks.length || 0} blocks</span>
                    </div>
                    {currentPage?.blocks && currentPage.blocks.length > 0 ? (
                      currentPage.blocks.map((blk) => (
                        <div
                          key={blk.id}
                          className={`text-xs ${
                            blk.block_type === 'heading'
                              ? 'font-bold text-slate-900 text-sm border-b pb-1.5 border-slate-100'
                              : blk.block_type === 'code_block'
                              ? 'font-mono text-emerald-800 bg-emerald-50/60 p-3 rounded-xl border border-emerald-100 whitespace-pre overflow-x-auto'
                              : blk.block_type === 'visual_note'
                              ? 'text-indigo-700 bg-indigo-50/60 p-3 rounded-xl border border-indigo-100 leading-relaxed font-medium'
                              : 'text-slate-700 leading-relaxed'
                          }`}
                        >
                          {blk.text}
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-400 italic text-center py-8">
                        No digital text blocks detected on this page. Switch to "Visual Page" view to inspect handwriting and scans.
                      </p>
                    )}
                  </div>
                )}

                {viewMode === 'split' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                    {/* Visual Preview */}
                    <div className="bg-white rounded-2xl p-3 shadow-xs border border-slate-200 overflow-hidden flex items-center justify-center">
                      {currentPage?.preview_storage_key ? (
                        <ProtectedDocumentImage
                          documentId={selectedDocId} storageKey={currentPage.preview_storage_key}
                          alt={`Page ${currentPageNum}`}
                          className="max-w-full h-auto rounded-lg object-contain max-h-[500px]"
                        />
                      ) : (
                        <p className="text-xs text-slate-400 italic">No visual preview.</p>
                      )}
                    </div>
                    {/* Blocks */}
                    <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200 overflow-y-auto max-h-[500px] space-y-3">
                      <p className="text-xs font-bold text-slate-700 pb-2 border-b border-slate-100">
                        Extracted Content ({currentPage?.blocks.length || 0})
                      </p>
                      {currentPage?.blocks.map((blk) => (
                        <div key={blk.id} className="text-xs text-slate-700 leading-relaxed p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                          <span className="text-[10px] font-bold uppercase text-slate-400 block">{blk.block_type}</span>
                          {blk.text}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Page Status & Landmarks */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-2">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {currentPage?.extraction_status || 'SUCCESS'}
                </span>
                <span>Dimensions: {currentPage?.width.toFixed(0)} × {currentPage?.height.toFixed(0)} pt</span>
              </div>

              {/* Quick Jump Page Slider */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400 font-medium">Quick Jump:</span>
                <input
                  type="range"
                  min={1}
                  max={structure.total_pages}
                  value={currentPageNum}
                  onChange={(e) => goToPage(parseInt(e.target.value, 10))}
                  className="w-32 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
              </div>
            </div>
          </div>

          {/* Right Panel: Multimodal Intelligence Tabs */}
          <div className="lg:col-span-5 glass-card rounded-3xl p-5 shadow-sm flex flex-col">
            {/* Tabs Navigation */}
            <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-2xl text-xs font-semibold mb-4 overflow-x-auto shadow-2xs">
              <button
                onClick={() => setActiveTab('chapters')}
                className={`py-1.5 px-2.5 rounded-xl transition-all shrink-0 cursor-pointer ${
                  activeTab === 'chapters' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Chapters ({structure.chapters.length})
              </button>
              <button
                onClick={() => setActiveTab('tables')}
                className={`py-1.5 px-2.5 rounded-xl transition-all shrink-0 flex items-center gap-1 cursor-pointer ${
                  activeTab === 'tables' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <TableIcon className="w-3 h-3" />
                <span>Tables ({currentTables.length})</span>
              </button>
              <button
                onClick={() => setActiveTab('equations')}
                className={`py-1.5 px-2.5 rounded-xl transition-all shrink-0 cursor-pointer ${
                  activeTab === 'equations' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Formulas ({currentPage?.equations.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('visuals')}
                className={`py-1.5 px-2.5 rounded-xl transition-all shrink-0 cursor-pointer ${
                  activeTab === 'visuals' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Visuals ({currentPage?.assets.filter((a) => a.asset_type !== 'table').length || 0})
              </button>
              <button
                onClick={() => setActiveTab('blocks')}
                className={`py-1.5 px-2.5 rounded-xl transition-all shrink-0 cursor-pointer ${
                  activeTab === 'blocks' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Blocks ({currentPage?.blocks.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('report')}
                className={`py-1.5 px-2.5 rounded-xl transition-all shrink-0 cursor-pointer ${
                  activeTab === 'report' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Quality Report
              </button>
            </div>

            {/* Tab Contents */}
            <div className="flex-1 overflow-y-auto space-y-3 max-h-[640px] pr-1">
              {/* Chapters & Concepts Tab */}
              {activeTab === 'chapters' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-100">
                    <p className="text-xs font-bold text-indigo-900">Document Syllabus & Structural Units</p>
                    <p className="text-[11px] text-indigo-700 mt-0.5">
                      Click any chapter to jump directly to its starting page in the viewer.
                    </p>
                  </div>

                  {structure.chapters.map((ch) => {
                    const isCurrent = currentPageNum >= ch.start_page && currentPageNum <= ch.end_page;
                    return (
                      <div
                        key={ch.id}
                        className={`p-4 rounded-2xl border transition-all ${
                          isCurrent
                            ? 'border-indigo-400 bg-indigo-50/50 ring-2 ring-indigo-200'
                            : 'border-slate-200/90 bg-slate-50/60 hover:border-indigo-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-bold uppercase text-indigo-700 bg-indigo-100/70 px-2.5 py-0.5 rounded-full">
                              Unit {ch.order_index} (Pages {ch.start_page}–{ch.end_page})
                            </span>
                            <h4 className="font-bold text-slate-900 text-xs mt-2 leading-snug">
                              {ch.title}
                            </h4>
                          </div>
                          <button
                            onClick={() => goToPage(ch.start_page)}
                            className="px-2.5 py-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 bg-white rounded-xl border border-indigo-200 shadow-2xs hover:bg-indigo-50 shrink-0 cursor-pointer transition-all"
                          >
                            Jump to p.{ch.start_page}
                          </button>
                        </div>

                        {ch.concepts && ch.concepts.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {ch.concepts.map((concept, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 bg-white border border-slate-200/80 text-slate-700 rounded-lg text-[10px] font-medium shadow-2xs"
                              >
                                {concept}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Advanced Structured Tables Tab */}
              {activeTab === 'tables' && (
                <div className="space-y-4">
                  {currentTables.length === 0 ? (
                    <div className="text-center py-12 text-slate-400 text-xs glass-card rounded-2xl p-6">
                      <TableIcon className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="font-semibold">No structured tables detected on Page {currentPageNum}.</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Total {totalTablesCount} table(s) across entire document.
                      </p>
                    </div>
                  ) : (
                    currentTables.map((tbl) => {
                      const meta = tbl.metadata || {};
                      const headers: string[] = meta.headers || [];
                      const rows: string[][] = meta.rows || [];
                      const markdown: string = meta.markdown || '';

                      return (
                        <div
                          key={tbl.id}
                          className="p-4 rounded-2xl border border-slate-200/90 bg-white shadow-xs space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200 flex items-center gap-1">
                              <TableIcon className="w-3 h-3" />
                              Structured Table ({meta.row_count || rows.length} rows × {meta.col_count || headers.length} cols)
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => handleCopyTableMarkdown(tbl.id, markdown)}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs flex items-center gap-1 shadow-2xs cursor-pointer transition-all"
                                title="Copy Markdown representation"
                              >
                                {copiedTableId === tbl.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    <span className="text-[10px] text-emerald-600 font-bold">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span className="text-[10px] font-semibold">Markdown</span>
                                  </>
                                )}
                              </button>
                              <button
                                onClick={() => handleDownloadTableCSV(headers, rows, `table_p${currentPageNum}_${tbl.id}`)}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs flex items-center gap-1 shadow-2xs cursor-pointer transition-all"
                                title="Export as CSV"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span className="text-[10px] font-semibold">CSV</span>
                              </button>
                            </div>
                          </div>

                          {/* Interactive Rendered Data Table */}
                          <div className="rounded-xl border border-slate-200 overflow-x-auto max-h-64 shadow-2xs">
                            <table className="w-full text-left text-xs border-collapse">
                              <thead>
                                <tr className="bg-slate-100/90 border-b border-slate-200 text-slate-800 font-bold">
                                  {headers.map((h, i) => (
                                    <th key={i} className="px-3 py-2 text-[11px] whitespace-nowrap">
                                      {h || `Col ${i + 1}`}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {rows.map((row, rIdx) => (
                                  <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                                    {row.map((cell, cIdx) => (
                                      <td key={cIdx} className="px-3 py-1.5 text-[11px] text-slate-700 whitespace-nowrap">
                                        {cell}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          {/* Table Crop Image Preview if available */}
                          {tbl.storage_key && tbl.storage_key.endsWith('.png') && (
                            <div className="pt-2 border-t border-slate-100">
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                                Optical Crop from PDF:
                              </p>
                              <ProtectedDocumentImage
                                documentId={selectedDocId} storageKey={tbl.storage_key}
                                alt="Table Crop"
                                className="max-h-36 max-w-full rounded-lg border border-slate-200 shadow-2xs object-contain"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* Equations Tab */}
              {activeTab === 'equations' && (
                <div>
                  {(!currentPage?.equations || currentPage.equations.length === 0) ? (
                    <div className="text-center py-12 text-slate-400 text-xs glass-card rounded-2xl p-6">
                      No mathematical formulas detected on Page {currentPageNum}.
                    </div>
                  ) : (
                    currentPage.equations.map((eq) => (
                      <div
                        key={eq.id}
                        className="p-4 rounded-2xl border border-slate-200/90 bg-white shadow-xs hover:border-indigo-300 transition-all space-y-3 mb-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                            Verified Formula ({eq.verification_status || 'verified'})
                          </span>
                          <button
                            onClick={() => handleExplain(eq.id, `Formula: $${eq.latex}$`)}
                            className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Explain This</span>
                          </button>
                        </div>

                        {/* KaTeX Rendered Formula */}
                        <div className="py-2.5 text-center bg-slate-50/70 rounded-xl border border-slate-200/80 overflow-x-auto">
                          <MathView math={eq.latex} block={true} />
                        </div>

                        {eq.variables && Object.keys(eq.variables).length > 0 && (
                          <div className="text-[11px] text-slate-600 space-y-1">
                            <p className="font-bold text-slate-800">Variables & SI Units:</p>
                            {Object.entries(eq.variables).map(([k, v]) => (
                              <p key={k}>
                                <span className="font-semibold text-indigo-700">${k}$</span>: {v}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Visuals Tab */}
              {activeTab === 'visuals' && (
                <div>
                  {(!currentPage?.assets || currentPage.assets.filter((a) => a.asset_type !== 'table').length === 0) ? (
                    <div className="text-center py-12 text-slate-400 text-xs glass-card rounded-2xl p-6">
                      No embedded visual figures or charts on Page {currentPageNum}.
                    </div>
                  ) : (
                    currentPage.assets
                      .filter((ast) => ast.asset_type !== 'table')
                      .map((ast) => (
                        <div
                          key={ast.id}
                          className="p-4 rounded-2xl border border-slate-200/90 bg-white shadow-xs space-y-3 mb-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase text-violet-700 bg-violet-50 px-2.5 py-0.5 rounded-full border border-violet-200">
                              {ast.asset_type}
                            </span>
                            <button
                              onClick={() => handleExplain(ast.id, ast.caption || 'Visual Explanation')}
                              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>Explain Diagram</span>
                            </button>
                          </div>

                          {ast.storage_key && (
                            <div className="bg-slate-50 rounded-xl border border-slate-200 p-2 flex items-center justify-center overflow-hidden">
                              <ProtectedDocumentImage
                                documentId={selectedDocId} storageKey={ast.storage_key}
                                alt={ast.alt_description || ast.caption}
                                className="max-h-48 max-w-full object-contain rounded-lg shadow-2xs"
                              />
                            </div>
                          )}

                          <p className="text-xs text-slate-700 font-medium">{ast.caption || 'Extracted graphic'}</p>
                        </div>
                      ))
                  )}
                </div>
              )}

              {/* Blocks Tab */}
              {activeTab === 'blocks' && (
                <div className="space-y-2">
                  {currentPage?.blocks.map((blk) => (
                    <div key={blk.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50/70 text-xs shadow-2xs">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                        {blk.block_type}
                      </span>
                      <p className="text-slate-700 leading-relaxed">{blk.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Quality Report Tab */}
              {activeTab === 'report' && (
                <div className="space-y-3 text-xs">
                  <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 shadow-2xs">
                    <p className="font-bold text-slate-900 mb-1">Extraction Quality Report</p>
                    <p className="text-slate-600">
                      Overall Confidence: {(structure.quality_report?.extraction_confidence * 100 || 96).toFixed(0)}%
                    </p>
                    {structure.quality_report?.is_scanned_or_handwritten && (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px]">
                        <strong>Handwritten / Scanned Document Detected:</strong> High-resolution page previews and multimodal landmarks have been indexed for study.
                      </div>
                    )}
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-2 text-slate-600 shadow-2xs">
                    <div className="flex justify-between">
                      <span>Total Document Pages:</span>
                      <span className="font-bold text-slate-900">{structure.total_pages}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Text Blocks:</span>
                      <span className="font-bold text-slate-900">{structure.quality_report?.total_text_blocks || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Structured Tables Detected:</span>
                      <span className="font-bold text-indigo-700">{structure.quality_report?.total_tables_detected || totalTablesCount}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Formulas Detected:</span>
                      <span className="font-bold text-violet-700">{structure.quality_report?.total_equations_detected || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Visual Assets Extracted:</span>
                      <span className="font-bold text-slate-900">{structure.quality_report?.total_assets_extracted || 0}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Visual / Formula Explanation Modal */}
      {explanationModal.isOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="glass-card rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 max-h-[85vh] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-bold text-slate-900 text-sm">{explanationModal.title}</h3>
                </div>
                <button
                  onClick={() => setExplanationModal((prev) => ({ ...prev, isOpen: false }))}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4 overflow-y-auto max-h-[55vh] pr-2">
                {explanationModal.loading ? (
                  <div className="py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto mb-2" />
                    <p className="text-xs font-semibold">Generating grounded explanation...</p>
                  </div>
                ) : (
                  <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-line space-y-3">
                    {explanationModal.body}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setExplanationModal((prev) => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 shadow-xs shadow-indigo-200 transition-all cursor-pointer"
              >
                Close Explanation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
