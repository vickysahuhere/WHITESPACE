import React from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAudio } from '../../context/AudioContext';
import { webrtcStage } from '../../services/webrtcStage';
import { AudioVisualizerCanvas } from '../stage/AudioVisualizerCanvas';
import { WhittyAiLogo } from '../common/WhittyAiLogo';
import {
  Mic,
  MicOff,
  Headphones,
  VolumeX,
  Video,
  Monitor,
  PhoneOff,
  PhoneCall,
  Sliders,
  ChevronUp,
  Hash,
  Calendar,
  Globe,
  Radio,
  Layers,
  Users,
  Search,
  Cloud,
  Download,
  BookOpen,
  LogOut
} from 'lucide-react';

interface MobileLowerPanelProps {
  isExpanded: boolean;
  onToggleExpand: () => void;
  onClose: () => void;
  onOpenAudioSettings: () => void;
  onOpenSpaceModal: () => void;
  onOpenMemberModal: () => void;
  onOpenCommandPalette: () => void;
  onOpenCloudSync?: () => void;
  onOpenExport?: () => void;
  onOpenGuide?: () => void;
}

/**
 * Discord iOS-inspired lower control panel:
 * - Collapsed: Slim frosted mini-bar above bottom tabs with swipe/grabber handle & quick mic/expand triggers.
 * - Expanded: Full rounded iOS pull-up sheet with round voice controls, quick room pills, and 1-tap workspace tools.
 */
export const MobileLowerPanel: React.FC<MobileLowerPanelProps> = ({
  isExpanded,
  onToggleExpand,
  onClose,
  onOpenAudioSettings,
  onOpenSpaceModal,
  onOpenMemberModal,
  onOpenCommandPalette,
  onOpenCloudSync,
  onOpenExport,
  onOpenGuide
}) => {
  const {
    activeSpace,
    activeView,
    setActiveView,
    authUser,
    signOutSession,
    audioState,
    setStageConnected,
    activeVoiceChannel,
    getVoiceChannelsForSpace,
    activeVoiceChannelId,
    setActiveVoiceChannelId
  } = useWorkspace();
  const { isMicOn, toggleMic, isDeafened, toggleDeafen } = useAudio();

  const isConnected = audioState.stageActive || activeView === 'stage' || webrtcStage.getIsConnected();
  const isLive = isMicOn && !audioState.muted && !isDeafened;
  const spaceChannels = getVoiceChannelsForSpace(activeSpace.id);

  const handleToggleCall = () => {
    if (isConnected) {
      webrtcStage.disconnect();
      setStageConnected(false);
      if (activeView === 'stage') setActiveView('copilot');
    } else {
      setStageConnected(true);
      setActiveView('stage');
    }
  };

  const handleQuickCamera = async () => {
    setStageConnected(true);
    setActiveView('stage');
    if (webrtcStage.getCameraStream()) {
      webrtcStage.stopCamera();
    } else {
      await webrtcStage.startCamera();
    }
    onClose();
  };

  const quickTools = [
    { label: 'Whitty AI', icon: <WhittyAiLogo size={18} />, active: activeView === 'copilot', onClick: () => { setActiveView('copilot'); onClose(); } },
    { label: 'Smart Docs', icon: <Hash size={16} />, active: activeView === 'editor', onClick: () => { setActiveView('editor'); onClose(); } },
    { label: 'Tasks & Cal', icon: <Calendar size={16} />, active: activeView === 'kanban', onClick: () => { setActiveView('kanban'); onClose(); } },
    { label: 'Browser', icon: <Globe size={16} />, active: activeView === 'browser', onClick: () => { setActiveView('browser'); onClose(); } },
    { label: 'Voice Stage', icon: <Radio size={16} />, active: activeView === 'stage', onClick: () => { setStageConnected(true); setActiveView('stage'); onClose(); } },
    { label: 'Spaces', icon: <Layers size={16} />, active: false, onClick: () => { onClose(); onOpenSpaceModal(); } },
    { label: 'Profile', icon: <Users size={16} />, active: false, onClick: () => { onClose(); onOpenMemberModal(); } },
    { label: 'Search', icon: <Search size={16} />, active: false, onClick: () => { onClose(); onOpenCommandPalette(); } },
    ...(onOpenCloudSync ? [{ label: 'Cloud Sync', icon: <Cloud size={16} />, active: false, onClick: () => { onClose(); onOpenCloudSync(); } }] : []),
    ...(onOpenExport ? [{ label: 'Export', icon: <Download size={16} />, active: false, onClick: () => { onClose(); onOpenExport(); } }] : []),
    ...(onOpenGuide ? [{ label: 'Guide', icon: <BookOpen size={16} />, active: false, onClick: () => { onClose(); onOpenGuide(); } }] : []),
    ...(authUser ? [{ label: 'Sign Out', icon: <LogOut size={16} />, active: false, onClick: () => { onClose(); void signOutSession(); } }] : [])
  ];

  return (
    <>
      {/* Expanded iOS Bottom Sheet Overlay */}
      {isExpanded && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-[#050507]/75 backdrop-blur-sm flex flex-col justify-end animate-fade-in"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full rounded-t-[28px] bg-[#0D0D12]/98 backdrop-blur-2xl border-t border-[#2D2D38] shadow-[0_-20px_60px_rgba(0,0,0,0.92)] px-4 pt-2.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-h-[80dvh] flex flex-col gap-4 overflow-y-auto custom-scrollbar"
          >
            {/* iOS Grabber Pill */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Collapse lower control panel"
              className="w-full flex flex-col items-center pt-0.5 pb-1"
            >
              <span className="w-10 h-1 rounded-full bg-[#3A3A48]" />
            </button>

            {/* Sheet Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#FF5A1F] text-[#050507]">
                    {activeSpace.badge}
                  </span>
                  <span className="text-sm font-display font-bold text-[#FFFFFF] truncate">
                    {isConnected ? `Voice Connected // ${activeVoiceChannel.name}` : `${activeSpace.name} // Quick Controls`}
                  </span>
                </div>
                <div className="text-[11px] text-[#7A7A86] mt-0.5">
                  One-thumb Discord iOS control panel
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 rounded-full bg-[#181822] border border-[#2D2D38] text-xs font-semibold text-[#FFFFFF] shrink-0"
              >
                Done
              </button>
            </div>

            {/* Discord iOS Large Circular Voice Controls Row */}
            <div className="bg-[#13131A] border border-[#242430] rounded-2xl p-3.5 space-y-3">
              <div className="grid grid-cols-5 gap-2">
                <button
                  type="button"
                  onClick={() => toggleMic()}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span
                    className={`w-14 h-14 rounded-full flex items-center justify-center border transition-all ${
                      isLive
                        ? 'bg-[#FFFFFF] text-[#050507] border-[#FFFFFF]'
                        : 'bg-[#1D1D26] text-red-400 border-[#2E2E3A]'
                    }`}
                  >
                    {isLive ? <Mic size={22} /> : <MicOff size={22} />}
                  </span>
                  <span className="text-[11px] font-medium text-[#B4B4BE]">
                    {isLive ? 'Mute' : 'Unmute'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={toggleDeafen}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span
                    className={`w-14 h-14 rounded-full flex items-center justify-center border transition-all ${
                      isDeafened
                        ? 'bg-red-500/20 text-red-400 border-red-500/45'
                        : 'bg-[#1D1D26] text-[#FFFFFF] border-[#2E2E3A]'
                    }`}
                  >
                    {isDeafened ? <VolumeX size={22} /> : <Headphones size={22} />}
                  </span>
                  <span className="text-[11px] font-medium text-[#B4B4BE]">
                    {isDeafened ? 'Deafened' : 'Audio'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleQuickCamera}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span
                    className={`w-14 h-14 rounded-full flex items-center justify-center border transition-all ${
                      webrtcStage.getCameraStream()
                        ? 'bg-[#FFFFFF] text-[#050507] border-[#FFFFFF]'
                        : 'bg-[#1D1D26] text-[#FFFFFF] border-[#2E2E3A]'
                    }`}
                  >
                    <Video size={22} />
                  </span>
                  <span className="text-[11px] font-medium text-[#B4B4BE]">Camera</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStageConnected(true);
                    setActiveView('stage');
                    onClose();
                  }}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span className="w-14 h-14 rounded-full flex items-center justify-center border bg-[#1D1D26] text-[#FFFFFF] border-[#2E2E3A]">
                    <Monitor size={22} />
                  </span>
                  <span className="text-[11px] font-medium text-[#B4B4BE]">Stage</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleCall}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span
                    className={`w-14 h-14 rounded-full flex items-center justify-center border transition-all ${
                      isConnected
                        ? 'bg-[#E53935] text-[#FFFFFF] border-[#EF5350]'
                        : 'bg-[#FF5A1F] text-[#050507] border-[#FF7847] wc-orange-glow'
                    }`}
                  >
                    {isConnected ? <PhoneOff size={22} /> : <PhoneCall size={22} />}
                  </span>
                  <span className="text-[11px] font-semibold text-[#FFFFFF]">
                    {isConnected ? 'Leave' : 'Join'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2.5 pt-2 border-t border-[#22222C]">
                <div className="flex-1">
                  <AudioVisualizerCanvas mode="compact" className="w-full h-5 rounded-md" />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAudioSettings();
                  }}
                  className="px-3 py-2 rounded-xl bg-[#1D1D26] border border-[#2E2E3A] text-xs font-semibold text-[#FFFFFF] flex items-center gap-1.5 shrink-0"
                >
                  <Sliders size={14} className="text-[#FF5A1F]" />
                  <span>Audio Setup</span>
                </button>
              </div>
            </div>

            {/* Quick Voice Channels Pills */}
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#6E6E7C] mb-2 px-1">
                Voice Rooms
              </div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {spaceChannels.map(ch => {
                  const active = isConnected && activeVoiceChannelId === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setActiveVoiceChannelId(ch.id);
                        setStageConnected(true);
                        setActiveView('stage');
                        onClose();
                      }}
                      className={`px-4 py-2 rounded-full text-xs font-semibold border shrink-0 transition-colors ${
                        active
                          ? 'bg-[#FF5A1F] text-[#050507] border-[#FF7847]'
                          : 'bg-[#14141C] text-[#D4D4DD] border-[#262632]'
                      }`}
                    >
                      {ch.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 1-Thumb Workspace Switcher Grid */}
            <div>
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#6E6E7C] mb-2 px-1">
                Workspace Tools
              </div>
              <div className="grid grid-cols-4 gap-2.5">
                {quickTools.map(tool => (
                  <button
                    key={tool.label}
                    type="button"
                    onClick={tool.onClick}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-2 text-center transition-colors ${
                      tool.active
                        ? 'bg-[#FF5A1F]/15 text-[#FFFFFF] border-[#FF5A1F]/50'
                        : 'bg-[#14141C] text-[#B4B4BE] border-[#24242E] hover:text-[#FFFFFF]'
                    }`}
                  >
                    <span className={tool.active ? 'text-[#FF5A1F]' : 'text-[#8A8A98]'}>
                      {tool.icon}
                    </span>
                    <span className="text-[11px] font-semibold leading-tight truncate w-full">
                      {tool.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Compact iOS Lower Control Strip (just above bottom tab dock) */}
      <div className="fixed bottom-[66px] left-0 right-0 z-30 px-2 pb-1 pointer-events-none">
        <div className="pointer-events-auto w-full rounded-t-2xl rounded-b-xl bg-[#0E0E14]/95 backdrop-blur-2xl border border-[#242430] shadow-[0_-8px_28px_rgba(0,0,0,0.65)] px-3.5 py-2 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onToggleExpand}
            className="flex-1 min-w-0 flex items-center gap-2.5 text-left py-0.5"
            title="Expand iOS Lower Control Panel"
          >
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isConnected ? 'bg-[#FF5A1F] animate-pulse' : 'bg-[#5A5A68]'}`} />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-display font-bold text-[#FFFFFF] truncate">
                {isConnected ? `Voice Connected · ${activeVoiceChannel.name}` : `Quick Panel · ${activeSpace.name}`}
              </div>
            </div>
            <ChevronUp size={17} className="text-[#FF7847] shrink-0" />
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => toggleMic()}
              title={isLive ? 'Mute Mic' : 'Unmute Mic'}
              className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all ${
                isLive
                  ? 'bg-[#FF5A1F] text-[#050507] border-[#FF7847]'
                  : 'bg-[#17171F] text-[#8A8A98] border-[#282834]'
              }`}
            >
              {isLive ? <Mic size={16} /> : <MicOff size={16} />}
            </button>
            <button
              type="button"
              onClick={onOpenAudioSettings}
              title="Audio Hardware & Gain Settings"
              className="w-9 h-9 rounded-full flex items-center justify-center border border-[#282834] bg-[#17171F] text-[#8A8A98] hover:text-[#FFFFFF]"
            >
              <Sliders size={16} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
