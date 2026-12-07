import { describe, expect, it, beforeEach } from 'vitest';
import * as THREE from 'three';
import { cameraDirective } from '../cameraDirective';
import { EffectsPool } from '../effects/EffectsPool';

function advance(pool: EffectsPool, totalMs: number, stepMs = 16): void {
  const iterations = Math.ceil(totalMs / stepMs);
  for (let index = 0; index < iterations; index += 1) pool.update(stepMs / 1000);
}

describe('EffectsPool · partículas y destellos', () => {
  let pool: EffectsPool;

  beforeEach(() => {
    pool = new EffectsPool();
    cameraDirective.reset();
  });

  it('emite escombros con gravedad y los recicla al morir', () => {
    pool.emitDebris(new THREE.Vector3(0, 0.5, 0), { count: 60, speed: 3, life: 0.6 });
    expect(pool.liveDebris()).toBe(60);
    advance(pool, 400);
    expect(pool.liveDebris()).toBeGreaterThan(0);
    advance(pool, 1200);
    expect(pool.liveDebris()).toBe(0);
  });

  it('nunca desborda la capacidad del InstancedMesh', () => {
    for (let burst = 0; burst < 20; burst += 1) {
      pool.emitDebris(new THREE.Vector3(0, 0.5, 0), { count: 80 });
    }
    expect(pool.liveDebris()).toBe(pool.debrisCount);
  });

  it('anima el proyectil de origen a destino y lo apaga al llegar', () => {
    const from = new THREE.Vector3(-1, 0.5, 0);
    const to = new THREE.Vector3(1, 0.5, 0);
    pool.emitProjectile(from, to, 400, 0x9db8ff, 0.8);
    expect(pool.activeProjectiles()).toBe(1);
    advance(pool, 200);
    expect(pool.activeProjectiles()).toBe(1);
    advance(pool, 400);
    expect(pool.activeProjectiles()).toBe(0);
  });

  it('expande la onda expansiva y la desactiva', () => {
    pool.emitShockwave(new THREE.Vector3(0, 0.1, 0), 0xffd98a, 1.4);
    expect(pool.activeShockwaves()).toBe(1);
    advance(pool, 700);
    expect(pool.activeShockwaves()).toBe(0);
  });

  it('desvanece la estela luminosa en menos de 250 ms', () => {
    pool.emitTrail(new THREE.Vector3(0, 0.8, 0), new THREE.Vector3(1, 0.8, 1), 0xffe6a8);
    expect(pool.activeTrails()).toBe(1);
    advance(pool, 320);
    expect(pool.activeTrails()).toBe(0);
  });

  it('aplica el destello de 150 ms y lo apaga', () => {
    pool.flash(new THREE.Vector3(0, 0.8, 0), 0xffd98a, 20);
    expect(pool.lightingFlashes()).toBe(1);
    advance(pool, 90);
    expect(pool.lightingFlashes()).toBe(1);
    advance(pool, 120);
    expect(pool.lightingFlashes()).toBe(0);
  });

  it('emite polvo con menos energía que los escombros', () => {
    pool.emitDust(new THREE.Vector3(0, 0.1, 0), 8);
    expect(pool.liveDebris()).toBe(8);
    advance(pool, 900);
    expect(pool.liveDebris()).toBe(0);
  });
});

describe('cameraDirective · encuadres y sacudida', () => {
  beforeEach(() => {
    cameraDirective.reset();
  });

  it('expone el encuadre activo y lo limpia', () => {
    expect(cameraDirective.active).toBe(false);
    cameraDirective.setShot({
      position: new THREE.Vector3(1, 1, 1),
      target: new THREE.Vector3(),
      fov: 34,
      damping: 4,
    });
    expect(cameraDirective.active).toBe(true);
    expect(cameraDirective.shot?.fov).toBe(34);
    cameraDirective.clearShot();
    expect(cameraDirective.active).toBe(false);
  });

  it('amortigua la sacudida hasta cero', () => {
    cameraDirective.addShake(0.6);
    cameraDirective.tick(1 / 60, 0.5);
    expect(cameraDirective.shakeOffset.length()).toBeGreaterThan(0);
    for (let frame = 0; frame < 90; frame += 1) {
      cameraDirective.tick(1 / 60, 0.5 + frame / 60);
    }
    expect(cameraDirective.shakeTrauma).toBe(0);
    expect(cameraDirective.shakeOffset.length()).toBe(0);
  });

  it('acota la sacudida máxima', () => {
    cameraDirective.addShake(0.9);
    cameraDirective.addShake(0.9);
    expect(cameraDirective.shakeTrauma).toBeLessThanOrEqual(1);
  });
});
