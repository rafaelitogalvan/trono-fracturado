import { create } from 'zustand';

export const ECONOMY_KEY = 'trono-fracturado.economy.v1';

export const WELCOME_COINS = 100;

export const HINT_COST = 25;

export const FREE_HINTS_PER_MATCH = 1;

export const CLASSIC_WIN_REWARD = 25;

export const CHAPTER_REWARD = 60;

export const REWARDED_AD_COINS = 50;

export const AD_SIMULATION_MS = 900;

export type RewardKind = 'classic' | 'chapter' | 'ad' | 'refund';

export interface CoinReward {
  kind: RewardKind;
  amount: number;
}

export interface HintPurchase {
  granted: boolean;
  free: boolean;
  coins: number;
}

interface StoredEconomy {
  coins: number;
  lifetime: number;
}

interface RewardedAdBridge {
  showRewardedAd: () => void;
}

declare global {
  interface Window {
    TronoAds?: RewardedAdBridge;
    onAdRewardEarned?: (amount: number) => void;
  }
}

function storage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

function clampCoins(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : WELCOME_COINS;
}

export function loadEconomy(): StoredEconomy {
  const store = storage();
  if (!store) return { coins: WELCOME_COINS, lifetime: WELCOME_COINS };
  try {
    const raw = store.getItem(ECONOMY_KEY);
    if (!raw) return { coins: WELCOME_COINS, lifetime: WELCOME_COINS };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return { coins: WELCOME_COINS, lifetime: WELCOME_COINS };
    const candidate = parsed as Partial<StoredEconomy>;
    const coins = clampCoins(candidate.coins);
    return { coins, lifetime: clampCoins(candidate.lifetime ?? coins) };
  } catch {
    return { coins: WELCOME_COINS, lifetime: WELCOME_COINS };
  }
}

export function saveEconomy(state: StoredEconomy): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(ECONOMY_KEY, JSON.stringify({ coins: state.coins, lifetime: state.lifetime }));
  } catch {
    return;
  }
}

export function adBridgeAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof window.TronoAds?.showRewardedAd === 'function';
}

export interface EconomyStore {
  coins: number;
  lifetime: number;
  freeHintsLeft: number;
  lastReward: CoinReward | null;
  pendingAd: boolean;
  addCoins: (amount: number, kind?: RewardKind) => CoinReward;
  spendCoins: (amount: number) => boolean;
  startMatch: () => void;
  requestHint: () => HintPurchase;
  grantClassicWin: (quick?: boolean) => CoinReward;
  grantChapter: () => CoinReward;
  creditAdReward: (amount?: number) => CoinReward;
  watchRewardedAd: (simulateMs?: number) => Promise<CoinReward | null>;
  clearReward: () => void;
  resetWallet: () => void;
}

const initial = loadEconomy();

function persist(coins: number, lifetime: number): void {
  saveEconomy({ coins, lifetime });
}

export const useEconomyStore = create<EconomyStore>((set, get) => ({
  coins: initial.coins,
  lifetime: initial.lifetime,
  freeHintsLeft: FREE_HINTS_PER_MATCH,
  lastReward: null,
  pendingAd: false,

  addCoins: (amount, kind = 'ad') => {
    const delta = Math.max(0, Math.floor(amount));
    const coins = get().coins + delta;
    const lifetime = get().lifetime + delta;
    persist(coins, lifetime);
    const reward: CoinReward = { kind, amount: delta };
    set({ coins, lifetime, lastReward: reward });
    return reward;
  },

  spendCoins: (amount) => {
    const cost = Math.max(0, Math.floor(amount));
    const coins = get().coins;
    if (coins < cost) return false;
    persist(coins - cost, get().lifetime);
    set({ coins: coins - cost });
    return true;
  },

  startMatch: () => {
    set({ freeHintsLeft: FREE_HINTS_PER_MATCH, pendingAd: false });
  },

  requestHint: () => {
    const state = get();
    if (state.freeHintsLeft > 0) {
      set({ freeHintsLeft: state.freeHintsLeft - 1 });
      return { granted: true, free: true, coins: state.coins };
    }
    if (state.coins >= HINT_COST) {
      const coins = state.coins - HINT_COST;
      persist(coins, state.lifetime);
      set({ coins });
      return { granted: true, free: false, coins };
    }
    set({ pendingAd: true });
    return { granted: false, free: false, coins: state.coins };
  },

  grantClassicWin: () => {
    const reward = get().addCoins(CLASSIC_WIN_REWARD, 'classic');
    return reward;
  },

  grantChapter: () => get().addCoins(CHAPTER_REWARD, 'chapter'),

  creditAdReward: (amount = REWARDED_AD_COINS) => {
    const reward = get().addCoins(amount, 'ad');
    set({ pendingAd: false });
    return reward;
  },

  watchRewardedAd: (simulateMs = AD_SIMULATION_MS) =>
    new Promise<CoinReward | null>((resolve) => {
      const bridge = typeof window !== 'undefined' ? window.TronoAds : undefined;
      if (bridge && typeof bridge.showRewardedAd === 'function') {
        if (typeof window !== 'undefined') {
          window.onAdRewardEarned = (amount: number) => {
            const reward = get().creditAdReward(Number.isFinite(amount) && amount > 0 ? amount : REWARDED_AD_COINS);
            window.onAdRewardEarned = undefined;
            resolve(reward);
          };
        }
        try {
          bridge.showRewardedAd();
        } catch {
          if (typeof window !== 'undefined') window.onAdRewardEarned = undefined;
          resolve(null);
        }
        return;
      }
      if (typeof window === 'undefined' || typeof setTimeout !== 'function') {
        resolve(null);
        return;
      }
      setTimeout(() => {
        resolve(get().creditAdReward());
      }, simulateMs);
    }),

  clearReward: () => {
    set({ lastReward: null });
  },

  resetWallet: () => {
    persist(WELCOME_COINS, WELCOME_COINS);
    set({ coins: WELCOME_COINS, lifetime: WELCOME_COINS, freeHintsLeft: FREE_HINTS_PER_MATCH, lastReward: null, pendingAd: false });
  },
}));

export function hintPriceLabel(): string {
  const state = useEconomyStore.getState();
  return state.freeHintsLeft > 0 ? 'Gratis' : String(HINT_COST);
}
