import type { JSX } from 'react';
import type { Character } from '../campaign/characters';

interface PortraitProps {
  character: Character;
  size?: number;
  className?: string;
  dimmed?: boolean;
}

export function Portrait({ character, size = 168, className, dimmed = false }: PortraitProps): JSX.Element {
  const { portrait, id, name } = character;
  const dawn = character.faction === 'dawn';
  const gradientId = `portrait-armor-${id}`;
  const auraId = `portrait-aura-${id}`;
  const skinId = `portrait-skin-${id}`;

  return (
    <svg
      className={className}
      width={size}
      height={size * 1.16}
      viewBox="0 0 120 140"
      role="img"
      aria-label={name}
      style={{ opacity: dimmed ? 0.55 : 1, filter: dimmed ? 'saturate(0.5)' : undefined }}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor={portrait.armor} />
          <stop offset="55%" stopColor={portrait.accent} stopOpacity={dawn ? 0.75 : 0.55} />
          <stop offset="100%" stopColor={portrait.hair} stopOpacity={0.9} />
        </linearGradient>
        <radialGradient id={auraId} cx="0.5" cy="0.35" r="0.75">
          <stop offset="0%" stopColor={portrait.accent} stopOpacity={0.42} />
          <stop offset="70%" stopColor={portrait.accent} stopOpacity={0.06} />
          <stop offset="100%" stopColor={portrait.accent} stopOpacity={0} />
        </radialGradient>
        <linearGradient id={skinId} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor={portrait.skin} />
          <stop offset="100%" stopColor={portrait.skin} stopOpacity={0.82} />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="120" height="140" fill="#0b080d" />
      <rect x="0" y="0" width="120" height="140" fill={`url(#${auraId})`} />

      <path
        d="M6 140 C10 106 34 92 60 92 C86 92 110 106 114 140 Z"
        fill={`url(#${gradientId})`}
        stroke={portrait.accent}
        strokeWidth="1.1"
      />
      <path d="M40 100 L60 130 L80 100" fill="none" stroke={portrait.armor} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="18" cy="120" r="12" fill={portrait.armor} stroke={portrait.accent} strokeWidth="1.2" />
      <circle cx="102" cy="120" r="12" fill={portrait.armor} stroke={portrait.accent} strokeWidth="1.2" />

      <rect x="52" y="80" width="16" height="18" rx="6" fill={portrait.skin} opacity="0.9" />
      <ellipse cx="60" cy="58" rx="25" ry="29" fill={`url(#${skinId})`} />
      <ellipse cx="60" cy="58" rx="25" ry="29" fill="none" stroke="#00000055" strokeWidth="1" />

      <path d="M35 52 C36 27 47 20 60 20 C73 20 84 27 85 52 C78 40 70 34 60 34 C50 34 42 40 35 52 Z" fill={portrait.hair} />

      {portrait.hood ? (
        <path
          d="M28 62 C26 28 44 14 60 14 C76 14 94 28 92 62 C88 44 78 36 60 36 C42 36 32 44 28 62 Z"
          fill={portrait.armor}
          stroke={portrait.accent}
          strokeWidth="1.3"
        />
      ) : null}

      {portrait.helm ? (
        <g>
          <path d="M32 50 C34 26 46 16 60 16 C74 16 86 26 88 50 L88 56 L32 56 Z" fill={portrait.armor} stroke={portrait.accent} strokeWidth="1.2" />
          <rect x="55" y="30" width="10" height="26" rx="4" fill={portrait.accent} opacity="0.55" />
          <path d="M32 56 L88 56 L84 62 L36 62 Z" fill={portrait.hair} opacity="0.8" />
        </g>
      ) : null}

      {portrait.plume ? (
        <path
          d="M60 14 C58 -2 66 -8 76 -6 C70 4 68 12 68 20 Z"
          fill={portrait.accent}
          stroke={portrait.hair}
          strokeWidth="0.8"
        />
      ) : null}

      {portrait.crown ? (
        <g>
          <path
            d="M36 30 L44 12 L52 26 L60 8 L68 26 L76 12 L84 30 Z"
            fill="#d4af5c"
            stroke="#8a6a24"
            strokeWidth="1.2"
          />
          <circle cx="60" cy="20" r="2.6" fill={portrait.eye} />
          <circle cx="47" cy="22" r="1.8" fill={portrait.eye} opacity="0.8" />
          <circle cx="73" cy="22" r="1.8" fill={portrait.eye} opacity="0.8" />
        </g>
      ) : null}

      <g>
        <ellipse cx="50" cy="58" rx="5.4" ry="3.6" fill="#f7f2e6" opacity="0.92" />
        <ellipse cx="70" cy="58" rx="5.4" ry="3.6" fill="#f7f2e6" opacity="0.92" />
        <circle cx="50" cy="58" r="2.5" fill={portrait.eye} />
        <circle cx="70" cy="58" r="2.5" fill={portrait.eye} />
        <circle cx="50.8" cy="57.2" r="0.9" fill="#1a1116" />
        <circle cx="70.8" cy="57.2" r="0.9" fill="#1a1116" />
        <path d="M43 51 Q50 47 56 51" fill="none" stroke="#00000066" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M64 51 Q70 47 77 51" fill="none" stroke="#00000066" strokeWidth="1.6" strokeLinecap="round" />
      </g>

      <path d="M60 62 L57 70 L61 71" fill="none" stroke="#00000044" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M52 78 Q60 82 68 78" fill="none" stroke="#4a2230" strokeWidth="1.8" strokeLinecap="round" />

      {portrait.scar ? (
        <path d="M74 46 L70 66" fill="none" stroke="#7a3a3a" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
      ) : null}

      {portrait.veil ? (
        <path
          d="M34 66 C40 92 80 92 86 66 C86 96 70 108 60 108 C50 108 34 96 34 66 Z"
          fill={portrait.accent}
          opacity="0.22"
        />
      ) : null}

      <path
        d="M6 140 C10 106 34 92 60 92 C86 92 110 106 114 140"
        fill="none"
        stroke={portrait.accent}
        strokeWidth="0.8"
        opacity="0.5"
      />
    </svg>
  );
}
