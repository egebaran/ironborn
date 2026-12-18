import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinnedScene } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createPRNG } from '../utils/math.js';

/**
 * Harici GLTF/GLB modelleri ve prosedürel dokular için merkezi varlık yöneticisi.
 * Eksik 3D modelleri açıkça listeler ve prosedürel yedek modelleri sonradan değiştirilebilir şekilde sunar.
 */
export const EXPECTED_MODEL_ASSETS = {
  char_peasant: './models/characters/peasant.glb',
  char_warrior: './models/characters/warrior.glb',
  char_knight: './models/characters/knight.glb',
  weapon_simple_sword: './models/weapons/simple_sword.glb',
  weapon_steel_sword: './models/weapons/steel_sword.glb',
  weapon_fine_sword: './models/weapons/fine_sword.glb',
  shield_wood: './models/shields/wooden_shield.glb',
  shield_metal: './models/shields/metal_shield.glb',
  prop_cottage: './models/world/medieval_cottage.glb',
  prop_castle_tower: './models/world/castle_tower.glb',
  horse_quaternius: './models/horse-quaternius.glb',
  house_quaternius: './models/house1-quaternius.glb'
};

export class AssetManager {
  constructor() {
    this.gltfLoader = new GLTFLoader();
    this.textures = {};
    this.materials = {};
    this.loadedModels = new Map();
    this.loadedAnimations = new Map();
    this.loadingModels = new Map();
    this.missingModels = new Set(Object.keys(EXPECTED_MODEL_ASSETS));
  }

  initProceduralMaterials() {
    this.textures.stone = this._createStoneTexture(512);
    this.textures.wood = this._createWoodTexture(512);
    this.textures.grass = this._createGroundTexture(512);
    this.textures.steel = this._createMetalTexture(256);
    this.textures.leather = this._createLeatherTexture(256);
    this.textures.roof = this._createShingleTexture(256);

    this.materials.stone = new THREE.MeshStandardMaterial({
      map: this.textures.stone,
      bumpMap: this.textures.stone,
      bumpScale: 0.08,
      roughness: 0.88,
      metalness: 0.08
    });

    this.materials.darkStone = new THREE.MeshStandardMaterial({
      map: this.textures.stone,
      bumpMap: this.textures.stone,
      bumpScale: 0.1,
      color: 0x6f747d,
      roughness: 0.92,
      metalness: 0.1
    });

    this.materials.wood = new THREE.MeshStandardMaterial({
      map: this.textures.wood,
      bumpMap: this.textures.wood,
      bumpScale: 0.06,
      roughness: 0.84,
      metalness: 0.04
    });

    this.materials.darkWood = new THREE.MeshStandardMaterial({
      map: this.textures.wood,
      bumpMap: this.textures.wood,
      bumpScale: 0.06,
      color: 0x8d7258,
      roughness: 0.86,
      metalness: 0.04
    });

    this.materials.roof = new THREE.MeshStandardMaterial({
      map: this.textures.roof,
      bumpMap: this.textures.roof,
      bumpScale: 0.08,
      roughness: 0.88,
      metalness: 0.05
    });

    this.materials.plaster = new THREE.MeshStandardMaterial({
      color: 0xb4aa97,
      roughness: 0.93,
      metalness: 0.02
    });

    this.materials.iron = new THREE.MeshStandardMaterial({
      map: this.textures.steel,
      color: 0x5c626b,
      roughness: 0.45,
      metalness: 0.78
    });

    this.materials.bannerCrimson = new THREE.MeshStandardMaterial({
      color: 0x6d1920,
      roughness: 0.85,
      metalness: 0.05,
      side: THREE.DoubleSide
    });
  }

  /**
   * GLB dosyasını tek sefer yükler; eşzamanlı istekler aynı indirmeyi paylaşır.
   * Hata durumunda null dönerek mevcut prosedürel yedeğin korunmasını sağlar.
   */
  async tryLoadGLTF(assetKey) {
    if (this.loadedModels.has(assetKey)) {
      return cloneSkinnedScene(this.loadedModels.get(assetKey));
    }

    const url = EXPECTED_MODEL_ASSETS[assetKey];
    if (!url) return null;

    let loading = this.loadingModels.get(assetKey);
    if (!loading) {
      loading = this.gltfLoader.loadAsync(url).then((gltf) => {
        gltf.scene.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        this.loadedModels.set(assetKey, gltf.scene);
        this.loadedAnimations.set(assetKey, gltf.animations || []);
        this.missingModels.delete(assetKey);
        return gltf.scene;
      }).catch(() => {
        this.missingModels.add(assetKey);
        return null;
      }).finally(() => this.loadingModels.delete(assetKey));
      this.loadingModels.set(assetKey, loading);
    }
    try {
      const scene = await loading;
      return scene ? cloneSkinnedScene(scene) : null;
    } catch {
      this.missingModels.add(assetKey);
      return null;
    }
  }

  getAnimations(assetKey) {
    return this.loadedAnimations.get(assetKey) || [];
  }

  getMissingModelsReport() {
    return Array.from(this.missingModels).map((key) => ({
      key,
      expectedPath: EXPECTED_MODEL_ASSETS[key]
    }));
  }

  _makeCanvas(size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    return canvas;
  }

  _wrapRepeat(canvas, repeatX = 1, repeatY = 1) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _createStoneTexture(size) {
    const canvas = this._makeCanvas(size);
    const ctx = canvas.getContext('2d');
    const rand = createPRNG(101);

    ctx.fillStyle = '#474b52';
    ctx.fillRect(0, 0, size, size);

    const rows = 8;
    const rowH = size / rows;

    for (let r = 0; r < rows; r++) {
      const cols = 4 + (r % 2);
      const colW = size / cols;
      const offset = (r % 2) * (colW * 0.45);

      for (let c = -1; c <= cols; c++) {
        const x = c * colW + offset;
        const y = r * rowH;
        const shade = Math.floor(82 + rand() * 34);
        const warm = Math.floor(rand() * 8);
        ctx.fillStyle = `rgb(${shade + warm}, ${shade + 2}, ${shade - 2})`;
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

        ctx.strokeStyle = 'rgba(20, 22, 26, 0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, colW - 4, rowH - 4);
      }
    }

    // Yüzey pütürü
    for (let i = 0; i < 1800; i++) {
      const px = rand() * size;
      const py = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(px, py, 2 + rand() * 3, 2 + rand() * 3);
    }

    return this._wrapRepeat(canvas, 2, 2);
  }

  _createWoodTexture(size) {
    const canvas = this._makeCanvas(size);
    const ctx = canvas.getContext('2d');
    const rand = createPRNG(202);

    ctx.fillStyle = '#533b27';
    ctx.fillRect(0, 0, size, size);

    const planks = 6;
    const plankW = size / planks;
    for (let p = 0; p < planks; p++) {
      const x = p * plankW;
      const tone = Math.floor((rand() - 0.5) * 16);
      ctx.fillStyle = `rgb(${84 + tone}, ${59 + tone}, ${38 + tone})`;
      ctx.fillRect(x + 1, 0, plankW - 2, size);

      for (let g = 0; g < 30; g++) {
        const gx = x + 3 + rand() * (plankW - 6);
        ctx.strokeStyle = rand() > 0.5 ? 'rgba(30,18,10,0.28)' : 'rgba(130,96,65,0.16)';
        ctx.lineWidth = 1 + rand() * 1.5;
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.bezierCurveTo(
          gx + (rand() - 0.5) * 8,
          size * 0.33,
          gx + (rand() - 0.5) * 8,
          size * 0.66,
          gx,
          size
        );
        ctx.stroke();
      }
    }

    return this._wrapRepeat(canvas, 1, 1);
  }

  _createShingleTexture(size) {
    const canvas = this._makeCanvas(size);
    const ctx = canvas.getContext('2d');
    const rand = createPRNG(303);

    ctx.fillStyle = '#2d241f';
    ctx.fillRect(0, 0, size, size);

    const rows = 10;
    const cols = 8;
    const rh = size / rows;
    const cw = size / cols;

    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + shift;
        const y = r * rh;
        const v = Math.floor(42 + rand() * 24);
        ctx.fillStyle = `rgb(${v + 12}, ${v + 4}, ${v})`;
        ctx.fillRect(x + 1, y + 1, cw - 2, rh - 2);
      }
    }
    return this._wrapRepeat(canvas, 3, 3);
  }

  _createGroundTexture(size) {
    const canvas = this._makeCanvas(size);
    const ctx = canvas.getContext('2d');
    const rand = createPRNG(404);

    ctx.fillStyle = '#8b8d83';
    ctx.fillRect(0, 0, size, size);

    // Vertex renkleriyle çarpılacağı için nötr gri-beyaz mikro doku üretiyoruz
    for (let i = 0; i < 4200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const s = 1 + rand() * 4;
      ctx.fillStyle = rand() > 0.45 ? 'rgba(255,255,255,0.09)' : 'rgba(25,28,22,0.12)';
      ctx.fillRect(x, y, s, s);
    }

    return this._wrapRepeat(canvas, 34, 34);
  }

  _createMetalTexture(size) {
    const canvas = this._makeCanvas(size);
    const ctx = canvas.getContext('2d');
    const rand = createPRNG(505);

    ctx.fillStyle = '#9aa2ad';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 900; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(15,18,22,0.12)';
      ctx.fillRect(x, y, 2 + rand() * 8, 1 + rand() * 2);
    }
    return this._wrapRepeat(canvas, 1, 1);
  }

  _createLeatherTexture(size) {
    const canvas = this._makeCanvas(size);
    const ctx = canvas.getContext('2d');
    const rand = createPRNG(606);

    ctx.fillStyle = '#4e3726';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,235,210,0.05)' : 'rgba(15,8,4,0.1)';
      ctx.fillRect(rand() * size, rand() * size, 2, 2);
    }
    return this._wrapRepeat(canvas, 1, 1);
  }
}
