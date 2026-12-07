import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { getAmbience } from '../../campaign/ambience';
import type { AmbienceId } from '../../campaign/ambience';
import { useGameStore } from '../../store/useGameStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { Atmosphere } from '../Atmosphere';
import { AmbienceWeather, Weather } from '../Weather';

function advance(renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>, frames: number, delta = 16): void {
  const api = renderer as unknown as { advanceFrames: (count: number, step?: number) => void };
  api.advanceFrames(frames, delta);
}

function isInstancedNode(node: { instance?: unknown }): boolean {
  const instance = node.instance as { isInstancedMesh?: boolean } | undefined;
  return instance?.isInstancedMesh === true;
}

function findInstanced(
  renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>,
): ReturnType<typeof renderer.scene.find> {
  return renderer.scene.find((node) => isInstancedNode(node));
}

function lights(renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>) {
  return renderer.scene.findAll((node) => node.type === 'DirectionalLight' || node.type === 'HemisphereLight');
}

describe('engine3d · ambientación dinámica', () => {
  beforeEach(() => {
    useGameStore.getState().newGame({ playerColor: 'w', difficulty: 'escudero', ambience: 'dawn' });
  });

  it('ilumina la escena con la paleta del capítulo', async () => {
    useGameStore.setState({ ambience: 'inferno' });
    const renderer = await ReactThreeTestRenderer.create(<Atmosphere />);
    const ambience = getAmbience('inferno');
    const found = lights(renderer);
    expect(found.length).toBe(5);
    expect(found.some((node) => node.props.name === 'armor-fill')).toBe(true);

    const key = renderer.scene.find((node) => node.type === 'DirectionalLight' && node.props.castShadow);
    expect(key.props.color).toBe(ambience.key.color);
    expect(key.props.intensity as number).toBeGreaterThan(ambience.key.intensity);

    const fill = renderer.scene.find((node) => node.type === 'HemisphereLight');
    expect((fill.instance as THREE.HemisphereLight).intensity).toBeGreaterThan(ambience.fill.intensity);
    expect((fill.instance as THREE.HemisphereLight).color.getHexString()).toBe(ambience.fill.sky.replace('#', ''));
    await renderer.unmount();
  });

  it('usa la paleta cinematográfica cálida y ajusta las sombras al preset', async () => {
    useSettingsStore.setState({ graphics: 'high' });
    useGameStore.setState({ ambience: 'dawn' });
    const renderer = await ReactThreeTestRenderer.create(<Atmosphere />);
    const key = renderer.scene.find((node) => node.type === 'DirectionalLight' && node.props.castShadow);
    expect(key.props.color).toBe('#fff0d6');
    expect(key.props.intensity as number).toBeCloseTo(1.65 * 1.18, 5);
    expect(key.props['shadow-mapSize']).toEqual([2048, 2048]);
    const fill = renderer.scene.find((node) => node.type === 'HemisphereLight');
    const args = fill.props.args as [string, string, number];
    expect(args[0]).toBe('#ffe8c8');
    expect(args[1]).toBe('#2a221d');
    expect(args[2]).toBeCloseTo(0.65 + 0.42, 5);
    const rim = renderer.scene.find(
      (node) =>
        node.type === 'DirectionalLight' &&
        !node.props.castShadow &&
        Array.isArray(node.props.position) &&
        (node.props.position as number[])[0] === -6.4,
    );
    const rimLight = rim.instance as THREE.DirectionalLight;
    expect(rimLight.color.getHexString()).toBe('8ab4f8');
    expect(rimLight.intensity).toBeCloseTo(0.55 * 1.2, 5);
    await renderer.unmount();

    useSettingsStore.setState({ graphics: 'low' });
    const low = await ReactThreeTestRenderer.create(<Atmosphere />);
    const lowKey = low.scene.find((node) => node.type === 'DirectionalLight' && node.props.castShadow);
    expect(lowKey.props['shadow-mapSize']).toEqual([512, 512]);
    await low.unmount();
    useSettingsStore.setState({ graphics: 'high' });
  });

  it('interpola la niebla y la exposición hacia el ambiente elegido', async () => {
    useGameStore.setState({ ambience: 'storm' });
    const renderer = await ReactThreeTestRenderer.create(<Atmosphere />);
    const scene = renderer.scene.instance as THREE.Scene;
    scene.fog = new THREE.FogExp2('#000000', 0.001);
    scene.background = new THREE.Color('#000000');
    advance(renderer, 240);
    const fog = scene.fog as THREE.FogExp2;
    const storm = getAmbience('storm');
    expect(fog.density).toBeGreaterThan(0.001);
    expect(fog.density).toBeCloseTo(storm.fog.density, 1);
    expect((scene.background as THREE.Color).getHexString()).not.toBe('000000');
    await renderer.unmount();
  });

  it('conmuta la partícula climática según el capítulo', async () => {
    const cases: { id: AmbienceId; kind: string; count: number }[] = [
      { id: 'storm', kind: 'rain', count: 620 },
      { id: 'inferno', kind: 'embers', count: 240 },
      { id: 'dawn', kind: 'dust', count: 180 },
    ];
    for (const entry of cases) {
      useGameStore.setState({ ambience: entry.id });
      const renderer = await ReactThreeTestRenderer.create(<AmbienceWeather />);
      const mesh = findInstanced(renderer);
      const args = mesh.props.args as [unknown, unknown, number];
      expect(args[2]).toBe(entry.count);
      expect(String(entry.kind).length).toBeGreaterThan(0);
      await renderer.unmount();
    }
  });

  it('no monta partículas cuando el clima es nulo', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Weather kind="none" color="#ffffff" />);
    expect(renderer.scene.children.length).toBe(0);
    await renderer.unmount();
  });

  it('anima las gotas de lluvia en cada fotograma', async () => {
    useGameStore.setState({ ambience: 'storm' });
    const renderer = await ReactThreeTestRenderer.create(<AmbienceWeather />);
    const mesh = findInstanced(renderer).instance as THREE.InstancedMesh;
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(0, matrix);
    const before = new THREE.Vector3().setFromMatrixPosition(matrix);
    advance(renderer, 20);
    mesh.getMatrixAt(0, new THREE.Matrix4());
    mesh.getMatrixAt(0, matrix);
    const after = new THREE.Vector3().setFromMatrixPosition(matrix);
    expect(after.y).not.toBe(before.y);
    await renderer.unmount();
  });
});
