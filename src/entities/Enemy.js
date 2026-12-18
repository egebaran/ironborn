import * as THREE from 'three';
import { ENEMY_ARCHETYPES } from '../data/enemies.js';
import { clamp, dampAngle } from '../utils/math.js';
import { getTerrainHeightAt } from '../world/TerrainHeight.js';
import { CharacterAnimator } from './CharacterAnimator.js';
import { CharacterRig } from './CharacterRig.js';

/** Basit devriye, takip ve yakın dövüş davranışına sahip dünya düşmanı. */
export class Enemy {
  constructor(scene, assets, collision, spawn, audio = null) {
    this.scene = scene;
    this.collision = collision;
    this.audio = audio;
    this.spawn = spawn;
    this.archetype = ENEMY_ARCHETYPES[spawn.archetype];
    if (!this.archetype) throw new Error(`Bilinmeyen düşman türü: ${spawn.archetype}`);

    this.rig = new CharacterRig(assets);
    this.rig.root.name = `Enemy_${spawn.id}`;
    this.rig.root.scale.setScalar(this.archetype.scale || 1);
    this.rig.applyAppearance('warrior', this.archetype.equipped, this.archetype.visualProfile);
    this.animator = new CharacterAnimator(this.rig);
    this.scene.add(this.rig.root);

    const y = getTerrainHeightAt(spawn.x, spawn.z);
    this.position = new THREE.Vector3(spawn.x, y, spawn.z);
    this.rotationY = Math.PI;
    this.hp = this.archetype.maxHp;
    this.maxHp = this.archetype.maxHp;
    this.alive = true;
    this.attackCooldown = 0.5 + Math.random() * 0.8;
    this.attackState = 'idle';
    this.attackElapsed = 0;
    this.attackDuration = 0;
    this.attackImpactApplied = false;
    this.hitStun = 0;
    this.knockback = new THREE.Vector3();
    this.dying = false;
    this.dyingTimer = 0;
    this.patrolAngle = Math.random() * Math.PI * 2;
    this.radius = 0.42 * (this.archetype.scale || 1);
    this._syncTransform();
  }

  update(dt, elapsed, player, nearbyEnemies = []) {
    if (!this.alive) {
      if (this.dying) {
        this.dyingTimer -= dt;
        this.animator.update(dt, elapsed, { speed: 0, isRunning: false, isGrounded: true, verticalVelocity: 0 });
        if (this.dyingTimer <= 0) {
          this.dying = false;
          this.rig.root.visible = false;
        }
      }
      return;
    }
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.hitStun = Math.max(0, this.hitStun - dt);

    const dx = player.position.x - this.position.x;
    const dz = player.position.z - this.position.z;
    const distance = Math.hypot(dx, dz);
    const homeDistance = Math.hypot(this.position.x - this.spawn.x, this.position.z - this.spawn.z);
    const chasing = distance <= this.archetype.aggroRadius && homeDistance <= this.archetype.leashRadius;
    let targetX = this.spawn.x;
    let targetZ = this.spawn.z;
    let speed = 0;

    if (this.attackState !== 'idle') {
      this.rotationY = dampAngle(this.rotationY, Math.atan2(dx, dz), 18, dt);
      this.attackElapsed += dt;
      if (!this.attackImpactApplied && this.attackElapsed >= this.archetype.windupTime) {
        this.attackImpactApplied = true;
        const hitDistance = Math.hypot(player.position.x - this.position.x, player.position.z - this.position.z);
        const facingX = Math.sin(this.rotationY);
        const facingZ = Math.cos(this.rotationY);
        const towardX = dx / (distance || 1);
        const towardZ = dz / (distance || 1);
        const facing = facingX * towardX + facingZ * towardZ;
        if (player.state?.hp > 0 && hitDistance <= this.archetype.attackRange + 0.18 && Math.abs(player.position.y - this.position.y) < 1.8 && facing > 0.35) {
          player.receiveDamage(this.archetype.damage, this.position, this.archetype.name);
        }
      }
      if (this.attackElapsed >= this.attackDuration) {
        this.attackState = 'idle';
        this.attackCooldown = this.archetype.attackCooldown;
      }
    } else if (chasing) {
      targetX = player.position.x;
      targetZ = player.position.z;
      if (distance > this.archetype.attackRange * 0.82) speed = this.archetype.moveSpeed;
    } else if (homeDistance > 0.7) {
      speed = this.archetype.moveSpeed * 0.8;
    } else {
      this.patrolAngle += dt * 0.22;
      targetX = this.spawn.x + Math.cos(this.patrolAngle) * (this.spawn.patrolRadius || 3) * 0.5;
      targetZ = this.spawn.z + Math.sin(this.patrolAngle) * (this.spawn.patrolRadius || 3) * 0.5;
      if (Math.hypot(targetX - this.position.x, targetZ - this.position.z) > 0.45) speed = this.archetype.moveSpeed * 0.28;
    }

    let moveX = targetX - this.position.x;
    let moveZ = targetZ - this.position.z;
    if (chasing && speed > 0) {
      for (const other of nearbyEnemies) {
        if (other === this || !other.alive) continue;
        const awayX = this.position.x - other.position.x;
        const awayZ = this.position.z - other.position.z;
        const awayDistance = Math.hypot(awayX, awayZ);
        const spacing = (this.radius + other.radius) * 1.2;
        if (awayDistance > 0.001 && awayDistance < spacing) {
          const force = (spacing - awayDistance) / spacing;
          moveX += (awayX / awayDistance) * force * 1.8;
          moveZ += (awayZ / awayDistance) * force * 1.8;
        }
      }
    }
    const moveLength = Math.hypot(moveX, moveZ);
    if (this.hitStun > 0) {
      speed = 0;
    } else if (speed > 0 && moveLength > 0.01) {
      const step = Math.min(moveLength, speed * dt);
      const nextX = clamp(this.position.x + (moveX / moveLength) * step, -124, 124);
      const nextZ = clamp(this.position.z + (moveZ / moveLength) * step, -124, 124);
      const resolved = this.collision.resolvePlayerMovement(nextX, this.position.y, nextZ, this.radius, 1.8);
      this.position.x = resolved.x;
      this.position.z = resolved.z;
      this.rotationY = dampAngle(this.rotationY, Math.atan2(moveX, moveZ), 10, dt);
    } else if (distance < this.archetype.attackRange + 1.0) {
      this.rotationY = dampAngle(this.rotationY, Math.atan2(dx, dz), 12, dt);
    }

    this.position.y = Math.max(getTerrainHeightAt(this.position.x, this.position.z), this.position.y);

    if (this.attackState === 'idle' && this.hitStun <= 0 && chasing && distance <= this.archetype.attackRange && this.attackCooldown <= 0) {
      this.attackState = 'windup';
      this.attackElapsed = 0;
      this.attackDuration = this.archetype.windupTime + 0.4;
      this.attackImpactApplied = false;
      this.animator.triggerAttack(this.attackDuration);
      this.audio?.playSwordSwing();
    }

    if (this.knockback.lengthSq() > 0.01) {
      const nextX = this.position.x + this.knockback.x * dt;
      const nextZ = this.position.z + this.knockback.z * dt;
      const resolved = this.collision.resolvePlayerMovement(nextX, this.position.y, nextZ, this.radius, 1.8);
      this.position.x = resolved.x;
      this.position.z = resolved.z;
      this.knockback.multiplyScalar(Math.exp(-8 * dt));
    }

    this._syncTransform();
    this.animator.update(dt, elapsed, {
      speed,
      isRunning: false,
      isGrounded: true,
      verticalVelocity: 0
    });
  }

  takeDamage(amount, sourcePosition = null, impactPower = 1) {
    if (!this.alive) return { damage: 0, defeated: true };
    const damage = Math.max(1, Math.round(amount - this.archetype.defense * 0.35));
    this.hp = Math.max(0, this.hp - damage);
    this.animator.triggerHit();
    this.hitStun = 0.2 + Math.max(0, impactPower - 1) * 0.12;
    this.attackState = 'idle';
    this.attackCooldown = Math.max(this.attackCooldown, 0.3);
    if (sourcePosition) {
      const pushX = this.position.x - sourcePosition.x;
      const pushZ = this.position.z - sourcePosition.z;
      const length = Math.hypot(pushX, pushZ) || 1;
      this.knockback.set((pushX / length) * 2.6 * impactPower, 0, (pushZ / length) * 2.6 * impactPower);
    }
    if (this.hp === 0) {
      this.alive = false;
      this.dying = true;
      this.dyingTimer = 1.15;
      this.animator.triggerDeath();
    }
    return { damage, defeated: !this.alive };
  }

  _syncTransform() {
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.rotationY;
  }
}
