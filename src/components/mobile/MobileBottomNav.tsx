import React from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Bot, Radio, Mic, MicOff, Settings2 } from 'lucide-react';

interface MobileBottomNavProps {
  onOpenAudioSettings: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ onOpenAudioSettings }) => {
  const { activeView, setActiveView, audioState, toggleMute } = useWorkspace();

  const isBotActive = activeView !== 'stage';
  const isStageActive = activeView === 'stage';

  return (
    <nav className="fixed bottom-0 left-0 right-0 h-16 bg-[#0A0A0D]/95 backdrop-blur-xl border-t border-[#222229] flex items-center justify-around px-3 z-30 select-none pb-[env(safe-area-inset-bottom)]">
      {/* 1. AI Bot View Tab */}
      <button
        onClick={() => setActiveView('copilot')}
        className={`flex-1 flex flex-col items-center justify-center py-1.5 rounded-xl transition-all interactive-press ${
          isBotActive ? 'text-[#FFFFFF]' : 'text-[#7A7A86] hover:text-[#FFFFFF]'
        }`}
      >
        <div className="relative">
          <Bot size={19} />
          {isBotActive && (
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-[2px] rounded-full bg-[#FF5A1F]" />
          )}
        </div>
        <span className="text-[10px] font-mono font-bold tracking-wider mt-1">
          WHITTY
        </span>
      </button>

      {/* 2. Center Quick Mic & Audio Settings */}
      <div className="flex items-center justify-center gap-1.5 px-2">
        <button
          onClick={toggleMute}
          title={audioState.muted ? 'Unmute Microphone' : 'Mute Microphone'}
          className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-all interactive-press ${
            audioState.muted
              ? 'bg-[#101014] text-[#7A7A86] border-[#222229]'
              : 'bg-[#FF5A1F] text-[#050507] border-[#FF5A1F] shadow-[0_0_16px_rgba(255,90,31,0.38)]'
          }`}
        >
          {audioState.muted ? <MicOff size={17} /> : <Mic size={17} />}
        </button>

        <button
          onClick={onOpenAudioSettings}
          title="Audio Hardware & Gain Settings"
          className="w-9 h-10 rounded-xl flex items-center justify-center border border-[#222229] bg-[#101014] text-[#8A8A96] hover:text-[#FFFFFF] transition-colors interactive-press"
        >
          <Settings2 size={16} />
        </button>
      </div>

      {/* 3. Studio WebRTC Stage Tab */}
      <button
        onClick={() => setActiveView('stage')}
        className={`flex-1 flex flex-col items-center justify-center py-1.5 rounded-xl transition-all interactive-press ${
          isStageActive ? 'text-[#FFFFFF]' : 'text-[#7A7A86] hover:text-[#FFFFFF]'
        }`}
      >
        <div className="relative">
          <Radio size={19} className={audioState.stageActive ? 'text-[#FF5A1F]' : ''} />
          {isStageActive && (
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-[2px] rounded-full bg-[#FF5A1F]" />
          )}
        </div>
        <div className="flex items-center gap-1 mt-1">
          <span className="text-[10px] font-mono font-bold tracking-wider">
            STAGE
          </span>
          {audioState.stageActive && (
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF5A1F] shadow-[0_0_8px_rgba(255,90,31,0.7)]" />
          )}
        </div>
      </button>
    </nav>
  );
};
