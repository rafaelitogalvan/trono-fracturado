import * as THREE from 'three';

export const DUEL_MIN_DISTANCE = 3.6;
export const DUEL_DISTANCE_FACTOR = 1.45;
export const DUEL_FOV = 40;
export const DUEL_CAMERA_HEIGHT = 0.98;
export const DUEL_TARGET_HEIGHT = 0.68;

export interface DuelFraming {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  damping: number;
  distance: number;
  separation: number;
}

const UP = new THREE.Vector3(0, 1, 0);

export function duelFraming(
  attacker: THREE.Vector3,
  defender: THREE.Vector3,
  up: THREE.Vector3 = UP,
): DuelFraming {
  const midpoint = new THREE.Vector3().addVectors(attacker, defender).multiplyScalar(0.5);
  const axis = new THREE.Vector3().subVectors(defender, attacker);
  const separation = axis.length();
  const direction = separation > 0.0001 ? axis.clone().normalize() : new THREE.Vector3(0, 0, -1);

  const side = new THREE.Vector3().crossVectors(direction, up);
  if (side.lengthSq() < 0.0001) side.set(1, 0, 0);
  side.normalize();

  const distance = Math.max(DUEL_MIN_DISTANCE, separation * DUEL_DISTANCE_FACTOR);
  const target = midpoint.clone().setY(DUEL_TARGET_HEIGHT);
  const position = midpoint.clone().addScaledVector(side, distance).setY(DUEL_CAMERA_HEIGHT);

  return { position, target, fov: DUEL_FOV, damping: 4.2, distance, separation };
}

export function bothInFrame(framing: DuelFraming, attacker: THREE.Vector3, defender: THREE.Vector3, aspect = 1.4): boolean {
  const forward = new THREE.Vector3().subVectors(framing.target, framing.position);
  const distance = forward.length();
  if (distance < 0.001) return false;
  forward.normalize();
  const right = new THREE.Vector3().crossVectors(forward, UP);
  if (right.lengthSq() < 0.0001) right.set(1, 0, 0);
  right.normalize();
  const halfVertical = Math.tan((framing.fov * Math.PI) / 360) * distance;
  const halfHorizontal = halfVertical * aspect;
  for (const piece of [attacker, defender]) {
    const offset = new THREE.Vector3().subVectors(piece, framing.position);
    const depth = offset.dot(forward);
    if (depth <= 0.1) return false;
    if (Math.abs(offset.dot(right)) > halfHorizontal) return false;
    const vertical = offset.y - forward.y * depth;
    if (Math.abs(vertical) > halfVertical) return false;
  }
  return true;
}
