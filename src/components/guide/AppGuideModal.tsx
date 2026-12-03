import React, { useState } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { WorkspaceView } from '../../types';
import { WhittyAiLogo } from '../common/WhittyAiLogo';
import {
  X,
  BookOpen,
  ArrowRight,
  FileText,
  Kanban,
  Radio,
  Sparkles,
  Video,
  Monitor,
  Mic,
  ShieldCheck,
  Layers,
  Globe
} from 'lucide-react';

interface AppGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideSection = 'QUICK_START' | 'CALLING' | 'WHITTY' | 'DOCUMENTS' | 'TASKS' | 'BROWSER' | 'SHORTCUTS';

export const AppGuideModal: React.FC<AppGuideModalProps> = ({ isOpen, onClose }) => {
  const { setActiveView } = useWorkspace();
  const [activeSection, setActiveSection] = useState<GuideSection>('QUICK_START');

  if (!isOpen) return null;

  const navigateToView = (view: WorkspaceView) => {
    setActiveView(view);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 sm:p-6 animate-fade-in">
      <div className="w-full max-w-4xl bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-[#FFFFFF]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#222229] flex items-center justify-between bg-[#141418] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 flex items-center justify-center text-[#FF5A1F]">
              <BookOpen size={18} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-display font-bold text-[#FFFFFF] tracking-tight">
                White Collars (WHITESPACE) // User Guide
              </h2>
              <p className="text-xs font-sans text-[#8A8A98]">
                Guide to Discord-style Stage calling, Smart Multi-Extension Docs, Tasks & Calendar, Browser Search, Whitty AI, and Free Cloud Sync.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#16161B] hover:bg-[#1E1E25] text-[#8A8A98] hover:text-[#FFFFFF] flex items-center justify-center transition-all border border-[#2D2D36]"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content Layout */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Sidebar */}
          <div className="w-full md:w-64 bg-[#0A0A0D] border-r border-[#222229] p-3 flex flex-col gap-1.5 shrink-0 overflow-y-auto">
            <div className="px-3 py-1.5 text-[11px] font-mono font-bold text-[#6E6E7C] uppercase tracking-wider">
              Topics
            </div>

            {[
              { id: 'QUICK_START' as const, label: 'Quick Start & Free Stack', icon: Sparkles },
              { id: 'CALLING' as const, label: 'Stage (Voice, Cam & Screen)', icon: Radio },
              { id: 'WHITTY' as const, label: 'Whitty AI Assistant', icon: WhittyAiLogo },
              { id: 'DOCUMENTS' as const, label: 'Docs, AI Guess & Drive', icon: FileText },
              { id: 'TASKS' as const, label: 'Tasks & Calendar', icon: Kanban },
              { id: 'BROWSER' as const, label: 'Browser & Bookmarks', icon: Globe },
              { id: 'SHORTCUTS' as const, label: 'Keyboard Shortcuts', icon: Layers }
            ].map(item => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveSection(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-display font-bold tracking-tight transition-all text-left ${
                    active
                      ? 'bg-[#16161B] text-[#FFFFFF] border border-[#FF5A1F]/45 shadow-sm'
                      : 'text-[#D4D4DD] hover:text-[#FFFFFF] hover:bg-[#111115]'
                  }`}
                >
                  <Icon size={16} className={active ? 'text-[#FF5A1F]' : 'text-[#8A8A98]'} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Section Body */}
          <div className="flex-1 p-6 overflow-y-auto custom-scrollbar space-y-6 font-sans bg-[#050507]">
            {activeSection === 'QUICK_START' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-xl font-bold text-[#FFFFFF] mb-1">Welcome to WHITESPACE</h3>
                  <p className="text-sm text-[#D4D4DD] leading-relaxed">
                    A complete, 100% free-tier workspace running seamlessly on Vercel/Web, Mobile PWA, and standalone Windows Desktop (`.exe`).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-[#101014] border border-[#2D2D36] p-4 rounded-2xl">
                    <h4 className="text-sm font-bold text-[#FFFFFF] mb-1">1. Smart Docs</h4>
                    <p className="text-xs text-[#8A8A98]">
                      Tap the <code>.TXT</code> pill to pick extensions (<code>.py</code>, <code>.json</code>, <code>.html</code>, etc.), get live AI guesses, drop files, or import from Google Drive.
                    </p>
                  </div>
                  <div className="bg-[#101014] border border-[#2D2D36] p-4 rounded-2xl flex flex-col justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-[#FFFFFF] mb-1">2. Discord Stage</h4>
                      <p className="text-xs text-[#8A8A98]">
                        Choose specific mics, cameras, and specific app windows or full screens with 240p–2K quality presets.
                      </p>
                    </div>
                    <button onClick={() => navigateToView('stage')} className="mt-3 text-xs font-semibold text-[#FF5A1F] flex items-center gap-1">
                      Open Stage <ArrowRight size={12} />
                    </button>
                  </div>
                  <div className="bg-[#101014] border border-[#2D2D36] p-4 rounded-2xl flex flex-col justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-[#FFFFFF] mb-1">3. Whitty AI</h4>
                      <p className="text-xs text-[#8A8A98]">
                        Rich formatted Markdown answers grounded in ALL documents, tasks, calendar dates, and open browser tabs.
                      </p>
                    </div>
                    <button onClick={() => navigateToView('copilot')} className="mt-3 text-xs font-semibold text-[#FF5A1F] flex items-center gap-1">
                      Ask Whitty <ArrowRight size={12} />
                    </button>
                  </div>
                </div>

                <div className="bg-[#101014] border border-[#FF5A1F]/35 rounded-2xl p-4">
                  <h4 className="text-sm font-bold text-[#FFFFFF] mb-2 flex items-center gap-2">
                    <ShieldCheck size={16} className="text-[#FF5A1F]" />
                    100% Free Hosting & Database Architecture
                  </h4>
                  <p className="text-xs text-[#D4D4DD] leading-relaxed">
                    Designed for <strong>Vercel Hobby (Free)</strong> + <strong>Appwrite</strong> (Email Auth, Admin Roles, Databases & Realtime P2P Stage signaling) + <strong>Google Gemini Free API</strong>. Open the Cloud icon in the TopBar to sign in or configure Appwrite.
                  </p>
                </div>
              </div>
            )}

            {activeSection === 'CALLING' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-[#FFFFFF]">Discord-Style Stage Calling</h3>
                <div className="bg-[#101014] border border-[#2D2D36] p-4 rounded-2xl flex items-start gap-3">
                  <Mic size={18} className="text-[#FF5A1F] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-[#FFFFFF]">Choose Microphone & Output Speaker</h4>
                    <p className="text-xs text-[#8A8A98] mt-1">
                      Click the arrow next to the Mic button in the bottom dock to select any microphone or speaker, adjust gain (0–200%), toggle noise suppression & echo cancellation, or use Deafen (headphones icon).
                    </p>
                  </div>
                </div>
                <div className="bg-[#101014] border border-[#2D2D36] p-4 rounded-2xl flex items-start gap-3">
                  <Video size={18} className="text-[#FF5A1F] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-[#FFFFFF]">Choose Any Camera</h4>
                    <p className="text-xs text-[#8A8A98] mt-1">
                      Click the arrow next to the Camera button to pick between any connected webcam or virtual camera (never locked to a single default camera).
                    </p>
                  </div>
                </div>
                <div className="bg-[#101014] border border-[#2D2D36] p-4 rounded-2xl flex items-start gap-3">
                  <Monitor size={18} className="text-[#FF5A1F] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-[#FFFFFF]">Specific Window / Whole Screen + Double-Click Zoom</h4>
                    <p className="text-xs text-[#8A8A98] mt-1">
                      Click Share Screen (or its arrow) to pick any specific application window or whole screen at 240p–2K. Double-click any participant panel, webcam, or screen share to zoom into Theater Mode with 1x–4x optical zoom & drag-pan, per-user volume sliders, and Esc/double-click to exit.
                    </p>
                  </div>
                </div>
                <button onClick={() => navigateToView('stage')} className="px-5 py-2.5 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs flex items-center gap-2">
                  <Radio size={14} /> Open Stage Now
                </button>
              </div>
            )}

            {activeSection === 'WHITTY' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-[#FFFFFF]">Whitty // Project-Wide AI</h3>
                <p className="text-sm text-[#D4D4DD] leading-relaxed">
                  Whitty formats every answer with clean Markdown headings, tables, checklists, and copyable code blocks — and automatically sees your currently open document, all space documents, tasks & calendar due dates, and browser tabs.
                </p>
                <button onClick={() => navigateToView('copilot')} className="px-5 py-2.5 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs flex items-center gap-2">
                  <WhittyAiLogo size={16} /> Chat with Whitty
                </button>
              </div>
            )}

            {activeSection === 'DOCUMENTS' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-[#FFFFFF]">Docs: Extensions, AI Guess & Google Drive</h3>
                <ul className="text-xs text-[#D4D4DD] space-y-2 list-disc list-inside leading-relaxed">
                  <li><strong>Scrollable Extension Bar:</strong> New docs start as <code>.TXT</code>. Tap the <code>.TXT</code> badge at the top-left to scroll and click <code>.json</code>, <code>.py</code>, <code>.html</code>, <code>.js</code>, <code>.ts</code>, <code>.css</code>, <code>.csv</code>, <code>.yaml</code>, <code>.sql</code>, <code>.xml</code>, or <code>.md</code>.</li>
                  <li><strong>AI Guess:</strong> As you type, Docs predicts syntax and completions automatically — press <code>TAB</code> to accept or <code>ESC</code> to dismiss.</li>
                  <li><strong>Drag & Drop + Google Drive:</strong> Drop files anywhere onto the editor or click <strong>Drive</strong> to fetch files from Google Drive links or your Google account.</li>
                </ul>
                <button onClick={() => navigateToView('editor')} className="px-5 py-2.5 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs flex items-center gap-2">
                  <FileText size={14} /> Open Docs
                </button>
              </div>
            )}

            {activeSection === 'TASKS' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-[#FFFFFF]">Tasks & Integrated Calendar</h3>
                <p className="text-sm text-[#D4D4DD] leading-relaxed">
                  Organize work clearly across <strong>To Do</strong>, <strong>In Progress</strong>, and <strong>Completed</strong>, assign Urgent/Important/Normal priorities, schedule due dates on the built-in Monthly Calendar, and click <strong>Ask Whitty</strong> on any task.
                </p>
                <button onClick={() => navigateToView('kanban')} className="px-5 py-2.5 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs flex items-center gap-2">
                  <Kanban size={14} /> Open Tasks & Calendar
                </button>
              </div>
            )}

            {activeSection === 'BROWSER' && (
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-[#FFFFFF]">Workspace Browser, Free Search & Bookmarks</h3>
                <p className="text-sm text-[#D4D4DD] leading-relaxed">
                  Type any search query directly into the address bar to search using the built-in Free Search Engine (or DuckDuckGo / Wikipedia / Google). Click <strong>+ Add</strong> in the bookmarks bar or the Star icon to save and manage your own bookmarks.
                </p>
                <button onClick={() => navigateToView('browser')} className="px-5 py-2.5 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs flex items-center gap-2">
                  <Globe size={14} /> Open Browser
                </button>
              </div>
            )}

            {activeSection === 'SHORTCUTS' && (
              <div className="bg-[#101014] border border-[#2D2D36] rounded-2xl overflow-hidden divide-y divide-[#222229]">
                <div className="p-3 flex items-center justify-between text-xs">
                  <span className="text-[#FFFFFF] font-medium">Command Palette</span>
                  <kbd className="px-2 py-1 rounded bg-[#050507] border border-[#FF5A1F]/40 text-[#FF7847] font-mono">Ctrl + K</kbd>
                </div>
                <div className="p-3 flex items-center justify-between text-xs">
                  <span className="text-[#FFFFFF] font-medium">Accept AI Guess in Docs</span>
                  <kbd className="px-2 py-1 rounded bg-[#050507] border border-[#FF5A1F]/40 text-[#FF7847] font-mono">Tab</kbd>
                </div>
                <div className="p-3 flex items-center justify-between text-xs">
                  <span className="text-[#FFFFFF] font-medium">Open Guide</span>
                  <kbd className="px-2 py-1 rounded bg-[#050507] border border-[#FF5A1F]/40 text-[#FF7847] font-mono">F1 or Ctrl + H</kbd>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
