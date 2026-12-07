import type { FactionId } from '../core/types';

export type CharacterId = 'alistair' | 'vespera' | 'malakor' | 'seraphine' | 'orrin' | 'lyra' | 'aldric' | 'valeria';

export interface PortraitStyle {
  skin: string;
  hair: string;
  armor: string;
  accent: string;
  eye: string;
  crown?: boolean;
  hood?: boolean;
  helm?: boolean;
  plume?: boolean;
  scar?: boolean;
  veil?: boolean;
}

export interface Character {
  id: CharacterId;
  name: string;
  title: string;
  faction: FactionId;
  blurb: string;
  portrait: PortraitStyle;
}

export const CHARACTERS: Record<CharacterId, Character> = {
  alistair: {
    id: 'alistair',
    name: 'Lord Alistair',
    title: 'Comandante de la Orden del Alba',
    faction: 'dawn',
    blurb: 'Juramentó el trono a un rey muerto y sostiene la frontera con lo que queda de su fe.',
    portrait: {
      skin: '#e7c6a4',
      hair: '#cfd4dd',
      armor: '#d9dde3',
      accent: '#d4af5c',
      eye: '#5b7fb5',
      plume: true,
      scar: true,
    },
  },
  vespera: {
    id: 'vespera',
    name: 'Inquisidora Vespera',
    title: 'Voz del Tribunal de Ceniza',
    faction: 'ash',
    blurb: 'Quema herejías con la misma mano con la que firma treguas. Nunca miente: omite.',
    portrait: {
      skin: '#d9b49a',
      hair: '#2b2228',
      armor: '#37343d',
      accent: '#a8622f',
      eye: '#ff6a3d',
      hood: true,
      veil: true,
      scar: true,
    },
  },
  malakor: {
    id: 'malakor',
    name: 'Rey Usurpador Malakor',
    title: 'Señor de la Legión de Ceniza',
    faction: 'ash',
    blurb: 'Tomó el trono con hierro y lo conserva con ceniza. Bajo la corona, aún arde un hombre.',
    portrait: {
      skin: '#c8a58c',
      hair: '#1d1a22',
      armor: '#1d1a22',
      accent: '#ff5a2b',
      eye: '#ffb066',
      crown: true,
      scar: true,
    },
  },
  seraphine: {
    id: 'seraphine',
    name: 'Seraphine de Valdrak',
    title: 'Valquiria de la Vanguardia',
    faction: 'dawn',
    blurb: 'Porta el mandoble de la reina difunta y no ha aprendido a soltarlo.',
    portrait: {
      skin: '#f0d2b4',
      hair: '#e8c98a',
      armor: '#dfe4ea',
      accent: '#f0d68f',
      eye: '#8fb4ff',
      helm: true,
      plume: true,
    },
  },
  orrin: {
    id: 'orrin',
    name: 'Hermano Orrin',
    title: 'Clérigo de Batalla',
    faction: 'dawn',
    blurb: 'Bendice las hojas antes del choque y cuenta a los muertos después.',
    portrait: {
      skin: '#e2c3a5',
      hair: '#a89e92',
      armor: '#efe6d3',
      accent: '#cfd4dd',
      eye: '#6b8f5b',
      hood: true,
    },
  },
  lyra: {
    id: 'lyra', name: 'Dama Lyra de Valen', title: 'La Estratega del Alba',
    faction: 'dawn', blurb: 'Aprendió a defender las plazas fuertes entre cartas de navegación y tratados de asedio.',
    portrait: { skin: '#d9ae89', hair: '#422c28', armor: '#a1a9ac', accent: '#b37c4d', eye: '#597653', crown: true },
  },
  aldric: {
    id: 'aldric', name: 'Maestre Aldric', title: 'El Cronista de Hierro',
    faction: 'dawn', blurb: 'Custodia las crónicas del reino y conoce los caminos olvidados de la frontera.',
    portrait: { skin: '#be9b87', hair: '#c9c0b2', armor: '#555f72', accent: '#c4ab70', eye: '#687c99', hood: true },
  },
  valeria: {
    id: 'valeria', name: 'Capitana Valeria', title: 'La Hoja de la Vanguardia',
    faction: 'dawn', blurb: 'Juró defender a quienes cruzan el Paso de Hierro y lidera sus propias partidas de exploración.',
    portrait: { skin: '#aa7459', hair: '#282229', armor: '#879092', accent: '#a14b38', eye: '#795957', helm: true, scar: true },
  },
};

export const CHARACTER_LIST: Character[] = Object.values(CHARACTERS);
