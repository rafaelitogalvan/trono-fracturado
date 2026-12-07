import { describe, expect, it } from 'vitest';
import { ATLAS_NODES, NODE_STATE_LABEL, atlasNode, nodeState, routeBetween, routePath, sampleRoute } from '../atlas';
import { CHAPTERS } from '../chapters';

describe('campaña · atlas del mapa', () => {
  it('traza un nodo por capítulo en el orden narrativo', () => {
    expect(ATLAS_NODES).toHaveLength(CHAPTERS.length);
    ATLAS_NODES.forEach((node, index) => {
      expect(node.chapterId).toBe(CHAPTERS[index].id);
    });
  });

  it('reparte los nodos por el pergamino sin solaparse', () => {
    const seen = new Set<string>();
    for (const node of ATLAS_NODES) {
      const key = `${node.x}|${node.y}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
      expect(node.x).toBeGreaterThan(5);
      expect(node.x).toBeLessThan(95);
      expect(node.y).toBeGreaterThan(5);
      expect(node.y).toBeLessThan(95);
    }
  });

  it('avanza la ruta de sur a norte y de oeste a este', () => {
    for (let index = 1; index < ATLAS_NODES.length; index += 1) {
      expect(ATLAS_NODES[index].x).toBeGreaterThan(ATLAS_NODES[index - 1].x);
    }
    expect(ATLAS_NODES[0].y).toBeGreaterThan(ATLAS_NODES[ATLAS_NODES.length - 1].y);
  });

  it('describe el terreno de cada región', () => {
    expect(ATLAS_NODES.map((node) => node.terrain)).toEqual([
      'pass',
      'bridge',
      'fortress',
      'cathedral',
      'citadel',
    ]);
    for (const node of ATLAS_NODES) {
      expect(node.region.length).toBeGreaterThan(3);
      expect(node.landmark.length).toBeGreaterThan(3);
    }
  });

  it('dibuja un sendero continuo que pasa por cada nodo', () => {
    const path = routePath();
    expect(path.startsWith(`M ${ATLAS_NODES[0].x} ${ATLAS_NODES[0].y}`)).toBe(true);
    for (const node of ATLAS_NODES.slice(1)) {
      expect(path).toContain(`${node.x} ${node.y}`);
    }
    expect(path.split('Q')).toHaveLength(ATLAS_NODES.length);
  });

  it('resuelve un nodo por identificador de capítulo', () => {
    expect(atlasNode('trono')?.terrain).toBe('citadel');
    expect(atlasNode('frontera')?.region).toBe('Paso fronterizo');
    expect(atlasNode('inexistente')).toBeNull();
    expect(atlasNode(null)).toBeNull();
  });

  it('resuelve el estado visual de cada sello', () => {
    expect(nodeState(true, true)).toBe('complete');
    expect(nodeState(false, true)).toBe('available');
    expect(nodeState(false, false)).toBe('sealed');
    expect(NODE_STATE_LABEL.complete).toBe('Completado');
    expect(NODE_STATE_LABEL.available).toBe('Disponible');
    expect(NODE_STATE_LABEL.sealed).toBe('Sellado');
  });

  it('da a cada capítulo diálogo de apertura y de cierre suficiente', () => {
    for (const chapter of CHAPTERS) {
      expect(chapter.prologue.length, `${chapter.id} sin prólogo`).toBeGreaterThanOrEqual(3);
      expect(chapter.prologue.length, `${chapter.id} con prólogo excesivo`).toBeLessThanOrEqual(4);
      expect(chapter.epilogue.length, `${chapter.id} sin epílogo`).toBeGreaterThanOrEqual(2);
      for (const line of [...chapter.prologue, ...chapter.epilogue]) {
        expect(line.text.length).toBeGreaterThan(20);
      }
    }
  });
});

it('recorre los nodos del sendero en ambos sentidos', () => {
  const ids = ATLAS_NODES.map((node) => node.chapterId);
  const outbound = routeBetween(ids[0], ids[3]);
  expect(outbound.map((node) => node.chapterId)).toEqual(ids.slice(0, 4));
  const inbound = routeBetween(ids[3], ids[0]);
  const reversed = sampleRoute(outbound).reverse();
  sampleRoute(inbound).forEach((point, i) => {
    expect(point.x).toBeCloseTo(reversed[i].x);
    expect(point.y).toBeCloseTo(reversed[i].y);
  });
  expect(routeBetween(ids[0], 'inexistente')).toEqual([]);
});
