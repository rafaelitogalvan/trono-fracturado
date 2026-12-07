import type { AmbienceId } from './ambience';

export type ScenarioId = 'patio' | 'puente' | 'catedral' | 'trono' | 'pradera' | 'sembrados' | 'costa';

export interface Scenario {
  id: ScenarioId;
  name: string;
  blurb: string;
  ambience: AmbienceId;
  fen: string;
}

const STANDARD_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  patio: {
    id: 'patio',
    name: 'Patio del Castillo',
    blurb: 'Losas de mármol envejecido bajo el sol de la mañana. Aquí se entrenaba la guardia.',
    ambience: 'dawn',
    fen: STANDARD_FEN,
  },
  puente: {
    id: 'puente',
    name: 'Puente de Obsidiana',
    blurb: 'Piedra volcánica, niebla fría y un paso demasiado estrecho para dos ejércitos.',
    ambience: 'obsidian',
    fen: STANDARD_FEN,
  },
  catedral: {
    id: 'catedral',
    name: 'Catedral en Ruinas',
    blurb: 'Columnas partidas y polvo de salmo viejo. La luz entra como una sentencia.',
    ambience: 'ruins',
    fen: STANDARD_FEN,
  },
  trono: {
    id: 'trono',
    name: 'Salón del Trono en Llamas',
    blurb: 'El trono arde desde hace siete inviernos y nadie ha querido apagarlo.',
    ambience: 'inferno',
    fen: STANDARD_FEN,
  },
  pradera: {
    id: 'pradera', name: 'Pradera del Alba', ambience: 'meadow',
    blurb: 'Prado abierto, colinas bajas y un cerco al borde del campo.',
    fen: STANDARD_FEN,
  },
  sembrados: {
    id: 'sembrados', name: 'Sembrados de Valen', ambience: 'harvest',
    blurb: 'Hileras de trigo maduro y fardos junto al camino de la aldea.',
    fen: STANDARD_FEN,
  },
  costa: {
    id: 'costa', name: 'Costa de Sal', ambience: 'coast',
    blurb: 'Arena, rocas y un embarcadero sobre el agua.',
    fen: STANDARD_FEN,
  },
};

export const SCENARIO_IDS: ScenarioId[] = ['pradera', 'sembrados', 'costa', 'patio', 'puente', 'catedral', 'trono'];

export const SCENARIO_LIST: Scenario[] = SCENARIO_IDS.map((id) => SCENARIOS[id]);

export function getScenario(id: ScenarioId): Scenario {
  return SCENARIOS[id] ?? SCENARIOS.patio;
}
