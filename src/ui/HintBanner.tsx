import type { JSX } from 'react';
import { HINT_COST, useEconomyStore } from '../store/useEconomyStore';
import { useGameStore } from '../store/useGameStore';
import { GameIcon } from './GameIcon';

export function HintBanner(): JSX.Element | null {
  const hint = useGameStore((state) => state.activeHint);
  const clearHint = useGameStore((state) => state.clearHint);
  const applyHint = useGameStore((state) => state.applyHint);
  const needsCoins = useGameStore((state) => state.hintNeedsCoins);
  const dismissCoins = useGameStore((state) => state.dismissHintCoins);
  const coins = useEconomyStore((state) => state.coins);
  const freeHintsLeft = useEconomyStore((state) => state.freeHintsLeft);
  const lastReward = useEconomyStore((state) => state.lastReward);

  if (hint) {
    return (
      <aside className="hint-banner" role="status" aria-live="polite">
        <div className="hint-banner-head">
          <span className="hint-banner-glyph" aria-hidden="true">✦</span>
          <strong>{hint.title}</strong>
          <button type="button" className="hint-banner-close" aria-label="Cerrar pista" onClick={clearHint}>
            ×
          </button>
        </div>
        <p className="hint-banner-text">{hint.explanation}</p>
        <div className="hint-banner-foot">
          <span className="hint-banner-move">
            {hint.best.san} · {hint.best.from}→{hint.best.to}
          </span>
          <button type="button" className="hint-banner-apply" onClick={applyHint}>
            Aplicar jugada
          </button>
        </div>
      </aside>
    );
  }

  if (!needsCoins) return null;

  return (
    <aside className="hint-banner is-shop" role="dialog" aria-label="Monedas insuficientes">
      <div className="hint-banner-head">
        <span className="hint-banner-glyph" aria-hidden="true">◉</span>
        <strong>Sin monedas suficientes</strong>
        <button type="button" className="hint-banner-close" aria-label="Cerrar" onClick={dismissCoins}>
          ×
        </button>
      </div>
      <p className="hint-banner-text">
        Te quedan {coins} monedas y cada pista cuesta {HINT_COST}. Mira un anuncio para sumar 50 más.
      </p>
      <div className="hint-banner-foot">
        <span className="hint-banner-move">Pista gratuita: {freeHintsLeft > 0 ? 'disponible' : 'agotada'}</span>
        <button
          type="button"
          className="hint-banner-apply"
          onClick={() => {
            void useEconomyStore.getState().watchRewardedAd();
          }}
        >
          Ver anuncio (+50)
        </button>
      </div>
      {lastReward ? <p className="hint-banner-text is-reward">+{lastReward.amount} monedas acreditadas</p> : null}
    </aside>
  );
}

export function HintWalletBadge(): JSX.Element {
  const coins = useEconomyStore((state) => state.coins);
  const freeHintsLeft = useEconomyStore((state) => state.freeHintsLeft);
  return (
    <span className="hint-wallet" aria-label={`${coins} monedas`}>
      <GameIcon name="hint" />
      <span className="hint-wallet-price">{freeHintsLeft > 0 ? 'Gratis' : HINT_COST}</span>
      <span className="hint-wallet-coins">◉ {coins}</span>
    </span>
  );
}
