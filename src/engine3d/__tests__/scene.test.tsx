import { Chess } from 'chess.js';
import { act } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { cameraDirective } from '../../animation/cameraDirective';
import { combatDirector, ghostRegistry } from '../../animation/CombatDirector';
import { useGameStore } from '../../store/useGameStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { Board3D } from '../Board3D';
import { TILE_VARIANTS, getArenaMaterials, tileMaterialFor } from '../materials';
import { squareToWorld } from '../boardLayout';
import { RIG_NODE_LIST } from '../rig';

async function mountBoard() {
  return ReactThreeTestRenderer.create(<Board3D />);
}

function named(node: { props: Record<string, unknown> }, prefix: string): boolean {
  const name = node.props.name;
  return typeof name === 'string' && name.startsWith(prefix);
}

describe('engine3d · escena montada sin GPU', () => {
  beforeEach(() => {
    useGameStore.getState().newGame({ playerColor: 'w', difficulty: 'escudero' });
  });

  it('crea 64 losas de mármol y pizarra con micro-variación tonal', async () => {
    const renderer = await mountBoard();
    const tiles = renderer.scene.findAll((node) => named(node as never, 'tile-'));
    expect(tiles).toHaveLength(64);

    const arena = getArenaMaterials();
    const light = tiles.filter((tile) => arena.tileVariants.light.includes(tile.props.material as THREE.MeshStandardMaterial));
    const dark = tiles.filter((tile) => arena.tileVariants.dark.includes(tile.props.material as THREE.MeshStandardMaterial));
    expect(light).toHaveLength(32);
    expect(dark).toHaveLength(32);

    const tones = new Set(arena.tileVariants.light.map((material) => material.color.r.toFixed(4)));
    expect(tones.size).toBe(arena.tileVariants.light.length);
    const grains = new Set(arena.tileVariants.light.map((material) => material.roughness.toFixed(4)));
    expect(grains.size).toBe(arena.tileVariants.light.length);
    expect(arena.tileVariants.light).toHaveLength(TILE_VARIANTS);
    expect(tileMaterialFor(true, 'e4')).toBe(tileMaterialFor(true, 'e4'));
    expect(tileMaterialFor(true, 'e4')).not.toBe(tileMaterialFor(false, 'e4'));
    await renderer.unmount();
  });

  it('esculpe braseros con cesta de hierro, leños, brasas y llamas', async () => {
    useSettingsStore.setState({ graphics: 'high' });
    const renderer = await mountBoard();
    expect(renderer.scene.findAll((node) => node.props.name === 'brazier-bowl')).toHaveLength(4);
    const lights = renderer.scene.findAll((node) => node.props.name === 'brazier-light');
    expect(lights).toHaveLength(4);
    for (const light of lights) {
      expect(light.props.decay).toBe(2);
      expect(light.props.distance).toBeGreaterThan(8);
      expect(light.props.color).toBe('#ff8c3b');
    }
    expect(renderer.scene.findAll((node) => node.props.name === 'brazier-bar')).toHaveLength(32);
    expect(renderer.scene.findAll((node) => node.props.name === 'brazier-log')).toHaveLength(12);
    expect(renderer.scene.findAll((node) => node.props.name === 'brazier-coal')).toHaveLength(12);
    expect(renderer.scene.findAll((node) => node.props.name === 'brazier-flame')).toHaveLength(12);
    expect(renderer.scene.findAll((node) => node.props.name === 'brazier-embers')).toHaveLength(4);
    expect(renderer.scene.findAll((node) => node.props.name === 'brazier-base')).toHaveLength(4);
    await renderer.unmount();
  });

  it('apaga las ascuas de los braseros con el preset gráfico bajo', async () => {
    useSettingsStore.setState({ graphics: 'low' });
    const renderer = await mountBoard();
    expect(renderer.scene.findAll((node) => node.props.name === 'brazier-embers')).toHaveLength(0);
    expect(renderer.scene.findAll((node) => node.props.name === 'brazier-flame')).toHaveLength(12);
    await renderer.unmount();
    useSettingsStore.setState({ graphics: 'high' });
  });

  it('refuerza el marco con carril de madera y remaches de bronce', async () => {
    const renderer = await mountBoard();
    expect(renderer.scene.findAll((node) => named(node as never, 'frame-rail-'))).toHaveLength(4);
    expect(renderer.scene.findAll((node) => node.props.name === 'frame-rivet')).toHaveLength(24);
    expect(renderer.scene.findAll((node) => node.props.name === 'frame-bracket')).toHaveLength(4);
    expect(renderer.scene.findAll((node) => node.props.name === 'frame-plinth')).toHaveLength(1);
    expect(renderer.scene.findAll((node) => node.props.name === 'frame-step')).toHaveLength(1);
    const rail = renderer.scene.find((node) => node.props.name === 'frame-rail-back');
    expect((rail.props.material as THREE.MeshStandardMaterial).map).toBeTruthy();
    await renderer.unmount();
  });

  it('coloca las 32 piezas de la posición inicial', async () => {
    const renderer = await mountBoard();
    const pieces = renderer.scene.findAll((node) => named(node as never, 'piece-'));
    expect(pieces).toHaveLength(32);
    const white = pieces.filter((piece) => String(piece.props.name).startsWith('piece-w-'));
    const black = pieces.filter((piece) => String(piece.props.name).startsWith('piece-b-'));
    expect(white).toHaveLength(16);
    expect(black).toHaveLength(16);
    await renderer.unmount();
  });

  it('articula cada pieza con la jerarquía completa del rig', async () => {
    const renderer = await mountBoard();
    const pieces = renderer.scene.findAll((node) => named(node as never, 'piece-'));
    for (const piece of pieces) {
      for (const rigNode of RIG_NODE_LIST) {
        if (rigNode === 'cape' || rigNode === 'shield') continue;
        const found = piece.findAll((node) => node.props.name === rigNode);
        expect(found.length, `${String(piece.props.name)} sin nodo ${rigNode}`).toBeGreaterThan(0);
      }
      const meshes = piece.findAll((node) => typeof node.type === 'string' && node.type === 'Mesh');
      expect(meshes.length, `${String(piece.props.name)} con pocas mallas`).toBeGreaterThanOrEqual(8);
    }
    await renderer.unmount();
  });

  it('solo dama y rey montan capa articulada', async () => {
    const renderer = await mountBoard();
    const capes = renderer.scene.findAll((node) => node.props.name === 'cape');
    expect(capes).toHaveLength(4);
    await renderer.unmount();
  });

  it('ilumina con cuatro antorchas de luz puntual y sombras proyectadas', async () => {
    const renderer = await mountBoard();
    const pointLights = renderer.scene.findAll((node) => node.type === 'PointLight');
    const flashLights = pointLights.filter((node) =>
      String((node.instance as THREE.PointLight).name).startsWith('fx-flash'),
    );
    expect(flashLights).toHaveLength(2);
    expect(pointLights.length - flashLights.length).toBe(4);
    const shadowCasters = renderer.scene.findAll(
      (node) => node.props.castShadow === true && typeof node.type === 'string' && node.type === 'Mesh',
    );
    expect(shadowCasters.length).toBeGreaterThan(60);
    const receivers = renderer.scene.findAll((node) => node.props.receiveShadow === true);
    expect(receivers.length).toBeGreaterThan(60);
    await renderer.unmount();
  });

  it('responde al clic de una losa seleccionando la casilla', async () => {
    const renderer = await mountBoard();
    const tile = renderer.scene.find((node) => node.props.name === 'tile-e2');
    await renderer.fireEvent(tile as never, 'click', { stopPropagation: () => undefined });
    expect(useGameStore.getState().selected).toBe('e2');
    expect(useGameStore.getState().legalTargets.map((target) => target.square).sort()).toEqual(['e3', 'e4']);
    await renderer.unmount();
  });

  it('marca selección, destinos y capturas con planos sutiles', async () => {
    useGameStore.getState().newGame({
      fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
      playerColor: 'w',
    });
    useGameStore.getState().selectSquare('e4');
    const renderer = await mountBoard();
    const select = renderer.scene.find((node) => node.props.name === 'marker-select');
    const move = renderer.scene.findAll((node) => node.props.name === 'marker-move');
    const capture = renderer.scene.findAll((node) => node.props.name === 'marker-capture');
    expect((select.instance as THREE.Mesh).geometry.type).toBe('PlaneGeometry');
    expect((move[0].instance as THREE.Mesh).geometry.type).toBe('CircleGeometry');
    expect((capture[0].instance as THREE.Mesh).geometry.type).toBe('RingGeometry');
    const materials = [select, ...move, ...capture].map(
      (node) => (node.instance as THREE.Mesh).material as THREE.MeshBasicMaterial,
    );
    for (const material of materials) {
      expect(material.blending).toBe(THREE.NormalBlending);
      expect(material.opacity).toBeLessThan(0.6);
    }
    await renderer.unmount();
  });

  it('oculta la marca de la última jugada durante la cinemática', async () => {
    useGameStore.getState().newGame({
      fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
      playerColor: 'w',
    });
    useGameStore.getState().attemptMove('e4', 'd5');
    useGameStore.setState({ isResolving: false });
    const idle = await mountBoard();
    expect(idle.scene.findAll((node) => node.props.name === 'last-move-plate').length).toBe(2);
    await idle.unmount();
    useGameStore.setState({ isResolving: true });
    const busy = await mountBoard();
    expect(busy.scene.findAll((node) => node.props.name === 'last-move-plate')).toHaveLength(0);
    await busy.unmount();
    useGameStore.setState({ isResolving: false });
  });

  it('dibuja anillos rúnicos para movimientos y capturas', async () => {
    useGameStore.getState().newGame({
      fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
      playerColor: 'w',
    });
    useGameStore.getState().selectSquare('e4');
    const renderer = await mountBoard();
    const indicators = renderer.scene.findAll((node) => Boolean(node.props.userData?.kind));
    const kinds = indicators.map((node) => String(node.props.userData.kind));
    expect(kinds).toContain('select');
    expect(kinds).toContain('capture');
    expect(kinds).toContain('move');
    await renderer.unmount();
  });

  it('marca la pieza seleccionada elevándola sobre la losa', async () => {
    useGameStore.getState().selectSquare('e2');
    const renderer = await mountBoard();
    const piece = renderer.scene.find((node) => node.props.name === 'piece-w-p-e2');
    const position = piece.props.position as [number, number, number];
    expect(position[1]).toBeGreaterThan(0.1);
    await renderer.unmount();
  });
});

describe('engine3d · combate conectado al store', () => {
  const CAPTURE_FEN = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
  const advance = async (
    renderer: Awaited<ReturnType<typeof mountBoard>>,
    frames: number,
    delta = 16,
  ): Promise<void> => {
    const api = renderer as unknown as { advanceFrames: (count: number, step?: number) => void };
    api.advanceFrames(frames, delta);
    await Promise.resolve();
  };

  beforeEach(() => {
    useGameStore.getState().newGame({ fen: CAPTURE_FEN, playerColor: 'w', difficulty: 'escudero' });
  });

  it('monta el fantasma del derrotado y libera el tablero al terminar el duelo', async () => {
    const renderer = await mountBoard();
    expect(combatDirector.isAttached).toBe(true);

    useGameStore.getState().attemptMove('e4', 'd5');
    expect(useGameStore.getState().isResolving).toBe(true);
    expect(useGameStore.getState().activeEvent?.kind).toBe('duel');

    await advance(renderer, 6);
    expect(ghostRegistry.getSnapshot()).toHaveLength(1);
    const ghostGroup = renderer.scene.find((node) => node.props.name === 'combat-ghosts');
    expect(ghostGroup.children.length).toBe(1);
    const pieces = renderer.scene.findAll((node) =>
      typeof node.props.name === 'string' && node.props.name.startsWith('piece-'),
    );
    expect(pieces).toHaveLength(32);

    await advance(renderer, 170);
    expect(useGameStore.getState().isResolving).toBe(false);
    expect(ghostRegistry.getSnapshot()).toHaveLength(0);
    expect(cameraDirective.active).toBe(false);
    await renderer.unmount();
  });

  it('mantiene la pieza en su destino al saltar antes del primer fotograma', async () => {
    useGameStore.getState().newGame({ playerColor: 'w' });
    const renderer = await mountBoard();
    try {
      await act(async () => {
        expect(useGameStore.getState().attemptMove('d2', 'd4').status).toBe('applied');
      });
      await act(async () => {
        useGameStore.setState({ playerColor: 'b' });
        useGameStore.getState().skipCinematics();
      });
      const piece = renderer.scene.find((node) => node.props.name === 'piece-w-p-d4');
      const at = (piece.instance as THREE.Object3D).position;
      const target = squareToWorld('d4');
      expect(at.x).toBeCloseTo(target.x);
      expect(at.z).toBeCloseTo(target.z);
      expect(ghostRegistry.getSnapshot()).toHaveLength(0);
    } finally {
      await renderer.unmount();
    }
  });

  it.each([
    { san: ['e4', 'd5', 'exd5'], abort: 'skip' },
    { san: ['d4', 'e5', 'Nf3', 'exd4'], abort: 'undo' },
  ] as const)('sincroniza tablero y fantasmas tras $abort en una captura central', async ({ san, abort }) => {
    useGameStore.getState().newGame({ playerColor: 'w', difficulty: 'escudero' });
    const chess = new Chess();
    const renderer = await mountBoard();
    try {
      for (const [index, notation] of san.entries()) {
        const move = chess.move(notation);
        await act(async () => {
          expect(useGameStore.getState().attemptMove(move.from, move.to).status).toBe('applied');
          useGameStore.setState({ playerColor: chess.turn() });
          if (index < san.length - 1) useGameStore.getState().skipCinematics();
        });
      }

      await act(async () => advance(renderer, 6));
      expect(ghostRegistry.getSnapshot()).toHaveLength(1);

      await act(async () => {
        if (abort === 'skip') {
          useGameStore.getState().skipCinematics();
        } else {
          chess.undo();
          chess.undo();
          useGameStore.getState().undoMove();
        }
        // Cleanup must not depend on another WebGL frame.
        expect(ghostRegistry.getSnapshot()).toHaveLength(0);
      });

      const state = useGameStore.getState();
      const pieces = renderer.scene.findAll((node) => named(node as never, 'piece-'));
      const expected = chess.board().flat().filter((piece) => piece !== null)
        .map((piece) => `piece-${piece.color}-${piece.type}-${piece.square}`).sort();
      expect(pieces.map((node) => node.props.name).sort()).toEqual(expected);
      for (const piece of chess.board().flat()) {
        if (!piece) continue;
        const mounted = pieces.find((node) => node.props.name === `piece-${piece.color}-${piece.type}-${piece.square}`);
        expect(mounted).toBeDefined();
        if (!mounted) continue;
        const position = (mounted.instance as THREE.Object3D).position;
        const square = squareToWorld(piece.square);
        expect(position.x).toBeCloseTo(square.x);
        expect(position.z).toBeCloseTo(square.z);
      }
      expect(renderer.scene.find((node) => node.props.name === 'combat-ghosts').children).toHaveLength(0);
      expect(state.battleLog).toEqual(state.history.filter((record) => record.isCapture));
      expect(state.activeEvent).toBeNull();
      expect(state.isResolving).toBe(false);
      expect(state.selected).toBeNull();
      expect(state.legalTargets).toEqual([]);
      expect(renderer.scene.findAll((node) => named(node as never, 'marker-'))).toHaveLength(0);
    } finally {
      await renderer.unmount();
    }
  });

  it('restaura los rigs al desmontar la escena a mitad de combate', async () => {
    const renderer = await mountBoard();
    const attacker = renderer.scene.find((node) => node.props.name === 'piece-w-p-e4');
    useGameStore.getState().attemptMove('e4', 'd5');
    await advance(renderer, 20);
    expect(useGameStore.getState().isResolving).toBe(true);

    await renderer.unmount();
    expect(useGameStore.getState().isResolving).toBe(false);
    expect(combatDirector.isAttached).toBe(false);
    expect(attacker).toBeDefined();
  });
});

describe('engine3d · marco del tablero sin recortes', () => {
  beforeEach(() => {
    useGameStore.getState().newGame({ playerColor: 'w', difficulty: 'escudero' });
    useGameStore.setState({ showEmblems: false });
  });

  it('rebaja el muro frontal por debajo de la superficie de las losas', async () => {
    const renderer = await mountBoard();
    const front = renderer.scene.find((node) => node.props.name === 'frame-wall-front');
    const back = renderer.scene.find((node) => node.props.name === 'frame-wall-back');
    const frontPosition = front.props.position as [number, number, number];
    const frontScale = front.props.scale as [number, number, number];
    const backScale = back.props.scale as [number, number, number];

    expect(frontScale[1]).toBeLessThan(backScale[1]);
    expect(frontPosition[1] + frontScale[1] / 2).toBeLessThan(0);
    expect(backScale[1]).toBeGreaterThan(0.4);
    await renderer.unmount();
  });

  it('elimina las almenas de la fila frontal', async () => {
    const renderer = await mountBoard();
    const merlons = renderer.scene.findAll((node) => node.props.name === 'frame-merlon');
    expect(merlons.length).toBeGreaterThan(0);
    for (const merlon of merlons) {
      const position = merlon.props.position as [number, number, number];
      expect(Math.abs(position[2] - 4.7)).toBeGreaterThan(0.2);
      expect(position[1]).toBeLessThan(0.35);
    }
    await renderer.unmount();
  });
});

describe('engine3d · siluetas esculpidas sin anillos emisivos', () => {
  beforeEach(() => {
    useGameStore.getState().newGame({ playerColor: 'w', difficulty: 'escudero' });
    useGameStore.setState({ showEmblems: false });
  });

  it('no usa toros ni aros rúnicos en ninguna pieza', async () => {
    const renderer = await mountBoard();
    const pieces = renderer.scene.findAll((node) => named(node as never, 'piece-'));
    expect(pieces).toHaveLength(32);
    for (const piece of pieces) {
      const rings = piece.findAll((node) => {
        const instance = node.instance as THREE.Mesh | undefined;
        const type = instance?.geometry?.type ?? '';
        return type === 'TorusGeometry' || type === 'RingGeometry';
      });
      expect(rings.length, `${String(piece.props.name)} conserva aros`).toBe(0);
    }
    await renderer.unmount();
  });

  it('da a cada clase una silueta distinta desde arriba', async () => {
    const renderer = await mountBoard();
    const squares: Record<string, string> = { p: 'a2', n: 'b1', b: 'c1', r: 'a1', q: 'd1', k: 'e1' };
    const metrics = new Map<string, { width: number; depth: number; height: number }>();
    for (const [type, square] of Object.entries(squares)) {
      const piece = renderer.scene.find((node) => node.props.name === `piece-w-${type}-${square}`);
      const object = piece.instance as THREE.Object3D;
      object.updateWorldMatrix(true, true);
      const box = new THREE.Box3().setFromObject(object);
      const size = new THREE.Vector3();
      box.getSize(size);
      metrics.set(type, { width: size.x, depth: size.z, height: size.y });
    }

    const pawn = metrics.get('p');
    const knight = metrics.get('n');
    const rook = metrics.get('r');
    const king = metrics.get('k');
    if (!pawn || !knight || !rook || !king) throw new Error('faltan métricas');

    expect(knight.depth).toBeGreaterThan(knight.width);
    expect(rook.width).toBeGreaterThan(pawn.width);
    expect(king.height).toBeGreaterThan(pawn.height + 0.2);
    const heights = [...metrics.values()].map((entry) => entry.height.toFixed(2));
    expect(new Set(heights).size).toBe(6);
    await renderer.unmount();
  });

  it('muestra los emblemas de clase por defecto y los oculta durante el combate', async () => {
    useGameStore.setState({ showEmblems: true, isResolving: false });
    const renderer = await mountBoard();
    const emblems = renderer.scene.findAll(
      (node) => typeof node.props.name === 'string' && node.props.name.startsWith('emblem-'),
    );
    expect(emblems).toHaveLength(32);
    const sprite = emblems[0];
    const position = sprite.props.position as [number, number, number];
    expect(position[1]).toBeGreaterThan(0.8);
    await renderer.unmount();

    useGameStore.setState({ isResolving: true });
    const busy = await mountBoard();
    expect(
      busy.scene.findAll((node) => typeof node.props.name === 'string' && node.props.name.startsWith('emblem-')),
    ).toHaveLength(0);
    await busy.unmount();
    useGameStore.setState({ isResolving: false, showEmblems: true });
  });
});
