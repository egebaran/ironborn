import * as THREE from 'three';
import { getTerrainHeightAt } from '../world/TerrainHeight.js';
import { clamp, damp, dampAngle } from '../utils/math.js';

const makePart = (group, geometry, material, position, scale = null) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  if (scale) mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
};

function createHorseModel(root, color = 0x765039) {
  const coat = new THREE.MeshStandardMaterial({ color, roughness: 0.88 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x30251e, roughness: 0.94 });
  const mane = new THREE.MeshStandardMaterial({ color: 0x211915, roughness: 0.95 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x4b2f20, roughness: 0.85 });
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  const body = makePart(root, sphere, coat, [0, 1.12, 0], [0.54, 0.48, 0.98]);
  makePart(root, sphere, coat, [0, 1.62, 0.62], [0.31, 0.72, 0.34]);
  makePart(root, sphere, coat, [0, 1.98, 0.99], [0.27, 0.26, 0.38]);
  makePart(root, new THREE.BoxGeometry(0.14, 0.3, 0.13), coat, [-0.15, 2.2, 1.0]);
  makePart(root, new THREE.BoxGeometry(0.14, 0.3, 0.13), coat, [0.15, 2.2, 1.0]);
  makePart(root, new THREE.BoxGeometry(0.1, 0.58, 0.09), mane, [0, 2.02, 0.62]);
  makePart(root, new THREE.BoxGeometry(0.18, 0.72, 0.2), mane, [0, 0.92, -0.91]);
  makePart(root, new THREE.BoxGeometry(0.2, 0.58, 0.5), leather, [0, 1.59, -0.02]); // saddle
  makePart(root, new THREE.BoxGeometry(0.56, 0.11, 0.48), dark, [0, 1.91, -0.02]); // blanket
  const legs = [];
  for (const x of [-0.28, 0.28]) for (const z of [-0.57, 0.57]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.91, z);
    root.add(pivot);
    makePart(pivot, new THREE.CylinderGeometry(0.075, 0.1, 0.78, 8), coat, [0, -0.39, 0]);
    makePart(pivot, new THREE.BoxGeometry(0.2, 0.16, 0.25), dark, [0, -0.83, 0.035]);
    legs.push(pivot);
  }
  return { legs, body };
}

export class Horse {
  constructor(scene, collision, { x, z, yaw = Math.PI, color = 0x765039, owned = false, saved = null }) {
    this.scene = scene;
    this.collision = collision;
    this.root = new THREE.Group();
    this.root.name = owned ? 'IRONBORN_PlayerHorse' : 'IRONBORN_StableHorse';
    this.position = this.root.position;
    this.rotationY = saved?.yaw ?? yaw;
    this.root.rotation.y = this.rotationY;
    this.position.set(saved?.x ?? x, getTerrainHeightAt(saved?.x ?? x, saved?.z ?? z), saved?.z ?? z);
    this.scene.add(this.root);
    this.proceduralModel = new THREE.Group();
    this.proceduralModel.name = 'Horse_ProceduralFallback';
    this.root.add(this.proceduralModel);
    const model = createHorseModel(this.proceduralModel, color);
    this.legs = model.legs;
    this.body = model.body;
    this.importedModel = null;
    this.importedMixer = null;
    this.importedActions = new Map();
    this.currentImportedAction = null;
    this.owned = owned;
    this.isMounted = false;
    this.riderHeight = 1.55;
    this.currentSpeed = 0;
    this.isGalloping = false;
    this.stamina = 100;
    this.jumpVelocity = 0;
    this.jumpOffset = 0;
    this.phase = Math.random() * 8;
    this.home = new THREE.Vector2(x, z);
    this.wanderTarget = new THREE.Vector2(x, z);
    this.wanderTimer = 1 + Math.random() * 3;
  }

  mount() { this.isMounted = true; this.currentSpeed = 0; }
  dismount() { this.isMounted = false; this.currentSpeed = 0; }

  useImportedModel(model, animations = []) {
    if (!model) return false;
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    if (!(size.y > 0.01)) return false;
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = 2.15 / size.y;
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
    model.name = 'Horse_Quaternius_GLTF';
    this.root.add(model);
    this.importedModel = model;
    this.proceduralModel.visible = false;
    this.importedMixer = new THREE.AnimationMixer(model);
    for (const clip of animations) this.importedActions.set(clip.name, this.importedMixer.clipAction(clip));
    return true;
  }

  update(dt, elapsed, input, cameraYaw, collision = this.collision) {
    if (!this.isMounted) {
      this.stamina = Math.min(100, this.stamina + dt * 3.5);
      if (!this.owned) this._wander(dt);
      this._animate(dt, elapsed, this.currentSpeed);
      return;
    }
    let throttle = (input.isDown('KeyW') || input.isDown('ArrowUp') ? 1 : 0)
      - (input.isDown('KeyS') || input.isDown('ArrowDown') ? 1 : 0);
    const turning = (input.isDown('KeyD') || input.isDown('ArrowRight') ? 1 : 0)
      - (input.isDown('KeyA') || input.isDown('ArrowLeft') ? 1 : 0);
    this.isGalloping = throttle > 0 && (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && this.stamina > 2;
    const targetSpeed = throttle > 0 ? (this.isGalloping ? 9.2 : 5.1) : throttle < 0 ? -2.1 : 0;
    this.currentSpeed = damp(this.currentSpeed, targetSpeed, throttle ? 3.8 : 2.7, dt);
    const turnScale = this.currentSpeed < -0.1 ? -1 : 1;
    this.rotationY += turning * 1.45 * turnScale * Math.min(1, Math.abs(this.currentSpeed) / 2.5) * dt;
    this.root.rotation.y = this.rotationY;
    if (this.isGalloping) this.stamina = Math.max(0, this.stamina - dt * 9);
    else this.stamina = Math.min(100, this.stamina + dt * 4);
    if (input.consumeJustPressed('Space') && this.jumpOffset < 0.05) this.jumpVelocity = 5.8;
    this.jumpVelocity -= 15 * dt;
    this.jumpOffset = Math.max(0, this.jumpOffset + this.jumpVelocity * dt);
    if (!this.jumpOffset) this.jumpVelocity = 0;

    const nx = this.position.x + Math.sin(this.rotationY) * this.currentSpeed * dt;
    const nz = this.position.z + Math.cos(this.rotationY) * this.currentSpeed * dt;
    const result = collision.resolvePlayerMovement(nx, this.position.y, nz, 0.78, 2.4);
    this.position.x = clamp(result.x, -124, 124);
    this.position.z = clamp(result.z, -124, 124);
    this.position.y = getTerrainHeightAt(this.position.x, this.position.z) + this.jumpOffset;
    this._animate(dt, elapsed, Math.abs(this.currentSpeed));
  }

  _wander(dt) {
    this.wanderTimer -= dt;
    if (this.wanderTimer <= 0) {
      this.wanderTimer = 3 + Math.random() * 5;
      this.wanderTarget.set(this.home.x + (Math.random() - 0.5) * 5, this.home.y + (Math.random() - 0.5) * 5);
    }
    const dx = this.wanderTarget.x - this.position.x;
    const dz = this.wanderTarget.y - this.position.z;
    const distance = Math.hypot(dx, dz);
    const target = distance > 0.8 ? 0.75 : 0;
    this.currentSpeed = damp(this.currentSpeed, target, 1.5, dt);
    if (distance > 0.3) this.rotationY = dampAngle(this.rotationY, Math.atan2(dx, dz), 2.5, dt);
    this.root.rotation.y = this.rotationY;
    if (distance > 0.3) {
      this.position.x += Math.sin(this.rotationY) * this.currentSpeed * dt;
      this.position.z += Math.cos(this.rotationY) * this.currentSpeed * dt;
      this.position.y = getTerrainHeightAt(this.position.x, this.position.z);
    }
  }

  _animate(dt, elapsed, speed) {
    if (this.importedModel) {
      const pace = speed > 5 ? 'gallop' : speed > 0.2 ? 'walk' : 'idle';
      this._playImportedAnimation(pace);
      this.importedMixer?.update(dt);
      this.root.position.y = getTerrainHeightAt(this.position.x, this.position.z) + this.jumpOffset;
      return;
    }
    this.phase += dt * (speed > 5 ? 10 : speed > 0.2 ? 5 : 1.4);
    this.legs.forEach((leg, i) => { leg.rotation.x = speed > 0.2 ? Math.sin(this.phase + (i % 2) * Math.PI) * Math.min(0.55, speed * 0.075) : Math.sin(elapsed + i) * 0.012; });
    this.body.position.y = 1.12 + (speed > 0.2 ? Math.abs(Math.sin(this.phase * 2)) * (speed > 5 ? 0.1 : 0.035) : Math.sin(elapsed * 1.2) * 0.012);
    this.root.position.y = getTerrainHeightAt(this.position.x, this.position.z) + this.jumpOffset;
  }

  _playImportedAnimation(pace) {
    if (!this.importedMixer || !this.importedActions.size) return;
    const patterns = {
      idle: /idle|stand/,
      walk: /walk|trot|jog/,
      gallop: /gallop|run|canter/
    };
    const match = Array.from(this.importedActions.entries()).find(([name]) => patterns[pace].test(name.toLowerCase()))
      || Array.from(this.importedActions.entries())[0];
    const next = match?.[1];
    if (!next || next === this.currentImportedAction) return;
    this.currentImportedAction?.fadeOut(0.18);
    next.reset().fadeIn(0.18).play();
    this.currentImportedAction = next;
  }
}

export class FarmAnimal {
  constructor(scene, { x, z, kind = 'chicken', index = 0 }) {
    this.kind = kind;
    this.position = new THREE.Vector3(x, getTerrainHeightAt(x, z), z);
    this.home = new THREE.Vector2(x, z);
    this.root = new THREE.Group();
    this.root.position.copy(this.position);
    this.root.name = `IRONBORN_${kind}_${index}`;
    scene.add(this.root);
    this.phase = Math.random() * 7;
    this.timer = 1 + Math.random() * 4;
    this.production = 0;
    this.ready = true;
    this.target = new THREE.Vector2(x, z);
    this._build();
  }

  _build() {
    const white = new THREE.MeshStandardMaterial({ color: this.kind === 'chicken' ? 0xe5dccb : 0xe9e4d8, roughness: 0.92 });
    const brown = new THREE.MeshStandardMaterial({ color: this.kind === 'chicken' ? 0x9c5939 : 0x594637, roughness: 0.92 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x3a3027, roughness: 0.95 });
    const bodySize = this.kind === 'chicken' ? [0.35, 0.28, 0.48] : [0.95, 0.92, 1.45];
    makePart(this.root, new THREE.BoxGeometry(...bodySize), this.kind === 'chicken' ? white : white, [0, this.kind === 'chicken' ? 0.35 : 0.9, 0]);
    if (this.kind === 'chicken') {
      makePart(this.root, new THREE.BoxGeometry(0.18, 0.22, 0.2), white, [0, 0.54, 0.24]);
      makePart(this.root, new THREE.BoxGeometry(0.14, 0.11, 0.14), brown, [0, 0.72, 0.25]);
      makePart(this.root, new THREE.BoxGeometry(0.11, 0.08, 0.13), new THREE.MeshStandardMaterial({ color: 0xc97e32 }), [0, 0.51, 0.38]);
      for (const x of [-0.1, 0.1]) makePart(this.root, new THREE.BoxGeometry(0.045, 0.22, 0.045), brown, [x, 0.12, 0]);
    } else {
      makePart(this.root, new THREE.BoxGeometry(0.5, 0.72, 0.58), white, [0, 1.32, 0.68]);
      makePart(this.root, new THREE.BoxGeometry(0.38, 0.46, 0.45), white, [0, 1.6, 0.98]);
      makePart(this.root, new THREE.BoxGeometry(0.1, 0.34, 0.2), brown, [-0.46, 1.12, 0.2]);
      makePart(this.root, new THREE.BoxGeometry(0.1, 0.28, 0.18), brown, [0.46, 1.32, -0.34]);
      makePart(this.root, new THREE.BoxGeometry(0.12, 0.24, 0.12), dark, [-0.16, 1.88, 1.02]);
      makePart(this.root, new THREE.BoxGeometry(0.12, 0.24, 0.12), dark, [0.16, 1.88, 1.02]);
      for (const x of [-0.32, 0.32]) for (const z of [-0.48, 0.48]) makePart(this.root, new THREE.BoxGeometry(0.16, 0.7, 0.17), white, [x, 0.48, z]);
      makePart(this.root, new THREE.BoxGeometry(0.08, 0.65, 0.08), dark, [0, 0.86, -0.84]);
    }
    this.root.traverse((child) => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
  }

  update(dt, elapsed, neighbors = []) {
    this.production = Math.max(0, this.production - dt);
    this.ready = this.production <= 0;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 3 + Math.random() * 5;
      this.target.set(this.home.x + (Math.random() - 0.5) * (this.kind === 'chicken' ? 3 : 5), this.home.y + (Math.random() - 0.5) * (this.kind === 'chicken' ? 3 : 5));
    }
    const dx = this.target.x - this.position.x;
    const dz = this.target.y - this.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 0.25) {
      this.position.x += (dx / distance) * dt * (this.kind === 'chicken' ? 0.55 : 0.35);
      this.position.z += (dz / distance) * dt * (this.kind === 'chicken' ? 0.55 : 0.35);
      this.root.rotation.y = Math.atan2(dx, dz);
    }
    const minSpacing = this.kind === 'chicken' ? 0.62 : 1.25;
    for (const other of neighbors) {
      if (other === this || other.kind !== this.kind) continue;
      const awayX = this.position.x - other.position.x;
      const awayZ = this.position.z - other.position.z;
      const awayLength = Math.hypot(awayX, awayZ);
      if (awayLength > 0.001 && awayLength < minSpacing) {
        const force = (minSpacing - awayLength) * Math.min(1, dt * 5);
        this.position.x += (awayX / awayLength) * force;
        this.position.z += (awayZ / awayLength) * force;
      }
    }
    const homeRadius = this.kind === 'chicken' ? 4.2 : 6.0;
    const fromHomeX = this.position.x - this.home.x;
    const fromHomeZ = this.position.z - this.home.y;
    const fromHome = Math.hypot(fromHomeX, fromHomeZ);
    if (fromHome > homeRadius) {
      this.position.x = this.home.x + (fromHomeX / fromHome) * homeRadius;
      this.position.z = this.home.y + (fromHomeZ / fromHome) * homeRadius;
    }
    this.position.y = getTerrainHeightAt(this.position.x, this.position.z);
    this.root.position.copy(this.position);
    this.root.position.y += this.kind === 'chicken' ? Math.sin(elapsed * 2.2 + this.phase) * 0.018 : Math.sin(elapsed + this.phase) * 0.008;
  }

  collect() {
    if (!this.ready) return false;
    this.ready = false;
    this.production = this.kind === 'chicken' ? 38 + Math.random() * 25 : 110 + Math.random() * 60;
    return true;
  }
}
