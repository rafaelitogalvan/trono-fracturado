import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getAmbience } from '../campaign/ambience';
import { atlasNode } from '../campaign/atlas';
import type { TerrainKind } from '../campaign/atlas';
import type { Chapter } from '../campaign/chapters';
import { commanderText } from '../campaign/chapters';
import { CHARACTERS } from '../campaign/characters';
import type { Character } from '../campaign/characters';
import { getCosmetic } from '../campaign/cosmetics';
import { dialogueRecording } from '../campaign/narration';
import { soundEngine } from '../audio/SoundEngine';
import { playInterfaceSound } from '../audio/useSoundBridge';
import type { BattleReport } from '../store/useCampaignStore';
import { useTypewriter } from './hooks';
import { useCommander } from '../store/useAvatarStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { PortraitAvatar } from './PortraitAvatar';

interface StoryCutsceneProps {
  chapter: Chapter;
  mode: 'prologue' | 'epilogue';
  report?: BattleReport | null;
  onComplete: () => void;
  onAbort: () => void;
}

function Backdrop({ terrain }: { terrain: TerrainKind }): JSX.Element {
  return (
    <svg className="cutscene-backdrop" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="cutscene-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0a0809" />
          <stop offset="55%" stopColor="#1b1210" />
          <stop offset="100%" stopColor="#060405" />
        </linearGradient>
      </defs>
      <rect width="100" height="60" fill="url(#cutscene-sky)" />
      {terrain === 'bridge' ? (
        <>
          <path d="M0 46 Q25 40 50 46 T100 44 V60 H0 Z" fill="#0c0a09" />
          <path d="M0 52 Q34 46 64 51 T100 49" fill="none" stroke="#b1511f" strokeWidth="0.8" opacity="0.7" />
          <path d="M34 44 Q42 36 50 44 M46 44 Q54 34 62 44" fill="none" stroke="#3a322a" strokeWidth="0.7" />
        </>
      ) : null}
      {terrain === 'cathedral' ? (
        <>
          <path d="M8 60 V26 L14 18 L20 26 V60 Z M78 60 V22 L84 14 L90 22 V60 Z" fill="#0d0b0a" stroke="#463a2c" strokeWidth="0.3" />
          <path d="M38 60 V30 Q50 18 62 30 V60 Z" fill="#100d0b" stroke="#463a2c" strokeWidth="0.3" />
          <path d="M50 30 V12 M47 16 H53" stroke="#7a6242" strokeWidth="0.4" />
        </>
      ) : null}
      {terrain === 'citadel' ? (
        <>
          <path d="M0 60 V38 H12 V30 H24 V36 H36 V24 H44 V34 H58 V28 H70 V38 H82 V30 H100 V60 Z" fill="#0c0908" stroke="#3f2c1e" strokeWidth="0.3" />
          <path d="M44 60 V40 Q50 32 56 40 V60 Z" fill="#e08b3c" opacity="0.25" />
          <circle cx="50" cy="30" r="6" fill="#e08b3c" opacity="0.18" />
        </>
      ) : null}
      {terrain === 'fortress' ? (
        <>
          <path d="M6 60 L22 22 L30 60 Z M74 60 L88 26 L96 60 Z" fill="#0d0c0b" />
          <path d="M30 60 V44 H42 V38 H54 V46 H64 V60 Z" fill="#0a0908" stroke="#3c3630" strokeWidth="0.3" />
          <path d="M0 6 L6 26 M14 2 L20 22 M88 4 L94 24" stroke="#6c7f96" strokeWidth="0.4" opacity="0.45" />
        </>
      ) : null}
      {terrain === 'pass' ? (
        <>
          <path d="M0 60 L18 26 L34 60 Z M24 60 L44 16 L64 60 Z M62 60 L82 22 L100 60 Z" fill="#0d0b0a" />
          <circle cx="74" cy="16" r="7" fill="#e0a45a" opacity="0.16" />
        </>
      ) : null}
      <rect width="100" height="60" fill="#050406" opacity="0.45" />
    </svg>
  );
}

export function StoryCutscene({
  chapter,
  mode,
  report,
  onComplete,
  onAbort,
}: StoryCutsceneProps): JSX.Element {
  const lines = mode === 'prologue' ? chapter.prologue : chapter.epilogue;
  const [index, setIndex] = useState(0);
  const current = lines[Math.min(index, lines.length - 1)];
  const commander: Character = useCommander();
  const speaker = current.speaker === 'alistair' ? commander : CHARACTERS[current.speaker];
  const narrationVolume = useSettingsStore((state) => state.narrationVolume);
  const muted = useSettingsStore((state) => state.muted);
  const typed = useTypewriter(commanderText(current.text, commander.name), 29);
  const clip = dialogueRecording(chapter.id, mode, index, commander.id, current.text);
  const source = clip.url;
  const narration = useRef<HTMLAudioElement | null>(null);
  const left = CHARACTERS[chapter.rival];
  const right = speaker.id !== left.id ? speaker : commander;
  const ambience = getAmbience(chapter.ambience);
  const node = atlasNode(chapter.id);
  const isLast = index >= lines.length - 1;
  const reward = report?.reward ? getCosmetic(report.reward) : null;

  useEffect(() => {
    soundEngine.play('page', 0.5);
  }, [index, mode]);

  useEffect(() => {
    return () => {
      soundEngine.duckMusic(false);
    };
  }, []);

  useEffect(() => {
    if (!source) return;
    const audio = new Audio(source);
    narration.current = audio;
    return () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      narration.current = null;
    };
  }, [source]);

  useEffect(() => {
    const audio = narration.current;
    if (!audio) return;
    audio.volume = muted ? 0 : narrationVolume;
    if (audio.volume > 0) {
      soundEngine.duckMusic(true);
      void audio.play().catch(() => undefined);
    } else {
      audio.pause();
      soundEngine.duckMusic(false);
    }
    return () => {
      soundEngine.duckMusic(false);
    };
  }, [muted, narrationVolume, source]);

  const advance = (): void => {
    if (!typed.done) {
      typed.skip();
      return;
    }
    if (isLast) {
      onComplete();
      return;
    }
    setIndex((value) => value + 1);
  };

  return (
    <main
      className={`cutscene is-${mode} is-${speaker.faction}`}
      style={{
        background: `radial-gradient(circle at 50% 18%, ${ambience.background} 0%, #050406 72%)`,
      }}
      onClick={advance}
    >
      <Backdrop terrain={node?.terrain ?? 'pass'} />

      <header className="cutscene-header">
        <div>
          <p className="cutscene-eyebrow">
            {chapter.subtitle} · {mode === 'prologue' ? 'Prólogo' : 'Epílogo'}
          </p>
          <h1 className="cutscene-title">{chapter.title}</h1>
          <p className="cutscene-region">
            {node?.region ?? ambience.label} · {node?.landmark ?? ambience.label}
          </p>
        </div>
        <button
          type="button"
          className="ghost-button"
          onClick={(event) => {
            event.stopPropagation();
            playInterfaceSound();
            onComplete();
          }}
        >
          Saltar cinemática
        </button>
      </header>

      <div className="cutscene-stage">
        <motion.div
          className={`cutscene-figure is-left ${speaker.id === left.id ? 'is-speaking' : 'is-idle'}`}
          animate={{ x: speaker.id === left.id ? 10 : 0, scale: speaker.id === left.id ? 1 : 0.94 }}
          transition={{ type: 'spring', stiffness: 140, damping: 20 }}
        >
          <PortraitAvatar
            character={left}
            size={232}
            dimmed={speaker.id !== left.id}
            speaking={speaker.id === left.id}
          />
          <p className="cutscene-figure-name">{left.name}</p>
        </motion.div>

        <motion.div
          className={`cutscene-figure is-right ${speaker.id === right.id ? 'is-speaking' : 'is-idle'}`}
          animate={{ x: speaker.id === right.id ? -10 : 0, scale: speaker.id === right.id ? 1 : 0.94 }}
          transition={{ type: 'spring', stiffness: 140, damping: 20 }}
        >
          <PortraitAvatar
            character={right}
            size={232}
            dimmed={speaker.id !== right.id}
            speaking={speaker.id === right.id}
          />
          <p className="cutscene-figure-name">{right.name}</p>
        </motion.div>
      </div>

      <section className="cutscene-dialogue" onClick={(event) => event.stopPropagation()}>
        <div className="cutscene-speaker">
          <span className="cutscene-speaker-name">{speaker.name}</span>
          <span className="cutscene-speaker-title">{speaker.title}</span>
        </div>
        <AnimatePresence mode="wait">
          <motion.p
            key={`${mode}-${index}`}
            className="cutscene-line"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            {typed.shown}
            {!typed.done ? <span className="cutscene-caret" aria-hidden="true" /> : null}
          </motion.p>
        </AnimatePresence>

        {mode === 'epilogue' && report ? (
          <div className="cutscene-report">
            <p className="cutscene-report-headline">{report.headline}</p>
            <p className="cutscene-report-detail">{report.detail}</p>
            {reward ? (
              <p className="cutscene-report-reward">
                <span className="reward-swatch reward-swatch-small" style={{ background: reward.swatch }} />
                Reliquia obtenida: {reward.name}
              </p>
            ) : null}
            {report.coins > 0 ? (
              <p className="cutscene-report-coins">◉ +{report.coins} monedas de oro acreditadas</p>
            ) : null}
          </div>
        ) : null}

        <div className="cutscene-actions">
          <button type="button" className="ghost-button" onClick={onAbort}>Volver al mapa</button>
          <span className="cutscene-progress">
            {Math.min(index + 1, lines.length)} / {lines.length}
          </span>
          <button
            type="button"
            className="ghost-button is-primary"
            onClick={() => {
              playInterfaceSound();
              advance();
            }}
          >
            {isLast && typed.done ? (mode === 'prologue' ? 'A la batalla' : 'Cerrar crónica') : 'Continuar'}
          </button>
        </div>
      </section>
    </main>
  );
}
