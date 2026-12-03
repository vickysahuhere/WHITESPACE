import React from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAudio } from '../../context/AudioContext';
import { WhiteAssistant3D } from '../assistant/WhiteAssistant3D';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import { Plus, Radio } from 'lucide-react';

export const DiscordRail: React.FC<{ onAddSpaceClick: () => void }> = ({ onAddSpaceClick }) => {
  const { spaces, activeSpaceId, setActiveSpaceId, audioState, setActiveView, isAdmin } = useWorkspace();
  const { isMicOn } = useAudio();

  const isLive = isMicOn && !audioState.muted;

  return (
    <aside className="w-[78px] h-full bg-[#050507] flex flex-col items-center py-3 select-none z-30 shrink-0">
      {/* Direct / AI Home Morphing Pill (Discord Home Button) */}
      <div className="relative group w-full flex items-center justify-center mb-2.5">
        <div
          className={`absolute left-0 w-1 transition-all duration-200 rounded-r-full ${
            isLive
              ? 'h-9 opacity-100 bg-[#FF5A1F]'
              : 'h-6 bg-[#FFFFFF] opacity-0 group-hover:opacity-100'
          }`}
        />
        <button
          onClick={() => setActiveView('copilot')}
          {...cursorSpotlightProps}
          className="cursor-spotlight interactive-press w-[52px] h-[52px] rounded-[26px] hover:rounded-[16px] bg-[#101015] hover:bg-[#FF5A1F]/15 border border-[#22222C] hover:border-[#FF5A1F] flex items-center justify-center transition-all duration-200 p-0.5 shadow-md overflow-hidden relative"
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
            <span className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full bg-[#FF5A1F] ring-2 ring-[#050507] animate-pulse z-20" />
          )}
        </button>

        <div className="absolute left-[82px] px-3.5 py-2 bg-[#101014] border border-[#2D2D36] rounded-xl shadow-2xl text-xs font-display font-semibold text-[#FFFFFF] whitespace-nowrap opacity-0 -translate-x-1 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50">
          Whitty Home
        </div>
      </div>

      <div className="w-9 h-[2px] rounded-full bg-[#1C1C24] mb-3" />

      {/* Servers / Spaces Vertical Rail (True Discord Circle -> Squircle Morph) */}
      <div className="flex-1 w-full flex flex-col items-center gap-2.5 overflow-y-auto no-scrollbar px-2">
        {spaces.map(space => {
          const isActive = space.id === activeSpaceId;
          return (
            <div key={space.id} className="relative group w-full flex items-center justify-center">
              <div
                className={`absolute -left-2 w-1.5 transition-all duration-200 rounded-r-full ${
                  isActive
                    ? 'h-10 opacity-100 bg-[#FF5A1F] shadow-[0_0_12px_rgba(255,90,31,0.75)]'
                    : 'h-2.5 bg-[#FFFFFF] group-hover:h-6 opacity-0 group-hover:opacity-100'
                }`}
              />

              <button
                onClick={() => setActiveSpaceId(space.id)}
                {...cursorSpotlightProps}
                className={`cursor-spotlight interactive-press w-[52px] h-[52px] flex items-center justify-center border text-[13px] font-mono font-bold transition-all duration-200 ${
                  isActive
                    ? 'rounded-[16px] bg-[#FF5A1F] text-[#050507] border-[#FF7847] shadow-[0_4px_18px_rgba(255,90,31,0.38)]'
                    : 'rounded-[26px] bg-[#141419] text-[#D4D4DD] border-[#24242E] hover:rounded-[16px] hover:text-[#FFFFFF] hover:bg-[#FF5A1F]/18 hover:border-[#FF5A1F]/60'
                }`}
              >
                {space.badge}
              </button>

              <div className="absolute left-[82px] px-3.5 py-2 bg-[#101014] border border-[#2D2D36] rounded-xl shadow-2xl text-xs text-[#FFFFFF] whitespace-nowrap opacity-0 -translate-x-1 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50 flex items-center gap-2">
                <span className="font-semibold text-[#FFFFFF]">{space.name}</span>
                <span className="text-[#FF5A1F] font-mono text-[11px] font-bold">{space.badge}</span>
              </div>
            </div>
          );
        })}

        {/* Add Server / Space Button (Admin Only) */}
        {isAdmin && (
          <div className="relative group w-full flex items-center justify-center mt-1">
            <button
              onClick={onAddSpaceClick}
              className="interactive-press w-[52px] h-[52px] rounded-[26px] hover:rounded-[16px] flex items-center justify-center border border-[#24242E] bg-[#141419] text-[#FF7847] hover:text-[#050507] hover:bg-[#FF5A1F] hover:border-[#FF7847] transition-all duration-200"
            >
              <Plus size={21} strokeWidth={2.4} />
            </button>
            <div className="absolute left-[82px] px-3.5 py-2 bg-[#101014] border border-[#2D2D36] rounded-xl shadow-2xl text-xs font-medium text-[#FFFFFF] whitespace-nowrap opacity-0 -translate-x-1 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50">
              Add a Space
            </div>
          </div>
        )}
      </div>

      {/* Live Stage Indicator */}
      {audioState.stageActive && (
        <div className="relative group w-full flex items-center justify-center pt-2.5 border-t border-[#1C1C24]">
          <button
            onClick={() => setActiveView('stage')}
            title="Return to Active Stage"
            className="interactive-press w-[52px] h-[52px] rounded-[16px] bg-[#FF5A1F] text-[#050507] border border-[#FF7847] flex items-center justify-center wc-orange-glow relative"
          >
            <Radio size={20} />
            <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#FFFFFF] animate-pulse" />
          </button>
          <div className="absolute left-[82px] px-3.5 py-2 bg-[#101014] border border-[#2D2D36] rounded-xl shadow-2xl text-xs font-semibold text-[#FFFFFF] whitespace-nowrap opacity-0 -translate-x-1 pointer-events-none group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 z-50">
            Stage Live
          </div>
        </div>
      )}
    </aside>
  );
};
