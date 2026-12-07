import { useState } from 'react';
import type { JSX } from 'react';
import { motion } from 'framer-motion';
import { getAmbience } from '../campaign/ambience';
import { CHAPTERS } from '../campaign/chapters';
import { CHARACTERS } from '../campaign/characters';
import { getCosmetic } from '../campaign/cosmetics';
import { isChapterUnlocked } from '../campaign/progress';
import { BOT_PROFILES } from '../core/BotAI';
import { useCampaignStore } from '../store/useCampaignStore';
import { playInterfaceSound } from '../audio/useSoundBridge';
import { Portrait } from './Portrait';

interface ChapterSelectProps {
  onOpen: (chapterId: string) => void;
  onBack: () => void;
}

export function ChapterSelect({ onOpen, onBack }: ChapterSelectProps): JSX.Element {
  const progress = useCampaignStore((state) => state.progress);
  const isUnlocked = useCampaignStore((state) => state.isUnlocked);
  const selectCosmetic = useCampaignStore((state) => state.selectCosmetic);
  const selectedCosmetic = useCampaignStore((state) => state.selectedCosmetic);
  const resetCampaign = useCampaignStore((state) => state.resetCampaign);
  const campaignComplete = useCampaignStore((state) => state.campaignComplete());
  const [confirmReset, setConfirmReset] = useState(false);

  const unlockedCount = CHAPTERS.filter((chapter) => isChapterUnlocked(progress, chapter.id)).length;

  return (
    <main className="chapters">
      <header className="chapters-header">
        <button type="button" className="ghost-button" onClick={onBack}>
          ← Campamento
        </button>
        <div>
          <p className="chapters-eyebrow">Modo Historia</p>
          <h1 className="chapters-title">Crónicas del Trono Fracturado</h1>
          <p className="chapters-subtitle">
            {progress.completed.length} de {CHAPTERS.length} capítulos escritos · {unlockedCount} disponibles
            {campaignComplete ? ' · crónica completa' : ''}
          </p>
        </div>
        <div className="chapters-header-actions">
          {confirmReset ? (
            <>
              <button
                type="button"
                className="ghost-button is-danger"
                onClick={() => {
                  resetCampaign();
                  setConfirmReset(false);
                }}
              >
                Confirmar borrado
              </button>
              <button type="button" className="ghost-button" onClick={() => setConfirmReset(false)}>
                Cancelar
              </button>
            </>
          ) : (
            <button type="button" className="ghost-button" onClick={() => setConfirmReset(true)}>
              Reiniciar campaña
            </button>
          )}
        </div>
      </header>

      <section className="chapter-grid">
        {CHAPTERS.map((chapter) => {
          const unlocked = isUnlocked(chapter.id);
          const completed = progress.completed.includes(chapter.id);
          const ambience = getAmbience(chapter.ambience);
          const rival = CHARACTERS[chapter.rival];
          const reward = getCosmetic(chapter.reward);
          const profile = BOT_PROFILES[chapter.difficulty];
          const best = progress.bestPlies[chapter.id];
          return (
            <motion.article
              key={chapter.id}
              className={`chapter-card ${unlocked ? 'is-unlocked' : 'is-locked'} ${completed ? 'is-complete' : ''}`}
              whileHover={unlocked ? { y: -4 } : undefined}
              transition={{ type: 'spring', stiffness: 200, damping: 22 }}
            >
              <div className="chapter-portrait">
                <Portrait character={rival} size={96} dimmed={!unlocked} />
              </div>
              <div className="chapter-copy">
                <p className="chapter-index">
                  {chapter.subtitle} · {ambience.label}
                </p>
                <h2 className="chapter-name">{chapter.title}</h2>
                <p className="chapter-objective">
                  <span className={`objective-tag objective-${chapter.objective.kind}`}>
                    {chapter.objective.kind === 'hunt' ? 'Caza' : 'Mate'}
                  </span>
                  {chapter.objective.label}
                </p>
                <p className="chapter-briefing">{chapter.briefing}</p>
                <p className="chapter-meta">
                  {profile.label} · ELO {profile.rating} · {rival.name}
                  {best ? ` · mejor: ${Math.ceil(best / 2)} jugadas` : ''}
                </p>
                {reward ? (
                  <p className={`chapter-reward ${completed ? 'is-earned' : ''}`}>
                    <span className="reward-swatch reward-swatch-small" style={{ background: reward.swatch }} />
                    {completed ? 'Desbloqueado' : 'Recompensa'}: {reward.name}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                className="ghost-button is-primary chapter-play"
                disabled={!unlocked}
                onClick={() => {
                  playInterfaceSound();
                  onOpen(chapter.id);
                }}
              >
                {!unlocked ? 'Sellado' : completed ? 'Repetir' : 'Cabalgar'}
              </button>
            </motion.article>
          );
        })}
      </section>

      <section className="wardrobe">
        <h2 className="panel-title">Arsenal ceremonial</h2>
        <p className="panel-hint">
          Las recompensas de capítulo recorren las runas de tus piezas. Elige el acabado activo.
        </p>
        <div className="wardrobe-grid">
          <button
            type="button"
            className={`cosmetic-card ${selectedCosmetic === null ? 'is-active' : ''}`}
            onClick={() => {
              selectCosmetic(null);
            }}
          >
            <span className="cosmetic-swatch" style={{ background: '#6f6f7a' }} />
            <span className="cosmetic-name">Acero de ordenanza</span>
            <span className="cosmetic-copy">Sin runas añadidas.</span>
          </button>
          {progress.cosmetics.map((id) => {
            const cosmetic = getCosmetic(id);
            if (!cosmetic) return null;
            return (
              <button
                type="button"
                key={id}
                className={`cosmetic-card ${selectedCosmetic === id ? 'is-active' : ''}`}
                onClick={() => {
                  selectCosmetic(id);
                }}
              >
                <span className="cosmetic-swatch" style={{ background: cosmetic.swatch, boxShadow: `0 0 18px ${cosmetic.rune}` }} />
                <span className="cosmetic-name">{cosmetic.name}</span>
                <span className="cosmetic-copy">{cosmetic.description}</span>
              </button>
            );
          })}
          {progress.cosmetics.length === 0 ? (
            <p className="panel-hint">Aún no has ganado ninguna reliquia. La ceniza espera.</p>
          ) : null}
        </div>
      </section>
    </main>
  );
}
