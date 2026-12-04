import React, { useState, useEffect, useRef } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useAudio } from '../../context/AudioContext';
import {
  webrtcStage,
  StagePeer,
  StageQualityPreset,
  STAGE_QUALITY_PRESETS,
  DesktopCaptureSource,
  StageChatMessage
} from '../../services/webrtcStage';
import { RelayStatus } from '../../services/stageRelay';
import { AudioVisualizerCanvas } from './AudioVisualizerCanvas';
import { RemoteAudioSink } from './RemoteAudioSink';
import { ZoomedStagePanel, ZoomedTarget } from './ZoomedStagePanel';
import { audioEngine } from '../../services/audioEngine';
import { appwriteSync } from '../../services/appwriteSync';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  MonitorOff,
  PhoneOff,
  Sliders,
  Users,
  ChevronDown,
  Maximize2,
  Minimize2,
  Check,
  Copy,
  X,
  Headphones,
  VolumeX,
  Volume2,
  MessageSquare,
  Send,
  LayoutGrid,
  Pin,
  AppWindow,
  AlertCircle,
  Key,
  RotateCw,
  Eye,
  EyeOff,
  UserPlus,
  Sparkles,
  FileText,
  Globe,
  Code
} from 'lucide-react';

export const StageView: React.FC = () => {
  const {
    activeSpace,
    activeMember,
    members,
    isAdmin,
    setActiveView,
    audioState,
    toggleMute,
    activeVoiceChannel,
    setStageConnected
  } = useWorkspace();
  const {
    isMicOn,
    toggleMic,
    isDeafened,
    toggleDeafen,
    noiseSuppression,
    setNoiseSuppression,
    echoCancellation,
    setEchoCancellation,
    gainPercent,
    setGainPercent,
    devices,
    outputDevices,
    selectedDeviceId,
    setSelectedDeviceId,
    selectedOutputDeviceId,
    setSelectedOutputDeviceId,
    refreshDevices,
    setShowHardwareModal,
    playSoundCue
  } = useAudio();

  const [peers, setPeers] = useState<StagePeer[]>([]);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [mirrorCamera, setMirrorCamera] = useState<boolean>(true);
  const [qualityPreset, setQualityPresetState] = useState<StageQualityPreset>('1080p');

  // Popovers & Modals
  const [openMenu, setOpenMenu] = useState<'mic' | 'camera' | 'screen' | 'quality' | 'sound' | null>(null);
  const [showScreenPickerModal, setShowScreenPickerModal] = useState<boolean>(false);
  const [desktopSources, setDesktopSources] = useState<DesktopCaptureSource[]>([]);
  const [pickerFilter, setPickerFilter] = useState<'all' | 'screen' | 'window'>('all');
  const [shareSystemAudio, setShareSystemAudio] = useState<boolean>(true);
  const [loadingSources, setLoadingSources] = useState<boolean>(false);

  const [showInviteModal, setShowInviteModal] = useState<boolean>(false);
  const [offerToken, setOfferToken] = useState<string>('');
  const [remoteTokenInput, setRemoteTokenInput] = useState<string>('');
  const [answerTokenOutput, setAnswerTokenOutput] = useState<string>('');
  const [pairingStatus, setPairingStatus] = useState<string | null>(null);

  const [showStageChat, setShowStageChat] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<StageChatMessage[]>([]);
  const [chatInput, setChatInput] = useState<string>('');

  const [layoutMode, setLayoutMode] = useState<'grid' | 'focus'>('grid');
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [zoomedTarget, setZoomedTarget] = useState<ZoomedTarget | null>(null);
  const [hideLocalScreenPreview, setHideLocalScreenPreview] = useState<boolean>(false);
  const [peerVolumes, setPeerVolumes] = useState<Record<string, number>>({});
  const [mutedPeerIds, setMutedPeerIds] = useState<Set<string>>(() => new Set());
  const [cardVolumeOpenId, setCardVolumeOpenId] = useState<string | null>(null);
  const [showActivityModal, setShowActivityModal] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [callDuration, setCallDuration] = useState<number>(0);
  const [isCopiedToken, setIsCopiedToken] = useState<boolean>(false);
  const [copiedCallLink, setCopiedCallLink] = useState<boolean>(false);
  const [stageError, setStageError] = useState<string | null>(null);
  const [relayStatus, setRelayStatus] = useState<RelayStatus>(() => webrtcStage.getRelayStatus());
  const [isAuthReady, setIsAuthReady] = useState<boolean>(
    () => !appwriteSync.isConfigured() || !!appwriteSync.getCachedUser()
  );

  const stageContainerRef = useRef<HTMLDivElement>(null);
  const screenVideoRef = useRef<HTMLVideoElement>(null);
  const cameraVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const syncAuthFlag = () => {
      setIsAuthReady(!appwriteSync.isConfigured() || !!appwriteSync.getCachedUser());
    };
    window.addEventListener('whitespace-auth-changed', syncAuthFlag);
    window.addEventListener('storage', syncAuthFlag);
    return () => {
      window.removeEventListener('whitespace-auth-changed', syncAuthFlag);
      window.removeEventListener('storage', syncAuthFlag);
    };
  }, []);

  // Call duration timer
  useEffect(() => {
    const timer = setInterval(() => {
      setCallDuration(prev => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatCallTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remainingSecs.toString().padStart(2, '0')}`;
  };

  // Load camera list & listen for device changes
  const refreshCameras = async () => {
    const list = await webrtcStage.getCameraDevices();
    setCameras(list);
    const activeCamId = webrtcStage.getSelectedCameraId();
    if (activeCamId) {
      setSelectedCameraId(activeCamId);
    } else if (list.length > 0 && !selectedCameraId) {
      setSelectedCameraId(list[0].deviceId);
    }
  };

  useEffect(() => {
    refreshCameras();
    if (navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', refreshCameras);
      return () => navigator.mediaDevices.removeEventListener('devicechange', refreshCameras);
    }
  }, []);

  // Subscribe to WebRTC Stage events, In-Stage Chat & Cross-Device Relay / Appwrite Signaling
  useEffect(() => {
    if (!isAuthReady) {
      return;
    }

    const liveAudio = audioEngine.getMediaStream();
    webrtcStage.connect(
      activeMember.id,
      activeSpace.id,
      liveAudio,
      activeMember.name,
      activeMember.badge,
      activeVoiceChannel.id,
      activeVoiceChannel.name
    );
    setStageConnected(true);

    const unsubscribe = webrtcStage.subscribe((newPeers, sStream, cStream) => {
      setPeers(newPeers);
      setScreenStream(sStream);
      setCameraStream(cStream);
      setStageError(webrtcStage.getLastError());
    });

    const unsubChat = webrtcStage.subscribeChat(msgs => {
      setChatMessages(msgs);
    });

    const unsubRelay = webrtcStage.subscribeRelayStatus(status => {
      setRelayStatus(status);
    });

    const unsubAdmin = webrtcStage.subscribeAdminEvents((action, byName) => {
      if (action === 'mute') {
        audioEngine.stopMic();
        webrtcStage.setLocalAudioStream(null);
        setStageError(`Your microphone was muted by Host Admin (${byName}).`);
      } else if (action === 'kick') {
        audioEngine.stopMic();
        webrtcStage.disconnect();
        setStageConnected(false);
        setStageError(`You were removed from this Stage channel by Admin (${byName}).`);
      }
    });

    return () => {
      unsubscribe();
      unsubChat();
      unsubRelay();
      unsubAdmin();
    };
  }, [isAuthReady, activeMember.id, activeMember.name, activeMember.badge, activeSpace.id, activeVoiceChannel.id, activeVoiceChannel.name]);

  // Clear local screen zoom if stream stops
  useEffect(() => {
    if (!screenStream && zoomedTarget?.kind === 'local-screen') {
      setZoomedTarget(null);
    }
  }, [screenStream, zoomedTarget]);

  const handleToggleMutePeer = (peerId: string) => {
    setMutedPeerIds(prev => {
      const next = new Set(prev);
      if (next.has(peerId)) next.delete(peerId);
      else next.add(peerId);
      return next;
    });
  };

  const handleChangePeerVolume = (peerId: string, volume: number) => {
    setPeerVolumes(prev => ({ ...prev, [peerId]: Math.max(0, Math.min(200, volume)) }));
  };

  // Bind screen & camera streams (re-binds when exiting zoom or toggling preview)
  useEffect(() => {
    if (screenVideoRef.current && screenStream) {
      screenVideoRef.current.srcObject = screenStream;
    }
  }, [screenStream, zoomedTarget, hideLocalScreenPreview]);

  useEffect(() => {
    if (cameraVideoRef.current && cameraStream) {
      cameraVideoRef.current.srcObject = cameraStream;
    }
  }, [cameraStream, zoomedTarget]);

  // Camera actions
  const handleToggleCamera = async () => {
    setOpenMenu(null);
    if (cameraStream) {
      webrtcStage.stopCamera();
      playSoundCue('mute');
    } else {
      const stream = await webrtcStage.startCamera(qualityPreset, selectedCameraId || undefined);
      if (stream) {
        playSoundCue('join');
        await refreshCameras();
      }
    }
  };

  const handleSelectCamera = async (deviceId: string) => {
    setSelectedCameraId(deviceId);
    await webrtcStage.setSelectedCameraId(deviceId);
    if (!cameraStream) {
      const stream = await webrtcStage.startCamera(qualityPreset, deviceId);
      if (stream) playSoundCue('join');
    }
    await refreshCameras();
    setOpenMenu(null);
  };

  // Screen Share picker actions
  const openScreenPicker = async () => {
    setOpenMenu(null);
    setStageError(null);
    setShowScreenPickerModal(true);
    if (webrtcStage.isElectronDesktop()) {
      setLoadingSources(true);
      const sources = await webrtcStage.getDesktopSources();
      setDesktopSources(sources);
      setLoadingSources(false);
    }
  };

  const handleToggleScreenShare = async () => {
    if (screenStream) {
      webrtcStage.stopScreenShare();
      playSoundCue('leave');
    } else {
      await openScreenPicker();
    }
  };

  const handlePickElectronSource = async (sourceId: string) => {
    setShowScreenPickerModal(false);
    const stream = await webrtcStage.startScreenShareWithSource(sourceId, qualityPreset, shareSystemAudio);
    if (stream) {
      playSoundCue('join');
    }
  };

  const handlePickWebSurface = async (surface?: 'monitor' | 'window' | 'browser') => {
    setShowScreenPickerModal(false);
    const stream = await webrtcStage.startScreenShare(qualityPreset, surface, shareSystemAudio);
    if (stream) {
      playSoundCue('join');
    }
  };

  const handleSelectQuality = async (preset: StageQualityPreset) => {
    setQualityPresetState(preset);
    await webrtcStage.setQualityPreset(preset);
    setOpenMenu(null);
  };

  const handleDisconnect = () => {
    playSoundCue('leave');
    webrtcStage.disconnect();
    setStageConnected(false);
    setActiveView('editor');
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && stageContainerRef.current) {
        await stageContainerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // ignore if blocked
    }
  };

  const handleSendStageChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    webrtcStage.sendStageChat(chatInput);
    setChatInput('');
  };

  const handleGenerateOffer = async () => {
    const token = await webrtcStage.createOfferToken();
    setOfferToken(token);
    setPairingStatus('Offer token generated. Send it to your teammate.');
  };

  const handleApplyRemoteToken = async () => {
    if (!remoteTokenInput.trim()) return;
    try {
      const answer = await webrtcStage.applyToken(remoteTokenInput);
      if (answer) {
        setAnswerTokenOutput(answer);
        setPairingStatus('Answer token created! Send this Answer token back to connect.');
      } else {
        setPairingStatus('Remote Answer applied! P2P stream linked.');
      }
    } catch (err: any) {
      setPairingStatus(`Error: ${err.message}`);
    }
  };

  const isLive = isMicOn && !audioState.muted && !isDeafened;
  const currentQualityConfig = STAGE_QUALITY_PRESETS[qualityPreset];
  const otherMembers = members.filter(m => m.id !== activeMember.id);
  const screenDiagnostics = webrtcStage.getStreamSettings(screenStream);
  const cameraDiagnostics = webrtcStage.getStreamSettings(cameraStream);

  const filteredSources = desktopSources.filter(s => {
    if (pickerFilter === 'screen') return s.isScreen;
    if (pickerFilter === 'window') return !s.isScreen;
    return true;
  });

  const activeMicLabel = devices.find(d => d.deviceId === selectedDeviceId)?.label || 'Default Microphone';
  const activeCamLabel = cameras.find(c => c.deviceId === selectedCameraId)?.label || 'Choose Camera';
  const localSessionId = webrtcStage.getSessionId();

  // Include ALL connected remote WebRTC/relay peers (even dynamically registered Appwrite users)
  const connectedRemotePeers = peers.filter(
    p => p.isConnected && p.sessionId !== localSessionId && (p.id !== activeMember.id || (!!p.sessionId && p.sessionId !== localSessionId))
  );
  const standbyMembers = otherMembers.filter(
    m =>
      !connectedRemotePeers.some(
        p => p.id === m.id || p.name.trim().toLowerCase() === m.name.trim().toLowerCase()
      )
  );
  const latestChat = chatMessages.length > 0 ? chatMessages[chatMessages.length - 1] : null;
  const activeCallerCount = 1 + connectedRemotePeers.length;
  const isCrossDeviceLive = relayStatus === 'connected' || appwriteSync.isSignalsCollectionAvailable();

  return (
    <div
      ref={stageContainerRef}
      className="flex-1 flex flex-col h-full bg-[#050507] text-[#FFFFFF] select-none overflow-hidden relative rounded-2xl border border-[#222229]"
    >
      {/* 1. Discord-Style Responsive Top Stage Bar */}
      <div className="min-h-12 bg-[#0A0A0D] border-b border-[#222229] px-2.5 sm:px-4 py-1.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 shrink-0">
        <div className="flex-1 flex items-center gap-2 sm:gap-2.5 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Volume2 size={16} className="text-[#FF5A1F] shrink-0" />
            <span className="text-xs sm:text-sm font-display font-bold tracking-tight text-[#FFFFFF] truncate">
              {activeVoiceChannel.name} // Stage
            </span>
          </div>
          <span className="bg-[#16161B] border border-[#2D2D36] text-[10px] sm:text-xs font-mono font-bold px-2 py-0.5 rounded-full text-[#FF7847] shrink-0 whitespace-nowrap">
            {activeCallerCount}/{activeVoiceChannel.capacity} live
          </span>
          <span
            title={
              isCrossDeviceLive
                ? 'End-to-End Encrypted Cross-Device WebRTC Signaling Connected'
                : relayStatus === 'connecting'
                ? 'Connecting Cross-Device Signaling...'
                : 'Same-Browser Local Mode'
            }
            className={`hidden xs:inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-mono font-bold shrink-0 ${
              isCrossDeviceLive
                ? 'bg-[#FF5A1F]/12 border-[#FF5A1F]/40 text-[#FF7847]'
                : 'bg-[#16161B] border-[#2D2D36] text-[#8A8A98]'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isCrossDeviceLive ? 'bg-[#FF5A1F] animate-pulse' : 'bg-[#6E6E7C]'}`} />
            <span>{isCrossDeviceLive ? 'ONLINE' : relayStatus === 'connecting' ? 'LINKING' : 'LOCAL'}</span>
          </span>
          <span className="hidden md:inline text-xs text-[#8A8A98] font-mono font-semibold shrink-0">
            {formatCallTime(callDuration)}
          </span>
        </div>

        {/* Right Controls: Quality Verification + Layout + Floating Unread Chat Bubble + Fullscreen */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden lg:inline-flex items-center gap-1.5 bg-[#101014] px-2.5 py-1 rounded-lg border border-[#222229] text-[#D4D4DD] font-mono text-[11px]">
            510 kbps Opus
          </span>
          <span
            title="Active Target Preset & Measured Capture Settings"
            className="hidden md:inline-flex items-center gap-1.5 bg-[#FF5A1F]/12 px-2.5 py-1 rounded-lg border border-[#FF5A1F]/40 text-[#FF7847] font-mono font-bold text-[11px]"
          >
            {screenDiagnostics
              ? `LIVE SCREEN ${screenDiagnostics.width}x${screenDiagnostics.height}@${screenDiagnostics.frameRate}fps`
              : cameraDiagnostics
              ? `CAM ${cameraDiagnostics.width}x${cameraDiagnostics.height}@${cameraDiagnostics.frameRate}fps`
              : `${currentQualityConfig.label} (${currentQualityConfig.fps}fps)`}
          </span>

          {/* Floating Last Chat Message Preview Pill (Discord Spotlight style) */}
          {!showStageChat && latestChat && (
            <button
              onClick={() => setShowStageChat(true)}
              className="hidden sm:flex items-center gap-1.5 bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] hover:border-[#FF5A1F] rounded-full px-3 py-1 text-[11px] text-[#FFFFFF] max-w-[180px] transition-colors"
              title="Open Stage Chat"
            >
              <span className="font-mono font-bold text-[#FF5A1F] shrink-0">{latestChat.senderBadge}:</span>
              <span className="truncate text-[#E4E4E7]">{latestChat.text}</span>
            </button>
          )}

          <button
            onClick={() => setLayoutMode(layoutMode === 'grid' ? 'focus' : 'grid')}
            title="Switch Grid / Focus Layout"
            className={`p-1.5 px-2.5 rounded-lg border text-xs flex items-center gap-1 transition-colors ${
              layoutMode === 'focus'
                ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847] font-bold'
                : 'bg-[#101014] text-[#D4D4DD] border-[#222229] hover:border-[#FF5A1F]/60'
            }`}
          >
            <LayoutGrid size={13} />
            <span className="hidden sm:inline">{layoutMode === 'focus' ? 'Focus' : 'Grid'}</span>
          </button>

          <button
            onClick={() => setShowStageChat(!showStageChat)}
            title="Toggle Stage Text Chat"
            className={`p-1.5 px-2.5 rounded-lg border text-xs flex items-center gap-1 transition-colors ${
              showStageChat
                ? 'bg-[#FFFFFF] text-[#050507] border-[#FFFFFF] font-bold'
                : 'bg-[#101014] text-[#D4D4DD] border-[#222229] hover:border-[#FF5A1F]/60'
            }`}
          >
            <MessageSquare size={13} />
            <span className="hidden sm:inline">Chat</span>
            {chatMessages.length > 0 && (
              <span className="px-1 rounded bg-[#FF5A1F]/20 text-[#FF7847] text-[10px] font-mono">
                {chatMessages.length}
              </span>
            )}
          </button>

          <button
            onClick={handleToggleFullscreen}
            title="Toggle Fullscreen Stage"
            className="p-1.5 rounded-lg border border-[#222229] bg-[#101014] text-[#8A8A98] hover:text-[#FFFFFF] hover:border-[#FF5A1F]/60 transition-colors"
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {/* Optional Media Error Banner */}
      {stageError && (
        <div className="bg-red-500/10 border-b border-red-500/30 px-4 py-2 flex items-center justify-between text-xs text-red-300 shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle size={14} />
            <span>{stageError}</span>
          </div>
          <button
            onClick={() => {
              webrtcStage.clearError();
              setStageError(null);
            }}
            className="text-red-300 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Hidden Discord Remote Audio Sinks (Plays WebRTC Voice & Shared Screen Audio with Volume/Mute/Output Device) */}
      {peers
        .filter(p => p.sessionId !== localSessionId && (p.id !== activeMember.id || !!p.sessionId) && (p.audioStream || p.screenStream))
        .map(p => (
          <RemoteAudioSink
            key={`audio-sink-${p.id}`}
            peerId={p.id}
            audioStream={p.audioStream}
            screenStream={p.screenStream}
            volumePercent={peerVolumes[p.id] ?? 100}
            isMuted={isDeafened || mutedPeerIds.has(p.id)}
            outputDeviceId={selectedOutputDeviceId}
          />
        ))}

      {/* 2. Main Stage + Optional Side Stage Chat */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {(() => {
          const remoteScreenPeers = peers.filter(
            p => p.id !== activeMember.id && p.screenStream && p.screenStream.getVideoTracks().length > 0
          );
          const hasActiveScreen = Boolean(screenStream) || remoteScreenPeers.length > 0;
          const totalScreens = (screenStream ? 1 : 0) + remoteScreenPeers.length;

          return (
            <div
              onClick={() => setOpenMenu(null)}
              className={`flex-1 flex flex-col items-center relative min-h-0 ${
                zoomedTarget
                  ? 'overflow-y-auto p-3 sm:p-5 lg:p-6 custom-scrollbar'
                  : hasActiveScreen
                  ? 'overflow-hidden p-2.5 sm:p-4 gap-2.5'
                  : 'overflow-y-auto p-3 sm:p-5 lg:p-6 custom-scrollbar'
              }`}
            >
              {zoomedTarget ? (
                <ZoomedStagePanel
                  target={zoomedTarget}
                  activeMember={activeMember}
                  members={members}
                  peers={peers}
                  screenStream={screenStream}
                  cameraStream={cameraStream}
                  screenDiagnostics={screenDiagnostics}
                  cameraDiagnostics={cameraDiagnostics}
                  isMicOn={isLive}
                  isDeafened={isDeafened}
                  mirrorCamera={mirrorCamera}
                  hideLocalScreenPreview={hideLocalScreenPreview}
                  setHideLocalScreenPreview={setHideLocalScreenPreview}
                  peerVolumes={peerVolumes}
                  mutedPeerIds={mutedPeerIds}
                  onChangePeerVolume={handleChangePeerVolume}
                  onToggleMutePeer={handleToggleMutePeer}
                  onSelectTarget={t => setZoomedTarget(t)}
                  onExitZoom={() => setZoomedTarget(null)}
                  onToggleMic={async () => {
                    if (audioState.muted) toggleMute();
                    await toggleMic();
                  }}
                  onToggleCamera={handleToggleCamera}
                  onOpenScreenPicker={openScreenPicker}
                  onStopScreenShare={() => webrtcStage.stopScreenShare()}
                  onOpenHardwareModal={() => setShowHardwareModal(true)}
                  onToggleFullscreen={handleToggleFullscreen}
                  isFullscreen={isFullscreen}
                />
              ) : hasActiveScreen ? (
                /* Discord Zero-Scroll Screen-Share Theater + Compact Horizontal Participant Filmstrip */
                <div className="w-full h-full flex flex-col min-h-0 gap-2.5">
                  {/* Primary Screen Share Grid (Fits 100% of available height with zero scroll) */}
                  <div
                    className={`flex-1 w-full min-h-0 grid gap-2.5 ${
                      totalScreens >= 2 ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    {screenStream && (
                      <div
                        onDoubleClick={() => setZoomedTarget({ kind: 'local-screen' })}
                        title="Double-click to zoom into shared screen"
                        className="w-full h-full min-h-0 bg-[#0A0A0D] rounded-2xl border border-[#FF5A1F]/45 hover:border-[#FF5A1F] relative overflow-hidden flex flex-col shadow-2xl group cursor-pointer transition-colors"
                      >
                        <div className="h-9 bg-[#101014] border-b border-[#222229] px-3.5 flex items-center justify-between text-xs text-[#D4D4DD] shrink-0">
                          <div className="flex items-center gap-2 font-semibold truncate">
                            <span className="px-1.5 py-0.5 rounded bg-[#FF5A1F] text-[#FFFFFF] text-[9px] font-mono font-bold shrink-0">
                              LIVE
                            </span>
                            <Monitor size={14} className="text-[#FF5A1F] shrink-0" />
                            <span className="truncate">
                              Sharing: {screenDiagnostics?.label || 'Screen'} //{' '}
                              {screenDiagnostics
                                ? `${screenDiagnostics.width}x${screenDiagnostics.height} @ ${screenDiagnostics.frameRate}fps`
                                : currentQualityConfig.label}
                            </span>
                          </div>
                          <div
                            onClick={e => e.stopPropagation()}
                            onDoubleClick={e => e.stopPropagation()}
                            className="flex items-center gap-2.5 shrink-0"
                          >
                            <button
                              onClick={() => setHideLocalScreenPreview(!hideLocalScreenPreview)}
                              title={hideLocalScreenPreview ? 'Show Local Preview' : 'Hide Preview'}
                              className="text-xs text-[#8A8A98] hover:text-[#FFFFFF] flex items-center gap-1 transition-colors"
                            >
                              {hideLocalScreenPreview ? <Eye size={12} /> : <EyeOff size={12} />}
                              <span className="hidden sm:inline">{hideLocalScreenPreview ? 'Preview' : 'Hide'}</span>
                            </button>
                            <button
                              onClick={() => setZoomedTarget({ kind: 'local-screen' })}
                              title="Zoom In (or Double-Click)"
                              className="px-2 py-0.5 rounded-lg bg-[#16161B] hover:bg-[#FF5A1F] text-[#D4D4DD] hover:text-[#FFFFFF] text-[11px] font-bold flex items-center gap-1 transition-colors"
                            >
                              <Maximize2 size={11} />
                              <span>Zoom</span>
                            </button>
                            <button
                              onClick={openScreenPicker}
                              className="text-xs text-[#D4D4DD] hover:text-[#FFFFFF] font-medium transition-colors"
                            >
                              Switch
                            </button>
                            <button
                              onClick={() => webrtcStage.stopScreenShare()}
                              className="text-xs text-red-400 hover:text-red-300 font-semibold transition-colors"
                            >
                              Stop
                            </button>
                          </div>
                        </div>
                        <div className="flex-1 relative bg-[#000000] flex items-center justify-center min-h-0">
                          {hideLocalScreenPreview ? (
                            <div className="text-center space-y-2 p-4">
                              <div className="text-xs font-display font-bold text-[#FFFFFF]">
                                Stream is Live · Preview Paused Locally
                              </div>
                              <button
                                onClick={() => setHideLocalScreenPreview(false)}
                                className="px-3 py-1 rounded-lg bg-[#16161B] text-xs text-[#D4D4DD] hover:text-[#FFFFFF]"
                              >
                                Show Preview
                              </button>
                            </div>
                          ) : (
                            <video
                              ref={screenVideoRef}
                              autoPlay
                              playsInline
                              muted
                              className="w-full h-full object-contain"
                            />
                          )}
                          <div className="absolute bottom-2.5 right-3 bg-[#050507]/85 border border-[#2D2D36] px-2.5 py-0.5 rounded-full text-[10px] font-mono text-[#D4D4DD] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                            Double-click to zoom & inspect
                          </div>
                        </div>
                      </div>
                    )}

                    {remoteScreenPeers.map(streamPeer => {
                      const diag = streamPeer.screenStream
                        ? webrtcStage.getStreamSettings(streamPeer.screenStream)
                        : null;
                      return (
                        <div
                          key={`remote-screen-${streamPeer.id}`}
                          onDoubleClick={() => setZoomedTarget({ kind: 'remote-screen', peerId: streamPeer.id })}
                          title="Double-click to zoom into teammate's shared screen"
                          className="w-full h-full min-h-0 bg-[#0A0A0D] rounded-2xl border border-[#FF5A1F]/45 hover:border-[#FF5A1F] relative overflow-hidden flex flex-col shadow-2xl group cursor-pointer transition-colors"
                        >
                          <div className="h-9 bg-[#101014] border-b border-[#222229] px-3.5 flex items-center justify-between text-xs text-[#FFFFFF] shrink-0">
                            <div className="flex items-center gap-2 font-semibold truncate">
                              <span className="px-1.5 py-0.5 rounded bg-[#FF5A1F] text-[#FFFFFF] text-[9px] font-mono font-bold">
                                LIVE
                              </span>
                              <Monitor size={14} className="text-[#FF5A1F] shrink-0" />
                              <span className="truncate">
                                {streamPeer.name} // {streamPeer.screenLabel || 'Shared Screen'}
                              </span>
                              {diag && (
                                <span className="text-[10px] font-mono text-[#FF7847] shrink-0">
                                  {diag.width}x{diag.height} @ {diag.frameRate}fps
                                </span>
                              )}
                            </div>
                            <button
                              onClick={e => {
                                e.stopPropagation();
                                setZoomedTarget({ kind: 'remote-screen', peerId: streamPeer.id });
                              }}
                              className="px-2.5 py-0.5 rounded-lg bg-[#FF5A1F] text-[#FFFFFF] font-bold text-[11px] flex items-center gap-1 shrink-0"
                            >
                              <Maximize2 size={11} />
                              <span>Zoom</span>
                            </button>
                          </div>
                          <div className="flex-1 relative bg-[#000000] flex items-center justify-center min-h-0">
                            {streamPeer.screenStream ? (
                              <video
                                autoPlay
                                playsInline
                                muted
                                ref={el => {
                                  if (el && streamPeer.screenStream && el.srcObject !== streamPeer.screenStream) {
                                    el.srcObject = streamPeer.screenStream;
                                  }
                                }}
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <div className="text-xs text-[#8A8A98]">Connecting stream...</div>
                            )}
                            <div className="absolute bottom-2.5 right-3 bg-[#050507]/85 border border-[#2D2D36] px-2.5 py-0.5 rounded-full text-[10px] font-mono text-[#D4D4DD] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                              Double-click to zoom
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Compact Bottom Horizontal Participant Filmstrip (All Callers Visible Without Scrolling) */}
                  <div className="h-24 sm:h-28 w-full shrink-0 flex items-center gap-2.5 overflow-x-auto no-scrollbar pt-0.5">
                    {/* Local Participant Compact Tile */}
                    <div
                      onDoubleClick={() => setZoomedTarget({ kind: 'local-member' })}
                      title="Double-click to zoom inside your panel"
                      className={`w-40 sm:w-44 h-full shrink-0 rounded-xl bg-[#101014] border relative overflow-hidden flex items-center justify-center cursor-pointer transition-all ${
                        isLive ? 'border-[#FF5A1F] ring-1 ring-[#FF5A1F]/40' : 'border-[#2D2D36] hover:border-[#FFFFFF]/60'
                      }`}
                    >
                      {cameraStream ? (
                        <video
                          ref={cameraVideoRef}
                          autoPlay
                          playsInline
                          muted
                          className={`w-full h-full object-cover ${mirrorCamera ? 'scale-x-[-1]' : ''}`}
                        />
                      ) : (
                        <div className={`w-10 h-10 rounded-full bg-[#09090C] border flex items-center justify-center text-xs font-mono font-bold text-[#FFFFFF] ${
                          isLive ? 'border-[#FF5A1F]' : 'border-[#2D2D36]'
                        }`}>
                          {activeMember.badge}
                        </div>
                      )}
                      <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center gap-1.5 bg-[#050507]/85 px-2 py-0.5 rounded-md border border-[#2D2D36] text-[10px] font-semibold text-[#FFFFFF]">
                        {isDeafened ? (
                          <VolumeX size={10} className="text-red-400 shrink-0" />
                        ) : isLive ? (
                          <Mic size={10} className="text-[#FF5A1F] shrink-0" />
                        ) : (
                          <MicOff size={10} className="text-red-400 shrink-0" />
                        )}
                        <span className="truncate">{activeMember.name} (You)</span>
                      </div>
                    </div>

                    {/* Remote Participant Compact Tiles */}
                    {connectedRemotePeers.map(peer => {
                      const matchedMember = members.find(
                        m => m.id === peer.id || m.name.trim().toLowerCase() === peer.name.trim().toLowerCase()
                      );
                      const displayName = matchedMember?.name || peer.name;
                      const displayBadge = matchedMember?.badge || peer.badge;
                      const isLocallyMuted = mutedPeerIds.has(peer.id);
                      const peerCamStream = peer.cameraStream || (!peer.screenStream ? peer.stream : undefined);

                      return (
                        <div
                          key={`strip-${peer.id}`}
                          onDoubleClick={() => setZoomedTarget({ kind: 'remote-member', peerId: peer.id })}
                          title={`Double-click to zoom ${displayName}`}
                          className={`w-40 sm:w-44 h-full shrink-0 rounded-xl bg-[#101014] border relative overflow-hidden flex items-center justify-center cursor-pointer transition-all ${
                            peer.isAudioActive
                              ? 'border-[#FF5A1F] ring-1 ring-[#FF5A1F]/40'
                              : 'border-[#2D2D36] hover:border-[#FFFFFF]/60'
                          }`}
                        >
                          {peerCamStream ? (
                            <video
                              autoPlay
                              playsInline
                              muted
                              ref={el => {
                                if (el && peerCamStream && el.srcObject !== peerCamStream) {
                                  el.srcObject = peerCamStream;
                                }
                              }}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className={`w-10 h-10 rounded-full bg-[#09090C] border flex items-center justify-center text-xs font-mono font-bold text-[#FFFFFF] ${
                              peer.isAudioActive ? 'border-[#FF5A1F]' : 'border-[#2D2D36]'
                            }`}>
                              {displayBadge}
                            </div>
                          )}
                          {peer.isScreenSharing && (
                            <button
                              onClick={e => {
                                e.stopPropagation();
                                setZoomedTarget({ kind: 'remote-screen', peerId: peer.id });
                              }}
                              className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#FF5A1F] text-[#FFFFFF] text-[9px] font-mono font-bold"
                            >
                              LIVE
                            </button>
                          )}
                          <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center gap-1.5 bg-[#050507]/85 px-2 py-0.5 rounded-md border border-[#2D2D36] text-[10px] font-semibold text-[#FFFFFF]">
                            {isLocallyMuted ? (
                              <VolumeX size={10} className="text-red-400 shrink-0" />
                            ) : peer.isAudioActive ? (
                              <Mic size={10} className="text-[#FF5A1F] shrink-0" />
                            ) : (
                              <MicOff size={10} className="text-red-400 shrink-0" />
                            )}
                            <span className="truncate">{displayName}</span>
                          </div>
                        </div>
                      );
                    })}

                    {/* Quick Copy Link & Invite Pills inline in Filmstrip */}
                    <div className="flex flex-col gap-1.5 shrink-0 justify-center pl-1">
                      <button
                        onClick={() => {
                          const url = `${window.location.origin}/#stage/${activeSpace.slug}/${activeVoiceChannel.id}`;
                          navigator.clipboard?.writeText(url).catch(() => {});
                          setCopiedCallLink(true);
                          setTimeout(() => setCopiedCallLink(false), 1800);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#FF5A1F] hover:bg-[#FF7340] text-[11px] font-bold text-[#050507] flex items-center gap-1.5 whitespace-nowrap"
                      >
                        {copiedCallLink ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedCallLink ? 'Copied' : 'Copy Call Link'}</span>
                      </button>
                      <button
                        onClick={() => setShowInviteModal(true)}
                        className="px-3 py-1.5 rounded-lg bg-[#101014] hover:bg-[#16161B] border border-[#2D2D36] text-[11px] font-bold text-[#FFFFFF] flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <UserPlus size={12} className="text-[#FF5A1F]" />
                        <span>Invite to Voice</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="my-auto w-full flex flex-col items-center">

              {/* Discord Balanced Active Callers Grid (1-Up, 2-Up Side-by-Side, 2x2, or 3-Col Pyramid) */}
              <div
                className={`w-full pb-4 ${
                  activeCallerCount === 1 && !screenStream
                    ? 'max-w-[580px] mx-auto flex justify-center'
                    : activeCallerCount <= 4
                    ? 'max-w-5xl grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 place-items-center'
                    : 'max-w-6xl grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4 place-items-center'
                }`}
              >
                {/* User's Local Tile (Double-Click to Zoom) */}
                <div
                  onClick={() => setCardVolumeOpenId(null)}
                  onDoubleClick={() => setZoomedTarget({ kind: 'local-member' })}
                  title="Double-click to zoom inside your panel"
                  {...cursorSpotlightProps}
                  className={`${
                    pinnedId === activeMember.id ? 'md:col-span-2 max-w-3xl' : ''
                  } w-full aspect-video cursor-spotlight rounded-2xl bg-[#101014] border hover:border-[#FFFFFF]/75 relative overflow-hidden flex flex-col items-center justify-center transition-all shadow-xl group cursor-pointer wc-top-sheen ${
                    isLive ? 'border-[#FF5A1F] ring-2 ring-[#FF5A1F]/40' : 'border-[#2D2D36]'
                  }`}
                >
                  {/* Top-Right Action Buttons (Zoom + Pin, accessible on touch & hover) */}
                  <div
                    onClick={e => e.stopPropagation()}
                    onDoubleClick={e => e.stopPropagation()}
                    className="absolute top-2.5 sm:top-3 right-2.5 sm:right-3 z-20 flex items-center gap-1.5"
                  >
                    <button
                      onClick={() => setZoomedTarget({ kind: 'local-member' })}
                      title="Zoom into panel (or double-click)"
                      className="p-1.5 rounded-full border bg-[#050507]/85 text-[#8A8A98] border-[#2D2D36] hover:text-[#FFFFFF] hover:border-[#FF5A1F] opacity-90 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 transition-all"
                    >
                      <Maximize2 size={12} />
                    </button>
                    <button
                      onClick={() => setPinnedId(pinnedId === activeMember.id ? null : activeMember.id)}
                      title="Pin / Spotlight Tile"
                      className={`p-1.5 rounded-full border transition-colors ${
                        pinnedId === activeMember.id
                          ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]'
                          : 'bg-[#050507]/75 text-[#8A8A98] border-[#2D2D36] hover:text-[#FFFFFF]'
                      }`}
                    >
                      <Pin size={12} />
                    </button>
                  </div>

                  {cameraStream ? (
                    <video
                      ref={cameraVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`w-full h-full object-cover ${mirrorCamera ? 'scale-x-[-1]' : ''}`}
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-2.5">
                      <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#09090C] border-2 flex items-center justify-center text-xl sm:text-2xl font-mono font-bold text-[#FFFFFF] shadow-2xl transition-all ${
                        isLive ? 'border-[#FF5A1F] scale-105 wc-orange-glow' : 'border-[#2D2D36]'
                      }`}>
                        {activeMember.badge}
                      </div>
                      <div className="text-[11px] font-mono text-[#6E6E7C] opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block">
                        Double-click to zoom
                      </div>
                    </div>
                  )}

                  {/* Live Audio Waves bar */}
                  <div className="absolute bottom-11 left-4 right-4 z-10 pointer-events-none opacity-85">
                    <AudioVisualizerCanvas mode="compact" className="w-full h-3.5 rounded-md" />
                  </div>

                  {/* User Name Tag Badge (Discord Bottom-Left Dark Pill) */}
                  <div className="absolute bottom-2.5 sm:bottom-3 left-2.5 sm:left-3 bg-[#050507]/90 backdrop-blur-md px-2.5 py-1 rounded-lg border border-[#2D2D36] flex items-center gap-2 text-xs font-sans font-semibold text-[#FFFFFF] z-10 max-w-[90%]">
                    {isDeafened ? (
                      <VolumeX size={12} className="text-red-400 shrink-0" />
                    ) : isLive ? (
                      <Mic size={12} className="text-[#FF5A1F] shrink-0" />
                    ) : (
                      <MicOff size={12} className="text-red-400 shrink-0" />
                    )}
                    <span className="truncate">{activeMember.name} (You)</span>
                    {cameraStream && cameraDiagnostics && (
                      <span className="text-[10px] bg-[#FF5A1F]/20 text-[#FF7847] px-1.5 py-0.2 rounded-md font-mono font-bold shrink-0">
                        {cameraDiagnostics.height}p
                      </span>
                    )}
                  </div>
                </div>

                {/* Connected Remote Callers (Renders every live teammate on call) */}
                {connectedRemotePeers.map(peer => {
                  const matchedMember = members.find(
                    m => m.id === peer.id || m.name.trim().toLowerCase() === peer.name.trim().toLowerCase()
                  );
                  const displayName = matchedMember?.name || peer.name;
                  const displayBadge = matchedMember?.badge || peer.badge;
                  const isPeerAudio = peer.isAudioActive;
                  const isPinned = pinnedId === peer.id;
                  const isLocallyMuted = mutedPeerIds.has(peer.id);
                  const peerCamStream = peer.cameraStream || (!peer.screenStream ? peer.stream : undefined);

                  return (
                    <div
                      key={peer.id}
                      onDoubleClick={() => setZoomedTarget({ kind: 'remote-member', peerId: peer.id })}
                      title={`Double-click to zoom inside ${displayName}'s panel`}
                      {...cursorSpotlightProps}
                      className={`${
                        isPinned ? 'md:col-span-2 max-w-3xl' : ''
                      } w-full aspect-video cursor-spotlight rounded-2xl bg-[#101014] border hover:border-[#FFFFFF]/75 relative overflow-hidden flex flex-col items-center justify-center shadow-xl transition-all group cursor-pointer wc-top-sheen ${
                        isPeerAudio ? 'border-[#FF5A1F] ring-2 ring-[#FF5A1F]/40' : 'border-[#2D2D36]'
                      }`}
                    >
                      {/* Top-Right Controls: User Volume/Mute, Zoom, Pin */}
                      <div
                        onClick={e => e.stopPropagation()}
                        onDoubleClick={e => e.stopPropagation()}
                        className="absolute top-2.5 sm:top-3 right-2.5 sm:right-3 z-20 flex items-center gap-1.5"
                      >
                        <button
                          onClick={() => setCardVolumeOpenId(cardVolumeOpenId === peer.id ? null : peer.id)}
                          title={`Volume & Audio for ${displayName}`}
                          className={`p-1.5 rounded-full border transition-all ${
                            isLocallyMuted
                              ? 'bg-red-500/25 border-red-500/50 text-red-300'
                              : 'bg-[#050507]/85 border-[#2D2D36] text-[#8A8A98] hover:text-[#FFFFFF] hover:border-[#FF5A1F] opacity-90 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100'
                          }`}
                        >
                          {isLocallyMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                        </button>
                        <button
                          onClick={() => setZoomedTarget({ kind: 'remote-member', peerId: peer.id })}
                          title="Zoom into panel (or double-click)"
                          className="p-1.5 rounded-full border bg-[#050507]/85 text-[#8A8A98] border-[#2D2D36] hover:text-[#FFFFFF] hover:border-[#FF5A1F] opacity-90 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 transition-all"
                        >
                          <Maximize2 size={12} />
                        </button>
                        <button
                          onClick={() => setPinnedId(isPinned ? null : peer.id)}
                          title="Pin / Spotlight Tile"
                          className={`p-1.5 rounded-full border transition-colors ${
                            isPinned
                              ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]'
                              : 'bg-[#050507]/75 text-[#8A8A98] border-[#2D2D36] hover:text-[#FFFFFF]'
                          }`}
                        >
                          <Pin size={12} />
                        </button>
                      </div>

                      {/* Inline Per-User Volume Popover */}
                      {cardVolumeOpenId === peer.id && (
                        <div
                          onClick={e => e.stopPropagation()}
                          onDoubleClick={e => e.stopPropagation()}
                          className="absolute top-11 right-3 w-52 max-w-[85%] bg-[#101014] border border-[#FF5A1F]/40 rounded-2xl p-3 shadow-2xl z-30 space-y-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#FFFFFF] truncate">{displayName}</span>
                            <button
                              onClick={() => handleToggleMutePeer(peer.id)}
                              className="px-2 py-0.5 rounded bg-[#16161B] border border-[#2D2D36] text-[#D4D4DD] hover:text-[#FFFFFF] shrink-0"
                            >
                              {isLocallyMuted ? 'Unmute' : 'Mute'}
                            </button>
                          </div>
                          <div className="flex justify-between text-[10px] font-mono text-[#8A8A98]">
                            <span>User Volume</span>
                            <span className="text-[#FF7847]">{peerVolumes[peer.id] ?? 100}%</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={200}
                            value={peerVolumes[peer.id] ?? 100}
                            onChange={e => handleChangePeerVolume(peer.id, Number(e.target.value))}
                            className="w-full accent-[#FF5A1F] h-1.5"
                          />
                          {isAdmin && (
                            <div className="pt-2 border-t border-[#222229] flex items-center gap-1.5">
                              <button
                                onClick={() => {
                                  webrtcStage.sendAdminModeration(peer.id, peer.sessionId, 'mute', isAdmin);
                                  setCardVolumeOpenId(null);
                                }}
                                title="Host: Mute participant's mic"
                                className="flex-1 py-1 px-2 rounded-lg bg-[#16161B] hover:bg-amber-500/20 border border-[#2D2D36] text-[10px] font-bold text-[#D4D4DD] hover:text-amber-200 flex items-center justify-center gap-1"
                              >
                                <MicOff size={10} />
                                <span>Host Mute</span>
                              </button>
                              <button
                                onClick={() => {
                                  webrtcStage.sendAdminModeration(peer.id, peer.sessionId, 'kick', isAdmin);
                                  setCardVolumeOpenId(null);
                                }}
                                title="Host: Remove participant from stage"
                                className="flex-1 py-1 px-2 rounded-lg bg-[#16161B] hover:bg-red-500/20 border border-[#2D2D36] text-[10px] font-bold text-red-300 flex items-center justify-center gap-1"
                              >
                                <PhoneOff size={10} />
                                <span>Kick</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {peer.isScreenSharing && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomedTarget({ kind: 'remote-screen', peerId: peer.id });
                          }}
                          className="absolute top-2.5 sm:top-3 left-2.5 sm:left-3 z-20 px-2.5 py-1 rounded-full bg-[#FF5A1F] hover:bg-[#FF7340] text-[#FFFFFF] text-[10px] font-mono font-bold shadow-md flex items-center gap-1"
                        >
                          <Monitor size={11} />
                          <span>LIVE · WATCH</span>
                        </button>
                      )}

                      {peerCamStream ? (
                        <video
                          autoPlay
                          playsInline
                          muted
                          ref={(el) => {
                            if (el && peerCamStream && el.srcObject !== peerCamStream) {
                              el.srcObject = peerCamStream;
                            }
                          }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-2">
                          <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#09090C] border-2 flex items-center justify-center text-xl sm:text-2xl font-mono font-bold text-[#FFFFFF] shadow-2xl transition-all ${
                            isPeerAudio ? 'border-[#FF5A1F] scale-105 wc-orange-glow' : 'border-[#2D2D36]'
                          }`}>
                            {displayBadge}
                          </div>
                          <div className="text-[11px] font-mono text-[#6E6E7C] opacity-0 group-hover:opacity-100 transition-opacity hidden sm:block">
                            Double-click to zoom
                          </div>
                        </div>
                      )}

                      <div className="absolute bottom-2.5 sm:bottom-3 left-2.5 sm:left-3 bg-[#050507]/90 backdrop-blur-md px-2.5 py-1 rounded-lg border border-[#2D2D36] flex items-center gap-2 text-xs font-sans font-semibold text-[#FFFFFF] max-w-[90%]">
                        {isLocallyMuted ? (
                          <VolumeX size={12} className="text-red-400 shrink-0" />
                        ) : isPeerAudio ? (
                          <Mic size={12} className="text-[#FF5A1F] shrink-0" />
                        ) : (
                          <MicOff size={12} className="text-red-400 shrink-0" />
                        )}
                        <span className="truncate">{displayName}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Discord Quick Actions Below Active Callers ("Invite to Voice" & "Choose Activity") */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 mb-5">
                <button
                  onClick={() => {
                    const url = `${window.location.origin}/#stage/${activeSpace.slug}/${activeVoiceChannel.id}`;
                    navigator.clipboard?.writeText(url).catch(() => {});
                    setCopiedCallLink(true);
                    setTimeout(() => setCopiedCallLink(false), 1800);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#FF5A1F] hover:bg-[#FF7340] text-xs font-display font-bold text-[#050507] flex items-center gap-2 transition-colors wc-orange-glow"
                >
                  {copiedCallLink ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedCallLink ? 'Call Link Copied' : 'Copy Call Link'}</span>
                </button>
                <button
                  onClick={() => setShowInviteModal(true)}
                  className="px-4 py-2 rounded-xl bg-[#101014] hover:bg-[#16161B] border border-[#2D2D36] hover:border-[#FF5A1F] text-xs font-display font-bold text-[#FFFFFF] flex items-center gap-2 transition-colors"
                >
                  <UserPlus size={14} className="text-[#FF5A1F]" />
                  <span>Invite to Voice</span>
                </button>
                <button
                  onClick={() => setShowActivityModal(true)}
                  className="px-4 py-2 rounded-xl bg-[#101014] hover:bg-[#16161B] border border-[#2D2D36] hover:border-[#FF5A1F] text-xs font-display font-bold text-[#FFFFFF] flex items-center gap-2 transition-colors"
                >
                  <Sparkles size={14} className="text-[#FF5A1F]" />
                  <span>Choose Activity</span>
                </button>
              </div>

              {/* Compact Responsive Standby Team Strip */}
              {standbyMembers.length > 0 && (
                <div className="w-full max-w-5xl border-t border-[#222229] pt-3 pb-4">
                  <div className="text-[10px] font-mono font-bold text-[#6E6E7C] uppercase tracking-wider mb-2.5 text-center">
                    Teammates on Standby · Double-click any tile to inspect or invite
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap justify-center gap-2.5">
                    {standbyMembers.map(member => {
                      const isLocallyMuted = mutedPeerIds.has(member.id);
                      return (
                        <div
                          key={member.id}
                          onDoubleClick={() => setZoomedTarget({ kind: 'remote-member', peerId: member.id })}
                          title={`Double-click to zoom inside ${member.name}'s panel`}
                          {...cursorSpotlightProps}
                          className="cursor-spotlight w-full lg:w-52 h-20 sm:h-24 rounded-2xl bg-[#101014] border border-[#222229] hover:border-[#FF5A1F]/60 px-3 py-2 flex items-center gap-3 relative cursor-pointer group transition-all wc-top-sheen"
                        >
                          <div className="w-10 h-10 rounded-full bg-[#16161B] border border-[#2D2D36] flex items-center justify-center text-xs font-mono font-bold text-[#FFFFFF] shrink-0">
                            {member.badge}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-display font-bold text-[#FFFFFF] truncate">
                              {member.name}
                            </div>
                            <div className="text-[10px] font-mono text-[#6E6E7C]">
                              {isLocallyMuted ? 'Muted For Me' : 'Standby'}
                            </div>
                          </div>
                          <div
                            onClick={e => e.stopPropagation()}
                            onDoubleClick={e => e.stopPropagation()}
                            className="flex flex-col gap-1 opacity-90 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 transition-opacity"
                          >
                            <button
                              onClick={() => setZoomedTarget({ kind: 'remote-member', peerId: member.id })}
                              title="Zoom inside panel"
                              className="p-1 rounded-md bg-[#16161B] text-[#D4D4DD] hover:text-[#FFFFFF]"
                            >
                              <Maximize2 size={11} />
                            </button>
                            <button
                              onClick={() => setShowInviteModal(true)}
                              title={`Invite ${member.name} to Voice`}
                              className="p-1 rounded-md bg-[#16161B] text-[#FF5A1F] hover:bg-[#FF5A1F]/20"
                            >
                              <UserPlus size={11} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
            </div>
          );
        })()}

        {/* Optional Discord In-Call Text Chat Drawer */}
        {showStageChat && (
          <div className="absolute sm:static inset-y-0 right-0 w-full sm:w-80 bg-[#0A0A0D] border-l border-[#222229] flex flex-col shrink-0 z-20">
            <div className="h-11 px-3.5 border-b border-[#222229] flex items-center justify-between bg-[#101014]">
              <span className="text-xs font-display font-bold text-[#FFFFFF]">Stage Chat</span>
              <button onClick={() => setShowStageChat(false)} className="text-[#8A8A98] hover:text-[#FFFFFF]">
                <X size={14} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
              {chatMessages.length === 0 ? (
                <div className="text-xs text-[#6E6E7C] text-center py-8">
                  Messages sent here appear live to everyone on the Stage call.
                </div>
              ) : (
                chatMessages.map(m => (
                  <div key={m.id} className="bg-[#111116] border border-[#222229] rounded-xl p-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-[#8A8A98]">
                      <span className="font-bold text-[#FF7847]">[{m.senderBadge}] {m.senderName}</span>
                      <span>{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className="text-[#E4E4E7] break-words">{m.text}</div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendStageChat} className="p-2.5 border-t border-[#222229] flex gap-1.5 bg-[#101014]">
              <input
                type="text"
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                placeholder="Message stage..."
                className="flex-1 bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-lg px-2.5 py-1.5 text-xs text-[#FFFFFF]"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs"
              >
                <Send size={13} />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* 3. Discord-Style Floating Bottom Dock (Non-Overlapping Footer Across All Breakpoints) */}
      <div className="shrink-0 w-full flex justify-center z-30 px-2 sm:px-4 pt-1.5 pb-2.5 bg-gradient-to-t from-[#050507] via-[#050507]/95 to-transparent">
        <div
          onClick={e => e.stopPropagation()}
          className="bg-[#0A0A0D]/95 backdrop-blur-xl border border-[#2D2D36] wc-top-sheen rounded-2xl sm:rounded-full p-1.5 sm:px-3.5 sm:py-2 shadow-2xl flex flex-wrap lg:flex-nowrap justify-center items-center gap-1.5 sm:gap-2 relative max-w-full"
        >
          {/* 1. Microphone Split Button (Toggle + Choose Mic/Speaker Popover) */}
          <div className="relative flex items-center bg-[#16161B] rounded-full border border-[#2D2D36]">
            <button
              onClick={() => {
                if (audioState.muted) toggleMute();
                toggleMic();
              }}
              className={`p-2 sm:p-2.5 pl-2.5 sm:pl-3 rounded-l-full flex items-center justify-center gap-1.5 transition-all ${
                isLive
                  ? 'bg-[#FF5A1F] text-[#FFFFFF] hover:bg-[#FF7340]'
                  : 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
              }`}
              title={`Microphone: ${activeMicLabel} (${isLive ? 'Live — Click to turn off' : 'Off/Muted — Click to speak'})`}
            >
              {isLive ? <Mic size={18} /> : <MicOff size={18} />}
              <span className="hidden md:inline text-xs font-semibold pr-0.5">{isLive ? 'Mic On' : 'Muted'}</span>
            </button>
            <button
              onClick={() => {
                refreshDevices();
                setOpenMenu(openMenu === 'mic' ? null : 'mic');
              }}
              className="p-2 sm:p-2.5 pr-2 rounded-r-full text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#1E1E25] border-l border-[#2D2D36] transition-colors"
              title="Choose Microphone & Output Audio Device"
            >
              <ChevronDown size={13} />
            </button>

            {openMenu === 'mic' && (
              <div className="fixed inset-x-3 bottom-32 sm:inset-x-auto sm:absolute sm:bottom-full sm:mb-3 sm:left-0 w-auto sm:w-80 max-h-[65dvh] overflow-y-auto bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-2xl shadow-2xl p-3 z-50 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-[#222229] pb-2">
                  <span className="font-display font-bold text-[#FFFFFF]">Audio & Microphone</span>
                  <button
                    onClick={() => refreshDevices()}
                    className="text-[10px] font-mono text-[#8A8A98] hover:text-[#FF5A1F] flex items-center gap-1"
                  >
                    <RotateCw size={10} /> Rescan
                  </button>
                </div>

                {/* Input Device Picker */}
                <div className="space-y-1">
                  <div className="text-[10px] font-mono font-bold text-[#8A8A98] uppercase">INPUT DEVICE (MIC)</div>
                  <div className="max-h-32 overflow-y-auto space-y-1 custom-scrollbar">
                    {devices.map(d => (
                      <button
                        key={d.deviceId}
                        onClick={() => setSelectedDeviceId(d.deviceId)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 transition-colors ${
                          selectedDeviceId === d.deviceId
                            ? 'bg-[#FF5A1F] text-[#FFFFFF] font-bold'
                            : 'text-[#D4D4DD] hover:bg-[#1E1E25]'
                        }`}
                      >
                        <span className="truncate">{d.label || `Microphone (${d.deviceId.slice(0, 6)})`}</span>
                        {selectedDeviceId === d.deviceId && <Check size={12} className="shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Output Device Picker */}
                <div className="space-y-1">
                  <div className="text-[10px] font-mono font-bold text-[#8A8A98] uppercase">OUTPUT DEVICE (SPEAKER)</div>
                  <div className="max-h-28 overflow-y-auto space-y-1 custom-scrollbar">
                    {outputDevices.map(d => (
                      <button
                        key={d.deviceId}
                        onClick={() => setSelectedOutputDeviceId(d.deviceId)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 transition-colors ${
                          selectedOutputDeviceId === d.deviceId
                            ? 'bg-[#FF5A1F] text-[#FFFFFF] font-bold'
                            : 'text-[#D4D4DD] hover:bg-[#1E1E25]'
                        }`}
                      >
                        <span className="truncate">{d.label || `Speaker (${d.deviceId.slice(0, 6)})`}</span>
                        {selectedOutputDeviceId === d.deviceId && <Check size={12} className="shrink-0" />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Voice Processing & Gain */}
                <div className="pt-2 border-t border-[#222229] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#D4D4DD]">Mic Gain: <strong className="text-[#FF7847]">{gainPercent}%</strong></span>
                    <input
                      type="range"
                      min={0}
                      max={200}
                      step={5}
                      value={gainPercent}
                      onChange={e => setGainPercent(Number(e.target.value))}
                      className="w-32 accent-[#FF5A1F] cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      onClick={() => setNoiseSuppression(!noiseSuppression)}
                      className={`flex-1 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                        noiseSuppression ? 'bg-[#FF5A1F]/15 border-[#FF5A1F]/45 text-[#FF7847]' : 'bg-[#0A0A0D] border-[#2D2D36] text-[#8A8A98]'
                      }`}
                    >
                      Noise Suppr: {noiseSuppression ? 'ON' : 'OFF'}
                    </button>
                    <button
                      onClick={() => setEchoCancellation(!echoCancellation)}
                      className={`flex-1 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                        echoCancellation ? 'bg-[#FF5A1F]/15 border-[#FF5A1F]/45 text-[#FF7847]' : 'bg-[#0A0A0D] border-[#2D2D36] text-[#8A8A98]'
                      }`}
                    >
                      Echo Cancel: {echoCancellation ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. Deafen Button (Discord Headphone Toggle) */}
          <button
            onClick={toggleDeafen}
            className={`p-2.5 rounded-full transition-all border ${
              isDeafened
                ? 'bg-red-500/25 text-red-400 border-red-500/50'
                : 'bg-[#16161B] text-[#8A8A98] hover:text-[#FFFFFF] border-[#2D2D36] hover:bg-[#1E1E25]'
            }`}
            title={isDeafened ? 'Undeafen Audio' : 'Deafen (Mute Incoming & Mic)'}
          >
            {isDeafened ? <VolumeX size={19} /> : <Headphones size={19} />}
          </button>

          {/* 3. Camera Split Button (Toggle + Choose Camera Popover) */}
          <div className="relative flex items-center bg-[#16161B] rounded-full border border-[#2D2D36]">
            <button
              onClick={handleToggleCamera}
              className={`p-2.5 pl-3 rounded-l-full flex items-center justify-center gap-1.5 transition-all ${
                cameraStream
                  ? 'bg-[#FFFFFF] text-[#050507] hover:bg-[#E4E4E7]'
                  : 'text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#1E1E25]'
              }`}
              title={`Camera: ${activeCamLabel} (${cameraStream ? 'Active' : 'Off'})`}
            >
              {cameraStream ? <Video size={19} className="text-[#FF5A1F]" /> : <VideoOff size={19} />}
              <span className="hidden md:inline text-xs font-semibold pr-0.5">Cam</span>
            </button>
            <button
              onClick={() => {
                refreshCameras();
                setOpenMenu(openMenu === 'camera' ? null : 'camera');
              }}
              className="p-2.5 pr-2 rounded-r-full text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#1E1E25] border-l border-[#2D2D36] transition-colors"
              title="Choose Camera Device"
            >
              <ChevronDown size={13} />
            </button>

            {openMenu === 'camera' && (
              <div className="fixed inset-x-3 bottom-32 sm:inset-x-auto sm:absolute sm:bottom-full sm:mb-3 sm:left-1/2 sm:-translate-x-1/2 w-auto sm:w-72 max-h-[65dvh] overflow-y-auto bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-2xl shadow-2xl p-3 z-50 space-y-2.5 text-xs">
                <div className="flex items-center justify-between border-b border-[#222229] pb-2">
                  <span className="font-display font-bold text-[#FFFFFF]">Choose Camera</span>
                  <button
                    onClick={refreshCameras}
                    className="text-[10px] font-mono text-[#8A8A98] hover:text-[#FF5A1F] flex items-center gap-1"
                  >
                    <RotateCw size={10} /> Rescan
                  </button>
                </div>

                {cameras.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#0A0A0D] border border-[#222229] text-[11px] text-[#8A8A98] space-y-2">
                    <div>No camera device labels visible yet. Grant camera access to enumerate all webcams.</div>
                    <button
                      onClick={handleToggleCamera}
                      className="w-full py-1.5 rounded-lg bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs"
                    >
                      Detect & Start Camera
                    </button>
                  </div>
                ) : (
                  <div className="max-h-40 overflow-y-auto space-y-1 custom-scrollbar">
                    {cameras.map((cam, idx) => {
                      const isSel = selectedCameraId === cam.deviceId;
                      return (
                        <button
                          key={cam.deviceId || idx}
                          onClick={() => handleSelectCamera(cam.deviceId)}
                          className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors ${
                            isSel
                              ? 'bg-[#FF5A1F] text-[#FFFFFF] font-bold'
                              : 'text-[#D4D4DD] hover:bg-[#1E1E25]'
                          }`}
                        >
                          <span className="truncate">{cam.label || `Camera ${idx + 1}`}</span>
                          {isSel && <Check size={12} className="shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="pt-2 border-t border-[#222229] flex items-center justify-between">
                  <span className="text-[11px] text-[#8A8A98]">Mirror Preview</span>
                  <button
                    onClick={() => setMirrorCamera(!mirrorCamera)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                      mirrorCamera ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]' : 'bg-[#0A0A0D] text-[#8A8A98] border-[#2D2D36]'
                    }`}
                  >
                    {mirrorCamera ? 'Mirrored' : 'Normal'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 4. Screen Share Split Button (Share + Choose Specific Window / Whole Screen) */}
          <div className="relative flex items-center bg-[#16161B] rounded-full border border-[#2D2D36]">
            <button
              onClick={handleToggleScreenShare}
              className={`p-2.5 pl-3 rounded-l-full flex items-center justify-center gap-1.5 transition-all ${
                screenStream
                  ? 'bg-[#FF5A1F] text-[#FFFFFF] hover:bg-[#FF7340]'
                  : 'text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#1E1E25]'
              }`}
              title={screenStream ? 'Stop Sharing Screen' : 'Share Specific Window or Whole Screen'}
            >
              {screenStream ? <MonitorOff size={19} /> : <Monitor size={19} />}
              <span className="hidden md:inline text-xs font-semibold pr-0.5">{screenStream ? 'Stop' : 'Share'}</span>
            </button>
            <button
              onClick={openScreenPicker}
              className="p-2.5 pr-2 rounded-r-full text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#1E1E25] border-l border-[#2D2D36] transition-colors"
              title="Choose Specific Screen, App Window, or Tab"
            >
              <ChevronDown size={13} />
            </button>
          </div>

          {/* 5. Stream Quality Preset Selector (240p to 2K) */}
          <div className="relative">
            <button
              onClick={() => setOpenMenu(openMenu === 'quality' ? null : 'quality')}
              className="px-3 py-2 rounded-full bg-[#16161B] hover:bg-[#1E1E25] text-[#FF7847] hover:text-[#FFFFFF] flex items-center gap-1.5 text-xs font-mono font-bold border border-[#FF5A1F]/40 transition-all"
              title="Select Video & Screen Share Resolution (240p - 2K)"
            >
              <span>{currentQualityConfig.label}</span>
              <ChevronDown size={13} className={openMenu === 'quality' ? 'rotate-180 transition-transform' : 'transition-transform'} />
            </button>

            {openMenu === 'quality' && (
              <div className="fixed inset-x-3 bottom-32 sm:inset-x-auto sm:absolute sm:bottom-full sm:mb-3 sm:left-1/2 sm:-translate-x-1/2 w-auto sm:w-68 max-h-[65dvh] overflow-y-auto bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-2xl shadow-2xl p-2 z-50 flex flex-col gap-1 backdrop-blur-xl">
                <div className="px-3 py-1.5 text-[11px] font-display font-bold text-[#8A8A98] uppercase tracking-wider border-b border-[#222229] flex justify-between">
                  <span>Stream Quality</span>
                  <span className="font-mono text-[#FF5A1F]">{currentQualityConfig.bitrateKbps} kbps</span>
                </div>
                {(Object.keys(STAGE_QUALITY_PRESETS) as StageQualityPreset[]).map(key => {
                  const cfg = STAGE_QUALITY_PRESETS[key];
                  const isSelected = qualityPreset === key;
                  return (
                    <button
                      key={key}
                      onClick={() => handleSelectQuality(key)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-all ${
                        isSelected
                          ? 'bg-[#FF5A1F] text-[#FFFFFF] font-bold'
                          : 'text-[#D4D4DD] hover:bg-[#1E1E25] hover:text-[#FFFFFF]'
                      }`}
                    >
                      <div>
                        <div className="font-mono font-bold text-xs">{cfg.label} ({cfg.fps}fps · {cfg.bitrateKbps} kbps)</div>
                        <div className={`text-[11px] font-sans ${isSelected ? 'text-[#FFE2D6]' : 'text-[#8A8A98]'}`}>
                          {cfg.description}
                        </div>
                      </div>
                      {isSelected && <Check size={14} className="text-[#FFFFFF]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 6. Soundboard / Audio Cue Button */}
          <div className="relative">
            <button
              onClick={() => setOpenMenu(openMenu === 'sound' ? null : 'sound')}
              className="p-2.5 rounded-full bg-[#16161B] text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#1E1E25] border border-[#2D2D36] transition-all"
              title="Stage Soundboard Cues"
            >
              <Volume2 size={18} />
            </button>
            {openMenu === 'sound' && (
              <div className="fixed inset-x-3 bottom-32 sm:inset-x-auto sm:absolute sm:bottom-full sm:mb-3 sm:left-1/2 sm:-translate-x-1/2 w-auto sm:w-48 bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-2xl shadow-2xl p-2 z-50 space-y-1 text-xs">
                <div className="px-2 py-1 text-[10px] font-mono font-bold text-[#8A8A98] uppercase border-b border-[#222229]">
                  Audio Cues
                </div>
                {[
                  { id: 'ping' as const, label: 'Focus Ping' },
                  { id: 'chime' as const, label: 'Ready Chime' },
                  { id: 'join' as const, label: 'Stage Join Tone' }
                ].map(cue => (
                  <button
                    key={cue.id}
                    onClick={() => {
                      playSoundCue(cue.id);
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#1E1E25] text-[#D4D4DD] hover:text-[#FF7847]"
                  >
                    {cue.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 7. Invite / Pair Remote Peer */}
          <button
            onClick={() => setShowInviteModal(true)}
            className="p-2.5 rounded-full bg-[#16161B] text-[#8A8A98] hover:text-[#FF5A1F] hover:bg-[#1E1E25] border border-[#2D2D36] transition-all"
            title="Invite & P2P Pairing"
          >
            <Users size={18} />
          </button>

          {/* 8. Equalizer / Hardware Modal */}
          <button
            onClick={() => setShowHardwareModal(true)}
            className="p-2.5 rounded-full bg-[#16161B] text-[#8A8A98] hover:text-[#FF5A1F] hover:bg-[#1E1E25] border border-[#2D2D36] transition-all"
            title="Full 48kHz Audio Calibration & FFT"
          >
            <Sliders size={18} />
          </button>

          {/* 9. Red Disconnect Button */}
          <button
            onClick={handleDisconnect}
            className="p-2.5 px-3.5 rounded-full bg-red-600 hover:bg-red-500 text-[#FFFFFF] shadow-lg shadow-red-600/30 transition-all cursor-pointer ml-0.5 flex items-center gap-1.5"
            title="Disconnect / Leave Stage"
          >
            <PhoneOff size={19} />
            <span className="hidden md:inline text-xs font-bold">Leave</span>
          </button>
        </div>
      </div>

      {/* Screen & Specific Window Picker Modal */}
      {showScreenPickerModal && (
        <div
          onClick={() => setShowScreenPickerModal(false)}
          className="fixed inset-0 bg-[#050507]/85 backdrop-blur-sm flex items-center justify-center z-50 p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl p-6 shadow-2xl flex flex-col gap-4 max-h-[85vh] overflow-hidden"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#222229]">
              <div className="flex items-center gap-2.5">
                <Monitor size={18} className="text-[#FF5A1F]" />
                <div>
                  <h3 className="text-sm font-display font-bold text-[#FFFFFF]">
                    Share Screen or Specific Window
                  </h3>
                  <p className="text-[11px] text-[#8A8A98]">
                    Quality preset: <span className="text-[#FF7847]">{currentQualityConfig.label}</span> ({currentQualityConfig.fps}fps · {currentQualityConfig.bitrateKbps} kbps)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowScreenPickerModal(false)}
                className="text-[#8A8A98] hover:text-[#FFFFFF] p-1 rounded-lg hover:bg-[#1E1E25]"
              >
                <X size={16} />
              </button>
            </div>

            {/* Quality & Audio Strip inside Picker */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0A0A0D] border border-[#222229] rounded-2xl p-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-mono text-[#8A8A98]">QUALITY:</span>
                {(Object.keys(STAGE_QUALITY_PRESETS) as StageQualityPreset[]).map(k => (
                  <button
                    key={k}
                    onClick={() => handleSelectQuality(k)}
                    className={`px-2 py-1 rounded-lg font-mono text-[11px] font-bold transition-colors ${
                      qualityPreset === k ? 'bg-[#FF5A1F] text-[#FFFFFF]' : 'bg-[#16161B] text-[#8A8A98] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {STAGE_QUALITY_PRESETS[k].label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setShareSystemAudio(!shareSystemAudio)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                  shareSystemAudio ? 'bg-[#FF5A1F]/15 border-[#FF5A1F]/45 text-[#FF7847]' : 'bg-[#16161B] border-[#2D2D36] text-[#8A8A98]'
                }`}
              >
                System Audio: {shareSystemAudio ? 'ON' : 'OFF'}
              </button>
            </div>

            {webrtcStage.isElectronDesktop() ? (
              <>
                {/* Electron Screen / Window Filter Tabs */}
                <div className="flex items-center gap-2">
                  {[
                    { id: 'all' as const, label: 'All Sources' },
                    { id: 'screen' as const, label: 'Entire Screens' },
                    { id: 'window' as const, label: 'Specific App Windows' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setPickerFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        pickerFilter === tab.id
                          ? 'bg-[#FFFFFF] text-[#050507] border-[#FFFFFF]'
                          : 'bg-[#16161B] text-[#D4D4DD] border-[#2D2D36] hover:border-[#FF5A1F]/60'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Live Thumbnail Grid */}
                <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 pr-1 custom-scrollbar">
                  {loadingSources ? (
                    <div className="col-span-2 py-12 text-center text-xs text-[#8A8A98]">
                      Scanning active displays and application windows...
                    </div>
                  ) : filteredSources.length === 0 ? (
                    <div className="col-span-2 py-12 text-center text-xs text-[#8A8A98]">
                      No capture sources found. Try clicking All Sources.
                    </div>
                  ) : (
                    filteredSources.map(src => (
                      <button
                        key={src.id}
                        onClick={() => handlePickElectronSource(src.id)}
                        className="group bg-[#0A0A0D] hover:bg-[#16161B] border border-[#222229] hover:border-[#FF5A1F] rounded-2xl p-2.5 text-left transition-all flex flex-col gap-2"
                      >
                        <div className="w-full h-32 rounded-xl overflow-hidden bg-[#000000] border border-[#222229]">
                          {src.thumbnail && (
                            <img src={src.thumbnail} alt={src.name} className="w-full h-full object-contain" />
                          )}
                        </div>
                        <div className="flex items-center gap-2 min-w-0">
                          {src.appIcon ? (
                            <img src={src.appIcon} alt="" className="w-4 h-4 shrink-0" />
                          ) : src.isScreen ? (
                            <Monitor size={14} className="text-[#FF5A1F] shrink-0" />
                          ) : (
                            <AppWindow size={14} className="text-[#8A8A98] shrink-0" />
                          )}
                          <span className="text-xs font-semibold text-[#FFFFFF] truncate flex-1">{src.name}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#16161B] text-[#FF7847] shrink-0">
                            {src.isScreen ? 'SCREEN' : 'WINDOW'}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </>
            ) : (
              /* Web Browser Surface Mode Selector */
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 py-2">
                <button
                  onClick={() => handlePickWebSurface('monitor')}
                  className="p-4 rounded-2xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] hover:border-[#FF5A1F] text-left space-y-2 transition-all"
                >
                  <Monitor size={20} className="text-[#FF5A1F]" />
                  <div className="text-sm font-display font-bold text-[#FFFFFF]">Entire Screen</div>
                  <div className="text-xs text-[#8A8A98]">Share your whole monitor display in {currentQualityConfig.label}.</div>
                </button>
                <button
                  onClick={() => handlePickWebSurface('window')}
                  className="p-4 rounded-2xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] hover:border-[#FF5A1F] text-left space-y-2 transition-all"
                >
                  <AppWindow size={20} className="text-[#FFFFFF]" />
                  <div className="text-sm font-display font-bold text-[#FFFFFF]">Specific Window</div>
                  <div className="text-xs text-[#8A8A98]">Share only one chosen app window safely.</div>
                </button>
                <button
                  onClick={() => handlePickWebSurface(undefined)}
                  className="p-4 rounded-2xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] hover:border-[#FF5A1F] text-left space-y-2 transition-all"
                >
                  <LayoutGrid size={20} className="text-[#FF7847]" />
                  <div className="text-sm font-display font-bold text-[#FFFFFF]">Choose Any Source</div>
                  <div className="text-xs text-[#8A8A98]">Open full browser picker for screens, windows, or tabs.</div>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Invite & Cross-Machine P2P Pairing Modal */}
      {showInviteModal && (
        <div
          onClick={() => setShowInviteModal(false)}
          className="fixed inset-0 bg-[#050507]/85 backdrop-blur-sm flex items-center justify-center z-50 p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-lg bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl p-6 shadow-2xl flex flex-col gap-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#222229]">
              <div className="flex items-center gap-2">
                <Users size={18} className="text-[#FF5A1F]" />
                <span className="text-base font-bold text-[#FFFFFF]">Invite & Connect to Stage</span>
              </div>
              <button
                onClick={() => setShowInviteModal(false)}
                className="text-[#8A8A98] hover:text-[#FFFFFF] p-1 rounded-lg hover:bg-[#1E1E25] transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-[#D4D4DD] leading-relaxed">
              Local browser tabs auto-sync via BroadcastChannel. For teammates on other computers, use Appwrite Realtime (in Cloud Sync) or direct P2P SDP Token Pairing below (100% free, zero media server).
            </p>

            <div className="flex items-center gap-2 bg-[#0A0A0D] p-2.5 rounded-xl border border-[#2D2D36]">
              <span className="text-xs font-mono text-[#8A8A98] truncate flex-1">
                {window.location.origin}/#stage/{activeSpace.slug}
              </span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/#stage/${activeSpace.slug}`);
                  setIsCopiedToken(true);
                  setTimeout(() => setIsCopiedToken(false), 2000);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#FF5A1F] text-[#FFFFFF] text-xs font-bold hover:bg-[#FF7340] transition-all flex items-center gap-1.5"
              >
                {isCopiedToken ? <Check size={13} /> : <Copy size={13} />}
                <span>{isCopiedToken ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>

            {/* Direct Base64 P2P Pairing */}
            <div className="p-3.5 rounded-2xl bg-[#0A0A0D] border border-[#222229] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FFFFFF] flex items-center gap-1.5">
                  <Key size={13} className="text-[#FF5A1F]" />
                  <span>Direct P2P SDP Pairing (Zero Server)</span>
                </span>
                <button
                  onClick={handleGenerateOffer}
                  className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] text-[#050507] text-[11px] font-bold hover:bg-[#E4E4E7]"
                >
                  Create Offer Token
                </button>
              </div>
              {offerToken && (
                <textarea
                  readOnly
                  rows={2}
                  value={offerToken}
                  onClick={e => (e.target as HTMLTextAreaElement).select()}
                  className="w-full bg-[#050507] border border-[#2D2D36] rounded-lg p-2 text-[10px] font-mono text-[#FF7847]"
                />
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={remoteTokenInput}
                  onChange={e => setRemoteTokenInput(e.target.value)}
                  placeholder="Paste teammate Offer or Answer token..."
                  className="flex-1 bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-lg px-2.5 py-1.5 text-xs font-mono text-[#FFFFFF]"
                />
                <button
                  onClick={handleApplyRemoteToken}
                  className="px-3 py-1.5 rounded-lg bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] text-xs font-bold text-[#FFFFFF]"
                >
                  Apply
                </button>
              </div>
              {answerTokenOutput && (
                <textarea
                  readOnly
                  rows={2}
                  value={answerTokenOutput}
                  onClick={e => (e.target as HTMLTextAreaElement).select()}
                  className="w-full bg-[#050507] border border-[#2D2D36] rounded-lg p-2 text-[10px] font-mono text-[#FFFFFF]"
                />
              )}
              {pairingStatus && (
                <div className="text-[11px] text-[#FF7847]">{pairingStatus}</div>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                onClick={() => setShowInviteModal(false)}
                className="px-4 py-2 rounded-xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] text-xs font-semibold text-[#FFFFFF] transition-all"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Discord Choose Activity Modal (Co-Edit Docs, Shared Browser, Code Sandbox, Sound Cues) */}
      {showActivityModal && (
        <div
          onClick={() => setShowActivityModal(false)}
          className="fixed inset-0 bg-[#050507]/85 backdrop-blur-sm flex items-center justify-center z-50 p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#222229]">
              <div className="flex items-center gap-2">
                <Sparkles size={17} className="text-[#FF5A1F]" />
                <span className="text-sm font-display font-bold text-[#FFFFFF]">
                  Choose Stage Activity
                </span>
              </div>
              <button
                onClick={() => setShowActivityModal(false)}
                className="text-[#8A8A98] hover:text-[#FFFFFF] p-1 rounded-lg hover:bg-[#1E1E25]"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-[#8A8A98]">
              Launch a workspace module while keeping Voice Connected in <strong className="text-[#FFFFFF]">{activeVoiceChannel.name}</strong>:
            </p>
            <div className="grid grid-cols-1 gap-2.5 text-xs">
              <button
                onClick={() => {
                  setShowActivityModal(false);
                  setActiveView('editor');
                }}
                className="p-3 rounded-2xl bg-[#0A0A0D] hover:bg-[#16161B] border border-[#222229] hover:border-[#FF5A1F] flex items-center gap-3 text-left transition-colors"
              >
                <FileText size={18} className="text-[#FF5A1F] shrink-0" />
                <div>
                  <div className="font-bold text-[#FFFFFF]">Co-Edit Space Documents</div>
                  <div className="text-[11px] text-[#8A8A98]">Write Markdown, JSON, Python or notes while staying in call.</div>
                </div>
              </button>
              <button
                onClick={() => {
                  setShowActivityModal(false);
                  setActiveView('browser');
                }}
                className="p-3 rounded-2xl bg-[#0A0A0D] hover:bg-[#16161B] border border-[#222229] hover:border-[#FF5A1F] flex items-center gap-3 text-left transition-colors"
              >
                <Globe size={18} className="text-[#FF5A1F] shrink-0" />
                <div>
                  <div className="font-bold text-[#FFFFFF]">Watch Together / Shared Browser</div>
                  <div className="text-[11px] text-[#8A8A98]">Browse search results & shared team tabs together.</div>
                </div>
              </button>
              <button
                onClick={() => {
                  playSoundCue('chime');
                  setShowActivityModal(false);
                  setActiveView('browser');
                }}
                className="p-3 rounded-2xl bg-[#0A0A0D] hover:bg-[#16161B] border border-[#222229] hover:border-[#FF5A1F] flex items-center gap-3 text-left transition-colors"
              >
                <Code size={18} className="text-[#FF5A1F] shrink-0" />
                <div>
                  <div className="font-bold text-[#FFFFFF]">Open Vector Board / Code Sandbox</div>
                  <div className="text-[11px] text-[#8A8A98]">Diagram system architecture or run code live on call.</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
