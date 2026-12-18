import * as THREE from 'three';
import { STARTER_CLASSES, getXpRequiredForLevel } from '../data/classes.js';
import { computeEquipmentTotals, FORGE_LEVEL_COSTS, FORGE_PROGRESSION, getItemById } from '../data/items.js';
import { WORLD_CONFIG } from '../data/worldConfig.js';
import { clamp, damp, dampAngle } from '../utils/math.js';
import { getRegionAt, getTerrainHeightAt, getTerrainSlope } from '../world/TerrainHeight.js';
import { CharacterAnimator } from './CharacterAnimator.js';
import { CharacterRig } from './CharacterRig.js';

const PLAYER_ATTACKS = {
  1: { id: 1, comboStage: 1, duration: 0.62, impact: 0.31, power: 1, damageScale: 1 },
  2: { id: 2, comboStage: 2, duration: 0.76, impact: 0.39, power: 1.18, damageScale: 1.12 },
  3: { id: 3, comboStage: 3, duration: 0.94, impact: 0.51, power: 1.65, damageScale: 1.45 },
  4: { id: 4, comboStage: 4, duration: 0.82, impact: 0.42, power: 1.32, damageScale: 1.25 }
};

/**
 * Oyuncu varlığı: hareket fiziği, arazi/çarpışma çözümü, durum verisi,
 * bölge keşfi ve sesli adım senkronizasyonunu yönetir.
 */
export class Player {
  constructor(scene, assetManager, collisionWorld, audioManager, eventBus) {
    this.scene = scene;
    this.collision = collisionWorld;
    this.audio = audioManager;
    this.eventBus = eventBus;

    this.rig = new CharacterRig(assetManager);
    this.animator = new CharacterAnimator(this.rig);
    this.scene.add(this.rig.root);

    this.position = new THREE.Vector3(0, 1.2, 68);
    this.velocity = new THREE.Vector3();
    this.rotationY = Math.PI;
    this.isGrounded = true;
    this.isRunning = false;
    this.currentSpeed = 0;
    this.isGuarding = false;
    this._attackCooldown = 0;
    this._attackActive = false;
    this._attackElapsed = 0;
    this._attackImpactApplied = false;
    this._comboStage = 0;
    this._comboWindow = 0;
    this._comboQueued = false;
    this._diagonalNext = false;
    this._currentAttack = null;

    this.radius = 0.44;
    this.height = 1.82;
    this.walkSpeed = 4.5;
    this.sprintSpeed = 8.0;
    this.jumpSpeed = 6.9;
    this.gravity = 19.5;

    this._stepAccumulator = 0;
    this._currentRegionId = 'village';

    // RPG Durumu (SaveManager şemasıyla uyumlu)
    this.state = null;
    this.mountedHorse = null;
  }

  loadFromSave(saveData) {
    const cls = STARTER_CLASSES[saveData.classId] || STARTER_CLASSES.warrior;
    this.state = {
      ...saveData,
      attributes: { ...saveData.attributes },
      equipped: { ...saveData.equipped },
      inventory: [...(saveData.inventory || [])],
      discoveredRegions: [...(saveData.discoveredRegions || ['village'])]
    };

    this.rig.applyAppearance(cls.id, this.state.equipped);

    const px = clamp(saveData.playerPosition?.x ?? WORLD_CONFIG.defaultSpawn.x, -124, 124);
    const pz = clamp(saveData.playerPosition?.z ?? WORLD_CONFIG.defaultSpawn.z, -124, 124);
    const groundY = getTerrainHeightAt(px, pz);
    const py = Math.max(groundY, saveData.playerPosition?.y ?? groundY);

    this.position.set(px, py, pz);
    this.velocity.set(0, 0, 0);
    this.rotationY = saveData.playerRotation ?? WORLD_CONFIG.defaultSpawn.yaw;
    this.isGrounded = true;

    const region = getRegionAt(px, pz);
    this._currentRegionId = region.id;
    this._syncMeshTransform();
  }

  previewClass(classId) {
    const cls = STARTER_CLASSES[classId] || STARTER_CLASSES.warrior;
    this.rig.applyAppearance(cls.id, cls.equipped);
  }

  getExportState(timeOfDay) {
    return {
      ...this.state,
      horsePosition: this.mountedHorse ? {
        x: Math.round(this.mountedHorse.position.x * 100) / 100,
        z: Math.round(this.mountedHorse.position.z * 100) / 100,
        yaw: Math.round(this.mountedHorse.rotationY * 1000) / 1000
      } : this.state.horsePosition,
      playerPosition: {
        x: Math.round(this.position.x * 100) / 100,
        y: Math.round(this.position.y * 100) / 100,
        z: Math.round(this.position.z * 100) / 100
      },
      playerRotation: Math.round(this.rotationY * 1000) / 1000,
      timeOfDay
    };
  }

  getCurrentRegion() {
    return getRegionAt(this.position.x, this.position.z);
  }

  restAtShrine(shrine) {
    if (!this.state) return;
    this.state.hp = this.state.maxHp;
    this.state.respawnPoint = {
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      yaw: this.rotationY
    };
    this.audio?.playRestChime();
    this.eventBus?.emit('player:rested', {
      title: shrine.title,
      hp: this.state.hp,
      maxHp: this.state.maxHp
    });
  }

  attackEnemy(enemy) {
    if (!this.state || !enemy?.alive || this._attackCooldown > 0) return null;
    return this.resolveAttack(enemy);
  }

  beginAttack() {
    if (!this.state || this.isGuarding) return false;
    if (this._attackActive) {
      const progress = this._attackElapsed / this._currentAttack.duration;
      if (this._currentAttack.comboStage < 3 && progress >= 0.24 && progress <= 0.88) {
        this._comboQueued = true;
        return true;
      }
      return false;
    }
    if (this._attackCooldown > 0) return false;
    const stage = this._comboWindow > 0
      ? Math.min(3, this._comboStage + 1)
      : this._diagonalNext ? 4 : 1;
    this._startAttack(stage);
    return true;
  }

  _startAttack(stage) {
    const attack = PLAYER_ATTACKS[stage] || PLAYER_ATTACKS[1];
    this._currentAttack = attack;
    this._comboStage = attack.comboStage;
    this._comboWindow = 0;
    this._comboQueued = false;
    this._attackCooldown = attack.duration;
    this._attackActive = true;
    this._attackElapsed = 0;
    this._attackImpactApplied = false;
    this.animator.triggerAttack(attack.duration, attack);
    this.audio?.playSwordSwing(attack.power);
    this.eventBus?.emit('player:attackStarted', { attackId: attack.id });
  }

  applyServerHealth(hp, maxHp, { attacker = 'Gezgin', damage = 0, blocked = false } = {}) {
    if (!this.state) return;
    const scale = this.state.maxHp / Math.max(1, maxHp);
    this.state.hp = Math.max(0, Math.min(this.state.maxHp, Math.round(hp * scale)));
    if (this.state.hp <= 0) this.animator.triggerDeath();
    else if (damage > 0) blocked ? this.animator.triggerBlockHit() : this.animator.triggerHit();
    this.eventBus?.emit('player:combat', {
      type: this.state.hp <= 0 ? 'death' : blocked ? 'blocked' : 'hurt',
      attacker,
      damage,
      hp: this.state.hp,
      maxHp: this.state.maxHp
    });
  }

  applyServerRespawn() {
    if (!this.state) return;
    const respawn = this.state.respawnPoint || WORLD_CONFIG.defaultSpawn;
    const x = clamp(respawn.x ?? WORLD_CONFIG.defaultSpawn.x, -124, 124);
    const z = clamp(respawn.z ?? WORLD_CONFIG.defaultSpawn.z, -124, 124);
    this.position.set(x, Math.max(getTerrainHeightAt(x, z), respawn.y ?? 0), z);
    this.rotationY = respawn.yaw ?? WORLD_CONFIG.defaultSpawn.yaw;
    this.state.hp = this.state.maxHp;
    this.velocity.set(0, 0, 0);
    this.isGrounded = true;
    this.dismountHorse();
    this._syncMeshTransform();
  }

  advanceCombat(dt) {
    if (!this._attackActive) return false;
    this._attackElapsed += dt;
    if (!this._attackImpactApplied && this._attackElapsed >= this._currentAttack.impact) {
      this._attackImpactApplied = true;
      return true;
    }
    if (this._attackElapsed >= this._currentAttack.duration) {
      const finished = this._currentAttack;
      this._attackActive = false;
      this._attackCooldown = 0;
      if (this._comboQueued && finished.comboStage < 3) {
        this._startAttack(finished.comboStage + 1);
      } else if (finished.comboStage === 1 || finished.comboStage === 2) {
        // Permit a short, forgiving follow-up window for separately timed clicks.
        this._comboWindow = 0.36;
      } else {
        this._comboStage = 0;
        this._comboWindow = 0;
        this._diagonalNext = finished.comboStage === 3;
      }
    }
    return false;
  }

  resolveAttack(enemy, attack = this._currentAttack || PLAYER_ATTACKS[1]) {
    if (!this.state || !enemy?.alive) return null;
    const equipment = computeEquipmentTotals(this.state.equipped);
    const strength = this.state.attributes?.strength ?? 8;
    const baseDamage = (18 + strength * 1.35 + equipment.attack * 0.72) * attack.damageScale;
    const result = enemy.takeDamage(baseDamage, this.position, attack.power);
    const outcome = {
      type: 'hit',
      target: this.getEnemyName(enemy),
      damage: result.damage,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      power: attack.power,
      position: { x: enemy.position.x, y: enemy.position.y + 1.05, z: enemy.position.z }
    };

    if (result.defeated) {
      outcome.type = 'defeated';
      outcome.xp = enemy.archetype.xpReward;
      outcome.gold = enemy.archetype.goldMin + Math.floor(Math.random() * (enemy.archetype.goldMax - enemy.archetype.goldMin + 1));
      this.state.xp += outcome.xp;
      this.state.gold += outcome.gold;

      for (const drop of enemy.archetype.lootTable || []) {
        if (Math.random() <= drop.chance && this.state.inventory.length < 20) {
          const item = getItemById(drop.itemId);
          if (item) {
            this.state.inventory.push(item.id);
            outcome.loot = item.name;
            break;
          }
        }
      }

      outcome.levelsGained = this._applyLevelUps();
    }

    this.eventBus?.emit('player:combat', outcome);
    return outcome;
  }

  receiveDamage(baseDamage, attackerPosition, attackerName = 'Düşman') {
    if (!this.state || this.state.hp <= 0) return null;
    const equipment = computeEquipmentTotals(this.state.equipped);
    let mitigation = Math.min(0.65, equipment.defense * 0.018);
    const shield = getItemById(this.state.equipped.shield);
    let blocked = false;
    if (this.isGuarding && shield && attackerPosition) {
      const towardX = attackerPosition.x - this.position.x;
      const towardZ = attackerPosition.z - this.position.z;
      const towardLength = Math.hypot(towardX, towardZ) || 1;
      const facing = Math.sin(this.rotationY) * (towardX / towardLength) + Math.cos(this.rotationY) * (towardZ / towardLength);
      if (facing > 0.05) {
        mitigation = Math.min(0.88, mitigation + 0.48 + shield.defense * 0.008);
        blocked = true;
      }
    }

    const damage = Math.max(1, Math.round(baseDamage * (1 - mitigation)));
    this.state.hp = Math.max(0, this.state.hp - damage);
    if (blocked) this.animator.triggerBlockHit();
    else this.animator.triggerHit();
    const result = {
      type: this.state.hp === 0 ? 'death' : blocked ? 'blocked' : 'hurt',
      attacker: attackerName,
      damage,
      hp: this.state.hp,
      maxHp: this.state.maxHp,
      attackerPosition: attackerPosition ? { x: attackerPosition.x, y: attackerPosition.y + 1, z: attackerPosition.z } : null
    };
    this.eventBus?.emit('player:combat', result);

    if (this.state.hp === 0) {
      this.dismountHorse();
      const respawn = this.state.respawnPoint || WORLD_CONFIG.defaultSpawn;
      const x = clamp(respawn.x ?? WORLD_CONFIG.defaultSpawn.x, -124, 124);
      const z = clamp(respawn.z ?? WORLD_CONFIG.defaultSpawn.z, -124, 124);
      this.position.set(x, Math.max(getTerrainHeightAt(x, z), respawn.y ?? 0), z);
      this.rotationY = respawn.yaw ?? WORLD_CONFIG.defaultSpawn.yaw;
      this.state.hp = Math.max(1, Math.ceil(this.state.maxHp * 0.5));
      this.velocity.set(0, 0, 0);
      this.isGrounded = true;
      this._syncMeshTransform();
      result.hp = this.state.hp;
      result.respawned = true;
    }
    return result;
  }

  _applyLevelUps() {
    let levelsGained = 0;
    while (this.state.level < 50 && this.state.xp >= getXpRequiredForLevel(this.state.level + 1)) {
      this.state.level += 1;
      this.state.skillPoints = (this.state.skillPoints || 0) + 1;
      this.state.maxHp += 12 + Math.floor((this.state.attributes?.endurance ?? 8) * 0.5);
      this.state.hp = Math.min(this.state.maxHp, this.state.hp + 25);
      levelsGained += 1;
    }
    return levelsGained;
  }

  getEnemyName(enemy) {
    return enemy.archetype?.name || 'Düşman';
  }

  buyItem(itemId, stock = []) {
    if (!this.state || !stock.includes(itemId)) return { ok: false, reason: 'not-in-stock' };
    const item = getItemById(itemId);
    if (!item) return { ok: false, reason: 'unknown-item' };
    if (this.state.gold < item.value) return { ok: false, reason: 'not-enough-gold' };
    if (this.state.inventory.length >= 20) return { ok: false, reason: 'inventory-full' };
    this.state.gold -= item.value;
    this.state.inventory.push(item.id);
    return { ok: true, item };
  }

  collectItem(itemId) {
    if (!this.state || this.state.inventory.length >= 20) return { ok: false, reason: 'inventory-full' };
    const item = getItemById(itemId);
    if (!item) return { ok: false, reason: 'unknown-item' };
    this.state.inventory.push(item.id);
    return { ok: true, item };
  }

  equipItem(itemId) {
    if (!this.state) return { ok: false, reason: 'no-player' };
    const index = this.state.inventory.indexOf(itemId);
    const item = getItemById(itemId);
    if (index < 0 || !item?.slot || !this.state.equipped.hasOwnProperty(item.slot)) {
      return { ok: false, reason: 'not-equipment' };
    }
    if (this.state.equipped[item.slot] === itemId) return { ok: false, reason: 'already-equipped' };

    const previousItem = this.state.equipped[item.slot];
    this.state.inventory.splice(index, 1);
    this.state.equipped[item.slot] = itemId;
    if (previousItem) this.state.inventory.push(previousItem);
    this.rig.applyAppearance(this.state.classId, this.state.equipped);
    return { ok: true, item, previousItem: getItemById(previousItem) };
  }

  useItem(itemId) {
    if (!this.state) return { ok: false, reason: 'no-player' };
    const index = this.state.inventory.indexOf(itemId);
    const item = getItemById(itemId);
    if (index < 0 || !item?.healAmount) return { ok: false, reason: 'not-consumable' };
    if (this.state.hp >= this.state.maxHp) return { ok: false, reason: 'health-full' };
    const healed = Math.min(item.healAmount, this.state.maxHp - this.state.hp);
    this.state.hp += healed;
    this.state.inventory.splice(index, 1);
    return { ok: true, item, healed };
  }

  getForgeOptions() {
    return ['sword', 'shield'].map((slot) => {
      const currentId = this.state?.equipped?.[slot];
      const index = FORGE_PROGRESSION[slot].indexOf(currentId);
      const nextId = index >= 0 ? FORGE_PROGRESSION[slot][index + 1] : null;
      const item = getItemById(nextId);
      const cost = nextId ? FORGE_LEVEL_COSTS[index + 1] : null;
      return { slot, current: getItemById(currentId), item, level: index + 1, nextLevel: index + 2, cost };
    });
  }

  upgradeEquipment(slot) {
    const option = this.getForgeOptions().find((entry) => entry.slot === slot);
    if (!option?.item || !option.cost) return { ok: false, reason: 'max-level' };
    if (this.state.gold < option.cost.gold) return { ok: false, reason: 'not-enough-gold' };
    for (const [materialId, required] of Object.entries(option.cost.materials)) {
      const available = this.state.inventory.filter((id) => id === materialId).length;
      if (available < required) return { ok: false, reason: 'missing-materials' };
    }
    for (const [materialId, required] of Object.entries(option.cost.materials)) {
      for (let count = 0; count < required; count++) this.state.inventory.splice(this.state.inventory.indexOf(materialId), 1);
    }
    this.state.gold -= option.cost.gold;
    this.state.equipped[slot] = option.item.id;
    this.rig.applyAppearance(this.state.classId, this.state.equipped);
    return { ok: true, item: option.item, level: option.nextLevel };
  }

  update(dt, elapsed, input, cameraYaw) {
    if (this.mountedHorse) {
      this.mountedHorse.update(dt, elapsed, input, cameraYaw, this.collision);
      this.position.copy(this.mountedHorse.position);
      this.rotationY = this.mountedHorse.rotationY;
      this.currentSpeed = this.mountedHorse.currentSpeed;
      this.isRunning = this.mountedHorse.isGalloping;
      this._syncMeshTransform();
      this.animator.update(dt, elapsed, { speed: 0, isRunning: false, isGrounded: true, verticalVelocity: 0, mounted: true });
      this._checkRegionDiscovery();
      return;
    }
    this._attackCooldown = Math.max(0, this._attackCooldown - dt);
    if (!this._attackActive && this._comboWindow > 0) {
      this._comboWindow = Math.max(0, this._comboWindow - dt);
      if (this._comboWindow === 0) this._comboStage = 0;
    }
    // Hareket yönü girişleri
    let moveForward = 0;
    let moveRight = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) moveForward += 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) moveForward -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) moveRight += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) moveRight -= 1;

    const hasMoveInput = moveForward !== 0 || moveRight !== 0;
    this.isRunning = hasMoveInput && (input.isDown('ShiftLeft') || input.isDown('ShiftRight'));

    // Çeviklik özelliğine bağlı hafif hız ölçeği
    const agilityBonus = 1 + ((this.state?.attributes?.agility ?? 8) - 8) * 0.015;
    const targetSpeed = hasMoveInput
      ? (this.isRunning ? this.sprintSpeed : this.walkSpeed) * agilityBonus
      : 0;

    // Kamera yatay açısına göre dünya hareket vektörü
    // Kamera bakış yönü (cameraYaw): kamera +sin(yaw), +cos(yaw) konumundan merkeze baktığı için
    // ileri yön (-sin(yaw), -cos(yaw)), sağ yön (cos(yaw), -sin(yaw)) olur.
    const fwdX = -Math.sin(cameraYaw);
    const fwdZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);

    let dirX = fwdX * moveForward + rightX * moveRight;
    let dirZ = fwdZ * moveForward + rightZ * moveRight;
    const dirLen = Math.hypot(dirX, dirZ);
    if (dirLen > 1e-5) {
      dirX /= dirLen;
      dirZ /= dirLen;
    }

    const accel = this.isGrounded ? 14 : 5;
    this.velocity.x = damp(this.velocity.x, dirX * targetSpeed, accel, dt);
    this.velocity.z = damp(this.velocity.z, dirZ * targetSpeed, accel, dt);

    // Zıplama
    if (this.isGrounded && input.consumeJustPressed('Space')) {
      this.velocity.y = this.jumpSpeed;
      this.isGrounded = false;
    }

    // Yerçekimi
    this.velocity.y -= this.gravity * dt;

    // Aday pozisyon
    let nextX = this.position.x + this.velocity.x * dt;
    let nextZ = this.position.z + this.velocity.z * dt;
    let nextY = this.position.y + this.velocity.y * dt;

    // Dünya oynanabilir sınırı
    const bound = WORLD_CONFIG.playableHalfSize;
    nextX = clamp(nextX, -bound, bound);
    nextZ = clamp(nextZ, -bound, bound);

    // Çok dik dağ yamaçlarına tırmanmayı yumuşakça engelle
    const slope = getTerrainSlope(nextX, nextZ);
    if (slope > 1.15 && getTerrainHeightAt(nextX, nextZ) > this.position.y + 0.35) {
      nextX = this.position.x;
      nextZ = this.position.z;
    }

    // Statik engeller (duvarlar, ağaçlar, kayalar) ile kaydırarak çarpışma çözümü
    const colResult = this.collision.resolvePlayerMovement(
      nextX,
      this.position.y,
      nextZ,
      this.radius,
      this.height
    );
    nextX = colResult.x;
    nextZ = colResult.z;

    // Zemin yüksekliği (arazi veya yürünebilir taş yapı üstü)
    const terrainY = getTerrainHeightAt(nextX, nextZ);
    const floorY = Math.max(terrainY, colResult.supportY);

    const wasGrounded = this.isGrounded;
    if (nextY <= floorY) {
      nextY = floorY;
      if (!wasGrounded && this.velocity.y < -5) {
        this.animator.triggerLand();
        this.audio?.playFootstep(true);
      }
      this.velocity.y = 0;
      this.isGrounded = true;
    } else if (nextY > floorY + 0.12) {
      this.isGrounded = false;
    }

    this.position.set(nextX, nextY, nextZ);

    // Yatay hız ve karakter dönüşü
    this.currentSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (hasMoveInput && this.currentSpeed > 0.25) {
      // Rig yüzü +Z baktığı için atan2(dx, dz) doğru yaw açısıdır
      const targetYaw = Math.atan2(dirX, dirZ);
      this.rotationY = dampAngle(this.rotationY, targetYaw, 12, dt);
    }

    // Adım sesi tetikleme
    if (this.isGrounded && this.currentSpeed > 0.8) {
      const strideDist = this.isRunning ? 2.45 : 1.75;
      this._stepAccumulator += this.currentSpeed * dt;
      if (this._stepAccumulator >= strideDist) {
        this._stepAccumulator = 0;
        this.audio?.playFootstep(this.isRunning);
      }
    } else {
      this._stepAccumulator = 0.6;
    }

    // Bölge keşif kontrolü
    this._checkRegionDiscovery();

    // Transform ve prosedürel animasyon güncellemesi
    this._syncMeshTransform();
    this.animator.update(dt, elapsed, {
      speed: this.currentSpeed,
      isRunning: this.isRunning,
      isGrounded: this.isGrounded,
      verticalVelocity: this.velocity.y
    });
  }

  _checkRegionDiscovery() {
    const region = this.getCurrentRegion();
    if (region.id !== this._currentRegionId) {
      this._currentRegionId = region.id;
      const isNew =
        region.id !== 'wilderness' &&
        this.state &&
        !this.state.discoveredRegions.includes(region.id);

      if (isNew) {
        this.state.discoveredRegions.push(region.id);
        this.audio?.playDiscoveryChime();
      }

      this.eventBus?.emit('region:changed', {
        region,
        newlyDiscovered: isNew
      });
    }
  }

  _syncMeshTransform() {
    if (this.mountedHorse) {
      if (this.rig.root.parent !== this.mountedHorse.root) {
        this.rig.root.position.set(0, this.mountedHorse.riderHeight, -0.12);
        this.rig.root.rotation.y = 0;
        this.mountedHorse.root.add(this.rig.root);
      }
      return;
    }
    if (this.rig.root.parent !== this.scene) this.scene.add(this.rig.root);
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.rotationY;
  }

  mountHorse(horse) {
    if (!horse || this.mountedHorse) return false;
    this.mountedHorse = horse;
    horse.mount();
    this.position.copy(horse.position);
    this.rotationY = horse.rotationY;
    this._syncMeshTransform();
    return true;
  }

  dismountHorse() {
    if (!this.mountedHorse) return false;
    const horse = this.mountedHorse;
    const side = new THREE.Vector3(Math.cos(horse.rotationY), 0, -Math.sin(horse.rotationY));
    const desired = horse.position.clone().addScaledVector(side, 1.25);
    const resolved = this.collision.resolvePlayerMovement(desired.x, horse.position.y, desired.z, this.radius, this.height);
    this.position.set(resolved.x, horse.position.y, resolved.z);
    this.position.y = getTerrainHeightAt(this.position.x, this.position.z);
    this.rotationY = horse.rotationY;
    this.mountedHorse = null;
    horse.dismount();
    if (this.state) this.state.horsePosition = { x: horse.position.x, z: horse.position.z, yaw: horse.rotationY };
    this._syncMeshTransform();
    return true;
  }
}
