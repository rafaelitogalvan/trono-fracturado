import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { BoardSquare, PieceColor, PieceType } from '../../core/types';
import { PIECE_Y } from '../../engine3d/boardLayout';
import { useGameStore } from '../../store/useGameStore';
import { cameraDirective } from '../cameraDirective';
import { combatDirector, createPieceHandle, ghostRegistry, worldOf } from '../CombatDirector';
import type { ClipName } from '../CombatDirector';
import { EffectsPool } from '../effects/EffectsPool';

const CAPTURE_FEN = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
const NODES = ['torso', 'head', 'rightArm', 'leftArm', 'weapon'] as const;

function makeHandle(square: BoardSquare, color: PieceColor, type: PieceType, clips?: ClipName[]) {
  const root = new THREE.Group();
  for (const node of NODES) {
    const group = new THREE.Group();
    group.name = node;
    group.position.set(0, 0.1, 0);
    root.add(group);
  }
  if (clips) {
    root.userData.playClip = (name: ClipName) => {
      clips.push(name);
    };
  }
  root.scale.setScalar(0.82);
  root.position.copy(worldOf(square));
  return createPieceHandle({ square, color, type, root, homeRotationY: color === 'b' ? Math.PI : 0 });
}

function step(totalMs: number, stepMs = 16): void {
  const iterations = Math.ceil(totalMs / stepMs);
  for (let index = 0; index < iterations; index += 1) combatDirector.update(stepMs / 1000);
}

function stepUntil(predicate: () => boolean, maxMs = 8000, stepMs = 16): void {
  let elapsed = 0;
  while (elapsed < maxMs) {
    if (predicate()) return;
    combatDirector.update(stepMs / 1000);
    elapsed += stepMs;
  }
  throw new Error('la animación no terminó dentro del presupuesto');
}

function angleDelta(a: number, b: number): number {
  const delta = (((a - b + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return Math.abs(delta);
}

function duelSetup(): { attacker: ReturnType<typeof makeHandle>; ghost: ReturnType<typeof makeHandle>; ghostId: string; impactMs: number; focusMs: number } {
  useGameStore.getState().newGame({ fen: CAPTURE_FEN, playerColor: 'w', difficulty: 'escudero' });
  const attacker = makeHandle('d5', 'w', 'p');
  const unregister = combatDirector.registerPiece(attacker);
  useGameStore.getState().attemptMove('e4', 'd5');
  const event = useGameStore.getState().activeEvent;
  if (!event || event.kind !== 'duel') throw new Error('se esperaba un duelo');
  step(40);
  const spec = ghostRegistry.getSnapshot()[0];
  const ghost = makeHandle(spec.square, spec.color, spec.type);
  const unregisterGhost = combatDirector.registerGhost(spec.id, ghost);
  unregisterGhosts.push(unregisterGhost);
  unregisters.push(unregister, unregisterGhost);
  return { attacker, ghost, ghostId: spec.id, impactMs: event.impactMs, focusMs: event.focusMs };
}

const unregisters: (() => void)[] = [];
const unregisterGhosts: (() => void)[] = [];

beforeEach(() => {
  useGameStore.getState().newGame({ playerColor: 'w', difficulty: 'escudero' });
  combatDirector.attach(new EffectsPool());
  cameraDirective.reset();
});

afterEach(() => {
  combatDirector.detach();
  useGameStore.getState().newGame();
  cameraDirective.reset();
  unregisters.length = 0;
  unregisterGhosts.length = 0;
});

describe('CombatDirector · duelo cuerpo a cuerpo', () => {
  it('detiene al atacante frente al defensor sin atravesarlo', () => {
    const { attacker, impactMs } = duelSetup();
    const defenderHome = worldOf('d5');

    stepUntil(() => combatDirector.elapsedMs > impactMs * 0.6, 4000);
    const gap = attacker.root.position.distanceTo(defenderHome);
    expect(gap).toBeGreaterThan(0.3);
    expect(gap).toBeLessThan(0.95);

    const forward = defenderHome.clone().sub(attacker.root.position).setY(0);
    const expectedYaw = Math.atan2(forward.x, forward.z);
    expect(angleDelta(attacker.root.rotation.y, expectedYaw)).toBeLessThan(0.25);
  });

  it('gira al defensor hacia el atacante en guardia', () => {
    const { ghost, impactMs } = duelSetup();
    const attackerOrigin = worldOf('e4');
    const direction = worldOf('d5').sub(attackerOrigin).normalize();
    const expectedYaw = Math.atan2(-direction.x, -direction.z);

    stepUntil(() => combatDirector.elapsedMs > impactMs * 0.7, 4000);
    expect(angleDelta(ghost.root.rotation.y, expectedYaw)).toBeLessThan(0.2);
    expect(ghost.root.position.distanceTo(worldOf('d5'))).toBeLessThan(0.05);
  });

  it('hace retroceder al defensor y lo derriba sobre las losas antes de desvanecerlo', () => {
    const { ghost, impactMs } = duelSetup();
    stepUntil(() => combatDirector.elapsedMs > impactMs + 60 + 120, 5000);
    step(180);
    expect(ghost.root.rotation.x).toBeLessThan(-0.2);
    expect(ghost.root.position.y).toBeLessThan(PIECE_Y - 0.05);
    expect(ghost.root.position.y).toBeGreaterThan(PIECE_Y - 0.5);

    step(320);
    expect(ghost.root.scale.x).toBeLessThan(0.9);
  });

  it('dispara los clips attack, hit y death del modelo cuando existen', () => {
    useGameStore.getState().newGame({ fen: CAPTURE_FEN, playerColor: 'w', difficulty: 'escudero' });
    const attackerClips: ClipName[] = [];
    const ghostClips: ClipName[] = [];
    const attacker = makeHandle('d5', 'w', 'p', attackerClips);
    const unregister = combatDirector.registerPiece(attacker);
    useGameStore.getState().attemptMove('e4', 'd5');
    step(40);
    const spec = ghostRegistry.getSnapshot()[0];
    const ghost = makeHandle(spec.square, spec.color, spec.type, ghostClips);
    const unregisterGhost = combatDirector.registerGhost(spec.id, ghost);

    stepUntil(() => !useGameStore.getState().isResolving, 8000);
    expect(attackerClips).toContain('attack');
    expect(ghostClips).toContain('hit');
    expect(ghostClips).toContain('death');
    unregister();
    unregisterGhost();
  });

  it('mantiene el choque de armas con chispas en el punto de contacto', () => {
    const effects = new EffectsPool();
    combatDirector.detach();
    combatDirector.attach(effects);
    const { impactMs } = duelSetup();
    stepUntil(() => combatDirector.elapsedMs > impactMs + 30, 5000);
    expect(effects.liveDebris()).toBeGreaterThan(20);
    expect(effects.lightingFlashes()).toBeGreaterThan(0);
  });
});
