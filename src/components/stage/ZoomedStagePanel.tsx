import React, { useState, useEffect, useRef } from 'react';
import { Member } from '../../types';
import { StagePeer, StreamSettingsInfo } from '../../services/webrtcStage';
import { AudioVisualizerCanvas } from './AudioVisualizerCanvas';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  Eye,
  EyeOff,
  Monitor,
  Video,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sliders,
  Radio,
  Move,
  ChevronDown,
  Users
} from 'lucide-react';

export type ZoomedTarget =
  | { kind: 'local-screen' }
  | { kind: 'remote-screen'; peerId: string }
  | { kind: 'local-member' }
  | { kind: 'remote-member'; peerId: string };

interface ZoomedStagePanelProps {
  target: ZoomedTarget;
  activeMember: Member;
  members: Member[];
  peers: StagePeer[];
  screenStream: MediaStream | null;
  cameraStream: MediaStream | null;
  screenDiagnostics: StreamSettingsInfo | null;
  cameraDiagnostics: StreamSettingsInfo | null;
  isMicOn: boolean;
  isDeafened: boolean;
  mirrorCamera: boolean;
  hideLocalScreenPreview: boolean;
  setHideLocalScreenPreview: (hide: boolean) => void;
  peerVolumes: Record<string, number>;
  mutedPeerIds: Set<string>;
  onChangePeerVolume: (peerId: string, volume: number) => void;
  onToggleMutePeer: (peerId: string) => void;
  onSelectTarget: (target: ZoomedTarget) => void;
  onExitZoom: () => void;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onOpenScreenPicker: () => void;
  onStopScreenShare: () => void;
  onOpenHardwareModal: () => void;
  onToggleFullscreen: () => void;
  isFullscreen: boolean;
}

export const ZoomedStagePanel: React.FC<ZoomedStagePanelProps> = ({
  target,
  activeMember,
  members,
  peers,
  screenStream,
  cameraStream,
  screenDiagnostics,
  cameraDiagnostics,
  isMicOn,
  isDeafened,
  mirrorCamera,
  hideLocalScreenPreview,
  setHideLocalScreenPreview,
  peerVolumes,
  mutedPeerIds,
  onChangePeerVolume,
  onToggleMutePeer,
  onSelectTarget,
  onExitZoom,
  onToggleMic,
  onToggleCamera,
  onOpenScreenPicker,
  onStopScreenShare,
  onOpenHardwareModal,
  onToggleFullscreen,
  isFullscreen
}) => {
  const [zoomView, setZoomView] = useState<{ scale: number; x: number; y: number }>({
    scale: 1,
    x: 0,
    y: 0
  });
  const zoomScale = zoomView.scale;
  const pan = { x: zoomView.x, y: zoomView.y };
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [filmVolumeOpenId, setFilmVolumeOpenId] = useState<string | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number }>({
    x: 0,
    y: 0,
    panX: 0,
    panY: 0
  });
  const viewportRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setZoomView({ scale: 1, x: 0, y: 0 });
    setFilmVolumeOpenId(null);
  }, [target.kind, (target as any).peerId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onExitZoom();
      } else if (e.key === '+' || e.key === '=') {
        setZoomView(v => ({
          ...v,
          scale: Math.min(4, Number((v.scale + 0.25).toFixed(2)))
        }));
      } else if (e.key === '-') {
        setZoomView(v => {
          const next = Math.max(1, Number((v.scale - 0.25).toFixed(2)));
          return next === 1 ? { scale: 1, x: 0, y: 0 } : { ...v, scale: next };
        });
      } else if (e.key === '0') {
        setZoomView({ scale: 1, x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onExitZoom]);

  const remoteMember =
    target.kind === 'remote-member' || target.kind === 'remote-screen'
      ? members.find(m => m.id === target.peerId)
      : undefined;
  const remotePeer =
    target.kind === 'remote-member' || target.kind === 'remote-screen'
      ? peers.find(p => p.id === target.peerId || (remoteMember && p.name === remoteMember.name))
      : undefined;

  let activeVideoStream: MediaStream | null = null;
  let targetTitle = '';
  let targetSubtitle = '';
  let isLiveStream = false;
  let applyMirror = false;

  if (target.kind === 'local-screen') {
    activeVideoStream = hideLocalScreenPreview ? null : screenStream;
    targetTitle = `${activeMember.name} // ${screenDiagnostics?.label || 'Shared Screen'}`;
    targetSubtitle = screenDiagnostics
      ? `${screenDiagnostics.width}x${screenDiagnostics.height} @ ${screenDiagnostics.frameRate}fps`
      : 'LIVE STREAM';
    isLiveStream = !!screenStream;
  } else if (target.kind === 'remote-screen') {
    activeVideoStream = remotePeer?.screenStream || null;
    targetTitle = `${remoteMember?.name || remotePeer?.name || 'Teammate'} // Shared Screen`;
    targetSubtitle = remotePeer?.screenLabel || 'LIVE STREAM';
    isLiveStream = !!(remotePeer?.isScreenSharing || remotePeer?.screenStream);
  } else if (target.kind === 'local-member') {
    activeVideoStream = cameraStream;
    targetTitle = `${activeMember.name} (You)`;
    targetSubtitle = cameraDiagnostics
      ? `Camera ${cameraDiagnostics.width}x${cameraDiagnostics.height} @ ${cameraDiagnostics.frameRate}fps`
      : isMicOn && !isDeafened
      ? 'Mic Active · 48 kHz Opus'
      : 'Standby';
    applyMirror = !!cameraStream && mirrorCamera;
  } else {
    activeVideoStream = remotePeer?.cameraStream || (!remotePeer?.screenStream ? remotePeer?.stream || null : null);
    targetTitle = remoteMember?.name || remotePeer?.name || 'Participant';
    targetSubtitle = remotePeer?.isConnected
      ? remotePeer.isAudioActive
        ? 'Voice Active · 48 kHz Opus'
        : 'Connected on Stage'
      : 'Standby';
  }

  useEffect(() => {
    const el = videoRef.current;
    if (el && activeVideoStream && el.srcObject !== activeVideoStream) {
      el.srcObject = activeVideoStream;
    }
  }, [activeVideoStream]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      const rect = el.getBoundingClientRect();
      const relX = e.clientX - (rect.left + rect.width / 2);
      const relY = e.clientY - (rect.top + rect.height / 2);

      setZoomView(prev => {
        const next = Math.max(1, Math.min(4, Number((prev.scale + delta).toFixed(2))));
        if (next === 1) return { scale: 1, x: 0, y: 0 };
        if (next === prev.scale) return prev;
        const ratio = next / prev.scale;
        return {
          scale: next,
          x: Math.round(relX - ratio * (relX - prev.x)),
          y: Math.round(relY - ratio * (relY - prev.y))
        };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const handlePointerDown = (e: React.MouseEvent) => {
    if (zoomScale <= 1) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: React.MouseEvent) => {
    if (!isDragging || zoomScale <= 1) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setZoomView(v => ({
      ...v,
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy
    }));
  };

  const handlePointerUp = () => setIsDragging(false);

  const handlePictureInPicture = async () => {
    try {
      const el = videoRef.current as any;
      if (!el) return;
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (typeof el.requestPictureInPicture === 'function') {
        await el.requestPictureInPicture();
      }
    } catch {
      // Ignore if PiP is unavailable
    }
  };

  const setExactZoom = (z: number) => {
    setZoomView(v => (z === 1 ? { scale: 1, x: 0, y: 0 } : { ...v, scale: z }));
  };

  const localSessionId = peers.find(p => p.id === activeMember.id)?.sessionId;
  const connectedRemotePeers = peers.filter(
    p => p.isConnected && (!localSessionId || p.sessionId !== localSessionId) && (p.id !== activeMember.id || (!!localSessionId && p.sessionId !== localSessionId))
  );

  // Merge known local members who are NOT already in connectedRemotePeers
  const standbyFilmMembers = members.filter(
    m =>
      m.id !== activeMember.id &&
      !connectedRemotePeers.some(
        rp => rp.id === m.id || rp.name.trim().toLowerCase() === m.name.trim().toLowerCase()
      )
  );

  const filmstripRemoteTargets = [
    ...connectedRemotePeers.map(p => ({
      id: p.id,
      name: p.name,
      badge: p.badge,
      isConnected: true,
      isAudioActive: p.isAudioActive
    })),
    ...standbyFilmMembers.map(m => ({
      id: m.id,
      name: m.name,
      badge: m.badge,
      isConnected: false,
      isAudioActive: false
    }))
  ];

  return (
    <div
      className="flex-1 flex flex-col min-h-0 w-full max-w-6xl mx-auto gap-2.5 sm:gap-3"
      onClick={e => {
        e.stopPropagation();
        setFilmVolumeOpenId(null);
      }}
    >
      {/* 1. Discord Spotlight Theater Stage Hero Card */}
      <div className="flex-1 min-h-[190px] sm:min-h-[260px] flex flex-col bg-[#0A0A0D] rounded-2xl sm:rounded-3xl border border-[#FF5A1F]/40 wc-top-sheen overflow-hidden shadow-2xl relative">
        {/* Compact Top Optical Zoom Bar (Responsive across mobile/tablet/desktop) */}
        <div className="min-h-10 bg-[#101014]/95 border-b border-[#222229] px-2.5 sm:px-4 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {isLiveStream && (
              <span className="px-2 py-0.5 rounded bg-[#FF5A1F] text-[#FFFFFF] text-[10px] font-mono font-bold tracking-wider shrink-0">
                LIVE
              </span>
            )}
            <span className="text-xs sm:text-sm font-display font-bold text-[#FFFFFF] truncate">
              {targetTitle}
            </span>
            <span className="hidden md:inline text-[11px] font-mono text-[#FF7847] bg-[#FF5A1F]/12 border border-[#FF5A1F]/35 px-2 py-0.5 rounded-md shrink-0">
              {targetSubtitle}
            </span>
          </div>

          {/* Optical Zoom Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center bg-[#050507] border border-[#222229] rounded-xl p-0.5 gap-0.5">
              <button
                onClick={() => setExactZoom(Math.max(1, Number((zoomScale - 0.25).toFixed(2))))}
                title="Zoom Out (-)"
                className="p-1 rounded-lg text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#1E1E25]"
              >
                <ZoomOut size={12} />
              </button>
              {[1, 1.5, 2, 3].map(level => (
                <button
                  key={level}
                  onClick={() => setExactZoom(level)}
                  className={`px-1.5 sm:px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold transition-colors ${
                    level === 1.5 ? 'hidden xs:inline-block sm:inline-block' : ''
                  } ${
                    Math.abs(zoomScale - level) < 0.05
                      ? 'bg-[#FF5A1F] text-[#FFFFFF]'
                      : 'text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#1E1E25]'
                  }`}
                >
                  {level}x
                </button>
              ))}
              <button
                onClick={() => setExactZoom(Math.min(4, Number((zoomScale + 0.25).toFixed(2))))}
                title="Zoom In (+)"
                className="p-1 rounded-lg text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#1E1E25]"
              >
                <ZoomIn size={12} />
              </button>
              {zoomScale > 1 && (
                <button
                  onClick={() => setExactZoom(1)}
                  title="Reset Zoom (0)"
                  className="p-1 rounded-lg text-[#FF5A1F] hover:bg-[#1E1E25]"
                >
                  <RotateCcw size={11} />
                </button>
              )}
            </div>

            {target.kind === 'local-screen' && (
              <>
                <button
                  onClick={() => setHideLocalScreenPreview(!hideLocalScreenPreview)}
                  className="px-2 py-1 rounded-lg bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] text-[11px] font-semibold text-[#D4D4DD] hover:text-[#FFFFFF] flex items-center gap-1"
                >
                  {hideLocalScreenPreview ? <Eye size={12} /> : <EyeOff size={12} />}
                  <span className="hidden lg:inline">{hideLocalScreenPreview ? 'Show Preview' : 'Hide Preview'}</span>
                </button>
                <button
                  onClick={onOpenScreenPicker}
                  className="hidden sm:inline-flex px-2 py-1 rounded-lg bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] text-[11px] font-semibold text-[#FFFFFF]"
                >
                  Switch
                </button>
              </>
            )}

            {activeVideoStream && (
              <button
                onClick={handlePictureInPicture}
                title="Pop Out Floating PiP Window"
                className="hidden sm:inline-flex p-1.5 rounded-lg bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] text-[#8A8A98] hover:text-[#FFFFFF]"
              >
                <PictureInPicture2 size={13} />
              </button>
            )}

            <button
              onClick={onToggleFullscreen}
              title="Toggle OS Fullscreen"
              className="hidden sm:inline-flex p-1.5 rounded-lg bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] text-[#8A8A98] hover:text-[#FFFFFF]"
            >
              {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>

            <button
              onClick={onExitZoom}
              title="Back to Multi-User Grid (Esc or Double-Click)"
              className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] hover:bg-[#E4E4E7] text-[#050507] font-display font-bold text-[11px] flex items-center gap-1"
            >
              <X size={12} />
              <span>Exit Zoom</span>
            </button>
          </div>
        </div>

        {/* Hero Focus Viewport */}
        <div
          ref={viewportRef}
          onDoubleClick={onExitZoom}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onMouseLeave={handlePointerUp}
          className={`flex-1 relative bg-[#050507] flex items-center justify-center overflow-hidden min-h-0 ${
            zoomScale > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
          }`}
        >
          {activeVideoStream ? (
            <div
              className="w-full h-full flex items-center justify-center transition-transform duration-75"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomScale})`,
                transformOrigin: 'center center'
              }}
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-contain ${applyMirror ? 'scale-x-[-1]' : ''}`}
              />
            </div>
          ) : target.kind === 'local-screen' && hideLocalScreenPreview ? (
            <div className="flex flex-col items-center justify-center gap-3 p-6 text-center max-w-md">
              <div className="w-16 h-16 rounded-2xl bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 flex items-center justify-center text-[#FF5A1F]">
                <Monitor size={28} />
              </div>
              <div className="text-base font-display font-bold text-[#FFFFFF]">
                Screen Stream Live · Preview Hidden Locally
              </div>
              <div className="flex items-center gap-2 mt-1">
                <button
                  onClick={() => setHideLocalScreenPreview(false)}
                  className="px-4 py-2 rounded-xl bg-[#FFFFFF] text-[#050507] font-bold text-xs flex items-center gap-1.5"
                >
                  <Eye size={14} /> Show Preview
                </button>
                <button
                  onClick={onStopScreenShare}
                  className="px-4 py-2 rounded-xl bg-red-600 text-[#FFFFFF] font-bold text-xs"
                >
                  Stop Streaming
                </button>
              </div>
            </div>
          ) : target.kind === 'local-member' ? (
            <div
              onDoubleClick={e => e.stopPropagation()}
              className="w-full max-w-xl p-4 sm:p-6 transition-transform duration-100"
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomScale})` }}
            >
              <div className="bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl">
                <div className="flex items-center gap-4">
                  <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#09090C] border-2 flex items-center justify-center text-xl font-mono font-bold text-[#FFFFFF] shrink-0 ${
                    isMicOn && !isDeafened ? 'border-[#FF5A1F] ring-4 ring-[#FF5A1F]/25' : 'border-[#2D2D36]'
                  }`}>
                    {activeMember.badge}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-base sm:text-lg font-display font-bold text-[#FFFFFF] truncate">{activeMember.name} (You)</div>
                    <div className="text-xs text-[#8A8A98] mt-0.5 truncate">{activeMember.role}</div>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className="px-2 py-0.5 rounded-md bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 text-[10px] font-mono text-[#FF7847]">
                        48 kHz Stereo Opus (510 kbps)
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#16161B] border border-[#2D2D36] text-[10px] font-mono text-[#D4D4DD]">
                        {isMicOn && !isDeafened ? 'MIC ACTIVE' : 'MIC OFF'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#050507] border border-[#222229] space-y-1">
                  <div className="text-[10px] font-mono text-[#8A8A98] uppercase flex items-center justify-between">
                    <span>LIVE HARDWARE AUDIO SPECTRUM</span>
                    <span className="truncate ml-2 text-[#FF7847]">{activeMember.hardware || 'Desktop Audio'}</span>
                  </div>
                  <AudioVisualizerCanvas mode="studio" className="w-full h-14" />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <button
                    onClick={onToggleMic}
                    className={`py-2 px-3 rounded-xl border font-semibold flex items-center justify-center gap-1.5 ${
                      isMicOn && !isDeafened
                        ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]'
                        : 'bg-[#16161B] text-[#D4D4DD] border-[#2D2D36] hover:border-[#FF5A1F]'
                    }`}
                  >
                    {isMicOn && !isDeafened ? <Mic size={13} /> : <MicOff size={13} />}
                    <span>{isMicOn ? 'Mute Mic' : 'Enable Mic'}</span>
                  </button>
                  <button
                    onClick={onToggleCamera}
                    className="py-2 px-3 rounded-xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] text-[#FFFFFF] font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Video size={13} className="text-[#FF5A1F]" />
                    <span>Camera</span>
                  </button>
                  <button
                    onClick={onOpenScreenPicker}
                    className="py-2 px-3 rounded-xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] text-[#FFFFFF] font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Monitor size={13} className="text-[#FF5A1F]" />
                    <span>Screen</span>
                  </button>
                  <button
                    onClick={onOpenHardwareModal}
                    className="py-2 px-3 rounded-xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] text-[#FFFFFF] font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Sliders size={13} className="text-[#FF5A1F]" />
                    <span>Audio Setup</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              onDoubleClick={e => e.stopPropagation()}
              className="w-full max-w-xl p-4 sm:p-6 transition-transform duration-100"
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomScale})` }}
            >
              <div className="bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl">
                <div className="flex items-center gap-4">
                  <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#09090C] border-2 flex items-center justify-center text-xl font-mono font-bold text-[#FFFFFF] shrink-0 ${
                    remotePeer?.isAudioActive ? 'border-[#FF5A1F] ring-4 ring-[#FF5A1F]/25' : 'border-[#2D2D36]'
                  }`}>
                    {remoteMember?.badge || remotePeer?.badge || 'TM'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-base sm:text-lg font-display font-bold text-[#FFFFFF] truncate">
                      {remoteMember?.name || remotePeer?.name}
                    </div>
                    <div className="text-xs text-[#8A8A98] mt-0.5 truncate">
                      {remoteMember?.role || 'Team Collaborator'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold ${
                        remotePeer?.isConnected
                          ? 'bg-[#FF5A1F]/15 border-[#FF5A1F]/40 text-[#FF7847]'
                          : 'bg-[#16161B] border-[#2D2D36] text-[#8A8A98]'
                      }`}>
                        {remotePeer?.isConnected ? 'CONNECTED ON STAGE' : 'STANDBY'}
                      </span>
                      {remotePeer?.isScreenSharing && (
                        <button
                          onClick={() => remoteMember && onSelectTarget({ kind: 'remote-screen', peerId: remoteMember.id })}
                          className="px-2.5 py-0.5 rounded-md bg-[#FF5A1F] text-[#FFFFFF] text-[10px] font-mono font-bold hover:bg-[#FF7340]"
                        >
                          WATCH LIVE SCREEN
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {remoteMember && (
                  <div className="p-4 rounded-2xl bg-[#050507] border border-[#222229] space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[#D4D4DD] font-semibold">
                        Participant Audio Volume (<span className="text-[#FF7847]">{peerVolumes[remoteMember.id] ?? 100}%</span>)
                      </span>
                      <button
                        onClick={() => onToggleMutePeer(remoteMember.id)}
                        className={`px-3 py-1 rounded-lg border font-bold flex items-center gap-1.5 ${
                          mutedPeerIds.has(remoteMember.id)
                            ? 'bg-red-500/20 border-red-500/50 text-red-300'
                            : 'bg-[#16161B] border-[#2D2D36] text-[#FFFFFF]'
                        }`}
                      >
                        {mutedPeerIds.has(remoteMember.id) ? <VolumeX size={13} /> : <Volume2 size={13} className="text-[#FF5A1F]" />}
                        <span>{mutedPeerIds.has(remoteMember.id) ? 'Muted For Me' : 'Mute User'}</span>
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={200}
                      value={peerVolumes[remoteMember.id] ?? 100}
                      onChange={e => onChangePeerVolume(remoteMember.id, Number(e.target.value))}
                      className="w-full accent-[#FF5A1F] h-1.5"
                    />
                    <div className="text-[11px] text-[#8A8A98]">
                      {remoteMember.instructions || 'Ready for voice, camera video, and P2P screen collaboration.'}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Discord Bottom-Left Active Name Tag */}
          <div className="absolute bottom-3 left-3 bg-[#050507]/90 backdrop-blur-md border border-[#2D2D36] px-3 py-1 rounded-full text-xs font-semibold text-[#FFFFFF] flex items-center gap-2 pointer-events-none">
            {target.kind === 'local-screen' || target.kind === 'remote-screen' ? (
              <Monitor size={12} className="text-[#FF5A1F]" />
            ) : target.kind === 'local-member' ? (
              isMicOn && !isDeafened ? <Mic size={12} className="text-[#FF5A1F]" /> : <MicOff size={12} className="text-red-400" />
            ) : remotePeer?.isAudioActive ? (
              <Mic size={12} className="text-[#FF5A1F]" />
            ) : (
              <MicOff size={12} className="text-red-400" />
            )}
            <span className="truncate max-w-[220px]">{targetTitle.split(' // ')[0]}</span>
          </div>

          <div className="absolute bottom-3 right-3 bg-[#050507]/90 backdrop-blur-md border border-[#2D2D36] rounded-full px-3 py-1 text-[10px] font-mono text-[#8A8A98] hidden sm:flex items-center gap-2 pointer-events-none">
            <Move size={11} className="text-[#FF5A1F]" />
            <span>Scroll to zoom ({Math.round(zoomScale * 100)}%) · {zoomScale > 1 ? 'Drag to pan · ' : ''}Double-click or Esc to exit</span>
          </div>
        </div>
      </div>

      {/* 2. Discord-Style Centered Landscape Filmstrip Row Beneath Main Frame */}
      <div className="flex items-center justify-center gap-2.5 overflow-x-auto py-1 px-2 custom-scrollbar shrink-0">
        {screenStream && (
          <button
            onClick={() => onSelectTarget({ kind: 'local-screen' })}
            className={`w-28 sm:w-44 aspect-video rounded-xl border p-2 relative flex flex-col items-center justify-center shrink-0 transition-all overflow-hidden ${
              target.kind === 'local-screen'
                ? 'bg-[#16161B] border-[#FF5A1F] ring-2 ring-[#FF5A1F]/40'
                : 'bg-[#101014] border-[#2D2D36] hover:border-[#FF5A1F]/60'
            }`}
          >
            <Monitor size={18} className="text-[#FF5A1F]" />
            <div className="absolute bottom-1.5 left-1.5 bg-[#050507]/90 px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#FFFFFF] flex items-center gap-1 max-w-[90%]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF5A1F] shrink-0" />
              <span className="truncate">Your Screen</span>
            </div>
          </button>
        )}

        {peers
          .filter(p => p.id !== activeMember.id && (!localSessionId || p.sessionId !== localSessionId) && (p.isScreenSharing || p.screenStream))
          .map(p => (
            <button
              key={`film-screen-${p.id}`}
              onClick={() => onSelectTarget({ kind: 'remote-screen', peerId: p.id })}
              className={`w-28 sm:w-44 aspect-video rounded-xl border p-2 relative flex flex-col items-center justify-center shrink-0 transition-all overflow-hidden ${
                target.kind === 'remote-screen' && target.peerId === p.id
                  ? 'bg-[#16161B] border-[#FF5A1F] ring-2 ring-[#FF5A1F]/40'
                  : 'bg-[#101014] border-[#2D2D36] hover:border-[#FF5A1F]/60'
              }`}
            >
              <Radio size={18} className="text-[#FF5A1F]" />
              <div className="absolute bottom-1.5 left-1.5 bg-[#050507]/90 px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#FFFFFF] flex items-center gap-1 max-w-[90%]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF5A1F] shrink-0" />
                <span className="truncate">{p.name.split(' ')[0]} Screen</span>
              </div>
            </button>
          ))}

        {/* Local Member Filmstrip Tile */}
        <button
          onClick={() => onSelectTarget({ kind: 'local-member' })}
          {...cursorSpotlightProps}
          className={`w-28 sm:w-44 aspect-video rounded-xl border relative flex items-center justify-center shrink-0 transition-all overflow-hidden cursor-spotlight interactive-press ${
            target.kind === 'local-member'
              ? 'bg-[#16161B] border-[#FFFFFF] ring-2 ring-[#FF5A1F]/50'
              : isMicOn && !isDeafened
              ? 'bg-[#121216] border-[#FF5A1F]'
              : 'bg-[#101014] border-[#2D2D36] hover:border-[#FF5A1F]/60'
          }`}
        >
          <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#16161B] border border-[#FF5A1F]/45 flex items-center justify-center text-xs font-mono font-bold text-[#FFFFFF]">
            {activeMember.badge}
          </span>
          <div className="hidden">{`[${activeMember.badge}]`}</div>
          <div className="absolute bottom-1.5 left-1.5 bg-[#050507]/90 px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#FFFFFF] flex items-center gap-1 max-w-[90%]">
            {isMicOn && !isDeafened ? <Mic size={10} className="text-[#FF5A1F] shrink-0" /> : <MicOff size={10} className="text-red-400 shrink-0" />}
            <span className="truncate">{activeMember.name.split(' ')[0]} (You)</span>
          </div>
        </button>

        {/* Remote Teammate Filmstrip Tiles with Discord-style Top Chevron Volume Popover */}
        {filmstripRemoteTargets.map(m => {
          const p = peers.find(peer => peer.id === m.id || peer.name === m.name);
          const isSelected = target.kind === 'remote-member' && target.peerId === m.id;
          const isMuted = mutedPeerIds.has(m.id);
          return (
            <div key={`film-member-${m.id}`} className="relative shrink-0 group">
              <button
                onClick={() => onSelectTarget({ kind: 'remote-member', peerId: m.id })}
                className={`w-28 sm:w-44 aspect-video rounded-xl border relative flex items-center justify-center transition-all overflow-hidden ${
                  isSelected
                    ? 'bg-[#16161B] border-[#FFFFFF] ring-2 ring-[#FF5A1F]/50'
                    : p?.isAudioActive
                    ? 'bg-[#121216] border-[#FF5A1F]'
                    : 'bg-[#101014] border-[#2D2D36] hover:border-[#FF5A1F]/60'
                }`}
              >
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#16161B] border border-[#2D2D36] flex items-center justify-center text-xs font-mono font-bold text-[#FFFFFF]">
                  {m.badge}
                </span>
                <div className="hidden">{`[${m.badge}]`}</div>
                <div className="absolute bottom-1.5 left-1.5 bg-[#050507]/90 px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#FFFFFF] flex items-center gap-1 max-w-[90%]">
                  {isMuted ? (
                    <VolumeX size={10} className="text-red-400 shrink-0" />
                  ) : p?.isAudioActive ? (
                    <Mic size={10} className="text-[#FF5A1F] shrink-0" />
                  ) : (
                    <MicOff size={10} className="text-[#8A8A98] shrink-0" />
                  )}
                  <span className="truncate">{m.name.split(' ')[0]}</span>
                </div>
              </button>

              {/* Top-center Discord quick controls chevron (visible on touch/hover) */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setFilmVolumeOpenId(filmVolumeOpenId === m.id ? null : m.id);
                }}
                title={`Audio controls for ${m.name}`}
                className="absolute -top-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#16161B] border border-[#FF5A1F]/40 text-[#FFFFFF] opacity-90 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity flex items-center gap-1 shadow-lg text-[10px]"
              >
                <ChevronDown size={10} />
                <Users size={10} />
              </button>

              {filmVolumeOpenId === m.id && (
                <div
                  onClick={e => e.stopPropagation()}
                  className="fixed inset-x-4 bottom-24 sm:inset-x-auto sm:absolute sm:bottom-full sm:mb-2 sm:left-1/2 sm:-translate-x-1/2 sm:w-52 bg-[#101014] border border-[#FF5A1F]/45 rounded-2xl p-3 shadow-2xl z-50 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#FFFFFF] truncate">{m.name}</span>
                    <button
                      onClick={() => onToggleMutePeer(m.id)}
                      className={`p-1 rounded-lg border ${
                        isMuted ? 'bg-red-500/20 border-red-500/40 text-red-300' : 'bg-[#16161B] border-[#2D2D36] text-[#FFFFFF]'
                      }`}
                    >
                      {isMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[#8A8A98] font-mono">
                    <span>User Volume</span>
                    <span className="text-[#FF7847]">{peerVolumes[m.id] ?? 100}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={peerVolumes[m.id] ?? 100}
                    onChange={e => onChangePeerVolume(m.id, Number(e.target.value))}
                    className="w-full accent-[#FF5A1F] h-1.5"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
