import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GameStatus, MoveRecord } from '../../core/types';
import { cuesForGameOver, cuesForMove } from '../cues';
import { SoundEngine } from '../SoundEngine';

interface ParamLike {
  value: number;
  setValueAtTime: (value: number, time: number) => void;
  linearRampToValueAtTime: (value: number, time: number) => void;
  exponentialRampToValueAtTime: (value: number, time: number) => void;
  setTargetAtTime: (value: number, time: number, constant: number) => void;
}

interface NodeLike {
  connect: (target: unknown) => void;
  disconnect: () => void;
}

interface Counters {
  oscillators: number;
  buffers: number;
  gains: number;
  filters: number;
  started: number;
  stopped: number;
}

function createParam(): ParamLike {
  return {
    value: 1,
    setValueAtTime: () => undefined,
    linearRampToValueAtTime: () => undefined,
    exponentialRampToValueAtTime: () => undefined,
    setTargetAtTime: () => undefined,
  };
}

function createMockAudio(counters: Counters) {
  class MockAudioContext {
    state: 'running' | 'suspended' = 'suspended';
    currentTime = 0;
    sampleRate = 48_000;
    destination: NodeLike = { connect: () => undefined, disconnect: () => undefined };

    createGain(): NodeLike & { gain: ParamLike } {
      counters.gains += 1;
      return { gain: createParam(), connect: () => undefined, disconnect: () => undefined };
    }

    createOscillator(): NodeLike & {
      type: string;
      frequency: ParamLike;
      detune: ParamLike;
      start: () => void;
      stop: () => void;
    } {
      counters.oscillators += 1;
      return {
        type: 'sine',
        frequency: createParam(),
        detune: createParam(),
        connect: () => undefined,
        disconnect: () => undefined,
        start: () => {
          counters.started += 1;
        },
        stop: () => {
          counters.stopped += 1;
        },
      };
    }

    createBiquadFilter(): NodeLike & { type: string; frequency: ParamLike; Q: { value: number } } {
      counters.filters += 1;
      return {
        type: 'lowpass',
        frequency: createParam(),
        Q: { value: 1 },
        connect: () => undefined,
        disconnect: () => undefined,
      };
    }

    createBufferSource(): NodeLike & { buffer: unknown; loop: boolean; start: () => void; stop: () => void } {
      counters.buffers += 1;
      return {
        buffer: null,
        loop: false,
        connect: () => undefined,
        disconnect: () => undefined,
        start: () => {
          counters.started += 1;
        },
        stop: () => {
          counters.stopped += 1;
        },
      };
    }

    createBuffer(_channels: number, length: number): { getChannelData: () => Float32Array } {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    }

    resume(): Promise<void> {
      this.state = 'running';
      return Promise.resolve();
    }

    close(): Promise<void> {
      this.state = 'suspended';
      return Promise.resolve();
    }
  }
  return MockAudioContext;
}

function freshCounters(): Counters {
  return { oscillators: 0, buffers: 0, gains: 0, filters: 0, started: 0, stopped: 0 };
}

const scope = globalThis as unknown as { AudioContext?: unknown; localStorage?: unknown };

function installAudio(counters: Counters): void {
  scope.AudioContext = createMockAudio(counters);
}

function removeAudio(): void {
  delete scope.AudioContext;
}

describe('audio · motor sintetizado', () => {
  const counters = freshCounters();

  beforeEach(() => {
    installAudio(counters);
  });

  afterEach(() => {
    removeAudio();
    const engine = new SoundEngine();
    engine.dispose();
  });

  it('no falla cuando el navegador no expone AudioContext', () => {
    removeAudio();
    const engine = new SoundEngine();
    expect(() => engine.play('stone')).not.toThrow();
    expect(engine.state.ready).toBe(false);
    expect(engine.state.volume).toBeCloseTo(0.7, 5);
  });

  it('construye nodos de audio al reproducir un impacto de piedra', () => {
    const local = freshCounters();
    installAudio(local);
    const engine = new SoundEngine();
    engine.play('stone');
    expect(local.oscillators).toBeGreaterThan(0);
    expect(local.buffers).toBeGreaterThan(0);
    expect(local.gains).toBeGreaterThan(0);
    expect(local.started).toBeGreaterThan(0);
  });

  it('sintetiza cada efecto con su propia instrumentación', () => {
    for (const id of ['clash', 'arcane', 'siege', 'horn', 'fanfare', 'defeat', 'promotion', 'ui'] as const) {
      const local = freshCounters();
      installAudio(local);
      const engine = new SoundEngine();
      engine.play(id, 1.2);
      expect(local.oscillators, `${id} sin osciladores`).toBeGreaterThan(0);
      expect(local.stopped, `${id} sin parada programada`).toBeGreaterThan(0);
    }
  });

  it('reanuda el contexto en la primera interacción', () => {
    const engine = new SoundEngine();
    engine.arm();
    expect(engine.state.ready).toBe(true);
  });

  it('acota el volumen entre 0 y 1 y notifica a los suscriptores', () => {
    const engine = new SoundEngine();
    const seen: number[] = [];
    const unsubscribe = engine.subscribe((state) => {
      seen.push(state.volume);
    });
    engine.setVolume(2);
    expect(engine.state.volume).toBe(1);
    engine.setVolume(-3);
    expect(engine.state.volume).toBe(0);
    engine.setVolume(0.42);
    expect(engine.state.volume).toBeCloseTo(0.42, 5);
    expect(seen.length).toBeGreaterThan(3);
    unsubscribe();
  });

  it('alterna el silencio sin perder el volumen elegido', () => {
    const engine = new SoundEngine();
    engine.setVolume(0.55);
    expect(engine.toggleMute()).toBe(true);
    expect(engine.state.muted).toBe(true);
    expect(engine.state.volume).toBeCloseTo(0.55, 5);
    expect(engine.toggleMute()).toBe(false);
    expect(engine.state.muted).toBe(false);
  });

  it('mantiene el canal de música en silencio hasta un evento épico', () => {
    const local = freshCounters();
    installAudio(local);
    const engine = new SoundEngine();
    engine.arm();
    expect(engine.musicActive).toBe(false);
    engine.play('stone');
    engine.play('tap');
    engine.play('page');
    expect(engine.musicActive).toBe(false);
    engine.play('horn', 1);
    expect(engine.musicActive).toBe(true);
    engine.dispose();
  });

  it('sintetiza la selección y el pergamino con capas cortas', () => {
    for (const id of ['tap', 'page'] as const) {
      const local = freshCounters();
      installAudio(local);
      const engine = new SoundEngine();
      engine.play(id, 1);
      expect(local.oscillators, `${id} sin osciladores`).toBeGreaterThan(0);
      expect(local.filters, `${id} sin filtros`).toBeGreaterThan(0);
      expect(local.stopped, `${id} sin parada`).toBeGreaterThan(0);
      engine.dispose();
    }
  });

  it('libera el contexto al destruirse', () => {
    const engine = new SoundEngine();
    engine.arm();
    engine.dispose();
    expect(engine.state.ready).toBe(false);
  });
});

const BASE_RECORD: MoveRecord = {
  index: 0,
  fullmove: 1,
  san: 'e4',
  lan: 'e2e4',
  from: 'e2',
  to: 'e4',
  piece: 'p',
  pieceName: 'Peón',
  color: 'w',
  kind: 'quiet',
  isCapture: false,
  isEnPassant: false,
  isCastling: false,
  castlingSide: null,
  isPromotion: false,
  promotionPiece: null,
  isCheck: false,
  isCheckmate: false,
  isStalemate: false,
  isDraw: false,
  capturedPiece: null,
  capturedPieceName: null,
  capturedSquare: null,
  isDoublePawnPush: true,
  fenBefore: '',
  fenAfter: '',
  materialBalanceBefore: 0,
  materialBalanceAfter: 0,
  drama: {
    total: 0.2,
    label: 'calm',
    capture: 0,
    check: 0,
    mate: 0,
    promotion: 0,
    castling: 0,
    enPassant: 0,
    materialSwing: 0,
  },
};

function status(overrides: Partial<GameStatus> = {}): GameStatus {
  return {
    turn: 'w',
    fullmove: 1,
    inCheck: false,
    isCheckmate: false,
    isStalemate: false,
    isDraw: false,
    isInsufficientMaterial: false,
    isThreefoldRepetition: false,
    isFiftyMoveRule: false,
    isGameOver: false,
    result: 'ongoing',
    winner: null,
    endReason: 'ongoing',
    materialBalance: 0,
    ...overrides,
  };
}

describe('audio · mapa de eventos', () => {
  it('usa piedra para los desplazamientos simples', () => {
    const cues = cuesForMove(BASE_RECORD, 'w');
    expect(cues.map((cue) => cue.id)).toEqual(['stone']);
  });

  it('diferencia capturas por clase de atacante', () => {
    const bishop = cuesForMove({ ...BASE_RECORD, isCapture: true, piece: 'b', capturedPiece: 'p' }, 'w');
    expect(bishop[0]?.id).toBe('arcane');
    const rook = cuesForMove({ ...BASE_RECORD, isCapture: true, piece: 'r', capturedPiece: 'n' }, 'w');
    expect(rook[0]?.id).toBe('siege');
    const pawn = cuesForMove({ ...BASE_RECORD, isCapture: true, piece: 'p', capturedPiece: 'p' }, 'w');
    expect(pawn[0]?.id).toBe('clash');
  });

  it('añade cuerno en jaque y fanfarria en mate', () => {
    const check = cuesForMove({ ...BASE_RECORD, isCheck: true }, 'w');
    expect(check.map((cue) => cue.id)).toContain('horn');
    const mate = cuesForMove({ ...BASE_RECORD, isCheckmate: true, color: 'w' }, 'w');
    expect(mate.map((cue) => cue.id)).toContain('fanfare');
    const lost = cuesForMove({ ...BASE_RECORD, isCheckmate: true, color: 'b' }, 'w');
    expect(lost.map((cue) => cue.id)).toContain('defeat');
  });

  it('marca coronación y enroque', () => {
    expect(cuesForMove({ ...BASE_RECORD, isPromotion: true }, 'w')[0]?.id).toBe('promotion');
    const castle = cuesForMove({ ...BASE_RECORD, isCastling: true }, 'w').map((cue) => cue.id);
    expect(castle).toEqual(['stone', 'ui']);
  });

  it('resuelve el desenlace de la partida', () => {
    expect(cuesForGameOver(status(), 'w')).toEqual([]);
    expect(cuesForGameOver(status({ isGameOver: true, result: 'white' }), 'w')[0]?.id).toBe('fanfare');
    expect(cuesForGameOver(status({ isGameOver: true, result: 'black' }), 'w')[0]?.id).toBe('defeat');
    expect(cuesForGameOver(status({ isGameOver: true, result: 'draw' }), 'w')[0]?.id).toBe('horn');
  });
});
