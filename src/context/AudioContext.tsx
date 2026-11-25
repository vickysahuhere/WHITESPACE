import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { audioEngine } from '../services/audioEngine';
import { webrtcStage } from '../services/webrtcStage';

interface AudioContextType {
  isMicOn: boolean;
  isLoopbackOn: boolean;
  isDeafened: boolean;
  noiseSuppression: boolean;
  echoCancellation: boolean;
  gainPercent: number; // 0 to 200
  devices: MediaDeviceInfo[];
  outputDevices: MediaDeviceInfo[];
  selectedDeviceId: string;
  selectedOutputDeviceId: string;
  analyserNode: AnalyserNode | null;
  showHardwareModal: boolean;
  setShowHardwareModal: (show: boolean) => void;
  toggleMic: () => Promise<void>;
  toggleLoopback: () => void;
  toggleDeafen: () => void;
  setNoiseSuppression: (enabled: boolean) => void;
  setEchoCancellation: (enabled: boolean) => void;
  setGainPercent: (percent: number) => void;
  setSelectedDeviceId: (deviceId: string) => void;
  setSelectedOutputDeviceId: (deviceId: string) => void;
  refreshDevices: () => Promise<void>;
  playSoundCue: (type: 'join' | 'leave' | 'mute' | 'ping' | 'chime') => void;
}

const AudioContext = createContext<AudioContextType | null>(null);

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isMicOn, setIsMicOn] = useState(false);
  const [isLoopbackOn, setIsLoopbackOn] = useState(false);
  const [isDeafened, setIsDeafened] = useState(false);
  const [noiseSuppression, setNoiseSuppressionState] = useState(true);
  const [echoCancellation, setEchoCancellationState] = useState(true);
  const [gainPercent, setGainPercentState] = useState(100);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [outputDevices, setOutputDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceIdState] = useState<string>('default');
  const [selectedOutputDeviceId, setSelectedOutputDeviceIdState] = useState<string>('default');
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const [showHardwareModal, setShowHardwareModal] = useState(false);

  const refreshDevices = useCallback(async () => {
    const [inputs, outputs] = await Promise.all([
      audioEngine.getDevices(),
      audioEngine.getOutputDevices()
    ]);
    setDevices(inputs);
    setOutputDevices(outputs);
    if (inputs.length > 0 && !inputs.some(d => d.deviceId === selectedDeviceId)) {
      setSelectedDeviceIdState(inputs[0].deviceId);
    }
    if (outputs.length > 0 && !outputs.some(d => d.deviceId === selectedOutputDeviceId)) {
      setSelectedOutputDeviceIdState(outputs[0].deviceId);
    }
  }, [selectedDeviceId, selectedOutputDeviceId]);

  useEffect(() => {
    refreshDevices();
    if (navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', refreshDevices);
      return () => navigator.mediaDevices.removeEventListener('devicechange', refreshDevices);
    }
  }, [refreshDevices]);

  const setGainPercent = useCallback((percent: number) => {
    const clamped = Math.max(0, Math.min(200, percent));
    setGainPercentState(clamped);
    audioEngine.setGain(clamped / 100);
  }, []);

  const toggleLoopback = useCallback(() => {
    setIsLoopbackOn(prev => {
      const next = !prev;
      audioEngine.setLoopback(next);
      return next;
    });
  }, []);

  const toggleDeafen = useCallback(() => {
    setIsDeafened(prev => {
      const next = !prev;
      audioEngine.playCue('mute');
      webrtcStage.setLocalDeafened(next);
      if (next && isMicOn) {
        audioEngine.stopMic();
        setIsMicOn(false);
        setAnalyserNode(null);
        webrtcStage.setLocalAudioStream(null);
      }
      return next;
    });
  }, [isMicOn]);

  const restartMicWithSettings = useCallback(
    async (devId: string, ns: boolean, ec: boolean) => {
      audioEngine.stopMic();
      const stream = await audioEngine.startMic(devId, { noiseSuppression: ns, echoCancellation: ec, autoGainControl: true });
      setAnalyserNode(audioEngine.getAnalyser());
      webrtcStage.setLocalAudioStream(stream);
      await refreshDevices();
    },
    [refreshDevices]
  );

  const setSelectedDeviceId = useCallback((id: string) => {
    setSelectedDeviceIdState(id);
    if (isMicOn) {
      restartMicWithSettings(id, noiseSuppression, echoCancellation);
    }
  }, [isMicOn, noiseSuppression, echoCancellation, restartMicWithSettings]);

  const setSelectedOutputDeviceId = useCallback((id: string) => {
    setSelectedOutputDeviceIdState(id);
  }, []);

  const setNoiseSuppression = useCallback((enabled: boolean) => {
    setNoiseSuppressionState(enabled);
    if (isMicOn) {
      restartMicWithSettings(selectedDeviceId, enabled, echoCancellation);
    }
  }, [isMicOn, selectedDeviceId, echoCancellation, restartMicWithSettings]);

  const setEchoCancellation = useCallback((enabled: boolean) => {
    setEchoCancellationState(enabled);
    if (isMicOn) {
      restartMicWithSettings(selectedDeviceId, noiseSuppression, enabled);
    }
  }, [isMicOn, selectedDeviceId, noiseSuppression, restartMicWithSettings]);

  const toggleMic = useCallback(async () => {
    if (isMicOn) {
      audioEngine.stopMic();
      setIsMicOn(false);
      setAnalyserNode(null);
      webrtcStage.setLocalAudioStream(null);
      audioEngine.playCue('mute');
    } else {
      setIsDeafened(false);
      const stream = await audioEngine.startMic(selectedDeviceId, {
        noiseSuppression,
        echoCancellation,
        autoGainControl: true
      });
      setIsMicOn(true);
      setAnalyserNode(audioEngine.getAnalyser());
      webrtcStage.setLocalAudioStream(stream);
      await refreshDevices();
      audioEngine.playCue('join');
    }
  }, [isMicOn, selectedDeviceId, noiseSuppression, echoCancellation, refreshDevices]);

  const playSoundCue = useCallback((type: 'join' | 'leave' | 'mute' | 'ping' | 'chime') => {
    audioEngine.playCue(type);
  }, []);

  return (
    <AudioContext.Provider value={{
      isMicOn,
      isLoopbackOn,
      isDeafened,
      noiseSuppression,
      echoCancellation,
      gainPercent,
      devices,
      outputDevices,
      selectedDeviceId,
      selectedOutputDeviceId,
      analyserNode,
      showHardwareModal,
      setShowHardwareModal,
      toggleMic,
      toggleLoopback,
      toggleDeafen,
      setNoiseSuppression,
      setEchoCancellation,
      setGainPercent,
      setSelectedDeviceId,
      setSelectedOutputDeviceId,
      refreshDevices,
      playSoundCue
    }}>
      {children}
    </AudioContext.Provider>
  );
};

export const useAudio = (): AudioContextType => {
  const context = useContext(AudioContext);
  if (!context) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return context;
};
