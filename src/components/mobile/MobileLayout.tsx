import React, { useState } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { MobileTopBar } from './MobileTopBar';
import { MobileBottomNav } from './MobileBottomNav';
import { ChatView } from '../chat/ChatView';
import { StageView } from '../stage/StageView';
import { SpaceManagerModal } from '../spaces/SpaceManagerModal';
import { MemberManagerModal } from '../members/MemberManagerModal';
import { ModelDiscoveryModal } from '../common/ModelDiscoveryModal';
import { AudioHardwareModal } from '../stage/AudioHardwareModal';
import { useAudio } from '../../context/AudioContext';

export const MobileLayout: React.FC = () => {
  const { activeView } = useWorkspace();
  const { showHardwareModal, setShowHardwareModal } = useAudio();

  const [showSpaceModal, setShowSpaceModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [showModelModal, setShowModelModal] = useState(false);

  return (
    <div className="h-[100dvh] w-screen bg-[#050507] text-[#FFFFFF] overflow-hidden flex flex-col select-none">
      {/* 1. Mobile TopBar */}
      <MobileTopBar
        onOpenSpaceModal={() => setShowSpaceModal(true)}
        onOpenMemberModal={() => setShowMemberModal(true)}
        onOpenModelModal={() => setShowModelModal(true)}
      />

      {/* 2. Main Viewport Content (AI Bot or Studio Stage) */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#050507] wc-ambient-grid p-2 pb-[4.5rem]">
        {activeView === 'stage' ? (
          <StageView />
        ) : (
          <ChatView />
        )}
      </main>

      {/* 3. Mobile Bottom Navigation Dock */}
      <MobileBottomNav
        onOpenAudioSettings={() => setShowHardwareModal(true)}
      />

      {/* --- Mobile Accessible Modals --- */}
      <SpaceManagerModal
        isOpen={showSpaceModal}
        onClose={() => setShowSpaceModal(false)}
      />

      <MemberManagerModal
        isOpen={showMemberModal}
        onClose={() => setShowMemberModal(false)}
      />

      <ModelDiscoveryModal
        isOpen={showModelModal}
        onClose={() => setShowModelModal(false)}
      />

      <AudioHardwareModal
        isOpen={showHardwareModal}
        onClose={() => setShowHardwareModal(false)}
      />
    </div>
  );
};
