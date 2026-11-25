import React from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { BrandLogo } from '../common/BrandLogo';

interface MobileTopBarProps {
  onOpenSpaceModal: () => void;
  onOpenMemberModal: () => void;
  onOpenModelModal: () => void;
}

export const MobileTopBar: React.FC<MobileTopBarProps> = ({
  onOpenSpaceModal,
  onOpenMemberModal,
  onOpenModelModal
}) => {
  const { activeSpace, activeView, activeMember, isKeyLinked } = useWorkspace();

  return (
    <header
      className="h-12 bg-[#0A0A0D] wc-top-sheen border-b border-[#222229] px-3 flex items-center justify-between select-none shrink-0 z-30 text-xs pt-[env(safe-area-inset-top)]"
    >
      {/* Left: App Logo & Active Space Switcher */}
      <button
        onClick={onOpenSpaceModal}
        className="flex items-center gap-1.5 px-2 py-1 bg-[#101014] hover:bg-[#1E1E25] border border-[#222229] rounded-xl text-left shrink-0 interactive-press transition-colors"
        title="Switch or Manage Spaces"
      >
        <BrandLogo size={18} />
        <span className="text-[10px] font-mono font-bold bg-[#FF5A1F] text-[#050507] px-1.5 py-0.5 rounded-md">
          {activeSpace.badge}
        </span>
        <span className="text-[11px] font-display font-bold text-[#FFFFFF] truncate max-w-[92px]">
          {activeSpace.name}
        </span>
      </button>

      {/* Center: Active View Tag */}
      <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#8A8A96] uppercase">
        <span className="text-[#FFFFFF] font-bold">
          {activeView === 'stage' ? 'STAGE' : 'WHITTY'}
        </span>
      </div>

      {/* Right: Quick Member Profile & Gemini Status */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Gemini AI Status Indicator */}
        <button
          onClick={onOpenModelModal}
          className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl border text-[10px] font-mono font-semibold transition-colors interactive-press ${
            isKeyLinked
              ? 'border-[#FF5A1F]/40 bg-[#FF5A1F]/12 text-[#FFFFFF]'
              : 'border-[#222229] bg-[#101014] text-[#8A8A96]'
          }`}
          title="Google Gemini Models & Key"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isKeyLinked ? 'bg-[#FF5A1F] shadow-[0_0_8px_rgba(255,90,31,0.6)]' : 'bg-[#5A5A66]'}`} />
          <span>{isKeyLinked ? 'AI' : 'LOCAL'}</span>
        </button>

        {/* Member Avatar Badge */}
        <button
          onClick={onOpenMemberModal}
          className="flex items-center justify-center px-2.5 py-1.5 rounded-xl bg-[#101014] hover:bg-[#1E1E25] border border-[#222229] interactive-press transition-colors"
          title="Switch Active Team Member"
        >
          <span className="text-[11px] font-mono font-bold text-[#FFFFFF]">{activeMember.badge}</span>
        </button>
      </div>
    </header>
  );
};
