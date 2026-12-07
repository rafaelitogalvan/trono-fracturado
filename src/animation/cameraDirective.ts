import * as THREE from 'three';

export interface CameraShot {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  damping: number;
}

class CameraDirective {
  readonly shakeOffset = new THREE.Vector3();
  private current: CameraShot | null = null;
  private trauma = 0;
  private time = 0;

  get shot(): CameraShot | null {
    return this.current;
  }

  get active(): boolean {
    return this.current !== null;
  }

  get shakeTrauma(): number {
    return this.trauma;
  }

  setShot(shot: CameraShot | null): void {
    this.current = shot;
  }

  clearShot(): void {
    this.current = null;
  }

  addShake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  tick(delta: number, time: number): void {
    this.time = time;
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - delta * 1.9);
    }
    const amplitude = this.trauma * this.trauma * 0.42;
    if (amplitude <= 0.0001) {
      this.shakeOffset.set(0, 0, 0);
      return;
    }
    const t = this.time;
    this.shakeOffset.set(
      (Math.sin(t * 37.7) * 0.6 + Math.sin(t * 61.3) * 0.4) * amplitude,
      (Math.sin(t * 43.1 + 1.7) * 0.5 + Math.sin(t * 71.9) * 0.5) * amplitude * 0.8,
      (Math.sin(t * 53.3 + 3.1) * 0.55 + Math.sin(t * 67.1) * 0.45) * amplitude,
    );
  }

  reset(): void {
    this.current = null;
    this.trauma = 0;
    this.shakeOffset.set(0, 0, 0);
  }
}

export const cameraDirective = new CameraDirective();
