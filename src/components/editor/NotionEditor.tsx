import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useDocuments } from '../../context/DocumentContext';
import { useRAG } from '../../context/RAGContext';
import { SlashCommandMenu } from './SlashCommandMenu';
import { DocumentUploader } from './DocumentUploader';
import { GoogleDriveModal } from './GoogleDriveModal';
import { FORMAT_BADGES, DOC_EXTENSION_BAR } from '../../services/documentParser';
import { predictLocalContinuation } from '../../services/docPredictor';
import { geminiClient } from '../../services/geminiClient';
import { DocumentFormat } from '../../types';
import {
  FileText,
  Eye,
  Columns,
  Edit3,
  Download,
  Trash2,
  Check,
  Plus,
  Copy,
  UploadCloud,
  Cloud,
  Sparkles,
  ChevronDown,
  Wand2,
  RotateCw
} from 'lucide-react';

/**
 * Computes caret pixel coordinates inside a textarea container so the slash
 * menu opens right beside the user's text cursor instead of a fixed corner.
 */
function getTextareaCaretPosition(
  textarea: HTMLTextAreaElement,
  caretIndex: number,
  container: HTMLElement
): { top: number; left: number } {
  const mirror = document.createElement('div');
  const style = window.getComputedStyle(textarea);
  const props = [
    'fontFamily',
    'fontSize',
    'fontWeight',
    'lineHeight',
    'letterSpacing',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'borderTopWidth',
    'borderLeftWidth',
    'boxSizing'
  ] as const;

  mirror.style.position = 'absolute';
  mirror.style.visibility = 'hidden';
  mirror.style.whiteSpace = 'pre-wrap';
  mirror.style.wordWrap = 'break-word';
  mirror.style.overflow = 'hidden';
  mirror.style.width = `${textarea.clientWidth}px`;
  props.forEach(p => {
    (mirror.style as any)[p] = style[p];
  });

  mirror.textContent = textarea.value.substring(0, caretIndex);
  const marker = document.createElement('span');
  marker.textContent = '|';
  mirror.appendChild(marker);
  document.body.appendChild(mirror);

  const markerTop = marker.offsetTop - textarea.scrollTop;
  const markerLeft = marker.offsetLeft - textarea.scrollLeft;
  document.body.removeChild(mirror);

  const maxLeft = Math.max(16, container.clientWidth - 304);
  const maxTop = Math.max(16, container.clientHeight - 250);

  return {
    top: Math.max(12, Math.min(maxTop, markerTop + 34)),
    left: Math.max(12, Math.min(maxLeft, markerLeft + 16))
  };
}

export const NotionEditor: React.FC = () => {
  const { activeSpace, geminiKey, isKeyLinked } = useWorkspace();
  const {
    activeDocument,
    activeDocumentId,
    getDocumentsForSpace,
    setActiveDocumentId,
    updateDocument,
    deleteDocument,
    createDocument,
    ingestFiles
  } = useDocuments();
  const { searchRAG, formatContextBundle } = useRAG();

  const [title, setTitle] = useState(() => activeDocument?.title || '');
  const [content, setContent] = useState(() => activeDocument?.content || '');
  const [viewMode, setViewMode] = useState<'edit' | 'split' | 'preview'>(() =>
    activeDocument?.format === 'md' || activeDocument?.format === 'html' ? 'split' : 'edit'
  );
  const manualViewModeRef = useRef<boolean>(false);
  const [splitPercent, setSplitPercent] = useState(50);
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [showExtBar, setShowExtBar] = useState(false);
  const [aiGuessEnabled, setAiGuessEnabled] = useState(true);
  const [ghostSuggestion, setGhostSuggestion] = useState('');
  const [isAiPredicting, setIsAiPredicting] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [showUploaderModal, setShowUploaderModal] = useState(false);
  const [showDriveModal, setShowDriveModal] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [cursorLineCol, setCursorLineCol] = useState<{ line: number; col: number }>({ line: 1, col: 1 });

  const spaceDocs = getDocumentsForSpace(activeSpace.id);
  useEffect(() => {
    if (!activeDocument || activeDocument.spaceId !== activeSpace.id) {
      if (spaceDocs.length > 0) {
        setActiveDocumentId(spaceDocs[0].id);
      }
    }
  }, [activeSpace.id, activeDocument, spaceDocs, setActiveDocumentId]);

  const [slashMenuOpen, setSlashMenuOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState('');
  const [slashPosition, setSlashPosition] = useState<{ top: number; left: number }>({ top: 48, left: 16 });
  const [slashTriggerIndex, setSlashTriggerIndex] = useState<number | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const editorPaneRef = useRef<HTMLDivElement>(null);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const aiPredictTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncedDocIdRef = useRef<string | null>(activeDocument?.id || null);

  // Sync local editor state when switching documents without triggering SAVING flash
  useEffect(() => {
    if (activeDocument) {
      syncedDocIdRef.current = activeDocument.id;
      setTitle(activeDocument.title);
      setContent(activeDocument.content);
      setGhostSuggestion('');
      setIsSaving(false);
      setConfirmDelete(false);
      if (!manualViewModeRef.current) {
        setViewMode(activeDocument.format === 'md' || activeDocument.format === 'html' ? 'split' : 'edit');
      }
    } else {
      syncedDocIdRef.current = null;
      setTitle('');
      setContent('');
      setGhostSuggestion('');
      setIsSaving(false);
      setConfirmDelete(false);
    }
  }, [activeDocumentId, activeDocument?.id]);

  // Debounced auto-save only when active doc matches synced state and user modified it
  useEffect(() => {
    if (!activeDocument || syncedDocIdRef.current !== activeDocument.id) return;
    if (title === activeDocument.title && content === activeDocument.content) {
      setIsSaving(false);
      return;
    }

    setIsSaving(true);
    const timer = setTimeout(() => {
      updateDocument(activeDocument.id, { title, content });
      setIsSaving(false);
    }, 350);

    return () => clearTimeout(timer);
  }, [title, content, activeDocument, updateDocument]);

  // Cursor-draggable split pane resizing
  useEffect(() => {
    if (!isResizingSplit) return;

    const handleMove = (e: PointerEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.max(25, Math.min(75, Math.round(pct * 10) / 10)));
    };

    const handleUp = () => setIsResizingSplit(false);

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [isResizingSplit]);

  const metrics = useMemo(() => {
    const chars = content.length;
    const words = content.trim().split(/\s+/).filter(Boolean).length;
    const lines = content.split('\n').length;
    return { chars, words, lines };
  }, [content]);

  const jsonValidation = useMemo(() => {
    if (!activeDocument || activeDocument.format !== 'json') return null;
    if (!content.trim()) return { valid: true, msg: 'Valid JSON' };
    try {
      JSON.parse(content);
      return { valid: true, msg: 'Valid JSON' };
    } catch (e: any) {
      return { valid: false, msg: e?.message?.slice(0, 45) || 'Invalid JSON' };
    }
  }, [activeDocument?.format, content]);

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 2400);
  };

  const updateCursorMeta = (ta: HTMLTextAreaElement) => {
    const pos = ta.selectionStart || 0;
    const before = ta.value.slice(0, pos);
    const lines = before.split('\n');
    setCursorLineCol({ line: lines.length, col: (lines[lines.length - 1]?.length || 0) + 1 });
  };

  const updateGhostPrediction = (newText: string, cursorPos: number) => {
    if (!activeDocument || !aiGuessEnabled) {
      setGhostSuggestion('');
      return;
    }

    const localPred = predictLocalContinuation(newText, cursorPos, activeDocument.format, spaceDocs);
    setGhostSuggestion(localPred || '');

    if (aiPredictTimerRef.current) clearTimeout(aiPredictTimerRef.current);
    const atEndOrLineBreak = cursorPos === newText.length || newText[cursorPos] === '\n';
    if (isKeyLinked && geminiKey && atEndOrLineBreak && newText.trim().length >= 8) {
      aiPredictTimerRef.current = setTimeout(async () => {
        setIsAiPredicting(true);
        const ragHint = spaceDocs.slice(0, 3).map(d => `${d.title}: ${d.content.slice(0, 180)}`).join('\n');
        const aiPred = await geminiClient.completeInline(
          geminiKey,
          activeDocument.format,
          title || activeDocument.title,
          newText.slice(0, cursorPos),
          ragHint
        );
        setIsAiPredicting(false);
        if (aiPred && aiPred.trim()) {
          setGhostSuggestion(aiPred);
        }
      }, 750);
    }
  };

  useEffect(() => {
    return () => {
      if (aiPredictTimerRef.current) clearTimeout(aiPredictTimerRef.current);
    };
  }, []);

  const acceptGhostSuggestion = () => {
    if (!ghostSuggestion || !textareaRef.current) return;
    const ta = textareaRef.current;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const updated = content.slice(0, start) + ghostSuggestion + content.slice(end);
    const nextPos = start + ghostSuggestion.length;
    setContent(updated);
    setGhostSuggestion('');
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.selectionStart = textareaRef.current.selectionEnd = nextPos;
      }
    }, 0);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value;
    const cursor = e.target.selectionStart;
    setContent(newText);
    updateCursorMeta(e.target);
    updateGhostPrediction(newText, cursor);

    const textBeforeCursor = newText.substring(0, cursor);
    const lastSlashIndex = textBeforeCursor.lastIndexOf('/');

    if (lastSlashIndex !== -1) {
      const charBeforeSlash = lastSlashIndex > 0 ? textBeforeCursor[lastSlashIndex - 1] : '\n';
      const textAfterSlash = textBeforeCursor.substring(lastSlashIndex + 1);
      if (
        (charBeforeSlash === '\n' || charBeforeSlash === ' ' || lastSlashIndex === 0) &&
        !textAfterSlash.includes('\n') &&
        textAfterSlash.length <= 15
      ) {
        setSlashTriggerIndex(lastSlashIndex);
        setSlashQuery(textAfterSlash);
        if (textareaRef.current && editorPaneRef.current) {
          setSlashPosition(getTextareaCaretPosition(textareaRef.current, lastSlashIndex, editorPaneRef.current));
        }
        setSlashMenuOpen(true);
        return;
      }
    }

    setSlashMenuOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab' && !slashMenuOpen) {
      e.preventDefault();
      if (ghostSuggestion) {
        acceptGhostSuggestion();
        return;
      }
      const start = e.currentTarget.selectionStart;
      const end = e.currentTarget.selectionEnd;
      const updated = content.substring(0, start) + '  ' + content.substring(end);
      setContent(updated);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 2;
        }
      }, 0);
    } else if (e.key === 'Escape' && ghostSuggestion) {
      setGhostSuggestion('');
    } else if ((e.ctrlKey || e.metaKey) && e.code === 'Space') {
      e.preventDefault();
      if (textareaRef.current) {
        updateGhostPrediction(content, textareaRef.current.selectionStart);
      }
    }
  };

  const handleSelectSlashCommand = async (template: string) => {
    if (slashTriggerIndex === null || !textareaRef.current) return;
    const cursor = textareaRef.current.selectionStart;
    const before = content.substring(0, slashTriggerIndex);
    const after = content.substring(cursor);

    if (template.includes('[AI-SYNTHESIS // DIRECTIVE]')) {
      setSlashMenuOpen(false);
      setContent(before + after);
      await handleAiAssistInDoc('Synthesize and expand this document based on current project context');
      return;
    }

    const newContent = before + template + after;
    setContent(newContent);
    setSlashMenuOpen(false);

    const newCursorPos = before.length + template.length;
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.selectionStart = textareaRef.current.selectionEnd = newCursorPos;
      }
    }, 10);
  };

  const handleSwitchFormat = (newFmt: DocumentFormat) => {
    if (!activeDocument) return;
    updateDocument(activeDocument.id, { format: newFmt });
    const extMeta = DOC_EXTENSION_BAR.find(x => x.format === newFmt);
    if (!content.trim() && extMeta?.starter) {
      setContent(extMeta.starter);
    }
    setShowExtBar(false);
    showToast(`Switched to .${newFmt.toUpperCase()}`);
  };

  const handlePrettifyJson = () => {
    try {
      const formatted = JSON.stringify(JSON.parse(content), null, 2);
      setContent(formatted);
      showToast('Formatted JSON');
    } catch {
      showToast('Fix JSON syntax errors first');
    }
  };

  const handleAiAssistInDoc = async (instruction?: string) => {
    if (!activeDocument || isSynthesizing) return;
    if (!isKeyLinked || !geminiKey) {
      showToast('Link Gemini key in TopBar to run AI Write');
      return;
    }
    setIsSynthesizing(true);
    try {
      const rag = searchRAG(title + ' ' + content.slice(0, 300), 'active', 3);
      const ragBundle = rag.matches.length > 0 ? formatContextBundle(rag.matches) : '';
      const sys = `You are Whitty AI embedded inside WHITESPACE Docs.\n` +
        `Active Space: ${activeSpace.name}\n${activeSpace.soulMd}\n${ragBundle}\n` +
        `Return clean raw ${activeDocument.format.toUpperCase()} content directly without wrapping markdown code fences unless the file format is .md.`;
      const prompt = instruction || `Continue or complete this .${activeDocument.format} file cleanly:\n\nTitle: ${title}\n\n${content.slice(-2500)}`;
      const reply = await geminiClient.generateContent(geminiKey, geminiClient.getActiveModel(), sys, prompt);
      if (reply) {
        const cleanReply = activeDocument.format === 'md' ? reply : reply.replace(/^```[\w]*\n?|```$/g, '').trim();
        const appended = content.trim() ? `${content.trimEnd()}\n\n${cleanReply}` : cleanReply;
        setContent(appended);
        showToast('Generated into document');
      }
    } catch (err: any) {
      showToast(`AI Error: ${err?.message?.slice(0, 40) || 'Failed'}`);
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleExport = () => {
    if (!activeDocument) return;
    const ext = activeDocument.format || 'txt';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title || 'document'}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCanvasDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer?.types?.includes('Files')) {
      e.preventDefault();
      setIsDraggingFile(true);
    }
  };

  const handleCanvasDrop = async (e: React.DragEvent) => {
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      e.preventDefault();
      setIsDraggingFile(false);
      const ingested = await ingestFiles(activeSpace.id, e.dataTransfer.files);
      if (ingested.length > 0) {
        showToast(`Imported ${ingested.length} file(s)`);
      }
    }
  };

  const handleDirectFileClick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const ingested = await ingestFiles(activeSpace.id, e.target.files);
      if (ingested.length > 0) {
        showToast(`Imported ${ingested.length} file(s)`);
      }
      e.target.value = '';
    }
  };

  const toggleTodoItem = (targetLineText: string) => {
    const lines = content.split('\n');
    const newLines = lines.map(line => {
      if (line.trim() === targetLineText.trim()) {
        if (line.includes('- [ ]')) return line.replace('- [ ]', '- [x]');
        if (line.includes('- [x]')) return line.replace('- [x]', '- [ ]');
      }
      return line;
    });
    setContent(newLines.join('\n'));
  };

  const renderPreview = () => {
    if (!activeDocument) return null;

    if (activeDocument.format === 'html') {
      return (
        <iframe
          title="HTML Document Live Preview"
          srcDoc={content}
          sandbox="allow-scripts"
          className="w-full h-full min-h-[300px] border-none bg-white rounded-xl"
        />
      );
    }

    if (activeDocument.format === 'csv') {
      const rows = content.trim().split('\n').map(r => r.split(','));
      if (rows.length > 0) {
        const [header, ...body] = rows;
        return (
          <div className="overflow-x-auto border border-[#2D2D36] rounded-xl">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-[#141418] border-b border-[#2D2D36]">
                  {header.map((c, idx) => (
                    <th key={idx} className="p-2.5 font-bold text-[#FF7847] border-r border-[#222229] last:border-r-0">{c.trim()}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {body.map((r, rIdx) => (
                  <tr key={rIdx} className="border-b border-[#1A1A20] hover:bg-[#121216]">
                    {r.map((c, cIdx) => (
                      <td key={cIdx} className="p-2 text-[#D4D4DD] border-r border-[#1A1A20] last:border-r-0">{c.trim()}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
    }

    if (['py', 'json', 'js', 'ts', 'css', 'yaml', 'sql', 'xml'].includes(activeDocument.format)) {
      const codeLines = content.split('\n');
      return (
        <div className="rounded-xl border border-[#2D2D36] bg-[#050507] overflow-hidden">
          <div className="px-3.5 py-2 bg-[#101014] border-b border-[#222229] flex items-center justify-between text-xs">
            <span className="font-mono font-bold text-[#FF5A1F]">
              {title}.{activeDocument.format}
            </span>
            <button
              onClick={() => {
                navigator.clipboard.writeText(content);
                setCopiedCodeId('full-doc');
                setTimeout(() => setCopiedCodeId(null), 1500);
              }}
              className="flex items-center gap-1 text-[#8A8A98] hover:text-[#FFFFFF] font-mono text-[11px]"
            >
              {copiedCodeId === 'full-doc' ? <Check size={12} className="text-[#FF5A1F]" /> : <Copy size={12} />}
              <span>{copiedCodeId === 'full-doc' ? 'COPIED' : 'COPY'}</span>
            </button>
          </div>
          <div className="p-3 overflow-x-auto font-mono text-xs leading-relaxed">
            {codeLines.map((ln, idx) => (
              <div key={idx} className="flex gap-3 hover:bg-[#101015] px-1 rounded">
                <span className="w-7 text-right text-[#52525E] select-none shrink-0">{idx + 1}</span>
                <span className="text-[#E4E4E7] whitespace-pre">{ln || ' '}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    const lines = content.split('\n');
    const elements: React.ReactNode[] = [];
    let inCodeBlock = false;
    let codeLanguage = '';
    let codeBuffer: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim().startsWith('```')) {
        if (inCodeBlock) {
          const codeString = codeBuffer.join('\n');
          const blockId = `code-${elements.length}`;
          elements.push(
            <div key={blockId} className="my-3 border border-[#2D2D36] bg-[#0A0A0D] rounded-xl overflow-hidden shadow-sm">
              <div className="flex items-center justify-between px-3.5 py-1.5 bg-[#121216] border-b border-[#222229] text-[11px] text-[#8A8A98]">
                <span className="font-bold text-[#FF5A1F]">{codeLanguage.toUpperCase() || 'CODE'}</span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(codeString);
                    setCopiedCodeId(blockId);
                    setTimeout(() => setCopiedCodeId(null), 1500);
                  }}
                  className="hover:text-[#FFFFFF] flex items-center gap-1 font-mono transition-colors"
                >
                  {copiedCodeId === blockId ? <Check size={11} className="text-[#FF5A1F]" /> : <Copy size={11} />}
                  <span>{copiedCodeId === blockId ? 'COPIED' : 'COPY'}</span>
                </button>
              </div>
              <pre className="p-3.5 text-xs font-mono text-[#E4E4E7] overflow-x-auto whitespace-pre custom-scrollbar">
                {codeString}
              </pre>
            </div>
          );
          codeBuffer = [];
          inCodeBlock = false;
        } else {
          inCodeBlock = true;
          codeLanguage = line.trim().replace(/^```/, '');
        }
        continue;
      }
      if (inCodeBlock) {
        codeBuffer.push(line);
        continue;
      }
      if (line.trim() === '---' || line.trim() === '***') {
        elements.push(<hr key={i} className="my-4 border-[#222229]" />);
        continue;
      }
      if (line.startsWith('# ')) {
        elements.push(<h1 key={i} className="text-xl font-display font-extrabold text-[#FFFFFF] mt-5 mb-2.5 pb-2 border-b border-[#222229]">{line.substring(2)}</h1>);
        continue;
      }
      if (line.startsWith('## ')) {
        elements.push(<h2 key={i} className="text-base font-display font-bold text-[#FFFFFF] mt-4 mb-2 pb-1 border-b border-[#222229]">{line.substring(3)}</h2>);
        continue;
      }
      if (line.startsWith('### ')) {
        elements.push(<h3 key={i} className="text-sm font-display font-bold text-[#FF7847] mt-3 mb-1.5">{line.substring(4)}</h3>);
        continue;
      }
      if (line.trim().startsWith('- [ ]') || line.trim().startsWith('- [x]')) {
        const isChecked = line.trim().startsWith('- [x]');
        const text = line.replace(/^- \[( |x)\]/, '').trim();
        elements.push(
          <div key={i} onClick={() => toggleTodoItem(line)} className="flex items-center gap-2.5 py-1 text-sm font-sans text-[#FFFFFF] cursor-pointer hover:text-[#FF7847]">
            {isChecked ? (
              <span className="p-0.5 border border-[#FF7847] bg-[#FF5A1F] rounded text-[#FFFFFF]"><Check size={12} strokeWidth={3} /></span>
            ) : (
              <span className="w-4 h-4 border border-[#34343F] rounded bg-[#101014] inline-block" />
            )}
            <span className={isChecked ? 'line-through text-[#6E6E7C]' : 'text-[#FFFFFF]'}>{text}</span>
          </div>
        );
        continue;
      }
      if (line.startsWith('> ')) {
        elements.push(<blockquote key={i} className="my-2 pl-3.5 border-l-2 border-[#FF5A1F] bg-[#101014] py-2 rounded-r-xl text-xs font-mono text-[#D4D4DD]">{line.substring(2)}</blockquote>);
        continue;
      }
      if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
        elements.push(
          <div key={i} className="flex items-start gap-2.5 py-0.5 text-sm font-sans text-[#D4D4DD] pl-2">
            <span className="text-[#FF5A1F] font-bold mt-0.5">•</span>
            <span>{line.trim().substring(2)}</span>
          </div>
        );
        continue;
      }
      if (!line.trim()) {
        elements.push(<div key={i} className="h-2.5" />);
        continue;
      }
      elements.push(<p key={i} className="text-sm font-sans text-[#D4D4DD] leading-relaxed my-1">{line}</p>);
    }
    return elements;
  };

  if (!activeDocument) {
    return (
      <div
        onDragOver={handleCanvasDragOver}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={handleCanvasDrop}
        className="h-full border border-[#222229] bg-[#0A0A0D] rounded-2xl p-8 flex flex-col items-center justify-center font-sans select-none relative"
      >
        <div className="w-14 h-14 rounded-2xl bg-[#FF5A1F]/12 border border-[#FF5A1F]/40 flex items-center justify-center mb-4 text-[#FF5A1F]">
          <FileText size={26} />
        </div>
        <h2 className="text-sm font-display font-bold text-[#FFFFFF] mb-1.5">
          No Document Selected
        </h2>
        <p className="text-xs text-[#8A8A98] max-w-sm text-center mb-6 leading-relaxed">
          Create a document, drop files here, or import directly from Google Drive.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            onClick={() => createDocument(activeSpace.id, 'UNTITLED_DOC', '', 'txt')}
            className="interactive-press px-4 py-2 bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs rounded-xl hover:bg-[#FF7340] flex items-center gap-1.5 transition-all wc-orange-glow"
          >
            <Plus size={14} />
            <span>New Document</span>
          </button>
          <button
            onClick={() => setShowUploaderModal(true)}
            className="interactive-press px-4 py-2 bg-[#16161B] text-[#FFFFFF] font-semibold text-xs rounded-xl border border-[#2D2D36] hover:border-[#FF5A1F] flex items-center gap-1.5 transition-all"
          >
            <UploadCloud size={14} />
            <span>Upload</span>
          </button>
          <button
            onClick={() => setShowDriveModal(true)}
            className="interactive-press px-4 py-2 bg-[#16161B] text-[#FFFFFF] font-semibold text-xs rounded-xl border border-[#2D2D36] hover:border-[#FF5A1F] flex items-center gap-1.5 transition-all"
          >
            <Cloud size={14} />
            <span>Drive</span>
          </button>
        </div>

        <DocumentUploader isOpen={showUploaderModal} onClose={() => setShowUploaderModal(false)} />
        <GoogleDriveModal isOpen={showDriveModal} onClose={() => setShowDriveModal(false)} />
      </div>
    );
  }

  const formatBadge = FORMAT_BADGES[activeDocument.format] || activeDocument.format.toUpperCase();

  return (
    <div
      onDragOver={handleCanvasDragOver}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={handleCanvasDrop}
      className="h-full border border-[#222229] bg-[#050507] rounded-2xl flex flex-col font-mono select-none overflow-hidden relative shadow-lg"
    >
      {isDraggingFile && (
        <div className="absolute inset-0 bg-[#050507]/90 border-2 border-dashed border-[#FF5A1F] rounded-2xl z-50 flex flex-col items-center justify-center gap-3 pointer-events-none">
          <UploadCloud size={40} className="text-[#FF5A1F] animate-bounce" />
          <div className="text-sm font-display font-bold text-[#FFFFFF]">Drop files to import into {activeSpace.name}</div>
        </div>
      )}

      {/* 1. Streamlined Top Header Bar */}
      <div className="h-12 border-b border-[#222229] px-3 sm:px-4 flex items-center justify-between bg-[#0A0A0D] shrink-0 gap-2 overflow-hidden">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <button
            type="button"
            onClick={() => setShowExtBar(!showExtBar)}
            title="Click to switch file extension (.txt, .json, .py, .html, .js, ...)"
            className={`interactive-press px-2.5 py-1 text-[11px] font-bold border rounded-lg flex items-center gap-1 shrink-0 transition-all ${
              showExtBar
                ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847] wc-orange-glow'
                : 'bg-[#16161B] hover:bg-[#1E1E25] text-[#FF7847] border-[#FF5A1F]/40 hover:border-[#FF5A1F]'
            }`}
          >
            <span>.{formatBadge}</span>
            <ChevronDown size={12} className={`transition-transform duration-150 ${showExtBar ? 'rotate-180' : ''}`} />
          </button>

          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Document title..."
            className="bg-transparent border-b border-transparent focus:border-[#FF5A1F] font-display text-sm font-bold text-[#FFFFFF] tracking-tight outline-none py-1 flex-1 min-w-[80px] transition-colors"
          />

          {statusNotice && (
            <span className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 text-[#FF7847] text-[11px] shrink-0">
              <Check size={11} className="text-[#FF5A1F]" />
              <span>{statusNotice}</span>
            </span>
          )}
        </div>

        {/* Clean Action Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {jsonValidation && (
            <button
              onClick={handlePrettifyJson}
              title={jsonValidation.msg}
              className={`hidden md:flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold ${
                jsonValidation.valid
                  ? 'border-[#2D2D36] bg-[#16161B] text-[#D4D4DD] hover:border-[#FF5A1F]'
                  : 'border-red-500/40 bg-red-500/10 text-red-300'
              }`}
            >
              <span>{jsonValidation.valid ? 'FORMAT JSON' : 'INVALID JSON'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setAiGuessEnabled(!aiGuessEnabled);
              setGhostSuggestion('');
            }}
            title="Toggle real-time AI & pattern autocomplete"
            className={`interactive-press px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
              aiGuessEnabled
                ? 'bg-[#FF5A1F]/15 border-[#FF5A1F]/45 text-[#FF7847]'
                : 'bg-[#101014] border-[#222229] text-[#6E6E7C] hover:text-[#D4D4DD]'
            }`}
          >
            <Sparkles size={12} className={aiGuessEnabled ? 'text-[#FF5A1F]' : 'text-[#6E6E7C]'} />
            <span className="hidden sm:inline">AI Guess: {aiGuessEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleAiAssistInDoc()}
            disabled={isSynthesizing}
            title="Ask Whitty AI to continue or complete this file"
            className="interactive-press px-2.5 py-1 rounded-lg border border-[#FF7847] hover:bg-[#FF7340] bg-[#FF5A1F] text-[#FFFFFF] text-[11px] font-bold flex items-center gap-1 transition-colors"
          >
            {isSynthesizing ? <RotateCw size={12} className="animate-spin" /> : <Wand2 size={12} />}
            <span className="hidden md:inline">AI Write</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".txt,.md,.json,.csv,.py,.js,.ts,.html,.css,.yaml,.yml,.sql,.xml"
            className="hidden"
            onChange={handleDirectFileClick}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Upload local file (or drag & drop anywhere)"
            className="interactive-press px-2.5 py-1 rounded-lg border border-[#2D2D36] hover:border-[#FF5A1F] bg-[#16161B] text-[#D4D4DD] hover:text-[#FFFFFF] text-[11px] font-semibold flex items-center gap-1 transition-colors"
          >
            <UploadCloud size={12} />
            <span className="hidden lg:inline">Upload</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDriveModal(true)}
            title="Import file from Google Drive"
            className="interactive-press px-2.5 py-1 rounded-lg border border-[#2D2D36] hover:border-[#FF5A1F] bg-[#16161B] text-[#D4D4DD] hover:text-[#FFFFFF] text-[11px] font-semibold flex items-center gap-1 transition-colors"
          >
            <Cloud size={12} />
            <span className="hidden lg:inline">Drive</span>
          </button>

          <div className="hidden lg:flex items-center text-[10px] font-bold pl-1.5 border-l border-[#222229]">
            {isSaving ? (
              <span className="text-[#FF7847] animate-pulse">SAVING...</span>
            ) : (
              <span className="text-[#6E6E7C] flex items-center gap-1">
                <Check size={11} className="text-[#FF5A1F]" /> SAVED
              </span>
            )}
          </div>

          <div className="flex items-center border border-[#2D2D36] bg-[#101014] rounded-xl p-0.5 gap-0.5">
            <button
              onClick={() => {
                manualViewModeRef.current = true;
                setViewMode('edit');
              }}
              title="Editor View"
              className={`p-1.5 rounded-lg text-xs transition-colors ${viewMode === 'edit' ? 'bg-[#FFFFFF] text-[#050507]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'}`}
            >
              <Edit3 size={12} />
            </button>
            <button
              onClick={() => {
                manualViewModeRef.current = true;
                setViewMode('split');
              }}
              title="Split View (Drag divider to resize)"
              className={`p-1.5 rounded-lg text-xs transition-colors ${viewMode === 'split' ? 'bg-[#FFFFFF] text-[#050507]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'}`}
            >
              <Columns size={12} />
            </button>
            <button
              onClick={() => {
                manualViewModeRef.current = true;
                setViewMode('preview');
              }}
              title="Preview View"
              className={`p-1.5 rounded-lg text-xs transition-colors ${viewMode === 'preview' ? 'bg-[#FFFFFF] text-[#050507]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'}`}
            >
              <Eye size={12} />
            </button>
          </div>

          <button
            onClick={handleExport}
            title={`Download as .${activeDocument.format}`}
            className="interactive-press p-1.5 border border-[#2D2D36] hover:border-[#FF5A1F] rounded-xl text-[#8A8A98] hover:text-[#FFFFFF] transition-colors"
          >
            <Download size={13} />
          </button>

          {confirmDelete ? (
            <button
              onClick={() => {
                deleteDocument(activeDocument.id);
                setConfirmDelete(false);
              }}
              onBlur={() => setConfirmDelete(false)}
              autoFocus
              className="px-2 py-1 rounded-xl bg-red-600 text-[#FFFFFF] text-[10px] font-bold transition-colors"
            >
              Confirm?
            </button>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              title="Delete Document"
              className="interactive-press p-1.5 border border-[#2D2D36] hover:border-red-500 rounded-xl text-[#8A8A98] hover:text-red-400 transition-colors"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>

      {/* 2. Scrollable Extension Selector Bar */}
      {showExtBar && (
        <div className="bg-[#0A0A0D] border-b border-[#222229] px-4 py-2 flex items-center gap-2 overflow-x-auto custom-scrollbar shrink-0">
          <span className="text-[10px] font-bold text-[#8A8A98] uppercase shrink-0 mr-1">
            SELECT FORMAT:
          </span>
          {DOC_EXTENSION_BAR.map(item => {
            const isActive = activeDocument.format === item.format;
            return (
              <button
                key={item.format}
                type="button"
                onClick={() => handleSwitchFormat(item.format)}
                className={`interactive-press px-3 py-1 rounded-full text-xs font-mono font-bold border shrink-0 transition-all flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847] wc-orange-glow'
                    : 'bg-[#16161B] text-[#D4D4DD] border-[#2D2D36] hover:border-[#FF5A1F] hover:text-[#FFFFFF]'
                }`}
              >
                <span>{item.ext}</span>
                <span className={`text-[10px] font-sans ${isActive ? 'text-[#FFE2D6]' : 'text-[#8A8A98]'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* 3. Main Editor & Live Preview Area with Cursor-Draggable Split Resizer */}
      <div
        ref={splitContainerRef}
        className={`flex-1 flex flex-col lg:flex-row overflow-hidden relative min-h-0 ${
          isResizingSplit ? 'cursor-col-resize select-none' : ''
        }`}
      >
        {(viewMode === 'edit' || viewMode === 'split') && (
          <div
            style={viewMode === 'split' ? { flexBasis: `${splitPercent}%` } : undefined}
            className={`min-h-0 flex flex-col ${
              viewMode === 'split' ? 'flex-1 lg:flex-none lg:shrink-0 border-b lg:border-b-0 border-[#222229]' : 'w-full flex-1'
            }`}
          >
            <div ref={editorPaneRef} className="flex-1 p-4 overflow-hidden relative flex flex-col bg-[#050507]">
              <textarea
                ref={textareaRef}
                value={content}
                onChange={handleTextChange}
                onClick={e => updateCursorMeta(e.currentTarget)}
                onKeyUp={e => updateCursorMeta(e.currentTarget)}
                onKeyDown={handleKeyDown}
                placeholder={`Write .${activeDocument.format.toUpperCase()} — type '/' for blocks...`}
                className="w-full h-full bg-transparent text-[#FFFFFF] text-xs font-mono outline-none resize-none leading-relaxed selection:bg-[#FF5A1F] selection:text-[#050507] custom-scrollbar select-text"
                autoFocus
                spellCheck={activeDocument.format === 'txt' || activeDocument.format === 'md'}
              />

              {(ghostSuggestion || isAiPredicting) && (
                <div className="mt-2 p-2.5 rounded-xl bg-[#101014] border border-[#FF5A1F]/45 flex items-center justify-between gap-3 shrink-0 shadow-lg">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Sparkles size={13} className={`text-[#FF5A1F] shrink-0 ${isAiPredicting ? 'animate-spin' : ''}`} />
                    <span className="text-[11px] font-mono text-[#8A8A98] shrink-0">
                      {isAiPredicting ? 'Thinking...' : 'Suggestion:'}
                    </span>
                    <code className="text-xs font-mono text-[#E4E4E7] truncate">
                      {ghostSuggestion.replace(/\n/g, ' ↵ ')}
                    </code>
                  </div>
                  {ghostSuggestion && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={acceptGhostSuggestion}
                        className="px-2.5 py-1 rounded-lg bg-[#FF5A1F] text-[#FFFFFF] font-bold text-[10px]"
                      >
                        Tab
                      </button>
                      <button
                        type="button"
                        onClick={() => setGhostSuggestion('')}
                        className="px-2 py-1 rounded-lg bg-[#16161B] text-[#8A8A98] hover:text-[#FFFFFF] text-[10px]"
                      >
                        Esc
                      </button>
                    </div>
                  )}
                </div>
              )}

              <SlashCommandMenu
                isOpen={slashMenuOpen}
                query={slashQuery}
                onSelect={handleSelectSlashCommand}
                onClose={() => setSlashMenuOpen(false)}
                position={slashPosition}
              />
            </div>

            <div className="h-7 border-t border-[#222229] px-3.5 bg-[#0A0A0D] flex items-center justify-between text-[10px] text-[#6E6E7C]">
              <span>
                {metrics.words} words · {metrics.chars} chars · {metrics.lines} lines
              </span>
              <span className="hidden md:inline text-[#6E6E7C]">
                Type <code className="text-[#FF7847]">/</code> for formatting · Drop any file to upload
              </span>
              <span className="text-[#8A8A98]">
                Ln {cursorLineCol.line}, Col {cursorLineCol.col} · <span className="text-[#FF5A1F] font-bold">.{formatBadge}</span>
              </span>
            </div>
          </div>
        )}

        {/* Cursor-Draggable Split Handle */}
        {viewMode === 'split' && (
          <div
            onPointerDown={() => setIsResizingSplit(true)}
            onDoubleClick={() => setSplitPercent(50)}
            title="Drag to resize split · Double-click to reset"
            className="hidden lg:flex w-1.5 bg-[#101014] hover:bg-[#FF5A1F]/40 border-x border-[#222229] cursor-col-resize items-center justify-center shrink-0 transition-colors group"
          >
            <div className="w-0.5 h-8 rounded-full bg-[#34343F] group-hover:bg-[#FF5A1F] transition-colors" />
          </div>
        )}

        {(viewMode === 'preview' || viewMode === 'split') && (
          <div
            style={viewMode === 'split' ? { flexBasis: `${100 - splitPercent}%` } : undefined}
            className={`min-h-0 flex flex-col bg-[#08080A] overflow-y-auto custom-scrollbar ${
              viewMode === 'split' ? 'flex-1' : 'w-full flex-1'
            }`}
          >
            <div className="p-5 max-w-4xl mx-auto w-full flex-1">
              {content.trim() ? (
                renderPreview()
              ) : (
                <div className="text-xs text-[#6E6E7C] italic py-4">
                  Empty .{activeDocument.format.toUpperCase()} document.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <DocumentUploader isOpen={showUploaderModal} onClose={() => setShowUploaderModal(false)} />
      <GoogleDriveModal isOpen={showDriveModal} onClose={() => setShowDriveModal(false)} />
    </div>
  );
};
