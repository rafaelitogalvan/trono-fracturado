export type AmbienceId = 'dawn' | 'obsidian' | 'storm' | 'ruins' | 'inferno' | 'meadow' | 'harvest' | 'coast';

export type WeatherKind = 'none' | 'rain' | 'embers' | 'dust';

export interface Ambience {
  id: AmbienceId;
  label: string;
  background: string;
  fog: { color: string; density: number };
  key: { color: string; intensity: number; position: [number, number, number] };
  fill: { sky: string; ground: string; intensity: number };
  rim: { color: string; intensity: number };
  torch: { color: string; intensity: number };
  exposure: number;
  weather: WeatherKind;
  weatherColor: string;
}

export const AMBIENCES: Record<AmbienceId, Ambience> = {
  dawn: {
    id: 'dawn',
    label: 'Amanecer en la Frontera',
    background: '#150f14',
    fog: { color: '#241a1c', density: 0.02 },
    key: { color: '#fff0d6', intensity: 1.65, position: [6.2, 8.4, 5.6] },
    fill: { sky: '#ffe8c8', ground: '#2a221d', intensity: 0.65 },
    rim: { color: '#8ab4f8', intensity: 0.55 },
    torch: { color: '#ff8c3b', intensity: 26 },
    exposure: 1.18,
    weather: 'dust',
    weatherColor: '#d8b78a',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Puente de Obsidiana',
    background: '#080a11',
    fog: { color: '#070a12', density: 0.034 },
    key: { color: '#e2ecff', intensity: 1.55, position: [4.4, 9.8, 6.4] },
    fill: { sky: '#a8b8dd', ground: '#171a24', intensity: 0.58 },
    rim: { color: '#7fa3ff', intensity: 0.7 },
    torch: { color: '#ffb066', intensity: 22 },
    exposure: 1.12,
    weather: 'dust',
    weatherColor: '#9db8ff',
  },
  storm: {
    id: 'storm',
    label: 'Tormenta en el Paso de Hierro',
    background: '#0b1016',
    fog: { color: '#0b1118', density: 0.052 },
    key: { color: '#d6e2f2', intensity: 1.42, position: [3.2, 10.5, 4.2] },
    fill: { sky: '#9db0c8', ground: '#131820', intensity: 0.5 },
    rim: { color: '#8bb6e8', intensity: 0.72 },
    torch: { color: '#ffc48a', intensity: 24 },
    exposure: 1.06,
    weather: 'rain',
    weatherColor: '#a9c6e8',
  },
  ruins: {
    id: 'ruins',
    label: 'La Catedral en Ruinas',
    background: '#120f16',
    fog: { color: '#0e0c14', density: 0.031 },
    key: { color: '#f6ecd4', intensity: 1.5, position: [-5.4, 8.8, 5.2] },
    fill: { sky: '#e0d4b8', ground: '#221d1a', intensity: 0.54 },
    rim: { color: '#d4b47a', intensity: 0.62 },
    torch: { color: '#ffa957', intensity: 25 },
    exposure: 1.16,
    weather: 'dust',
    weatherColor: '#cdb894',
  },
  inferno: {
    id: 'inferno',
    label: 'El Salón del Trono en Llamas',
    background: '#170806',
    fog: { color: '#1a0806', density: 0.044 },
    key: { color: '#ffc089', intensity: 1.85, position: [4.8, 8.2, 6.8] },
    fill: { sky: '#ffb08a', ground: '#2a120c', intensity: 0.6 },
    rim: { color: '#ff7a3d', intensity: 0.66 },
    torch: { color: '#ff7a35', intensity: 30 },
    exposure: 1.26,
    weather: 'embers',
    weatherColor: '#ff8c4d',
  },
  meadow: {
    id: 'meadow', label: 'Pradera al sol', background: '#abc7d2',
    fog: { color: '#afc8c1', density: 0.016 },
    key: { color: '#fff3db', intensity: 2.15, position: [6, 11, 5] },
    fill: { sky: '#c9e6ff', ground: '#6f884b', intensity: 0.88 },
    rim: { color: '#c7def4', intensity: 0.43 },
    torch: { color: '#ffdfaa', intensity: 0 }, exposure: 1.2, weather: 'none', weatherColor: '#ffffff',
  },
  harvest: {
    id: 'harvest', label: 'Luz de cosecha', background: '#d2c2a3',
    fog: { color: '#d9c5a1', density: 0.022 },
    key: { color: '#ffe0a4', intensity: 2.1, position: [-8, 8, 4] },
    fill: { sky: '#e5d8c2', ground: '#927344', intensity: 0.84 },
    rim: { color: '#f0ba7c', intensity: 0.45 },
    torch: { color: '#fce4b4', intensity: 0 }, exposure: 1.19, weather: 'none', weatherColor: '#ffffff',
  },
  coast: {
    id: 'coast', label: 'Sol sobre la costa', background: '#a8c9da',
    fog: { color: '#a9ced7', density: 0.018 },
    key: { color: '#fff7ea', intensity: 2.2, position: [5, 12, -2] },
    fill: { sky: '#e4f4ff', ground: '#a39676', intensity: 0.91 },
    rim: { color: '#c2e7f4', intensity: 0.5 },
    torch: { color: '#f7e9cc', intensity: 0 }, exposure: 1.18, weather: 'none', weatherColor: '#ffffff',
  },
};

export const AMBIENCE_IDS: AmbienceId[] = ['dawn', 'obsidian', 'storm', 'ruins', 'inferno', 'meadow', 'harvest', 'coast'];

export function isOpenTerrain(id: AmbienceId): boolean {
  return id === 'meadow' || id === 'harvest' || id === 'coast';
}

export function getAmbience(id: AmbienceId): Ambience {
  return AMBIENCES[id] ?? AMBIENCES.dawn;
}
