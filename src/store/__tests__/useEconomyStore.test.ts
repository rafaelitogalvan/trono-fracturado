import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHAPTER_REWARD,
  CLASSIC_WIN_REWARD,
  ECONOMY_KEY,
  HINT_COST,
  REWARDED_AD_COINS,
  WELCOME_COINS,
  adBridgeAvailable,
  loadEconomy,
  useEconomyStore,
} from '../useEconomyStore';

const memory = new Map<string, string>();
const fakeStorage = {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memory.set(key, value);
  },
  removeItem: (key: string) => {
    memory.delete(key);
  },
  clear: () => memory.clear(),
  key: (index: number) => [...memory.keys()][index] ?? null,
  get length() {
    return memory.size;
  },
};

beforeAll(() => {
  vi.stubGlobal('localStorage', fakeStorage);
  vi.stubGlobal('window', globalThis as unknown as Window);
});

function resetStore(): void {
  useEconomyStore.setState({
    coins: WELCOME_COINS,
    lifetime: WELCOME_COINS,
    freeHintsLeft: 1,
    lastReward: null,
    pendingAd: false,
  });
}

describe('economía · monedero de monedas de oro', () => {
  beforeEach(() => {
    memory.clear();
    resetStore();
  });

  afterEach(() => {
    vi.useRealTimers();
    delete window.TronoAds;
    delete window.onAdRewardEarned;
  });

  it('arranca con el saldo de bienvenida', () => {
    expect(loadEconomy().coins).toBe(WELCOME_COINS);
    expect(useEconomyStore.getState().coins).toBe(WELCOME_COINS);
  });

  it('concede una pista gratuita por partida y luego cobra', () => {
    const store = useEconomyStore.getState();
    const first = store.requestHint();
    expect(first.granted).toBe(true);
    expect(first.free).toBe(true);
    expect(useEconomyStore.getState().coins).toBe(WELCOME_COINS);

    const second = useEconomyStore.getState().requestHint();
    expect(second.granted).toBe(true);
    expect(second.free).toBe(false);
    expect(useEconomyStore.getState().coins).toBe(WELCOME_COINS - HINT_COST);
  });

  it('reabre la pista gratuita al empezar otra partida', () => {
    useEconomyStore.getState().requestHint();
    expect(useEconomyStore.getState().freeHintsLeft).toBe(0);
    useEconomyStore.getState().startMatch();
    expect(useEconomyStore.getState().freeHintsLeft).toBe(1);
    expect(useEconomyStore.getState().requestHint().free).toBe(true);
  });

  it('bloquea la pista y marca pendingAd cuando no hay saldo', () => {
    useEconomyStore.setState({ coins: 0, freeHintsLeft: 0 });
    const purchase = useEconomyStore.getState().requestHint();
    expect(purchase.granted).toBe(false);
    expect(useEconomyStore.getState().pendingAd).toBe(true);
    expect(useEconomyStore.getState().coins).toBe(0);
  });

  it('acredita la recompensa de victoria y de capítulo', () => {
    const before = useEconomyStore.getState().coins;
    const win = useEconomyStore.getState().grantClassicWin();
    expect(win.amount).toBe(CLASSIC_WIN_REWARD);
    expect(useEconomyStore.getState().coins).toBe(before + CLASSIC_WIN_REWARD);

    const chapter = useEconomyStore.getState().grantChapter();
    expect(chapter.amount).toBe(CHAPTER_REWARD);
    expect(useEconomyStore.getState().coins).toBe(before + CLASSIC_WIN_REWARD + CHAPTER_REWARD);
    expect(useEconomyStore.getState().lastReward?.kind).toBe('chapter');
  });

  it('persiste el saldo en localStorage', () => {
    useEconomyStore.getState().addCoins(40, 'ad');
    const raw = localStorage.getItem(ECONOMY_KEY);
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw ?? '{}') as { coins: number };
    expect(parsed.coins).toBe(WELCOME_COINS + 40);
    expect(loadEconomy().coins).toBe(WELCOME_COINS + 40);
  });

  it('simula el anuncio recompensado cuando no hay puente nativo', async () => {
    vi.useFakeTimers();
    expect(adBridgeAvailable()).toBe(false);
    const promise = useEconomyStore.getState().watchRewardedAd(500);
    await vi.advanceTimersByTimeAsync(600);
    const reward = await promise;
    expect(reward?.amount).toBe(REWARDED_AD_COINS);
    expect(useEconomyStore.getState().coins).toBe(WELCOME_COINS + REWARDED_AD_COINS);
  });

  it('usa el puente TronoAds y acredita la devolución nativa', async () => {
    const calls: number[] = [];
    window.TronoAds = {
      showRewardedAd: () => {
        calls.push(1);
        window.onAdRewardEarned?.(REWARDED_AD_COINS);
      },
    };
    expect(adBridgeAvailable()).toBe(true);
    const reward = await useEconomyStore.getState().watchRewardedAd();
    expect(calls).toHaveLength(1);
    expect(reward?.amount).toBe(REWARDED_AD_COINS);
    expect(useEconomyStore.getState().coins).toBe(WELCOME_COINS + REWARDED_AD_COINS);
    expect(useEconomyStore.getState().pendingAd).toBe(false);
  });

  it('no deja saldo negativo al gastar de más', () => {
    useEconomyStore.setState({ coins: 10 });
    expect(useEconomyStore.getState().spendCoins(25)).toBe(false);
    expect(useEconomyStore.getState().coins).toBe(10);
    expect(useEconomyStore.getState().spendCoins(10)).toBe(true);
    expect(useEconomyStore.getState().coins).toBe(0);
  });
});
