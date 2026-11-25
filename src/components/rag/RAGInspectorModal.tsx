import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useRAG } from '../../context/RAGContext';
import { RAGSearchResult } from '../../types';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import {
  Database,
  Search,
  X,
  Copy,
  Check,
  RefreshCw
} from 'lucide-react';

export const RAGInspectorModal: React.FC = () => {
  const { activeSpace } = useWorkspace();
  const { 
    ragInspectorOpen, 
    setRagInspectorOpen, 
    totalChunksIndexed, 
    searchRAG, 
    formatContextBundle,
    rebuildAllIndices,
    isIndexing 
  } = useRAG();

  const [query, setQuery] = useState('architecture audio webrtc pipeline');
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [topK, setTopK] = useState<number>(5);
  const [results, setResults] = useState<RAGSearchResult | null>(null);
  const [copied, setCopied] = useState(false);

  // Run search whenever query, scope, or topK changes
  useEffect(() => {
    if (!ragInspectorOpen) return;
    if (query.trim()) {
      const res = searchRAG(query.trim(), scope, topK);
      setResults(res);
    } else {
      setResults(null);
    }
  }, [query, scope, topK, ragInspectorOpen, searchRAG, activeSpace.id]);

  useEffect(() => {
    if (!ragInspectorOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRagInspectorOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [ragInspectorOpen, setRagInspectorOpen]);

  const handleCopyBundle = () => {
    if (!results || results.matches.length === 0) return;
    const bundleText = formatContextBundle(results.matches);
    navigator.clipboard.writeText(bundleText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!ragInspectorOpen) return null;

  return (
    <div
      onClick={() => setRagInspectorOpen(false)}
      className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none animate-fade-in"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] h-[680px] bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="h-13 border-b border-[#222229] px-5 flex items-center justify-between bg-[#141418] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Database size={15} className="text-[#FF5A1F] shrink-0" />
            <span className="text-xs font-display font-bold tracking-wider text-[#FFFFFF] truncate">LOCAL RAG ENGINE // INSPECTOR</span>
            <span className="border border-[#FF5A1F]/35 bg-[#FF5A1F]/12 px-2 py-0.5 rounded-md text-[10px] font-mono text-[#FF7847] font-bold shrink-0">
              {totalChunksIndexed} CHUNKS
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => rebuildAllIndices()}
              title="Force Rebuild In-Memory Index"
              className="px-2.5 py-1.5 rounded-xl border border-[#2D2D36] hover:border-[#FF5A1F] bg-[#16161B] text-[#A8A8B4] hover:text-[#FFFFFF] flex items-center gap-1.5 text-[11px] font-medium transition-colors interactive-press"
            >
              <RefreshCw size={11} className={isIndexing ? 'animate-spin text-[#FF5A1F]' : ''} />
              <span>REINDEX</span>
            </button>
            <button
              onClick={() => setRagInspectorOpen(false)}
              className="text-[#8A8A98] hover:text-[#FFFFFF] p-1.5 rounded-xl hover:bg-[#1E1E25] transition-colors"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Search & Query Bench Controls */}
        <div className="p-4 bg-[#0A0A0D] border-b border-[#222229] space-y-3 shrink-0">
          {/* Query Bar */}
          <div className="relative flex items-center">
            <Search size={14} className="absolute left-3.5 text-[#FF5A1F]" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search local knowledge index (BM25 + Cosine similarity)..."
              autoFocus
              className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl pl-10 pr-8 py-2.5 text-xs font-mono text-[#FFFFFF] placeholder:text-[#6E6E7C] outline-none transition-colors"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-3 text-[#8A8A98] hover:text-[#FFFFFF]"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Controls Strip: Scope, TopK, Latency Benchmark */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center flex-wrap gap-2">
              <span className="text-[10px] font-mono text-[#8A8A98] uppercase">SCOPE:</span>
              <div className="flex rounded-xl overflow-hidden border border-[#2D2D36] bg-[#16161B]">
                <button
                  onClick={() => setScope('active')}
                  className={`px-3 py-1 text-[11px] font-semibold transition-all ${
                    scope === 'active'
                      ? 'bg-[#FF5A1F] text-[#FFFFFF]'
                      : 'text-[#A8A8B4] hover:text-[#FFFFFF]'
                  }`}
                >
                  ACTIVE [{activeSpace.badge}]
                </button>
                <button
                  onClick={() => setScope('all')}
                  className={`px-3 py-1 text-[11px] font-semibold border-l border-[#2D2D36] transition-all ${
                    scope === 'all'
                      ? 'bg-[#FF5A1F] text-[#FFFFFF]'
                      : 'text-[#A8A8B4] hover:text-[#FFFFFF]'
                  }`}
                >
                  ALL SPACES
                </button>
              </div>

              <span className="text-[10px] font-mono text-[#8A8A98] uppercase ml-1">TOP-K:</span>
              <div className="flex rounded-xl overflow-hidden border border-[#2D2D36] bg-[#16161B]">
                {[3, 5, 8, 12].map(k => (
                  <button
                    key={k}
                    onClick={() => setTopK(k)}
                    className={`px-2.5 py-1 text-[11px] font-mono font-bold border-r border-[#2D2D36] last:border-r-0 ${
                      topK === k ? 'bg-[#FFFFFF] text-[#050507]' : 'text-[#A8A8B4] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>

            {/* Sub-Millisecond Benchmark Pill */}
            {results && (
              <div className="flex items-center gap-1.5 rounded-xl border border-[#FF5A1F]/35 bg-[#FF5A1F]/12 px-3 py-1 text-[11px] font-mono">
                <span className="text-[#8A8A98]">LATENCY:</span>
                <span className="font-bold text-[#FF7847]">
                  {results.durationMs} ms
                </span>
                <span className="text-[#8A8A98]">({results.matches.length})</span>
              </div>
            )}
          </div>
        </div>

        {/* Results Matches List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#050507] custom-scrollbar">
          {!results || results.matches.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8">
              <Database size={32} className="text-[#FF5A1F]/40 mb-3" />
              <div className="text-xs font-bold text-[#FFFFFF] mb-1">
                {query.trim() ? 'No relevant chunks found' : 'Enter a query to inspect local RAG retrieval'}
              </div>
              <p className="text-xs text-[#8A8A98] max-w-sm">
                In-memory BM25 index parses workspace docs, prompts, tasks, and tabs.
              </p>
            </div>
          ) : (
            results.matches.map((match, idx) => {
              const relevancePercent = Math.round(match.score * 100);
              const chunk = match.chunk;
              return (
                <div
                  key={chunk.id}
                  {...cursorSpotlightProps}
                  className="cursor-spotlight border border-[#222229] bg-[#101014] rounded-2xl p-3.5 text-xs space-y-2 hover:border-[#FF5A1F]/50 transition-colors"
                >
                  {/* Match Top Bar */}
                  <div className="flex items-center justify-between pb-1.5 border-b border-[#222229] gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[#FF5A1F] text-[#FFFFFF] shrink-0">
                        #{idx + 1}
                      </span>
                      <span className="border border-[#2D2D36] bg-[#16161B] px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold text-[#A8A8B4] uppercase shrink-0">
                        {chunk.sourceType}
                      </span>
                      <span className="font-bold text-[#FFFFFF] truncate">
                        {chunk.sourceTitle}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-mono text-[#FF7847] font-semibold">
                        {relevancePercent}%
                      </span>
                      <div className="w-16 h-1.5 rounded-full bg-[#16161B] overflow-hidden">
                        <div
                          className="h-full bg-[#FF5A1F] rounded-full"
                          style={{ width: `${relevancePercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Matched Text Snippet */}
                  <pre className="text-xs text-[#D4D4DD] font-mono whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto bg-[#050507] p-3 rounded-xl border border-[#222229] custom-scrollbar">
                    {chunk.text}
                  </pre>

                  {/* Bottom Meta */}
                  <div className="flex items-center justify-between flex-wrap gap-2 text-[10px] font-mono text-[#6E6E7C] pt-0.5">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span>SPACE: {chunk.spaceId}</span>
                      <span>TOKENS: {chunk.tokenCount}</span>
                      {match.matchedTerms.length > 0 && (
                        <span>TERMS: {match.matchedTerms.join(', ')}</span>
                      )}
                    </div>
                    <span>ID: {chunk.id}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Action Footer */}
        <div className="h-13 border-t border-[#222229] px-5 bg-[#141418] flex items-center justify-between shrink-0">
          <div className="text-[11px] font-mono text-[#6E6E7C] hidden sm:block">
            &lt; 1 MS // IN-MEMORY INVERTED INDEX
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={() => setRagInspectorOpen(false)}
              className="px-3.5 py-1.5 border border-[#2D2D36] rounded-xl hover:bg-[#1E1E25] text-[#A8A8B4] hover:text-[#FFFFFF] text-xs font-medium transition-colors"
            >
              Close
            </button>
            <button
              onClick={handleCopyBundle}
              disabled={!results || results.matches.length === 0}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all interactive-press ${
                !results || results.matches.length === 0
                  ? 'opacity-30 cursor-not-allowed border border-[#222229] text-[#6E6E7C]'
                  : 'bg-[#FF5A1F] text-[#FFFFFF] hover:bg-[#FF7340]'
              }`}
            >
              {copied ? <Check size={12} strokeWidth={3} /> : <Copy size={12} />}
              <span>{copied ? 'Copied Bundle' : 'Copy Context Bundle'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
