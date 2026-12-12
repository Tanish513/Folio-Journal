export type SoundscapeId = 'off' | 'rain' | 'hearth' | 'chimes';

export interface SoundscapeDefinition {
  id: SoundscapeId;
  label: string;
  description: string;
}

export const SOUNDSCAPES: SoundscapeDefinition[] = [
  { id: 'off', label: 'Quiet', description: 'Silence' },
  { id: 'rain', label: 'Soft Rain', description: 'Gentle rainfall on window glass' },
  { id: 'hearth', label: 'Warm Hearth', description: 'Low fireside warmth and subtle crackle' },
  { id: 'chimes', label: 'Kyoto Bowl', description: 'Calm pentatonic singing-bowl drone' },
];

/**
 * Pure Web Audio API procedural ambient soundscape generator.
 * Zero external audio files, zero network dependencies, graceful fade transitions.
 */
export class AmbientSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private activeSources: AudioScheduledSourceNode[] = [];
  private currentMode: SoundscapeId = 'off';
  private volume = 0.42;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private clearActiveGraph(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped sources
      }
      try {
        src.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    for (const node of this.activeNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.activeSources = [];
    this.activeNodes = [];
  }

  private createNoiseBuffer(ctx: AudioContext, type: 'pink' | 'brown'): AudioBuffer {
    const length = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (type === 'pink') {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }
    } else {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 2.2;
      }
    }
    return buffer;
  }

  public setVolume(nextVolume: number): void {
    this.volume = Math.max(0, Math.min(1, nextVolume));
    if (this.ctx && this.masterGain && this.currentMode !== 'off') {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.volume * 0.55), now, 0.08);
    }
  }

  public setMode(mode: SoundscapeId): void {
    if (mode === this.currentMode) return;
    this.currentMode = mode;

    if (mode === 'off') {
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.12);
      }
      window.setTimeout(() => {
        if (this.currentMode === 'off') {
          this.clearActiveGraph();
        }
      }, 280);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.clearActiveGraph();

    if (mode === 'rain') {
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 'pink');
      noise.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 1150;
      lowpass.Q.value = 0.6;

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 180;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.55;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain);
      lfoGain.connect(lowpass.frequency);

      noise.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(rainGain);
      rainGain.connect(this.masterGain);

      noise.start();
      lfo.start();
      this.activeSources.push(noise, lfo);
      this.activeNodes.push(lowpass, highpass, rainGain, lfoGain);
    } else if (mode === 'hearth') {
      const rumble = ctx.createBufferSource();
      rumble.buffer = this.createNoiseBuffer(ctx, 'brown');
      rumble.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 230;

      const hearthGain = ctx.createGain();
      hearthGain.gain.value = 0.72;

      const crackle = ctx.createBufferSource();
      crackle.buffer = this.createNoiseBuffer(ctx, 'pink');
      crackle.loop = true;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 1850;
      bandpass.Q.value = 2.4;

      const crackleGain = ctx.createGain();
      crackleGain.gain.value = 0.06;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.19;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.04;
      lfo.connect(lfoDepth);
      lfoDepth.connect(crackleGain.gain);

      rumble.connect(lowpass);
      lowpass.connect(hearthGain);
      hearthGain.connect(this.masterGain);

      crackle.connect(bandpass);
      bandpass.connect(crackleGain);
      crackleGain.connect(this.masterGain);

      rumble.start();
      crackle.start();
      lfo.start();
      this.activeSources.push(rumble, crackle, lfo);
      this.activeNodes.push(lowpass, hearthGain, bandpass, crackleGain, lfoDepth);
    } else if (mode === 'chimes') {
      // Calm D-major pentatonic singing-bowl drone (D4, A4, E5)
      const freqs = [293.66, 440.0, 659.25];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 920;

        const voiceGain = ctx.createGain();
        voiceGain.gain.value = idx === 0 ? 0.14 : idx === 1 ? 0.07 : 0.035;

        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.07 + idx * 0.035;

        const lfoGain = ctx.createGain();
        lfoGain.gain.value = voiceGain.gain.value * 0.45;

        lfo.connect(lfoGain);
        lfoGain.connect(voiceGain.gain);

        osc.connect(filter);
        filter.connect(voiceGain);
        voiceGain.connect(this.masterGain!);

        osc.start();
        lfo.start();
        this.activeSources.push(osc, lfo);
        this.activeNodes.push(filter, voiceGain, lfoGain);
      });
    }

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.volume * 0.55), now, 0.35);
  }

  public dispose(): void {
    this.currentMode = 'off';
    this.clearActiveGraph();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
