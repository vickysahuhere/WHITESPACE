import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { WhiteAssistant3D } from './WhiteAssistant3D';
import { Box, X, Activity } from 'lucide-react';

interface AssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AssistantModal: React.FC<AssistantModalProps> = ({ isOpen, onClose }) => {
  const { audioState, activeMember } = useWorkspace();
  const [geometryMode, setGeometryMode] = useState<'sphere' | 'monogram'>('sphere');
  const [rotationSpeed, setRotationSpeed] = useState<number>(1.0);
  const [simulatedAudio, setSimulatedAudio] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isAudioActive = audioState.micActive || simulatedAudio;
  const audioLevel = isAudioActive ? 0.85 : 0;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none animate-fade-in"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] h-[640px] bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="h-13 border-b border-[#222229] px-5 flex items-center justify-between bg-[#141418] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 flex items-center justify-center text-[#FF5A1F]">
              <Box size={15} />
            </div>
            <span className="text-sm font-display font-bold tracking-wider text-[#FFFFFF]">WHITE // 3D VOICE ASSISTANT STUDIO</span>
            <span className="border border-[#FF5A1F]/35 bg-[#FF5A1F]/12 px-2 py-0.5 rounded-md text-[10px] text-[#FF7847] font-mono font-bold">
              THREE.JS WEBGL
            </span>
          </div>
          <button 
            onClick={onClose}
            className="text-[#8A8A98] hover:text-[#FFFFFF] p-1.5 rounded-xl hover:bg-[#1E1E25] transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* 3D Viewport Main Stage */}
        <div className="flex-1 bg-[#050507] wc-ambient-grid relative overflow-hidden flex items-center justify-center">
          <WhiteAssistant3D
            geometryMode={geometryMode}
            isAudioActive={isAudioActive}
            audioLevel={audioLevel}
            rotationSpeed={rotationSpeed}
            className="w-full h-full"
          />

          {/* Real-Time Telemetry HUD Overlay */}
          <div className="absolute top-4 left-4 p-3.5 border border-[#2D2D36] bg-[#0A0A0D]/90 backdrop-blur-md rounded-2xl text-xs space-y-1.5 pointer-events-none shadow-xl">
            <div className="flex items-center gap-2 font-display font-bold text-[#FFFFFF]">
              <Activity size={13} className="text-[#FF5A1F]" />
              <span>TELEMETRY METRICS</span>
            </div>
            <div className="text-[11px] text-[#8A8A98] space-y-1 font-mono">
              <div>RENDER ENGINE: WebGL (Three.js)</div>
              <div>GEOMETRY: <span className="text-[#FFFFFF]">{geometryMode === 'sphere' ? 'GEODESIC ICOSAHEDRON' : 'SCULPTED W MONOGRAM'}</span></div>
              <div>AUDIO REACTIVITY: <span className={isAudioActive ? 'text-[#FF5A1F]' : ''}>{isAudioActive ? 'PULSING (ACTIVE)' : 'STANDBY'}</span></div>
              <div>ACTIVE MEMBER: {activeMember.badge} ({activeMember.name})</div>
              <div>FRAME RATE: ~60 FPS DYNAMIC</div>
            </div>
          </div>

          {/* Quick Drag Hint */}
          <div className="absolute bottom-4 right-4 text-[11px] text-[#8A8A98] bg-[#0A0A0D]/90 px-3 py-1.5 rounded-xl border border-[#2D2D36] pointer-events-none font-medium backdrop-blur-sm">
            CLICK &amp; DRAG TO ORBIT // SCROLL TO INSPECT
          </div>
        </div>

        {/* Studio Controls Strip */}
        <div className="h-16 border-t border-[#222229] px-5 bg-[#101014] flex items-center justify-between shrink-0 text-xs">
          {/* Geometry Mode Toggle */}
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] text-[#8A8A98] uppercase font-bold tracking-wider">GEOMETRY:</span>
            <div className="flex rounded-xl p-0.5 bg-[#050507] border border-[#2D2D36] gap-1">
              <button
                onClick={() => setGeometryMode('sphere')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                  geometryMode === 'sphere'
                    ? 'bg-[#FF5A1F] text-[#FFFFFF] shadow-sm'
                    : 'text-[#8A8A98] hover:text-[#FFFFFF]'
                }`}
              >
                01 // GEOMETRIC SPHERE
              </button>
              <button
                onClick={() => setGeometryMode('monogram')}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                  geometryMode === 'monogram'
                    ? 'bg-[#FF5A1F] text-[#FFFFFF] shadow-sm'
                    : 'text-[#8A8A98] hover:text-[#FFFFFF]'
                }`}
              >
                02 // SCULPTED &apos;W&apos; MONOGRAM
              </button>
            </div>
          </div>

          {/* Rotation Speed & Audio Test */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-display font-bold text-[#8A8A98] uppercase tracking-wider">SPEED:</span>
              <div className="flex rounded-xl p-0.5 bg-[#050507] border border-[#2D2D36] gap-0.5">
                {[0.5, 1.0, 2.0].map(s => (
                  <button
                    key={s}
                    onClick={() => setRotationSpeed(s)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-all ${
                      rotationSpeed === s 
                        ? 'bg-[#FFFFFF] text-[#050507] shadow-sm' 
                        : 'text-[#8A8A98] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>

            {/* Test Audio Button */}
            <button
              onClick={() => setSimulatedAudio(!simulatedAudio)}
              className={`px-3.5 py-1.5 rounded-xl border text-xs font-display font-bold flex items-center gap-2 transition-all ${
                simulatedAudio
                  ? 'border-[#FF7847] bg-[#FF5A1F] text-[#FFFFFF] wc-orange-glow'
                  : 'border-[#2D2D36] bg-[#16161B] text-[#FFFFFF] hover:border-[#FF5A1F]'
              }`}
            >
              <Activity size={13} className={simulatedAudio ? 'animate-pulse' : ''} />
              <span>{simulatedAudio ? 'AUDIO: PULSING' : 'TEST AUDIO PULSE'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
