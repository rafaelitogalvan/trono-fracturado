import type { FactionId, PieceColor } from '../core/types';

export interface FactionPalette {
  primary: string;
  secondary: string;
  accent: string;
  cloth: string;
  emissive: string;
  uiText: string;
}

export interface FactionDefinition {
  id: FactionId;
  name: string;
  motto: string;
  commander: string;
  palette: FactionPalette;
}

export const FACTIONS: Record<FactionId, FactionDefinition> = {
  dawn: {
    id: 'dawn',
    name: 'Orden del Alba',
    motto: 'La luz que no se rinde',
    commander: 'Lord Alistair',
    palette: {
      primary: '#e8e2d4',
      secondary: '#d4af5c',
      accent: '#8fb4ff',
      cloth: '#f3efe4',
      emissive: '#ffd98a',
      uiText: '#f6f1e5',
    },
  },
  ash: {
    id: 'ash',
    name: 'Legión de Ceniza',
    motto: 'Todo trono arde',
    commander: 'Rey Usurpador Malakor',
    palette: {
      primary: '#2f2b30',
      secondary: '#a8622f',
      accent: '#ff4d4d',
      cloth: '#4a1218',
      emissive: '#ff6a3d',
      uiText: '#f0dede',
    },
  },
};

export const FACTION_BY_COLOR: Record<PieceColor, FactionId> = { w: 'dawn', b: 'ash' };

export function factionOf(color: PieceColor): FactionDefinition {
  return FACTIONS[FACTION_BY_COLOR[color]];
}

export function factionForColorChoice(playerColor: PieceColor): {
  player: FactionDefinition;
  rival: FactionDefinition;
} {
  const player = factionOf(playerColor);
  const rival = factionOf(playerColor === 'w' ? 'b' : 'w');
  return { player, rival };
}
