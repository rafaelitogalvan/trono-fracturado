import * as THREE from 'three';
import { clamp01 } from '../easing';

const DEBRIS_CAPACITY = 480;
const PROJECTILE_SLOTS = 4;
const SHOCKWAVE_SLOTS = 3;
const TRAIL_SLOTS = 2;
const FLASH_SLOTS = 2;

export interface DebrisOptions {
  count?: number;
  color?: THREE.ColorRepresentation;
  speed?: number;
  spread?: number;
  size?: number;
  life?: number;
  gravity?: number;
  lift?: number;
}

interface DebrisParticle {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

interface ProjectileSlot {
  active: boolean;
  from: THREE.Vector3;
  to: THREE.Vector3;
  elapsed: number;
  duration: number;
  arc: number;
  mesh: THREE.Mesh;
}

interface ShockwaveSlot {
  active: boolean;
  origin: THREE.Vector3;
  elapsed: number;
  duration: number;
  maxRadius: number;
  mesh: THREE.Mesh;
}

interface TrailSlot {
  active: boolean;
  elapsed: number;
  duration: number;
  length: number;
  mesh: THREE.Mesh;
}

interface FlashSlot {
  active: boolean;
  elapsed: number;
  duration: number;
  peak: number;
  light: THREE.PointLight;
}

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export class EffectsPool {
  readonly group = new THREE.Group();
  private readonly random = createRandom(9137);
  private readonly debris: DebrisParticle[] = [];
  private readonly debrisMesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly projectileSlots: ProjectileSlot[] = [];
  private readonly shockwaveSlots: ShockwaveSlot[] = [];
  private readonly trailSlots: TrailSlot[] = [];
  private readonly flashSlots: FlashSlot[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private cursor = 0;

  constructor() {
    this.group.name = 'combat-fx';

    const debrisGeometry = new THREE.OctahedronGeometry(0.07, 0);
    const debrisMaterial = new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.debrisMesh = new THREE.InstancedMesh(debrisGeometry, debrisMaterial, DEBRIS_CAPACITY);
    this.debrisMesh.frustumCulled = false;
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisMesh.name = 'fx-debris';
    this.geometries.push(debrisGeometry);
    this.materials.push(debrisMaterial);
    this.group.add(this.debrisMesh);

    for (let index = 0; index < DEBRIS_CAPACITY; index += 1) {
      const particle: DebrisParticle = {
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 0.08,
        color: new THREE.Color(0xffffff),
      };
      this.debris.push(particle);
      this.debrisMesh.setColorAt(index, particle.color);
      this.dummy.position.set(0, -50, 0);
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(index, this.dummy.matrix);
    }
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    this.debrisMesh.instanceMatrix.needsUpdate = true;

    const sphereGeometry = new THREE.SphereGeometry(0.12, 12, 10);
    this.geometries.push(sphereGeometry);
    for (let index = 0; index < PROJECTILE_SLOTS; index += 1) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        toneMapped: false,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.materials.push(material);
      const mesh = new THREE.Mesh(sphereGeometry, material);
      mesh.visible = false;
      mesh.name = `fx-projectile-${index}`;
      this.group.add(mesh);
      this.projectileSlots.push({
        active: false,
        from: new THREE.Vector3(),
        to: new THREE.Vector3(),
        elapsed: 0,
        duration: 1,
        arc: 0.6,
        mesh,
      });
    }

    const ringGeometry = new THREE.RingGeometry(0.42, 0.52, 48);
    this.geometries.push(ringGeometry);
    for (let index = 0; index < SHOCKWAVE_SLOTS; index += 1) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        toneMapped: false,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.materials.push(material);
      const mesh = new THREE.Mesh(ringGeometry, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.name = `fx-shockwave-${index}`;
      this.group.add(mesh);
      this.shockwaveSlots.push({
        active: false,
        origin: new THREE.Vector3(),
        elapsed: 0,
        duration: 0.5,
        maxRadius: 1,
        mesh,
      });
    }

    const trailGeometry = new THREE.PlaneGeometry(1, 1);
    this.geometries.push(trailGeometry);
    for (let index = 0; index < TRAIL_SLOTS; index += 1) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        toneMapped: false,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.materials.push(material);
      const mesh = new THREE.Mesh(trailGeometry, material);
      mesh.visible = false;
      mesh.name = `fx-trail-${index}`;
      this.group.add(mesh);
      this.trailSlots.push({ active: false, elapsed: 0, duration: 0.22, length: 1, mesh });
    }

    for (let index = 0; index < FLASH_SLOTS; index += 1) {
      const light = new THREE.PointLight(0xffd9a0, 0, 9, 2);
      light.name = `fx-flash-${index}`;
      this.group.add(light);
      this.flashSlots.push({ active: false, elapsed: 0, duration: 0.15, peak: 0, light });
    }
  }

  get debrisCount(): number {
    return this.debris.length;
  }

  activeProjectiles(): number {
    return this.projectileSlots.filter((slot) => slot.active).length;
  }

  activeShockwaves(): number {
    return this.shockwaveSlots.filter((slot) => slot.active).length;
  }

  activeTrails(): number {
    return this.trailSlots.filter((slot) => slot.active).length;
  }

  lightingFlashes(): number {
    return this.flashSlots.filter((slot) => slot.active).length;
  }

  liveDebris(): number {
    return this.debris.filter((particle) => particle.life > 0).length;
  }

  emitDebris(origin: THREE.Vector3, options: DebrisOptions = {}): void {
    const count = options.count ?? 40;
    const speed = options.speed ?? 2.4;
    const spread = options.spread ?? 1;
    const size = options.size ?? 0.09;
    const life = options.life ?? 0.9;
    const gravity = options.gravity ?? 6.5;
    const lift = options.lift ?? 1.4;
    const color = new THREE.Color(options.color ?? 0xffc38a);

    for (let index = 0; index < count; index += 1) {
      const particle = this.debris[this.cursor];
      const colorIndex = this.cursor;
      this.cursor = (this.cursor + 1) % DEBRIS_CAPACITY;

      const theta = this.random() * Math.PI * 2;
      const horizontal = (0.35 + this.random() * 0.65) * spread;
      particle.position.copy(origin);
      particle.position.x += (this.random() - 0.5) * 0.16;
      particle.position.z += (this.random() - 0.5) * 0.16;
      particle.velocity.set(
        Math.cos(theta) * speed * horizontal,
        lift * (0.4 + this.random()) - gravity * 0.02,
        Math.sin(theta) * speed * horizontal,
      );
      particle.maxLife = life * (0.65 + this.random() * 0.7);
      particle.life = particle.maxLife;
      particle.size = size * (0.6 + this.random() * 0.9);
      particle.color.copy(color).lerp(new THREE.Color(0xffffff), this.random() * 0.35);
      this.debrisMesh.setColorAt(colorIndex, particle.color);
    }
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
  }

  emitDust(origin: THREE.Vector3, count = 6): void {
    this.emitDebris(origin, {
      count,
      color: 0x9a8f80,
      speed: 0.55,
      spread: 0.7,
      size: 0.11,
      life: 0.55,
      gravity: 2.2,
      lift: 0.55,
    });
  }

  emitProjectile(
    from: THREE.Vector3,
    to: THREE.Vector3,
    durationMs: number,
    color: THREE.ColorRepresentation,
    arc = 0.65,
  ): void {
    const slot = this.projectileSlots.find((candidate) => !candidate.active) ?? this.projectileSlots[0];
    slot.active = true;
    slot.from.copy(from);
    slot.to.copy(to);
    slot.elapsed = 0;
    slot.duration = Math.max(0.08, durationMs / 1000);
    slot.arc = arc;
    slot.mesh.visible = true;
    (slot.mesh.material as THREE.MeshBasicMaterial).color.set(color);
    slot.mesh.position.copy(from);
  }

  emitShockwave(origin: THREE.Vector3, color: THREE.ColorRepresentation, maxRadius = 1.2): void {
    const slot = this.shockwaveSlots.find((candidate) => !candidate.active) ?? this.shockwaveSlots[0];
    slot.active = true;
    slot.origin.copy(origin);
    slot.origin.y = 0.11;
    slot.elapsed = 0;
    slot.duration = 0.55;
    slot.maxRadius = maxRadius;
    slot.mesh.visible = true;
    slot.mesh.position.copy(slot.origin);
    slot.mesh.scale.setScalar(0.25);
    (slot.mesh.material as THREE.MeshBasicMaterial).color.set(color);
  }

  emitTrail(from: THREE.Vector3, to: THREE.Vector3, color: THREE.ColorRepresentation): void {
    const slot = this.trailSlots.find((candidate) => !candidate.active) ?? this.trailSlots[0];
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = 0.22;
    const delta = new THREE.Vector3().subVectors(to, from);
    slot.length = Math.max(0.3, delta.length());
    slot.mesh.visible = true;
    slot.mesh.position.copy(from).addScaledVector(delta, 0.5);
    slot.mesh.position.y = Math.max(from.y, to.y) + 0.35;
    slot.mesh.rotation.set(-Math.PI / 2, 0, -Math.atan2(delta.z, delta.x));
    slot.mesh.scale.set(slot.length, 0.5, 1);
    const material = slot.mesh.material as THREE.MeshBasicMaterial;
    material.color.set(color);
    material.opacity = 0.95;
  }

  flash(origin: THREE.Vector3, color: THREE.ColorRepresentation, intensity = 12): void {
    const slot = this.flashSlots.find((candidate) => !candidate.active) ?? this.flashSlots[0];
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = 0.15;
    slot.peak = intensity;
    slot.light.position.copy(origin);
    slot.light.position.y += 0.5;
    slot.light.color.set(color);
    slot.light.intensity = intensity;
  }

  update(delta: number): void {
    const step = Math.min(delta, 0.06);
    this.updateDebris(step);
    this.updateProjectiles(step);
    this.updateShockwaves(step);
    this.updateTrails(step);
    this.updateFlashes(step);
  }

  private updateDebris(step: number): void {
    let dirty = false;
    for (let index = 0; index < this.debris.length; index += 1) {
      const particle = this.debris[index];
      if (particle.life <= 0) {
        if (particle.position.y > -40) {
          particle.position.set(0, -50, 0);
          this.dummy.position.copy(particle.position);
          this.dummy.scale.setScalar(0);
          this.dummy.updateMatrix();
          this.debrisMesh.setMatrixAt(index, this.dummy.matrix);
          dirty = true;
        }
        continue;
      }
      particle.life -= step;
      particle.velocity.y -= 6.5 * step;
      particle.position.addScaledVector(particle.velocity, step);
      const progress = clamp01(particle.life / particle.maxLife);
      this.dummy.position.copy(particle.position);
      this.dummy.rotation.set(progress * 5, progress * 7, progress * 3);
      this.dummy.scale.setScalar(Math.max(0.0001, particle.size * progress));
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(index, this.dummy.matrix);
      dirty = true;
    }
    if (dirty) this.debrisMesh.instanceMatrix.needsUpdate = true;
  }

  private updateProjectiles(step: number): void {
    for (const slot of this.projectileSlots) {
      if (!slot.active) continue;
      slot.elapsed += step;
      const t = clamp01(slot.elapsed / slot.duration);
      slot.mesh.position.lerpVectors(slot.from, slot.to, t);
      slot.mesh.position.y += Math.sin(Math.PI * t) * slot.arc;
      const pulse = 1 + Math.sin(slot.elapsed * 34) * 0.18;
      slot.mesh.scale.setScalar(pulse);
      (slot.mesh.material as THREE.MeshBasicMaterial).opacity = t > 0.85 ? (1 - t) / 0.15 : 1;
      if (t >= 1) {
        slot.active = false;
        slot.mesh.visible = false;
      }
    }
  }

  private updateShockwaves(step: number): void {
    for (const slot of this.shockwaveSlots) {
      if (!slot.active) continue;
      slot.elapsed += step;
      const t = clamp01(slot.elapsed / slot.duration);
      slot.mesh.scale.setScalar(0.25 + t * slot.maxRadius);
      (slot.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      if (t >= 1) {
        slot.active = false;
        slot.mesh.visible = false;
      }
    }
  }

  private updateTrails(step: number): void {
    for (const slot of this.trailSlots) {
      if (!slot.active) continue;
      slot.elapsed += step;
      const t = clamp01(slot.elapsed / slot.duration);
      (slot.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.95;
      slot.mesh.scale.x = slot.length * (0.75 + t * 0.35);
      if (t >= 1) {
        slot.active = false;
        slot.mesh.visible = false;
      }
    }
  }

  private updateFlashes(step: number): void {
    for (const slot of this.flashSlots) {
      if (!slot.active) continue;
      slot.elapsed += step;
      const t = clamp01(slot.elapsed / slot.duration);
      slot.light.intensity = slot.peak * (1 - t) ** 2;
      if (t >= 1) {
        slot.active = false;
        slot.light.intensity = 0;
      }
    }
  }

  reset(): void {
    for (const particle of this.debris) particle.life = 0;
    this.dummy.position.set(0, -50, 0);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.setScalar(0);
    this.dummy.updateMatrix();
    for (let index = 0; index < this.debris.length; index += 1) {
      this.debrisMesh.setMatrixAt(index, this.dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    for (const slot of this.projectileSlots) {
      slot.active = false;
      slot.mesh.visible = false;
    }
    for (const slot of this.shockwaveSlots) {
      slot.active = false;
      slot.mesh.visible = false;
    }
    for (const slot of this.trailSlots) {
      slot.active = false;
      slot.mesh.visible = false;
    }
    for (const slot of this.flashSlots) {
      slot.active = false;
      slot.light.intensity = 0;
    }
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    this.group.clear();
  }
}
