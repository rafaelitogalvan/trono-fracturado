import { afterEach, describe, expect, it } from 'vitest';
import { STANDARD_FEN } from '../../core/ChessEngine';
import {
  AUTOSAVE_KEY,
  clearGame,
  describeSavedGame,
  loadGame,
  replaySans,
  sanitizeSavedGame,
  saveGame,
} from '../autosave';
import type { SavedGame } from '../autosave';

interface FakeWindow {
  localStorage: Storage;
}

function withStorage(): { map: Map<string, string>; restore: () => void } {
  const map = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
    key: (index: number) => [...map.keys()][index] ?? null,
    get length() {
      return map.size;
    },
  } as unknown as Storage;
  const previous = (globalThis as { window?: FakeWindow }).window;
  (globalThis as { window?: FakeWindow }).window = { localStorage };
  return {
    map,
    restore: () => {
      (globalThis as { window?: FakeWindow }).window = previous;
    },
  };
}

function payload(): Omit<SavedGame, 'version' | 'updatedAt'> {
  return {
    fen: STANDARD_FEN,
    initialFen: STANDARD_FEN,
    sans: [],
    playerColor: 'w',
    difficulty: 'caballero',
    mode: 'classic',
    ambience: 'dawn',
    mission: null,
    timeControl: 'unlimited',
  };
}

afterEach(() => {
  delete (globalThis as { window?: FakeWindow }).window;
});

describe('persistencia · partida autoguardada', () => {
  it('rechaza registros sin posición válida', () => {
    expect(sanitizeSavedGame(null)).toBeNull();
    expect(sanitizeSavedGame('basura')).toBeNull();
    expect(sanitizeSavedGame({ fen: 'corto' })).toBeNull();
    expect(sanitizeSavedGame({})).toBeNull();
  });

  it('rellena los campos ausentes con valores seguros', () => {
    const clean = sanitizeSavedGame({ fen: STANDARD_FEN });
    expect(clean).not.toBeNull();
    if (!clean) return;
    expect(clean.initialFen).toBe(STANDARD_FEN);
    expect(clean.sans).toEqual([]);
    expect(clean.playerColor).toBe('w');
    expect(clean.difficulty).toBe('caballero');
    expect(clean.mode).toBe('classic');
    expect(clean.ambience).toBe('dawn');
    expect(clean.timeControl).toBe('unlimited');
    expect(clean.mission).toBeNull();
  });

  it('descarta jugadas y ajustes corruptos sin perder la partida', () => {
    const clean = sanitizeSavedGame({
      fen: STANDARD_FEN,
      sans: ['e4', 42, null, 'e5'],
      playerColor: 'z',
      difficulty: 'dragon',
      ambience: 'infierno',
      timeControl: 'eterno',
    });
    expect(clean?.sans).toEqual(['e4', 'e5']);
    expect(clean?.playerColor).toBe('w');
    expect(clean?.difficulty).toBe('caballero');
    expect(clean?.ambience).toBe('dawn');
    expect(clean?.timeControl).toBe('unlimited');
  });

  it('conserva el objetivo de campaña solo en modo historia', () => {
    const mission = {
      chapterId: 'chapter-3',
      kind: 'hunt' as const,
      label: 'Caza al Comandante',
      targetPiece: 'k' as const,
      playerColor: 'w' as const,
    };
    const campaign = sanitizeSavedGame({ fen: STANDARD_FEN, mode: 'campaign', mission });
    expect(campaign?.mode).toBe('campaign');
    expect(campaign?.mission).toEqual(mission);

    const classic = sanitizeSavedGame({ fen: STANDARD_FEN, mode: 'classic', mission });
    expect(classic?.mission).toBeNull();

    const broken = sanitizeSavedGame({
      fen: STANDARD_FEN,
      mode: 'campaign',
      mission: { chapterId: 'chapter-1', kind: 'inventado', label: 'x', playerColor: 'w' },
    });
    expect(broken?.mission).toBeNull();
  });

  it('guarda, recupera y borra la partida en localStorage', () => {
    const fake = withStorage();
    const record = saveGame({ ...payload(), sans: ['e4', 'e5', 'Nf3'] });
    expect(record.version).toBe(1);
    expect(record.updatedAt).toBeGreaterThan(0);
    expect(fake.map.has(AUTOSAVE_KEY)).toBe(true);

    const loaded = loadGame();
    expect(loaded?.sans).toEqual(['e4', 'e5', 'Nf3']);
    expect(loaded?.fen).toBe(STANDARD_FEN);

    clearGame();
    expect(loadGame()).toBeNull();
    fake.restore();
  });

  it('ignora un autoguardado ilegible', () => {
    const fake = withStorage();
    fake.map.set(AUTOSAVE_KEY, '{roto');
    expect(loadGame()).toBeNull();
    fake.map.set(AUTOSAVE_KEY, JSON.stringify({ fen: 'x' }));
    expect(loadGame()).toBeNull();
    fake.restore();
  });

  it('reconstruye las jugadas desde la posición inicial', () => {
    const moves = replaySans(STANDARD_FEN, ['e4', 'e5', 'Nf3', 'Nc6']);
    expect(moves).toHaveLength(4);
    expect(moves[0]).toMatchObject({ from: 'e2', to: 'e4', san: 'e4' });
    expect(moves[3]).toMatchObject({ from: 'b8', to: 'c6', san: 'Nc6' });
  });

  it('registra la coronación al reproducir la crónica', () => {
    const moves = replaySans('4k3/P7/8/8/8/8/8/4K3 w - - 0 1', ['a8=Q']);
    expect(moves).toHaveLength(1);
    expect(moves[0].promotion).toBe('q');
    expect(moves[0].san).toContain('=');
  });

  it('se detiene en la primera jugada ilegal y tolera una posición inválida', () => {
    const partial = replaySans(STANDARD_FEN, ['e4', 'e5', 'Torre a la luna']);
    expect(partial).toHaveLength(2);
    expect(replaySans('posicion-invalida', ['e4'])).toEqual([]);
  });

  it('resume el estado del autoguardado para el menú', () => {
    expect(describeSavedGame(null)).toBe('Sin batalla guardada');
    const fresh = saveGame(payload());
    expect(describeSavedGame(fresh)).toBe('Batalla preparada');
    expect(describeSavedGame({ ...fresh, sans: ['e4'] })).toBe('Turno 1 · 1 jugada');
    expect(describeSavedGame({ ...fresh, sans: ['e4', 'e5', 'Nf3', 'Nc6'] })).toBe('Turno 2 · 4 jugadas');
  });
});
