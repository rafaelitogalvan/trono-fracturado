export interface Cosmetic {
  id: string;
  name: string;
  description: string;
  swatch: string;
  rune: string;
}

export const COSMETICS: Record<string, Cosmetic> = {
  'filo-dorado': {
    id: 'filo-dorado',
    name: 'Filo Dorado',
    description: 'Rúnicas de oro viejo recorren las hojas del Alba.',
    swatch: '#f0d68f',
    rune: '#ffd98a',
  },
  'manto-de-bruma': {
    id: 'manto-de-bruma',
    name: 'Manto de Bruma',
    description: 'La niebla del Puente se adhiere a la armadura y la enfría.',
    swatch: '#9db8ff',
    rune: '#8fb4ff',
  },
  'yunque-de-ceniza': {
    id: 'yunque-de-ceniza',
    name: 'Yunque de Ceniza',
    description: 'Grabados de tormenta que chisporrotean al impactar.',
    swatch: '#b9c8e0',
    rune: '#dbe7ff',
  },
  'salmo-de-cristal': {
    id: 'salmo-de-cristal',
    name: 'Salmo de Cristal',
    description: 'Runas de catedral, húmedas de lluvia vieja.',
    swatch: '#cfe0c8',
    rune: '#d6ffd0',
  },
  'corona-fracturada': {
    id: 'corona-fracturada',
    name: 'Corona Fracturada',
    description: 'El metal del trono roto, todavía caliente.',
    swatch: '#ff8c4d',
    rune: '#ff8c4d',
  },
};

export const COSMETIC_LIST: Cosmetic[] = Object.values(COSMETICS);

export function getCosmetic(id: string | null | undefined): Cosmetic | null {
  if (!id) return null;
  return COSMETICS[id] ?? null;
}
