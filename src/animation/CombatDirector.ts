import * as THREE from 'three';
import type { BoardSquare, PieceColor, PieceType } from '../core/types';
import { PIECE_Y, squareToWorld } from '../engine3d/boardLayout';
import { RIG_NODES } from '../engine3d/rig';
import { soundEngine } from '../audio/SoundEngine';
import { useGameStore } from '../store/useGameStore';
import { cameraDirective } from './cameraDirective';
import { duelFraming } from './duelCamera';
import { directorState } from './directorStatus';
import type { CameraShot } from './cameraDirective';
import { easeInCubic, easeInOutCubic, easeOutCubic, clamp01, segment, smoothstep } from './easing';
import type { EffectsPool } from './effects/EffectsPool';
import type {
  CastleEvent,
  CheckEvent,
  CheckmateEvent,
  CinematicEvent,
  DuelEvent,
  PromotionEvent,
  TraverseEvent,
} from './events';


function shortestAngle(from: number, to: number): number {
  const delta = (((to - from + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return delta;
}

export interface NodeBase {
  position: THREE.Vector3;
  rotation: THREE.Euler;
  scale: THREE.Vector3;
}

export type ClipName = 'idle' | 'walk' | 'attack' | 'hit' | 'death';

export type ClipPlayback = (name: ClipName) => void;

export interface PieceHandle {
  square: BoardSquare;
  color: PieceColor;
  type: PieceType;
  root: THREE.Group;
  nodes: Map<string, THREE.Object3D>;
  bases: Map<THREE.Object3D, NodeBase>;
  baseScale: THREE.Vector3;
  home: THREE.Vector3;
  homeRotationY: number;
  playClip: ClipPlayback | null;
}

export interface PieceHandleInput {
  square: BoardSquare;
  color: PieceColor;
  type: PieceType;
  root: THREE.Group;
  homeRotationY: number;
}

export interface GhostSpec {
  id: string;
  square: BoardSquare;
  type: PieceType;
  color: PieceColor;
}

const ANIMATED_NODES: string[] = [
  RIG_NODES.torso,
  RIG_NODES.head,
  RIG_NODES.rightArm,
  RIG_NODES.leftArm,
  RIG_NODES.weapon,
  RIG_NODES.shield,
  RIG_NODES.cape,
];

export function createPieceHandle(input: PieceHandleInput): PieceHandle {
  const nodes = new Map<string, THREE.Object3D>();
  const bases = new Map<THREE.Object3D, NodeBase>();

  input.root.updateWorldMatrix(false, true);
  for (const name of ANIMATED_NODES) {
    const node = input.root.getObjectByName(name);
    if (!node) continue;
    nodes.set(name, node);
    const base: NodeBase = {
      position: node.position.clone(),
      rotation: node.rotation.clone(),
      scale: node.scale.clone(),
    };
    bases.set(node, base);
  }

  const clipHost = input.root.userData as { playClip?: unknown };
  const playClip = typeof clipHost.playClip === 'function' ? (clipHost.playClip as ClipPlayback) : null;

  return {
    square: input.square,
    color: input.color,
    type: input.type,
    root: input.root,
    nodes,
    bases,
    baseScale: input.root.scale.clone(),
    home: worldOf(input.square),
    homeRotationY: input.homeRotationY,
    playClip,
  };
}

export function worldOf(square: BoardSquare): THREE.Vector3 {
  const { x, z } = squareToWorld(square);
  return new THREE.Vector3(x, PIECE_Y, z);
}

class GhostRegistry {
  private items: GhostSpec[] = [];
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): GhostSpec[] => this.items;

  add(spec: GhostSpec): void {
    if (this.items.some((item) => item.id === spec.id)) return;
    this.items = [...this.items, spec];
    this.notify();
  }

  remove(id: string): void {
    const next = this.items.filter((item) => item.id !== id);
    if (next.length === this.items.length) return;
    this.items = next;
    this.notify();
  }

  clear(): void {
    if (this.items.length === 0) return;
    this.items = [];
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}

export const ghostRegistry = new GhostRegistry();

interface RunningEvent {
  event: CinematicEvent;
  elapsed: number;
  duration: number;
  fired: Set<string>;
  handles: PieceHandle[];
  ghosts: string[];
  shot: CameraShot | null;
}

export class CombatDirector {
  private running: RunningEvent | null = null;
  private effects: EffectsPool | null = null;
  private attached = false;
  private unsubscribeGame: (() => void) | null = null;
  private readonly pieces = new Map<BoardSquare, PieceHandle>();
  private readonly ghostHandles = new Map<string, PieceHandle>();
  private readonly scratch = new THREE.Vector3();

  get isAttached(): boolean {
    return this.attached;
  }

  get activeEventId(): string | null {
    return this.running?.event.id ?? null;
  }

  get elapsedMs(): number {
    return this.running?.elapsed ?? 0;
  }

  attach(effects: EffectsPool): void {
    this.effects = effects;
    this.attached = true;
    directorState.attached = true;
    this.unsubscribeGame?.();
    this.unsubscribeGame = useGameStore.subscribe((state) => {
      if (this.running && state.activeEvent?.id !== this.running.event.id) this.abort();
    });
  }

  detach(): void {
    const hadEvent = useGameStore.getState().activeEvent !== null;
    this.unsubscribeGame?.();
    this.unsubscribeGame = null;
    this.abort();
    this.effects = null;
    this.attached = false;
    directorState.attached = false;
    if (hadEvent) useGameStore.getState().skipCinematics();
  }

  registerPiece(handle: PieceHandle): () => void {
    this.pieces.set(handle.square, handle);
    return () => {
      if (this.pieces.get(handle.square) === handle) this.pieces.delete(handle.square);
    };
  }

  registerGhost(id: string, handle: PieceHandle): () => void {
    this.ghostHandles.set(id, handle);
    return () => {
      if (this.ghostHandles.get(id) === handle) this.ghostHandles.delete(id);
    };
  }

  pieceAt(square: BoardSquare): PieceHandle | undefined {
    return this.pieces.get(square);
  }

  update(delta: number): void {
    if (!this.attached) return;
    const state = useGameStore.getState();
    const active = state.activeEvent;

    if (this.running && (!active || active.id !== this.running.event.id)) {
      this.abort();
      return;
    }

    if (!this.running) {
      if (!active) return;
      this.begin(active);
      if (!this.running) return;
    }

    const run = this.running;
    run.elapsed += Math.min(delta, 0.05) * 1000;
    this.advance(run);

    if (run.elapsed >= run.duration) {
      this.finish(run);
    }
  }

  private finish(run: RunningEvent): void {
    this.restore(run);
    this.running = null;
    this.purge();
    useGameStore.getState().completeActiveEvent();
  }

  private abort(): void {
    if (this.running) this.restore(this.running);
    this.running = null;
    this.purge();
  }

  private purge(): void {
    for (const handle of this.ghostHandles.values()) handle.root.visible = false;
    this.ghostHandles.clear();
    ghostRegistry.clear();
    this.effects?.reset();
    cameraDirective.clearShot();
  }

  private restore(run: RunningEvent): void {
    for (const handle of run.handles) this.resetHandle(handle);
    run.handles.length = 0;
    run.ghosts.length = 0;
    cameraDirective.clearShot();
  }

  private resetHandle(handle: PieceHandle): void {
    handle.root.position.copy(handle.home);
    handle.root.rotation.set(0, handle.homeRotationY, 0);
    handle.root.scale.copy(handle.baseScale);
    this.playClip(handle, 'idle');
    for (const [node, base] of handle.bases) {
      node.position.copy(base.position);
      node.rotation.copy(base.rotation);
      node.scale.copy(base.scale);
    }
  }

  private touch(run: RunningEvent, handle: PieceHandle): void {
    if (!run.handles.includes(handle)) run.handles.push(handle);
  }

  private begin(event: CinematicEvent): void {
    const run: RunningEvent = {
      event,
      elapsed: 0,
      duration: Math.max(80, event.durationMs),
      fired: new Set<string>(),
      handles: [],
      ghosts: [],
      shot: null,
    };
    this.running = run;

    switch (event.kind) {
      case 'traverse': {
        const handle = this.pieces.get(event.to);
        if (handle) {
          this.touch(run, handle);
          this.playClip(handle, 'walk');
        }
        break;
      }
      case 'duel': {
        const attacker = this.duelAttacker(event);
        if (attacker) this.touch(run, attacker);
        this.spawnGhost(run, event);
        this.frameDuel(run, event);
        break;
      }
      case 'castle': {
        const king = this.pieces.get(event.king.to);
        const rook = this.pieces.get(event.rook.to);
        if (king) this.touch(run, king);
        if (rook) this.touch(run, rook);
        break;
      }
      case 'check':
      case 'checkmate': {
        const king = this.pieces.get(event.kingSquare);
        if (king) this.touch(run, king);
        if (event.kind === 'checkmate') this.frameCheckmate(run, event);
        break;
      }
      case 'promotion': {
        const piece = this.pieces.get(event.square);
        if (piece) this.touch(run, piece);
        break;
      }
      default:
        break;
    }
  }

  private duelAttacker(event: DuelEvent): PieceHandle | undefined {
    const attacker = this.pieces.get(event.attackerTarget);
    return attacker?.color === event.attacker.color ? attacker : undefined;
  }

  private spawnGhost(run: RunningEvent, event: DuelEvent): void {
    const id = `ghost-${event.id}`;
    ghostRegistry.add({
      id,
      square: event.defenderSquare,
      type: event.defender.type,
      color: event.defender.color,
    });
    run.ghosts.push(id);
  }

  private duelAxis(event: DuelEvent): { direction: THREE.Vector3; distance: number; facing: number } {
    const from = worldOf(event.attacker.square);
    const to = worldOf(event.defenderSquare);
    const raw = new THREE.Vector3().subVectors(to, from);
    const distance = raw.length();
    const direction = distance > 0.0001 ? raw.clone().normalize() : new THREE.Vector3(0, 0, -1);
    return { direction, distance, facing: Math.atan2(direction.x, direction.z) };
  }

  private contactPoint(event: DuelEvent): THREE.Vector3 {
    const { direction } = this.duelAxis(event);
    return worldOf(event.defenderSquare).addScaledVector(direction, -0.44).setY(0.62);
  }

  private frameDuel(run: RunningEvent, event: DuelEvent): void {
    const attacker = worldOf(event.attacker.square);
    const defender = worldOf(event.defenderSquare);
    const framing = duelFraming(attacker, defender);
    run.shot = {
      position: framing.position,
      target: framing.target,
      fov: framing.fov,
      damping: framing.damping,
    };
    cameraDirective.setShot(run.shot);
  }

  private frameCheckmate(run: RunningEvent, event: CheckmateEvent): void {
    const king = worldOf(event.kingSquare);
    run.shot = {
      position: new THREE.Vector3(king.x + 3.6, 2.4, king.z + 2.2),
      target: king.clone().setY(0.5),
      fov: 36,
      damping: 2.6,
    };
    cameraDirective.setShot(run.shot);
  }

  private advance(run: RunningEvent): void {
    switch (run.event.kind) {
      case 'traverse':
        this.animateTraverse(run, run.event);
        break;
      case 'duel':
        this.animateDuel(run, run.event);
        break;
      case 'castle':
        this.animateCastle(run, run.event);
        break;
      case 'check':
        this.animateCheck(run, run.event);
        break;
      case 'checkmate':
        this.animateCheckmate(run, run.event);
        break;
      case 'promotion':
        this.animatePromotion(run, run.event);
        break;
      default:
        break;
    }
  }

  private animateTraverse(run: RunningEvent, event: TraverseEvent): void {
    const handle = this.pieces.get(event.to);
    if (!handle || handle.color !== event.color || handle.type !== event.piece) return;
    this.touch(run, handle);
    this.playClip(handle, 'walk');
    const p = clamp01(run.elapsed / run.duration);
    const from = worldOf(event.from);
    const to = worldOf(event.to);
    const eased = easeInOutCubic(p);
    const style = event.style;

    handle.root.position.lerpVectors(from, to, eased);
    if (style === 'gallop') {
      handle.root.position.y += Math.sin(Math.PI * p) * 0.62;
      handle.root.rotation.y = handle.homeRotationY + Math.sin(Math.PI * p) * Math.PI * 2;
    } else {
      const hops = style === 'siege' ? 2 : style === 'royal' ? 3 : 4;
      handle.root.position.y += Math.abs(Math.sin(p * Math.PI * hops)) * (style === 'siege' ? 0.035 : 0.06);
    }

    const tilt = Math.sin(p * Math.PI) * (style === 'siege' ? 0.05 : style === 'royal' ? 0.06 : 0.1);
    this.rotate(handle, RIG_NODES.torso, tilt, 0, 0);
    this.rotate(handle, RIG_NODES.head, -tilt * 0.45, 0, 0);

    const step = Math.floor(p * 9);
    if (p > 0.1 && p < 0.92 && event.dustTrail && !run.fired.has(`dust-${step}`)) {
      run.fired.add(`dust-${step}`);
      this.effects?.emitDust(this.scratch.copy(handle.root.position).setY(0.1), 3);
    }

    if (style === 'gallop' && p > 0.9 && !run.fired.has('landing')) {
      run.fired.add('landing');
      cameraDirective.addShake(0.35);
      this.effects?.emitDust(this.scratch.copy(handle.root.position).setY(0.08), 9);
    }
  }

  private animateDuel(run: RunningEvent, event: DuelEvent): void {
    const attacker = this.duelAttacker(event);
    const ghost = this.ghostHandles.get(run.ghosts[0] ?? '');
    if (!attacker) return;
    this.touch(run, attacker);

    const t = run.elapsed;
    const impactMs = event.impactMs;
    const hitStopEnd = impactMs + event.hitStopMs;
    const { direction, distance, facing } = this.duelAxis(event);
    const start = worldOf(event.attacker.square);
    const defenderHome = worldOf(event.defenderSquare);
    const strikeDistance = Math.min(0.72, Math.max(0.46, distance * 0.52));
    const faceToFace = defenderHome.clone().addScaledVector(direction, -strikeDistance);
    const ghostFacing = Math.atan2(-direction.x, -direction.z);

    if (ghost && t < hitStopEnd) {
      ghost.root.rotation.y = ghostFacing;
      ghost.root.position.copy(defenderHome);
      this.playClip(ghost, 'hit');
    }

    if (t >= impactMs) {
      if (!run.fired.has('impact')) {
        run.fired.add('impact');
        this.applyImpact(event, attacker);
      }
      if (t < hitStopEnd) return;
      this.playAftermath(run, event, attacker, ghost);
      return;
    }

    const windupEnd = Math.max(60, impactMs - 260);
    const charge = easeInOutCubic(segment(t, event.focusMs * 0.25, windupEnd + 70));
    const lunge = easeInCubic(segment(t, windupEnd, impactMs));

    if (event.choreography !== 'royalTeleport') {
      attacker.root.position.lerpVectors(start, faceToFace, charge);
      attacker.root.position.addScaledVector(direction, lunge * 0.18);
      attacker.root.position.y += Math.sin(Math.PI * clamp01(lunge)) * 0.02;
      const turn = clamp01(segment(t, 0, event.focusMs * 0.72));
      attacker.root.rotation.y = attacker.homeRotationY + shortestAngle(attacker.homeRotationY, facing) * turn;
    }

    if (t >= windupEnd * 0.55) this.playClip(attacker, 'attack');

    switch (event.choreography) {
      case 'cleave': {
        this.playCleave(attacker, event, t, windupEnd, run);
        break;
      }
      case 'lanceCharge': {
        this.playLanceCharge(attacker, t, windupEnd);
        break;
      }
      case 'arcaneBolt': {
        this.playArcaneBolt(run, attacker, event, t);
        break;
      }
      case 'siegeShot': {
        this.playSiegeShot(run, attacker, event, t, windupEnd);
        break;
      }
      case 'royalTeleport': {
        this.playRoyalTeleport(run, attacker, event, t, start, faceToFace, windupEnd);
        break;
      }
      default:
        break;
    }

    if (t > run.duration - 380) cameraDirective.clearShot();
  }

  private playCleave(
    attacker: PieceHandle,
    event: DuelEvent,
    t: number,
    windupEnd: number,
    run: RunningEvent,
  ): void {
    if (t < windupEnd) {
      const w = easeOutCubic(segment(t, 0, windupEnd));
      this.rotate(attacker, RIG_NODES.torso, -0.26 * w, 0.36 * w, 0);
      this.rotate(attacker, RIG_NODES.head, 0.1 * w, -0.14 * w, 0);
      this.rotate(attacker, RIG_NODES.rightArm, -2.05 * w, 0, -0.26 * w);
      this.rotate(attacker, RIG_NODES.leftArm, 0.42 * w, 0, 0.2 * w);
      return;
    }
    const s = easeInCubic(segment(t, windupEnd, event.impactMs));
    this.rotate(attacker, RIG_NODES.torso, -0.26 + 0.6 * s, 0.36 - 0.26 * s, 0);
    this.rotate(attacker, RIG_NODES.head, 0.1 - 0.18 * s, -0.14 + 0.12 * s, 0);
    this.rotate(attacker, RIG_NODES.rightArm, -2.05 + 3.3 * s, 0, -0.26 + 0.32 * s);
    this.rotate(attacker, RIG_NODES.leftArm, 0.42 - 0.58 * s, 0, 0.2);
    if (s > 0.12 && !run.fired.has('trail')) {
      run.fired.add('trail');
      const blade = this.nodeWorldPosition(attacker, RIG_NODES.weapon);
      this.effects?.emitTrail(blade, this.contactPoint(event), 0xffe6a8);
    }
  }

  private playLanceCharge(attacker: PieceHandle, t: number, windupEnd: number): void {
    const lean = easeOutCubic(segment(t, 0, windupEnd));
    this.rotate(attacker, RIG_NODES.torso, 0.36 * lean, 0, 0);
    this.rotate(attacker, RIG_NODES.head, -0.14 * lean, 0, 0);
    this.rotate(attacker, RIG_NODES.rightArm, 0.48 * lean, 0, -0.12 * lean);
    attacker.root.position.y += Math.abs(Math.sin(t / 68)) * 0.05 * lean;
  }

  private playArcaneBolt(
    run: RunningEvent,
    attacker: PieceHandle,
    event: DuelEvent,
    t: number,
  ): void {
    const raise = easeOutCubic(segment(t, 0, event.focusMs + 140));
    this.rotate(attacker, RIG_NODES.rightArm, -1.2 * raise, 0, 0.2 * raise);
    this.rotate(attacker, RIG_NODES.torso, -0.08 * raise, -0.2 * raise, 0);
    if (raise > 0.7 && !run.fired.has('bolt')) {
      run.fired.add('bolt');
      const tip = this.nodeWorldPosition(attacker, RIG_NODES.weapon);
      this.effects?.emitProjectile(
        tip,
        worldOf(event.defenderSquare).setY(0.6),
        Math.max(140, event.impactMs - t),
        0x9db8ff,
        0.85,
      );
      this.effects?.flash(tip, 0x9db8ff, 9);
    }
  }

  private playSiegeShot(
    run: RunningEvent,
    attacker: PieceHandle,
    event: DuelEvent,
    t: number,
    windupEnd: number,
  ): void {
    const recoil = Math.sin(segment(t, 0, windupEnd) * Math.PI) * 0.22;
    const backward = worldOf(event.defenderSquare).sub(worldOf(event.attackerTarget)).normalize();
    attacker.root.position.addScaledVector(backward, recoil);
    this.rotate(attacker, RIG_NODES.torso, -0.08 * Math.sin(segment(t, 0, windupEnd) * Math.PI), 0, 0);
    if (!run.fired.has('shot') && t > windupEnd * 0.55) {
      run.fired.add('shot');
      const muzzle = this.nodeWorldPosition(attacker, RIG_NODES.weapon);
      this.effects?.emitProjectile(
        muzzle,
        worldOf(event.defenderSquare).setY(0.5),
        Math.max(120, event.impactMs - t),
        0xff9a4d,
        0.3,
      );
      this.effects?.flash(muzzle, 0xff9a4d, 12);
      cameraDirective.addShake(0.22);
    }
  }

  private playRoyalTeleport(
    run: RunningEvent,
    attacker: PieceHandle,
    event: DuelEvent,
    t: number,
    start: THREE.Vector3,
    end: THREE.Vector3,
    windupEnd: number,
  ): void {
    const blink = event.focusMs * 0.55;
    if (t < blink) {
      attacker.root.position.copy(start);
    } else if (t < blink + 220) {
      attacker.root.position.lerpVectors(start, end, easeOutCubic(segment(t, blink, blink + 220)) * 0.55);
    } else {
      attacker.root.position.lerpVectors(start, end, 0.55 + easeOutCubic(segment(t, blink + 220, event.impactMs)) * 0.45);
    }
    if (t >= blink && !run.fired.has('blink-1')) {
      run.fired.add('blink-1');
      this.effects?.flash(start, 0xffd98a, 10);
      this.effects?.emitDebris(start, { count: 18, color: 0xffe6a8, speed: 1.4, life: 0.5, lift: 1.1 });
    }
    if (t >= blink + 220 && !run.fired.has('blink-2')) {
      run.fired.add('blink-2');
      this.effects?.flash(worldOf(event.attackerTarget), 0xffd98a, 12);
    }
    const spinStart = Math.max(windupEnd - 320, blink + 220);
    const spin = easeInOutCubic(segment(t, spinStart, event.impactMs));
    attacker.root.rotation.y = attacker.homeRotationY + spin * Math.PI * 2;
    this.rotate(attacker, RIG_NODES.rightArm, -0.35 * spin, 0, -0.4 * spin);
    this.rotate(attacker, RIG_NODES.torso, 0, 0.4 * spin, 0);
  }

  private applyImpact(event: DuelEvent, attacker?: PieceHandle): void {
    const point = worldOf(event.defenderSquare).setY(0.55);
    const contact = this.contactPoint(event);
    const warmth = event.attacker.color === 'w' ? 0xffd98a : 0xff6a3d;
    soundEngine.play(event.choreography === 'siegeShot' ? 'siege' : 'clash', 1.05);
    if (attacker) {
      const blade = this.nodeWorldPosition(attacker, RIG_NODES.weapon);
      const clash = contact.clone().lerp(blade, 0.45);
      this.effects?.flash(clash, 0xffe3aa, 6);
      this.effects?.emitDebris(clash, {
        count: Math.max(20, Math.round(event.debrisBurst * 0.6)),
        color: 0xfff1c2,
        speed: 3.8,
        size: 0.035,
        life: 0.32,
        lift: 1,
      });
      this.effects?.emitTrail(blade, contact, 0xffe6a8);
    }
    this.effects?.flash(point, warmth, 5);
    this.effects?.emitDebris(point, {
      count: event.debrisBurst,
      color: warmth,
      speed: event.choreography === 'siegeShot' ? 4.1 : 3.4,
      size: 0.1,
      life: 1.15,
    });
    this.effects?.emitShockwave(contact, warmth, event.choreography === 'siegeShot' ? 2.3 : 1.35);
    cameraDirective.addShake(event.cameraShake);
    if (event.choreography === 'siegeShot' || event.choreography === 'royalTeleport') {
      this.effects?.emitDust(point.clone().setY(0.1), 14);
    }
  }

  private playAftermath(
    run: RunningEvent,
    event: DuelEvent,
    attacker: PieceHandle,
    ghost: PieceHandle | undefined,
  ): void {
    const startMs = event.impactMs + event.hitStopMs;
    const { direction, distance } = this.duelAxis(event);
    const defenderHome = worldOf(event.defenderSquare);
    const strikeDistance = Math.min(0.72, Math.max(0.46, distance * 0.52));
    const fall = smoothstep(segment(run.elapsed, startMs, run.duration));

    if (ghost) {
      const recoil = easeOutCubic(segment(run.elapsed, startMs, startMs + 220)) * (1 - fall * 0.5);
      const dissolve = clamp01((fall - 0.62) / 0.38);
      ghost.root.position.copy(defenderHome).addScaledVector(direction, -recoil * 0.22);
      ghost.root.position.y = PIECE_Y - fall * 0.3;
      ghost.root.rotation.x = -fall * 1.42;
      ghost.root.rotation.z = fall * 0.24;
      ghost.root.scale.setScalar(Math.max(0.001, 1 - dissolve * 0.9));
      if (fall > 0.3 && !run.fired.has('death')) {
        run.fired.add('death');
        this.playClip(ghost, 'death');
        this.effects?.emitDust(ghost.root.position.clone().setY(0.12), 10);
      }
      if (fall > 0.55 && !run.fired.has('crumble')) {
        run.fired.add('crumble');
        soundEngine.play('fall', 0.9);
        this.effects?.emitDebris(ghost.root.position.clone().setY(0.24), {
          count: 26,
          color: 0x8a8a96,
          speed: 1.8,
          size: 0.08,
          life: 0.8,
        });
      }
    }

    const recover = easeOutCubic(segment(run.elapsed, startMs, run.duration));
    const faceToFace = defenderHome.clone().addScaledVector(direction, -strikeDistance);
    attacker.root.position.lerpVectors(faceToFace, attacker.home, recover);
    this.rotate(attacker, RIG_NODES.rightArm, 1.25 - 1.25 * recover, 0, 0.06);
    this.rotate(attacker, RIG_NODES.torso, 0.34 - 0.34 * recover, 0.36 - 0.36 * recover, 0);
    this.rotate(attacker, RIG_NODES.head, -0.08 + 0.08 * recover, -0.02 + 0.02 * recover, 0);
    if (run.elapsed > run.duration - 380) cameraDirective.clearShot();
  }

  private animateCastle(run: RunningEvent, event: CastleEvent): void {
    const p = clamp01(run.elapsed / run.duration);
    const king = this.pieces.get(event.king.to);
    const rook = this.pieces.get(event.rook.to);
    if (king) this.touch(run, king);
    if (rook) this.touch(run, rook);

    if (king) {
      king.root.position.lerpVectors(worldOf(event.king.from), worldOf(event.king.to), easeInOutCubic(p));
      king.root.position.y += Math.abs(Math.sin(p * Math.PI * 3)) * 0.045;
      this.rotate(king, RIG_NODES.torso, Math.sin(p * Math.PI) * 0.06, 0, 0);
    }
    if (rook) {
      rook.root.position.lerpVectors(worldOf(event.rook.from), worldOf(event.rook.to), easeInOutCubic(segment(p, 0.12, 1)));
      rook.root.position.y += Math.abs(Math.sin(p * Math.PI * 4)) * 0.03;
    }
    if (p > 0.2 && p < 0.85) {
      const step = Math.floor(p * 6);
      if (!run.fired.has(`castle-dust-${step}`)) {
        run.fired.add(`castle-dust-${step}`);
        if (king) this.effects?.emitDust(this.scratch.copy(king.root.position).setY(0.1), 3);
      }
    }
  }

  private animateCheck(run: RunningEvent, event: CheckEvent): void {
    const king = this.pieces.get(event.kingSquare);
    const position = worldOf(event.kingSquare);
    if (king) this.touch(run, king);
    if (!run.fired.has('warn')) {
      run.fired.add('warn');
      this.effects?.flash(position.clone().setY(1.5), 0xff5a4d, 16);
      this.effects?.emitShockwave(position, 0xff5a4d, 1.05);
      cameraDirective.addShake(0.14);
    }
    if (king) {
      const pulse = 1 + Math.max(0, Math.sin(run.elapsed / 85)) * 0.035;
      king.root.scale.copy(king.baseScale).multiplyScalar(pulse);
    }
  }

  private animateCheckmate(run: RunningEvent, event: CheckmateEvent): void {
    const king = this.pieces.get(event.kingSquare);
    const position = worldOf(event.kingSquare);
    if (king) this.touch(run, king);
    const progress = clamp01(run.elapsed / run.duration);

    if (!run.shot) {
      run.shot = {
        position: new THREE.Vector3(),
        target: position.clone().setY(0.5),
        fov: 36,
        damping: 2.6,
      };
    }
    const angle = -0.9 + progress * 1.6;
    const radius = 4.5 - progress * 1.1;
    run.shot.position.set(position.x + Math.cos(angle) * radius, 2.35 - progress * 0.5, position.z + Math.sin(angle) * radius);
    cameraDirective.setShot(run.shot);

    if (!run.fired.has('flare')) {
      run.fired.add('flare');
      this.effects?.flash(position.clone().setY(1.2), 0xff3b3b, 24);
      this.effects?.emitShockwave(position, 0xff3b3b, 2.4);
      this.effects?.emitDebris(position.clone().setY(0.5), { count: 70, color: 0xff6a3d, speed: 3.6, life: 1.3 });
      cameraDirective.addShake(0.55);
    }

    if (king) {
      const collapse = smoothstep(segment(run.elapsed, run.duration * 0.32, run.duration * 0.82));
      king.root.rotation.z = collapse * 1.45;
      king.root.position.y = PIECE_Y - collapse * 0.3;
    }
  }

  private animatePromotion(run: RunningEvent, event: PromotionEvent): void {
    const piece = this.pieces.get(event.square);
    const position = worldOf(event.square);
    if (piece) this.touch(run, piece);
    if (!run.fired.has('beam')) {
      run.fired.add('beam');
      this.effects?.flash(position.clone().setY(0.9), 0xffd98a, 22);
      this.effects?.emitShockwave(position, 0xffd98a, 1.5);
      this.effects?.emitDebris(position.clone().setY(0.45), {
        count: 46,
        color: 0xffe6a8,
        speed: 1.5,
        life: 1.1,
        lift: 2.4,
      });
    }
    if (piece) {
      const p = clamp01(run.elapsed / run.duration);
      piece.root.position.y = PIECE_Y + Math.sin(p * Math.PI) * 0.24;
      piece.root.scale.copy(piece.baseScale).multiplyScalar(1 + Math.sin(p * Math.PI) * 0.06);
    }
  }

  private playClip(handle: PieceHandle | undefined, name: ClipName): void {
    handle?.playClip?.(name);
  }

  private rotate(handle: PieceHandle, nodeName: string, dx: number, dy: number, dz: number): void {
    const node = handle.nodes.get(nodeName);
    if (!node) return;
    const base = handle.bases.get(node);
    if (!base) return;
    node.rotation.set(base.rotation.x + dx, base.rotation.y + dy, base.rotation.z + dz);
  }

  private nodeWorldPosition(handle: PieceHandle, nodeName: string): THREE.Vector3 {
    const node = handle.nodes.get(nodeName) ?? handle.root;
    node.updateWorldMatrix(true, false);
    return node.getWorldPosition(new THREE.Vector3());
  }
}

export const combatDirector = new CombatDirector();

export const directorStatus = {
  get attached(): boolean {
    return directorState.attached;
  },
};
