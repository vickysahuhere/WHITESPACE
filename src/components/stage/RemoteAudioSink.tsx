import React, { useEffect, useRef } from 'react';

interface RemoteAudioSinkProps {
  peerId: string;
  audioStream?: MediaStream;
  screenStream?: MediaStream;
  volumePercent: number; // 0 to 200
  isMuted: boolean;
  outputDeviceId?: string;
}

/**
 * Plays incoming WebRTC peer audio (mic audio + optional shared screen audio),
 * enforcing Discord-style Deafen/Mute, 0-200% GainNode volume boost, and Speaker Output routing.
 */
export const RemoteAudioSink: React.FC<RemoteAudioSinkProps> = ({
  audioStream,
  screenStream,
  volumePercent,
  isMuted,
  outputDeviceId
}) => {
  const micAudioRef = useRef<HTMLAudioElement>(null);
  const screenAudioRef = useRef<HTMLAudioElement>(null);
  const boostCtxRef = useRef<AudioContext | null>(null);
  const boostGainRef = useRef<GainNode | null>(null);

  // Bind peer microphone stream
  useEffect(() => {
    const el = micAudioRef.current;
    if (!el || !audioStream) return;
    if (el.srcObject !== audioStream) {
      el.srcObject = audioStream;
      el.play?.().catch(() => {});
    }

    // Use Web Audio GainNode boost if > 100%, otherwise standard element volume
    if (volumePercent > 100) {
      try {
        if (!boostCtxRef.current || boostCtxRef.current.state === 'closed') {
          const Ctx = window.AudioContext || (window as any).webkitAudioContext;
          const ctx = new Ctx();
          const src = ctx.createMediaStreamSource(audioStream);
          const gain = ctx.createGain();
          gain.gain.value = volumePercent / 100;
          src.connect(gain);
          gain.connect(ctx.destination);
          boostCtxRef.current = ctx;
          boostGainRef.current = gain;
        }
        el.muted = true; // Avoid double playback when boosted via AudioContext
      } catch {
        el.muted = isMuted;
        el.volume = Math.min(1, volumePercent / 100);
      }
    } else {
      if (boostGainRef.current && boostCtxRef.current) {
        boostCtxRef.current.close().catch(() => {});
        boostCtxRef.current = null;
        boostGainRef.current = null;
      }
      el.muted = isMuted;
      el.volume = Math.max(0, Math.min(1, volumePercent / 100));
    }

    if (outputDeviceId && outputDeviceId !== 'default' && typeof (el as any).setSinkId === 'function') {
      (el as any).setSinkId(outputDeviceId).catch(() => {});
    }
  }, [audioStream, isMuted, volumePercent, outputDeviceId]);

  useEffect(() => {
    if (boostGainRef.current && boostCtxRef.current) {
      boostGainRef.current.gain.value = isMuted ? 0 : volumePercent / 100;
    }
  }, [isMuted, volumePercent]);

  useEffect(() => {
    return () => {
      boostCtxRef.current?.close().catch(() => {});
    };
  }, []);

  // Bind optional screen share system audio track
  const hasScreenAudio = !!(screenStream && screenStream.getAudioTracks().length > 0);
  useEffect(() => {
    const el = screenAudioRef.current;
    if (!el || !screenStream || !hasScreenAudio) return;
    if (el.srcObject !== screenStream) {
      el.srcObject = screenStream;
    }
    el.muted = isMuted;
    el.volume = Math.max(0, Math.min(1, volumePercent / 100));
    if (outputDeviceId && outputDeviceId !== 'default' && typeof (el as any).setSinkId === 'function') {
      (el as any).setSinkId(outputDeviceId).catch(() => {});
    }
  }, [screenStream, hasScreenAudio, isMuted, volumePercent, outputDeviceId]);

  return (
    <div className="hidden" aria-hidden="true">
      {audioStream && <audio ref={micAudioRef} autoPlay playsInline />}
      {hasScreenAudio && <audio ref={screenAudioRef} autoPlay playsInline />}
    </div>
  );
};
