import { beforeEach, describe, expect, it } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { Board3D } from '../Board3D';
import { RIG_NODE_LIST } from '../rig';
import { useGameStore } from '../../store/useGameStore';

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

  it('crea 64 losas con dos materiales alternos', async () => {
    const renderer = await mountBoard();
    const tiles = renderer.scene.findAll((node) => named(node as never, 'tile-'));
    expect(tiles).toHaveLength(64);

    const materials = new Set(tiles.map((tile) => tile.props.material));
    expect(materials.size).toBe(2);
    const counts = [...materials].map(
      (material) => tiles.filter((tile) => tile.props.material === material).length,
    );
    expect(counts.sort()).toEqual([32, 32]);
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
    expect(pointLights).toHaveLength(4);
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
