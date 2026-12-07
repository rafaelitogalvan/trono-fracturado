export type AmbienceId = 'dawn' | 'obsidian' | 'storm' | 'ruins' | 'inferno';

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
    key: { color: '#ffd9a0', intensity: 2.9, position: [6.2, 8.4, 5.6] },
    fill: { sky: '#8fa3d6', ground: '#1a1216', intensity: 0.78 },
    rim: { color: '#ffb37a', intensity: 0.9 },
    torch: { color: '#ff9a4d', intensity: 24 },
    exposure: 1.14,
    weather: 'dust',
    weatherColor: '#d8b78a',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Puente de Obsidiana',
    background: '#080a11',
    fog: { color: '#070a12', density: 0.034 },
    key: { color: '#cfe0ff', intensity: 2.3, position: [4.4, 9.8, 6.4] },
    fill: { sky: '#5b6b9a', ground: '#0a0b12', intensity: 0.62 },
    rim: { color: '#6f7dff', intensity: 1.05 },
    torch: { color: '#8fb4ff', intensity: 18 },
    exposure: 1.05,
    weather: 'dust',
    weatherColor: '#9db8ff',
  },
  storm: {
    id: 'storm',
    label: 'Tormenta en el Paso de Hierro',
    background: '#0b1016',
    fog: { color: '#0b1118', density: 0.052 },
    key: { color: '#b9c8e0', intensity: 1.9, position: [3.2, 10.5, 4.2] },
    fill: { sky: '#4a5a72', ground: '#080b10', intensity: 0.5 },
    rim: { color: '#7fa7d8', intensity: 1.35 },
    torch: { color: '#ffcf9a', intensity: 15 },
    exposure: 0.98,
    weather: 'rain',
    weatherColor: '#a9c6e8',
  },
  ruins: {
    id: 'ruins',
    label: 'La Catedral en Ruinas',
    background: '#120f16',
    fog: { color: '#0e0c14', density: 0.031 },
    key: { color: '#e8dcc0', intensity: 2.1, position: [-5.4, 8.8, 5.2] },
    fill: { sky: '#6b6250', ground: '#100d12', intensity: 0.58 },
    rim: { color: '#c8a86a', intensity: 0.85 },
    torch: { color: '#ffb066', intensity: 22 },
    exposure: 1.1,
    weather: 'dust',
    weatherColor: '#cdb894',
  },
  inferno: {
    id: 'inferno',
    label: 'El Salón del Trono en Llamas',
    background: '#170806',
    fog: { color: '#1a0806', density: 0.044 },
    key: { color: '#ffb070', intensity: 2.7, position: [4.8, 8.2, 6.8] },
    fill: { sky: '#7a2a14', ground: '#140604', intensity: 0.66 },
    rim: { color: '#ff5a2b', intensity: 1.5 },
    torch: { color: '#ff6a3d', intensity: 30 },
    exposure: 1.22,
    weather: 'embers',
    weatherColor: '#ff8c4d',
  },
};

export const AMBIENCE_IDS: AmbienceId[] = ['dawn', 'obsidian', 'storm', 'ruins', 'inferno'];

export function getAmbience(id: AmbienceId): Ambience {
  return AMBIENCES[id] ?? AMBIENCES.dawn;
}
