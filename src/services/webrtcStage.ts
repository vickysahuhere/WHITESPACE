/**
 * Studio WebRTC Stage Service
 * Features:
 * 1. 510 kbps Full-Band Stereo Opus SDP Override (maxaveragebitrate=510000;stereo=1;sprop-stereo=1;cbr=1)
 * 2. High-Bitrate Video SDP & RTCRtpSender Encoding Override (240p -> 2K @ 60fps)
 * 3. Explicit Camera Device Enumeration & Hot-Swap Selection
 * 4. Specific Screen / Window / Whole-Screen Capture (Electron desktopCapturer + Web getDisplayMedia)
 * 5. Real P2P WebRTC Signaling via BroadcastChannel ('whitespace_webrtc_stage_v1') + Supabase Realtime Hook
 */

import { stageRelay, RelayStatus } from './stageRelay';
import { appwriteSync } from './appwriteSync';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ],
  iceCandidatePoolSize: 4
};

export interface StagePeer {
  id: string;
  sessionId?: string;
  name: string;
  badge: string;
  role: string;
  isConnected?: boolean;
  isAudioActive: boolean;
  isVideoActive: boolean;
  isScreenSharing: boolean;
  isDeafened?: boolean;
  stream?: MediaStream;
  audioStream?: MediaStream;
  cameraStream?: MediaStream;
  screenStream?: MediaStream;
  screenLabel?: string;
}

export interface DesktopCaptureSource {
  id: string;
  name: string;
  displayId: string;
  isScreen: boolean;
  thumbnail: string;
  appIcon: string;
}

export interface StageChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderBadge: string;
  text: string;
  timestamp: string;
}

export interface StreamSettingsInfo {
  width: number;
  height: number;
  frameRate: number;
  label: string;
}

export type StageQualityPreset = '240p' | '360p' | '720p' | '1080p' | '2k';

export interface QualityConfig {
  id: StageQualityPreset;
  label: string;
  width: number;
  height: number;
  fps: number;
  bitrateKbps: number;
  description: string;
}

export const STAGE_QUALITY_PRESETS: Record<StageQualityPreset, QualityConfig> = {
  '240p': {
    id: '240p',
    label: '240p',
    width: 426,
    height: 240,
    fps: 15,
    bitrateKbps: 400,
    description: 'Low Bandwidth (Data Saver)'
  },
  '360p': {
    id: '360p',
    label: '360p',
    width: 640,
    height: 360,
    fps: 30,
    bitrateKbps: 800,
    description: 'Standard Definition (30fps)'
  },
  '720p': {
    id: '720p',
    label: '720p HD',
    width: 1280,
    height: 720,
    fps: 30,
    bitrateKbps: 2500,
    description: 'High Definition (720p @ 30fps)'
  },
  '1080p': {
    id: '1080p',
    label: '1080p FHD',
    width: 1920,
    height: 1080,
    fps: 60,
    bitrateKbps: 6000,
    description: 'Full HD Studio (1080p @ 60fps)'
  },
  '2k': {
    id: '2k',
    label: '2K QHD',
    width: 2560,
    height: 1440,
    fps: 60,
    bitrateKbps: 12000,
    description: 'Ultra 2K Resolution (1440p @ 60fps)'
  }
};

export interface ChannelOccupant {
  memberId: string;
  name: string;
  badge: string;
  channelId: string;
  channelName?: string;
  spaceId: string;
  isAudioActive: boolean;
  isVideoActive: boolean;
  isScreenSharing: boolean;
  isDeafened?: boolean;
}

export type StageEventCallback = (
  peers: StagePeer[],
  screenStream: MediaStream | null,
  cameraStream: MediaStream | null
) => void;

export type StageChatCallback = (messages: StageChatMessage[]) => void;
export type ChannelPresenceCallback = (occupantsByChannel: Record<string, ChannelOccupant[]>) => void;
export type StageAdminEventCallback = (action: 'mute' | 'kick', byName: string) => void;

export class WebRTCStageService {
  private static instance: WebRTCStageService;

  private broadcastChannel: BroadcastChannel | null = null;
  private externalSignalingSend: ((msg: any) => void) | null = null;
  private peerConnections: Map<string, RTCPeerConnection> = new Map();
  private pendingIceCandidates: Map<string, RTCIceCandidateInit[]> = new Map();
  private remoteStreams: Map<string, MediaStream> = new Map();
  private remoteAudioStreams: Map<string, MediaStream> = new Map();
  private remoteCameraStreams: Map<string, MediaStream> = new Map();
  private remoteScreenStreams: Map<string, MediaStream> = new Map();
  private observedPeerStreams: Map<string, Map<string, MediaStream>> = new Map();
  private connectedPeerMeta: Map<string, {
    id: string;
    sessionId?: string;
    name: string;
    badge: string;
    channelId?: string;
    lastSeen: number;
    isAudioActive: boolean;
    isVideoActive: boolean;
    isScreenSharing: boolean;
    isDeafened?: boolean;
    audioStreamId?: string | null;
    cameraStreamId?: string | null;
    screenStreamId?: string | null;
    screenLabel?: string | null;
  }> = new Map();
  private screenStream: MediaStream | null = null;
  private cameraStream: MediaStream | null = null;
  private localAudioStream: MediaStream | null = null;
  private localDeafened: boolean = false;
  private selectedCameraId: string = '';
  private sessionId: string = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  private currentMemberId: string = 'user_vicky';
  private currentMemberName: string = 'Vicky Sahu';
  private currentMemberBadge: string = 'VS';
  private currentSpaceId: string = 'wc-core';
  private currentChannelId: string = 'vc-general-wc-core';
  private currentChannelName: string = 'General';
  private isConnected: boolean = false;
  private activeQuality: StageQualityPreset = '1080p';
  private lastError: string | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private listeners: Set<StageEventCallback> = new Set();
  private chatListeners: Set<StageChatCallback> = new Set();
  private presenceListeners: Set<ChannelPresenceCallback> = new Set();
  private adminListeners: Set<StageAdminEventCallback> = new Set();
  private relayStatusUnsub: (() => void) | null = null;
  private channelOccupants: Map<string, Map<string, ChannelOccupant>> = new Map();
  private stageChatMessages: StageChatMessage[] = [];

  private constructor() {
    this.initBroadcastChannel();
    this.relayStatusUnsub = stageRelay.subscribeStatus((status) => {
      if (status === 'connected' && this.isConnected) {
        setTimeout(() => this.rebroadcastPresence(), 150);
      }
      this.notifyPeers();
    });
  }

  public getSessionId(): string {
    return this.sessionId;
  }

  public getRelayStatus(): RelayStatus {
    return stageRelay.getStatus();
  }

  public subscribeRelayStatus(cb: (status: RelayStatus) => void): () => void {
    return stageRelay.subscribeStatus(cb);
  }

  public static getInstance(): WebRTCStageService {
    if (!WebRTCStageService.instance) {
      WebRTCStageService.instance = new WebRTCStageService();
    }
    return WebRTCStageService.instance;
  }

  public mutateOpusSDP(sdp: string, bitrate: number = 510000): string {
    const lines = sdp.split('\r\n');
    let opusPayloadType: string | null = null;

    for (const line of lines) {
      const match = line.match(/^a=rtpmap:(\d+)\s+opus\/48000\/2/i);
      if (match) {
        opusPayloadType = match[1];
        break;
      }
    }

    if (!opusPayloadType) return sdp;

    const opusParams = `maxaveragebitrate=${bitrate};stereo=1;sprop-stereo=1;cbr=1;useinbandfec=1`;
    let fmtpFound = false;

    const modifiedLines = lines.map(line => {
      if (line.startsWith(`a=fmtp:${opusPayloadType} `)) {
        fmtpFound = true;
        return `${line};${opusParams}`;
      }
      return line;
    });

    if (!fmtpFound) {
      const idx = modifiedLines.findIndex(l => l.startsWith(`a=rtpmap:${opusPayloadType} `));
      if (idx !== -1) {
        modifiedLines.splice(idx + 1, 0, `a=fmtp:${opusPayloadType} ${opusParams}`);
      }
    }

    return modifiedLines.join('\r\n');
  }

  public mutateVideoSDP(sdp: string, bitrateKbps: number = 25000): string {
    const lines = sdp.split('\r\n');
    let inVideoSection = false;
    let bLineAdded = false;

    const modified = lines.map(line => {
      if (line.startsWith('m=video ')) {
        inVideoSection = true;
        return line;
      }
      if (inVideoSection && line.startsWith('m=')) {
        inVideoSection = false;
      }
      if (inVideoSection && !bLineAdded && (line.startsWith('c=') || line.startsWith('a='))) {
        bLineAdded = true;
        return `b=AS:${bitrateKbps}\r\n${line}`;
      }
      return line;
    });

    return modified.join('\r\n');
  }

  private initBroadcastChannel() {
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        this.broadcastChannel = new BroadcastChannel('whitespace_webrtc_stage_v1');
        this.broadcastChannel.onmessage = (e) => this.handleIncomingSignaling(e.data);
      }
    } catch (e) {
      console.warn('BroadcastChannel signaling unavailable:', e);
    }
  }

  public attachExternalSignaling(sender: ((msg: any) => void) | null): void {
    this.externalSignalingSend = sender;
  }

  private sendSignal(msg: any): void {
    const envelope = {
      ...msg,
      from: this.currentMemberId,
      fromSession: this.sessionId,
      fromName: this.currentMemberName,
      fromBadge: this.currentMemberBadge,
      spaceId: this.currentSpaceId,
      channelId: this.currentChannelId,
      channelName: this.currentChannelName,
      timestamp: Date.now()
    };
    this.broadcastChannel?.postMessage(envelope);
    void stageRelay.publish(envelope);
    appwriteSync.publishStageSignal(this.currentSpaceId, envelope);
    if (this.externalSignalingSend) {
      try {
        this.externalSignalingSend(envelope);
      } catch {
        // ignore
      }
    }
  }

  private getPeerKey(msg: any): string {
    if (!msg) return '';
    if (msg.fromSession) {
      return msg.from === this.currentMemberId
        ? `${msg.from}#${String(msg.fromSession).slice(-5)}`
        : msg.from;
    }
    return msg.from;
  }

  private async flushPendingIce(peerKey: string, pc: RTCPeerConnection): Promise<void> {
    const queue = this.pendingIceCandidates.get(peerKey);
    if (!queue || queue.length === 0 || !pc.remoteDescription) return;
    this.pendingIceCandidates.delete(peerKey);
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore invalid candidate
      }
    }
  }

  public async handleIncomingSignaling(msg: any): Promise<void> {
    if (!msg || msg.spaceId !== this.currentSpaceId) {
      return;
    }
    // Filter own messages cleanly by per-tab sessionId (fallback to memberId for synthetic payloads)
    if (msg.fromSession ? msg.fromSession === this.sessionId : msg.from === this.currentMemberId) {
      return;
    }

    const peerKey = this.getPeerKey(msg);
    if (!peerKey) return;

    const msgChannel = msg.channelId || `vc-general-${this.currentSpaceId}`;

    // Always track cross-channel occupants for sidebar voice room indicators
    if (msg.type === 'STAGE_PEER_JOIN' || msg.type === 'STAGE_STATE_SYNC') {
      for (const [chId, map] of this.channelOccupants.entries()) {
        if (chId !== msgChannel && map.has(peerKey)) {
          map.delete(peerKey);
        }
      }
      if (!this.channelOccupants.has(msgChannel)) {
        this.channelOccupants.set(msgChannel, new Map());
      }
      this.channelOccupants.get(msgChannel)!.set(peerKey, {
        memberId: peerKey,
        name: msg.fromName || msg.from,
        badge: msg.fromBadge || 'TM',
        channelId: msgChannel,
        channelName: msg.channelName,
        spaceId: msg.spaceId,
        isAudioActive: !!msg.isAudioActive,
        isVideoActive: !!msg.isVideoActive,
        isScreenSharing: !!msg.isScreenSharing,
        isDeafened: !!msg.isDeafened
      });
      this.notifyChannelPresence();
    } else if (msg.type === 'STAGE_PEER_LEAVE') {
      for (const map of this.channelOccupants.values()) {
        map.delete(peerKey);
      }
      this.notifyChannelPresence();
    }

    if (msg.type === 'STAGE_ADMIN_ACTION') {
      const fromIsTrustedAdmin = msg.from === 'user_vicky' || msg.fromAdmin === true;
      const targetsMe =
        (msg.targetSession && msg.targetSession === this.sessionId) ||
        (!msg.targetSession && msg.target === this.currentMemberId);
      if (fromIsTrustedAdmin && targetsMe && (msg.action === 'mute' || msg.action === 'kick')) {
        this.adminListeners.forEach(cb => cb(msg.action, msg.fromName || 'Admin'));
      }
      return;
    }

    // Only establish/maintain media & room state for the currently joined channel
    if (msgChannel !== this.currentChannelId) {
      if (this.connectedPeerMeta.has(peerKey)) {
        this.cleanupPeer(peerKey);
        this.notifyPeers();
      }
      return;
    }

    switch (msg.type) {
      case 'STAGE_PEER_JOIN':
      case 'STAGE_STATE_SYNC': {
        const wasKnown = this.connectedPeerMeta.has(peerKey);
        this.connectedPeerMeta.set(peerKey, {
          id: peerKey,
          sessionId: msg.fromSession,
          name: msg.fromName || msg.from,
          badge: msg.fromBadge || 'TM',
          channelId: msgChannel,
          lastSeen: Date.now(),
          isAudioActive: !!msg.isAudioActive,
          isVideoActive: !!msg.isVideoActive,
          isScreenSharing: !!msg.isScreenSharing,
          isDeafened: !!msg.isDeafened,
          audioStreamId: msg.audioStreamId || null,
          cameraStreamId: msg.cameraStreamId || null,
          screenStreamId: msg.screenStreamId || null,
          screenLabel: msg.screenLabel || null
        });
        this.reclassifyPeerStreams(peerKey);
        if (this.isConnected) {
          const remoteOrderId = msg.fromSession || peerKey;
          const shouldOffer = this.sessionId < remoteOrderId;
          if (msg.type === 'STAGE_PEER_JOIN') {
            this.broadcastStateSync();
          }
          if ((!wasKnown || !this.peerConnections.has(peerKey)) && shouldOffer) {
            await this.initiatePeerOffer(peerKey);
          }
        }
        this.notifyPeers();
        break;
      }

      case 'STAGE_PEER_LEAVE': {
        this.cleanupPeer(peerKey);
        this.notifyPeers();
        break;
      }

      case 'WEBRTC_OFFER': {
        if (msg.targetSession && msg.targetSession !== this.sessionId) return;
        if (!msg.targetSession && msg.target && msg.target !== this.currentMemberId && msg.target !== peerKey) return;
        const pc = this.getOrCreatePeerConnection(peerKey, msg.fromSession);
        try {
          if (pc.signalingState !== 'stable') {
            await pc.setLocalDescription({ type: 'rollback' } as any).catch(() => {});
          }
          await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: msg.sdp }));
          await this.flushPendingIce(peerKey, pc);
          const answer = await pc.createAnswer();
          const cfg = STAGE_QUALITY_PRESETS[this.activeQuality];
          const mutated = this.mutateVideoSDP(this.mutateOpusSDP(answer.sdp || ''), cfg.bitrateKbps);
          await pc.setLocalDescription({ type: 'answer', sdp: mutated });
          this.sendSignal({
            type: 'WEBRTC_ANSWER',
            target: msg.from,
            targetSession: msg.fromSession,
            sdp: mutated
          });
        } catch (err) {
          console.warn('Failed handling WebRTC offer:', err);
        }
        break;
      }

      case 'WEBRTC_ANSWER': {
        if (msg.targetSession && msg.targetSession !== this.sessionId) return;
        if (!msg.targetSession && msg.target && msg.target !== this.currentMemberId && msg.target !== peerKey) return;
        const pc = this.peerConnections.get(peerKey);
        if (pc && pc.signalingState === 'have-local-offer') {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: msg.sdp }));
            await this.flushPendingIce(peerKey, pc);
          } catch (err) {
            console.warn('Failed setting WebRTC answer:', err);
          }
        }
        break;
      }

      case 'WEBRTC_ICE': {
        if (msg.targetSession && msg.targetSession !== this.sessionId) return;
        if (!msg.targetSession && msg.target && msg.target !== this.currentMemberId && msg.target !== peerKey) return;
        const pc = this.getOrCreatePeerConnection(peerKey, msg.fromSession);
        if (msg.candidate) {
          if (pc.remoteDescription && pc.remoteDescription.type) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
            } catch {
              // ignore stale candidate
            }
          } else {
            const list = this.pendingIceCandidates.get(peerKey) || [];
            if (list.length < 64) {
              list.push(msg.candidate);
              this.pendingIceCandidates.set(peerKey, list);
            }
          }
        }
        break;
      }

      case 'STAGE_CHAT': {
        if (msg.chatMessage) {
          this.stageChatMessages = [...this.stageChatMessages.slice(-99), msg.chatMessage];
          this.notifyChat();
        }
        break;
      }
    }
  }

  private cleanupPeer(peerKey: string): void {
    this.connectedPeerMeta.delete(peerKey);
    this.pendingIceCandidates.delete(peerKey);
    this.peerConnections.get(peerKey)?.close();
    this.peerConnections.delete(peerKey);
    this.remoteStreams.delete(peerKey);
    this.remoteAudioStreams.delete(peerKey);
    this.remoteCameraStreams.delete(peerKey);
    this.remoteScreenStreams.delete(peerKey);
    this.observedPeerStreams.delete(peerKey);
  }

  private reclassifyPeerStreams(remotePeerId: string): void {
    const meta = this.connectedPeerMeta.get(remotePeerId);
    const streamsMap = this.observedPeerStreams.get(remotePeerId);
    if (!streamsMap) return;

    this.remoteAudioStreams.delete(remotePeerId);
    this.remoteCameraStreams.delete(remotePeerId);
    this.remoteScreenStreams.delete(remotePeerId);

    for (const [streamId, stream] of streamsMap.entries()) {
      const liveVideoTracks = stream.getVideoTracks().filter(t => t.readyState === 'live');
      const liveAudioTracks = stream.getAudioTracks().filter(t => t.readyState === 'live');

      if (meta?.screenStreamId && streamId === meta.screenStreamId && liveVideoTracks.length > 0) {
        this.remoteScreenStreams.set(remotePeerId, stream);
      } else if (meta?.cameraStreamId && streamId === meta.cameraStreamId && liveVideoTracks.length > 0) {
        this.remoteCameraStreams.set(remotePeerId, stream);
      } else if (meta?.audioStreamId && streamId === meta.audioStreamId && liveAudioTracks.length > 0) {
        this.remoteAudioStreams.set(remotePeerId, stream);
      } else {
        if (liveAudioTracks.length > 0 && !this.remoteAudioStreams.has(remotePeerId)) {
          this.remoteAudioStreams.set(remotePeerId, stream);
        }
        if (liveVideoTracks.length > 0) {
          if (meta?.isScreenSharing && !meta?.isVideoActive && !this.remoteScreenStreams.has(remotePeerId)) {
            this.remoteScreenStreams.set(remotePeerId, stream);
          } else if (!this.remoteCameraStreams.has(remotePeerId)) {
            this.remoteCameraStreams.set(remotePeerId, stream);
          } else if (!this.remoteScreenStreams.has(remotePeerId)) {
            this.remoteScreenStreams.set(remotePeerId, stream);
          }
        }
      }
    }

    const preferredStream =
      this.remoteScreenStreams.get(remotePeerId) ||
      this.remoteCameraStreams.get(remotePeerId) ||
      this.remoteAudioStreams.get(remotePeerId);
    if (preferredStream) {
      this.remoteStreams.set(remotePeerId, preferredStream);
    } else {
      this.remoteStreams.delete(remotePeerId);
    }
  }

  private getOrCreatePeerConnection(remotePeerId: string, remoteSessionId?: string): RTCPeerConnection {
    const existing = this.peerConnections.get(remotePeerId);
    if (existing && existing.connectionState !== 'closed') return existing;

    const pc = new RTCPeerConnection(RTC_CONFIG);

    if (this.localAudioStream) {
      this.localAudioStream.getTracks().forEach(track => pc.addTrack(track, this.localAudioStream!));
    }
    if (this.cameraStream) {
      this.cameraStream.getTracks().forEach(track => pc.addTrack(track, this.cameraStream!));
    }
    if (this.screenStream) {
      this.screenStream.getTracks().forEach(track => pc.addTrack(track, this.screenStream!));
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.sendSignal({
          type: 'WEBRTC_ICE',
          target: remotePeerId,
          targetSession: remoteSessionId,
          candidate: e.candidate.toJSON()
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        const meta = this.connectedPeerMeta.get(remotePeerId);
        const orderId = meta?.sessionId || remotePeerId;
        if (this.sessionId < orderId) {
          void this.initiatePeerOffer(remotePeerId, true);
        }
      }
    };

    pc.ontrack = (e) => {
      const stream = e.streams?.[0] || new MediaStream([e.track]);
      if (!this.observedPeerStreams.has(remotePeerId)) {
        this.observedPeerStreams.set(remotePeerId, new Map());
      }
      this.observedPeerStreams.get(remotePeerId)!.set(stream.id, stream);

      e.track.onended = () => {
        this.reclassifyPeerStreams(remotePeerId);
        this.notifyPeers();
      };

      this.reclassifyPeerStreams(remotePeerId);
      this.notifyPeers();
    };

    this.peerConnections.set(remotePeerId, pc);
    return pc;
  }

  private async syncLocalTracksToAllPeers(): Promise<void> {
    if (this.peerConnections.size === 0) return;

    const activeStreams = [this.localAudioStream, this.cameraStream, this.screenStream].filter(
      (s): s is MediaStream => !!s
    );
    const desiredTrackPairs: { track: MediaStreamTrack; stream: MediaStream }[] = [];
    for (const s of activeStreams) {
      for (const t of s.getTracks()) {
        if (t.readyState === 'live') {
          desiredTrackPairs.push({ track: t, stream: s });
        }
      }
    }

    const cfg = STAGE_QUALITY_PRESETS[this.activeQuality];

    for (const [peerId, pc] of this.peerConnections.entries()) {
      let changed = false;
      const senders = pc.getSenders();

      for (const sender of senders) {
        if (sender.track && !desiredTrackPairs.some(p => p.track.id === sender.track?.id)) {
          try {
            pc.removeTrack(sender);
            changed = true;
          } catch {
            // ignore
          }
        }
      }

      for (const pair of desiredTrackPairs) {
        if (!senders.some(s => s.track?.id === pair.track.id)) {
          const sender = pc.addTrack(pair.track, pair.stream);
          changed = true;
          if (pair.track.kind === 'video') {
            try {
              const params = sender.getParameters();
              if (!params.encodings || params.encodings.length === 0) {
                params.encodings = [{}];
              }
              params.encodings[0].maxBitrate = cfg.bitrateKbps * 1000;
              params.encodings[0].maxFramerate = cfg.fps;
              await sender.setParameters(params);
            } catch {
              // ignore bitrate lock
            }
          }
        }
      }

      if (changed) {
        await this.initiatePeerOffer(peerId);
      }
    }
  }

  private async initiatePeerOffer(remotePeerId: string, iceRestart: boolean = false): Promise<void> {
    try {
      const meta = this.connectedPeerMeta.get(remotePeerId);
      const pc = this.getOrCreatePeerConnection(remotePeerId, meta?.sessionId);
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
        iceRestart
      });
      const cfg = STAGE_QUALITY_PRESETS[this.activeQuality];
      const mutated = this.mutateVideoSDP(this.mutateOpusSDP(offer.sdp || ''), cfg.bitrateKbps);
      await pc.setLocalDescription({ type: 'offer', sdp: mutated });
      this.sendSignal({
        type: 'WEBRTC_OFFER',
        target: remotePeerId,
        targetSession: meta?.sessionId,
        sdp: mutated
      });
    } catch (err) {
      console.warn('P2P offer creation failed:', err);
    }
  }

  private broadcastStateSync(): void {
    const screenLabel = this.screenStream?.getVideoTracks()?.[0]?.label || null;
    this.sendSignal({
      type: 'STAGE_STATE_SYNC',
      isAudioActive: !!this.localAudioStream,
      isVideoActive: !!this.cameraStream,
      isScreenSharing: !!this.screenStream,
      isDeafened: this.localDeafened,
      audioStreamId: this.localAudioStream?.id || null,
      cameraStreamId: this.cameraStream?.id || null,
      screenStreamId: this.screenStream?.id || null,
      screenLabel
    });
    this.notifyChannelPresence();
  }

  public rebroadcastPresence(): void {
    if (!this.isConnected) return;
    const screenLabel = this.screenStream?.getVideoTracks()?.[0]?.label || null;
    this.sendSignal({
      type: 'STAGE_PEER_JOIN',
      isAudioActive: !!this.localAudioStream,
      isVideoActive: !!this.cameraStream,
      isScreenSharing: !!this.screenStream,
      isDeafened: this.localDeafened,
      audioStreamId: this.localAudioStream?.id || null,
      cameraStreamId: this.cameraStream?.id || null,
      screenStreamId: this.screenStream?.id || null,
      screenLabel
    });
    this.notifyChannelPresence();
  }

  public connect(
    memberId: string,
    spaceId: string,
    audioStream?: MediaStream | null,
    memberName?: string,
    memberBadge?: string,
    channelId?: string,
    channelName?: string
  ): void {
    const targetChannel = channelId || `vc-general-${spaceId}`;
    const sameIdentityAndRoom =
      this.isConnected &&
      this.currentMemberId === memberId &&
      this.currentSpaceId === spaceId &&
      this.currentChannelId === targetChannel;

    const identityChanged = this.isConnected && this.currentMemberId !== memberId;
    const roomChanged =
      this.isConnected &&
      (this.currentSpaceId !== spaceId || this.currentChannelId !== targetChannel || identityChanged);

    if (roomChanged) {
      this.sendSignal({ type: 'STAGE_PEER_LEAVE' });
      this.peerConnections.forEach(pc => pc.close());
      this.peerConnections.clear();
      this.pendingIceCandidates.clear();
      this.remoteStreams.clear();
      this.remoteAudioStreams.clear();
      this.remoteCameraStreams.clear();
      this.remoteScreenStreams.clear();
      this.observedPeerStreams.clear();
      this.connectedPeerMeta.clear();
      if (this.currentSpaceId !== spaceId || this.currentChannelId !== targetChannel) {
        this.stageChatMessages = [];
        this.notifyChat();
      }
    }

    this.currentMemberId = memberId;
    this.currentSpaceId = spaceId;
    this.currentChannelId = targetChannel;
    if (channelName) this.currentChannelName = channelName;
    if (memberName) this.currentMemberName = memberName;
    if (memberBadge) this.currentMemberBadge = memberBadge;
    if (audioStream !== undefined) {
      this.localAudioStream = audioStream || null;
    }
    this.isConnected = true;

    // Connect both E2EE WebSocket relay (works immediately everywhere) and Appwrite Realtime if configured
    const relaySeed = `${appwriteSync.getProjectId() || 'wc-public'}:${spaceId}`;
    void stageRelay.connect(relaySeed, (msg) => {
      void this.handleIncomingSignaling(msg);
    });
    if (appwriteSync.isConfigured()) {
      appwriteSync.connectStageSignaling(spaceId, (msg) => {
        void this.handleIncomingSignaling(msg);
      });
    }

    if (!this.heartbeatTimer) {
      this.heartbeatTimer = setInterval(() => {
        if (!this.isConnected) return;
        const now = Date.now();
        let removedStale = false;
        for (const [peerKey, meta] of this.connectedPeerMeta.entries()) {
          const pc = this.peerConnections.get(peerKey);
          const mediaLive = pc && (pc.connectionState === 'connected' || pc.connectionState === 'connecting');
          if (!mediaLive && now - meta.lastSeen > 35000) {
            this.cleanupPeer(peerKey);
            removedStale = true;
          }
        }
        if (removedStale) {
          this.notifyPeers();
        }
        this.broadcastStateSync();
      }, 8000);
    }

    if (sameIdentityAndRoom) {
      this.broadcastStateSync();
      void this.syncLocalTracksToAllPeers();
      this.notifyPeers();
      this.notifyChannelPresence();
      return;
    }

    this.rebroadcastPresence();
    setTimeout(() => {
      if (this.isConnected) this.rebroadcastPresence();
    }, 1200);
    this.notifyPeers();
    this.notifyChannelPresence();
  }

  public setLocalDeafened(deafened: boolean): void {
    this.localDeafened = deafened;
    this.broadcastStateSync();
    this.notifyPeers();
  }

  public setLocalAudioStream(audioStream: MediaStream | null): void {
    this.localAudioStream = audioStream;
    this.broadcastStateSync();
    void this.syncLocalTracksToAllPeers();
    this.notifyPeers();
  }

  public getIsConnected(): boolean {
    return this.isConnected;
  }

  public getCurrentChannelId(): string {
    return this.currentChannelId;
  }

  public disconnect(): void {
    this.isConnected = false;
    this.sendSignal({ type: 'STAGE_PEER_LEAVE' });

    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    if (this.screenStream) {
      this.screenStream.getTracks().forEach(t => t.stop());
      this.screenStream = null;
    }

    if (this.cameraStream) {
      this.cameraStream.getTracks().forEach(t => t.stop());
      this.cameraStream = null;
    }

    this.peerConnections.forEach(pc => pc.close());
    this.peerConnections.clear();
    this.pendingIceCandidates.clear();
    this.remoteStreams.clear();
    this.remoteAudioStreams.clear();
    this.remoteCameraStreams.clear();
    this.remoteScreenStreams.clear();
    this.observedPeerStreams.clear();
    this.connectedPeerMeta.clear();
    stageRelay.disconnect();
    appwriteSync.disconnectStageSignaling();
    this.notifyPeers();
    this.notifyChannelPresence();
  }

  public getLastError(): string | null {
    return this.lastError;
  }

  public clearError(): void {
    this.lastError = null;
  }

  /**
   * Enumerates available video camera devices.
   */
  public async getCameraDevices(): Promise<MediaDeviceInfo[]> {
    try {
      if (navigator.mediaDevices?.enumerateDevices) {
        const all = await navigator.mediaDevices.enumerateDevices();
        return all.filter(d => d.kind === 'videoinput');
      }
    } catch (err) {
      console.warn('Unable to enumerate cameras:', err);
    }
    return [];
  }

  public getSelectedCameraId(): string {
    return this.selectedCameraId;
  }

  public async setSelectedCameraId(deviceId: string): Promise<void> {
    this.selectedCameraId = deviceId;
    if (this.cameraStream) {
      this.stopCamera();
      await this.startCamera(this.activeQuality, deviceId);
    }
  }

  public getQualityPreset(): StageQualityPreset {
    return this.activeQuality;
  }

  /**
   * Applies quality preset (240p - 2K) dynamically to active camera, screen share, and RTCRtpSenders.
   */
  public async setQualityPreset(preset: StageQualityPreset): Promise<void> {
    this.activeQuality = preset;
    const cfg = STAGE_QUALITY_PRESETS[preset];

    const applyToStream = async (stream: MediaStream | null, isCamera: boolean) => {
      if (!stream) return;
      const track = stream.getVideoTracks()[0];
      if (!track) return;
      try {
        await track.applyConstraints({
          width: { ideal: cfg.width },
          height: { ideal: cfg.height },
          frameRate: { ideal: cfg.fps, max: cfg.fps }
        });
      } catch {
        if (isCamera) {
          this.stopCamera();
          await this.startCamera(preset, this.selectedCameraId || undefined);
        }
      }
    };

    await applyToStream(this.cameraStream, true);
    await applyToStream(this.screenStream, false);

    // Enforce bitrate & framerate on active WebRTC senders
    for (const pc of this.peerConnections.values()) {
      for (const sender of pc.getSenders()) {
        if (sender.track?.kind === 'video') {
          try {
            const params = sender.getParameters();
            if (!params.encodings || params.encodings.length === 0) {
              params.encodings = [{}];
            }
            params.encodings[0].maxBitrate = cfg.bitrateKbps * 1000;
            params.encodings[0].maxFramerate = cfg.fps;
            await sender.setParameters(params);
          } catch {
            // Browser may lock sender parameters in some contexts
          }
        }
      }
    }

    this.notifyPeers();
  }

  public getStreamSettings(stream: MediaStream | null): StreamSettingsInfo | null {
    if (!stream) return null;
    const track = stream.getVideoTracks()[0];
    if (!track) return null;
    const s = track.getSettings();
    const cfg = STAGE_QUALITY_PRESETS[this.activeQuality];
    return {
      width: s.width || cfg.width,
      height: s.height || cfg.height,
      frameRate: Math.round(s.frameRate || cfg.fps),
      label: track.label || 'Video Stream'
    };
  }

  /**
   * Start webcam video with explicitly selected camera device (or first available) & quality preset.
   */
  public async startCamera(preset?: StageQualityPreset, deviceId?: string): Promise<MediaStream | null> {
    const q = preset || this.activeQuality;
    this.activeQuality = q;
    const cfg = STAGE_QUALITY_PRESETS[q];
    const targetDeviceId = deviceId ?? this.selectedCameraId;
    this.lastError = null;

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera API not supported on this browser/runtime.');
      }

      const videoConstraints: MediaTrackConstraints = {
        width: { ideal: cfg.width },
        height: { ideal: cfg.height },
        frameRate: { ideal: cfg.fps, max: cfg.fps }
      };

      if (targetDeviceId) {
        videoConstraints.deviceId = { exact: targetDeviceId };
      }

      try {
        this.cameraStream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false
        });
      } catch {
        // Retry without strict fps/resolution if hardware doesn't support 2K/60fps
        const fallbackConstraints: MediaTrackConstraints = targetDeviceId
          ? { deviceId: { exact: targetDeviceId } }
          : { width: { ideal: 1280 }, height: { ideal: 720 } };
        this.cameraStream = await navigator.mediaDevices.getUserMedia({
          video: fallbackConstraints,
          audio: false
        });
      }

      const track = this.cameraStream.getVideoTracks()[0];
      if (track) {
        const usedId = track.getSettings().deviceId;
        if (usedId) this.selectedCameraId = usedId;
        track.onended = () => this.stopCamera();
      }

      this.broadcastStateSync();
      void this.syncLocalTracksToAllPeers();
      this.notifyPeers();
      return this.cameraStream;
    } catch (err: any) {
      this.lastError = err?.message || 'Camera access failed or no webcam detected.';
      console.warn('Camera video access error:', err);
      this.notifyPeers();
      return null;
    }
  }

  public stopCamera(): void {
    if (this.cameraStream) {
      this.cameraStream.getTracks().forEach(t => t.stop());
      this.cameraStream = null;
    }
    this.broadcastStateSync();
    void this.syncLocalTracksToAllPeers();
    this.notifyPeers();
  }

  public getCameraStream(): MediaStream | null {
    return this.cameraStream;
  }

  /**
   * Lists available Screens & Windows when running inside Electron Desktop.
   */
  public async getDesktopSources(): Promise<DesktopCaptureSource[]> {
    const desktopApi = (window as any).whiteCollarsDesktop;
    if (desktopApi?.getDesktopSources) {
      try {
        return await desktopApi.getDesktopSources();
      } catch (err) {
        console.warn('Failed retrieving Electron desktop sources:', err);
      }
    }
    return [];
  }

  public isElectronDesktop(): boolean {
    return !!(window as any).whiteCollarsDesktop?.getDesktopSources;
  }

  /**
   * Captures a specific Electron screen or application window by desktopCapturer sourceId.
   */
  public async startScreenShareWithSource(
    sourceId: string,
    preset?: StageQualityPreset,
    includeAudio: boolean = false
  ): Promise<MediaStream | null> {
    const q = preset || this.activeQuality;
    this.activeQuality = q;
    const cfg = STAGE_QUALITY_PRESETS[q];
    this.lastError = null;

    if (this.screenStream) {
      this.stopScreenShare();
    }

    const videoMandatory = {
      chromeMediaSource: 'desktop',
      chromeMediaSourceId: sourceId,
      minWidth: 320,
      maxWidth: cfg.width,
      minHeight: 240,
      maxHeight: cfg.height,
      maxFrameRate: cfg.fps
    };

    const requestLoopbackAudio = includeAudio && sourceId.startsWith('screen:');

    try {
      this.screenStream = await navigator.mediaDevices.getUserMedia({
        audio: requestLoopbackAudio ? ({ mandatory: { chromeMediaSource: 'desktop' } } as any) : false,
        video: { mandatory: videoMandatory } as any
      });
    } catch (errWithAudio) {
      // Retry video-only if desktop loopback audio isn't supported
      try {
        this.screenStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { mandatory: videoMandatory } as any
        });
      } catch (err: any) {
        this.lastError = err?.message || 'Unable to capture selected screen or window.';
        console.warn('Electron screen capture failed:', errWithAudio, err);
        this.notifyPeers();
        return null;
      }
    }

    const vTrack = this.screenStream.getVideoTracks()[0];
    if (vTrack) {
      vTrack.onended = () => this.stopScreenShare();
    }

    this.broadcastStateSync();
    void this.syncLocalTracksToAllPeers();
    this.notifyPeers();
    return this.screenStream;
  }

  /**
   * Starts screen share in Web browser (supporting whole monitor, specific window, or browser tab hints).
   */
  public async startScreenShare(
    preset?: StageQualityPreset,
    surfacePreference?: 'monitor' | 'window' | 'browser',
    includeAudio: boolean = true
  ): Promise<MediaStream | null> {
    const q = preset || this.activeQuality;
    this.activeQuality = q;
    const cfg = STAGE_QUALITY_PRESETS[q];
    this.lastError = null;

    if (this.screenStream) {
      this.stopScreenShare();
    }

    try {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new Error('Screen sharing is not supported in this browser.');
      }

      const videoOptions: any = {
        frameRate: { ideal: cfg.fps, max: cfg.fps },
        width: { ideal: cfg.width },
        height: { ideal: cfg.height }
      };
      if (surfacePreference) {
        videoOptions.displaySurface = surfacePreference;
      }

      try {
        this.screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: videoOptions,
          audio: includeAudio
        });
      } catch (firstErr: any) {
        if (firstErr?.name === 'AbortError' || firstErr?.name === 'NotAllowedError') {
          throw firstErr;
        }
        // Retry with audio: false in case system audio capture isn't supported
        this.screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: videoOptions,
          audio: false
        });
      }

      const vTrack = this.screenStream.getVideoTracks()[0];
      if (vTrack) {
        vTrack.onended = () => this.stopScreenShare();
      }

      this.broadcastStateSync();
      void this.syncLocalTracksToAllPeers();
      this.notifyPeers();
      return this.screenStream;
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        this.lastError = err?.message || 'Screen share cancelled or blocked by browser permissions.';
      }
      console.warn('Screen share cancelled or failed:', err);
      this.notifyPeers();
      return null;
    }
  }

  public stopScreenShare(): void {
    if (this.screenStream) {
      this.screenStream.getTracks().forEach(t => t.stop());
      this.screenStream = null;
    }
    this.broadcastStateSync();
    void this.syncLocalTracksToAllPeers();
    this.notifyPeers();
  }

  public getScreenStream(): MediaStream | null {
    return this.screenStream;
  }

  /**
   * Generates a Base64-encoded manual SDP Offer token for cross-machine pairing.
   */
  public async createOfferToken(): Promise<string> {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    if (this.localAudioStream) {
      this.localAudioStream.getTracks().forEach(track => pc.addTrack(track, this.localAudioStream!));
    }
    if (this.cameraStream) {
      this.cameraStream.getTracks().forEach(track => pc.addTrack(track, this.cameraStream!));
    }

    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: true
    });

    const cfg = STAGE_QUALITY_PRESETS[this.activeQuality];
    const mutatedSDP = this.mutateVideoSDP(this.mutateOpusSDP(offer.sdp || ''), cfg.bitrateKbps);
    await pc.setLocalDescription({ type: 'offer', sdp: mutatedSDP });

    this.peerConnections.set('manual_peer', pc);

    const payload = JSON.stringify({
      sdp: mutatedSDP,
      type: 'offer',
      memberId: this.currentMemberId,
      spaceId: this.currentSpaceId
    });

    return btoa(payload);
  }

  /**
   * Applies a Base64-encoded remote Offer or Answer token.
   */
  public async applyToken(tokenString: string): Promise<string | null> {
    try {
      const decoded = atob(tokenString.trim());
      const payload = JSON.parse(decoded);

      if (!payload.sdp || !payload.type) {
        throw new Error('Invalid token structure');
      }

      if (payload.type === 'offer') {
        const pc = new RTCPeerConnection({
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
        });

        if (this.localAudioStream) {
          this.localAudioStream.getTracks().forEach(track => pc.addTrack(track, this.localAudioStream!));
        }
        if (this.cameraStream) {
          this.cameraStream.getTracks().forEach(track => pc.addTrack(track, this.cameraStream!));
        }

        pc.ontrack = (e) => {
          const stream = e.streams?.[0] || new MediaStream([e.track]);
          this.remoteStreams.set(payload.memberId || 'manual_peer', stream);
          this.notifyPeers();
        };

        await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: payload.sdp }));
        const answer = await pc.createAnswer();
        const cfg = STAGE_QUALITY_PRESETS[this.activeQuality];
        const mutatedAnswer = this.mutateVideoSDP(this.mutateOpusSDP(answer.sdp || ''), cfg.bitrateKbps);
        await pc.setLocalDescription({ type: 'answer', sdp: mutatedAnswer });

        this.peerConnections.set(payload.memberId || 'manual_peer', pc);

        const answerPayload = JSON.stringify({
          sdp: mutatedAnswer,
          type: 'answer',
          memberId: this.currentMemberId,
          spaceId: this.currentSpaceId
        });

        return btoa(answerPayload);
      }

      if (payload.type === 'answer') {
        const pc = this.peerConnections.get('manual_peer');
        if (!pc) throw new Error('Generate an Offer Token first before applying an Answer Token.');
        await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: payload.sdp }));
        return null;
      }

      return null;
    } catch (err: any) {
      throw new Error(`SDP Token parsing failed: ${err.message}`);
    }
  }

  public sendStageChat(text: string): StageChatMessage {
    const msg: StageChatMessage = {
      id: `schat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: this.currentMemberId,
      senderName: this.currentMemberName,
      senderBadge: this.currentMemberBadge,
      text: text.trim(),
      timestamp: new Date().toISOString()
    };
    this.stageChatMessages = [...this.stageChatMessages.slice(-99), msg];
    this.sendSignal({ type: 'STAGE_CHAT', chatMessage: msg });
    this.notifyChat();
    return msg;
  }

  public getStageChatMessages(): StageChatMessage[] {
    return this.stageChatMessages;
  }

  public subscribeChat(callback: StageChatCallback): () => void {
    this.chatListeners.add(callback);
    callback(this.stageChatMessages);
    return () => this.chatListeners.delete(callback);
  }

  private notifyChat(): void {
    this.chatListeners.forEach(cb => cb(this.stageChatMessages));
  }

  public subscribe(callback: StageEventCallback): () => void {
    this.listeners.add(callback);
    this.notifyPeers();
    return () => this.listeners.delete(callback);
  }

  public subscribeChannelPresence(callback: ChannelPresenceCallback): () => void {
    this.presenceListeners.add(callback);
    callback(this.getOccupantsSnapshot());
    return () => this.presenceListeners.delete(callback);
  }

  public subscribeAdminEvents(callback: StageAdminEventCallback): () => void {
    this.adminListeners.add(callback);
    return () => this.adminListeners.delete(callback);
  }

  public sendAdminModeration(
    targetPeerId: string,
    targetSessionId: string | undefined,
    action: 'mute' | 'kick',
    isAdminSender: boolean
  ): void {
    if (!isAdminSender) return;
    this.sendSignal({
      type: 'STAGE_ADMIN_ACTION',
      action,
      target: targetPeerId,
      targetSession: targetSessionId,
      fromAdmin: true
    });
    if (action === 'kick') {
      this.cleanupPeer(targetPeerId);
      this.notifyPeers();
    }
  }

  public getOccupantsSnapshot(): Record<string, ChannelOccupant[]> {
    const out: Record<string, ChannelOccupant[]> = {};
    for (const [chId, map] of this.channelOccupants.entries()) {
      out[chId] = Array.from(map.values());
    }
    if (this.isConnected) {
      const list = out[this.currentChannelId] ? [...out[this.currentChannelId]] : [];
      if (!list.some(o => o.memberId === this.currentMemberId)) {
        list.unshift({
          memberId: this.currentMemberId,
          name: this.currentMemberName,
          badge: this.currentMemberBadge,
          channelId: this.currentChannelId,
          spaceId: this.currentSpaceId,
          isAudioActive: !!this.localAudioStream,
          isVideoActive: !!this.cameraStream,
          isScreenSharing: !!this.screenStream,
          isDeafened: this.localDeafened
        });
      }
      out[this.currentChannelId] = list;
    }
    return out;
  }

  private notifyChannelPresence(): void {
    const snap = this.getOccupantsSnapshot();
    this.presenceListeners.forEach(cb => cb(snap));
  }

  private notifyPeers(): void {
    const baseRoster: StagePeer[] = [
      {
        id: this.currentMemberId,
        sessionId: this.sessionId,
        name: this.currentMemberName,
        badge: this.currentMemberBadge,
        role: '',
        isConnected: true,
        isAudioActive: !!this.localAudioStream,
        isVideoActive: !!this.cameraStream,
        isScreenSharing: !!this.screenStream,
        isDeafened: this.localDeafened,
        stream: this.screenStream || undefined,
        audioStream: this.localAudioStream || undefined,
        cameraStream: this.cameraStream || undefined,
        screenStream: this.screenStream || undefined,
        screenLabel: this.screenStream?.getVideoTracks()?.[0]?.label || undefined
      }
    ];

    // Add every currently connected remote peer/session first so real remote identity data wins
    for (const [peerKey, meta] of this.connectedPeerMeta.entries()) {
      const remoteScreen = this.remoteScreenStreams.get(peerKey);
      const remoteCam = this.remoteCameraStreams.get(peerKey);
      const remoteAudio = this.remoteAudioStreams.get(peerKey);
      baseRoster.push({
        id: peerKey,
        sessionId: meta.sessionId,
        name: meta.name,
        badge: meta.badge,
        role: '',
        isConnected: true,
        isAudioActive: meta.isAudioActive,
        isVideoActive: meta.isVideoActive,
        isScreenSharing: meta.isScreenSharing,
        isDeafened: meta.isDeafened ?? false,
        stream: remoteScreen || remoteCam || remoteAudio || this.remoteStreams.get(peerKey),
        audioStream: remoteAudio,
        cameraStream: remoteCam,
        screenStream: remoteScreen,
        screenLabel: meta.screenLabel || undefined
      });
    }

    const defaults = [
      { id: 'user_vicky', name: 'Vicky Sahu', badge: 'VS' },
      { id: 'user_arnav', name: 'Arnav Suryavanshi', badge: 'AS' },
      { id: 'user_lakshay', name: 'Lakshay Arora', badge: 'LA' },
      { id: 'user_shiwant', name: 'Shiwant Goyal', badge: 'SG' }
    ];

    for (const m of defaults) {
      if (m.id === this.currentMemberId) continue;
      if (baseRoster.some(p => p.id === m.id || p.name.toLowerCase() === m.name.toLowerCase())) continue;
      baseRoster.push({
        id: m.id,
        name: m.name,
        badge: m.badge,
        role: '',
        isConnected: false,
        isAudioActive: false,
        isVideoActive: false,
        isScreenSharing: false,
        isDeafened: false
      });
    }

    this.listeners.forEach(cb => cb(baseRoster, this.screenStream, this.cameraStream));
  }
}

export const webrtcStage = WebRTCStageService.getInstance();
