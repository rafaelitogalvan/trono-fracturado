import { create } from 'zustand';
import { CHAPTERS, getChapter } from '../campaign/chapters';
import type { Chapter } from '../campaign/chapters';
import { COSMETICS } from '../campaign/cosmetics';
import type { Cosmetic } from '../campaign/cosmetics';
import type { MissionOutcome } from '../campaign/objectives';
import {
  emptyProgress,
  isChapterUnlocked,
  isCampaignComplete,
  loadProgress,
  loadSelectedCosmetic,
  markChapterComplete,
  resetProgress,
  saveSelectedCosmetic,
  unlockedCosmetics,
} from '../campaign/progress';
import type { CampaignProgress } from '../campaign/progress';
import { useEconomyStore } from './useEconomyStore';

export type CampaignPhase = 'menu' | 'prologue' | 'battle' | 'epilogue';

export interface BattleReport {
  chapterId: string;
  cleared: boolean;
  plies: number;
  headline: string;
  detail: string;
  reward: string | null;
  rewardName: string | null;
  campaignComplete: boolean;
  coins: number;
}

export interface CampaignStore {
  progress: CampaignProgress;
  chapterId: string | null;
  phase: CampaignPhase;
  report: BattleReport | null;
  selectedCosmetic: string | null;
  openChapter: (id: string) => boolean;
  advancePhase: () => void;
  finishBattle: (outcome: MissionOutcome, plies: number) => BattleReport;
  retryChapter: () => void;
  nextChapter: () => string | null;
  selectCosmetic: (id: string | null) => void;
  resetCampaign: () => void;
  leaveCampaign: () => void;
  isUnlocked: (id: string) => boolean;
  activeChapter: () => Chapter | null;
  rewardPool: () => Cosmetic[];
  completedCount: () => number;
  campaignComplete: () => boolean;
}

const PHASE_FLOW: Record<CampaignPhase, CampaignPhase> = {
  menu: 'prologue',
  prologue: 'battle',
  battle: 'epilogue',
  epilogue: 'menu',
};

export const useCampaignStore = create<CampaignStore>()((set, get) => ({
  progress: loadProgress(),
  chapterId: null,
  phase: 'menu',
  report: null,
  selectedCosmetic: loadSelectedCosmetic(),

  openChapter: (id) => {
    const state = get();
    const chapter = getChapter(id);
    if (!chapter) return false;
    if (!isChapterUnlocked(state.progress, id)) return false;
    set({ chapterId: id, phase: 'prologue', report: null });
    return true;
  },

  advancePhase: () => {
    const state = get();
    if (state.phase === 'menu') {
      const target = state.chapterId ?? firstPlayable(state.progress);
      if (!target) return;
      set({ chapterId: target, phase: 'prologue', report: null });
      return;
    }
    if (state.phase === 'battle') return;
    set({ phase: PHASE_FLOW[state.phase] });
  },

  finishBattle: (outcome, plies) => {
    const state = get();
    const chapter = getChapter(state.chapterId);
    const base: BattleReport = {
      chapterId: state.chapterId ?? '',
      cleared: false,
      plies,
      headline: outcome.headline,
      detail: outcome.detail,
      reward: null,
      rewardName: null,
      campaignComplete: false,
      coins: 0,
    };
    if (!chapter) {
      set({ report: base, phase: 'epilogue' });
      return base;
    }
    if (outcome.state !== 'cleared') {
      const failed: BattleReport = {
        ...base,
        headline: outcome.state === 'failed' ? outcome.headline : 'El combate sigue abierto',
        detail: outcome.detail,
      };
      set({ report: failed, phase: 'epilogue' });
      return failed;
    }
    const hadReward = state.progress.cosmetics.includes(chapter.reward);
    const progress = markChapterComplete(state.progress, chapter.id, plies);
    const cosmetic = COSMETICS[chapter.reward] ?? null;
    const report: BattleReport = {
      ...base,
      cleared: true,
      reward: hadReward ? null : chapter.reward,
      rewardName: cosmetic ? cosmetic.name : null,
      campaignComplete: isCampaignComplete(progress),
    };
    const coins = useEconomyStore.getState().grantChapter();
    set({ progress, report: { ...report, coins: coins.amount }, phase: 'epilogue' });
    return { ...report, coins: coins.amount };
  },

  retryChapter: () => {
    const state = get();
    if (!state.chapterId) return;
    set({ phase: 'prologue', report: null });
  },

  nextChapter: () => {
    const state = get();
    const chapter = getChapter(state.chapterId);
    const index = chapter ? CHAPTERS.findIndex((item) => item.id === chapter.id) : -1;
    const next = CHAPTERS[index + 1] ?? null;
    if (!next) return null;
    if (!isChapterUnlocked(state.progress, next.id)) return null;
    set({ chapterId: next.id, phase: 'prologue', report: null });
    return next.id;
  },

  selectCosmetic: (id) => {
    const state = get();
    if (id && !state.progress.cosmetics.includes(id)) return;
    set({ selectedCosmetic: saveSelectedCosmetic(id) });
  },

  resetCampaign: () => {
    const progress = resetProgress();
    saveSelectedCosmetic(null);
    set({ progress, chapterId: null, phase: 'menu', report: null, selectedCosmetic: null });
  },

  leaveCampaign: () => set({ phase: 'menu', chapterId: null, report: null }),

  isUnlocked: (id) => isChapterUnlocked(get().progress, id),

  activeChapter: () => getChapter(get().chapterId),

  rewardPool: () => unlockedCosmetics(get().progress),

  completedCount: () => get().progress.completed.length,

  campaignComplete: () => isCampaignComplete(get().progress),
}));

function firstPlayable(progress: CampaignProgress): string | null {
  const unlocked = CHAPTERS.filter((chapter) => isChapterUnlocked(progress, chapter.id));
  return unlocked.length > 0 ? unlocked[unlocked.length - 1].id : null;
}

export function initialProgress(): CampaignProgress {
  return emptyProgress();
}
