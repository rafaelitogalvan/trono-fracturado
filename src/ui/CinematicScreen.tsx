import { useMemo, useState } from 'react';
import type { JSX } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getAmbience } from '../campaign/ambience';
import type { Chapter } from '../campaign/chapters';
import { CHARACTERS } from '../campaign/characters';
import type { Character, CharacterId } from '../campaign/characters';
import { getCosmetic } from '../campaign/cosmetics';
import type { BattleReport } from '../store/useCampaignStore';
import { Portrait } from './Portrait';
import { useTypewriter } from './hooks';

interface CinematicScreenProps {
  chapter: Chapter;
  mode: 'prologue' | 'epilogue';
  report?: BattleReport | null;
  onComplete: () => void;
  onAbort: () => void;
}

function speakersOf(chapter: Chapter, mode: 'prologue' | 'epilogue'): Character[] {
  const lines = mode === 'prologue' ? chapter.prologue : chapter.epilogue;
  const seen = new Set<CharacterId>();
  const list: Character[] = [];
  for (const line of lines) {
    if (seen.has(line.speaker)) continue;
    seen.add(line.speaker);
    list.push(CHARACTERS[line.speaker]);
  }
  return list;
}

export function CinematicScreen({
  chapter,
  mode,
  report,
  onComplete,
  onAbort,
}: CinematicScreenProps): JSX.Element {
  const lines = mode === 'prologue' ? chapter.prologue : chapter.epilogue;
  const [index, setIndex] = useState(0);
  const [lineIndex, setLineIndex] = useState(0);
  const current = lines[Math.min(index, lines.length - 1)];
  const speaker = CHARACTERS[current.speaker];
  const participants = useMemo(() => speakersOf(chapter, mode), [chapter, mode]);
  const ambience = getAmbience(chapter.ambience);
  const typed = useTypewriter(current.text, 16);
  const isLast = index >= lines.length - 1;
  const reward = report?.reward ? getCosmetic(report.reward) : null;

  const advance = (): void => {
    if (!typed.done) {
      typed.skip();
      return;
    }
    if (isLast) {
      onComplete();
      return;
    }
    setLineIndex((value) => value + 1);
    setIndex((value) => value + 1);
  };

  return (
    <main className={`cinematic cinematic-${mode}`} data-ambience={ambience.id}>
      <div className="cinematic-veil" aria-hidden="true" />
      <header className="cinematic-header">
        <p className="cinematic-eyebrow">
          {chapter.subtitle} · {ambience.label}
        </p>
        <h1 className="cinematic-title">{chapter.title}</h1>
        <p className="cinematic-briefing">
          {mode === 'prologue' ? chapter.briefing : `Objetivo: ${chapter.objective.label}. ${chapter.objective.description}`}
        </p>
      </header>

      <div className="cinematic-body">
        <aside className="cinematic-cast" aria-label="Comandantes">
          {participants.map((character) => (
            <motion.div
              key={character.id}
              className={`cast-card ${character.id === speaker.id ? 'is-speaking' : ''}`}
              animate={{ scale: character.id === speaker.id ? 1 : 0.92 }}
              transition={{ type: 'spring', stiffness: 180, damping: 20 }}
            >
              <Portrait character={character} size={132} dimmed={character.id !== speaker.id} />
              <p className="cast-name">{character.name}</p>
              <p className="cast-title">{character.title}</p>
            </motion.div>
          ))}
        </aside>

        <section className="cinematic-stage">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${current.speaker}-${lineIndex}`}
              className="dialogue"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28 }}
            >
              <div className="dialogue-portrait">
                <Portrait character={speaker} size={104} />
              </div>
              <div className="dialogue-copy">
                <p className="dialogue-speaker">{speaker.name}</p>
                <p className="dialogue-role">{speaker.title}</p>
                <p className="dialogue-text">
                  {typed.shown}
                  {typed.done ? null : <span className="dialogue-caret" aria-hidden="true" />}
                </p>
              </div>
            </motion.div>
          </AnimatePresence>

          {mode === 'epilogue' && report ? (
            <motion.div
              className={`cinematic-report ${report.cleared ? 'is-victory' : 'is-defeat'}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <p className="report-eyebrow">{report.cleared ? 'Capítulo cerrado' : 'Capítulo pendiente'}</p>
              <h2 className="report-title">{report.headline}</h2>
              <p className="report-detail">{report.detail}</p>
              <p className="report-meta">
                {report.plies > 0 ? `${Math.ceil(report.plies / 2)} jugadas registradas · ` : ''}
                {report.cleared ? 'Crónica guardada en el archivo del reino' : 'La crónica exige otra intentona'}
              </p>
              {reward ? (
                <div className="reward-card">
                  <span className="reward-swatch" style={{ background: reward.swatch, boxShadow: `0 0 24px ${reward.rune}` }} />
                  <div>
                    <p className="reward-name">Recompensa: {reward.name}</p>
                    <p className="reward-copy">{reward.description}</p>
                  </div>
                </div>
              ) : null}
              {report.campaignComplete ? (
                <p className="report-final">La campaña ha terminado. El trono fracturado ya tiene crónica.</p>
              ) : null}
            </motion.div>
          ) : null}

          <div className="cinematic-actions">
            <button type="button" className="ghost-button" onClick={onAbort}>
              Abandonar
            </button>
            <span className="cinematic-progress">
              {index + 1} / {lines.length}
            </span>
            <button type="button" className="ghost-button is-primary" onClick={advance}>
              {isLast ? (mode === 'prologue' ? 'A la batalla' : 'Cerrar la crónica') : 'Continuar'}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
