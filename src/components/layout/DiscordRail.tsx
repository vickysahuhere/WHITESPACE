import React from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAudio } from '../../context/AudioContext';
import { WhiteAssistant3D } from '../assistant/WhiteAssistant3D';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import { Plus, Radio } from 'lucide-react';

export const DiscordRail: React.FC<{ onAddSpaceClick: () => void }> = ({ onAddSpaceClick }) => {
  const { spaces, activeSpaceId, setActiveSpaceId, audioState, setActiveView } = useWorkspace();
  const { isMicOn } = useAudio();

  const isLive = isMicOn && !audioState.muted;

  return (
    <aside className="w-[68px] h-screen bg-[#0A0A0D] border-r border-[#222229] flex flex-col items-center py-3 select-none z-30 shrink-0">
      {/* Cursor-Reactive 3D W Core Emblem */}
      <div className="relative group w-full flex items-center justify-center mb-3">
        <button
          onClick={() => setActiveView('editor')}
          {...cursorSpotlightProps}
          className="cursor-spotlight interactive-press w-11 h-11 rounded-2xl bg-[#050507] border border-[#2D2D36] hover:border-[#FF5A1F] hover:bg-[#141418] flex items-center justify-center transition-all duration-200 p-0.5 shadow-md overflow-hidden relative"
          title="White Collars OS // 3D W Core"
        >
          <div className="w-full h-full pointer-events-none relative z-10">
            <WhiteAssistant3D
              geometryMode="monogram"
              isAudioActive={isLive}
              interactive={false}
              pointerFollow={true}
              rotationSpeed={0.9}
              className="w-full h-full"
            />
          </div>
          {isLive && (
            <span className="absolute bottom-1 right-1 w-2 h-2 rounded-full bg-[#FF5A1F] ring-2 ring-[#0A0A0D] animate-pulse z-20" />
          )}
        </button>

        <div className="absolute left-[72px] px-3 py-1.5 bg-[#101014] border border-[#2D2D36] rounded-xl shadow-2xl text-xs font-display font-semibold text-[#FFFFFF] whitespace-nowrap opacity-0 -translate-x-1 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50">
          WHITESPACE
        </div>
      </div>

      <div className="w-8 h-[1px] bg-[#222229] mb-3" />

      {/* Spaces Vertical Rail */}
      <div className="flex-1 w-full flex flex-col items-center gap-2.5 overflow-y-auto no-scrollbar px-2">
        {spaces.map(space => {
          const isActive = space.id === activeSpaceId;
          return (
            <div key={space.id} className="relative group w-full flex items-center justify-center">
              <div
                className={`absolute -left-2 w-1 transition-all duration-200 rounded-r-full ${
                  isActive
                    ? 'h-8 opacity-100 bg-[#FF5A1F] shadow-[0_0_10px_rgba(255,90,31,0.65)]'
                    : 'h-2 bg-[#FFFFFF] group-hover:h-5 opacity-0 group-hover:opacity-100'
                }`}
              />

              <button
                onClick={() => setActiveSpaceId(space.id)}
                {...cursorSpotlightProps}
                className={`cursor-spotlight interactive-press w-11 h-11 flex items-center justify-center border text-xs font-mono font-bold transition-all duration-200 ${
                  isActive
                    ? 'rounded-2xl bg-[#FFFFFF] text-[#050507] border-[#FF5A1F] shadow-[0_0_16px_rgba(255,90,31,0.28)]'
                    : 'rounded-2xl bg-[#111115] text-[#D4D4DD] border-[#2D2D36] hover:rounded-xl hover:text-[#FFFFFF] hover:border-[#FF5A1F]/50 hover:bg-[#191920]'
                }`}
              >
                {space.badge}
              </button>

              <div className="absolute left-[72px] px-3 py-1.5 bg-[#101014] border border-[#2D2D36] rounded-xl shadow-2xl text-xs text-[#FFFFFF] whitespace-nowrap opacity-0 -translate-x-1 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50 flex items-center gap-2">
                <span className="font-semibold text-[#FFFFFF]">{space.name}</span>
                <span className="text-[#FF5A1F] font-mono text-[11px] font-bold">{space.badge}</span>
              </div>
            </div>
          );
        })}

        {/* Add Space Button */}
        <div className="relative group w-full flex items-center justify-center mt-0.5">
          <button
            onClick={onAddSpaceClick}
            className="interactive-press w-11 h-11 rounded-2xl flex items-center justify-center border border-dashed border-[#2D2D36] text-[#8A8A98] hover:text-[#FF5A1F] hover:border-[#FF5A1F] hover:bg-[#16161B] hover:rounded-xl transition-all duration-200"
          >
            <Plus size={17} strokeWidth={2.2} />
          </button>
          <div className="absolute left-[72px] px-3 py-1.5 bg-[#101014] border border-[#2D2D36] rounded-xl shadow-2xl text-xs font-medium text-[#FFFFFF] whitespace-nowrap opacity-0 -translate-x-1 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50">
            New Space
          </div>
        </div>
      </div>

      {/* Live Stage Indicator (Shown only while connected to Stage) */}
      {audioState.stageActive && (
        <div className="relative group w-full flex items-center justify-center pt-2 border-t border-[#222229]">
          <button
            onClick={() => setActiveView('stage')}
            title="Return to Active Stage"
            className="interactive-press w-11 h-11 rounded-2xl bg-[#FF5A1F] text-[#FFFFFF] border border-[#FF7847] flex items-center justify-center wc-orange-glow relative"
          >
            <Radio size={17} />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FFFFFF] animate-pulse" />
          </button>
          <div className="absolute left-[72px] px-3 py-1.5 bg-[#101014] border border-[#2D2D36] rounded-xl shadow-2xl text-xs font-semibold text-[#FFFFFF] whitespace-nowrap opacity-0 -translate-x-1 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50">
            Stage Live
          </div>
        </div>
      )}
    </aside>
  );
};
