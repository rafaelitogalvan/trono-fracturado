import * as THREE from 'three';
import type { PieceAnimation } from './pieceModels';
import { idlePhase } from './modelTint';

export function startAction(action: THREE.AnimationAction, name: PieceAnimation): void {
  const once = name === 'attack' || name === 'death';
  action.reset();
  action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
  action.clampWhenFinished = once;
  action.setEffectiveTimeScale(1);
  action.setEffectiveWeight(1);
  if (name === 'idle') action.time = idlePhase(action.getClip().duration);
  action.fadeIn(0.14).play();
}

export function startIdle(action: THREE.AnimationAction): void {
  action.reset();
  action.setLoop(THREE.LoopRepeat, Infinity);
  action.clampWhenFinished = false;
  action.setEffectiveTimeScale(1);
  action.setEffectiveWeight(1);
  action.time = idlePhase(action.getClip().duration);
  action.play();
}

export function fadeOutAction(action: THREE.AnimationAction): void {
  action.fadeOut(0.14);
}

export function stopMixer(mixer: THREE.AnimationMixer): void {
  mixer.stopAllAction();
}
