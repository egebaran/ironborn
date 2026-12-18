import { STARTER_CLASSES } from '../data/classes.js';
import { WORLD_CONFIG } from '../data/worldConfig.js';

export const SAVE_STORAGE_KEY = 'ironborn_save_v1';
export const SAVE_SCHEMA_VERSION = 1;

/**
 * Varsayılan tarayıcı LocalStorage adaptörü.
 * İleride sunucu tabanlı kayıt sistemine geçerken aynı arayüzle RemoteSaveAdapter yazılabilir.
 */
export class LocalStorageAdapter {
  constructor(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
    this.storage = storage;
  }

  read(key) {
    if (!this.storage) return null;
    try {
      return this.storage.getItem(key);
    } catch {
      return null;
    }
  }

  write(key, value) {
    if (!this.storage) return false;
    try {
      this.storage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }

  remove(key) {
    if (!this.storage) return;
    try {
      this.storage.removeItem(key);
    } catch {
      // yoksay
    }
  }
}

export function createNewSaveData(classId = 'warrior') {
  const cls = STARTER_CLASSES[classId] || STARTER_CLASSES.warrior;
  const spawn = WORLD_CONFIG.defaultSpawn;

  return {
    version: SAVE_SCHEMA_VERSION,
    classId: cls.id,
    level: 1,
    xp: 0,
    hp: cls.baseHp,
    maxHp: cls.baseHp,
    gold: cls.gold,
    skillPoints: 0,
    attributes: { ...cls.attributes },
    equipped: { ...cls.equipped },
    inventory: [],
    discoveredRegions: ['village'],
    playerPosition: { x: spawn.x, y: 0, z: spawn.z },
    playerRotation: spawn.yaw,
    horsePosition: { x: 24, z: 66, yaw: Math.PI },
    respawnPoint: { x: spawn.x, y: 0, z: spawn.z, yaw: spawn.yaw },
    timeOfDay: 0.66,
    updatedAt: new Date().toISOString()
  };
}

export class SaveManager {
  constructor(adapter = new LocalStorageAdapter()) {
    this.adapter = adapter;
  }

  hasSave() {
    return this.load() !== null;
  }

  load() {
    const raw = this.adapter.read(SAVE_STORAGE_KEY);
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      if (!STARTER_CLASSES[parsed.classId]) return null;

      // Eksik alanları güvenli varsayılanlarla tamamla (geriye dönük uyumluluk)
      const defaults = createNewSaveData(parsed.classId);
      return {
        ...defaults,
        ...parsed,
        attributes: { ...defaults.attributes, ...(parsed.attributes || {}) },
        equipped: { ...defaults.equipped, ...(parsed.equipped || {}) },
        inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
        discoveredRegions: Array.isArray(parsed.discoveredRegions)
          ? parsed.discoveredRegions
          : ['village'],
        playerPosition: {
          ...defaults.playerPosition,
          ...(parsed.playerPosition || {})
        },
        respawnPoint: {
          ...defaults.respawnPoint,
          ...(parsed.respawnPoint || {})
        }
      };
    } catch {
      return null;
    }
  }

  save(state) {
    const payload = {
      ...state,
      version: SAVE_SCHEMA_VERSION,
      updatedAt: new Date().toISOString()
    };
    return this.adapter.write(SAVE_STORAGE_KEY, JSON.stringify(payload));
  }

  clear() {
    this.adapter.remove(SAVE_STORAGE_KEY);
  }
}
