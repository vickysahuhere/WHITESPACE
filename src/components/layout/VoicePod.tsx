import React from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAudio } from '../../context/AudioContext';
import { webrtcStage } from '../../services/webrtcStage';
import { AudioVisualizerCanvas } from '../stage/AudioVisualizerCanvas';
import {
  Mic,
  MicOff,
  Headphones,
  VolumeX,
  Radio,
  Box,
  Sliders,
  PhoneOff,
  Video,
  Monitor,
  Wifi
} from 'lucide-react';

export const VoicePod: React.FC<{
  onUserClick: () => void;
  onAssistantClick?: () => void;
}> = ({ onUserClick, onAssistantClick }) => {
  const {
    activeSpace,
    activeMember,
    activeView,
    setActiveView,
    activeVoiceChannel,
    audioState,
    setStageConnected
  } = useWorkspace();
  const {
    isMicOn,
    isDeafened,
    toggleMic,
    toggleDeafen,
    isLoopbackOn,
    gainPercent,
    setShowHardwareModal
  } = useAudio();

  const isConnectedToVoice = audioState.stageActive || activeView === 'stage' || webrtcStage.getIsConnected();
  const isLive = isMicOn && !audioState.muted && !isDeafened;

  const handleDisconnect = () => {
    webrtcStage.disconnect();
    setStageConnected(false);
    if (activeView === 'stage') {
      setActiveView('editor');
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
  };

  return (
    <div className="px-2.5 pb-2.5 pt-1.5 bg-[#0A0A0E] shrink-0 select-none">
      <div className="w-full rounded-2xl bg-[#111116] border border-[#22222B] p-2.5 flex flex-col gap-2.5 shadow-xl wc-top-sheen">
        {/* Discord Voice Connected Panel (Shown when connected or in Stage) */}
        {isConnectedToVoice && (
          <div className="pb-2.5 border-b border-[#1D1D26] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div
                onClick={() => setActiveView('stage')}
                className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
                title="Open Stage Calling Grid"
              >
                <div className="w-7 h-7 rounded-xl bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 flex items-center justify-center shrink-0">
                  <Wifi size={14} className="text-[#FF5A1F]" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-display font-bold text-[#FF5A1F] leading-tight group-hover:underline">
                    Voice Connected
                  </div>
                  <div className="text-[11px] text-[#8A8A98] truncate">
                    {activeVoiceChannel.name} / {activeSpace.name}
                  </div>
                </div>
              </div>
              <button
                onClick={handleDisconnect}
                title="Disconnect from Voice Channel"
                className="interactive-press p-2 rounded-xl bg-[#16161E] hover:bg-red-500/20 text-[#D4D4DD] hover:text-red-400 border border-[#282834] transition-colors shrink-0"
              >
                <PhoneOff size={15} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={handleQuickCamera}
                title="Toggle Camera Video"
                className={`interactive-press py-2 rounded-xl border flex items-center justify-center transition-colors ${
                  webrtcStage.getCameraStream()
                    ? 'bg-[#FFFFFF] text-[#050507] border-[#FFFFFF]'
                    : 'bg-[#17171F] hover:bg-[#1E1E28] text-[#D4D4DD] border-[#282834]'
                }`}
              >
                <Video size={15} />
              </button>
              <button
                onClick={() => setActiveView('stage')}
                title="Open Screen Share & Call Stage"
                className={`interactive-press py-2 rounded-xl border flex items-center justify-center transition-colors ${
                  webrtcStage.getScreenStream()
                    ? 'bg-[#FF5A1F]/20 text-[#FF7847] border-[#FF5A1F]/50'
                    : 'bg-[#17171F] hover:bg-[#1E1E28] text-[#D4D4DD] border-[#282834]'
                }`}
              >
                <Monitor size={15} />
              </button>
              <button
                onClick={onAssistantClick}
                title="Open 3D W Studio"
                className="interactive-press py-2 rounded-xl border bg-[#17171F] hover:bg-[#1E1E28] text-[#D4D4DD] border-[#282834] hover:border-[#FF5A1F]/50 flex items-center justify-center transition-colors"
              >
                <Box size={15} />
              </button>
            </div>
          </div>
        )}

        {/* Compact Real-Time Frequency Waveform */}
        <AudioVisualizerCanvas mode="compact" className="w-full h-5 rounded-lg opacity-90" />

        {/* Discord Bottom User Profile + Mic / Deafen / Settings Strip */}
        <div className="flex items-center justify-between gap-1.5">
          <div
            onClick={onUserClick}
            className="flex items-center gap-2.5 min-w-0 flex-1 px-1 py-1 rounded-xl hover:bg-[#191922] cursor-pointer transition-colors"
            title="Account & Profile Settings"
          >
            <div className="relative shrink-0">
              <div
                className={`w-9 h-9 rounded-full bg-[#16161E] border flex items-center justify-center text-xs font-mono font-bold text-[#FFFFFF] ${
                  isLive ? 'border-[#FF5A1F] ring-2 ring-[#FF5A1F]/25' : 'border-[#2D2D38]'
                }`}
              >
                {activeMember.badge}
              </div>
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#111116] ${
                  isDeafened ? 'bg-red-500' : isLive ? 'bg-[#FF5A1F]' : 'bg-[#6E6E7C]'
                }`}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-display font-bold text-[#FFFFFF] truncate leading-tight">
                {activeMember.name}
              </div>
              <div className={`text-[11px] truncate leading-tight ${isLive ? 'text-[#FF7847]' : 'text-[#8A8A98]'}`}>
                {isDeafened ? 'Deafened' : isLive ? 'Voice Active' : 'Standby'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => toggleMic()}
              title={isLive ? 'Mute Microphone' : 'Unmute Microphone'}
              className={`interactive-press p-2 rounded-xl transition-all ${
                isLive
                  ? 'bg-[#FF5A1F] text-[#FFFFFF] wc-orange-glow'
                  : 'bg-[#17171F] text-red-400 hover:bg-[#20202A]'
              }`}
            >
              {isLive ? <Mic size={16} /> : <MicOff size={16} />}
            </button>

            <button
              onClick={toggleDeafen}
              title={isDeafened ? 'Undeafen Audio' : 'Deafen (Mute Incoming & Mic)'}
              className={`interactive-press p-2 rounded-xl transition-all ${
                isDeafened
                  ? 'bg-red-500/20 text-red-400'
                  : 'bg-[#17171F] text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#20202A]'
              }`}
            >
              {isDeafened ? <VolumeX size={16} /> : <Headphones size={16} />}
            </button>

            <button
              onClick={() => {
                if (!isConnectedToVoice) {
                  setStageConnected(true);
                  setActiveView('stage');
                } else {
                  setShowHardwareModal(true);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                setShowHardwareModal(true);
              }}
              title={
                isConnectedToVoice
                  ? `Voice Settings (Gain: ${gainPercent}%, Loopback: ${isLoopbackOn ? 'ON' : 'OFF'})`
                  : 'Join Voice Stage'
              }
              className="interactive-press p-2 rounded-xl bg-[#17171F] hover:bg-[#20202A] text-[#8A8A98] hover:text-[#FFFFFF] transition-all"
            >
              {isConnectedToVoice ? <Sliders size={16} /> : <Radio size={16} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
