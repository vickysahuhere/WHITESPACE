import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useRAG } from '../../context/RAGContext';
import { firebaseSync } from '../../services/firebaseSync';
import { WindowControls } from './WindowControls';
import { BrandLogo } from '../common/BrandLogo';
import { WhittyAiLogo } from '../common/WhittyAiLogo';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import {
  Search,
  Database,
  Cloud,
  Download,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
  ShieldCheck,
  LogOut
} from 'lucide-react';

export const TopBar: React.FC<{
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onUserClick: () => void;
  onOpenCommandPalette: () => void;
  onToggleCopilotDrawer?: () => void;
  isCopilotDrawerOpen?: boolean;
  onToggleMemberRoster?: () => void;
  isMemberRosterOpen?: boolean;
  onOpenModelDiscovery?: () => void;
  onOpenCloudSync?: () => void;
  onOpenExport?: () => void;
}> = ({
  sidebarCollapsed = false,
  onToggleSidebar,
  onUserClick,
  onOpenCommandPalette,
  onToggleCopilotDrawer,
  isCopilotDrawerOpen,
  onToggleMemberRoster,
  isMemberRosterOpen,
  onOpenModelDiscovery,
  onOpenCloudSync,
  onOpenExport
}) => {
  const {
    activeSpace,
    activeView,
    activeMember,
    isAdmin,
    isImpersonating,
    returnToAdminSeat,
    authUser,
    signOutSession,
    isKeyLinked,
    guideModalOpen,
    setGuideModalOpen
  } = useWorkspace();
  const { totalChunksIndexed, setRagInspectorOpen } = useRAG();
  const [isCloudAuthorized, setIsCloudAuthorized] = useState(() => firebaseSync.isAuthorized());

  useEffect(() => {
    const checkSync = () => setIsCloudAuthorized(firebaseSync.isAuthorized());
    window.addEventListener('storage', checkSync);
    return () => window.removeEventListener('storage', checkSync);
  }, []);

  const viewLabel = activeView === 'copilot' ? 'WHITTY' : activeView === 'kanban' ? 'TASKS' : activeView.toUpperCase();

  return (
    <header
      className="h-13 bg-[#050507] border-b border-[#18181F] px-3.5 sm:px-4 flex items-center justify-between select-none shrink-0 z-20 gap-2.5 sm:gap-3.5 overflow-hidden"
      style={{ WebkitAppRegion: 'drag' } as any}
    >
      {/* Left: Sidebar Toggle + Discord Breadcrumb */}
      <div
        className="flex items-center gap-2.5 text-sm text-[#D4D4DD] min-w-0 shrink"
        style={{ WebkitAppRegion: 'no-drag' } as any}
      >
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarCollapsed ? 'Expand Sidebar (Ctrl+B)' : 'Collapse Sidebar (Ctrl+B)'}
            className="interactive-press w-9 h-9 rounded-xl border border-transparent hover:border-[#26262F] hover:bg-[#141419] text-[#8A8A98] hover:text-[#FFFFFF] flex items-center justify-center shrink-0 transition-colors"
          >
            {sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        )}

        <BrandLogo size={22} className="shrink-0" />
        <span className="hidden xl:inline text-[#FFFFFF] font-display font-extrabold tracking-tight text-sm shrink-0">
          WHITESPACE
        </span>
        <span className="hidden xl:inline text-[#3F3F4C] shrink-0">/</span>
        <span className="text-[#FFFFFF] font-display font-semibold truncate text-xs sm:text-sm max-w-[120px] sm:max-w-[170px] lg:max-w-[220px]" title={activeSpace.name}>
          {activeSpace.name}
        </span>
        <span className="hidden md:inline text-[#3F3F4C] shrink-0">/</span>
        <span className="hidden md:inline-flex items-center gap-1 text-[#FF7847] font-mono uppercase shrink-0 text-[11px] tracking-wider font-bold bg-[#FF5A1F]/12 px-2.5 py-0.5 rounded-lg border border-[#FF5A1F]/35">
          #{viewLabel}
        </span>
      </div>

      {/* Center: Discord-style Search Pill */}
      <div
        className="flex-1 flex justify-center min-w-[100px] max-w-[380px] mx-auto"
        style={{ WebkitAppRegion: 'no-drag' } as any}
      >
        <button
          type="button"
          onClick={onOpenCommandPalette}
          {...cursorSpotlightProps}
          className="cursor-spotlight interactive-press w-full h-9 flex items-center justify-between gap-2 px-3.5 bg-[#101015] hover:bg-[#16161E] border border-[#24242E] hover:border-[#FF5A1F]/60 rounded-xl text-xs text-[#8A8A98] hover:text-[#FFFFFF] transition-all overflow-hidden"
          title="Open Command Palette (CTRL+K)"
        >
          <span className="flex items-center gap-2 min-w-0 truncate font-sans">
            <Search size={14} className="text-[#FF5A1F] shrink-0" />
            <span className="text-xs truncate hidden lg:inline">Search workspace or jump to channel...</span>
            <span className="text-xs truncate lg:hidden">Search...</span>
          </span>
          <kbd className="hidden sm:inline-block text-[10px] bg-[#08080B] border border-[#282834] rounded-md px-2 py-0.5 text-[#8A8A98] shrink-0 font-mono font-bold">
            CTRL+K
          </kbd>
        </button>
      </div>

      {/* Right: Streamlined Discord Action Cluster & Identity */}
      <div
        className="flex items-center gap-1.5 shrink-0 whitespace-nowrap"
        style={{ WebkitAppRegion: 'no-drag' } as any}
      >
        <button
          type="button"
          onClick={() => setGuideModalOpen(true)}
          className={`interactive-press h-9 flex items-center gap-1.5 px-3 rounded-xl border text-xs font-display font-bold shrink-0 transition-all ${
            guideModalOpen
              ? 'bg-[#FFFFFF] text-[#050507] border-[#FFFFFF]'
              : 'border-[#24242E] bg-[#101015] hover:bg-[#16161E] text-[#D4D4DD] hover:text-[#FFFFFF] hover:border-[#FF5A1F]/50'
          }`}
          title="Open App Guide & Interactive Help (F1 or Ctrl+H)"
        >
          <BookOpen size={14} className={guideModalOpen ? 'text-[#050507]' : 'text-[#FF5A1F]'} />
          <span className="tracking-tight">GUIDE</span>
        </button>

        <button
          type="button"
          onClick={onOpenModelDiscovery}
          className={`interactive-press h-9 flex items-center gap-1.5 px-3 rounded-xl border text-xs shrink-0 transition-all ${
            isKeyLinked
              ? 'border-[#FF5A1F]/40 hover:border-[#FF5A1F] bg-[#FF5A1F]/12 hover:bg-[#FF5A1F]/20 text-[#FFFFFF]'
              : 'border-[#24242E] bg-[#101015] text-[#8A8A98] hover:text-[#FFFFFF]'
          }`}
          title="Google Gemini Models & REST API Key"
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${isKeyLinked ? 'bg-[#FF5A1F] animate-pulse' : 'bg-[#52525B]'}`} />
          <span className="font-display font-bold text-xs tracking-tight">{isKeyLinked ? 'GEMINI' : 'LOCAL'}</span>
        </button>

        <button
          type="button"
          onClick={() => setRagInspectorOpen(true)}
          title="Local RAG Context Inspector (<1ms retrieval)"
          className="interactive-press h-9 flex items-center gap-1.5 px-3 rounded-xl border border-[#24242E] hover:border-[#FF5A1F]/60 bg-[#101015] hover:bg-[#16161E] text-xs text-[#D4D4DD] hover:text-[#FFFFFF] transition-all shrink-0 font-sans"
        >
          <Database size={13} className="text-[#8A8A98] shrink-0" />
          <span className="hidden lg:inline font-display font-bold text-xs">RAG</span>
          <span className="text-[#FF5A1F] font-mono font-bold text-xs">({totalChunksIndexed})</span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleMemberRoster && (
            <button
              type="button"
              onClick={onToggleMemberRoster}
              title="Show / Hide Member List"
              className={`interactive-press w-9 h-9 rounded-xl border flex items-center justify-center transition-all ${
                isMemberRosterOpen
                  ? 'bg-[#1D1D26] text-[#FF5A1F] border-[#FF5A1F]/45'
                  : 'border-[#24242E] bg-[#101015] hover:bg-[#16161E] text-[#8A8A98] hover:text-[#FFFFFF]'
              }`}
            >
              <Users size={15} />
            </button>
          )}

          {onOpenCloudSync && (
            <button
              type="button"
              onClick={onOpenCloudSync}
              title={`Free Cloud Sync (${isCloudAuthorized ? 'Connected' : 'Local / Offline'})`}
              className="interactive-press w-9 h-9 rounded-xl border border-[#24242E] bg-[#101015] hover:bg-[#16161E] hover:border-[#FF5A1F]/50 flex items-center justify-center text-[#8A8A98] hover:text-[#FFFFFF] transition-all"
            >
              <Cloud size={15} className={isCloudAuthorized ? 'text-[#FF5A1F]' : 'text-[#787886]'} />
            </button>
          )}

          {onOpenExport && (
            <button
              type="button"
              onClick={onOpenExport}
              title="Export Workspace Docs, Python Bridge & Backups"
              className="interactive-press w-9 h-9 rounded-xl border border-[#24242E] bg-[#101015] hover:bg-[#16161E] hover:border-[#FF5A1F]/50 flex items-center justify-center text-[#8A8A98] hover:text-[#FFFFFF] transition-all"
            >
              <Download size={15} />
            </button>
          )}

          {onToggleCopilotDrawer && (
            <button
              type="button"
              onClick={onToggleCopilotDrawer}
              title="Toggle Whitty AI Drawer"
              className={`interactive-press w-9 h-9 rounded-xl border flex items-center justify-center transition-all ${
                isCopilotDrawerOpen
                  ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847] wc-orange-glow'
                  : 'border-[#24242E] bg-[#101015] hover:bg-[#16161E] hover:border-[#FF5A1F]/50 text-[#8A8A98] hover:text-[#FFFFFF]'
              }`}
            >
              <WhittyAiLogo size={22} />
            </button>
          )}
        </div>

        {/* Admin Return Banner if Impersonating */}
        {isAdmin && isImpersonating && (
          <button
            type="button"
            onClick={returnToAdminSeat}
            title="Return from impersonated session to Admin seat"
            className="interactive-press h-9 px-2.5 rounded-xl bg-[#FF5A1F] text-[#050507] text-[11px] font-mono font-bold shrink-0"
          >
            EXIT VIEW ({activeMember.badge})
          </button>
        )}

        {/* Active Member Pill */}
        <button
          type="button"
          onClick={onUserClick}
          className="interactive-press h-9 px-2.5 flex items-center gap-2 bg-[#101015] hover:bg-[#16161E] border border-[#282834] hover:border-[#FF5A1F] rounded-xl text-xs text-[#FFFFFF] transition-all shrink-0"
          title={`Team Member: ${activeMember.name} (${activeMember.role})`}
        >
          <span className="text-[11px] font-mono font-bold text-[#050507] bg-[#FF5A1F] px-2 py-0.5 rounded-md">
            {activeMember.badge}
          </span>
          <span className="hidden 2xl:inline text-xs truncate max-w-[104px] font-display font-semibold">
            {activeMember.name}
          </span>
          {isAdmin && <ShieldCheck size={13} className="text-[#FF5A1F] shrink-0" />}
        </button>

        {authUser && (
          <button
            type="button"
            onClick={() => void signOutSession()}
            title="Sign Out of WhiteSpace"
            className="interactive-press w-9 h-9 rounded-xl border border-[#24242E] bg-[#101015] hover:bg-red-500/15 hover:border-red-500/45 text-[#8A8A98] hover:text-red-300 flex items-center justify-center transition-colors shrink-0"
          >
            <LogOut size={14} />
          </button>
        )}

        <WindowControls />
      </div>
    </header>
  );
};
