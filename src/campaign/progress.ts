import { CHAPTERS, getChapter } from './chapters';
import { COSMETICS } from './cosmetics';
import type { Cosmetic } from './cosmetics';

export const PROGRESS_KEY = 'trono-fracturado.campaign.v1';
export const SELECTED_KEY = 'trono-fracturado.campaign.selected.v1';
export const PROGRESS_VERSION = 1;

export interface CampaignProgress {
  version: number;
  completed: string[];
  cosmetics: string[];
  bestPlies: Record<string, number>;
  updatedAt: number;
}

export function emptyProgress(): CampaignProgress {
  return { version: PROGRESS_VERSION, completed: [], cosmetics: [], bestPlies: {}, updatedAt: 0 };
}

function storage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = '__tf_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitize(raw: unknown): CampaignProgress {
  if (typeof raw !== 'object' || raw === null) return emptyProgress();
  const candidate = raw as Partial<CampaignProgress>;
  const completed = Array.isArray(candidate.completed)
    ? candidate.completed.filter((id): id is string => typeof id === 'string' && Boolean(getChapter(id)))
    : [];
  const cosmetics = Array.isArray(candidate.cosmetics)
    ? candidate.cosmetics.filter((id): id is string => typeof id === 'string' && Boolean(COSMETICS[id]))
    : [];
  const bestPlies: Record<string, number> = {};
  if (candidate.bestPlies && typeof candidate.bestPlies === 'object') {
    for (const [key, value] of Object.entries(candidate.bestPlies)) {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) bestPlies[key] = value;
    }
  }
  return {
    version: PROGRESS_VERSION,
    completed: [...new Set(completed)],
    cosmetics: [...new Set(cosmetics)],
    bestPlies,
    updatedAt: typeof candidate.updatedAt === 'number' ? candidate.updatedAt : 0,
  };
}

export function loadProgress(): CampaignProgress {
  const store = storage();
  if (!store) return emptyProgress();
  try {
    const raw = store.getItem(PROGRESS_KEY);
    if (!raw) return emptyProgress();
    return sanitize(JSON.parse(raw));
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress: CampaignProgress): CampaignProgress {
  const store = storage();
  if (!store) return progress;
  try {
    store.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    return progress;
  }
  return progress;
}

export function markChapterComplete(progress: CampaignProgress, chapterId: string, plies = 0): CampaignProgress {
  const chapter = getChapter(chapterId);
  if (!chapter) return progress;
  const completed = progress.completed.includes(chapterId)
    ? progress.completed
    : [...progress.completed, chapterId];
  const cosmetics = progress.cosmetics.includes(chapter.reward)
    ? progress.cosmetics
    : [...progress.cosmetics, chapter.reward];
  const bestPlies = { ...progress.bestPlies };
  if (plies > 0 && (bestPlies[chapterId] === undefined || plies < bestPlies[chapterId])) {
    bestPlies[chapterId] = plies;
  }
  const next: CampaignProgress = {
    version: PROGRESS_VERSION,
    completed,
    cosmetics,
    bestPlies,
    updatedAt: Date.now(),
  };
  return saveProgress(next);
}

export function isChapterUnlocked(progress: CampaignProgress, chapterId: string): boolean {
  const index = CHAPTERS.findIndex((chapter) => chapter.id === chapterId);
  if (index <= 0) return index === 0;
  return progress.completed.includes(CHAPTERS[index - 1].id);
}

export function unlockedCosmetics(progress: CampaignProgress): Cosmetic[] {
  return progress.cosmetics.map((id) => COSMETICS[id]).filter((cosmetic): cosmetic is Cosmetic => Boolean(cosmetic));
}

export function resetProgress(): CampaignProgress {
  const store = storage();
  if (store) {
    try {
      store.removeItem(PROGRESS_KEY);
    } catch {
      return emptyProgress();
    }
  }
  return emptyProgress();
}

export function isCampaignComplete(progress: CampaignProgress): boolean {
  return CHAPTERS.every((chapter) => progress.completed.includes(chapter.id));
}

export function loadSelectedCosmetic(): string | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(SELECTED_KEY);
    if (!raw || !COSMETICS[raw]) return null;
    return raw;
  } catch {
    return null;
  }
}

export function saveSelectedCosmetic(id: string | null): string | null {
  const store = storage();
  if (!store) return id;
  try {
    if (!id || !COSMETICS[id]) {
      store.removeItem(SELECTED_KEY);
      return null;
    }
    store.setItem(SELECTED_KEY, id);
    return id;
  } catch {
    return id;
  }
}
