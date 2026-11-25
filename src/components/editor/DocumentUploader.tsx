import React, { useState, useRef, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useDocuments } from '../../context/DocumentContext';
import { FORMAT_BADGES } from '../../services/documentParser';
import { UploadCloud, X, FileCheck, AlertCircle } from 'lucide-react';

interface DocumentUploaderProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DocumentUploader: React.FC<DocumentUploaderProps> = ({ isOpen, onClose }) => {
  const { activeSpace, setActiveView } = useWorkspace();
  const { ingestFiles } = useDocuments();
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successCount, setSuccessCount] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsProcessing(true);
    setErrorMessage(null);
    setSuccessCount(null);

    try {
      const ingested = await ingestFiles(activeSpace.id, files);
      setSuccessCount(ingested.length);
      setActiveView('editor');
      setTimeout(() => {
        onClose();
        setSuccessCount(null);
      }, 1200);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to ingest documents.';
      setErrorMessage(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none animate-fade-in"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-xl bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl shadow-2xl p-6 flex flex-col max-h-[88vh] overflow-y-auto custom-scrollbar"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#222229] mb-4">
          <div className="flex items-center gap-2">
            <UploadCloud size={16} className="text-[#FF5A1F]" />
            <span className="text-xs font-display font-bold tracking-wider text-[#FFFFFF] uppercase">
              DOCUMENT UPLOAD // {activeSpace.name}
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-[#8A8A98] hover:text-[#FFFFFF] p-1 rounded-lg hover:bg-[#1E1E25] transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[190px] ${
            isDragging
              ? 'border-[#FF5A1F] bg-[#FF5A1F]/10'
              : 'border-[#2D2D36] hover:border-[#FF5A1F]/60 bg-[#050507]'
          }`}
        >
          <UploadCloud size={32} className={`mb-3 ${isDragging ? 'text-[#FF5A1F]' : 'text-[#8A8A98]'}`} />
          <p className="text-xs font-bold text-[#FFFFFF] tracking-wider mb-1 uppercase">
            {isProcessing ? 'PARSING & INGESTING FILES...' : 'DROP FILES OR CLICK TO BROWSE'}
          </p>
          <p className="text-xs text-[#8A8A98]">
            Up to 5 MB per document · Instant local RAG indexing
          </p>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".txt,.md,.json,.csv,.py,.js,.ts,.html,.css,.yaml,.yml,.sql,.xml"
            className="hidden"
            onChange={onFileInputChange}
          />
        </div>

        {/* Status Feedback */}
        {errorMessage && (
          <div className="mt-3 p-2.5 rounded-xl bg-red-500/10 border border-red-500/40 text-xs text-red-200 flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successCount !== null && (
          <div className="mt-3 p-2.5 rounded-xl bg-[#FF5A1F]/15 border border-[#FF5A1F] text-xs text-[#FFFFFF] flex items-center gap-2">
            <FileCheck size={14} className="shrink-0 text-[#FF5A1F]" />
            <span>Ingested {successCount} document(s) into {activeSpace.name}</span>
          </div>
        )}

        {/* Supported Formats Strip */}
        <div className="mt-4 pt-3 border-t border-[#222229]">
          <div className="text-[10px] font-mono text-[#8A8A98] tracking-wider uppercase mb-2 font-bold">
            SUPPORTED EXTENSIONS
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(FORMAT_BADGES).map(([ext, badge]) => (
              <span
                key={ext}
                className="px-2 py-0.5 rounded-md border border-[#2D2D36] bg-[#16161B] text-[10px] font-mono font-bold text-[#D4D4DD]"
              >
                .{ext.toUpperCase()} ({badge})
              </span>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#2D2D36] hover:bg-[#1E1E25] text-[#A8A8B4] hover:text-[#FFFFFF] text-xs font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold hover:bg-[#FF7340] text-xs transition-colors wc-orange-glow interactive-press"
          >
            Select Files
          </button>
        </div>
      </div>
    </div>
  );
};
