import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { DiscordRail } from './DiscordRail';
import { NotionSidebar } from './NotionSidebar';
import { TopBar } from './TopBar';
import { CommandPalette } from '../common/CommandPalette';
import { SpaceManagerModal } from '../spaces/SpaceManagerModal';
import { NotionEditor } from '../editor/NotionEditor';
import { RAGInspectorModal } from '../rag/RAGInspectorModal';
import { MemberManagerModal } from '../members/MemberManagerModal';
import { ChatView } from '../chat/ChatView';
import { AssistantModal } from '../assistant/AssistantModal';
import { BrowserView } from '../browser/BrowserView';
import { StageView } from '../stage/StageView';
import { KanbanView } from '../kanban/KanbanView';
import { AudioHardwareModal } from '../stage/AudioHardwareModal';
import { ModelDiscoveryModal } from '../common/ModelDiscoveryModal';
import { CloudSyncModal } from '../common/CloudSyncModal';
import { WorkspaceExportModal } from '../common/WorkspaceExportModal';
import { AppGuideModal } from '../guide/AppGuideModal';
import { MobileLayout } from '../mobile/MobileLayout';
import { useIsMobile } from '../../hooks/useIsMobile';
import { CopilotDrawer } from './CopilotDrawer';
import { useAudio } from '../../context/AudioContext';
import { Task } from '../../types';
import { X, Sparkles } from 'lucide-react';

export const MainLayout: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const {
    activeSpace,
    updateSpace,
    activeView,
    setCommandPaletteOpen,
    guideModalOpen,
    setGuideModalOpen
  } = useWorkspace();

  const [showSpaceManagerModal, setShowSpaceManagerModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [showSoulModal, setShowSoulModal] = useState(false);
  const [showAssistantModal, setShowAssistantModal] = useState(false);
  const [showModelModal, setShowModelModal] = useState(false);
  const [showCloudSyncModal, setShowCloudSyncModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [copilotDrawerOpen, setCopilotDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dispatchedTask, setDispatchedTask] = useState<Task | null>(null);
  const { showHardwareModal, setShowHardwareModal } = useAudio();

  const [soulContent, setSoulContent] = useState(activeSpace.soulMd);

  const isMobile = useIsMobile(768);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarCollapsed(prev => !prev);
      }
      if (e.key === 'Escape' && showSoulModal) {
        setShowSoulModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showSoulModal]);

  const handleSaveSoul = () => {
    updateSpace(activeSpace.id, { soulMd: soulContent });
    setShowSoulModal(false);
  };

  if (isMobile) {
    return <MobileLayout />;
  }

  return (
    <div className="flex h-screen w-screen bg-[#050507] text-[#FFFFFF] overflow-hidden select-none">
      {/* 1. Far-Left Vertical Space Rail */}
      <DiscordRail onAddSpaceClick={() => setShowSpaceManagerModal(true)} />

      {/* 2. Collapsible Navigation & Knowledge Sidebar */}
      <NotionSidebar
        isCollapsed={sidebarCollapsed}
        onUserClick={() => setShowMemberModal(true)}
        onSoulClick={() => {
          setSoulContent(activeSpace.soulMd);
          setShowSoulModal(true);
        }}
        onManageSpaces={() => setShowSpaceManagerModal(true)}
        onAssistantClick={() => setShowAssistantModal(true)}
      />

      {/* 3. Main Stage Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#050507] overflow-hidden">
        <TopBar
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed(prev => !prev)}
          onUserClick={() => setShowMemberModal(true)}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onToggleCopilotDrawer={() => setCopilotDrawerOpen(prev => !prev)}
          isCopilotDrawerOpen={copilotDrawerOpen}
          onOpenModelDiscovery={() => setShowModelModal(true)}
          onOpenCloudSync={() => setShowCloudSyncModal(true)}
          onOpenExport={() => setShowExportModal(true)}
        />

        {/* Primary Viewport Host */}
        <main className="flex-1 overflow-auto bg-[#050507] wc-ambient-grid p-2.5 sm:p-3 min-h-0">
          {children || (
            activeView === 'editor' ? (
              <NotionEditor />
            ) : activeView === 'copilot' ? (
              <ChatView />
            ) : activeView === 'browser' ? (
              <BrowserView />
            ) : activeView === 'stage' ? (
              <StageView />
            ) : (
              <KanbanView
                onDispatchTask={(task) => {
                  setDispatchedTask(task);
                  setCopilotDrawerOpen(true);
                }}
              />
            )
          )}
        </main>
      </div>

      {/* Global Modals */}
      <CommandPalette />
      <SpaceManagerModal isOpen={showSpaceManagerModal} onClose={() => setShowSpaceManagerModal(false)} />
      <RAGInspectorModal />
      <MemberManagerModal isOpen={showMemberModal} onClose={() => setShowMemberModal(false)} />
      <AssistantModal isOpen={showAssistantModal} onClose={() => setShowAssistantModal(false)} />
      <ModelDiscoveryModal isOpen={showModelModal} onClose={() => setShowModelModal(false)} />
      <CloudSyncModal isOpen={showCloudSyncModal} onClose={() => setShowCloudSyncModal(false)} />
      <WorkspaceExportModal isOpen={showExportModal} onClose={() => setShowExportModal(false)} />
      <AudioHardwareModal isOpen={showHardwareModal} onClose={() => setShowHardwareModal(false)} />
      <AppGuideModal isOpen={guideModalOpen} onClose={() => setGuideModalOpen(false)} />

      {/* Space SOUL.MD Prompt Editor Modal */}
      {showSoulModal && (
        <div
          onClick={() => setShowSoulModal(false)}
          className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fade-in"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl p-6 shadow-2xl flex flex-col max-h-[85vh]"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#222229] mb-3">
              <div className="flex items-center gap-2.5">
                <Sparkles size={15} className="text-[#FF5A1F]" />
                <span className="text-sm font-display font-bold tracking-tight text-[#FFFFFF]">
                  System Prompt // {activeSpace.name} (SOUL.MD)
                </span>
              </div>
              <button
                onClick={() => setShowSoulModal(false)}
                className="text-[#8A8A98] hover:text-[#FFFFFF] p-1.5 rounded-full hover:bg-[#1E1E25] transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-[#8A8A98] mb-3 leading-relaxed">
              Persistent master instructions injected into every Gemini query executed inside this space.
            </p>

            <textarea
              value={soulContent}
              onChange={e => setSoulContent(e.target.value)}
              className="flex-1 bg-[#050507] border border-[#222229] focus:border-[#FF5A1F] rounded-2xl p-4 text-xs font-mono text-[#FFFFFF] outline-none resize-none min-h-[260px] custom-scrollbar select-text"
            />

            <div className="flex justify-end gap-2.5 pt-4 border-t border-[#222229] mt-3">
              <button
                onClick={() => setShowSoulModal(false)}
                className="px-4 py-2 rounded-xl border border-[#2D2D36] hover:bg-[#1E1E25] text-[#D4D4DD] text-xs font-semibold transition-all interactive-press"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveSoul}
                className="px-5 py-2 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold hover:bg-[#FF7340] text-xs transition-all wc-orange-glow interactive-press"
              >
                Save SOUL.MD
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Right-Docked AI Copilot Drawer */}
      <CopilotDrawer
        isOpen={copilotDrawerOpen}
        onClose={() => setCopilotDrawerOpen(false)}
        dispatchedTask={dispatchedTask}
        onClearTask={() => setDispatchedTask(null)}
      />
    </div>
  );
};
