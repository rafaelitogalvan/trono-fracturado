export type SoundId =
  | 'stone'
  | 'tap'
  | 'clash'
  | 'fall'
  | 'arcane'
  | 'siege'
  | 'horn'
  | 'fanfare'
  | 'defeat'
  | 'promotion'
  | 'ui'
  | 'page';

export const MUSIC_IDS: ReadonlySet<SoundId> = new Set<SoundId>(['horn', 'fanfare', 'defeat']);

const SCORE_FILES = {
  menu: 'bard.mp3',
  chapters: 'castle.mp3',
  battle: 'pursuit.mp3',
  classic: 'war.mp3',
} as const;

export type ScoreMode = keyof typeof SCORE_FILES;

const RECORDED_CUES: Partial<Record<SoundId, { file: string; gain: number }>> = {
  clash: { file: 'swords.mp3', gain: 0.8 },
  siege: { file: 'mace.mp3', gain: 0.85 },
  fall: { file: 'fall.mp3', gain: 0.75 },
  fanfare: { file: 'victory.mp3', gain: 0.75 },
  defeat: { file: 'defeat.mp3', gain: 0.85 },
};

async function loadRecording(ctx: AudioContext, file: string, signal?: AbortSignal): Promise<AudioBuffer> {
  const response = await fetch(`/audio/${file}`, { signal });
  if (!response.ok) throw new Error(`Audio ${file}: HTTP ${response.status}`);
  return ctx.decodeAudioData(await response.arrayBuffer());
}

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

export class SoundEngine {
  private ctx: AudioContextLike | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private stored = readStoredAudio();
  private volume = this.stored.volume;
  private muted = this.stored.muted;
  private musicLevel = 0.4;
  private musicDucked = false;
  private musicBus: GainNode | null = null;
  private scoreBus: GainNode | null = null;
  private scoreTimer: ReturnType<typeof setInterval> | null = null;
  private scoreIndex = 0;
  private scoreSource: AudioBufferSourceNode | null = null;
  private scoreLoad: AbortController | null = null;
  private recordings = new Map<string, AudioBuffer>();
  private recordingsLoading = false;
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
    if (!this.recordingsLoading) {
      this.recordingsLoading = true;
      for (const cue of Object.values(RECORDED_CUES)) {
        void loadRecording(ctx, cue.file).then((buffer) => {
          if (this.ctx === ctx) this.recordings.set(cue.file, buffer);
        }).catch(() => undefined);
      }
    }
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

  private partial(
    ctx: AudioContextLike,
    destination: AudioNode,
    options: { type: OscillatorType; frequency: number; peak: number; attack: number; decay: number; delay?: number; detune?: number },
  ): void {
    const start = ctx.currentTime + (options.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = options.type;
    osc.frequency.setValueAtTime(options.frequency, start);
    if (options.detune) osc.detune.setValueAtTime(options.detune, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(options.peak, 0.0002), start + Math.max(options.attack, 0.0015));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(options.attack + options.decay, 0.02));
    osc.connect(gain);
    gain.connect(destination);
    osc.start(start);
    osc.stop(start + options.attack + options.decay + 0.04);
  }

  private shapedBurst(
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
      sweepTo?: number;
    },
  ): void {
    const source = this.noiseSource(ctx);
    if (!source) return;
    const start = ctx.currentTime + (options.delay ?? 0);
    const filter = ctx.createBiquadFilter();
    filter.type = options.filter;
    filter.frequency.setValueAtTime(options.frequency, start);
    if (options.sweepTo !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(options.sweepTo, 40), start + options.attack + options.decay);
    }
    filter.Q.value = options.q ?? 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(options.peak, 0.0002), start + Math.max(options.attack, 0.0015));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(options.attack + options.decay, 0.02));
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    source.start(start);
    source.stop(start + options.attack + options.decay + 0.04);
  }

  private musicOut(): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return null;
    if (!this.musicBus) {
      try {
        const bus = ctx.createGain();
        bus.gain.value = this.muted ? 0 : this.musicLevel * 0.85;
        bus.connect(this.master);
        this.musicBus = bus;
      } catch {
        return null;
      }
    }
    return this.musicBus;
  }

  play(id: SoundId, intensity = 1): void {
    const audio = this.bus();
    if (!audio) return;
    const ctx = audio.ctx;
    const target = MUSIC_IDS.has(id) ? this.musicOut() : audio.master;
    if (!target) return;
    const master = target;
    const level = Math.min(1.4, Math.max(0.15, intensity));
    const cue = RECORDED_CUES[id];
    const recording = cue && this.recordings.get(cue.file);
    if (cue && recording) {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = recording;
      gain.gain.value = cue.gain * level;
      source.connect(gain);
      gain.connect(master);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
      source.start();
      return;
    }
    switch (id) {
      case 'stone': {
        this.shapedBurst(ctx, master, { filter: 'lowpass', frequency: 620, q: 1.2, peak: 0.26 * level, attack: 0.004, decay: 0.15, sweepTo: 180 });
        this.shapedBurst(ctx, master, { filter: 'bandpass', frequency: 268, q: 7, peak: 0.3 * level, attack: 0.003, decay: 0.1 });
        this.shapedBurst(ctx, master, { filter: 'highpass', frequency: 2600, peak: 0.1 * level, attack: 0.001, decay: 0.028 });
        this.tone(ctx, master, { type: 'sine', from: 92, to: 54, peak: 0.36 * level, attack: 0.005, decay: 0.2 });
        this.tone(ctx, master, { type: 'triangle', from: 196, to: 148, peak: 0.08 * level, attack: 0.004, decay: 0.09 });
        break;
      }
      case 'tap': {
        this.shapedBurst(ctx, master, { filter: 'bandpass', frequency: 1480, q: 5, peak: 0.14 * level, attack: 0.002, decay: 0.045 });
        this.tone(ctx, master, { type: 'triangle', from: 348, to: 236, peak: 0.1 * level, attack: 0.002, decay: 0.075 });
        this.tone(ctx, master, { type: 'sine', from: 132, to: 96, peak: 0.08 * level, attack: 0.003, decay: 0.07 });
        break;
      }
      case 'page': {
        this.shapedBurst(ctx, master, { filter: 'bandpass', frequency: 2200, q: 1.4, peak: 0.06 * level, attack: 0.006, decay: 0.09, sweepTo: 900 });
        this.tone(ctx, master, { type: 'sine', from: 720, to: 640, peak: 0.035 * level, attack: 0.004, decay: 0.06 });
        break;
      }
      case 'clash': {
        const base = 528;
        const ratios = [1, 2.41, 3.86, 5.32];
        ratios.forEach((ratio, index) => {
          this.partial(ctx, master, {
            type: index % 2 === 0 ? 'triangle' : 'sine',
            frequency: base * ratio,
            peak: (0.16 - index * 0.028) * level,
            attack: 0.0015,
            decay: 0.3 - index * 0.05,
            delay: index * 0.004,
            detune: (index - 1.5) * 6,
          });
        });
        this.shapedBurst(ctx, master, { filter: 'highpass', frequency: 3200, peak: 0.22 * level, attack: 0.0015, decay: 0.07 });
        this.shapedBurst(ctx, master, { filter: 'bandpass', frequency: 1400, q: 2.2, peak: 0.14 * level, attack: 0.002, decay: 0.16 });
        this.tone(ctx, master, { type: 'sine', from: 144, to: 46, peak: 0.42 * level, attack: 0.004, decay: 0.26 });
        break;
      }
      case 'fall': {
        this.shapedBurst(ctx, master, { filter: 'lowpass', frequency: 560, peak: 0.25 * level, attack: 0.003, decay: 0.24, sweepTo: 165 });
        this.shapedBurst(ctx, master, { filter: 'bandpass', frequency: 1440, q: 3.2, peak: 0.13 * level, attack: 0.003, decay: 0.14 });
        this.tone(ctx, master, { type: 'sine', from: 112, to: 49, peak: 0.25 * level, attack: 0.006, decay: 0.23 });
        break;
      }
      case 'arcane': {
        this.tone(ctx, master, { type: 'sawtooth', from: 210, to: 1520, peak: 0.12 * level, attack: 0.05, decay: 0.34 });
        this.tone(ctx, master, { type: 'sine', from: 660, to: 2260, peak: 0.09 * level, attack: 0.07, decay: 0.3 });
        this.tone(ctx, master, { type: 'triangle', from: 1180, to: 640, peak: 0.06 * level, attack: 0.09, decay: 0.26 });
        this.shapedBurst(ctx, master, { filter: 'bandpass', frequency: 2900, q: 6, peak: 0.14 * level, attack: 0.04, decay: 0.34, sweepTo: 1500 });
        break;
      }
      case 'siege': {
        this.tone(ctx, master, { type: 'sine', from: 78, to: 32, peak: 0.5 * level, attack: 0.007, decay: 0.6 });
        this.shapedBurst(ctx, master, { filter: 'lowpass', frequency: 520, peak: 0.36 * level, attack: 0.005, decay: 0.5, sweepTo: 140 });
        this.tone(ctx, master, { type: 'triangle', from: 186, to: 88, peak: 0.12 * level, attack: 0.009, decay: 0.38 });
        this.partial(ctx, master, { type: 'square', frequency: 1240, peak: 0.04 * level, attack: 0.002, decay: 0.12 });
        break;
      }
      case 'horn': {
        this.tone(ctx, master, { type: 'sawtooth', from: 174.6, peak: 0.16 * level, attack: 0.06, decay: 0.5 });
        this.tone(ctx, master, { type: 'sawtooth', from: 261.6, peak: 0.1 * level, attack: 0.075, decay: 0.46 });
        this.tone(ctx, master, { type: 'triangle', from: 349.2, peak: 0.07 * level, attack: 0.09, decay: 0.4 });
        this.partial(ctx, master, { type: 'sine', frequency: 872, peak: 0.03 * level, attack: 0.05, decay: 0.24 });
        this.shapedBurst(ctx, master, { filter: 'bandpass', frequency: 700, q: 1.1, peak: 0.05 * level, attack: 0.03, decay: 0.3 });
        break;
      }
      case 'fanfare': {
        const notes = [392, 523.25, 659.25, 784];
        notes.forEach((frequency, index) => {
          this.tone(ctx, master, {
            type: 'triangle',
            from: frequency,
            peak: 0.14 * level,
            attack: 0.012,
            decay: 0.32,
            delay: index * 0.12,
          });
          this.partial(ctx, master, {
            type: 'sine',
            frequency: frequency * 2,
            peak: 0.04 * level,
            attack: 0.008,
            decay: 0.2,
            delay: index * 0.12,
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
            peak: 0.12 * level,
            attack: 0.05,
            decay: 0.44,
            delay: index * 0.18,
          });
          this.partial(ctx, master, { type: 'sine', frequency: frequency / 2, peak: 0.08 * level, attack: 0.04, decay: 0.4, delay: index * 0.18 });
        });
        break;
      }
      case 'promotion': {
        this.tone(ctx, master, { type: 'sine', from: 440, to: 880, peak: 0.15 * level, attack: 0.03, decay: 0.38 });
        this.tone(ctx, master, { type: 'triangle', from: 660, to: 1320, peak: 0.08 * level, attack: 0.05, decay: 0.32 });
        break;
      }
      case 'ui': {
        this.tone(ctx, master, { type: 'sine', from: 660, to: 880, peak: 0.07 * level, attack: 0.004, decay: 0.09 });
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

  startScore(mode: ScoreMode): void {
    this.stopScore();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const output = this.musicOut();
    if (!output) return;
    const request = new AbortController();
    this.scoreLoad = request;
    const battle = mode === 'battle' || mode === 'classic';
    void loadRecording(ctx, SCORE_FILES[mode], request.signal).then((buffer) => {
      if (request.signal.aborted) return;
      const bus = ctx.createGain();
      bus.gain.value = battle ? 0.46 : 0.52;
      bus.connect(output);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(bus);
      this.scoreBus = bus;
      this.scoreSource = source;
      source.start();
    }).catch(() => {
      if (!request.signal.aborted) this.playSynthScore(ctx, output, battle);
    });
  }

  private playSynthScore(ctx: AudioContextLike, output: AudioNode, battle: boolean): void {
    const bus = ctx.createGain();
    bus.gain.value = battle ? 0.38 : 0.55;
    bus.connect(output);
    this.scoreBus = bus;
    this.scoreIndex = 0;
    const beat = battle ? 0.66 : 0.82;
    const chords = [
      [50, 57, 62, 65, 69, 65, 62, 57],
      [46, 53, 58, 62, 65, 62, 58, 53],
      [48, 55, 60, 64, 67, 64, 60, 55],
      [45, 52, 57, 61, 64, 61, 57, 52],
    ];
    const phrase = (): void => {
      if (ctx.state !== 'running' || this.muted || this.musicLevel === 0) return;
      const notes = chords[this.scoreIndex % chords.length];
      this.scoreIndex += 1;
      notes.forEach((note, index) => {
        const frequency = 440 * Math.pow(2, (note - 69) / 12);
        const delay = index * beat / 2;
        this.partial(ctx, bus, { type: 'triangle', frequency, peak: 0.074, attack: 0.009, decay: beat * 0.95, delay });
        this.partial(ctx, bus, { type: 'sine', frequency: frequency * 2, peak: 0.022, attack: 0.005, decay: beat * 0.43, delay });
      });
    };
    phrase();
    this.scoreTimer = setInterval(phrase, beat * 4000);
  }

  stopScore(): void {
    this.scoreLoad?.abort();
    this.scoreLoad = null;
    this.scoreSource?.stop();
    this.scoreSource?.disconnect();
    this.scoreSource = null;
    if (this.scoreTimer !== null) clearInterval(this.scoreTimer);
    this.scoreTimer = null;
    this.scoreBus?.disconnect();
    this.scoreBus = null;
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

  get musicActive(): boolean {
    return this.musicBus !== null;
  }

  private applyMusicGain(): void {
    const bus = this.musicBus;
    if (!bus || !this.ctx) return;
    const duck = this.musicDucked ? 0.22 : 1;
    bus.gain.setTargetAtTime(this.muted ? 0 : this.musicLevel * 0.85 * duck, this.ctx.currentTime, 0.25);
  }

  duckMusic(active: boolean): void {
    if (this.musicDucked === active) return;
    this.musicDucked = active;
    this.applyMusicGain();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.applyGain();
    this.applyMusicGain();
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
    this.stopScore();
    this.recordings.clear();
    this.recordingsLoading = false;
    this.listeners.clear();
    this.musicBus = null;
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
