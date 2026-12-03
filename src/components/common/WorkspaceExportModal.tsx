import React, { useState, useRef, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useDocuments } from '../../context/DocumentContext';
import { useTasks } from '../../context/TaskContext';
import { useBrowser } from '../../context/BrowserContext';
import { useRAG } from '../../context/RAGContext';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import {
  generateContextMd,
  generateBridgeScript,
  generateFullJsonBackup,
  restoreFromJsonBackup,
  triggerFileDownload
} from '../../services/workspaceExporter';
import {
  Download,
  FileText,
  Terminal,
  Database,
  Upload,
  X,
  Layers,
  Sparkles
} from 'lucide-react';

interface WorkspaceExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WorkspaceExportModal: React.FC<WorkspaceExportModalProps> = ({ isOpen, onClose }) => {
  const { spaces, activeSpace, members, activeMember, isAdmin } = useWorkspace();
  const { documents } = useDocuments();
  const { tasks } = useTasks();
  const { tabs } = useBrowser();
  const { totalChunksIndexed } = useRAG();

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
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

  const sharedTabs = tabs.filter(t => t.isShared);
  const spaceDocs = documents.filter(d => d.spaceId === activeSpace.id);
  const spaceTasks = tasks.filter(t => t.spaceId === activeSpace.id);

  // 1. Export context.md
  const handleDownloadContextMd = () => {
    try {
      const content = generateContextMd({
        space: activeSpace,
        member: activeMember,
        documents,
        tasks,
        sharedTabs
      });
      const filename = `whitespace_${activeSpace.slug}_context.md`;
      triggerFileDownload(filename, content, 'text/markdown');
      setFeedback(`DOWNLOADED ${filename} (${(content.length / 1024).toFixed(1)} KB)`);
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      setFeedback(`ERROR EXPORTING CONTEXT: ${err.message}`);
    }
  };

  // 2. Export wc_bridge.py
  const handleDownloadBridgeScript = () => {
    try {
      const script = generateBridgeScript(activeSpace.name);
      triggerFileDownload('wc_bridge.py', script, 'text/x-python');
      setFeedback('DOWNLOADED wc_bridge.py // READY FOR LOCAL PYTHON 3 RUN');
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      setFeedback(`ERROR GENERATING SCRIPT: ${err.message}`);
    }
  };

  // 3. Export Full JSON Backup (Admin Only — contains all team chats & members)
  const handleDownloadJsonBackup = () => {
    if (!isAdmin) return;
    try {
      let chatStore = undefined;
      try {
        const rawChat = localStorage.getItem('whitespace_chats_v1');
        if (rawChat) chatStore = JSON.parse(rawChat);
      } catch {
        // ignore
      }

      const jsonStr = generateFullJsonBackup({
        spaces,
        members,
        documents,
        tasks,
        tabs,
        chatStore
      });

      const filename = `whitespace_backup_${Date.now()}.json`;
      triggerFileDownload(filename, jsonStr, 'application/json');
      setFeedback(`DOWNLOADED COMPLETE SNAPSHOT (${(jsonStr.length / 1024).toFixed(1)} KB)`);
      setTimeout(() => setFeedback(null), 3000);
    } catch (err: any) {
      setFeedback(`ERROR EXPORTING JSON: ${err.message}`);
    }
  };

  // 4. Restore from JSON File (Admin Only)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) return;
    const file = e.target.files?.[0];
    if (!file) return;

    setIsRestoring(true);
    setFeedback(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = restoreFromJsonBackup(content);
      if (res.success) {
        setFeedback(`${res.message} // RELOADING IN 1.5S...`);
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } else {
        setFeedback(`RESTORE FAILED: ${res.message}`);
        setIsRestoring(false);
      }
    };
    reader.onerror = () => {
      setFeedback('ERROR READING BACKUP FILE');
      setIsRestoring(false);
    };
    reader.readAsText(file);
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
            <Download size={15} className="text-[#FF5A1F]" />
            <span className="text-xs font-display font-bold tracking-wider text-[#FFFFFF] uppercase">
              WORKSPACE EXPORT &amp; LOCAL AGENT BRIDGE
            </span>
          </div>
          <button onClick={onClose} className="text-[#8A8A98] hover:text-[#FFFFFF] p-1 rounded-lg hover:bg-[#1E1E25] transition-colors">
            <X size={15} />
          </button>
        </div>

        <p className="text-xs text-[#A8A8B4] leading-relaxed">
          Zero platform lock-in. Export active space context into Markdown, Python bridge script, or full JSON snapshots.
        </p>

        {/* Manifest Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-2xl bg-[#16161B] border border-[#222229] p-3.5 text-center">
          <div>
            <div className="text-sm font-mono font-bold text-[#FF5A1F]">{spaceDocs.length}</div>
            <div className="text-[10px] font-mono text-[#8A8A98]">SPACE DOCS</div>
          </div>
          <div>
            <div className="text-sm font-mono font-bold text-[#FFFFFF]">{spaceTasks.length}</div>
            <div className="text-[10px] font-mono text-[#8A8A98]">SPACE TASKS</div>
          </div>
          <div>
            <div className="text-sm font-mono font-bold text-[#FFFFFF]">{sharedTabs.length}</div>
            <div className="text-[10px] font-mono text-[#8A8A98]">SHARED TABS</div>
          </div>
          <div>
            <div className="text-sm font-mono font-bold text-[#FFFFFF]">{totalChunksIndexed}</div>
            <div className="text-[10px] font-mono text-[#8A8A98]">RAG CHUNKS</div>
          </div>
        </div>

        {/* Action Downloads */}
        <div className="space-y-2">
          <div className="text-[11px] font-mono font-bold text-[#A8A8B4] uppercase tracking-wider flex items-center gap-1.5">
            <Layers size={13} className="text-[#FF5A1F]" />
            <span>ONE-CLICK LOCAL EXPORTS</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {/* Download context.md */}
            <button
              onClick={handleDownloadContextMd}
              {...cursorSpotlightProps}
              className="cursor-spotlight p-3.5 rounded-2xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#222229] hover:border-[#FF5A1F]/60 text-left transition-colors flex flex-col justify-between group interactive-press"
            >
              <div className="flex items-center justify-between mb-2">
                <FileText size={15} className="text-[#FF5A1F]" />
                <span className="text-[10px] text-[#8A8A98] group-hover:text-[#FF7847] font-mono">MD</span>
              </div>
              <div>
                <div className="text-xs font-bold text-[#FFFFFF]">CONTEXT.MD</div>
                <div className="text-[11px] text-[#8A8A98]">Compiled space knowledge</div>
              </div>
            </button>

            {/* Download wc_bridge.py */}
            <button
              onClick={handleDownloadBridgeScript}
              {...cursorSpotlightProps}
              className="cursor-spotlight p-3.5 rounded-2xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#222229] hover:border-[#FF5A1F]/60 text-left transition-colors flex flex-col justify-between group interactive-press"
            >
              <div className="flex items-center justify-between mb-2">
                <Terminal size={15} className="text-[#FF5A1F]" />
                <span className="text-[10px] text-[#8A8A98] group-hover:text-[#FF7847] font-mono">PYTHON</span>
              </div>
              <div>
                <div className="text-xs font-bold text-[#FFFFFF]">WC_BRIDGE.PY</div>
                <div className="text-[11px] text-[#8A8A98]">Antigravity / Cursor sync</div>
              </div>
            </button>

            {/* Download JSON Backup (Admin Only) */}
            {isAdmin && (
              <button
                onClick={handleDownloadJsonBackup}
                {...cursorSpotlightProps}
                className="cursor-spotlight p-3.5 rounded-2xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#222229] hover:border-[#FF5A1F]/60 text-left transition-colors flex flex-col justify-between group interactive-press"
              >
                <div className="flex items-center justify-between mb-2">
                  <Database size={15} className="text-[#FF5A1F]" />
                  <span className="text-[10px] text-[#8A8A98] group-hover:text-[#FF7847] font-mono">JSON</span>
                </div>
                <div>
                  <div className="text-xs font-bold text-[#FFFFFF]">FULL BACKUP</div>
                  <div className="text-[11px] text-[#8A8A98]">All spaces &amp; chat logs</div>
                </div>
              </button>
            )}
          </div>
        </div>

        {/* Integration Instructions */}
        <div className="rounded-2xl bg-[#16161B] border border-[#222229] p-3.5 text-xs space-y-1.5">
          <div className="font-bold text-[#FFFFFF]">Local Agent Bridge Workflow</div>
          <ol className="list-decimal pl-4 space-y-1 text-[#A8A8B4] text-[11px] leading-relaxed">
            <li>Download <code className="text-[#FF7847]">context.md</code> and <code className="text-[#FF7847]">wc_bridge.py</code> into your project root.</li>
            <li>Run <code className="text-[#FFFFFF]">python wc_bridge.py</code> to generate <code className="text-[#FFFFFF]">.whitespace/</code> files.</li>
          </ol>
        </div>

        {/* JSON Restore Section (Admin Only) */}
        {isAdmin && (
          <div className="rounded-2xl bg-[#16161B] border border-[#222229] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#FFFFFF] flex items-center gap-1.5">
                <Upload size={13} className="text-[#FF5A1F]" />
                <span>RESTORE BACKUP</span>
              </span>
              <span className="text-[10px] font-mono text-[#8A8A98]">OVERWRITES LOCAL STORAGE</span>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <input
                type="file"
                ref={fileInputRef}
                accept=".json"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isRestoring}
                className="px-3.5 py-2 rounded-xl bg-[#101014] hover:bg-[#1E1E25] border border-[#2D2D36] hover:border-[#FF5A1F] text-xs font-semibold text-[#FFFFFF] flex items-center gap-2 transition-colors interactive-press"
              >
                <Upload size={13} className="text-[#FF5A1F]" />
                <span>{isRestoring ? 'VERIFYING...' : 'SELECT BACKUP .JSON'}</span>
              </button>
              <span className="text-[11px] text-[#8A8A98]">Schema verified before import.</span>
            </div>
          </div>
        )}

        {/* Feedback Banner */}
        {feedback && (
          <div className="p-3 rounded-xl bg-[#FF5A1F]/12 border border-[#FF5A1F]/40 text-xs text-[#FF7847] flex items-center gap-2">
            <Sparkles size={13} className="text-[#FF5A1F]" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Footer */}
        <div className="flex justify-end pt-2 border-t border-[#222229]">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs hover:bg-[#FF7340] transition-colors interactive-press"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
