import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useRAG } from '../../context/RAGContext';
import { geminiClient, GeminiModelInfo } from '../../services/geminiClient';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import {
  X,
  Cpu,
  RotateCw,
  Check,
  Key,
  Database,
  Eye,
  EyeOff
} from 'lucide-react';

interface ModelDiscoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ModelDiscoveryModal: React.FC<ModelDiscoveryModalProps> = ({ isOpen, onClose }) => {
  const { geminiKey, setGeminiKey, isKeyLinked } = useWorkspace();
  const { totalChunksIndexed } = useRAG();

  const [models, setModels] = useState<GeminiModelInfo[]>([]);
  const [activeModel, setActiveModel] = useState<string>(geminiClient.getActiveModel());
  const [loading, setLoading] = useState<boolean>(false);
  const [switchedId, setSwitchedId] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState(geminiKey);
  const [showKey, setShowKey] = useState(false);
  const [keySaved, setKeySaved] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyStatus, setVerifyStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const fetchModels = async (keyToUse?: string) => {
    setLoading(true);
    try {
      const list = await geminiClient.listModels(keyToUse !== undefined ? keyToUse : geminiKey);
      setModels(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setKeyInput(geminiKey);
      setActiveModel(geminiClient.getActiveModel());
      fetchModels(geminiKey);
    }
  }, [isOpen, geminiKey]);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    setGeminiKey(keyInput);
    setKeySaved(true);
    fetchModels(keyInput);
    setTimeout(() => setKeySaved(false), 2000);
  };

  const handleVerifyKey = async () => {
    setVerifying(true);
    setVerifyStatus(null);
    const res = await geminiClient.verifyKey(keyInput || geminiKey);
    setVerifyStatus({ ok: res.ok, message: res.message });
    setVerifying(false);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSelectModel = (modelId: string) => {
    geminiClient.setActiveModel(modelId);
    setActiveModel(modelId);
    setSwitchedId(modelId);
    setTimeout(() => setSwitchedId(null), 1800);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none animate-fade-in"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl p-6 shadow-2xl flex flex-col gap-4 max-h-[88vh] overflow-y-auto custom-scrollbar"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#222229]">
          <div className="flex items-center gap-2">
            <Cpu size={15} className="text-[#FF5A1F]" />
            <span className="text-xs font-display font-bold tracking-wider text-[#FFFFFF] uppercase">
              GEMINI REST // MODEL DISCOVERY
            </span>
          </div>
          <button onClick={onClose} className="text-[#8A8A98] hover:text-[#FFFFFF] p-1 rounded-lg hover:bg-[#1E1E25] transition-colors">
            <X size={15} />
          </button>
        </div>

        {/* Top Info Bar: Status & Rescan */}
        <div className="p-3.5 rounded-2xl bg-[#16161B] border border-[#222229] flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Key size={13} className={isKeyLinked ? 'text-[#FF5A1F] shrink-0' : 'text-[#6E6E7C] shrink-0'} />
            <span className="text-[#A8A8B4] truncate">
              Status:{' '}
              <strong className={isKeyLinked ? 'text-[#FFFFFF]' : 'text-[#A8A8B4]'}>
                {isKeyLinked ? 'Linked · REST v1beta' : 'Offline · Local RAG Active'}
              </strong>
            </span>
          </div>

          <button
            onClick={() => fetchModels(keyInput)}
            disabled={loading}
            className="px-3 py-1.5 rounded-xl bg-[#1E1E25] hover:bg-[#26262F] text-[#D4D4DD] hover:text-[#FFFFFF] border border-[#2D2D36] text-[11px] font-medium flex items-center gap-1.5 transition-colors interactive-press shrink-0"
          >
            <RotateCw size={11} className={loading ? 'animate-spin text-[#FF5A1F]' : ''} />
            <span>RESCAN</span>
          </button>
        </div>

        {/* Gemini API Key Configuration */}
        <div className="p-4 rounded-2xl bg-[#16161B] border border-[#222229] space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#FFFFFF] font-semibold flex items-center gap-1.5">
              <Key size={13} className="text-[#FF5A1F]" />
              <span>GOOGLE GEMINI API KEY</span>
            </span>
            <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
              isKeyLinked
                ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]'
                : 'bg-[#101014] text-[#8A8A98] border-[#2D2D36]'
            }`}>
              {isKeyLinked ? 'ACTIVE' : 'NOT LINKED'}
            </span>
          </div>

          <form onSubmit={handleSaveKey} className="flex flex-wrap sm:flex-nowrap gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <input
                type={showKey ? 'text' : 'password'}
                value={keyInput}
                onChange={e => setKeyInput(e.target.value)}
                placeholder="Paste Google Gemini API key..."
                className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl px-3 py-2 text-xs text-[#FFFFFF] outline-none pr-8 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2.5 top-2.5 text-[#8A8A98] hover:text-[#FFFFFF] transition-colors"
              >
                {showKey ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs hover:bg-[#FF7340] transition-colors interactive-press"
            >
              {keySaved ? 'LINKED' : 'LINK KEY'}
            </button>
            <button
              type="button"
              onClick={handleVerifyKey}
              disabled={verifying}
              className="px-3.5 py-2 rounded-xl bg-[#101014] hover:bg-[#1E1E25] text-[#FFFFFF] font-semibold text-xs border border-[#2D2D36] hover:border-[#FF5A1F] transition-colors interactive-press"
            >
              {verifying ? 'TESTING...' : 'TEST'}
            </button>
          </form>
          {verifyStatus && (
            <div className={`text-[11px] p-2.5 rounded-xl border ${verifyStatus.ok ? 'border-[#FF5A1F]/40 bg-[#FF5A1F]/12 text-[#FF7847]' : 'border-red-500/40 bg-red-500/10 text-red-300'}`}>
              {verifyStatus.message}
            </div>
          )}
        </div>

        {/* Models List */}
        <div className="space-y-2.5">
          <div className="text-[11px] font-mono text-[#8A8A98] uppercase font-semibold flex items-center justify-between">
            <span>AVAILABLE MODELS ({models.length})</span>
            <span className="hidden sm:inline text-[#FF7847]">&gt;99% CONTEXT HEADROOM</span>
          </div>

          <div className="space-y-2.5">
            {models.map(m => {
              const isSelected = activeModel === m.id || activeModel === m.name;

              return (
                <div
                  key={m.id}
                  {...cursorSpotlightProps}
                  className={`cursor-spotlight p-4 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 ${
                    isSelected
                      ? 'border-[#FF5A1F] bg-[#16161B]'
                      : 'border-[#222229] bg-[#0A0A0D] hover:border-[#FF5A1F]/45'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="text-xs font-bold text-[#FFFFFF]">
                          {m.displayName}
                        </span>
                        <span className="bg-[#16161B] border border-[#2D2D36] rounded-md px-1.5 py-0.5 text-[10px] font-mono text-[#A8A8B4]">
                          {m.id}
                        </span>
                        {isSelected && (
                          <span className="bg-[#FF5A1F] text-[#FFFFFF] rounded-md px-1.5 py-0.5 text-[10px] font-bold">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#8A8A98] mt-1 leading-relaxed">
                        {m.description}
                      </p>
                    </div>

                    <button
                      onClick={() => handleSelectModel(m.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border shrink-0 flex items-center gap-1 transition-colors interactive-press ${
                        isSelected
                          ? 'bg-[#FFFFFF] text-[#050507] border-[#FFFFFF]'
                          : 'bg-[#16161B] hover:bg-[#1E1E25] text-[#FFFFFF] border-[#2D2D36] hover:border-[#FF5A1F]'
                      }`}
                    >
                      {switchedId === m.id ? (
                        <>
                          <Check size={11} className="text-[#050507]" />
                          <span>ACTIVATED</span>
                        </>
                      ) : isSelected ? (
                        <>
                          <Check size={11} className="text-[#050507]" />
                          <span>SELECTED</span>
                        </>
                      ) : (
                        <span>ACTIVATE</span>
                      )}
                    </button>
                  </div>

                  {/* Model Specs Bar */}
                  <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-[#222229] text-[10px] font-mono text-[#6E6E7C]">
                    <span>CONTEXT: <strong className="text-[#D4D4DD]">{m.inputTokenLimit.toLocaleString()}</strong></span>
                    <span>OUTPUT: <strong className="text-[#D4D4DD]">{m.outputTokenLimit.toLocaleString()}</strong></span>
                    <span>METHODS: <strong className="text-[#FF7847]">{m.supportedGenerationMethods.join(', ')}</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-[#222229] text-xs">
          <div className="flex items-center gap-2 text-[11px] font-mono text-[#8A8A98]">
            <Database size={12} className="text-[#FF5A1F]" />
            <span>LOCAL RAG: {totalChunksIndexed} CHUNKS</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs hover:bg-[#FF7340] transition-colors interactive-press"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
