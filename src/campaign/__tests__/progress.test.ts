import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  PROGRESS_KEY,
  SELECTED_KEY,
  emptyProgress,
  isCampaignComplete,
  isChapterUnlocked,
  loadProgress,
  loadSelectedCosmetic,
  markChapterComplete,
  resetProgress,
  saveProgress,
  saveSelectedCosmetic,
  unlockedCosmetics,
} from '../progress';

class MemoryStorage implements Storage {
  private data = new Map<string, string>();

  get length(): number {
    return this.data.size;
  }

  clear(): void {
    this.data.clear();
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

function installStorage(storage: Storage | null): void {
  const scope = globalThis as unknown as { window?: { localStorage?: Storage } };
  if (!storage) {
    delete scope.window;
    return;
  }
  scope.window = { localStorage: storage };
}

describe('campaña · persistencia', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
    installStorage(storage);
  });

  afterEach(() => {
    installStorage(null);
  });

  it('arranca vacío cuando no hay archivo', () => {
    expect(loadProgress()).toEqual(emptyProgress());
    expect(loadSelectedCosmetic()).toBeNull();
  });

  it('guarda y recupera el progreso', () => {
    const saved = saveProgress({ ...emptyProgress(), completed: ['frontera'], cosmetics: ['filo-dorado'], updatedAt: 7 });
    expect(JSON.parse(storage.getItem(PROGRESS_KEY) ?? '{}')).toMatchObject({ completed: ['frontera'] });
    expect(loadProgress()).toEqual(saved);
  });

  it('marca capítulos, entrega recompensas y guarda la mejor marca', () => {
    let progress = markChapterComplete(emptyProgress(), 'frontera', 40);
    expect(progress.completed).toContain('frontera');
    expect(progress.cosmetics).toContain('filo-dorado');
    expect(progress.bestPlies.frontera).toBe(40);

    progress = markChapterComplete(progress, 'frontera', 60);
    expect(progress.bestPlies.frontera).toBe(40);
    expect(progress.completed.filter((id) => id === 'frontera')).toHaveLength(1);

    progress = markChapterComplete(progress, 'inexistente', 10);
    expect(progress.completed).toEqual(['frontera']);
  });

  it('desbloquea los capítulos en cadena', () => {
    const progress = emptyProgress();
    expect(isChapterUnlocked(progress, 'frontera')).toBe(true);
    expect(isChapterUnlocked(progress, 'puente')).toBe(false);
    const afterFirst = markChapterComplete(progress, 'frontera', 32);
    expect(isChapterUnlocked(afterFirst, 'puente')).toBe(true);
    expect(isChapterUnlocked(afterFirst, 'paso-hierro')).toBe(false);
    expect(isChapterUnlocked(afterFirst, 'desconocido')).toBe(false);
  });

  it('acumula cosméticos desbloqueados sin duplicados', () => {
    let progress = emptyProgress();
    for (const id of ['frontera', 'puente', 'frontera']) {
      progress = markChapterComplete(progress, id, 12);
    }
    const cosmetics = unlockedCosmetics(progress);
    expect(cosmetics.map((cosmetic) => cosmetic.id)).toEqual(['filo-dorado', 'manto-de-bruma']);
  });

  it('detecta la campaña completa', () => {
    let progress = emptyProgress();
    for (const id of ['frontera', 'puente', 'paso-hierro', 'catedral']) {
      progress = markChapterComplete(progress, id, 10);
      expect(isCampaignComplete(progress)).toBe(false);
    }
    progress = markChapterComplete(progress, 'trono', 10);
    expect(isCampaignComplete(progress)).toBe(true);
  });

  it('sanea archivos corruptos o ajenos', () => {
    storage.setItem(PROGRESS_KEY, 'no-es-json');
    expect(loadProgress()).toEqual(emptyProgress());

    storage.setItem(
      PROGRESS_KEY,
      JSON.stringify({
        version: 99,
        completed: ['frontera', 'capitulo-falso', 42],
        cosmetics: ['filo-dorado', 'reliquia-falsa'],
        bestPlies: { frontera: 30, puente: -4, catedral: 'muchas' },
        updatedAt: 'ayer',
      }),
    );
    const progress = loadProgress();
    expect(progress.version).toBe(1);
    expect(progress.completed).toEqual(['frontera']);
    expect(progress.cosmetics).toEqual(['filo-dorado']);
    expect(progress.bestPlies).toEqual({ frontera: 30 });
    expect(progress.updatedAt).toBe(0);
  });

  it('persiste el acabado ceremonial elegido', () => {
    expect(saveSelectedCosmetic('filo-dorado')).toBe('filo-dorado');
    expect(storage.getItem(SELECTED_KEY)).toBe('filo-dorado');
    expect(loadSelectedCosmetic()).toBe('filo-dorado');

    expect(saveSelectedCosmetic('reliquia-falsa')).toBeNull();
    expect(storage.getItem(SELECTED_KEY)).toBeNull();
    expect(saveSelectedCosmetic(null)).toBeNull();
  });

  it('sobrevive cuando el almacenamiento no está disponible', () => {
    installStorage(null);
    expect(loadProgress()).toEqual(emptyProgress());
    const progress = saveProgress(emptyProgress());
    expect(progress.completed).toEqual([]);
    expect(loadSelectedCosmetic()).toBeNull();
    expect(resetProgress()).toEqual(emptyProgress());
  });

  it('borra el archivo al reiniciar la campaña', () => {
    saveProgress({ ...emptyProgress(), completed: ['frontera'], updatedAt: 3 });
    const progress = resetProgress();
    expect(progress.completed).toEqual([]);
    expect(storage.getItem(PROGRESS_KEY)).toBeNull();
  });
});
