import React, { useState, useEffect, useRef } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useRAG } from '../../context/RAGContext';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import { WhittyAiLogo } from './WhittyAiLogo';
import { Search, Compass, FileText, Kanban, Radio, Mic, Volume2, Users, Database, HelpCircle } from 'lucide-react';

interface PaletteItem {
  id: string;
  category: 'SPACES' | 'VIEWS' | 'MEMBERS' | 'ACTIONS';
  title: string;
  badge?: string;
  subtitle?: string;
  icon: React.ReactNode;
  action: () => void;
}

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    spaces,
    setActiveSpaceId,
    activeSpaceId,
    members,
    setActiveMemberId,
    activeMemberId,
    isAdmin,
    authUser,
    signOutSession,
    setActiveView,
    toggleMic,
    toggleMute,
    toggleStage,
    audioState,
    setGuideModalOpen
  } = useWorkspace();
  const { setRagInspectorOpen } = useRAG();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Global Keydown Listener for CTRL+K / CMD+K and ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      }
      if (e.key === 'Escape' && commandPaletteOpen) {
        e.preventDefault();
        setCommandPaletteOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  // Focus input when opened
  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [commandPaletteOpen]);

  // Aggregate searchable items
  const items: PaletteItem[] = [
    // Spaces
    ...spaces.map(s => ({
      id: `space_${s.id}`,
      category: 'SPACES' as const,
      title: `Switch Space: ${s.name}`,
      badge: s.badge,
      subtitle: s.id === activeSpaceId ? 'Active Space' : s.description,
      icon: <Compass size={14} />,
      action: () => {
        setActiveSpaceId(s.id);
        setCommandPaletteOpen(false);
      }
    })),

    // Views
    {
      id: 'view_editor',
      category: 'VIEWS',
      title: 'Open: Docs & Multi-Extension Smart Editor',
      badge: 'DOCS',
      subtitle: '.TXT default, scrollable extensions (.py, .json, .html), AI Guess & Google Drive import',
      icon: <FileText size={14} />,
      action: () => {
        setActiveView('editor');
        setCommandPaletteOpen(false);
      }
    },
    {
      id: 'view_kanban',
      category: 'VIEWS',
      title: 'Open: Tasks & Calendar Schedule',
      badge: 'TASKS',
      subtitle: 'To Do, In Progress, Completed board with integrated Monthly Calendar',
      icon: <Kanban size={14} />,
      action: () => {
        setActiveView('kanban');
        setCommandPaletteOpen(false);
      }
    },
    {
      id: 'view_browser',
      category: 'VIEWS',
      title: 'Open: Workspace Browser & Free Search',
      badge: 'DEV',
      subtitle: 'Multi-Tab Browser, Free Web Search, Custom Bookmarks & Developer Tools',
      icon: <Compass size={14} />,
      action: () => {
        setActiveView('browser');
        setCommandPaletteOpen(false);
      }
    },
    {
      id: 'view_stage',
      category: 'VIEWS',
      title: 'Open: Discord-Style Voice, Camera & Screen Stage',
      badge: 'STAGE',
      subtitle: 'Mic & Camera Picker, Specific Window/Screen Share (240p-2K), In-Call Chat',
      icon: <Radio size={14} />,
      action: () => {
        setActiveView('stage');
        setCommandPaletteOpen(false);
      }
    },
    {
      id: 'view_copilot',
      category: 'VIEWS',
      title: 'Open: Whitty AI Assistant',
      badge: 'WHITTY',
      subtitle: 'Formatted Project-Wide AI Assistant Grounded in All Docs, Tasks & Tabs',
      icon: <WhittyAiLogo size={16} />,
      action: () => {
        setActiveView('copilot');
        setCommandPaletteOpen(false);
      }
    },

    // Members (Admin Impersonation Only)
    ...(isAdmin
      ? members.map(m => ({
          id: `member_${m.id}`,
          category: 'MEMBERS' as const,
          title: `Admin Impersonate: ${m.name}`,
          badge: m.badge,
          subtitle: m.id === activeMemberId ? 'Active User' : m.role,
          icon: <Users size={14} />,
          action: () => {
            setActiveMemberId(m.id);
            setCommandPaletteOpen(false);
          }
        }))
      : []),

    // Sign Out Action
    ...(authUser
      ? [
          {
            id: 'action_signout',
            category: 'ACTIONS' as const,
            title: 'Account: Sign Out of WhiteSpace',
            badge: 'AUTH',
            subtitle: `Signed in as ${authUser.name} (${authUser.email})`,
            icon: <Users size={14} />,
            action: () => {
              void signOutSession();
              setCommandPaletteOpen(false);
            }
          }
        ]
      : []),

    // Actions
    {
      id: 'action_guide',
      category: 'ACTIONS',
      title: 'Open: App Demo & Contextual Guide',
      badge: 'CTRL+S+D+F',
      subtitle: 'Complete Page-by-Page Instructions, Feature Diagnostics & Live Tests',
      icon: <HelpCircle size={14} />,
      action: () => {
        setGuideModalOpen(true);
        setCommandPaletteOpen(false);
      }
    },
    {
      id: 'action_rag',
      category: 'ACTIONS',
      title: 'Inspect: Local RAG Knowledge Context',
      badge: 'RAG',
      subtitle: 'Sub-millisecond Vector & Keyword Inverted Index Benchmark',
      icon: <Database size={14} />,
      action: () => {
        setRagInspectorOpen(true);
        setCommandPaletteOpen(false);
      }
    },
    {
      id: 'action_mic',
      category: 'ACTIONS',
      title: audioState.micActive ? 'Hardware: Mute Microphone' : 'Hardware: Unmute Microphone (MIC ON)',
      badge: 'AUDIO',
      subtitle: audioState.micActive ? 'Mic is currently active' : 'Mic is currently muted',
      icon: <Mic size={14} />,
      action: () => {
        toggleMic();
        setCommandPaletteOpen(false);
      }
    },
    {
      id: 'action_deafen',
      category: 'ACTIONS',
      title: audioState.muted ? 'Hardware: Unmute Master Audio' : 'Hardware: Mute Master Audio',
      badge: 'AUDIO',
      subtitle: 'Toggle master sound output',
      icon: <Volume2 size={14} />,
      action: () => {
        toggleMute();
        setCommandPaletteOpen(false);
      }
    },
    {
      id: 'action_stage',
      category: 'ACTIONS',
      title: audioState.stageActive ? 'WebRTC: Leave Studio Stage' : 'WebRTC: Join Studio Stage',
      badge: 'RTC',
      subtitle: '510 kbps stereo voice & 60fps screen stage',
      icon: <Radio size={14} />,
      action: () => {
        toggleStage();
        setActiveView('stage');
        setCommandPaletteOpen(false);
      }
    }
  ];

  // Fuzzy filter
  const filteredItems = items.filter(item => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.badge && item.badge.toLowerCase().includes(q)) ||
      (item.subtitle && item.subtitle.toLowerCase().includes(q))
    );
  });

  // Handle Keyboard Arrows & Enter
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % (filteredItems.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + filteredItems.length) % (filteredItems.length || 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        filteredItems[selectedIndex].action();
      }
    }
  };

  if (!commandPaletteOpen) return null;

  return (
    <div
      onClick={() => setCommandPaletteOpen(false)}
      className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-start justify-center pt-20 z-50 p-4 select-none animate-fade-in"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-xl bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Top Search Input */}
        <div className="flex items-center px-4 py-3 border-b border-[#222229] bg-[#141418]">
          <Search size={15} className="text-[#FF5A1F] mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="TYPE A COMMAND OR SEARCH (SPACES, VIEWS, ACTIONS)..."
            className="w-full bg-transparent text-xs font-mono text-[#FFFFFF] placeholder-[#6E6E7C] outline-none"
          />
          <kbd className="px-2 py-0.5 rounded-md bg-[#0A0A0D] border border-[#2D2D36] text-[10px] font-mono text-[#8A8A98] shrink-0">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1 bg-[#0A0A0D] custom-scrollbar">
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#6E6E7C]">
              No matching commands found for &quot;{query}&quot;
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={item.action}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  {...(isSelected ? {} : cursorSpotlightProps)}
                  className={`flex items-center justify-between px-3 py-2 text-xs cursor-pointer rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847] font-bold wc-orange-glow'
                      : 'cursor-spotlight bg-transparent text-[#A8A8B4] border-transparent hover:bg-[#16161B] hover:text-[#FFFFFF]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={isSelected ? 'text-[#FFFFFF]' : 'text-[#8A8A98]'}>
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate tracking-tight">{item.title}</div>
                      {item.subtitle && (
                        <div className={`text-[11px] truncate ${isSelected ? 'text-[#FFE2D6]' : 'text-[#6E6E7C]'}`}>
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    {item.badge && (
                      <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono border font-bold ${
                        isSelected
                          ? 'border-[#FFFFFF] bg-[#050507] text-[#FFFFFF]'
                          : 'border-[#2D2D36] bg-[#16161B] text-[#A8A8B4]'
                      }`}>
                        {item.badge}
                      </span>
                    )}
                    <span className={`text-[9px] font-mono uppercase ${isSelected ? 'text-[#FFE2D6]' : 'text-[#6E6E7C]'}`}>
                      {item.category}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Navigation Hints */}
        <div className="px-4 py-2 bg-[#141418] border-t border-[#222229] flex items-center justify-between text-[10px] font-mono text-[#6E6E7C]">
          <div className="flex items-center gap-3">
            <span><kbd className="px-1.5 py-0.5 rounded border border-[#2D2D36] bg-[#0A0A0D] text-[#A8A8B4]">↑</kbd> <kbd className="px-1.5 py-0.5 rounded border border-[#2D2D36] bg-[#0A0A0D] text-[#A8A8B4]">↓</kbd> Navigate</span>
            <span><kbd className="px-1.5 py-0.5 rounded border border-[#2D2D36] bg-[#0A0A0D] text-[#A8A8B4]">ENTER</kbd> Run</span>
            <span><kbd className="px-1.5 py-0.5 rounded border border-[#2D2D36] bg-[#0A0A0D] text-[#A8A8B4]">ESC</kbd> Close</span>
          </div>
          <span className="hidden sm:inline text-[#FF5A1F] font-bold">COMMAND PALETTE</span>
        </div>
      </div>
    </div>
  );
};
