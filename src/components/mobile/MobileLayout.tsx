import React, { useState } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { MobileTopBar } from './MobileTopBar';
import { MobileBottomNav } from './MobileBottomNav';
import { MobileChannelDrawer } from './MobileChannelDrawer';
import { MobileLowerPanel } from './MobileLowerPanel';
import { ChatView } from '../chat/ChatView';
import { StageView } from '../stage/StageView';
import { NotionEditor } from '../editor/NotionEditor';
import { KanbanView } from '../kanban/KanbanView';
import { BrowserView } from '../browser/BrowserView';
import { CopilotDrawer } from '../layout/CopilotDrawer';
import { CommandPalette } from '../common/CommandPalette';
import { SpaceManagerModal } from '../spaces/SpaceManagerModal';
import { MemberManagerModal } from '../members/MemberManagerModal';
import { ModelDiscoveryModal } from '../common/ModelDiscoveryModal';
import { CloudSyncModal } from '../common/CloudSyncModal';
import { WorkspaceExportModal } from '../common/WorkspaceExportModal';
import { RAGInspectorModal } from '../rag/RAGInspectorModal';
import { AppGuideModal } from '../guide/AppGuideModal';
import { AudioHardwareModal } from '../stage/AudioHardwareModal';
import { useAudio } from '../../context/AudioContext';
import { Task } from '../../types';

export const MobileLayout: React.FC = () => {
  const { activeView, setCommandPaletteOpen, guideModalOpen, setGuideModalOpen } = useWorkspace();
  const { showHardwareModal, setShowHardwareModal } = useAudio();

  React.useEffect(() => {
    const onOpenModelEvent = () => setShowModelModal(true);
    window.addEventListener('whitespace-open-model-modal', onOpenModelEvent);
    return () => window.removeEventListener('whitespace-open-model-modal', onOpenModelEvent);
  }, []);

  const [showChannelDrawer, setShowChannelDrawer] = useState(false);
  const [lowerPanelExpanded, setLowerPanelExpanded] = useState(false);
  const [showSpaceModal, setShowSpaceModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [showModelModal, setShowModelModal] = useState(false);
  const [showCloudSyncModal, setShowCloudSyncModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [copilotDrawerOpen, setCopilotDrawerOpen] = useState(false);
  const [dispatchedTask, setDispatchedTask] = useState<Task | null>(null);

  return (
    <div className="h-[100dvh] w-screen bg-[#050507] text-[#FFFFFF] overflow-hidden flex flex-col select-none">
      {/* 1. Discord iOS TopBar */}
      <MobileTopBar
        onOpenChannelDrawer={() => setShowChannelDrawer(true)}
        onOpenMemberModal={() => setShowMemberModal(true)}
        onOpenModelModal={() => setShowModelModal(true)}
      />

      {/* 2. Main Viewport Content across all 5 Workspace Channels */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#050507] wc-ambient-grid p-2 pb-[124px]">
        {activeView === 'editor' ? (
          <NotionEditor />
        ) : activeView === 'kanban' ? (
          <KanbanView
            onDispatchTask={(task) => {
              setDispatchedTask(task);
              setCopilotDrawerOpen(true);
            }}
          />
        ) : activeView === 'browser' ? (
          <BrowserView />
        ) : activeView === 'stage' ? (
          <StageView />
        ) : (
          <ChatView />
        )}
      </main>

      {/* 3. Discord iOS Slide-Over Channel & Server Drawer */}
      <MobileChannelDrawer
        isOpen={showChannelDrawer}
        onClose={() => setShowChannelDrawer(false)}
        onOpenSpaceManager={() => setShowSpaceModal(true)}
      />

      {/* 4. Discord iOS Expandable Lower Control Panel */}
      <MobileLowerPanel
        isExpanded={lowerPanelExpanded}
        onToggleExpand={() => setLowerPanelExpanded(prev => !prev)}
        onClose={() => setLowerPanelExpanded(false)}
        onOpenAudioSettings={() => setShowHardwareModal(true)}
        onOpenSpaceModal={() => setShowSpaceModal(true)}
        onOpenMemberModal={() => setShowMemberModal(true)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onOpenCloudSync={() => setShowCloudSyncModal(true)}
        onOpenExport={() => setShowExportModal(true)}
        onOpenGuide={() => setGuideModalOpen(true)}
      />

      {/* 5. Frosted iOS Bottom Navigation Bar */}
      <MobileBottomNav
        onOpenChannelsDrawer={() => setShowChannelDrawer(true)}
        onToggleLowerPanel={() => setLowerPanelExpanded(prev => !prev)}
      />

      {/* Mobile Accessible Modals */}
      <CommandPalette />
      <SpaceManagerModal isOpen={showSpaceModal} onClose={() => setShowSpaceModal(false)} />
      <MemberManagerModal isOpen={showMemberModal} onClose={() => setShowMemberModal(false)} />
      <ModelDiscoveryModal isOpen={showModelModal} onClose={() => setShowModelModal(false)} />
      <CloudSyncModal isOpen={showCloudSyncModal} onClose={() => setShowCloudSyncModal(false)} />
      <WorkspaceExportModal isOpen={showExportModal} onClose={() => setShowExportModal(false)} />
      <RAGInspectorModal />
      <AppGuideModal isOpen={guideModalOpen} onClose={() => setGuideModalOpen(false)} />
      <AudioHardwareModal isOpen={showHardwareModal} onClose={() => setShowHardwareModal(false)} />
      <CopilotDrawer
        isOpen={copilotDrawerOpen}
        onClose={() => setCopilotDrawerOpen(false)}
        dispatchedTask={dispatchedTask}
        onClearTask={() => setDispatchedTask(null)}
      />
    </div>
  );
};
