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
    <div className="w-full bg-[#0A0A0D] border-t border-[#222229] p-2 flex flex-col gap-2 shrink-0 select-none">
      {/* Discord Voice Connected Panel (Shown when connected or in Stage) */}
      {isConnectedToVoice && (
        <div className="bg-[#111116] border border-[#FF5A1F]/35 rounded-xl p-2 space-y-2 wc-top-sheen">
          <div className="flex items-center justify-between gap-2">
            <div
              onClick={() => setActiveView('stage')}
              className="flex items-center gap-2 min-w-0 cursor-pointer"
              title="Open Stage Calling Grid"
            >
              <Wifi size={13} className="text-[#FF5A1F] shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-display font-bold text-[#FF5A1F] leading-tight">
                  Voice Connected
                </div>
                <div className="text-[10px] text-[#8A8A98] truncate">
                  {activeVoiceChannel.name} / {activeSpace.name}
                </div>
              </div>
            </div>
            <button
              onClick={handleDisconnect}
              title="Disconnect from Voice Channel"
              className="interactive-press p-1.5 rounded-lg bg-[#16161B] hover:bg-red-500/20 text-[#D4D4DD] hover:text-red-400 border border-[#2D2D36] transition-colors shrink-0"
            >
              <PhoneOff size={13} />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={handleQuickCamera}
              title="Toggle Camera Video"
              className={`interactive-press py-1.5 rounded-lg border flex items-center justify-center transition-colors ${
                webrtcStage.getCameraStream()
                  ? 'bg-[#FFFFFF] text-[#050507] border-[#FFFFFF]'
                  : 'bg-[#16161B] hover:bg-[#1E1E25] text-[#D4D4DD] border-[#2D2D36]'
              }`}
            >
              <Video size={13} />
            </button>
            <button
              onClick={() => setActiveView('stage')}
              title="Open Screen Share & Call Stage"
              className={`interactive-press py-1.5 rounded-lg border flex items-center justify-center transition-colors ${
                webrtcStage.getScreenStream()
                  ? 'bg-[#FF5A1F]/20 text-[#FF7847] border-[#FF5A1F]/50'
                  : 'bg-[#16161B] hover:bg-[#1E1E25] text-[#D4D4DD] border-[#2D2D36]'
              }`}
            >
              <Monitor size={13} />
            </button>
            <button
              onClick={onAssistantClick}
              title="Open 3D W Studio"
              className="interactive-press py-1.5 rounded-lg border bg-[#16161B] hover:bg-[#1E1E25] text-[#D4D4DD] border-[#2D2D36] hover:border-[#FF5A1F]/50 flex items-center justify-center transition-colors"
            >
              <Box size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Compact Real-Time Frequency Waveform */}
      <AudioVisualizerCanvas mode="compact" className="w-full h-4" />

      {/* Bottom User Identity + Mic / Deafen / Stage / Studio Strip */}
      <div className="flex items-center justify-between gap-1 bg-[#101014] p-1.5 rounded-xl border border-[#222229] wc-top-sheen">
        <div
          onClick={onUserClick}
          className="flex items-center gap-2 min-w-0 flex-1 px-1 py-0.5 rounded-lg hover:bg-[#16161B] cursor-pointer transition-colors"
          title="Switch Member / AI Profile"
        >
          <div className={`w-7 h-7 rounded-full bg-[#16161B] border flex items-center justify-center text-[10px] font-mono font-bold text-[#FFFFFF] shrink-0 ${
            isLive ? 'border-[#FF5A1F] ring-2 ring-[#FF5A1F]/25' : 'border-[#2D2D36]'
          }`}>
            {activeMember.badge}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-display font-bold text-[#FFFFFF] truncate leading-tight">
              {activeMember.name}
            </div>
            <div className={`text-[10px] truncate leading-tight ${isLive ? 'text-[#FF7847]' : 'text-[#8A8A98]'}`}>
              {isDeafened ? 'Deafened' : isLive ? 'Voice Active' : 'Standby'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => toggleMic()}
            title={isLive ? 'Mute Microphone' : 'Unmute Microphone'}
            className={`interactive-press p-1.5 rounded-lg border transition-all ${
              isLive
                ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847] wc-orange-glow'
                : 'bg-[#16161B] text-red-400 border-[#2D2D36] hover:border-[#42424E]'
            }`}
          >
            {isLive ? <Mic size={13} /> : <MicOff size={13} />}
          </button>

          <button
            onClick={toggleDeafen}
            title={isDeafened ? 'Undeafen Audio' : 'Deafen (Mute Incoming & Mic)'}
            className={`interactive-press p-1.5 rounded-lg border transition-all ${
              isDeafened
                ? 'bg-red-500/20 text-red-400 border-red-500/40'
                : 'bg-[#16161B] text-[#8A8A98] hover:text-[#FFFFFF] border-[#2D2D36]'
            }`}
          >
            {isDeafened ? <VolumeX size={13} /> : <Headphones size={13} />}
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
            className="interactive-press p-1.5 rounded-lg border border-[#2D2D36] hover:border-[#FF5A1F] bg-[#16161B] text-[#8A8A98] hover:text-[#FFFFFF] transition-all"
          >
            {isConnectedToVoice ? <Sliders size={13} /> : <Radio size={13} />}
          </button>
        </div>
      </div>
    </div>
  );
};
