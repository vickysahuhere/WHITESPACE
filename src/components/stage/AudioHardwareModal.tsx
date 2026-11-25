import React, { useEffect } from 'react';
import { useAudio } from '../../context/AudioContext';
import { AudioVisualizerCanvas } from './AudioVisualizerCanvas';
import {
  X,
  Mic,
  Volume2,
  Sliders,
  Headphones,
  ShieldCheck,
  RotateCw,
  Cpu
} from 'lucide-react';

interface AudioHardwareModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AudioHardwareModal: React.FC<AudioHardwareModalProps> = ({ isOpen, onClose }) => {
  const {
    isMicOn,
    toggleMic,
    isLoopbackOn,
    toggleLoopback,
    gainPercent,
    setGainPercent,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    refreshDevices
  } = useAudio();

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none animate-fade-in"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-xl bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl p-6 shadow-2xl flex flex-col gap-5 max-h-[88vh] overflow-y-auto custom-scrollbar"
      >
        {/* 1. Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#222229]">
          <div className="flex items-center gap-2">
            <Sliders size={15} className="text-[#FF5A1F]" />
            <span className="text-xs font-display font-bold tracking-wider text-[#FFFFFF] uppercase">
              HARDWARE AUDIO POD // 48 KHZ OPUS
            </span>
          </div>
          <button onClick={onClose} className="text-[#8A8A98] hover:text-[#FFFFFF] p-1 rounded-lg hover:bg-[#1E1E25] transition-colors">
            <X size={15} />
          </button>
        </div>

        {/* 2. Device Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label className="text-[#D4D4DD] font-semibold flex items-center gap-1.5">
              <Mic size={13} className="text-[#FF5A1F]" />
              <span>INPUT MICROPHONE DEVICE</span>
            </label>
            <button
              onClick={refreshDevices}
              title="Rescan connected audio devices"
              className="text-[11px] font-mono text-[#8A8A98] hover:text-[#FF5A1F] flex items-center gap-1 transition-colors"
            >
              <RotateCw size={11} />
              <span>RESCAN</span>
            </button>
          </div>

          <select
            value={selectedDeviceId}
            onChange={e => setSelectedDeviceId(e.target.value)}
            className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2.5 text-xs text-[#FFFFFF] outline-none transition-colors"
          >
            {devices.map(d => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `Audio Input Device (${d.deviceId.slice(0, 8)}...)`}
              </option>
            ))}
          </select>
        </div>

        {/* Real-Time Studio FFT Spectrum & dB VU Meter */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#8A8A98] uppercase font-bold">
            <span>LIVE FFT SPECTRUM &amp; RMS dBFS</span>
            <span className={isMicOn ? 'text-[#FF5A1F]' : ''}>{isMicOn ? 'STREAM ACTIVE' : 'IDLE'}</span>
          </div>
          <AudioVisualizerCanvas mode="studio" className="w-full h-24 rounded-xl" />
        </div>

        {/* 3. Gain Boost (0% to 200%) */}
        <div className="space-y-2.5 rounded-2xl bg-[#16161B] border border-[#2D2D36] p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#FFFFFF] font-semibold flex items-center gap-1.5">
              <Volume2 size={13} className="text-[#FF5A1F]" />
              <span>HARDWARE GAIN</span>
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 text-xs font-mono font-bold text-[#FF7847]">
              {gainPercent}% {gainPercent > 100 ? 'BOOST' : gainPercent === 100 ? 'UNITY' : 'ATTEN'}
            </span>
          </div>

          <input
            type="range"
            min="0"
            max="200"
            step="5"
            value={gainPercent}
            onChange={e => setGainPercent(Number(e.target.value))}
            className="w-full accent-[#FF5A1F] cursor-pointer"
          />

          <div className="flex justify-between text-[10px] text-[#8A8A98] font-mono">
            <button onClick={() => setGainPercent(0)} className="hover:text-[#FFFFFF] transition-colors">0% MUTE</button>
            <button onClick={() => setGainPercent(100)} className="hover:text-[#FFFFFF] font-bold text-[#FF7847] transition-colors">100% 0dB</button>
            <button onClick={() => setGainPercent(150)} className="hover:text-[#FFFFFF] transition-colors">150% +3dB</button>
            <button onClick={() => setGainPercent(200)} className="hover:text-[#FFFFFF] transition-colors">200% +6dB</button>
          </div>
        </div>

        {/* 4. Loopback Monitor & Limiter */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Loopback Toggle */}
          <div className="rounded-2xl bg-[#16161B] border border-[#2D2D36] p-3.5 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FFFFFF] mb-1">
                <Headphones size={13} className="text-[#FF5A1F]" />
                <span>LOOPBACK MONITOR</span>
              </div>
              <p className="text-[11px] text-[#8A8A98] leading-relaxed">
                Monitor raw uncompressed mic signal in your headphones.
              </p>
            </div>

            <button
              onClick={toggleLoopback}
              className={`w-full py-2 rounded-xl text-xs font-bold border transition-colors interactive-press ${
                isLoopbackOn
                  ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]'
                  : 'bg-[#050507] text-[#A8A8B4] border-[#2D2D36] hover:border-[#FF5A1F] hover:text-[#FFFFFF]'
              }`}
            >
              {isLoopbackOn ? 'MONITOR ACTIVE' : 'ENABLE LOOPBACK'}
            </button>
          </div>

          {/* Soft Limiter Specs */}
          <div className="rounded-2xl bg-[#16161B] border border-[#2D2D36] p-3.5 flex flex-col justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FFFFFF] mb-1">
                <ShieldCheck size={13} className="text-[#FF5A1F]" />
                <span>DYNAMICS LIMITER</span>
              </div>
              <p className="text-[11px] text-[#8A8A98] leading-relaxed">
                Soft limiter at -12 dB prevents clipping on high gain boosts.
              </p>
            </div>
            <div className="text-[10px] text-[#A8A8B4] bg-[#050507] px-2.5 py-1.5 rounded-xl border border-[#222229] flex items-center justify-between font-mono">
              <span>12:1</span>
              <span>3ms ATK</span>
              <span>250ms REL</span>
            </div>
          </div>
        </div>

        {/* 5. Hardware Specifications Bar */}
        <div className="p-3.5 rounded-2xl bg-[#050507] border border-[#222229] text-[11px] font-mono text-[#8A8A98] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#FFFFFF] pb-1.5 border-b border-[#222229]">
            <div className="flex items-center gap-1.5">
              <Cpu size={12} className="text-[#FF5A1F]" />
              <span>PIPELINE METRICS</span>
            </div>
            <span className="text-[10px] text-[#FF7847]">WEB AUDIO API</span>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1 text-[10px]">
            <div>SAMPLE RATE: <span className="text-[#FFFFFF]">48,000 HZ</span></div>
            <div>CODEC: <span className="text-[#FFFFFF]">510 KBPS OPUS</span></div>
            <div>LATENCY: <span className="text-[#FFFFFF]">&lt;2.5ms</span></div>
            <div>MODE: <span className="text-[#FFFFFF]">HARDWARE BYPASS</span></div>
          </div>
        </div>

        {/* 6. Footer Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-[#222229]">
          <button
            onClick={toggleMic}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors interactive-press ${
              isMicOn
                ? 'bg-[#FFFFFF] text-[#050507] border-[#FFFFFF]'
                : 'bg-[#16161B] text-[#FFFFFF] border-[#2D2D36] hover:border-[#FF5A1F]'
            }`}
          >
            {isMicOn ? 'Mute Microphone' : 'Activate Mic'}
          </button>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs hover:bg-[#FF7340] transition-colors interactive-press"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
