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
  let previous = first;
  for (const node of rest) {
    path += ` Q ${(previous.x + node.x) / 2 + 3} ${(previous.y + node.y) / 2 - 4} ${node.x} ${node.y}`;
    previous = node;
  }
  return path;
}

export function routeBetween(fromId: string, toId: string): AtlasNode[] {
  const from = ATLAS_NODES.findIndex((node) => node.chapterId === fromId);
  const to = ATLAS_NODES.findIndex((node) => node.chapterId === toId);
  if (from < 0 || to < 0) return [];
  const nodes = ATLAS_NODES.slice(Math.min(from, to), Math.max(from, to) + 1);
  return from > to ? nodes.reverse() : nodes;
}

export function sampleRoute(nodes: AtlasNode[]): { x: number; y: number }[] {
  return nodes.flatMap((end, index) => {
    if (index === 0) return [{ x: end.x, y: end.y }];
    const start = nodes[index - 1];
    const cx = (start.x + end.x) / 2 + 3;
    const cy = (start.y + end.y) / 2 - 4;
    return Array.from({ length: 12 }, (_, step) => {
      const t = (step + 1) / 12;
      const u = 1 - t;
      return {
        x: u * u * start.x + 2 * u * t * cx + t * t * end.x,
        y: u * u * start.y + 2 * u * t * cy + t * t * end.y,
      };
    });
  });
}
