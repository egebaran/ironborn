import * as THREE from 'three';
import { INTERACTABLES_CONFIG, NPCS_CONFIG, REGIONS } from '../data/worldConfig.js';
import { createPRNG } from '../utils/math.js';
import { ENEMY_SPAWNS } from '../data/enemies.js';
import { Enemy } from '../entities/Enemy.js';
import { CharacterAnimator } from '../entities/CharacterAnimator.js';
import { CharacterRig } from '../entities/CharacterRig.js';
import { FarmAnimal, Horse } from '../entities/VillageAnimals.js';
import { PropsFactory } from './PropsFactory.js';
import { getRoadMask, getTerrainHeightAt } from './TerrainHeight.js';

/**
 * Tüm orta çağ açık dünyasını (Köy, Orman, Haydut Kampı, Eski Kale, Boss Arenası)
 * tutarlı ve genişletilebilir biçimde sahneye yerleştirir.
 */
export class WorldBuilder {
  constructor(scene, assetManager, atmosphere, collisionWorld, audio = null) {
    this.scene = scene;
    this.assets = assetManager;
    this.atmosphere = atmosphere;
    this.collision = collisionWorld;
    this.audio = audio;
    this.props = new PropsFactory(assetManager, atmosphere, collisionWorld);

    this.worldGroup = new THREE.Group();
    this.worldGroup.name = 'IRONBORN_WorldProps';
    this.scene.add(this.worldGroup);

    this.interactables = [];
    this.enemies = [];
    this.npcs = [];
    this.animals = [];
    this.horses = [];
    this.ownedHorse = null;
  }

  buildAll() {
    this._buildVillage();
    this._buildOldCastle();
    this._buildBanditCamp();
    this._buildBossArena();
    this._buildForestAndRocks();
    this._buildInteractables();
    this._buildVillageLife();
    this._buildMerchants();
    this._buildEnemies();
  }

  update(dt, elapsed) {
    for (const npc of this.npcs) {
      npc.timer -= dt;
      if (npc.timer <= 0) {
        npc.timer = 3 + Math.random() * 6;
        npc.target.set(npc.home.x + (Math.random() - 0.5) * 2.8, npc.home.y + (Math.random() - 0.5) * 2.8);
      }
      const dx = npc.target.x - npc.rig.root.position.x;
      const dz = npc.target.y - npc.rig.root.position.z;
      const distance = Math.hypot(dx, dz);
      const speed = distance > 0.45 ? 0.28 : 0;
      if (speed) {
        npc.rig.root.position.x += (dx / distance) * speed * dt;
        npc.rig.root.position.z += (dz / distance) * speed * dt;
        npc.rig.root.rotation.y = Math.atan2(dx, dz);
        npc.rig.root.position.y = getTerrainHeightAt(npc.rig.root.position.x, npc.rig.root.position.z);
      }
      npc.nameplate.position.set(npc.rig.root.position.x, npc.rig.root.position.y + 2.5, npc.rig.root.position.z);
      npc.animator.update(dt, elapsed, { speed, isRunning: false, isGrounded: true, verticalVelocity: 0 });
    }
    for (const animal of this.animals) animal.update(dt, elapsed, this.animals);
    for (const horse of this.horses) if (!horse.isMounted) horse.update(dt, elapsed);
    for (const interactable of this.interactables) {
      if (interactable.target?.position) {
        interactable.x = interactable.target.position.x;
        interactable.z = interactable.target.position.z;
        interactable.y = interactable.target.position.y;
      }
    }
  }

  _place(obj) {
    this.worldGroup.add(obj);
    return obj;
  }

  _buildVillage() {
    // Külova Köyü (merkez: 0, 68)
    const cottages = [
      { x: -13, z: 72, rot: 0.95, scale: 1.0 },
      { x: 14, z: 74, rot: -1.1, scale: 1.05 },
      { x: -14, z: 56, rot: 1.3, scale: 0.95 },
      { x: 15, z: 57, rot: -1.25, scale: 1.0 },
      { x: -5, z: 84, rot: 0.15, scale: 1.1 }
    ];

    for (const [index, c] of cottages.entries()) {
      const y = getTerrainHeightAt(c.x, c.z);
      const placeholder = this._place(this.props.createMedievalCottage(c.x, y, c.z, c.rot, c.scale));
      if (index === 0) this._loadRealCottage(placeholder, c.x, y, c.z, c.rot, c.scale);
    }

    // Kuyu ve pazar tezgâhları
    this._place(this.props.createWell(-4.5, getTerrainHeightAt(-4.5, 67), 67));
    this._place(this.props.createMarketStall(8.5, getTerrainHeightAt(8.5, 73), 73, -0.7));
    this._place(this.props.createMarketStall(-9.5, getTerrainHeightAt(-9.5, 62), 62, 0.85));

    // Köy giriş meşaleleri
    const torchCoords = [
      [-3.5, 50],
      [3.5, 50],
      [-5.5, 76],
      [5.5, 76]
    ];
    for (const [tx, tz] of torchCoords) {
      this._place(this.props.createTorch(tx, getTerrainHeightAt(tx, tz), tz));
    }
  }

  _buildOldCastle() {
    // Eski Kale (merkez: 0, -48, yükselti ~8.5m)
    const cx = 0;
    const cz = -48;
    const baseH = getTerrainHeightAt(cx, cz);

    // Güney kapı kemeri (z = -31, içinden yürünüyor!)
    this._place(this.props.createCastleGatehouse(cx, getTerrainHeightAt(cx, cz + 17), cz + 17));

    // Kapı yan duvarları
    this._place(this.props.createCastleWall(-11.5, baseH, cz + 17, 13, 6.2, 2.0, 0));
    this._place(this.props.createCastleWall(11.5, baseH, cz + 17, 13, 6.2, 2.0, 0));

    // Doğu ve Batı sur duvarları
    this._place(this.props.createCastleWall(-18, baseH, cz, 34, 6.2, 2.0, Math.PI / 2));
    this._place(this.props.createCastleWall(18, baseH, cz, 34, 6.2, 2.0, Math.PI / 2));

    // Kuzey arka duvar (Boss Arenasına geçiş boşluğu bırak!)
    this._place(this.props.createCastleWall(-11, baseH, cz - 17, 14, 6.2, 2.0, 0));
    this._place(this.props.createCastleWall(11, baseH, cz - 17, 14, 6.2, 2.0, 0));

    // 4 Köşe burcu
    const corners = [
      [-18, cz + 17],
      [18, cz + 17],
      [-18, cz - 17],
      [18, cz - 17]
    ];
    for (const [tx, tz] of corners) {
      this._place(this.props.createCastleTower(tx, getTerrainHeightAt(tx, tz), tz, 3.3, 11.0));
    }

    // Kale iç avlu meşaleleri
    const castleTorches = [
      [-4.2, cz + 12],
      [4.2, cz + 12],
      [-4.2, cz - 12],
      [4.2, cz - 12]
    ];
    for (const [tx, tz] of castleTorches) {
      this._place(this.props.createTorch(tx, getTerrainHeightAt(tx, tz), tz));
    }
  }

  _buildBanditCamp() {
    // Haydut Kampı (merkez: 64, 12)
    const cx = 64;
    const cz = 12;

    const tents = [
      { x: cx - 7, z: cz - 5, rot: 0.7 },
      { x: cx + 7, z: cz - 4, rot: -0.8 },
      { x: cx + 5, z: cz + 7, rot: -2.2 }
    ];
    for (const t of tents) {
      this._place(this.props.createBanditTent(t.x, getTerrainHeightAt(t.x, t.z), t.z, t.rot));
    }

    this._place(this.props.createCampfire(cx, getTerrainHeightAt(cx, cz), cz, 6.0, 20));

    // Basit ahşap kazık çit parçaları (batı girişini açık bırak)
    const fenceAngles = [0.2, 0.65, 1.1, -0.45, -0.95, -1.4, 1.9, 2.35];
    for (const ang of fenceAngles) {
      const fx = cx + Math.cos(ang) * 14.5;
      const fz = cz + Math.sin(ang) * 14.5;
      const fy = getTerrainHeightAt(fx, fz);
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 2.3, 0.35),
        this.assets.materials.darkWood
      );
      wall.position.set(fx, fy + 1.05, fz);
      wall.rotation.y = -ang + Math.PI / 2;
      wall.castShadow = true;
      wall.receiveShadow = true;
      this._place(wall);
      this.collision.addCylinder({ x: fx, y: fy, z: fz, radius: 1.2, height: 2.3, blockCamera: true });
    }
  }

  _buildBossArena() {
    // Demir Taht Alanı (merkez: 0, -104)
    const cx = 0;
    const cz = -104;
    const count = 10;
    const radius = 17.5;

    for (let i = 0; i < count; i++) {
      // Güney girişi açık kalsın (i = 2 civarı güney)
      const angle = (i / count) * Math.PI * 2;
      const mx = cx + Math.cos(angle) * radius;
      const mz = cz + Math.sin(angle) * radius;
      if (mz > cz + 13 && Math.abs(mx) < 5.5) continue;

      const my = getTerrainHeightAt(mx, mz);
      this._place(this.props.createMonolith(mx, my, mz, 5.2 + (i % 3) * 1.1, (i % 2 === 0 ? 1 : -1) * 0.06));
    }

    // Giriş meşaleleri
    this._place(this.props.createTorch(-4.2, getTerrainHeightAt(-4.2, -88), -88));
    this._place(this.props.createTorch(4.2, getTerrainHeightAt(4.2, -88), -88));
  }

  _buildForestAndRocks() {
    const rand = createPRNG(8842);

    // 1) Karanlık Koruluk yoğun orman + vadi geneli ağaç dağılımı
    const forestCenter = REGIONS[1].center;
    let placedTrees = 0;
    let attempts = 0;

    while (placedTrees < 155 && attempts < 900) {
      attempts++;
      const inCoreForest = placedTrees < 85;
      let tx;
      let tz;

      if (inCoreForest) {
        const ang = rand() * Math.PI * 2;
        const r = 6 + rand() * 38;
        tx = forestCenter.x + Math.cos(ang) * r;
        tz = forestCenter.z + Math.sin(ang) * r;
      } else {
        tx = (rand() - 0.5) * 225;
        tz = (rand() - 0.5) * 225;
      }

      // Yollara, köye, kaleye, kampa ve arenaya ağaç koyma
      if (getRoadMask(tx, tz) > 0.15) continue;
      if (Math.hypot(tx - 0, tz - 68) < 26) continue; // Köy
      if (Math.hypot(tx - 0, tz + 48) < 28) continue; // Kale
      if (Math.hypot(tx - 0, tz + 104) < 25) continue; // Boss
      if (Math.hypot(tx - 64, tz - 12) < 20) continue; // Kamp

      const ty = getTerrainHeightAt(tx, tz);
      const treeType = rand() > 0.34 ? 'pine' : 'oak';
      const scale = 0.85 + rand() * 0.65;
      this._place(this.props.createTree(tx, ty, tz, treeType, scale, true));
      placedTrees++;
    }

    // 2) Kayalar (yamaçlar, orman içi ve dağ kenarları)
    for (let i = 0; i < 65; i++) {
      const rx = (rand() - 0.5) * 235;
      const rz = (rand() - 0.5) * 235;
      if (getRoadMask(rx, rz) > 0.1) continue;
      if (Math.hypot(rx - 0, rz - 68) < 22) continue;
      if (Math.hypot(rx - 0, rz + 48) < 24) continue;
      if (Math.hypot(rx - 0, rz + 104) < 21) continue;

      const ry = getTerrainHeightAt(rx, rz);
      const radius = 0.9 + rand() * 1.9;
      this._place(this.props.createBoulder(rx, ry, rz, radius, i + 1));
    }
  }

  _buildInteractables() {
    for (const cfg of INTERACTABLES_CONFIG) {
      const y = getTerrainHeightAt(cfg.x, cfg.z);
      if (cfg.type === 'campfire') {
        this._place(this.props.createCampfire(cfg.x, y, cfg.z, 6.2, 22));
      } else if (cfg.type === 'signpost') {
        this._place(this.props.createSignpost(cfg.x, y, cfg.z));
      }

      this.interactables.push({
        ...cfg,
        y
      });
    }
  }

  _buildMerchants() {
    for (const cfg of NPCS_CONFIG) {
      const rig = new CharacterRig(this.assets);
      rig.root.name = `NPC_${cfg.id}`;
      rig.root.position.set(cfg.x, getTerrainHeightAt(cfg.x, cfg.z), cfg.z);
      rig.root.rotation.y = cfg.yaw;
      rig.applyAppearance('peasant', {
        helmet: null,
        chest: 'chest_linen_tunic',
        gloves: null,
        boots: null,
        sword: null,
        shield: null,
        cape: null
      });
      this.scene.add(rig.root);

      const nameCanvas = document.createElement('canvas');
      nameCanvas.width = 320;
      nameCanvas.height = 72;
      const ctx = nameCanvas.getContext('2d');
      ctx.fillStyle = 'rgba(12, 14, 19, 0.82)';
      ctx.fillRect(4, 4, 312, 64);
      ctx.strokeStyle = '#c9a24d';
      ctx.lineWidth = 3;
      ctx.strokeRect(4, 4, 312, 64);
      ctx.fillStyle = '#f0eadc';
      ctx.font = 'bold 27px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cfg.name, 160, 36);
      const nameTexture = new THREE.CanvasTexture(nameCanvas);
      nameTexture.colorSpace = THREE.SRGBColorSpace;
      const nameplate = new THREE.Sprite(new THREE.SpriteMaterial({
        map: nameTexture,
        transparent: true,
        depthWrite: false,
        toneMapped: false
      }));
      nameplate.position.set(cfg.x, rig.root.position.y + 2.5, cfg.z);
      nameplate.scale.set(2.1, 0.47, 1);
      nameplate.renderOrder = 2;
      this.scene.add(nameplate);

      const npc = {
        rig,
        animator: new CharacterAnimator(rig),
        nameplate,
        home: new THREE.Vector2(cfg.x, cfg.z),
        target: new THREE.Vector2(cfg.x, cfg.z),
        timer: 1 + Math.random() * 3
      };
      this.npcs.push(npc);
      this.interactables.push({
        ...cfg,
        type: 'shop',
        title: cfg.name,
        prompt: `[E] ${cfg.name} ile Ticaret`,
        shopkeeper: cfg,
        target: rig.root,
        y: rig.root.position.y
      });
    }
  }

  _buildVillageLife() {
    const wood = this.assets.materials.wood;
    const darkWood = this.assets.materials.darkWood;
    const stone = this.assets.materials.stone;
    const iron = this.assets.materials.iron;
    const straw = new THREE.MeshStandardMaterial({ color: 0xb59a55, roughness: 1 });
    const ember = new THREE.MeshStandardMaterial({ color: 0xe65a1b, emissive: 0xff4c08, emissiveIntensity: 1.2 });
    const addBox = (parent, size, material, x, y, z, rotY = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const buildShed = (x, z, w, d, h, roofMat = this.assets.materials.roof) => {
      const group = new THREE.Group();
      group.position.set(x, getTerrainHeightAt(x, z), z);
      this._place(group);
      addBox(group, [w, 0.35, d], stone, 0, 0.15, 0);
      addBox(group, [w - 0.35, h, 0.22], darkWood, 0, h / 2 + 0.35, -d / 2);
      addBox(group, [0.22, h, d], wood, -w / 2, h / 2 + 0.35, 0);
      addBox(group, [0.22, h, d], wood, w / 2, h / 2 + 0.35, 0);
      addBox(group, [w + 0.5, 0.3, d + 0.5], roofMat, 0, h + 0.55, 0);
      return group;
    };
    const fenceArea = (cx, cz, width, depth) => {
      const group = new THREE.Group();
      group.position.set(cx, getTerrainHeightAt(cx, cz), cz);
      this._place(group);
      for (const side of [-1, 1]) for (let i = 0; i <= 4; i++) {
        const x = side * width / 2;
        const z = -depth / 2 + depth * i / 4;
        addBox(group, [0.16, 1.05, 0.16], darkWood, x, 0.52, z);
      }
      for (const side of [-1, 1]) for (let i = 0; i <= 4; i++) {
        const x = -width / 2 + width * i / 4;
        const z = side * depth / 2;
        addBox(group, [0.16, 1.05, 0.16], darkWood, x, 0.52, z);
      }
      addBox(group, [width, 0.12, 0.12], wood, 0, 0.72, -depth / 2);
      addBox(group, [width, 0.12, 0.12], wood, 0, 0.72, depth / 2);
      addBox(group, [0.12, 0.12, depth], wood, -width / 2, 0.72, 0);
      addBox(group, [0.12, 0.12, depth], wood, width / 2, 0.72, 0);
      return group;
    };

    // Demirci ocağı: taş ocak, parlayan kömür, örs ve silah rafları.
    const forge = buildShed(-17.8, 62.3, 6.2, 5.3, 2.8, this.assets.materials.darkWood);
    addBox(forge, [0.9, 1.05, 0.72], stone, -1.7, 0.62, -1.1);
    addBox(forge, [0.55, 0.5, 0.65], ember, -1.7, 1.4, -1.1);
    addBox(forge, [0.9, 0.38, 0.62], iron, 0.5, 0.88, 0.2);
    addBox(forge, [0.42, 0.75, 0.42], darkWood, 0.5, 0.36, 0.2);
    for (let i = 0; i < 3; i++) addBox(forge, [0.15, 1.7, 0.15], darkWood, 2.2, 0.85, -1.3 + i * 0.75);
    const forgeLight = new THREE.PointLight(0xff7431, 3.3, 10);
    forgeLight.position.set(-19.2, getTerrainHeightAt(-17.8, 62.3) + 2.0, 61.2);
    forgeLight.castShadow = false;
    this.scene.add(forgeLight);
    this.atmosphere.registerFireLight(forgeLight, 3.3);

    // Han mutfağı ve yiyecek tezgâhı.
    const foodStall = this._place(this.props.createMarketStall(11.2, getTerrainHeightAt(11.2, 63), 63, -0.35));
    addBox(foodStall, [0.42, 0.35, 0.42], straw, 0.7, 1.25, 0);
    addBox(foodStall, [0.28, 0.18, 0.28], new THREE.MeshStandardMaterial({ color: 0x9e3321 }), 0, 1.2, 0.08);

    // Tavuk kümesi ve hareketli tavuklar.
    fenceArea(22, 79, 9, 8);
    buildShed(22, 80, 3.1, 2.7, 1.7, this.assets.materials.roof);
    for (let i = 0; i < 4; i++) {
      const x = 19.5 + (i % 2) * 3.1;
      const z = 77.4 + Math.floor(i / 2) * 3.0;
      const animal = new FarmAnimal(this.scene, { x, z, kind: 'chicken', index: i });
      this.animals.push(animal);
      this.interactables.push({ id: `chicken_${i}`, type: 'harvest', title: 'Tavuk', prompt: '[E] Yumurta Topla', x, z, radius: 2.0, target: animal, product: 'food_egg' });
    }

    // Küçük ahır, yemlikler, saman ve inek çayırı.
    fenceArea(31, 84, 12, 10);
    buildShed(31, 84, 5.2, 4.1, 2.7, this.assets.materials.roof);
    for (let i = 0; i < 3; i++) addBox(this.worldGroup, [0.9, 0.55, 0.65], straw, 27 + i * 2.8, getTerrainHeightAt(27 + i * 2.8, 78) + 0.35, 78);
    addBox(this.worldGroup, [1.6, 0.45, 0.7], darkWood, 31, getTerrainHeightAt(31, 80) + 0.85, 80);
    for (let i = 0; i < 2; i++) {
      const x = 29 + i * 4;
      const z = 83 + (i % 2) * 2;
      const animal = new FarmAnimal(this.scene, { x, z, kind: 'cow', index: i });
      this.animals.push(animal);
      this.interactables.push({ id: `cow_${i}`, type: 'harvest', title: 'İnek', prompt: '[E] İneği Sağ', x, z, radius: 2.4, target: animal, product: 'food_milk' });
    }

    // At ahırı ve padok.
    fenceArea(24, 65, 10, 9);
    buildShed(24, 65, 7.0, 5.6, 3.3, this.assets.materials.darkWood);
    this.ownedHorse = new Horse(this.scene, this.collision, { x: 24, z: 66, yaw: Math.PI, color: 0x765039, owned: true });
    this._loadRealHorse(this.ownedHorse);
    this.horses.push(this.ownedHorse);
    this.interactables.push({ id: 'player_horse', type: 'mount', title: 'Oyuncunun Atı', prompt: '[E] Ata Bin', x: 24, z: 66, radius: 3.0, target: this.ownedHorse, horse: this.ownedHorse });
    const whiteHorse = new Horse(this.scene, this.collision, { x: 21, z: 64, yaw: Math.PI, color: 0xeee0c2 });
    const darkHorse = new Horse(this.scene, this.collision, { x: 27, z: 64, yaw: Math.PI, color: 0x4b3831 });
    this._loadRealHorse(whiteHorse);
    this._loadRealHorse(darkHorse);
    this.horses.push(whiteHorse, darkHorse);
  }

  async _loadRealHorse(horse) {
    try {
      const model = await this.assets.tryLoadGLTF('horse_quaternius');
      if (model) horse.useImportedModel(model, this.assets.getAnimations('horse_quaternius'));
    } catch {
      // Keep the current procedural horse if the optional local asset cannot load.
    }
  }

  async _loadRealCottage(placeholder, x, y, z, rotationY, scale) {
    try {
      const model = await this.assets.tryLoadGLTF('house_quaternius');
      if (!model || !placeholder.parent) return;
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const horizontalSize = Math.max(size.x, size.z);
      if (!(horizontalSize > 0.01)) return;
      const fitScale = 7.2 / horizontalSize;
      model.scale.setScalar(fitScale);
      model.position.set(-center.x * fitScale, -bounds.min.y * fitScale, -center.z * fitScale);
      const placement = new THREE.Group();
      placement.name = 'IRONBORN_Quaternius_House1';
      placement.position.set(x, y, z);
      placement.rotation.y = rotationY;
      placement.scale.setScalar(scale);
      placement.add(model);
      this.worldGroup.add(placement);
      placeholder.traverse((object) => object.geometry?.dispose());
      placeholder.removeFromParent();
    } catch {
      // Keep the handcrafted cottage if the optional local asset cannot load.
    }
  }

  resetOwnedHorse(saved = null) {
    if (!this.ownedHorse) return;
    if (this.ownedHorse.isMounted) this.ownedHorse.dismount();
    this.ownedHorse.position.set(saved?.x ?? 24, getTerrainHeightAt(saved?.x ?? 24, saved?.z ?? 66), saved?.z ?? 66);
    this.ownedHorse.rotationY = saved?.yaw ?? Math.PI;
    this.ownedHorse.root.rotation.y = this.ownedHorse.rotationY;
  }

  _buildEnemies() {
    this.enemies = ENEMY_SPAWNS.map((spawn) => new Enemy(this.scene, this.assets, this.collision, spawn, this.audio));
  }

  getNearestInteractable(x, z) {
    let best = null;
    let bestDist = Infinity;
    for (const item of this.interactables) {
      if (item.target?.position) { item.x = item.target.position.x; item.z = item.target.position.z; item.y = item.target.position.y; }
      const d = Math.hypot(x - item.x, z - item.z);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    return best;
  }
}
