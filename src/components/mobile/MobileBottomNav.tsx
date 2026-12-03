import React from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { WhittyAiLogo } from '../common/WhittyAiLogo';
import { Layers, Hash, Calendar, Radio } from 'lucide-react';

interface MobileBottomNavProps {
  onOpenChannelsDrawer: () => void;
  onToggleLowerPanel?: () => void;
}

/**
 * Discord iOS Frosted Bottom Tab Bar (Home/Spaces, Whitty, Docs, Tasks, Stage).
 */
export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  onOpenChannelsDrawer
}) => {
  const { activeView, setActiveView, audioState } = useWorkspace();

  const tabs: {
    id: string;
    label: string;
    icon: React.ReactNode;
    active: boolean;
    badgeDot?: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'spaces',
      label: 'SPACES',
      icon: <Layers size={21} />,
      active: false,
      onClick: onOpenChannelsDrawer
    },
    {
      id: 'copilot',
      label: 'WHITTY',
      icon: <WhittyAiLogo size={23} />,
      active: activeView === 'copilot',
      onClick: () => setActiveView('copilot')
    },
    {
      id: 'editor',
      label: 'DOCS',
      icon: <Hash size={21} />,
      active: activeView === 'editor',
      onClick: () => setActiveView('editor')
    },
    {
      id: 'kanban',
      label: 'TASKS',
      icon: <Calendar size={21} />,
      active: activeView === 'kanban',
      onClick: () => setActiveView('kanban')
    },
    {
      id: 'stage',
      label: 'STAGE',
      icon: <Radio size={21} className={audioState.stageActive ? 'text-[#FF5A1F]' : ''} />,
      active: activeView === 'stage',
      badgeDot: audioState.stageActive,
      onClick: () => setActiveView('stage')
    }
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 h-[66px] bg-[#08080C]/95 backdrop-blur-2xl border-t border-[#1D1D26] flex items-center justify-around px-1.5 z-30 select-none pb-[env(safe-area-inset-bottom)]">
      {tabs.map(tab => (
        <button
          key={tab.id}
          type="button"
          onClick={tab.onClick}
          className={`flex-1 flex flex-col items-center justify-center py-1.5 rounded-xl transition-all interactive-press ${
            tab.active ? 'text-[#FFFFFF]' : 'text-[#747482] hover:text-[#FFFFFF]'
          }`}
        >
          <div className="relative flex items-center justify-center">
            <span className={tab.active ? 'text-[#FF5A1F]' : ''}>{tab.icon}</span>
            {tab.badgeDot && (
              <span className="absolute -top-0.5 -right-2 w-2 h-2 rounded-full bg-[#FF5A1F] shadow-[0_0_8px_rgba(255,90,31,0.85)]" />
            )}
          </div>
          <span className="text-[10px] font-mono font-bold tracking-wider mt-1">
            {tab.label}
          </span>
        </button>
      ))}
    </nav>
  );
};
