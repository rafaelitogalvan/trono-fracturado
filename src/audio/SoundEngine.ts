export type SoundId =
  | 'stone'
  | 'clash'
  | 'arcane'
  | 'siege'
  | 'horn'
  | 'fanfare'
  | 'defeat'
  | 'promotion'
  | 'ui';

export interface AudioState {
  volume: number;
  muted: boolean;
  ready: boolean;
}

type AudioContextLike = AudioContext;

const VOLUME_KEY = 'trono-fracturado.audio.v1';

function contextConstructor(): (new () => AudioContextLike) | null {
  if (typeof globalThis === 'undefined') return null;
  const scope = globalThis as unknown as {
    AudioContext?: new () => AudioContextLike;
    webkitAudioContext?: new () => AudioContextLike;
  };
  return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

interface StoredAudio {
  volume: number;
  muted: boolean;
}

function readStoredAudio(): StoredAudio {
  const fallback: StoredAudio = { volume: 0.7, muted: false };
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(VOLUME_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      const numeric = Number.parseFloat(raw);
      return Number.isFinite(numeric) ? { volume: Math.min(1, Math.max(0, numeric)), muted: false } : fallback;
    }
    const candidate = parsed as Partial<StoredAudio>;
    return {
      volume:
        typeof candidate.volume === 'number' && Number.isFinite(candidate.volume)
          ? Math.min(1, Math.max(0, candidate.volume))
          : fallback.volume,
      muted: candidate.muted === true,
    };
  } catch {
    return fallback;
  }
}

function storeAudio(audio: StoredAudio): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(VOLUME_KEY, JSON.stringify(audio));
  } catch {
    return;
  }
}

interface MusicVoices {
  bus: GainNode;
  filter: BiquadFilterNode;
  oscillators: OscillatorNode[];
}

export class SoundEngine {
  private ctx: AudioContextLike | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private stored = readStoredAudio();
  private volume = this.stored.volume;
  private muted = this.stored.muted;
  private musicLevel = 0.4;
  private music: MusicVoices | null = null;
  private listeners = new Set<(state: AudioState) => void>();

  get musicVolume(): number {
    return this.musicLevel;
  }

  get state(): AudioState {
    return {
      volume: this.volume,
      muted: this.muted,
      ready: this.ctx !== null && this.ctx.state === 'running',
    };
  }

  subscribe(listener: (state: AudioState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snapshot = this.state;
    for (const listener of this.listeners) listener(snapshot);
  }

  arm(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        this.notify();
      });
    }
  }

  private ensureContext(): AudioContextLike | null {
    if (this.ctx) return this.ctx;
    const Ctor = contextConstructor();
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      this.noise = this.createNoise(ctx);
      this.notify();
      return ctx;
    } catch {
      return null;
    }
  }

  private createNoise(ctx: AudioContextLike): AudioBuffer | null {
    try {
      const length = Math.floor(ctx.sampleRate * 1.2);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let seed = 987654321;
      for (let index = 0; index < length; index += 1) {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        data[index] = (seed / 4294967296) * 2 - 1;
      }
      return buffer;
    } catch {
      return null;
    }
  }

  private bus(): { ctx: AudioContextLike; master: GainNode } | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return null;
    if (ctx.state === 'suspended') void ctx.resume();
    return { ctx, master: this.master };
  }

  private noiseSource(ctx: AudioContextLike): AudioBufferSourceNode | null {
    if (!this.noise) return null;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    return source;
  }

  private tone(
    ctx: AudioContextLike,
    destination: AudioNode,
    options: {
      type: OscillatorType;
      from: number;
      to?: number;
      peak: number;
      attack: number;
      decay: number;
      delay?: number;
    },
  ): void {
    const start = ctx.currentTime + (options.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = options.type;
    osc.frequency.setValueAtTime(options.from, start);
    if (options.to !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(options.to, 1), start + options.attack + options.decay);
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(options.peak, 0.0002), start + Math.max(options.attack, 0.002));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(options.attack + options.decay, 0.02));
    osc.connect(gain);
    gain.connect(destination);
    osc.start(start);
    osc.stop(start + options.attack + options.decay + 0.05);
  }

  private burst(
    ctx: AudioContextLike,
    destination: AudioNode,
    options: {
      filter: BiquadFilterType;
      frequency: number;
      q?: number;
      peak: number;
      attack: number;
      decay: number;
      delay?: number;
    },
  ): void {
    const source = this.noiseSource(ctx);
    if (!source) return;
    const start = ctx.currentTime + (options.delay ?? 0);
    const filter = ctx.createBiquadFilter();
    filter.type = options.filter;
    filter.frequency.setValueAtTime(options.frequency, start);
    filter.Q.value = options.q ?? 1;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(options.peak, 0.0002), start + Math.max(options.attack, 0.002));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(options.attack + options.decay, 0.02));
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    source.start(start);
    source.stop(start + options.attack + options.decay + 0.05);
  }

  play(id: SoundId, intensity = 1): void {
    const audio = this.bus();
    if (!audio) return;
    const { ctx, master } = audio;
    const level = Math.min(1.4, Math.max(0.15, intensity));
    switch (id) {
      case 'stone': {
        this.burst(ctx, master, { filter: 'lowpass', frequency: 780, peak: 0.34 * level, attack: 0.004, decay: 0.16 });
        this.tone(ctx, master, { type: 'sine', from: 96, to: 58, peak: 0.42 * level, attack: 0.006, decay: 0.22 });
        break;
      }
      case 'clash': {
        this.burst(ctx, master, { filter: 'highpass', frequency: 2400, peak: 0.3 * level, attack: 0.002, decay: 0.2 });
        this.tone(ctx, master, { type: 'square', from: 1180, to: 520, peak: 0.16 * level, attack: 0.004, decay: 0.26 });
        this.tone(ctx, master, { type: 'triangle', from: 2470, to: 1900, peak: 0.11 * level, attack: 0.002, decay: 0.18 });
        this.tone(ctx, master, { type: 'sine', from: 150, to: 48, peak: 0.4 * level, attack: 0.004, decay: 0.3 });
        break;
      }
      case 'arcane': {
        this.tone(ctx, master, { type: 'sawtooth', from: 220, to: 1480, peak: 0.15 * level, attack: 0.05, decay: 0.36 });
        this.tone(ctx, master, { type: 'sine', from: 660, to: 2200, peak: 0.11 * level, attack: 0.08, decay: 0.3 });
        this.burst(ctx, master, { filter: 'bandpass', frequency: 2800, q: 6, peak: 0.16 * level, attack: 0.04, decay: 0.34 });
        break;
      }
      case 'siege': {
        this.tone(ctx, master, { type: 'sine', from: 74, to: 34, peak: 0.5 * level, attack: 0.008, decay: 0.62 });
        this.burst(ctx, master, { filter: 'lowpass', frequency: 420, peak: 0.4 * level, attack: 0.006, decay: 0.52 });
        this.tone(ctx, master, { type: 'triangle', from: 180, to: 90, peak: 0.12 * level, attack: 0.01, decay: 0.4 });
        break;
      }
      case 'horn': {
        this.tone(ctx, master, { type: 'sawtooth', from: 174, peak: 0.16 * level, attack: 0.09, decay: 0.62 });
        this.tone(ctx, master, { type: 'sawtooth', from: 261, peak: 0.12 * level, attack: 0.12, decay: 0.58 });
        this.tone(ctx, master, { type: 'triangle', from: 348, peak: 0.08 * level, attack: 0.16, decay: 0.5 });
        break;
      }
      case 'fanfare': {
        const notes = [392, 523, 659, 784];
        notes.forEach((frequency, index) => {
          this.tone(ctx, master, {
            type: 'triangle',
            from: frequency,
            peak: 0.15 * level,
            attack: 0.014,
            decay: 0.42,
            delay: index * 0.13,
          });
          this.tone(ctx, master, {
            type: 'sine',
            from: frequency * 2,
            peak: 0.05 * level,
            attack: 0.01,
            decay: 0.3,
            delay: index * 0.13,
          });
        });
        break;
      }
      case 'defeat': {
        const notes = [294, 247, 196, 147];
        notes.forEach((frequency, index) => {
          this.tone(ctx, master, {
            type: 'sawtooth',
            from: frequency,
            peak: 0.14 * level,
            attack: 0.05,
            decay: 0.5,
            delay: index * 0.19,
          });
        });
        break;
      }
      case 'promotion': {
        this.tone(ctx, master, { type: 'sine', from: 440, to: 880, peak: 0.16 * level, attack: 0.03, decay: 0.4 });
        this.tone(ctx, master, { type: 'triangle', from: 660, to: 1320, peak: 0.09 * level, attack: 0.05, decay: 0.34 });
        break;
      }
      case 'ui': {
        this.tone(ctx, master, { type: 'sine', from: 660, to: 880, peak: 0.08 * level, attack: 0.004, decay: 0.09 });
        break;
      }
      default:
        break;
    }
  }

  setVolume(volume: number): void {
    const clamped = Math.min(1, Math.max(0, volume));
    this.volume = clamped;
    if (clamped > 0 && this.muted) this.muted = false;
    this.applyGain();
    this.persist();
    this.notify();
  }

  setMusicVolume(volume: number): void {
    this.musicLevel = Math.min(1, Math.max(0, volume));
    this.applyMusicGain();
  }

  setMuted(muted: boolean): void {
    if (this.muted === muted) return;
    this.muted = muted;
    this.applyGain();
    this.applyMusicGain();
    this.persist();
    this.notify();
  }

  startMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || this.music) return;
    try {
      const bus = ctx.createGain();
      bus.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 460;
      filter.Q.value = 0.6;
      const oscillators = [110, 164.81, 55].map((frequency, index) => {
        const oscillator = ctx.createOscillator();
        oscillator.type = index === 1 ? 'triangle' : 'sine';
        oscillator.frequency.value = frequency;
        oscillator.connect(filter);
        oscillator.start();
        return oscillator;
      });
      filter.connect(bus);
      bus.connect(this.master);
      this.music = { bus, filter, oscillators };
      this.applyMusicGain();
    } catch {
      this.music = null;
    }
  }

  stopMusic(): void {
    const voices = this.music;
    this.music = null;
    if (!voices) return;
    try {
      voices.oscillators.forEach((oscillator) => oscillator.stop());
    } catch {
      return;
    }
  }

  private applyMusicGain(): void {
    const voices = this.music;
    if (!voices || !this.ctx) return;
    const target = this.muted ? 0 : this.musicLevel * 0.16;
    voices.bus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.applyGain();
    this.persist();
    this.notify();
    return this.muted;
  }

  private persist(): void {
    this.stored = { volume: this.volume, muted: this.muted };
    storeAudio(this.stored);
  }

  private applyGain(): void {
    if (!this.master || !this.ctx) return;
    const target = this.muted ? 0.0001 : Math.max(this.volume, 0.0001);
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
  }

  dispose(): void {
    this.listeners.clear();
    this.stopMusic();
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.master = null;
      this.noise = null;
      void ctx.close().catch(() => undefined);
    }
  }
}

export const soundEngine = new SoundEngine();
