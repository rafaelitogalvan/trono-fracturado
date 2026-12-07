import { CHAPTERS } from './chapters';

export type TerrainKind = 'pass' | 'bridge' | 'fortress' | 'cathedral' | 'citadel';

export interface AtlasNode {
  chapterId: string;
  x: number;
  y: number;
  region: string;
  terrain: TerrainKind;
  landmark: string;
}

const LAYOUT: { x: number; y: number; region: string; terrain: TerrainKind; landmark: string }[] = [
  {
    x: 17,
    y: 74,
    region: 'Paso fronterizo',
    terrain: 'pass',
    landmark: 'El viejo mojón de Valdrak',
  },
  {
    x: 35,
    y: 57,
    region: 'Desfiladero de lava',
    terrain: 'bridge',
    landmark: 'Puente de Obsidiana',
  },
  {
    x: 52,
    y: 71,
    region: 'Fortaleza montañosa',
    terrain: 'fortress',
    landmark: 'Paso de Hierro',
  },
  {
    x: 69,
    y: 46,
    region: 'Santuario gótico',
    terrain: 'cathedral',
    landmark: 'Catedral de Valdrak',
  },
  {
    x: 87,
    y: 25,
    region: 'Capital de Ceniza',
    terrain: 'citadel',
    landmark: 'Salón del Trono',
  },
];

export type NodeState = 'complete' | 'available' | 'sealed';

export const NODE_STATE_LABEL: Record<NodeState, string> = {
  complete: 'Completado',
  available: 'Disponible',
  sealed: 'Sellado',
};

export function nodeState(completed: boolean, unlocked: boolean): NodeState {
  if (completed) return 'complete';
  return unlocked ? 'available' : 'sealed';
}

export const ATLAS_NODES: AtlasNode[] = CHAPTERS.map((chapter, index) => {
  const layout = LAYOUT[Math.min(index, LAYOUT.length - 1)];
  return {
    chapterId: chapter.id,
    x: layout.x,
    y: layout.y,
    region: layout.region,
    terrain: layout.terrain,
    landmark: layout.landmark,
  };
});

export function atlasNode(chapterId: string | null): AtlasNode | null {
  if (!chapterId) return null;
  return ATLAS_NODES.find((node) => node.chapterId === chapterId) ?? null;
}

export function routePath(nodes: AtlasNode[] = ATLAS_NODES): string {
  if (nodes.length === 0) return '';
  const [first, ...rest] = nodes;
  let path = `M ${first.x} ${first.y}`;
  for (const node of rest) {
    path += ` Q ${(first.x + node.x) / 2 + 3} ${(first.y + node.y) / 2 - 4} ${node.x} ${node.y}`;
  }
  return path;
}
