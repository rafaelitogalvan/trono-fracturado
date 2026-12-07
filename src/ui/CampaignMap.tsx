import { useMemo, useState } from 'react';
import type { JSX } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { getAmbience } from '../campaign/ambience';
import { ATLAS_NODES, NODE_STATE_LABEL, nodeState, routeBetween, routePath, sampleRoute } from '../campaign/atlas';
import type { TerrainKind } from '../campaign/atlas';
import { CHAPTERS, commanderText, getChapter } from '../campaign/chapters';
import { CHARACTERS } from '../campaign/characters';
import { getCosmetic } from '../campaign/cosmetics';
import { BOT_PROFILES } from '../core/BotAI';
import { playInterfaceSound } from '../audio/useSoundBridge';
import { useCampaignStore } from '../store/useCampaignStore';
import { useCommander } from '../store/useAvatarStore';
import { AvatarSelector } from './AvatarSelector';
import { Crest } from './Crest';
import { OrnamentDivider, OrnamentFrame } from './OrnamentFrame';
import { useEconomyStore } from '../store/useEconomyStore';
import { PortraitAvatar } from './PortraitAvatar';

interface CampaignMapProps {
  onOpen: (chapterId: string) => void;
  onBack: () => void;
}

const NODE_SHORT = ['Frontera', 'Puente', 'Paso', 'Catedral', 'Trono'];

const OBJECTIVE_LABEL: Record<string, string> = {
  checkmate: 'Mate',
  hunt: 'Caza al Comandante',
};

function Landmark({ terrain, x, y }: { terrain: TerrainKind; x: number; y: number }): JSX.Element {
  if (terrain === 'bridge') {
    return (
      <g transform={`translate(${x} ${y})`} className="map-landmark">
        <path d="M-6 2 Q0 -6 6 2" fill="none" stroke="#a8845a" strokeWidth="0.9" />
        <path d="M-6 2 V5 M6 2 V5 M-2 0 V4 M2 0 V4" stroke="#a8845a" strokeWidth="0.6" />
      </g>
    );
  }
  if (terrain === 'cathedral') {
    return (
      <g transform={`translate(${x} ${y})`} className="map-landmark">
        <path d="M-4 4 V-3 L-2 -6 L0 -3 L2 -6 L4 -3 V4 Z" fill="#3c342c" stroke="#a8845a" strokeWidth="0.6" />
        <path d="M0 -6 V-8" stroke="#a8845a" strokeWidth="0.6" />
      </g>
    );
  }
  if (terrain === 'citadel') {
    return (
      <g transform={`translate(${x} ${y})`} className="map-landmark">
        <rect x="-4" y="-3" width="8" height="7" fill="#2b241f" stroke="#c06a3a" strokeWidth="0.6" />
        <path d="M-4 -3 V-5 M-1 -3 V-5 M2 -3 V-5 M4 -3 V-5" stroke="#c06a3a" strokeWidth="0.6" />
      </g>
    );
  }
  if (terrain === 'fortress') {
    return (
      <g transform={`translate(${x} ${y})`} className="map-landmark">
        <rect x="-3.5" y="-3" width="7" height="7" fill="#332c26" stroke="#9c8b6f" strokeWidth="0.6" />
        <path d="M-1 4 V0 H1 V4" fill="#0f0c0a" stroke="#9c8b6f" strokeWidth="0.4" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x} ${y})`} className="map-landmark">
      <path d="M-2 4 V-2 M2 4 V-3" stroke="#9c8b6f" strokeWidth="0.6" />
      <circle cx="0" cy="-4" r="0.8" fill="#c8a86a" />
    </g>
  );
}

function MapArt(): JSX.Element {
  const route = useMemo(() => routePath(), []);
  return (
    <svg className="campaign-map-art" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="atlas-parchment" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#241c14" />
          <stop offset="45%" stopColor="#1b1510" />
          <stop offset="100%" stopColor="#0e0b09" />
        </linearGradient>
        <radialGradient id="atlas-glow" cx="0.72" cy="0.28" r="0.75">
          <stop offset="0%" stopColor="#8c4a1c" stopOpacity="0.35" />
          <stop offset="60%" stopColor="#3b1f10" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <filter id="atlas-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" seed="7" result="noise" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="0.16" />
          </feComponentTransfer>
        </filter>
        <linearGradient id="atlas-lava" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c0521f" />
          <stop offset="100%" stopColor="#5c1a08" />
        </linearGradient>
      </defs>

      <rect width="100" height="100" fill="url(#atlas-parchment)" />
      <rect width="100" height="100" fill="url(#atlas-glow)" />

      <g stroke="#5d4b36" strokeWidth="0.16" fill="none" opacity="0.55">
        <path d="M4 20 Q18 14 32 19 T60 16 T94 22" />
        <path d="M2 33 Q20 26 38 32 T70 29 T98 34" />
        <path d="M0 48 Q22 42 40 47 T74 44 T100 50" />
        <path d="M2 62 Q18 57 36 61 T66 58 T98 64" />
        <path d="M0 78 Q24 72 44 77 T78 74 T100 80" />
        <path d="M0 90 Q26 85 48 89 T82 86 T100 92" />
      </g>

      <g fill="none" stroke="#6f5d45" strokeWidth="0.22" opacity="0.6">
        <path d="M6 88 Q16 78 12 66 T26 46 Q34 36 30 26" />
        <path d="M92 84 Q82 72 86 60 T74 40 Q66 30 70 18" />
      </g>

      <g fill="#2c231b" stroke="#6b573f" strokeWidth="0.18">
        <path d="M8 40 L12 32 L16 40 Z" />
        <path d="M16 40 L20 31 L24 40 Z" />
        <path d="M24 40 L28 29 L32 40 Z" />
        <path d="M40 82 L44 74 L48 82 Z" />
        <path d="M48 82 L52 73 L56 82 Z" />
        <path d="M72 60 L76 51 L80 60 Z" />
        <path d="M80 60 L84 50 L88 60 Z" />
        <path d="M78 15 L82 7 L86 15 Z" />
      </g>

      <path
        d="M0 66 Q14 62 24 68 T46 72 Q58 74 66 68 T100 58"
        fill="none"
        stroke="url(#atlas-lava)"
        strokeWidth="1.1"
        opacity="0.55"
      />
      <path
        d="M0 66 Q14 62 24 68 T46 72 Q58 74 66 68 T100 58"
        fill="none"
        stroke="#e08b3c"
        strokeWidth="0.32"
        opacity="0.7"
      />

      <g fill="#15100c" stroke="#8a7355" strokeWidth="0.2">
        <path d="M63 40 V32 L69 28 L75 32 V40 Z" />
        <path d="M66 40 V35 H72 V40" fill="#0a0806" />
      </g>

      <path
        d={route}
        fill="none"
        stroke="#b99a63"
        strokeWidth="0.42"
        strokeDasharray="1.4 1.7"
        strokeLinecap="round"
        opacity="0.85"
      />

      {ATLAS_NODES.map((node) => (
        <Landmark key={`landmark-${node.chapterId}`} terrain={node.terrain} x={node.x + 3} y={node.y - 5} />
      ))}

      <rect width="100" height="100" filter="url(#atlas-grain)" opacity="0.55" />
    </svg>
  );
}

export function CampaignMap({ onOpen, onBack }: CampaignMapProps): JSX.Element {
  const progress = useCampaignStore((state) => state.progress);
  const isUnlocked = useCampaignStore((state) => state.isUnlocked);
  const selectCosmetic = useCampaignStore((state) => state.selectCosmetic);
  const selectedCosmetic = useCampaignStore((state) => state.selectedCosmetic);
  const resetCampaign = useCampaignStore((state) => state.resetCampaign);
  const campaignComplete = useCampaignStore((state) => state.campaignComplete());
  const [confirmReset, setConfirmReset] = useState(false);

  const defaultId = useMemo(() => {
    const pending = CHAPTERS.find((chapter) => !progress.completed.includes(chapter.id) && isUnlocked(chapter.id));
    return (pending ?? CHAPTERS[CHAPTERS.length - 1]).id;
  }, [isUnlocked, progress.completed]);

  const commander = useCommander();
  const coins = useEconomyStore((state) => state.coins);
  const reduceMotion = useReducedMotion();
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(defaultId);
  const [positionId, setPositionId] = useState(defaultId);
  const [destination, setDestination] = useState<string | null>(null);
  const route = destination ? routeBetween(positionId, destination) : [];
  const trail = sampleRoute(route);
  const position = ATLAS_NODES.find((entry) => entry.chapterId === positionId) ?? ATLAS_NODES[0];

  function chooseChapter(id: string): void {
    if (destination) return;
    playInterfaceSound();
    if (!isUnlocked(id) || positionId === id || reduceMotion) {
      setSelectedId(id);
      if (isUnlocked(id)) setPositionId(id);
      return;
    }
    setDestination(id);
  }
  const chapter = getChapter(selectedId) ?? CHAPTERS[0];
  const node = ATLAS_NODES.find((entry) => entry.chapterId === chapter.id) ?? ATLAS_NODES[0];
  const rival = CHARACTERS[chapter.rival];
  const ambience = getAmbience(chapter.ambience);
  const reward = getCosmetic(chapter.reward);
  const profile = BOT_PROFILES[chapter.difficulty];
  const unlocked = isUnlocked(chapter.id);
  const completed = progress.completed.includes(chapter.id);
  const best = progress.bestPlies[chapter.id];
  const unlockedCount = CHAPTERS.filter((entry) => isUnlocked(entry.id)).length;

  return (
    <main className="campaign-map-screen">
      <header className="chapters-bar">
        <button type="button" className="bar-button" onClick={onBack}>
          ← Campamento
        </button>
        <p className="bar-banner">
          Crónicas del Trono <span>{progress.completed.length}/{CHAPTERS.length}</span>
          <em>{unlockedCount} abiertos</em>
        </p>
        <div className="bar-actions">
          <span className="bar-coins" aria-label={`${coins} monedas`}>◉ {coins}</span>
          <button type="button" className="bar-button" onClick={() => setAvatarOpen(true)}>
            {commander.name.split(' ').slice(-1)[0]}
          </button>
          {confirmReset ? (
            <>
              <button
                type="button"
                className="bar-button is-danger"
                onClick={() => {
                  resetCampaign();
                  setConfirmReset(false);
                }}
              >
                Confirmar
              </button>
              <button type="button" className="bar-button" onClick={() => setConfirmReset(false)}>
                Cancelar
              </button>
            </>
          ) : (
            <button type="button" className="bar-button" onClick={() => setConfirmReset(true)}>
              Reiniciar
            </button>
          )}
        </div>
      </header>

      <div className="campaign-map-layout">
        <section className="campaign-map" aria-label="Mapa de campaña">
          <MapArt />
          <motion.div
            className="atlas-commander"
            initial={false}
            animate={destination ? {
              left: trail.map((point) => `${point.x}%`),
              top: trail.map((point) => `${point.y}%`),
            } : { left: `${position.x}%`, top: `${position.y}%` }}
            transition={{ duration: destination ? Math.max(0.45, (route.length - 1) * 0.45) : 0, ease: 'linear' }}
            onAnimationComplete={() => {
              if (!destination) return;
              setPositionId(destination);
              setSelectedId(destination);
              setDestination(null);
            }}
          >
            <PortraitAvatar key={commander.id} character={commander} size={42} />
          </motion.div>
          <p className="campaign-map-compass" aria-hidden="true">
            N
          </p>
          {CHAPTERS.map((entry, index) => {
            const entryNode = ATLAS_NODES[index];
            const entryUnlocked = isUnlocked(entry.id);
            const entryCompleted = progress.completed.includes(entry.id);
            const state = nodeState(entryCompleted, entryUnlocked);
            const rivalEntry = CHARACTERS[entry.rival];
            return (
              <button
                type="button"
                key={entry.id}
                className={`map-node is-${state} ${selectedId === entry.id ? 'is-selected' : ''}`}
                style={{ left: `${entryNode.x}%`, top: `${entryNode.y}%` }}
                aria-pressed={selectedId === entry.id}
                aria-label={`${entry.subtitle}: ${entry.title} · ${NODE_STATE_LABEL[state]}`}
                disabled={destination !== null}
                onClick={() => chooseChapter(entry.id)}
              >
                <span className="map-node-seal">
                  <Crest faction={rivalEntry.faction} size={38} />
                </span>
                <span className="map-node-pill">
                  <span className="map-node-index">{entry.subtitle.replace('Capítulo ', '')}</span>
                  <span className="map-node-short">{NODE_SHORT[index]}</span>
                </span>
                {state === 'complete' ? <span className="map-node-banner" aria-hidden="true" /> : null}
                {state === 'available' ? <span className="map-node-army" aria-hidden="true" /> : null}
                {state === 'sealed' ? (
                  <span className="map-node-lock" aria-hidden="true">✦</span>
                ) : null}
              </button>
            );
          })}
          <p className="campaign-map-legend">
            <span className="legend-item is-complete">Estandarte dorado</span>
            <span className="legend-item is-available">Ejército listo</span>
            <span className="legend-item is-sealed">Niebla y candado</span>
          </p>
        </section>

        <motion.aside
          key={chapter.id}
          className="mission-panel"
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.24 }}
        >
        <OrnamentFrame tone="parchment" label="Misión del capítulo" className="mission-frame">
          <div className="mission-card-portrait">
            <PortraitAvatar character={rival} size={132} dimmed={!unlocked} speaking={unlocked} />
          </div>
          <p className="mission-card-eyebrow">
            {chapter.subtitle} · {node.region}
          </p>
          <h2 className="mission-card-title">{chapter.title}</h2>
          <p className="mission-card-rival">
            {rival.name} · <span>{rival.title}</span>
          </p>
          <p className="mission-card-objective">
            <span className={`objective-tag objective-${chapter.objective.kind}`}>
              {OBJECTIVE_LABEL[chapter.objective.kind] ?? 'Objetivo'}
            </span>
            {chapter.objective.label}
          </p>
          <p className="mission-card-briefing">{commanderText(chapter.briefing, commander.name)}</p>
          <dl className="mission-card-stats">
            <div>
              <dt>Dificultad</dt>
              <dd>
                {profile.label} · ELO {profile.rating}
              </dd>
            </div>
            <div>
              <dt>Ambiente</dt>
              <dd>{ambience.label}</dd>
            </div>
            <div>
              <dt>Recompensa</dt>
              <dd>
                {reward ? (
                  <>
                    <span
                      className="reward-swatch reward-swatch-small"
                      style={{ background: reward.swatch }}
                    />
                    {reward.name}
                  </>
                ) : (
                  'Sin reliquia'
                )}
              </dd>
            </div>
            {best ? (
              <div>
                <dt>Mejor marca</dt>
                <dd>{Math.ceil(best / 2)} jugadas</dd>
              </div>
            ) : null}
          </dl>
          <OrnamentDivider />
          {campaignComplete ? (
            <p className="mission-card-complete">Crónica completa · el trono vuelve a estar entero</p>
          ) : null}
          <button
            type="button"
            className="gold-button mission-card-play"
            disabled={!unlocked || destination !== null}
            onClick={() => {
              playInterfaceSound();
              onOpen(chapter.id);
            }}
          >
            {!unlocked ? 'Sellado' : completed ? 'Repetir capítulo' : 'Marcha hacia la batalla'}
          </button>
      <details className="arsenal-drawer">
        <summary>Arsenal ceremonial</summary>
        <div className="arsenal-body">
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
                <span
                  className="cosmetic-swatch"
                  style={{ background: cosmetic.swatch, boxShadow: `0 0 18px ${cosmetic.rune}` }}
                />
                <span className="cosmetic-name">{cosmetic.name}</span>
                <span className="cosmetic-copy">{cosmetic.description}</span>
              </button>
            );
          })}
          {progress.cosmetics.length === 0 ? (
            <p className="panel-hint">Aún no has ganado ninguna reliquia. La ceniza espera.</p>
          ) : null}
        </div>
        </div>
        </details>
        </OrnamentFrame>
        </motion.aside>
      </div>


      {avatarOpen ? <AvatarSelector onClose={() => setAvatarOpen(false)} /> : null}
    </main>
  );
}
