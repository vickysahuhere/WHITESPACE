import React from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { BrandLogo } from '../common/BrandLogo';
import { Menu, ChevronDown } from 'lucide-react';

interface MobileTopBarProps {
  onOpenChannelDrawer: () => void;
  onOpenMemberModal: () => void;
  onOpenModelModal: () => void;
}

export const MobileTopBar: React.FC<MobileTopBarProps> = ({
  onOpenChannelDrawer,
  onOpenMemberModal,
  onOpenModelModal
}) => {
  const { activeSpace, activeView, activeMember, isKeyLinked } = useWorkspace();

  const viewLabel =
    activeView === 'copilot'
      ? 'WHITTY'
      : activeView === 'kanban'
      ? 'TASKS'
      : activeView === 'editor'
      ? 'DOCS'
      : activeView.toUpperCase();

  return (
    <header
      className="h-14 bg-[#0A0A0E] wc-top-sheen border-b border-[#1E1E27] px-3 flex items-center justify-between select-none shrink-0 z-30 text-xs pt-[env(safe-area-inset-top)] gap-2"
    >
      {/* Left: Discord iOS Drawer Trigger + Space Pill + Active Channel */}
      <button
        onClick={onOpenChannelDrawer}
        className="flex items-center gap-2 px-2.5 py-2 bg-[#121218] hover:bg-[#1A1A23] border border-[#24242E] rounded-xl text-left min-w-0 shrink interactive-press transition-colors"
        title="Open Discord Channels & Spaces"
      >
        <Menu size={16} className="text-[#8A8A98] shrink-0" />
        <BrandLogo size={19} className="shrink-0" />
        <span className="text-[11px] font-mono font-bold bg-[#FF5A1F] text-[#050507] px-2 py-0.5 rounded-md shrink-0">
          {activeSpace.badge}
        </span>
        <span className="text-xs font-display font-bold text-[#FFFFFF] truncate max-w-[110px]">
          #{viewLabel.toLowerCase()}
        </span>
        <ChevronDown size={14} className="text-[#7A7A86] shrink-0" />
      </button>

      {/* Right: Gemini Status + Active Member Badge */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onOpenModelModal}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-mono font-semibold transition-colors interactive-press ${
            isKeyLinked
              ? 'border-[#FF5A1F]/40 bg-[#FF5A1F]/12 text-[#FFFFFF]'
              : 'border-[#24242E] bg-[#121218] text-[#8A8A96]'
          }`}
          title="Google Gemini Models & Key"
        >
          <span className={`w-2 h-2 rounded-full ${isKeyLinked ? 'bg-[#FF5A1F] shadow-[0_0_8px_rgba(255,90,31,0.6)]' : 'bg-[#5A5A66]'}`} />
          <span>{isKeyLinked ? 'AI' : 'LOCAL'}</span>
        </button>

        <button
          onClick={onOpenMemberModal}
          className="flex items-center justify-center px-3 py-2 rounded-xl bg-[#121218] hover:bg-[#1A1A23] border border-[#24242E] interactive-press transition-colors"
          title="Account & Profile Settings"
        >
          <span className="text-xs font-mono font-bold text-[#FFFFFF]">{activeMember.badge}</span>
        </button>
      </div>
    </header>
  );
};
