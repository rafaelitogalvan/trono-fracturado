import type { JSX } from 'react';
import type { FactionId } from '../core/types';

interface CrestProps {
  faction: FactionId;
  size?: number;
  className?: string;
}

const SIGILS: Record<FactionId, string> = {
  dawn: 'M32 6 L54 16 V34 C54 46 44 55 32 60 C20 55 10 46 10 34 V16 Z',
  ash: 'M32 6 L58 20 V40 L32 60 L6 40 V20 Z',
};

const RUNES: Record<FactionId, string> = {
  dawn: 'M32 18 L32 44 M22 28 L42 28 M24 40 L32 48 L40 40',
  ash: 'M32 16 L32 46 M22 26 L32 34 L42 26 M22 42 L42 42',
};

export function Crest({ faction, size = 44, className }: CrestProps): JSX.Element {
  const palette = faction === 'dawn' ? ['#f3ead6', '#d4af5c'] : ['#2a2529', '#a8622f'];
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 66"
      role="img"
      aria-label={faction === 'dawn' ? 'Orden del Alba' : 'Legión de Ceniza'}
    >
      <defs>
        <linearGradient id={`crest-${faction}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette[0]} />
          <stop offset="100%" stopColor={palette[1]} />
        </linearGradient>
      </defs>
      <path d={SIGILS[faction]} fill={`url(#crest-${faction})`} stroke="#d4af5c" strokeWidth="1.4" />
      <path d={RUNES[faction]} fill="none" stroke={faction === 'dawn' ? '#6b4d1f' : '#f0b98a'} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
