/**
 * Studio Web Audio API Hardware Pipeline
 * Configured for 48,000 Hz hardware AudioContext, 0-200% GainNode boost,
 * DynamicsCompressorNode soft limiter, AnalyserNode FFT, loopback monitor,
 * device selection (input/output), noise suppression & soundboard cues.
 */

export interface AudioInputOptions {
  noiseSuppression?: boolean;
  echoCancellation?: boolean;
  autoGainControl?: boolean;
}

export class AudioEngine {
  private static instance: AudioEngine;
  private audioContext: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private compressorNode: DynamicsCompressorNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private loopbackGainNode: GainNode | null = null;
  private mediaStream: MediaStream | null = null;

  private isRunning: boolean = false;
  private isLoopback: boolean = false;
  private currentGainMultiplier: number = 1.0; // 100%

  private constructor() {}

  public static getInstance(): AudioEngine {
    if (!AudioEngine.instance) {
      AudioEngine.instance = new AudioEngine();
    }
    return AudioEngine.instance;
  }

  /**
   * Initializes the 48,000 Hz native AudioContext.
   */
  public initContext(): AudioContext {
    if (!this.audioContext || this.audioContext.state === 'closed') {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.audioContext = new AudioContextClass({
        sampleRate: 48000,
        latencyHint: 'interactive'
      });
    }

    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(console.warn);
    }

    return this.audioContext;
  }

  /**
   * Starts microphone capture and connects the processing chain:
   * Source -> GainNode (0-200%) -> DynamicsCompressorNode -> AnalyserNode -> Loopback
   */
  public async startMic(deviceId?: string, opts: AudioInputOptions = {}): Promise<MediaStream | null> {
    const ctx = this.initContext();
    const useExactDevice = deviceId && deviceId !== 'default' && deviceId !== 'communications';

    try {
      const constraints: MediaStreamConstraints = {
        audio: {
          deviceId: useExactDevice ? { exact: deviceId } : undefined,
          sampleRate: { ideal: 48000 },
          channelCount: { ideal: 2 },
          echoCancellation: opts.echoCancellation ?? true,
          autoGainControl: opts.autoGainControl ?? true,
          noiseSuppression: opts.noiseSuppression ?? true
        },
        video: false
      };

      this.mediaStream = await navigator.mediaDevices.getUserMedia(constraints);

      this.disconnectNodes();

      this.sourceNode = ctx.createMediaStreamSource(this.mediaStream);

      this.gainNode = ctx.createGain();
      this.gainNode.gain.setValueAtTime(this.currentGainMultiplier, ctx.currentTime);

      this.compressorNode = ctx.createDynamicsCompressor();
      this.compressorNode.threshold.setValueAtTime(-12, ctx.currentTime);
      this.compressorNode.knee.setValueAtTime(20, ctx.currentTime);
      this.compressorNode.ratio.setValueAtTime(12, ctx.currentTime);
      this.compressorNode.attack.setValueAtTime(0.003, ctx.currentTime);
      this.compressorNode.release.setValueAtTime(0.25, ctx.currentTime);

      this.analyserNode = ctx.createAnalyser();
      this.analyserNode.fftSize = 256;
      this.analyserNode.smoothingTimeConstant = 0.8;

      this.loopbackGainNode = ctx.createGain();
      this.loopbackGainNode.gain.setValueAtTime(this.isLoopback ? 1.0 : 0.0, ctx.currentTime);

      this.sourceNode.connect(this.gainNode);
      this.gainNode.connect(this.compressorNode);
      this.compressorNode.connect(this.analyserNode);
      this.analyserNode.connect(this.loopbackGainNode);
      this.loopbackGainNode.connect(ctx.destination);

      this.isRunning = true;
      return this.mediaStream;
    } catch (err) {
      // If exact device constraint failed, retry once with default microphone
      if (useExactDevice) {
        try {
          this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          this.disconnectNodes();
          this.sourceNode = ctx.createMediaStreamSource(this.mediaStream);
          this.gainNode = ctx.createGain();
          this.gainNode.gain.setValueAtTime(this.currentGainMultiplier, ctx.currentTime);
          this.compressorNode = ctx.createDynamicsCompressor();
          this.analyserNode = ctx.createAnalyser();
          this.analyserNode.fftSize = 256;
          this.loopbackGainNode = ctx.createGain();
          this.loopbackGainNode.gain.setValueAtTime(this.isLoopback ? 1.0 : 0.0, ctx.currentTime);
          this.sourceNode.connect(this.gainNode);
          this.gainNode.connect(this.compressorNode);
          this.compressorNode.connect(this.analyserNode);
          this.analyserNode.connect(this.loopbackGainNode);
          this.loopbackGainNode.connect(ctx.destination);
          this.isRunning = true;
          return this.mediaStream;
        } catch {
          // fall through to simulated pipeline
        }
      }
      console.warn('Microphone hardware access fallback (Simulated mode active):', err);
      this.setupSimulatedPipeline(ctx);
      return null;
    }
  }

  private setupSimulatedPipeline(ctx: AudioContext) {
    this.disconnectNodes();

    this.analyserNode = ctx.createAnalyser();
    this.analyserNode.fftSize = 256;
    this.analyserNode.smoothingTimeConstant = 0.8;

    this.gainNode = ctx.createGain();
    this.gainNode.gain.setValueAtTime(this.currentGainMultiplier, ctx.currentTime);

    this.isRunning = true;
  }

  public stopMic(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(t => t.stop());
      this.mediaStream = null;
    }
    this.disconnectNodes();
    this.isRunning = false;
  }

  private disconnectNodes(): void {
    try {
      this.sourceNode?.disconnect();
      this.gainNode?.disconnect();
      this.compressorNode?.disconnect();
      this.loopbackGainNode?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }

  public setGain(multiplier: number): void {
    this.currentGainMultiplier = Math.max(0.0, Math.min(2.0, multiplier));
    if (this.gainNode && this.audioContext) {
      this.gainNode.gain.setValueAtTime(this.currentGainMultiplier, this.audioContext.currentTime);
    }
  }

  public getGain(): number {
    return this.currentGainMultiplier;
  }

  public setLoopback(enabled: boolean): void {
    this.isLoopback = enabled;
    if (this.loopbackGainNode && this.audioContext) {
      this.loopbackGainNode.gain.setValueAtTime(enabled ? 1.0 : 0.0, this.audioContext.currentTime);
    }
  }

  public getLoopback(): boolean {
    return this.isLoopback;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyserNode;
  }

  public getAudioContext(): AudioContext | null {
    return this.audioContext;
  }

  public getMediaStream(): MediaStream | null {
    return this.mediaStream;
  }

  public getIsRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Plays a crisp synthesized Discord-style audio cue via Web Audio API.
   */
  public playCue(type: 'join' | 'leave' | 'mute' | 'ping' | 'chime'): void {
    try {
      const ctx = this.initContext();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'join') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.12);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.19);
      } else if (type === 'leave') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(280, now + 0.15);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.start(now);
        osc.stop(now + 0.2);
      } else if (type === 'mute') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (type === 'ping') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880, now + 0.08);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.3);
      }
    } catch {
      // Ignore if AudioContext blocked before gesture
    }
  }

  /**
   * Enumerates audio input hardware devices.
   */
  public async getDevices(): Promise<MediaDeviceInfo[]> {
    try {
      if (navigator.mediaDevices?.enumerateDevices) {
        const all = await navigator.mediaDevices.enumerateDevices();
        const inputs = all.filter(d => d.kind === 'audioinput');
        if (inputs.length > 0) return inputs;
      }
    } catch (e) {
      console.warn('Unable to enumerate audio input devices:', e);
    }
    return [
      {
        deviceId: 'default',
        groupId: 'default',
        kind: 'audioinput',
        label: 'System Default Microphone',
        toJSON: () => ({})
      } as MediaDeviceInfo
    ];
  }

  /**
   * Enumerates audio output (speaker/headphone) devices.
   */
  public async getOutputDevices(): Promise<MediaDeviceInfo[]> {
    try {
      if (navigator.mediaDevices?.enumerateDevices) {
        const all = await navigator.mediaDevices.enumerateDevices();
        const outputs = all.filter(d => d.kind === 'audiooutput');
        if (outputs.length > 0) return outputs;
      }
    } catch (e) {
      console.warn('Unable to enumerate audio output devices:', e);
    }
    return [
      {
        deviceId: 'default',
        groupId: 'default',
        kind: 'audiooutput',
        label: 'System Default Speaker',
        toJSON: () => ({})
      } as MediaDeviceInfo
    ];
  }
}

export const audioEngine = AudioEngine.getInstance();
