import * as THREE from 'three';
import { STARTER_CLASSES } from '../data/classes.js';
import { getItemById } from '../data/items.js';

/**
 * Eklemli 3D orta çağ karakter modeli (kafası, gövdesi, kolları, bacakları, ekipman soketleri).
 * Gerçek GLTF/GLB karakter veya silah dosyaları eklendiğinde soketlere doğrudan takılabilir.
 */
export class CharacterRig {
  constructor(assetManager) {
    this.assets = assetManager;
    this.root = new THREE.Group();
    this.root.name = 'CharacterRig_Root';

    this.joints = {};
    this.sockets = {};
    this.equippedVisuals = {};

    this._buildSkeleton();
  }

  _buildSkeleton() {
    // Pelvis (yerden ~0.94m yukarıda)
    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.94, 0);
    this.root.add(pelvis);

    const spine = new THREE.Group();
    spine.position.set(0, 0.14, 0);
    pelvis.add(spine);

    const chest = new THREE.Group();
    chest.position.set(0, 0.24, 0);
    spine.add(chest);

    const neck = new THREE.Group();
    neck.position.set(0, 0.28, 0);
    chest.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 0.1, 0);
    neck.add(head);

    // Kollar (Three.js sağ/sol karakter uzayı: +X sol omuz, -X sağ omuz veya tam tersi;
    // Karakter +Z yönüne baksın: sağ kol -X, sol kol +X)
    const rightShoulder = new THREE.Group();
    rightShoulder.position.set(-0.25, 0.2, 0);
    chest.add(rightShoulder);

    const rightForearm = new THREE.Group();
    rightForearm.position.set(0, -0.28, 0);
    rightShoulder.add(rightForearm);

    const rightHandSocket = new THREE.Group();
    rightHandSocket.position.set(0, -0.25, 0.04);
    rightForearm.add(rightHandSocket);

    const leftShoulder = new THREE.Group();
    leftShoulder.position.set(0.25, 0.2, 0);
    chest.add(leftShoulder);

    const leftForearm = new THREE.Group();
    leftForearm.position.set(0, -0.28, 0);
    leftShoulder.add(leftForearm);

    const leftHandSocket = new THREE.Group();
    leftHandSocket.position.set(0, -0.24, 0.05);
    leftForearm.add(leftHandSocket);

    // Bacaklar
    const rightHip = new THREE.Group();
    rightHip.position.set(-0.115, -0.02, 0);
    pelvis.add(rightHip);

    const rightShin = new THREE.Group();
    rightShin.position.set(0, -0.44, 0);
    rightHip.add(rightShin);

    const rightFootSocket = new THREE.Group();
    rightFootSocket.position.set(0, -0.4, 0.02);
    rightShin.add(rightFootSocket);

    const leftHip = new THREE.Group();
    leftHip.position.set(0.115, -0.02, 0);
    pelvis.add(leftHip);

    const leftShin = new THREE.Group();
    leftShin.position.set(0, -0.44, 0);
    leftHip.add(leftShin);

    const leftFootSocket = new THREE.Group();
    leftFootSocket.position.set(0, -0.4, 0.02);
    leftShin.add(leftFootSocket);

    // Pelerin soketi (sırt üstü -Z)
    const capeSocket = new THREE.Group();
    capeSocket.position.set(0, 0.25, -0.15);
    chest.add(capeSocket);

    this.joints = {
      pelvis,
      spine,
      chest,
      neck,
      head,
      rightShoulder,
      rightForearm,
      leftShoulder,
      leftForearm,
      rightHip,
      rightShin,
      leftHip,
      leftShin,
      capeSocket
    };

    this.sockets = {
      head,
      chest,
      rightShoulder,
      leftShoulder,
      rightForearm,
      leftForearm,
      rightHand: rightHandSocket,
      leftHand: leftHandSocket,
      rightFoot: rightFootSocket,
      leftFoot: leftFootSocket,
      cape: capeSocket,
      pelvis
    };
  }

  _clearVisualGroup(key) {
    const existing = this.equippedVisuals[key];
    if (existing && existing.parent) {
      existing.parent.remove(existing);
    }
    delete this.equippedVisuals[key];
  }

  _setShadows(group) {
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  /**
   * Sınıf ve kuşanılmış ekipmanlara göre karakterin 3D görünümünü kurar.
   */
  applyAppearance(classId, equippedMap, profileOverride = null) {
    const cls = STARTER_CLASSES[classId] || STARTER_CLASSES.warrior;
    const profile = profileOverride || cls.visualProfile;

    // Eski görselleri temizle
    for (const key of Object.keys(this.equippedVisuals)) {
      this._clearVisualGroup(key);
    }

    const skinMat = new THREE.MeshStandardMaterial({
      color: profile.skinTone,
      roughness: 0.72,
      metalness: 0.02
    });
    const trouserMat = new THREE.MeshStandardMaterial({
      color: profile.trouserColor,
      roughness: 0.88,
      metalness: 0.04
    });
    const tunicMat = new THREE.MeshStandardMaterial({
      color: profile.tunicColor,
      roughness: 0.86,
      metalness: 0.05
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      map: this.assets.textures.leather,
      color: 0x5c3f28,
      roughness: 0.78,
      metalness: 0.08
    });
    const metalMat = new THREE.MeshStandardMaterial({
      map: this.assets.textures.steel,
      color: profile.metalColor,
      roughness: 0.34,
      metalness: 0.85
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      map: this.assets.textures.steel,
      color: 0x3b4048,
      roughness: 0.42,
      metalness: 0.8
    });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: profile.accentColor,
      roughness: 0.82,
      metalness: 0.06,
      side: THREE.DoubleSide
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb68d40,
      roughness: 0.32,
      metalness: 0.88
    });

    const materials = {
      skinMat,
      trouserMat,
      tunicMat,
      leatherMat,
      metalMat,
      darkMetalMat,
      crimsonMat,
      brassMat
    };

    // 1. Temel gövde & bacak anatomisi
    this._buildBaseAnatomy(profile, equippedMap, materials);

    // 2. Kask / Başlık
    this._buildHelmet(getItemById(equippedMap?.helmet), profile, materials);

    // 3. Göğüs zırhı / Tunik & Omuzluklar
    this._buildChestArmor(getItemById(equippedMap?.chest), materials);

    // 4. Eldiven / Kolluk
    this._buildGloves(getItemById(equippedMap?.gloves), materials);

    // 5. Çizme / Dizlik
    this._buildBoots(getItemById(equippedMap?.boots), materials);

    // 6. Kılıç (Sağ el)
    this._buildSword(getItemById(equippedMap?.sword), materials);

    // 7. Kalkan (Sol ön kol)
    this._buildShield(getItemById(equippedMap?.shield), materials);

    // 8. Pelerin
    this._buildCape(getItemById(equippedMap?.cape), materials);

    this._setShadows(this.root);
  }

  _buildBaseAnatomy(profile, equippedMap, m) {
    const chestItem = getItemById(equippedMap?.chest);
    const isHeavy = chestItem?.visualVariant === 'heavy_plate';
    const legMat = isHeavy ? m.darkMetalMat : m.trouserMat;

    // Pelvis kalça
    const pelvisGroup = new THREE.Group();
    const hipMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.18, 10), m.trouserMat);
    hipMesh.scale.set(1.15, 1, 0.82);
    pelvisGroup.add(hipMesh);
    this.sockets.pelvis.add(pelvisGroup);
    this.equippedVisuals.basePelvis = pelvisGroup;

    // Üst ve alt bacaklar
    const createLegPart = (socket, rTop, rBot, len, mat) => {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 10), mat);
      mesh.position.y = -len * 0.5;
      g.add(mesh);
      socket.add(g);
      return g;
    };

    this.equippedVisuals.rThigh = createLegPart(this.joints.rightHip, 0.088, 0.068, 0.44, legMat);
    this.equippedVisuals.lThigh = createLegPart(this.joints.leftHip, 0.088, 0.068, 0.44, legMat);
    this.equippedVisuals.rShin = createLegPart(this.joints.rightShin, 0.066, 0.052, 0.38, legMat);
    this.equippedVisuals.lShin = createLegPart(this.joints.leftShin, 0.066, 0.052, 0.38, legMat);

    // Kollar (üst kol & ön kol)
    const armMat = isHeavy ? m.metalMat : chestItem?.visualVariant === 'light_armor' ? m.tunicMat : m.tunicMat;
    const createArmPart = (socket, rTop, rBot, len, mat) => {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 9), mat);
      mesh.position.y = -len * 0.5;
      g.add(mesh);
      socket.add(g);
      return g;
    };

    this.equippedVisuals.rUpperArm = createArmPart(this.joints.rightShoulder, 0.064, 0.054, 0.28, armMat);
    this.equippedVisuals.lUpperArm = createArmPart(this.joints.leftShoulder, 0.064, 0.054, 0.28, armMat);
    this.equippedVisuals.rForearm = createArmPart(this.joints.rightForearm, 0.052, 0.042, 0.24, m.skinMat);
    this.equippedVisuals.lForearm = createArmPart(this.joints.leftForearm, 0.052, 0.042, 0.24, m.skinMat);

    // Eller
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), m.skinMat);
    this.sockets.rightHand.add(rHand);
    this.equippedVisuals.rHandMesh = rHand;

    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), m.skinMat);
    this.sockets.leftHand.add(lHand);
    this.equippedVisuals.lHandMesh = lHand;

    // Boyun & Kafa
    const headGroup = new THREE.Group();
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.14, 10), m.skinMat);
    neckMesh.position.y = -0.02;
    headGroup.add(neckMesh);

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), m.skinMat);
    cranium.scale.set(0.92, 1.08, 0.98);
    cranium.position.y = 0.11;
    headGroup.add(cranium);

    // Burun çıkıntısı (yönü belli eder)
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 5), m.skinMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.1, 0.115);
    headGroup.add(nose);

    if (profile.hasHair) {
      const hairMat = new THREE.MeshStandardMaterial({ color: profile.hairColor, roughness: 0.92 });
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      hair.scale.set(0.94, 1.08, 1.02);
      hair.position.set(0, 0.12, -0.01);
      headGroup.add(hair);
    }

    this.sockets.head.add(headGroup);
    this.equippedVisuals.baseHead = headGroup;
  }

  _buildHelmet(helmetItem, profile, m) {
    if (!helmetItem) return;

    const g = new THREE.Group();
    if (helmetItem.visualVariant === 'kettle') {
      // Savaşçı açık başlık + zincir boyunluk
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.128, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        m.metalMat
      );
      dome.position.y = 0.12;
      g.add(dome);

      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.185, 0.03, 14), m.darkMetalMat);
      brim.position.y = 0.125;
      g.add(brim);

      const nasal = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.09, 0.025), m.metalMat);
      nasal.position.set(0, 0.095, 0.125);
      g.add(nasal);
    } else if (helmetItem.visualVariant === 'greathelm') {
      // Şövalye kapalı miğferi
      const helmCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.138, 0.25, 14), m.metalMat);
      helmCyl.position.y = 0.12;
      g.add(helmCyl);

      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(0.132, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
        m.metalMat
      );
      crown.position.y = 0.24;
      g.add(crown);

      // Pirinç haç süslemesi ve koyu göz yarığı
      const visorSlit = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.022, 0.03),
        new THREE.MeshBasicMaterial({ color: 0x0b0c10 })
      );
      visorSlit.position.set(0, 0.145, 0.122);
      g.add(visorSlit);

      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.19, 0.015), m.brassMat);
      crossV.position.set(0, 0.125, 0.134);
      g.add(crossV);

      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.015), m.brassMat);
      crossH.position.set(0, 0.12, 0.132);
      g.add(crossH);
    }

    this.sockets.head.add(g);
    this.equippedVisuals.helmet = g;
  }

  _buildChestArmor(chestItem, m) {
    const variant = chestItem?.visualVariant || 'linen';
    const g = new THREE.Group();

    // Ana göğüs gövdesi
    const torsoMat =
      variant === 'heavy_plate' ? m.metalMat : variant === 'light_armor' ? m.leatherMat : m.tunicMat;
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(
        variant === 'heavy_plate' ? 0.225 : 0.205,
        0.175,
        0.44,
        12
      ),
      torsoMat
    );
    torso.scale.set(1.14, 1, 0.78);
    torso.position.y = 0.04;
    g.add(torso);

    // Bel kemeri
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.184, 0.065, 12), m.leatherMat);
    belt.scale.set(1.14, 1, 0.8);
    belt.position.y = -0.13;
    g.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, 0.03), m.brassMat);
    buckle.position.set(0, -0.13, 0.15);
    g.add(buckle);

    // Tunik eteği / Zırh tasset
    const skirtMat = variant === 'heavy_plate' ? m.darkMetalMat : m.tunicMat;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.178, 0.21, 0.2, 12, 1, true), skirtMat);
    skirt.scale.set(1.14, 1, 0.82);
    skirt.position.y = -0.24;
    g.add(skirt);

    if (variant === 'light_armor') {
      // Göğüs çapraz deri kayışı ve hafif metal omuzluk
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.44, 0.31), m.leatherMat);
      strap.rotation.z = 0.55;
      strap.position.y = 0.06;
      g.add(strap);

      for (const side of [-1, 1]) {
        const pauldron = new THREE.Mesh(
          new THREE.SphereGeometry(0.095, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
          m.darkMetalMat
        );
        pauldron.position.set(side * 0.24, 0.22, 0);
        pauldron.rotation.z = -side * 0.35;
        g.add(pauldron);
      }
    } else if (variant === 'heavy_plate') {
      // Kabartmalı göğüs plakası + katmanlı büyük omuzluklar
      const breastplate = new THREE.Mesh(new THREE.SphereGeometry(0.195, 12, 10), m.metalMat);
      breastplate.scale.set(1.08, 1.15, 0.72);
      breastplate.position.set(0, 0.07, 0.045);
      g.add(breastplate);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.28, 0.02), m.brassMat);
      trim.position.set(0, 0.08, 0.185);
      g.add(trim);

      for (const side of [-1, 1]) {
        const pauldronOuter = new THREE.Mesh(
          new THREE.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
          m.metalMat
        );
        pauldronOuter.position.set(side * 0.26, 0.22, 0);
        pauldronOuter.rotation.z = -side * 0.42;
        g.add(pauldronOuter);

        const pauldronRim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 6, 12), m.brassMat);
        pauldronRim.position.set(side * 0.26, 0.19, 0);
        pauldronRim.rotation.x = Math.PI / 2;
        pauldronRim.rotation.y = side * 0.42;
        g.add(pauldronRim);
      }
    }

    this.sockets.chest.add(g);
    this.equippedVisuals.chest = g;
  }

  _buildGloves(glovesItem, m) {
    if (!glovesItem) return;
    const mat = glovesItem.visualVariant === 'steel' ? m.metalMat : m.leatherMat;

    const buildBracer = (socket) => {
      const g = new THREE.Group();
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.18, 9), mat);
      cuff.position.y = -0.15;
      g.add(cuff);
      socket.add(g);
      return g;
    };

    this.equippedVisuals.rGlove = buildBracer(this.sockets.rightForearm);
    this.equippedVisuals.lGlove = buildBracer(this.sockets.leftForearm);
  }

  _buildBoots(bootsItem, m) {
    const variant = bootsItem?.visualVariant || 'worn';
    const mat = variant === 'greaves' ? m.metalMat : m.leatherMat;

    const buildBoot = (socket) => {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.22, 9), mat);
      shaft.position.y = 0.07;
      g.add(shaft);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.07, 0.2), mat);
      foot.position.set(0, -0.025, 0.045);
      g.add(foot);

      socket.add(g);
      return g;
    };

    this.equippedVisuals.rBoot = buildBoot(this.sockets.rightFoot);
    this.equippedVisuals.lBoot = buildBoot(this.sockets.leftFoot);
  }

  _buildSword(swordItem, m) {
    if (!swordItem) return;
    const variant = swordItem.visualVariant || 'simple';
    const g = new THREE.Group();

    const bladeLen = variant === 'legendary' ? 1.08 : variant === 'masterwork' ? 1.0 : variant === 'fine' ? 0.96 : variant === 'steel' ? 0.84 : 0.7;
    const bladeW = variant === 'legendary' ? 0.072 : variant === 'masterwork' ? 0.065 : variant === 'fine' ? 0.058 : 0.048;

    // Kabza
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.021, 0.19, 8), m.leatherMat);
    grip.position.y = 0;
    g.add(grip);

    // Topuz (pommel)
    const pommelMat = ['fine', 'masterwork', 'legendary'].includes(variant) ? m.brassMat : m.darkMetalMat;
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(variant === 'legendary' ? 0.044 : 0.032, 0), pommelMat);
    pommel.position.y = -0.11;
    g.add(pommel);

    // Kabza siperliği (crossguard)
    const guardW = variant === 'legendary' ? 0.3 : variant === 'masterwork' ? 0.26 : variant === 'fine' ? 0.23 : variant === 'steel' ? 0.19 : 0.15;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(guardW, 0.026, 0.034), pommelMat);
    guard.position.y = 0.1;
    g.add(guard);

    // Kılıç namlusu
    const bladeMat = variant === 'simple' ? m.darkMetalMat : m.metalMat;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(bladeW, bladeLen, 0.012), bladeMat);
    blade.position.y = 0.11 + bladeLen * 0.5;
    g.add(blade);

    // Kılıç ucu
    const tip = new THREE.Mesh(new THREE.ConeGeometry(bladeW * 0.65, 0.12, 4), bladeMat);
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 0.11 + bladeLen + 0.06;
    g.add(tip);

    // Elde ileri doğru (+Z) tutuş yönü
    g.rotation.x = Math.PI * 0.44;
    this.sockets.rightHand.add(g);
    this.equippedVisuals.sword = g;
  }

  _buildShield(shieldItem, m) {
    if (!shieldItem) return;
    const g = new THREE.Group();

    if (shieldItem.visualVariant === 'wood' || shieldItem.visualVariant === 'wood_reinforced') {
      // Yuvarlak ahşap kalkan
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.036, 16),
        new THREE.MeshStandardMaterial({
          map: this.assets.textures.wood,
          color: 0x7c5a3b,
          roughness: 0.84
        })
      );
      disc.rotation.z = Math.PI / 2;
      g.add(disc);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 8, 20), m.darkMetalMat);
      rim.rotation.y = Math.PI / 2;
      g.add(rim);

      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), m.metalMat);
      boss.scale.set(0.6, 1, 1);
      boss.position.x = 0.02;
      g.add(boss);

      if (shieldItem.visualVariant === 'wood_reinforced') {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.58, 0.07), m.darkMetalMat);
        strap.position.x = 0.025;
        g.add(strap);
        for (const y of [-0.23, 0.23]) {
          const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), m.brassMat);
          rivet.position.set(0.055, y, 0);
          g.add(rivet);
        }
      }
    } else if (['metal', 'royal', 'legendary'].includes(shieldItem.visualVariant)) {
      // Şövalye üçgen (heater/kite) metal kalkan
      const shape = new THREE.Shape();
      shape.moveTo(-0.24, 0.32);
      shape.lineTo(0.24, 0.32);
      shape.lineTo(0.22, -0.02);
      shape.lineTo(0, -0.4);
      shape.lineTo(-0.22, -0.02);
      shape.closePath();

      const shieldGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.032,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 2
      });
      shieldGeo.rotateY(Math.PI / 2);

      const plate = new THREE.Mesh(shieldGeo, m.metalMat);
      g.add(plate);

      // Bordo hanedan arması
      const crestMat = shieldItem.visualVariant === 'legendary' ? m.brassMat : m.crimsonMat;
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.015, shieldItem.visualVariant === 'legendary' ? 0.42 : 0.36, 0.14), crestMat);
      crest.position.set(0.038, 0.02, 0);
      g.add(crest);
      if (shieldItem.visualVariant === 'royal' || shieldItem.visualVariant === 'legendary') {
        const badge = new THREE.Mesh(new THREE.OctahedronGeometry(shieldItem.visualVariant === 'legendary' ? 0.095 : 0.075), m.brassMat);
        badge.position.set(0.065, 0.12, 0);
        g.add(badge);
      }
    }

    // Sol ön kolun dışına tak
    g.position.set(0.07, -0.14, 0.04);
    g.rotation.y = -0.2;
    this.sockets.leftForearm.add(g);
    this.equippedVisuals.shield = g;
  }

  _buildCape(capeItem, m) {
    if (!capeItem) return;
    const g = new THREE.Group();

    const geo = new THREE.PlaneGeometry(0.52, 1.08, 4, 8);
    // Üst kenarı soket merkezine taşı
    geo.translate(0, -0.54, 0);

    const mesh = new THREE.Mesh(geo, m.crimsonMat);
    mesh.rotation.x = 0.12;
    g.add(mesh);

    // Omuz bağlantı tokaları
    for (const side of [-0.19, 0.19]) {
      const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), m.brassMat);
      clasp.position.set(side, 0, 0.02);
      g.add(clasp);
    }

    this.sockets.cape.add(g);
    this.equippedVisuals.cape = g;
  }
}
