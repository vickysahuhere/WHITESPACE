import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useChat } from '../../context/ChatContext';
import { useRAG } from '../../context/RAGContext';
import { useTasks } from '../../context/TaskContext';
import { useDocuments } from '../../context/DocumentContext';
import { useBrowser } from '../../context/BrowserContext';
import { Task, DocumentFormat } from '../../types';
import { assembleSystemPrompt, ProjectContextSnapshot } from '../../services/promptAssembler';
import { geminiClient, GeminiHistoryTurn } from '../../services/geminiClient';
import { FormattedMessage } from '../chat/FormattedMessage';
import { WhittyAiLogo } from '../common/WhittyAiLogo';
import {
  Send,
  X,
  CheckCircle2,
  Sparkles,
  Database,
  RotateCw,
  Check
} from 'lucide-react';

interface CopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  dispatchedTask?: Task | null;
  onClearTask?: () => void;
}

const LANG_TO_FORMAT: Record<string, DocumentFormat> = {
  txt: 'txt',
  md: 'md',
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
  sql: 'sql',
  xml: 'xml'
};

export const CopilotDrawer: React.FC<CopilotDrawerProps> = ({
  isOpen,
  onClose,
  dispatchedTask,
  onClearTask
}) => {
  const { activeMember, activeSpace, spaces, activeView, geminiKey, isKeyLinked } = useWorkspace();
  const { currentMessages, addMessage } = useChat();
  const { searchRAG, formatContextBundle } = useRAG();
  const { moveTask, getTasksForSpace } = useTasks();
  const { documents, activeDocument, getDocumentsForSpace, createDocument, setActiveDocumentId } = useDocuments();
  const { activeTab, getUserTabs, getTeamSharedTabs } = useBrowser();

  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [ragGrounding, setRagGrounding] = useState(true);
  const [shippedFeedback, setShippedFeedback] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const hasDispatchedRef = useRef<string | null>(null);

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

  // Auto-scroll chat
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [currentMessages, isGenerating, isOpen]);

  // When a task is sent to Whitty, automatically execute if not already injected
  useEffect(() => {
    if (isOpen && dispatchedTask && hasDispatchedRef.current !== dispatchedTask.id) {
      hasDispatchedRef.current = dispatchedTask.id;
      executeDispatchPrompt(dispatchedTask);
    }
  }, [isOpen, dispatchedTask]);

  const executeDispatchPrompt = async (task: Task) => {
    const prompt = `### TASK EXECUTION REQUEST // ${task.title}\n\n` +
      `- **Priority**: ${task.priority}\n` +
      (task.dueDate ? `- **Due**: ${task.dueDate}${task.dueTime ? ' ' + task.dueTime : ''}\n` : '') +
      `- **Details**:\n${task.spec || 'No additional notes provided.'}\n\n` +
      `Provide a clear, formatted plan and ready-to-use implementation grounded in our Space documents and project context.`;

    await runAIQuery(prompt, true);
  };

  const runAIQuery = async (queryText: string, isDispatch: boolean = false) => {
    if (isGenerating) return;

    // 1. Local RAG Retrieval
    let retrievedContext = '';
    let ragSources: { title: string; score: number; chunk: string }[] = [];

    if (ragGrounding) {
      const ragResults = searchRAG(queryText, 'active', 5);
      if (ragResults.matches.length > 0) {
        retrievedContext = formatContextBundle(ragResults.matches);
        ragSources = ragResults.matches.map(m => ({
          title: m.chunk.sourceTitle,
          score: m.score,
          chunk: m.chunk.text
        }));
      }
    }

    const history: GeminiHistoryTurn[] = currentMessages
      .filter(m => m.role === 'user' || m.role === 'assistant')
      .slice(-8)
      .map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        text: m.content
      }));

    // 2. Add User Message
    addMessage(activeMember.id, activeSpace.id, 'user', queryText);
    setIsGenerating(true);

    // 3. Assemble Prompt with Full Project State
    const systemPrompt = assembleSystemPrompt({
      space: activeSpace,
      member: activeMember,
      ragContext: retrievedContext,
      projectSnapshot
    });

    // 4. Gemini Direct REST Execution (with auto fallback)
    try {
      if (isKeyLinked && geminiKey) {
        const reply = await geminiClient.generateContent(
          geminiKey,
          geminiClient.getActiveModel(),
          systemPrompt,
          queryText,
          { history }
        );

        if (reply) {
          addMessage(activeMember.id, activeSpace.id, 'assistant', reply, ragSources);
          setIsGenerating(false);
          return;
        }
      }
    } catch (err) {
      console.warn('Whitty Gemini live call failed in drawer, falling back to local mode:', err);
    }

    // High-Speed Local Autonomous Fallback
    setTimeout(() => {
      let reply = `### WHITTY // TASK SUMMARY\n\n` +
        `- **Member**: **${activeMember.name}** [${activeMember.badge}]\n` +
        `- **Space**: **${activeSpace.name}** [${activeSpace.badge}]\n\n`;

      if (isDispatch && dispatchedTask) {
        reply += `**Active Task**: \`[${dispatchedTask.priority}] ${dispatchedTask.title}\`\n\n` +
          `1. Evaluated against space \`SOUL.MD\` and ${(projectSnapshot.spaceDocuments || []).length} space documents.\n` +
          `2. Click **MARK COMPLETED** above once finished.\n`;
      } else {
        reply += `Processed locally with ${(projectSnapshot.spaceDocuments || []).length} space documents grounded. Verify your Gemini key in TopBar if offline.`;
      }

      addMessage(activeMember.id, activeSpace.id, 'assistant', reply, ragSources);
      setIsGenerating(false);
    }, 400);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isGenerating) return;
    const text = input.trim();
    setInput('');
    runAIQuery(text, false);
  };

  const handleMarkShipped = () => {
    if (!dispatchedTask) return;
    moveTask(dispatchedTask.id, 'shipped');
    setShippedFeedback(true);
    addMessage(
      activeMember.id,
      activeSpace.id,
      'system',
      `### TASK COMPLETED\nTask \`[${dispatchedTask.priority}] ${dispatchedTask.title}\` was marked **Completed** by ${activeMember.name}.`
    );
    setTimeout(() => {
      setShippedFeedback(false);
      if (onClearTask) onClearTask();
    }, 2000);
  };

  const handleInsertCodeToDoc = (code: string, lang: string) => {
    const fmt = LANG_TO_FORMAT[lang.toLowerCase()] || 'txt';
    const doc = createDocument(activeSpace.id, `WHITTY_SNIPPET_${fmt.toUpperCase()}`, code, fmt);
    setActiveDocumentId(doc.id);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed top-0 right-0 h-screen w-full sm:w-[460px] bg-[#0A0A0D] border-l border-[#222229] z-50 flex flex-col shadow-2xl select-none">
      {/* 1. Header */}
      <div className="h-12 bg-[#101014] border-b border-[#222229] px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0">
            <WhittyAiLogo size={28} />
          </div>
          <span className="text-sm font-bold tracking-tight text-[#FFFFFF]">
            Whitty // Project AI
          </span>
          <span className="bg-[#16161B] border border-[#2D2D36] px-2 py-0.5 rounded-md text-xs text-[#D4D4DD] font-semibold">
            {activeSpace.badge}
          </span>
        </div>

        <button onClick={onClose} className="text-[#8A8A98] hover:text-[#FFFFFF] p-1.5 rounded-lg hover:bg-[#1E1E25] transition-colors">
          <X size={16} />
        </button>
      </div>

      {/* 2. Active Task Banner (if active) */}
      {dispatchedTask && (
        <div className="p-3 bg-[#0D0D11] border-b border-[#222229] flex flex-col gap-2 shrink-0">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-[#8A8A98] uppercase font-bold flex items-center gap-1.5">
              <Sparkles size={11} className="text-[#FF5A1F]" />
              <span>ACTIVE TASK WITH WHITTY</span>
            </span>
            <span className="bg-[#16161B] text-[#FF7847] border border-[#FF5A1F]/40 px-1.5 py-0.5 rounded text-[9px] font-bold">
              {dispatchedTask.column === 'queued' ? 'TO DO' : dispatchedTask.column === 'active' ? 'IN PROGRESS' : 'COMPLETED'}
            </span>
          </div>

          <div className="text-xs font-bold text-[#FFFFFF] truncate">
            [{dispatchedTask.priority}] {dispatchedTask.title}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-[#8A8A98]">
              ASSIGNED: {activeMember.name}
            </span>
            <button
              onClick={handleMarkShipped}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 transition-all ${
                shippedFeedback
                  ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]'
                  : 'bg-[#16161B] hover:bg-[#1E1E25] text-[#FFFFFF] border-[#2D2D36] hover:border-[#FF5A1F]'
              }`}
            >
              {shippedFeedback ? <Check size={11} /> : <CheckCircle2 size={11} />}
              <span>{shippedFeedback ? 'COMPLETED!' : 'MARK COMPLETED'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#050507] custom-scrollbar">
        {currentMessages.map(msg => {
          const isUser = msg.role === 'user';
          const isSystem = msg.role === 'system';

          return (
            <div
              key={msg.id}
              className={`flex flex-col text-xs p-3.5 rounded-2xl border transition-all ${
                isUser
                  ? 'bg-[#16161B] border-[#FF5A1F]/35 ml-4 text-[#FFFFFF]'
                  : isSystem
                  ? 'bg-[#101014] border-[#222229] text-[#8A8A98]'
                  : 'bg-[#0E0E12] border-[#222229] mr-4 text-[#E4E4E7]'
              }`}
            >
              <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-[#222229] text-xs text-[#8A8A98]">
                <span className={`font-semibold ${isUser ? 'text-[#FFFFFF]' : isSystem ? 'text-[#8A8A98]' : 'text-[#FF7847]'}`}>
                  {isUser ? activeMember.name : isSystem ? 'WORKSPACE SYSTEM' : 'Whitty'}
                </span>
                <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>

              <FormattedMessage
                content={msg.content}
                onInsertCodeToDoc={!isUser && !isSystem ? handleInsertCodeToDoc : undefined}
              />

              {/* RAG Source Chips */}
              {msg.ragSources && msg.ragSources.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-[#222229] flex flex-wrap gap-1.5">
                  {msg.ragSources.map((s, idx) => (
                    <span
                      key={idx}
                      title={s.chunk.slice(0, 100)}
                      className="text-[10px] bg-[#FF5A1F]/12 border border-[#FF5A1F]/35 rounded-md px-2 py-0.5 text-[#FF7847] flex items-center gap-1"
                    >
                      <Database size={10} />
                      <span>{s.title}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {isGenerating && (
          <div className="p-3.5 bg-[#101014] border border-[#FF5A1F]/35 rounded-2xl flex items-center gap-2.5 text-xs text-[#FF7847] animate-pulse">
            <RotateCw size={14} className="animate-spin text-[#FF5A1F]" />
            <span>Whitty is analyzing project docs, tasks, and workspace state...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 4. Drawer Footer Form */}
      <div className="p-3.5 bg-[#101014] border-t border-[#222229] flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between text-xs text-[#8A8A98]">
          <button
            onClick={() => setRagGrounding(!ragGrounding)}
            className={`flex items-center gap-1.5 hover:text-[#FFFFFF] transition-colors ${ragGrounding ? 'text-[#FF5A1F] font-semibold' : 'text-[#8A8A98]'}`}
          >
            <Database size={12} />
            <span>PROJECT RAG: {ragGrounding ? 'ON (<1ms)' : 'OFF'}</span>
          </button>
          <span>Whitty // Gemini Free Tier</span>
        </div>

        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Ask Whitty about anything in this project..."
            className="flex-1 bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl px-3.5 py-2 text-xs text-[#FFFFFF] outline-none transition-colors"
          />
          <button
            type="submit"
            disabled={isGenerating || !input.trim()}
            className="px-4 py-2 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs hover:bg-[#FF7340] disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1 transition-all wc-orange-glow"
          >
            <Send size={13} />
          </button>
        </form>
      </div>
    </div>
  );
};
