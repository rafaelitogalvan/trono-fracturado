import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { BoardSquare, PieceColor, PieceType } from '../../core/types';
import { useGameStore } from '../../store/useGameStore';
import { cameraDirective } from '../cameraDirective';
import { DUEL_FOV } from '../duelCamera';
import { combatDirector, createPieceHandle, ghostRegistry, worldOf } from '../CombatDirector';
import { EffectsPool } from '../effects/EffectsPool';

const CAPTURE_FEN = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
const CASTLE_FEN = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';

const NODES = ['torso', 'head', 'rightArm', 'leftArm', 'weapon'] as const;

function makeHandle(square: BoardSquare, color: PieceColor, type: PieceType) {
  const root = new THREE.Group();
  for (const node of NODES) {
    const group = new THREE.Group();
    group.name = node;
    group.position.set(0, 0.1, 0);
    root.add(group);
  }
  root.scale.setScalar(0.82);
  root.position.copy(worldOf(square));
  return createPieceHandle({ square, color, type, root, homeRotationY: color === 'b' ? Math.PI : 0 });
}

function step(totalMs: number, stepMs = 16): void {
  const iterations = Math.ceil(totalMs / stepMs);
  for (let index = 0; index < iterations; index += 1) {
    combatDirector.update(stepMs / 1000);
  }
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

let effects: EffectsPool;

beforeEach(() => {
  useGameStore.getState().newGame({ playerColor: 'w', difficulty: 'escudero' });
  effects = new EffectsPool();
  combatDirector.attach(effects);
  cameraDirective.reset();
});

afterEach(() => {
  combatDirector.detach();
  useGameStore.getState().newGame();
  cameraDirective.reset();
});

describe('CombatDirector · bloqueo y liberación del tablero', () => {
  it('mantiene el tablero bloqueado durante el desplazamiento y lo libera al final', () => {
    const handle = makeHandle('e4', 'w', 'p');
    const unregister = combatDirector.registerPiece(handle);

    const outcome = useGameStore.getState().attemptMove('e2', 'e4');
    expect(outcome.status).toBe('applied');
    expect(useGameStore.getState().isResolving).toBe(true);
    expect(useGameStore.getState().activeEvent?.kind).toBe('traverse');

    step(120);
    expect(useGameStore.getState().attemptMove('d2', 'd4').status).toBe('locked');
    expect(handle.root.position.distanceTo(worldOf('e2'))).toBeGreaterThan(0.02);

    stepUntil(() => !useGameStore.getState().isResolving, 3000);
    expect(useGameStore.getState().isResolving).toBe(false);
    expect(useGameStore.getState().activeEvent).toBeNull();
    expect(handle.root.position.distanceTo(worldOf('e4'))).toBeLessThan(0.001);
    expect(handle.root.position.y).toBeCloseTo(worldOf('e4').y, 5);
    unregister();
  });

  it('el caballo salta en parábola, gira en el aire y sacude la cámara al aterrizar', () => {
    const handle = makeHandle('f3', 'w', 'n');
    const unregister = combatDirector.registerPiece(handle);
    useGameStore.getState().attemptMove('g1', 'f3');

    stepUntil(() => combatDirector.elapsedMs > 260, 2000);
    const airborne = handle.root.position.y;
    expect(airborne).toBeGreaterThan(worldOf('f3').y + 0.2);

    stepUntil(() => !useGameStore.getState().isResolving, 3000);
    expect(cameraDirective.shakeTrauma).toBeGreaterThan(0);
    unregister();
  });
});

describe('CombatDirector · coreografía de captura', () => {
  it('monta el fantasma del defensor, encuadra la cámara y limpia al terminar', () => {
    useGameStore.getState().newGame({ fen: CAPTURE_FEN, playerColor: 'w', difficulty: 'escudero' });
    const attacker = makeHandle('d5', 'w', 'p');
    const unregisterAttacker = combatDirector.registerPiece(attacker);

    useGameStore.getState().attemptMove('e4', 'd5');
    const event = useGameStore.getState().activeEvent;
    expect(event?.kind).toBe('duel');
    if (!event || event.kind !== 'duel') throw new Error('se esperaba un duelo');

    step(40);
    expect(ghostRegistry.getSnapshot()).toHaveLength(1);
    expect(cameraDirective.active).toBe(true);
    expect(cameraDirective.shot?.fov).toBe(DUEL_FOV);
    expect(cameraDirective.shot?.target.y ?? 0).toBeLessThan(2);

    const ghostSpec = ghostRegistry.getSnapshot()[0];
    const ghost = makeHandle(ghostSpec.square, ghostSpec.color, ghostSpec.type);
    const unregisterGhost = combatDirector.registerGhost(ghostSpec.id, ghost);

    stepUntil(() => combatDirector.elapsedMs > event.impactMs + 20, 4000);
    expect(effects.liveDebris()).toBeGreaterThan(0);
    expect(effects.lightingFlashes()).toBeGreaterThan(0);
    expect(cameraDirective.shakeTrauma).toBeGreaterThan(0);

    stepUntil(() => !useGameStore.getState().isResolving, 6000);
    expect(ghostRegistry.getSnapshot()).toHaveLength(0);
    expect(cameraDirective.active).toBe(false);
    expect(attacker.root.position.distanceTo(worldOf('d5'))).toBeLessThan(0.001);
    expect(attacker.nodes.get('rightArm')?.rotation.x).toBeCloseTo(0, 5);
    unregisterGhost();
    unregisterAttacker();
  });

  it('congela la pose exactamente durante el hit-stop de 60 ms', () => {
    useGameStore.getState().newGame({ fen: CAPTURE_FEN, playerColor: 'w', difficulty: 'escudero' });
    const attacker = makeHandle('d5', 'w', 'p');
    const unregister = combatDirector.registerPiece(attacker);
    useGameStore.getState().attemptMove('e4', 'd5');
    const event = useGameStore.getState().activeEvent;
    if (!event || event.kind !== 'duel') throw new Error('se esperaba un duelo');
    expect(event.hitStopMs).toBe(60);

    const arm = attacker.nodes.get('rightArm');
    expect(arm).toBeDefined();
    if (!arm) throw new Error('el rig debe exponer rightArm');

    stepUntil(() => combatDirector.elapsedMs > event.impactMs - 4, 4000);
    const before = arm.rotation.x;
    expect(Math.abs(before)).toBeGreaterThan(0.4);

    step(32);
    expect(arm.rotation.x).toBe(before);
    expect(combatDirector.elapsedMs).toBeGreaterThan(event.impactMs);

    stepUntil(() => !useGameStore.getState().isResolving, 6000);
    expect(arm.rotation.x).toBeCloseTo(0, 5);
    unregister();
  });

  it('cada clase de pieza declara su propia partitura', () => {
    const choreographyOf = (fen: string, from: BoardSquare, to: BoardSquare): string | undefined => {
      useGameStore.getState().newGame({ fen, playerColor: 'w', difficulty: 'escudero' });
      const handle = makeHandle(to, 'w', 'q');
      const unregister = combatDirector.registerPiece(handle);
      useGameStore.getState().attemptMove(from, to);
      const event = useGameStore.getState().activeEvent;
      unregister();
      return event?.kind === 'duel' ? event.choreography : undefined;
    };

    expect(choreographyOf('4k3/8/8/8/3q4/5N2/8/4K3 w - - 0 1', 'f3', 'd4')).toBe('lanceCharge');
    expect(choreographyOf('4k3/8/8/8/3q4/2B5/8/4K3 w - - 0 1', 'c3', 'd4')).toBe('arcaneBolt');
    expect(choreographyOf('4k3/8/8/8/3q4/8/8/3RK3 w - - 0 1', 'd1', 'd4')).toBe('siegeShot');
    expect(choreographyOf('4k3/8/8/8/3q4/8/8/3QK3 w - - 0 1', 'd1', 'd4')).toBe('royalTeleport');
  });
});

describe('CombatDirector · eventos especiales', () => {
  it('anima rey y torre en el enroque y libera al final', () => {
    useGameStore.getState().newGame({ fen: CASTLE_FEN, playerColor: 'w', difficulty: 'escudero' });
    const king = makeHandle('g1', 'w', 'k');
    const rook = makeHandle('f1', 'w', 'r');
    const u1 = combatDirector.registerPiece(king);
    const u2 = combatDirector.registerPiece(rook);

    useGameStore.getState().attemptMove('e1', 'g1');
    expect(useGameStore.getState().activeEvent?.kind).toBe('castle');

    step(700);
    expect(king.root.position.distanceTo(worldOf('e1'))).toBeGreaterThan(0.1);
    expect(rook.root.position.distanceTo(worldOf('h1'))).toBeGreaterThan(0.05);

    stepUntil(() => !useGameStore.getState().isResolving, 3000);
    expect(king.root.position.distanceTo(worldOf('g1'))).toBeLessThan(0.001);
    expect(rook.root.position.distanceTo(worldOf('f1'))).toBeLessThan(0.001);
    u1();
    u2();
  });

  it('pulsa una advertencia sobre el rey en jaque y no bloquea indefinidamente', () => {
    useGameStore.getState().newGame({ fen: '4k3/8/8/8/8/8/8/4R1K1 b - - 0 1', playerColor: 'b', difficulty: 'escudero' });
    const king = makeHandle('e8', 'b', 'k');
    const unregister = combatDirector.registerPiece(king);
    useGameStore.getState().attemptMove('e8', 'd8');
    useGameStore.getState().completeActiveEvent();
    stepUntil(() => !useGameStore.getState().isResolving, 4000);
    expect(useGameStore.getState().isResolving).toBe(false);
    unregister();
  });

  it('ejecuta el jaque mate con cámara orbital lenta', () => {
    useGameStore.getState().newGame({ fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', playerColor: 'w', difficulty: 'escudero' });
    const king = makeHandle('g8', 'b', 'k');
    const rook = makeHandle('a8', 'w', 'r');
    const u1 = combatDirector.registerPiece(king);
    const u2 = combatDirector.registerPiece(rook);

    useGameStore.getState().attemptMove('a1', 'a8');
    expect(useGameStore.getState().status.result).toBe('white');

    let checkmateSeen = false;
    let orbitStart = 0;
    let orbitEnd = 0;
    let maxCollapse = 0;
    for (let index = 0; index < 600 && useGameStore.getState().isResolving; index += 1) {
      const active = useGameStore.getState().activeEvent;
      if (active?.kind === 'checkmate') {
        if (!checkmateSeen) {
          checkmateSeen = true;
          orbitStart = cameraDirective.shot?.position.x ?? 0;
        }
        orbitEnd = cameraDirective.shot?.position.x ?? 0;
        maxCollapse = Math.max(maxCollapse, Math.abs(king.root.rotation.z));
      }
      combatDirector.update(0.016);
    }
    expect(checkmateSeen).toBe(true);
    expect(orbitEnd).not.toBe(orbitStart);
    expect(maxCollapse).toBeGreaterThan(0.5);
    expect(useGameStore.getState().isResolving).toBe(false);
    expect(king.root.rotation.z).toBeCloseTo(0, 5);
    u1();
    u2();
  });
});

describe('CombatDirector · limpieza segura', () => {
  it('restaura la escena y libera el tablero al reiniciar a mitad de combate', () => {
    useGameStore.getState().newGame({ fen: CAPTURE_FEN, playerColor: 'w', difficulty: 'escudero' });
    const attacker = makeHandle('d5', 'w', 'p');
    const unregister = combatDirector.registerPiece(attacker);
    useGameStore.getState().attemptMove('e4', 'd5');
    step(200);
    expect(cameraDirective.active).toBe(true);

    useGameStore.getState().newGame({ playerColor: 'w', difficulty: 'escudero' });
    combatDirector.update(0.016);

    expect(cameraDirective.active).toBe(false);
    expect(ghostRegistry.getSnapshot()).toHaveLength(0);
    expect(combatDirector.activeEventId).toBeNull();
    expect(useGameStore.getState().isResolving).toBe(false);
    expect(attacker.root.position.distanceTo(worldOf('d5'))).toBeLessThan(0.001);
    unregister();
  });

  it('restaura la escena al deshacer jugada durante la animación', () => {
    const handle = makeHandle('e4', 'w', 'p');
    const unregister = combatDirector.registerPiece(handle);
    useGameStore.getState().attemptMove('e2', 'e4');
    step(150);
    expect(useGameStore.getState().isResolving).toBe(true);

    useGameStore.getState().skipCinematics();
    combatDirector.update(0.016);

    expect(useGameStore.getState().isResolving).toBe(false);
    expect(combatDirector.activeEventId).toBeNull();
    expect(handle.root.position.distanceTo(worldOf('e4'))).toBeLessThan(0.001);
    unregister();
  });

  it('al desmontarse el director completa el evento para no dejar el tablero bloqueado', () => {
    const handle = makeHandle('e4', 'w', 'p');
    combatDirector.registerPiece(handle);
    useGameStore.getState().attemptMove('e2', 'e4');
    step(80);
    expect(useGameStore.getState().isResolving).toBe(true);

    combatDirector.detach();
    expect(useGameStore.getState().isResolving).toBe(false);
    combatDirector.attach(effects);
  });
});
