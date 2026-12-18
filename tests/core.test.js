import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { STARTER_CLASSES, getXpRequiredForLevel } from '../src/data/classes.js';
import { computeEquipmentTotals } from '../src/data/items.js';
import { createNewSaveData, LocalStorageAdapter, SaveManager } from '../src/systems/SaveManager.js';
import { getRegionAt, getTerrainHeightAt } from '../src/world/TerrainHeight.js';
import { CollisionWorld } from '../src/world/CollisionWorld.js';
import { CameraController } from '../src/systems/CameraController.js';
import { CharacterAnimator } from '../src/entities/CharacterAnimator.js';
import { TimeManager } from '../src/core/TimeManager.js';
import { EventBus } from '../src/core/EventBus.js';
import { FarmAnimal, Horse } from '../src/entities/VillageAnimals.js';
import { WorldBuilder } from '../src/world/WorldBuilder.js';
import { UIManager } from '../src/ui/UIManager.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
}

test('Starter classes match specification for HP, gold, and equipment', () => {
  assert.equal(STARTER_CLASSES.peasant.baseHp, 100);
  assert.equal(STARTER_CLASSES.peasant.gold, 50);
  assert.equal(STARTER_CLASSES.peasant.equipped.sword, 'sword_simple');
  assert.equal(STARTER_CLASSES.peasant.equipped.shield, null);

  assert.equal(STARTER_CLASSES.warrior.baseHp, 150);
  assert.equal(STARTER_CLASSES.warrior.gold, 100);
  assert.equal(STARTER_CLASSES.warrior.equipped.sword, 'sword_steel');
  assert.equal(STARTER_CLASSES.warrior.equipped.shield, 'shield_wood');

  assert.equal(STARTER_CLASSES.knight.baseHp, 200);
  assert.equal(STARTER_CLASSES.knight.gold, 150);
  assert.equal(STARTER_CLASSES.knight.equipped.sword, 'sword_fine');
  assert.equal(STARTER_CLASSES.knight.equipped.shield, 'shield_metal');
  assert.equal(STARTER_CLASSES.knight.equipped.cape, 'cape_crimson');

  const knightTotals = computeEquipmentTotals(STARTER_CLASSES.knight.equipped);
  const peasantTotals = computeEquipmentTotals(STARTER_CLASSES.peasant.equipped);
  assert.ok(knightTotals.attack > peasantTotals.attack);
  assert.ok(knightTotals.defense > peasantTotals.defense);

  assert.equal(getXpRequiredForLevel(1), 0);
  assert.equal(getXpRequiredForLevel(2), 100);
  assert.equal(getXpRequiredForLevel(3), 250);
  assert.ok(getXpRequiredForLevel(4) > 250);
});

test('SaveManager persists and restores full player state', () => {
  const mem = createMemoryStorage();
  const manager = new SaveManager(new LocalStorageAdapter(mem));

  assert.equal(manager.hasSave(), false);
  const initial = createNewSaveData('knight');
  initial.playerPosition = { x: 12.5, y: 8.5, z: -42.0 };
  initial.horsePosition = { x: 24, z: 66, yaw: 3.14 };
  initial.discoveredRegions.push('old_castle');
  initial.gold = 225;

  assert.equal(manager.save(initial), true);
  assert.equal(manager.hasSave(), true);

  const loaded = manager.load();
  assert.equal(loaded.classId, 'knight');
  assert.equal(loaded.hp, 200);
  assert.equal(loaded.gold, 225);
  assert.deepEqual(loaded.playerPosition, { x: 12.5, y: 8.5, z: -42.0 });
  assert.deepEqual(loaded.horsePosition, initial.horsePosition);
  assert.ok(loaded.discoveredRegions.includes('old_castle'));

  manager.clear();
  assert.equal(manager.hasSave(), false);
});

test('Farm animals produce collectible food and resume production after collection', () => {
  const scene = new THREE.Scene();
  const chicken = new FarmAnimal(scene, { x: 0, z: 0, kind: 'chicken', index: 0 });
  const cow = new FarmAnimal(scene, { x: 2, z: 0, kind: 'cow', index: 0 });
  assert.equal(chicken.collect(), true);
  assert.equal(chicken.collect(), false);
  assert.equal(cow.collect(), true);
  assert.ok(cow.production > 0);
  chicken.update(chicken.production + 0.1, 1);
  assert.equal(chicken.ready, true);
});

test('Owned horse responds to reins, gallop, and jump controls', () => {
  const scene = new THREE.Scene();
  const collision = { resolvePlayerMovement(x, _y, z) { return { x, z }; } };
  const horse = new Horse(scene, collision, { x: 0, z: 0, owned: true });
  horse.mount();
  const keys = new Set(['KeyW', 'ShiftLeft', 'KeyD']);
  const input = {
    isDown: (key) => keys.has(key),
    consumeJustPressed: (key) => key === 'Space'
  };
  horse.update(0.1, 0, input, Math.PI, collision);
  assert.ok(horse.position.z < 0);
  assert.ok(horse.rotationY > Math.PI);
  assert.ok(horse.stamina < 100);
  assert.ok(horse.jumpOffset > 0);
  horse.stamina = 40;
  horse.dismount();
  horse.update(0.5, 1, input, Math.PI, collision);
  assert.ok(horse.stamina > 40);
});

test('Village life builds harvestable animals, food stalls, and an owned mount interaction', () => {
  const scene = new THREE.Scene();
  const mat = () => new THREE.MeshStandardMaterial({ color: 0xffffff });
  const assets = {
    textures: { wood: new THREE.Texture() },
    materials: { wood: mat(), darkWood: mat(), stone: mat(), iron: mat(), roof: mat() }
  };
  const builder = new WorldBuilder(scene, assets, { registerFireLight() {} }, {
    resolvePlayerMovement(x, _y, z) { return { x, z }; }
  });
  builder.props.createMarketStall = () => new THREE.Group();
  builder._buildVillageLife();
  assert.equal(builder.animals.filter((animal) => animal.kind === 'chicken').length, 4);
  assert.equal(builder.animals.filter((animal) => animal.kind === 'cow').length, 2);
  assert.equal(builder.horses.length, 3);
  assert.equal(builder.getNearestInteractable(24, 66).type, 'mount');
  assert.equal(builder.getNearestInteractable(19.5, 77.4).type, 'harvest');
});

test('Forge interface supports classes with an empty shield slot', () => {
  const state = createNewSaveData('peasant');
  const html = UIManager.prototype._renderForgeOptions(state);
  assert.match(html, /Kalkan · Kuşanılmamış/);
  assert.match(html, /Kılıç · Seviye 1 → 2/);
});

test('TerrainHeight produces valid elevations and regions across the map', () => {
  const villageY = getTerrainHeightAt(0, 68);
  const castleY = getTerrainHeightAt(0, -48);
  const bossY = getTerrainHeightAt(0, -104);
  const rimY = getTerrainHeightAt(138, 138);

  assert.ok(Number.isFinite(villageY));
  assert.ok(castleY > villageY + 5);
  assert.ok(bossY >= castleY);
  assert.ok(rimY > 15);

  assert.equal(getRegionAt(0, 68).id, 'village');
  assert.equal(getRegionAt(-56, 6).id, 'forest');
  assert.equal(getRegionAt(64, 12).id, 'bandit_camp');
  assert.equal(getRegionAt(0, -48).id, 'old_castle');
  assert.equal(getRegionAt(0, -104).id, 'boss_arena');
});

test('CollisionWorld slides player out of obstacles and blocks camera rays', () => {
  const world = new CollisionWorld();
  world.addBox({ x: 0, y: 0, z: -5, width: 6, height: 4, depth: 2, blockCamera: true });
  world.addCylinder({ x: 10, y: 0, z: 0, radius: 1.0, height: 5, blockCamera: true });

  // Oyuncu duvarın kenarına girdiğinde dışarı itilmeli
  const pushed = world.resolvePlayerMovement(0, 0.5, -3.7, 0.45, 1.8);
  assert.ok(pushed.z >= -3.55 - 1e-4);

  // Oyuncu ağaca girdiğinde dışarı itilmeli
  const cylPushed = world.resolvePlayerMovement(10.8, 0.5, 0, 0.45, 1.8);
  assert.ok(Math.hypot(cylPushed.x - 10, cylPushed.z) >= 1.44);

  // Kamera ışını duvara çarpmalı (origin z=0, dir=(0,0,-1), duvar z=-4'te başlar -> mesafe ~4.0)
  const hitDist = world.intersectCameraRay({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: -1 }, 8);
  assert.ok(hitDist < 4.1 && hitDist > 3.9);
});


test('CameraController prevents wall clipping and stays above terrain', () => {
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.15, 360);
  const world = new CollisionWorld();
  // Oyuncunun arkasında (+Z tarafında) z = 70 noktasında bir kale duvarı olsun
  world.addBox({ x: 0, y: 0, z: 70.2, width: 10, height: 6, depth: 1.5, blockCamera: true });

  const camCtrl = new CameraController(camera, world);
  camCtrl.snapBehind(Math.PI); // yaw = 2*PI -> kamera +Z yönünde durmak ister (z ~ 68 + 4.6 = 72.6)

  const fakePlayer = {
    position: new THREE.Vector3(0, getTerrainHeightAt(0, 68), 68),
    isRunning: false,
    currentSpeed: 0
  };
  const fakeInput = {
    consumeLookDelta: () => ({ dx: 0, dy: 0 }),
    consumeWheelDelta: () => 0
  };

  for (let i = 0; i < 40; i++) {
    camCtrl.updateGameplay(0.016, fakePlayer, fakeInput, { mouseSensitivity: 1, invertY: false });
  }

  // Duvar z = 69.45'te başladığı için kamera z=70 duvarının arkasına geçmemeli (< 69.45)
  assert.ok(camera.position.z < 69.45, `Camera clipped into wall: z=${camera.position.z}`);
  assert.ok(camera.position.y >= getTerrainHeightAt(camera.position.x, camera.position.z) + 0.35);
});

test('CharacterAnimator transitions cleanly between idle, walk, run, and jump', () => {
  const makeJoint = () => ({ position: new THREE.Vector3(), rotation: new THREE.Euler() });
  const mockRig = {
      sockets: { rightHand: { rotation: new THREE.Euler() } },
    joints: {
      pelvis: makeJoint(),
      spine: makeJoint(),
      chest: makeJoint(),
      neck: makeJoint(),
      head: makeJoint(),
      rightShoulder: makeJoint(),
      rightForearm: makeJoint(),
      leftShoulder: makeJoint(),
      leftForearm: makeJoint(),
      rightHip: makeJoint(),
      rightShin: makeJoint(),
      leftHip: makeJoint(),
      leftShin: makeJoint(),
      capeSocket: makeJoint()
    }
  };

  const anim = new CharacterAnimator(mockRig);
  anim.update(0.016, 1.0, { speed: 0, isRunning: false, isGrounded: true, verticalVelocity: 0 });
  assert.equal(anim.state, 'idle');

  anim.update(0.05, 1.1, { speed: 4.4, isRunning: false, isGrounded: true, verticalVelocity: 0 });
  assert.equal(anim.state, 'walk');

  anim.update(0.05, 1.2, { speed: 7.8, isRunning: true, isGrounded: true, verticalVelocity: 0 });
  assert.equal(anim.state, 'run');

  anim.update(0.05, 1.3, { speed: 5.0, isRunning: false, isGrounded: false, verticalVelocity: 4.2 });
  assert.equal(anim.state, 'jump');
  assert.ok(mockRig.joints.rightShin.rotation.x >= 0);
  assert.ok(mockRig.joints.leftShin.rotation.x >= 0);

    const sampleMidPose = (id, duration, power, elapsed) => {
      anim.triggerAttack(duration, { id, power });
      for (let i = 0; i < 24; i++) {
        anim.attackElapsed = elapsed - 0.016;
        anim.attackTimer = duration - anim.attackElapsed;
        anim.update(0.016, 1.4 + i * 0.016, { speed: 0, isRunning: false, isGrounded: true, verticalVelocity: 0 });
      }
    };
    sampleMidPose(1, 0.62, 1, 0.31);
    const horizontalCutShoulder = mockRig.joints.rightShoulder.rotation.x;
    sampleMidPose(3, 0.94, 1.65, 0.51);
    const overheadShoulder = mockRig.joints.rightShoulder.rotation.x;
    assert.ok(Math.abs(horizontalCutShoulder - overheadShoulder) > 0.25);
    assert.notEqual(mockRig.sockets.rightHand.rotation.x, 0);
});

test('TimeManager and EventBus work deterministically', () => {
  const bus = new EventBus();
  let received = null;
  const off = bus.on('region:changed', (p) => {
    received = p;
  });
  bus.emit('region:changed', { id: 'old_castle' });
  assert.deepEqual(received, { id: 'old_castle' });
  off();
  bus.emit('region:changed', { id: 'forest' });
  assert.deepEqual(received, { id: 'old_castle' });

  const time = new TimeManager();
  time.setTimeOfDay(0.5);
  assert.equal(time.getTimeLabel(), 'Gündüz');
  assert.equal(time.getFormattedClock(), '12:00');
  time.tick(1000);
  const dt = time.tick(1016);
  assert.ok(dt > 0 && dt <= 0.05);
});
