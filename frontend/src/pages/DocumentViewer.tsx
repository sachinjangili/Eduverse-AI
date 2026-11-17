import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { api, DocumentItem, DocumentStructure } from '../services/api';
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
  Loader2
} from 'lucide-react';

export const DocumentViewer: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>(searchParams.get('id') || '');
  const [structure, setStructure] = useState<DocumentStructure | null>(null);
  const [currentPageNum, setCurrentPageNum] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'equations' | 'visuals' | 'blocks' | 'report'>('equations');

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
        }
      } catch (err) {
        console.error('Failed to load documents:', err);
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
        setCurrentPageNum(1);
      } catch (err) {
        console.error('Failed to load document structure:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadStructure();
  }, [selectedDocId]);

  const currentPage = structure?.pages.find((p) => p.page_number === currentPageNum);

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

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
            <FileSearch className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-slate-900 text-base">Multimodal Document Viewer</h1>
            <p className="text-xs text-slate-500">Inspect extracted pages, formulas, figures & structural anchors.</p>
          </div>
        </div>

        {/* Document Selector */}
        <div className="flex items-center gap-3">
          <select
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-hidden"
          >
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.filename} ({d.total_pages} pgs)
              </option>
            ))}
          </select>

          {selectedDocId && (
            <Link
              to={`/studio?id=${selectedDocId}`}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs shadow-indigo-200 flex items-center gap-1.5 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Study Document</span>
            </Link>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="py-24 text-center text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-3" />
          <p className="text-xs font-semibold">Loading canonical document representation...</p>
        </div>
      ) : !structure || structure.pages.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
          <p className="text-sm font-semibold text-slate-600">No pages extracted for this document.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Page Preview View */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
            <div>
              {/* Pagination Bar */}
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-700">
                  Page {currentPageNum} of {structure.total_pages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPageNum((p) => Math.max(1, p - 1))}
                    disabled={currentPageNum <= 1}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setCurrentPageNum((p) => Math.min(structure.total_pages, p + 1))}
                    disabled={currentPageNum >= structure.total_pages}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Page Visual Canvas */}
              <div className="bg-slate-100/70 rounded-xl p-4 min-h-[500px] flex items-center justify-center border border-slate-200/60 overflow-hidden">
                <div className="bg-white shadow-md rounded-lg max-w-full p-6 text-slate-800 space-y-4">
                  {currentPage?.blocks.map((blk) => (
                    <div
                      key={blk.id}
                      className={`text-xs ${
                        blk.block_type === 'heading'
                          ? 'font-bold text-slate-900 text-sm border-b pb-1 border-slate-100'
                          : 'text-slate-600 leading-relaxed'
                      }`}
                    >
                      {blk.text}
                    </div>
                  ))}
                  {(!currentPage?.blocks || currentPage.blocks.length === 0) && (
                    <p className="text-xs text-slate-400 italic text-center py-10">
                      Visual or graphical page preview.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Status: {currentPage?.extraction_status}</span>
              <span>Dimensions: {currentPage?.width.toFixed(0)} × {currentPage?.height.toFixed(0)} pt</span>
            </div>
          </div>

          {/* Right: Extracted Multimodal Intelligence Tabs */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col">
            {/* Tabs */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-semibold mb-4">
              <button
                onClick={() => setActiveTab('equations')}
                className={`flex-1 py-1.5 rounded-lg transition-all ${
                  activeTab === 'equations' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600'
                }`}
              >
                Formulas ({currentPage?.equations.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('visuals')}
                className={`flex-1 py-1.5 rounded-lg transition-all ${
                  activeTab === 'visuals' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600'
                }`}
              >
                Visuals ({currentPage?.assets.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('blocks')}
                className={`flex-1 py-1.5 rounded-lg transition-all ${
                  activeTab === 'blocks' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600'
                }`}
              >
                Blocks ({currentPage?.blocks.length || 0})
              </button>
              <button
                onClick={() => setActiveTab('report')}
                className={`flex-1 py-1.5 rounded-lg transition-all ${
                  activeTab === 'report' ? 'bg-white text-indigo-700 shadow-2xs font-bold' : 'text-slate-600'
                }`}
              >
                QA Report
              </button>
            </div>

            {/* Tab Contents */}
            <div className="flex-1 overflow-y-auto space-y-3">
              {/* Equations Tab */}
              {activeTab === 'equations' && (
                <div>
                  {(!currentPage?.equations || currentPage.equations.length === 0) ? (
                    <div className="text-center py-12 text-slate-400 text-xs">
                      No mathematical formulas detected on Page {currentPageNum}.
                    </div>
                  ) : (
                    currentPage.equations.map((eq) => (
                      <div
                        key={eq.id}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:border-indigo-300 transition-all space-y-3 mb-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                            Verified Formula
                          </span>
                          <button
                            onClick={() => handleExplain(eq.id, `Formula: $${eq.latex}$`)}
                            className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Explain This</span>
                          </button>
                        </div>

                        {/* KaTeX Rendered Formula */}
                        <div className="py-2 text-center bg-white rounded-lg border border-slate-200/80 overflow-x-auto">
                          <MathView math={eq.latex} block={true} />
                        </div>

                        {/* Variables list */}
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
                  {(!currentPage?.assets || currentPage.assets.length === 0) ? (
                    <div className="text-center py-12 text-slate-400 text-xs">
                      No embedded visual figures or charts on Page {currentPageNum}.
                    </div>
                  ) : (
                    currentPage.assets.map((ast) => (
                      <div
                        key={ast.id}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3 mb-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full border border-violet-200">
                            {ast.asset_type}
                          </span>
                          <button
                            onClick={() => handleExplain(ast.id, ast.caption || 'Visual Explanation')}
                            className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Explain This</span>
                          </button>
                        </div>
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
                    <div key={blk.id} className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/60 text-xs">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                        {blk.block_type}
                      </span>
                      <p className="text-slate-700">{blk.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Quality Report Tab */}
              {activeTab === 'report' && (
                <div className="space-y-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="font-bold text-slate-800 mb-1">Extraction Quality Report</p>
                    <p className="text-slate-600">
                      Overall Confidence: {(structure.quality_report.extraction_confidence * 100 || 95).toFixed(0)}%
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-slate-600">
                    <p>Total Text Blocks: {structure.quality_report.total_text_blocks}</p>
                    <p>Total Equations Detected: {structure.quality_report.total_equations_detected}</p>
                    <p>Total Visual Assets: {structure.quality_report.total_assets_extracted}</p>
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
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 max-h-[85vh] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-bold text-slate-900 text-sm">{explanationModal.title}</h3>
                </div>
                <button
                  onClick={() => setExplanationModal((prev) => ({ ...prev, isOpen: false }))}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-50"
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
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-all"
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
