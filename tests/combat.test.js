import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Enemy } from '../src/entities/Enemy.js';
import { Player } from '../src/entities/Player.js';
import { createNewSaveData } from '../src/systems/SaveManager.js';
import { getTerrainHeightAt } from '../src/world/TerrainHeight.js';
import { computeEquipmentTotals } from '../src/data/items.js';

test('Enemy takes damage once and becomes inactive at zero HP', () => {
  const enemy = Object.create(Enemy.prototype);
  enemy.alive = true;
  enemy.hp = 20;
  enemy.archetype = { defense: 0 };
  enemy.animator = { triggerHit() {}, triggerDeath() {} };
  enemy.knockback = new THREE.Vector3();
  enemy.rig = { root: { visible: true } };

  assert.deepEqual(enemy.takeDamage(12), { damage: 12, defeated: false });
  assert.deepEqual(enemy.takeDamage(15), { damage: 15, defeated: true });
  assert.equal(enemy.hp, 0);
  assert.equal(enemy.rig.root.visible, true);
  assert.equal(enemy.dying, true);
  assert.deepEqual(enemy.takeDamage(50), { damage: 0, defeated: true });
});

test('Defeating an enemy awards XP, gold, loot, and a level', () => {
  const player = Object.create(Player.prototype);
  player.state = createNewSaveData('peasant');
  player.state.inventory = [];
  player._attackCooldown = 0;
  player.animator = { triggerAttack() {} };
  player.eventBus = { emit() {} };
  const enemy = {
    alive: true,
    hp: 1,
    maxHp: 75,
    position: { x: 0, y: 0, z: 1 },
    archetype: {
      name: 'Haydut',
      defense: 0,
      xpReward: 110,
      goldMin: 12,
      goldMax: 12,
      lootTable: [{ itemId: 'potion_minor_heal', chance: 1 }]
    },
    takeDamage() {
      this.alive = false;
      this.hp = 0;
      return { damage: 20, defeated: true };
    }
  };

  const result = player.attackEnemy(enemy);
  assert.equal(result.type, 'defeated');
  assert.equal(player.state.gold, 62);
  assert.equal(player.state.xp, 110);
  assert.equal(player.state.level, 2);
  assert.equal(player.state.skillPoints, 1);
  assert.deepEqual(player.state.inventory, ['potion_minor_heal']);
});

test('A raised shield reduces damage from an attacker in front', () => {
  const createPlayer = (guarding) => {
    const player = Object.create(Player.prototype);
    player.state = createNewSaveData('knight');
    player.position = { x: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    player.animator = { triggerHit() {}, triggerBlockHit() {} };
    player.rotationY = 0;
    player.isGuarding = guarding;
    player.velocity = { set() {} };
    player.isGrounded = true;
    player._syncMeshTransform = () => {};
    player.eventBus = { emit() {} };
    return player;
  };

  const unguarded = createPlayer(false);
  const guarded = createPlayer(true);
  const attacker = { x: 0, z: 1 };
  const openDamage = unguarded.receiveDamage(40, attacker).damage;
  const blockedDamage = guarded.receiveDamage(40, attacker).damage;
  assert.ok(blockedDamage < openDamage);
});

test('Shop purchases, equipment swaps, and healing potions update player state', () => {
  const player = Object.create(Player.prototype);
  player.state = createNewSaveData('peasant');
  player.state.gold = 50;
  player.state.inventory = [];
  let appearanceApplied = false;
  player.rig = { applyAppearance() { appearanceApplied = true; } };

  const purchase = player.buyItem('potion_minor_heal', ['potion_minor_heal']);
  assert.equal(purchase.ok, true);
  assert.equal(player.state.gold, 25);
  assert.deepEqual(player.state.inventory, ['potion_minor_heal']);
  assert.equal(player.buyItem('sword_fine', ['sword_simple']).reason, 'not-in-stock');

  player.state.hp = 30;
  const use = player.useItem('potion_minor_heal');
  assert.equal(use.healed, 45);
  assert.equal(player.state.hp, 75);
  assert.deepEqual(player.state.inventory, []);

  player.state.inventory.push('sword_bandit');
  const equip = player.equipItem('sword_bandit');
  assert.equal(equip.ok, true);
  assert.equal(player.state.equipped.sword, 'sword_bandit');
  assert.ok(player.state.inventory.includes('sword_simple'));
  assert.equal(appearanceApplied, true);
});

test('Forge upgrades consume gold and ingots, replace the equipped weapon, and change combat stats', () => {
  const player = Object.create(Player.prototype);
  player.state = createNewSaveData('warrior');
  player.state.gold = 200;
  player.state.inventory = ['material_iron_ingot', 'material_iron_ingot', 'material_steel_ingot'];
  let appearanceApplied = false;
  player.rig = { applyAppearance() { appearanceApplied = true; } };
  const oldAttack = computeEquipmentTotals(player.state.equipped).attack;

  assert.equal(player.upgradeEquipment('sword').ok, true);
  assert.equal(player.state.equipped.sword, 'sword_fine');
  assert.equal(player.state.gold, 80);
  assert.deepEqual(player.state.inventory, []);
  assert.ok(computeEquipmentTotals(player.state.equipped).attack > oldAttack);
  assert.equal(appearanceApplied, true);
});

test('Food heals by its own amount and a full-health meal stays in the bag', () => {
  const player = Object.create(Player.prototype);
  player.state = createNewSaveData('peasant');
  player.state.inventory = ['food_bread'];
  assert.equal(player.useItem('food_bread').reason, 'health-full');
  assert.deepEqual(player.state.inventory, ['food_bread']);
  player.state.hp = 90;
  const used = player.useItem('food_bread');
  assert.equal(used.healed, 10);
  assert.equal(player.state.hp, 100);
  assert.deepEqual(player.state.inventory, []);
});

test('Mounting attaches the existing character rig to the horse and dismounting restores it', () => {
  const scene = new THREE.Scene();
  const player = Object.create(Player.prototype);
  player.scene = scene;
  player.collision = { resolvePlayerMovement(x, _y, z) { return { x, z }; } };
  player.rig = { root: new THREE.Group() };
  scene.add(player.rig.root);
  player.position = new THREE.Vector3();
  player.rotationY = 0;
  player.state = { horsePosition: null };
  player.mountedHorse = null;
  const horse = {
    root: new THREE.Group(),
    position: new THREE.Vector3(2, 0, 3),
    rotationY: Math.PI,
    riderHeight: 1.55,
    mount() { this.isMounted = true; },
    dismount() { this.isMounted = false; }
  };
  scene.add(horse.root);

  assert.equal(player.mountHorse(horse), true);
  assert.equal(player.rig.root.parent, horse.root);
  assert.equal(player.rig.root.position.y, 1.55);
  assert.equal(player.dismountHorse(), true);
  assert.equal(player.rig.root.parent, scene);
  assert.equal(horse.isMounted, false);
  assert.equal(player.state.horsePosition.x, 2);
});

test('Player attack impact follows animation timing and a buffered combo chains smoothly', () => {
  const player = Object.create(Player.prototype);
  player.state = createNewSaveData('warrior');
  player.isGuarding = false;
  player._attackCooldown = 0;
  player.animator = { triggerAttack(duration) { player.animationDuration = duration; } };
  player.audio = { playSwordSwing() {} };

  assert.equal(player.beginAttack(), true);
  assert.equal(player.advanceCombat(0.2), false);
  assert.equal(player.advanceCombat(0.09), false);
  assert.equal(player.advanceCombat(0.03), true);
  assert.equal(player.beginAttack(), true);
  assert.equal(player.advanceCombat(0.31), false);
  assert.equal(player._currentAttack.id, 2);
  assert.equal(player.advanceCombat(0.38), false);
  assert.equal(player.advanceCombat(0.02), true);
  assert.equal(player.beginAttack(), true);
  assert.equal(player.advanceCombat(0.37), false);
  assert.equal(player._currentAttack.id, 3);
  assert.equal(player.advanceCombat(0.51), true);
  assert.equal(player.advanceCombat(0.44), false);
  assert.equal(player.beginAttack(), true);
  assert.equal(player._currentAttack.id, 4);
  assert.equal(player.animationDuration, 0.82);
});

test('Enemy only deals damage if the player remains in range at swing impact', () => {
  const createEnemy = () => {
    const enemy = Object.create(Enemy.prototype);
    const y = getTerrainHeightAt(0, 0);
    enemy.alive = true;
    enemy.archetype = {
      aggroRadius: 12,
      leashRadius: 20,
      moveSpeed: 3.7,
      attackRange: 2.3,
      windupTime: 0.3,
      attackCooldown: 1.5,
      damage: 14
    };
    enemy.spawn = { x: 0, z: 0, patrolRadius: 2 };
    enemy.position = new THREE.Vector3(0, y, 0);
    enemy.rotationY = 0;
    enemy.attackCooldown = 0;
    enemy.attackState = 'idle';
    enemy.attackElapsed = 0;
    enemy.attackDuration = 0;
    enemy.attackImpactApplied = false;
    enemy.hitStun = 0;
    enemy.knockback = new THREE.Vector3();
    enemy.dying = false;
    enemy.radius = 0.42;
    enemy.collision = { resolvePlayerMovement(x, _y, z) { return { x, z }; } };
    enemy.rig = { root: { position: new THREE.Vector3(), rotation: { y: 0 } } };
    enemy.animator = { triggerAttack() {}, update() {} };
    enemy.audio = { playSwordSwing() {} };
    return enemy;
  };
  const enemy = createEnemy();
  const player = {
    position: new THREE.Vector3(0, enemy.position.y, 1),
    state: { hp: 100 },
    hits: 0,
    receiveDamage() { this.hits += 1; }
  };

  enemy.update(0.016, 0, player);
  for (let i = 0; i < 40; i++) enemy.update(0.016, i * 0.016, player);
  assert.equal(player.hits, 1);

  const missEnemy = createEnemy();
  const fleeingPlayer = {
    position: new THREE.Vector3(0, missEnemy.position.y, 1),
    state: { hp: 100 },
    hits: 0,
    receiveDamage() { this.hits += 1; }
  };
  missEnemy.update(0.016, 0, fleeingPlayer);
  for (let i = 0; i < 40; i++) {
    if (i === 8) fleeingPlayer.position.z = 4;
    missEnemy.update(0.016, i * 0.016, fleeingPlayer);
  }
  assert.equal(fleeingPlayer.hits, 0);
});
