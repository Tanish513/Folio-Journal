import type { HogwartsHouse } from '../types/journal';

export type SoundscapeId =
  | 'off'
  | 'rain'
  | 'hearth'
  | 'chimes'
  | 'night-desk'
  | 'study-hearth'
  | 'kyoto-garden'
  | 'forest-wind'
  | 'print-studio'
  | 'riso-atelier'
  | 'quiet-library'
  | 'gryffindor'
  | 'slytherin'
  | 'ravenclaw'
  | 'hufflepuff';

export type HogwartsChimeKind = 'spell' | 'task' | 'seal' | 'timer';

export type ThemeChimeProfile =
  | 'soft-bell'
  | 'fountain'
  | 'ceramic'
  | 'wood-tap'
  | 'studio-chime'
  | 'marimba'
  | 'press-click';

export type ThemeChimeAction = 'task' | 'stamp' | 'timer';

export interface SoundscapeDefinition {
  id: SoundscapeId;
  label: string;
  description: string;
}

export interface HogwartsAmbienceDefinition {
  id: HogwartsHouse;
  roomName: string;
  label: string;
  description: string;
}

export const SOUNDSCAPES: SoundscapeDefinition[] = [
  { id: 'off', label: 'Quiet', description: 'Silence' },
  { id: 'rain', label: 'Soft Rain', description: 'Gentle rainfall on window glass' },
  { id: 'hearth', label: 'Warm Hearth', description: 'Low fireside warmth and subtle crackle' },
  { id: 'chimes', label: 'Kyoto Bowl', description: 'Calm pentatonic singing-bowl drone' },
];

export const WORKSPACE_SOUNDSCAPES: SoundscapeDefinition[] = [
  { id: 'night-desk', label: 'Night Desk', description: 'Distant evening rain & quiet low room tone' },
  { id: 'study-hearth', label: 'Study Hearth', description: 'Warm fireplace crackle for leather-bound focus' },
  { id: 'kyoto-garden', label: 'Kyoto Garden', description: 'Singing bowl resonance & soft courtyard drizzle' },
  { id: 'forest-wind', label: 'Pine Canopy', description: 'Filtered woodland breeze & distant stream wash' },
  { id: 'print-studio', label: 'Print Studio', description: 'Airy warm studio room tone & soft harmonic' },
  { id: 'riso-atelier', label: 'Riso Atelier', description: 'Light afternoon rain & mellow warm chord' },
  { id: 'quiet-library', label: 'Quiet Library', description: 'Hushed archival room air for crisp editorial reading' },
];

export const HOGWARTS_AMBIENCE_OPTIONS: HogwartsAmbienceDefinition[] = [
  {
    id: 'gryffindor',
    roomName: 'Gryffindor Tower',
    label: 'Hearth & Highland Rain',
    description: 'Crackling tower fireplace with soft rain against tall mullioned windows',
  },
  {
    id: 'slytherin',
    roomName: 'Black Lake Dungeons',
    label: 'Underwater Lake Hum',
    description: 'Deep, calm sub-aquatic resonance with hushed emerald-lit currents',
  },
  {
    id: 'ravenclaw',
    roomName: 'Ravenclaw Tower',
    label: 'Windy Tower & Quill',
    description: 'High-altitude breeze, subtle celestial shimmer, and quiet study air',
  },
  {
    id: 'hufflepuff',
    roomName: 'Barrel Basement',
    label: 'Cozy Kitchen Fireplace',
    description: 'Warm low hearth glow and gentle evening comfort beside the kitchens',
  },
];

export function getHogwartsAmbienceDef(house: HogwartsHouse): HogwartsAmbienceDefinition {
  return (
    HOGWARTS_AMBIENCE_OPTIONS.find((item) => item.id === house) ?? HOGWARTS_AMBIENCE_OPTIONS[0]
  );
}

/**
 * Pure Web Audio API procedural ambient soundscape & magical chime generator.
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
      void this.ctx.resume().catch(() => {});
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

  public getMode(): SoundscapeId {
    return this.currentMode;
  }

  public setVolume(nextVolume: number): void {
    this.volume = Math.max(0, Math.min(1, nextVolume));
    if (this.ctx && this.masterGain && this.currentMode !== 'off') {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.volume * 0.55), now, 0.08);
    }
  }

  private addHearthLayer(ctx: AudioContext, gainScale = 1, crackleScale = 1): void {
    if (!this.masterGain) return;
    const rumble = ctx.createBufferSource();
    rumble.buffer = this.createNoiseBuffer(ctx, 'brown');
    rumble.loop = true;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 225;

    const hearthGain = ctx.createGain();
    hearthGain.gain.value = 0.68 * gainScale;

    const crackle = ctx.createBufferSource();
    crackle.buffer = this.createNoiseBuffer(ctx, 'pink');
    crackle.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 1850;
    bandpass.Q.value = 2.4;

    const crackleGain = ctx.createGain();
    crackleGain.gain.value = 0.055 * crackleScale;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.21;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.038 * crackleScale;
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
  }

  private addRainLayer(ctx: AudioContext, gainScale = 1, cutoffHz = 1150): void {
    if (!this.masterGain) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 'pink');
    noise.loop = true;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = cutoffHz;
    lowpass.Q.value = 0.65;

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 180;

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.52 * gainScale;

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
      this.addRainLayer(ctx, 1, 1150);
    } else if (mode === 'hearth') {
      this.addHearthLayer(ctx, 1, 1);
    } else if (mode === 'night-desk') {
      // Soft evening rain against glass + hushed low-pass obsidian room tone
      this.addRainLayer(ctx, 0.72, 900);
      const room = ctx.createBufferSource();
      room.buffer = this.createNoiseBuffer(ctx, 'brown');
      room.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 165;
      const g = ctx.createGain();
      g.gain.value = 0.34;
      room.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      room.start();
      this.activeSources.push(room);
      this.activeNodes.push(lp, g);
    } else if (mode === 'study-hearth') {
      // Warm leather-study hearth + gentle distant rain
      this.addHearthLayer(ctx, 0.88, 0.9);
      this.addRainLayer(ctx, 0.22, 820);
    } else if (mode === 'kyoto-garden') {
      // Soft courtyard drizzle + serene D-pentatonic singing bowl harmonic
      this.addRainLayer(ctx, 0.56, 1020);
      [293.66, 440.0].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.052 : 0.026;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.065 + idx * 0.03;
        const lg = ctx.createGain();
        lg.gain.value = g.gain.value * 0.45;
        lfo.connect(lg);
        lg.connect(g.gain);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start();
        lfo.start();
        this.activeSources.push(osc, lfo);
        this.activeNodes.push(g, lg);
      });
    } else if (mode === 'forest-wind') {
      // Filtered pine canopy breeze + distant brook wash
      const wind = ctx.createBufferSource();
      wind.buffer = this.createNoiseBuffer(ctx, 'pink');
      wind.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 390;
      bp.Q.value = 1.3;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.085;
      const depth = ctx.createGain();
      depth.gain.value = 155;
      lfo.connect(depth);
      depth.connect(bp.frequency);
      const wg = ctx.createGain();
      wg.gain.value = 0.48;
      wind.connect(bp);
      bp.connect(wg);
      wg.connect(this.masterGain);
      wind.start();
      lfo.start();
      this.activeSources.push(wind, lfo);
      this.activeNodes.push(bp, depth, wg);
      this.addRainLayer(ctx, 0.28, 720);
    } else if (mode === 'print-studio') {
      // Airy warm studio room tone + gentle analog fifth pad (C3 + G3)
      const air = ctx.createBufferSource();
      air.buffer = this.createNoiseBuffer(ctx, 'pink');
      air.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 480;
      const ag = ctx.createGain();
      ag.gain.value = 0.24;
      air.connect(lp);
      lp.connect(ag);
      ag.connect(this.masterGain);
      air.start();
      this.activeSources.push(air);
      this.activeNodes.push(lp, ag);
      [196.0, 293.66].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.036 : 0.022;
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start();
        this.activeSources.push(osc);
        this.activeNodes.push(g);
      });
    } else if (mode === 'riso-atelier') {
      // Light afternoon drizzle + bright mellow major-ninth harmonic shimmer
      this.addRainLayer(ctx, 0.44, 1280);
      [261.63, 392.0, 587.33].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 640;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.032 : idx === 1 ? 0.018 : 0.011;
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain!);
        osc.start();
        this.activeSources.push(osc);
        this.activeNodes.push(lp, g);
      });
    } else if (mode === 'quiet-library') {
      // Hushed archival library room air (very soft brown-filtered warmth)
      const room = ctx.createBufferSource();
      room.buffer = this.createNoiseBuffer(ctx, 'brown');
      room.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 210;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 55;
      const g = ctx.createGain();
      g.gain.value = 0.44;
      room.connect(hp);
      hp.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      room.start();
      this.activeSources.push(room);
      this.activeNodes.push(lp, hp, g);
    } else if (mode === 'gryffindor') {
      // Crackling tower fireplace + gentle highland rain against windowpanes
      this.addHearthLayer(ctx, 0.92, 1.15);
      this.addRainLayer(ctx, 0.42, 920);
    } else if (mode === 'slytherin') {
      // Deep underwater Black Lake hum + muted emerald-lit current swells
      const water = ctx.createBufferSource();
      water.buffer = this.createNoiseBuffer(ctx, 'brown');
      water.loop = true;

      const subFilter = ctx.createBiquadFilter();
      subFilter.type = 'lowpass';
      subFilter.frequency.value = 175;
      subFilter.Q.value = 1.6;

      const waveLfo = ctx.createOscillator();
      waveLfo.type = 'sine';
      waveLfo.frequency.value = 0.08;
      const waveDepth = ctx.createGain();
      waveDepth.gain.value = 55;
      waveLfo.connect(waveDepth);
      waveDepth.connect(subFilter.frequency);

      const waterGain = ctx.createGain();
      waterGain.gain.value = 0.82;

      water.connect(subFilter);
      subFilter.connect(waterGain);
      waterGain.connect(this.masterGain);

      // Subtle low underwater harmonic drone (E2 + B2)
      [82.41, 123.47].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.065 : 0.032;
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start();
        this.activeSources.push(osc);
        this.activeNodes.push(g);
      });

      water.start();
      waveLfo.start();
      this.activeSources.push(water, waveLfo);
      this.activeNodes.push(subFilter, waveDepth, waterGain);
    } else if (mode === 'ravenclaw') {
      // High tower breeze + soft quill-like air + faint celestial fifth shimmer
      const breeze = ctx.createBufferSource();
      breeze.buffer = this.createNoiseBuffer(ctx, 'pink');
      breeze.loop = true;

      const windBand = ctx.createBiquadFilter();
      windBand.type = 'bandpass';
      windBand.frequency.value = 520;
      windBand.Q.value = 1.8;

      const gustLfo = ctx.createOscillator();
      gustLfo.type = 'sine';
      gustLfo.frequency.value = 0.095;
      const gustDepth = ctx.createGain();
      gustDepth.gain.value = 210;
      gustLfo.connect(gustDepth);
      gustDepth.connect(windBand.frequency);

      const windGain = ctx.createGain();
      windGain.gain.value = 0.42;

      breeze.connect(windBand);
      windBand.connect(windGain);
      windGain.connect(this.masterGain);

      // Soft airy celesta chord (A4, E5)
      [440, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.032 : 0.018;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.06 + idx * 0.04;
        const lg = ctx.createGain();
        lg.gain.value = g.gain.value * 0.6;
        lfo.connect(lg);
        lg.connect(g.gain);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start();
        lfo.start();
        this.activeSources.push(osc, lfo);
        this.activeNodes.push(g, lg);
      });

      breeze.start();
      gustLfo.start();
      this.activeSources.push(breeze, gustLfo);
      this.activeNodes.push(windBand, gustDepth, windGain);
    } else if (mode === 'hufflepuff') {
      // Warm kitchen hearth + cozy kettle warmth + soft rain
      this.addHearthLayer(ctx, 0.85, 0.72);
      this.addRainLayer(ctx, 0.25, 760);

      // Gentle warm amber drone (C3 + G3)
      [130.81, 196.0].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 340;
        const g = ctx.createGain();
        g.gain.value = idx === 0 ? 0.04 : 0.022;
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain!);
        osc.start();
        this.activeSources.push(osc);
        this.activeNodes.push(lp, g);
      });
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

  /**
   * Plays a delicate, non-intrusive procedural magical chime (celesta / brass bell / wax stamp)
   * without interrupting any active ambient soundscape.
   */
  public playChime(kind: HogwartsChimeKind): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const sfxMaster = ctx.createGain();
    sfxMaster.gain.value = Math.max(0.08, this.volume * 0.28);
    sfxMaster.connect(ctx.destination);

    const scheduleNote = (
      freq: number,
      startOffset: number,
      duration: number,
      peakGain: number,
      type: OscillatorType = 'sine'
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(sfxMaster);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.04);
    };

    if (kind === 'spell') {
      // Shimmering celesta arpeggio (E5 -> G#5 -> B5 -> E6)
      scheduleNote(659.25, 0.0, 0.42, 0.24, 'sine');
      scheduleNote(830.61, 0.055, 0.45, 0.22, 'sine');
      scheduleNote(987.77, 0.11, 0.5, 0.2, 'triangle');
      scheduleNote(1318.51, 0.17, 0.65, 0.16, 'sine');
    } else if (kind === 'task') {
      // Crisp two-note quill chime (A5 -> E6)
      scheduleNote(880.0, 0.0, 0.26, 0.18, 'sine');
      scheduleNote(1318.51, 0.06, 0.34, 0.14, 'sine');
    } else if (kind === 'seal') {
      // Soft wax thump + warm brass harmonic
      scheduleNote(140.0, 0.0, 0.16, 0.3, 'triangle');
      scheduleNote(523.25, 0.07, 0.42, 0.18, 'sine');
      scheduleNote(783.99, 0.13, 0.52, 0.15, 'sine');
    } else if (kind === 'timer') {
      // Time-Turner three-bell resonance (D5 -> A5 -> D6)
      scheduleNote(587.33, 0.0, 0.55, 0.24, 'sine');
      scheduleNote(880.0, 0.12, 0.6, 0.22, 'sine');
      scheduleNote(1174.66, 0.25, 0.85, 0.2, 'triangle');
    }
  }

  /**
   * Plays a restrained, theme-matched tactile chime for non-Hogwarts themes.
   */
  public playThemeChime(profile: ThemeChimeProfile, action: ThemeChimeAction): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const sfxMaster = ctx.createGain();
    sfxMaster.gain.value = Math.max(0.06, this.volume * 0.22);
    sfxMaster.connect(ctx.destination);

    const scheduleNote = (
      freq: number,
      startOffset: number,
      duration: number,
      peakGain: number,
      type: OscillatorType = 'sine'
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(sfxMaster);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.04);
    };

    const baseScale: Record<ThemeChimeProfile, [number, number, number, OscillatorType]> = {
      'soft-bell': [523.25, 659.25, 783.99, 'sine'],
      fountain: [392.0, 523.25, 659.25, 'triangle'],
      ceramic: [587.33, 880.0, 1174.66, 'sine'],
      'wood-tap': [329.63, 440.0, 587.33, 'triangle'],
      'studio-chime': [493.88, 659.25, 987.77, 'sine'],
      marimba: [440.0, 554.37, 659.25, 'triangle'],
      'press-click': [293.66, 440.0, 587.33, 'triangle'],
    };

    const [f1, f2, f3, oscType] = baseScale[profile];

    if (action === 'task') {
      scheduleNote(f1, 0.0, 0.16, 0.16, oscType);
      scheduleNote(f2, 0.045, 0.22, 0.13, 'sine');
    } else if (action === 'stamp') {
      scheduleNote(148.0, 0.0, 0.11, 0.22, 'triangle');
      scheduleNote(f2, 0.045, 0.28, 0.15, 'sine');
      scheduleNote(f3, 0.095, 0.36, 0.12, 'sine');
    } else {
      scheduleNote(f1, 0.0, 0.4, 0.18, 'sine');
      scheduleNote(f2, 0.11, 0.45, 0.17, 'sine');
      scheduleNote(f3, 0.22, 0.65, 0.16, oscType);
    }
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

let sharedHogwartsAudio: AmbientSoundEngine | null = null;

export function getSharedHogwartsAudio(): AmbientSoundEngine {
  if (!sharedHogwartsAudio) {
    sharedHogwartsAudio = new AmbientSoundEngine();
  }
  return sharedHogwartsAudio;
}

