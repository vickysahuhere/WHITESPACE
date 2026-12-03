import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useChat } from '../../context/ChatContext';
import { useRAG } from '../../context/RAGContext';
import { useDocuments } from '../../context/DocumentContext';
import { useTasks } from '../../context/TaskContext';
import { useBrowser } from '../../context/BrowserContext';
import { geminiClient, GeminiHistoryTurn } from '../../services/geminiClient';
import { assembleSystemPrompt, inspectPromptBreakdown, ProjectContextSnapshot } from '../../services/promptAssembler';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import { FormattedMessage } from './FormattedMessage';
import { DocumentFormat } from '../../types';
import {
  Bot,
  Send,
  Trash2,
  Download,
  Sparkles,
  Database,
  Copy,
  Check,
  X,
  Terminal,
  FilePlus2,
  ListPlus,
  Layers
} from 'lucide-react';

const LANG_TO_FORMAT: Record<string, DocumentFormat> = {
  txt: 'txt',
  md: 'md',
  markdown: 'md',
  json: 'json',
  csv: 'csv',
  py: 'py',
  python: 'py',
  js: 'js',
  javascript: 'js',
  ts: 'ts',
  typescript: 'ts',
  html: 'html',
  css: 'css',
  yaml: 'yaml',
  yml: 'yaml',
  sql: 'sql',
  xml: 'xml'
};

export const ChatView: React.FC = () => {
  const { activeMember, activeSpace, spaces, activeView, setActiveView, geminiKey, isKeyLinked } = useWorkspace();
  const { currentMessages, addMessage, clearMessages, exportChatHistory } = useChat();
  const { searchRAG, formatContextBundle } = useRAG();
  const { documents, activeDocument, getDocumentsForSpace, createDocument, setActiveDocumentId } = useDocuments();
  const { getTasksForSpace, createTask } = useTasks();
  const { activeTab, getUserTabs, getTeamSharedTabs } = useBrowser();

  const [input, setInput] = useState('');
  const [ragGrounding, setRagGrounding] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showPromptInspector, setShowPromptInspector] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentMessages, isGenerating]);

  // Build full live project snapshot so Whitty knows everything inside the project
  const projectSnapshot: ProjectContextSnapshot = useMemo(() => ({
    activeView,
    activeDocument,
    spaceDocuments: getDocumentsForSpace(activeSpace.id),
    spaceTasks: getTasksForSpace(activeSpace.id),
    activeBrowserTab: activeTab,
    userTabs: getUserTabs(activeMember.id, activeSpace.id),
    sharedTabs: getTeamSharedTabs(activeSpace.id),
    allSpaces: spaces
  }), [activeView, activeDocument, activeSpace.id, activeMember.id, spaces, documents, activeTab, getDocumentsForSpace, getTasksForSpace, getUserTabs, getTeamSharedTabs]);

  const showToast = (msg: string) => {
    setActionFeedback(msg);
    setTimeout(() => setActionFeedback(null), 2200);
  };

  // Handle Send Message
  const handleSend = async (e?: React.FormEvent, overrideText?: string) => {
    if (e) e.preventDefault();
    const query = (overrideText ?? input).trim();
    if (!query || isGenerating) return;

    if (!overrideText) setInput('');

    // 1. Retrieve RAG chunks if grounding enabled
    let retrievedContext = '';
    let ragSources: { title: string; score: number; chunk: string }[] = [];

    if (ragGrounding) {
      const ragResults = searchRAG(query, 'active', 5);
      if (ragResults.matches.length > 0) {
        retrievedContext = formatContextBundle(ragResults.matches);
        ragSources = ragResults.matches.map(m => ({
          title: m.chunk.sourceTitle,
          score: m.score,
          chunk: m.chunk.text
        }));
      }
    }

    // 2. Capture multi-turn conversation history BEFORE appending current turn
    const history: GeminiHistoryTurn[] = currentMessages
      .filter(m => m.role === 'user' || m.role === 'assistant')
      .slice(-8)
      .map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        text: m.content
      }));

    // 3. Add user message to isolated thread
    addMessage(activeMember.id, activeSpace.id, 'user', query);
    setIsGenerating(true);

    // 4. Assemble complete system prompt with full project context
    const systemPrompt = assembleSystemPrompt({
      space: activeSpace,
      member: activeMember,
      ragContext: retrievedContext,
      projectSnapshot
    });

    // 5. Generate AI response (Real Gemini call with auto fallback)
    try {
      if (isKeyLinked && geminiKey) {
        const reply = await geminiClient.generateContent(
          geminiKey,
          geminiClient.getActiveModel(),
          systemPrompt,
          query,
          { history }
        );

        if (reply) {
          addMessage(activeMember.id, activeSpace.id, 'assistant', reply, ragSources);
          setIsGenerating(false);
          return;
        }
      }
    } catch (err) {
      console.warn('Whitty Gemini live API call failed, falling back to local autonomous engine:', err);
    }

    // Autonomous High-Speed Offline Fallback
    setTimeout(() => {
      const docsList = projectSnapshot.spaceDocuments || [];
      const tasksList = projectSnapshot.spaceTasks || [];
      let simulatedReply = `### WHITTY // PROJECT ANALYSIS FOR ${activeMember.name.toUpperCase()}\n\n` +
        `- **Active Space**: **${activeSpace.name}** \`[${activeSpace.badge}]\`\n` +
        `- **Documents in Space**: ${docsList.length} (${docsList.slice(0, 4).map(d => `\`${d.title}.${d.format}\``).join(', ') || 'None'})\n` +
        `- **Tasks Tracked**: ${tasksList.length}\n\n`;

      if (ragSources.length > 0) {
        simulatedReply += `#### Grounded Workspace References\n` +
          ragSources.map(s => `- **${s.title}** (${(s.score * 100).toFixed(0)}% match)`).join('\n') +
          `\n\n`;
      }

      simulatedReply += `> Note: Live Gemini API could not be reached right now (check key or network in the TopBar GEMINI button). Local workspace context remains grounded and ready.\n`;

      addMessage(activeMember.id, activeSpace.id, 'assistant', simulatedReply, ragSources);
      setIsGenerating(false);
    }, 450);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleExport = () => {
    const text = exportChatHistory(activeMember.id, activeSpace.id);
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `whitty-${activeMember.badge}-${activeSpace.slug}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveReplyAsDoc = (content: string) => {
    const doc = createDocument(
      activeSpace.id,
      `WHITTY_NOTE_${new Date().toISOString().slice(11, 16).replace(':', '')}`,
      content,
      'md'
    );
    setActiveDocumentId(doc.id);
    showToast(`Saved reply to Docs (${doc.title}.md)`);
  };

  const handleInsertCodeToDoc = (code: string, lang: string) => {
    const fmt = LANG_TO_FORMAT[lang.toLowerCase()] || 'txt';
    const doc = createDocument(
      activeSpace.id,
      `WHITTY_SNIPPET_${fmt.toUpperCase()}`,
      code,
      fmt
    );
    setActiveDocumentId(doc.id);
    showToast(`Created ${doc.title}.${fmt} in Docs`);
  };

  const handleCreateTaskFromReply = (content: string) => {
    const firstLine = content.split('\n').find(l => l.trim() && !l.startsWith('#')) || 'Whitty Action Item';
    const title = firstLine.replace(/[*`#>-]/g, '').trim().slice(0, 72) || 'Whitty Follow-up Task';
    createTask(activeSpace.id, title, content.slice(0, 500), 'P1', activeMember.id);
    showToast('Added action item to Tasks & Calendar');
  };

  const handleOpenSourceDoc = (sourceTitle: string) => {
    const doc = (projectSnapshot.spaceDocuments || []).find(
      d => d.title === sourceTitle || sourceTitle.includes(d.title)
    );
    if (doc) {
      setActiveDocumentId(doc.id);
      setActiveView('editor');
    }
  };

  const promptBreakdown = inspectPromptBreakdown({
    space: activeSpace,
    member: activeMember,
    ragContext: ragGrounding ? 'Active Space Chunks Injected' : undefined,
    projectSnapshot
  });

  const quickPrompts = [
    'Summarize this space',
    'Pending & due tasks',
    activeDocument ? `Review ${activeDocument.title}.${activeDocument.format}` : 'Draft a project plan',
    'Break down next action steps'
  ];

  return (
    <div className="h-full rounded-2xl border border-[#1E1E27] bg-[#0A0A0D] flex flex-col select-none overflow-hidden relative shadow-sm wc-top-sheen">
      {/* Discord Channel Top Header */}
      <div className="h-14 border-b border-[#1A1A23] px-4 sm:px-5 flex items-center justify-between bg-[#0B0B10] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 flex items-center justify-center text-[#FF5A1F] shrink-0">
            <Bot size={18} />
          </div>
          <div className="flex items-center gap-2.5 truncate">
            <span className="text-[15px] font-display font-bold text-[#FFFFFF] tracking-tight">
              Whitty
            </span>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#FF5A1F] text-[#050507] shrink-0">
              APP
            </span>
            <span className="text-xs text-[#787886] border-l border-[#22222B] pl-2.5 truncate hidden sm:inline">
              {activeMember.name} · {activeSpace.name}
            </span>
          </div>

          <span className="hidden md:inline-flex items-center gap-1.5 border border-[#282832] bg-[#121218] px-2.5 py-1 rounded-lg text-xs font-mono font-semibold text-[#D4D4DD] shrink-0">
            <Layers size={13} className="text-[#FF5A1F]" />
            <span>
              {(projectSnapshot.spaceDocuments || []).length} DOCS · {(projectSnapshot.spaceTasks || []).length} TASKS
            </span>
          </span>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {actionFeedback && (
            <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF5A1F]/15 border border-[#FF5A1F]/45 text-[#FF7847] text-xs font-medium">
              <Check size={13} />
              <span>{actionFeedback}</span>
            </span>
          )}

          {!isKeyLinked && (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('whitespace-open-model-modal'))}
              title="Add your free Google Gemini API key to unlock full AI answers"
              className="px-2.5 sm:px-3 py-2 rounded-xl border border-[#FF5A1F]/45 bg-[#FF5A1F]/12 hover:bg-[#FF5A1F] text-[#FF7847] hover:text-[#050507] text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Sparkles size={13} />
              <span className="hidden sm:inline">Connect AI Key</span>
            </button>
          )}

          {/* RAG Toggle */}
          <button
            onClick={() => setRagGrounding(!ragGrounding)}
            title="Toggle Sub-Millisecond Local RAG & Full Project Context"
            className={`px-3 py-2 text-xs font-semibold rounded-xl border flex items-center gap-1.5 transition-all interactive-press ${
              ragGrounding
                ? 'bg-[#FF5A1F] text-[#050507] border-[#FF7847] font-bold wc-orange-glow'
                : 'bg-[#121218] text-[#8A8A98] border-[#262632] hover:text-[#FFFFFF]'
            }`}
          >
            <Database size={14} />
            <span className="hidden sm:inline">RAG: {ragGrounding ? 'ON' : 'OFF'}</span>
          </button>

          {/* Inspect Prompt Button */}
          <button
            onClick={() => setShowPromptInspector(true)}
            title="Inspect Composite Whitty Project Context & System Prompt"
            className="p-2 px-3 rounded-xl border border-[#262632] hover:border-[#FF5A1F]/60 text-[#D4D4DD] hover:text-[#FFFFFF] bg-[#121218] hover:bg-[#181822] flex items-center gap-1.5 text-xs transition-colors interactive-press"
          >
            <Sparkles size={14} className="text-[#FF5A1F]" />
            <span className="hidden md:inline font-medium">CONTEXT</span>
          </button>

          {/* Export Session */}
          <button
            onClick={handleExport}
            title="Export Chat History (.md)"
            className="p-2 rounded-xl border border-[#262632] hover:border-[#FF5A1F]/60 text-[#8A8A98] hover:text-[#FFFFFF] bg-[#121218] hover:bg-[#181822] transition-colors interactive-press"
          >
            <Download size={16} />
          </button>

          {/* Clear Session */}
          <button
            onClick={() => clearMessages(activeMember.id, activeSpace.id)}
            title="Clear Isolated Conversation"
            className="p-2 rounded-xl border border-[#262632] hover:border-red-500 text-[#8A8A98] hover:text-red-400 bg-[#121218] hover:bg-[#181822] transition-colors"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Discord-Style Channel Message Feed */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-2.5 bg-[#07070A] custom-scrollbar">
        {currentMessages.map(msg => {
          const isUser = msg.role === 'user';
          const isSystem = msg.role === 'system';

          if (isSystem) {
            return (
              <div
                key={msg.id}
                className="max-w-3xl my-2 border border-[#22222C] bg-[#0F0F15] wc-top-sheen p-4 rounded-2xl text-xs text-[#D4D4DD]"
              >
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-9 h-9 rounded-full bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 flex items-center justify-center text-[#FF5A1F]">
                    <Terminal size={16} />
                  </div>
                  <div>
                    <div className="text-[13px] text-[#FF5A1F] font-bold font-mono">
                      WHITTY SESSION INITIALIZED
                    </div>
                    <div className="text-xs text-[#7A7A86]">
                      Private channel · {activeMember.name} in {activeSpace.name}
                    </div>
                  </div>
                </div>
                <FormattedMessage content={msg.content} />
              </div>
            );
          }

          return (
            <div
              key={msg.id}
              className="group flex items-start gap-4 px-3.5 py-3 rounded-xl hover:bg-[#101016] transition-colors max-w-4xl"
            >
              {/* Left Circular Avatar (Discord Style) */}
              {isUser ? (
                <div className="w-10 h-10 rounded-full bg-[#191922] border border-[#2E2E3A] flex items-center justify-center text-xs font-mono font-bold text-[#FFFFFF] shrink-0 mt-0.5">
                  {activeMember.badge}
                </div>
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#FF5A1F]/18 border border-[#FF5A1F]/50 flex items-center justify-center text-[#FF5A1F] shrink-0 mt-0.5">
                  <Bot size={19} />
                </div>
              )}

              <div className="flex-1 min-w-0 space-y-1.5">
                {/* Author + Bot Badge + Timestamp */}
                <div className="flex items-center gap-2 text-xs">
                  <span className={`font-display font-bold text-sm ${isUser ? 'text-[#FFFFFF]' : 'text-[#FF7847]'}`}>
                    {isUser ? activeMember.name : 'Whitty'}
                  </span>
                  {!isUser && (
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#FF5A1F] text-[#050507]">
                      APP
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-[#6E6E7C]">
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                {/* Clean Discord Message Content */}
                <div className={`text-[15px] font-sans leading-relaxed ${isUser ? 'text-[#FFFFFF]' : 'text-[#E4E4E7]'}`}>
                  <FormattedMessage
                    content={msg.content}
                    onInsertCodeToDoc={!isUser ? handleInsertCodeToDoc : undefined}
                  />

                  {/* Assistant Action Strip (Save to Doc / Create Task) */}
                  {!isUser && (
                    <div className="mt-3 pt-2.5 border-t border-[#1D1D26] flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveReplyAsDoc(msg.content)}
                        className="px-3 py-1.5 rounded-xl bg-[#14141B] hover:bg-[#1E1E27] border border-[#2A2A35] hover:border-[#FF5A1F]/50 text-xs font-mono text-[#D4D4DD] hover:text-[#FFFFFF] flex items-center gap-1.5 transition-colors"
                      >
                        <FilePlus2 size={13} className="text-[#FF5A1F]" />
                        <span>Save to Docs</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCreateTaskFromReply(msg.content)}
                        className="px-3 py-1.5 rounded-xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] hover:border-[#FF5A1F]/50 text-xs font-mono text-[#D4D4DD] hover:text-[#FFFFFF] flex items-center gap-1.5 transition-colors"
                      >
                        <ListPlus size={13} className="text-[#FF5A1F]" />
                        <span>Create Task</span>
                      </button>
                    </div>
                  )}

                  {/* Grounded Sources Pills */}
                  {msg.ragSources && msg.ragSources.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-[#222229] space-y-1.5">
                      <div className="text-[11px] font-mono text-[#8A8A98] uppercase tracking-wider font-bold">
                        GROUNDED PROJECT REFERENCES (CLICK TO OPEN):
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {msg.ragSources.map((s, sIdx) => (
                          <button
                            type="button"
                            key={sIdx}
                            onClick={() => handleOpenSourceDoc(s.title)}
                            title={s.chunk}
                            className="px-3 py-1.5 rounded-xl border border-[#2D2D36] bg-[#121216] hover:border-[#FF5A1F] text-xs font-mono text-[#D4D4DD] hover:text-[#FFFFFF] flex items-center gap-1.5 transition-colors"
                          >
                            <Database size={12} className="text-[#FF5A1F]" />
                            <span className="truncate max-w-[220px]">{s.title}</span>
                            <span className="text-[#FF7847] font-bold">({(s.score * 100).toFixed(0)}%)</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {isGenerating && (
          <div className="flex gap-3.5 max-w-xl mr-auto px-3.5 py-2">
            <div className="w-10 h-10 rounded-full bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 flex items-center justify-center shrink-0 text-[#FF5A1F]">
              <Bot size={18} className="animate-spin" />
            </div>
            <div className="p-4 text-sm rounded-2xl border border-[#FF5A1F]/35 bg-[#101014] text-[#FF7847] animate-pulse">
              Whitty is reading project docs, tasks, and workspace state...
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Context Chips + Input Bar */}
      <div className="p-3.5 sm:p-4 bg-[#0A0A0D] border-t border-[#222229] shrink-0 space-y-2.5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {quickPrompts.map((qp, idx) => (
            <button
              key={idx}
              type="button"
              {...cursorSpotlightProps}
              onClick={() => handleSend(undefined, qp)}
              className="cursor-spotlight px-3.5 py-1.5 rounded-full bg-[#111115] hover:bg-[#1A1A22] border border-[#2D2D36] hover:border-[#FF5A1F]/60 text-xs font-medium text-[#D4D4DD] hover:text-[#FFFFFF] whitespace-nowrap shrink-0 transition-colors interactive-press"
            >
              {qp}
            </button>
          ))}
        </div>

        <form onSubmit={handleSend} className="flex items-end gap-2.5">
          <div className="flex-1 bg-[#050507] border border-[#2D2D36] rounded-2xl focus-within:border-[#FF5A1F] transition-colors px-4 py-3">
            <textarea
              ref={textareaRef}
              rows={2}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Message Whitty (${activeSpace.name})...`}
              className="w-full bg-transparent text-sm text-[#FFFFFF] placeholder:text-[#6E6E7C] outline-none resize-none leading-relaxed custom-scrollbar selection:bg-[#FF5A1F] selection:text-[#050507]"
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={!input.trim() || isGenerating}
            className={`h-14 px-5 rounded-2xl border font-bold text-xs flex flex-col items-center justify-center transition-all shadow-sm interactive-press ${
              !input.trim() || isGenerating
                ? 'border-[#222229] bg-[#101014] text-[#52525B] cursor-not-allowed'
                : 'border-[#FF7847] bg-[#FF5A1F] text-[#FFFFFF] hover:bg-[#FF7340] wc-orange-glow'
            }`}
          >
            <Send size={15} />
            <span className="text-[10px] mt-0.5">SEND</span>
          </button>
        </form>
      </div>

      {/* Prompt Inspector Modal */}
      {showPromptInspector && (
        <div
          onClick={() => setShowPromptInspector(false)}
          className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none animate-fade-in"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[85vh] h-[620px] bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="h-12 border-b border-[#222229] px-5 flex items-center justify-between bg-[#141418] shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles size={15} className="text-[#FF5A1F] shrink-0" />
                <span className="text-xs font-display font-bold tracking-wider text-[#FFFFFF] truncate">WHITTY LIVE CONTEXT</span>
                <span className="text-[11px] font-mono text-[#8A8A98] hidden sm:inline">
                  ~{promptBreakdown.totalEstimatedTokens} tokens
                </span>
              </div>
              <button
                onClick={() => setShowPromptInspector(false)}
                className="text-[#8A8A98] hover:text-[#FFFFFF] p-1.5 hover:bg-[#1E1E25] rounded-xl transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            {/* Content Sections */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#050507] custom-scrollbar">
              {promptBreakdown.sections.map((sec, idx) => (
                <div key={idx} className="border border-[#222229] bg-[#101014] rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between border-b border-[#222229] pb-1.5 text-xs">
                    <span className="font-bold text-[#FFFFFF]">{sec.title}</span>
                    <span className="text-[10px] font-mono text-[#FF7847]">{sec.tokens} tokens</span>
                  </div>
                  <pre className="text-xs text-[#A8A8B4] font-mono whitespace-pre-wrap max-h-40 overflow-y-auto bg-[#050507] p-2.5 border border-[#222229] rounded-xl custom-scrollbar">
                    {sec.content}
                  </pre>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="h-13 border-t border-[#222229] px-5 bg-[#141418] flex items-center justify-end gap-2 shrink-0">
              <button
                onClick={() => setShowPromptInspector(false)}
                className="px-3.5 py-1.5 border border-[#2D2D36] rounded-xl hover:bg-[#1E1E25] text-[#A8A8B4] hover:text-[#FFFFFF] text-xs font-medium transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(promptBreakdown.fullPrompt);
                  setCopiedPrompt(true);
                  setTimeout(() => setCopiedPrompt(false), 2000);
                }}
                className="px-4 py-1.5 bg-[#FF5A1F] text-[#FFFFFF] font-bold rounded-xl hover:bg-[#FF7340] text-xs flex items-center gap-1.5 transition-colors interactive-press"
              >
                {copiedPrompt ? <Check size={12} strokeWidth={3} /> : <Copy size={12} />}
                <span>{copiedPrompt ? 'Copied' : 'Copy Context'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
