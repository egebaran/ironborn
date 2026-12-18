import * as THREE from 'three';

/**
 * Orta çağ yapıları, ağaçlar, kayalar, kaleler ve etkileşimli dünya nesneleri üreticisi.
 * Her yapı basit renkli küp yerine mimari detaylar (kirişler, çatılar, mazgallar, taş dokular) içerir.
 */
export class PropsFactory {
  constructor(assetManager, atmosphere, collisionWorld) {
    this.assets = assetManager;
    this.atmosphere = atmosphere;
    this.collision = collisionWorld;

    this.pineLeafMat = new THREE.MeshStandardMaterial({
      color: 0x1f3322,
      roughness: 0.9,
      metalness: 0.02
    });
    this.oakLeafMat = new THREE.MeshStandardMaterial({
      color: 0x334728,
      roughness: 0.9,
      metalness: 0.02
    });
    this.barkMat = new THREE.MeshStandardMaterial({
      map: this.assets.textures.wood,
      color: 0x5c4738,
      roughness: 0.94,
      metalness: 0.02
    });
    this.tentMat = new THREE.MeshStandardMaterial({
      color: 0x6f614d,
      roughness: 0.92,
      side: THREE.DoubleSide
    });
    this.windowGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffb86b,
      emissive: 0xd97d29,
      emissiveIntensity: 0.9,
      roughness: 0.4
    });
  }

  /**
   * Ahşap kirişli, kiremit çatılı ve taş bacalı orta çağ köy evi.
   */
  createMedievalCottage(x, y, z, rotationY = 0, scale = 1.0) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotationY;
    group.scale.setScalar(scale);

    const w = 6.2;
    const h = 3.4;
    const d = 5.0;

    // Taş temel kaide
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.35, 0.7, d + 0.35),
      this.assets.materials.stone
    );
    plinth.position.y = 0.25;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    // Ana sıvalı gövde
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.assets.materials.plaster);
    body.position.y = 0.55 + h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Köşe ve yatay ahşap kirişler (Tudor / Orta çağ mimarisi)
    const beamOffsets = [
      [-w * 0.5, 0, -d * 0.5],
      [w * 0.5, 0, -d * 0.5],
      [-w * 0.5, 0, d * 0.5],
      [w * 0.5, 0, d * 0.5]
    ];
    for (const [bx, , bz] of beamOffsets) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, h + 0.1, 0.26),
        this.assets.materials.darkWood
      );
      post.position.set(bx, 0.55 + h * 0.5, bz);
      post.castShadow = true;
      group.add(post);
    }

    const crossBeamF = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.12, 0.22, 0.18),
      this.assets.materials.darkWood
    );
    crossBeamF.position.set(0, 2.35, d * 0.5 + 0.02);
    group.add(crossBeamF);

    const crossBeamB = crossBeamF.clone();
    crossBeamB.position.z = -d * 0.5 - 0.02;
    group.add(crossBeamB);

    // Eğik üçgen prizma çatı (2 eğik kanat)
    const roofSlopeW = w + 1.0;
    const roofPitch = 0.72;
    const halfSpan = d * 0.65;

    const leftRoof = new THREE.Mesh(
      new THREE.BoxGeometry(roofSlopeW, 0.22, halfSpan * 1.15),
      this.assets.materials.roof
    );
    leftRoof.position.set(0, 0.55 + h + 0.95, -d * 0.26);
    leftRoof.rotation.x = -roofPitch;
    leftRoof.castShadow = true;
    leftRoof.receiveShadow = true;
    group.add(leftRoof);

    const rightRoof = new THREE.Mesh(
      new THREE.BoxGeometry(roofSlopeW, 0.22, halfSpan * 1.15),
      this.assets.materials.roof
    );
    rightRoof.position.set(0, 0.55 + h + 0.95, d * 0.26);
    rightRoof.rotation.x = roofPitch;
    rightRoof.castShadow = true;
    rightRoof.receiveShadow = true;
    group.add(rightRoof);

    // Üçgen alınlıklar (sol & sağ)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-d * 0.5, 0);
    gableShape.lineTo(d * 0.5, 0);
    gableShape.lineTo(0, 2.15);
    gableShape.closePath();

    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.2, bevelEnabled: false });
    gableGeo.rotateY(Math.PI / 2);

    const gableL = new THREE.Mesh(gableGeo, this.assets.materials.plaster);
    gableL.position.set(-w * 0.5, 0.55 + h, 0);
    gableL.castShadow = true;
    group.add(gableL);

    const gableR = gableL.clone();
    gableR.position.x = w * 0.5 - 0.2;
    group.add(gableR);

    // Taş baca
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 3.3, 0.85),
      this.assets.materials.darkStone
    );
    chimney.position.set(-w * 0.28, 0.55 + h + 1.35, -d * 0.16);
    chimney.castShadow = true;
    group.add(chimney);

    // Ahşap kapı ve sıcak ışıklı pencereler
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.05, 0.18),
      this.assets.materials.wood
    );
    door.position.set(0, 1.45, d * 0.5 + 0.04);
    group.add(door);

    const winGeo = new THREE.BoxGeometry(0.75, 0.75, 0.12);
    const winPositions = [
      [-1.7, 2.2, d * 0.5 + 0.04],
      [1.7, 2.2, d * 0.5 + 0.04],
      [0, 2.2, -d * 0.5 - 0.04]
    ];
    for (const [wx, wy, wz] of winPositions) {
      const win = new THREE.Mesh(winGeo, this.windowGlowMat);
      win.position.set(wx, wy, wz);
      group.add(win);
    }

    // Yaklaşık eksen hizalı çarpışma kutusu
    const cos = Math.abs(Math.cos(rotationY));
    const sin = Math.abs(Math.sin(rotationY));
    const boundW = (w * cos + d * sin) * scale;
    const boundD = (w * sin + d * cos) * scale;

    this.collision.addBox({
      x,
      y: y - 1,
      z,
      width: boundW + 0.2,
      height: (h + 3.0) * scale,
      depth: boundD + 0.2,
      walkableTop: false,
      blockCamera: true
    });

    return group;
  }

  /**
   * Köy kuyusu (taş gövde + ahşap çatı).
   */
  createWell(x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.35, 1.05, 12),
      this.assets.materials.stone
    );
    base.position.y = 0.52;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x1b2c38, roughness: 0.15, metalness: 0.4 })
    );
    water.position.y = 0.88;
    group.add(water);

    for (const px of [-1.05, 1.05]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 2.2, 0.16),
        this.assets.materials.darkWood
      );
      post.position.set(px, 1.8, 0);
      post.castShadow = true;
      group.add(post);
    }

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(1.65, 1.15, 4),
      this.assets.materials.roof
    );
    roof.position.y = 3.25;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);

    this.collision.addCylinder({ x, y, z, radius: 1.4, height: 3.5, blockCamera: true });
    return group;
  }

  /**
   * Pazar ve yiyecek tezgâhı; dünya NPC etkileşimleri tarafından kullanılır.
   */
  createMarketStall(x, y, z, rotationY = 0) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotationY;

    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.95, 1.4),
      this.assets.materials.wood
    );
    counter.position.y = 0.48;
    counter.castShadow = true;
    counter.receiveShadow = true;
    group.add(counter);

    for (const px of [-1.55, 1.55]) {
      for (const pz of [-0.6, 0.6]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 2.5, 0.14),
          this.assets.materials.darkWood
        );
        post.position.set(px, 1.25, pz);
        post.castShadow = true;
        group.add(post);
      }
    }

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.12, 2.0),
      this.assets.materials.bannerCrimson
    );
    awning.position.set(0, 2.48, 0.15);
    awning.rotation.x = 0.2;
    awning.castShadow = true;
    group.add(awning);

    // Yan fıçı
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.34, 0.85, 10),
      this.assets.materials.darkWood
    );
    barrel.position.set(2.1, 0.42, 0.2);
    barrel.castShadow = true;
    group.add(barrel);

    const cos = Math.abs(Math.cos(rotationY));
    const sin = Math.abs(Math.sin(rotationY));
    this.collision.addBox({
      x,
      y,
      z,
      width: 3.5 * cos + 1.5 * sin,
      height: 2.6,
      depth: 3.5 * sin + 1.5 * cos,
      blockCamera: false
    });

    return group;
  }

  /**
   * Çok katmanlı çam veya meşe ağacı.
   */
  createTree(x, y, z, type = 'pine', scale = 1.0, addCollider = true) {
    const group = new THREE.Group();
    group.position.set(x, y - 0.15, z);
    group.scale.setScalar(scale);

    if (type === 'pine') {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.42, 4.2, 8),
        this.barkMat
      );
      trunk.position.y = 2.1;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);

      const tiers = [
        { r: 2.35, h: 3.2, py: 4.1 },
        { r: 1.9, h: 2.9, py: 5.7 },
        { r: 1.35, h: 2.5, py: 7.2 }
      ];
      for (const tier of tiers) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(tier.r, tier.h, 8),
          this.pineLeafMat
        );
        cone.position.y = tier.py;
        cone.castShadow = true;
        cone.receiveShadow = true;
        group.add(cone);
      }
    } else {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.56, 3.6, 8),
        this.barkMat
      );
      trunk.position.y = 1.8;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);

      const clusters = [
        [0, 4.6, 0, 2.2],
        [-1.1, 4.0, 0.7, 1.55],
        [1.15, 4.1, -0.6, 1.6],
        [0.3, 5.4, 0.6, 1.45]
      ];
      for (const [cx, cy, cz, cr] of clusters) {
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), this.oakLeafMat);
        crown.position.set(cx, cy, cz);
        crown.castShadow = true;
        crown.receiveShadow = true;
        group.add(crown);
      }
    }

    if (addCollider) {
      this.collision.addCylinder({
        x,
        y: y - 0.5,
        z,
        radius: 0.5 * scale,
        height: 4.5 * scale,
        blockCamera: true
      });
    }

    return group;
  }

  /**
   * Doğal yontulmamış orta çağ kayası.
   */
  createBoulder(x, y, z, radius = 1.6, seed = 1) {
    const geo = new THREE.DodecahedronGeometry(radius, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = 0.84 + 0.28 * Math.sin(vx * 1.9 + seed) * Math.cos(vz * 2.1 - seed);
      pos.setXYZ(i, vx * n, vy * 0.75 * n, vz * n);
    }
    geo.computeVertexNormals();

    const rock = new THREE.Mesh(geo, this.assets.materials.darkStone);
    rock.position.set(x, y + radius * 0.35, z);
    rock.rotation.y = seed * 1.3;
    rock.castShadow = true;
    rock.receiveShadow = true;

    this.collision.addCylinder({
      x,
      y: y - 0.5,
      z,
      radius: radius * 0.82,
      height: radius * 1.5,
      blockCamera: true
    });

    return rock;
  }

  /**
   * Mazgallı kale duvarı segmenti (merkezinden geçen eksene göre).
   */
  createCastleWall(x, y, z, length, height = 6.2, thickness = 2.0, rotateY = 0) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotateY;

    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(length, height, thickness),
      this.assets.materials.stone
    );
    wall.position.y = height * 0.5;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    // Mazgal dişleri (crenellations)
    const merlonCount = Math.max(2, Math.floor(length / 2.2));
    const step = length / merlonCount;
    for (let i = 0; i < merlonCount; i++) {
      const mx = -length * 0.5 + step * (i + 0.5);
      for (const mz of [-thickness * 0.38, thickness * 0.38]) {
        const merlon = new THREE.Mesh(
          new THREE.BoxGeometry(step * 0.55, 0.95, 0.45),
          this.assets.materials.darkStone
        );
        merlon.position.set(mx, height + 0.45, mz);
        merlon.castShadow = true;
        group.add(merlon);
      }
    }

    const isRotated90 = Math.abs(Math.sin(rotateY)) > 0.7;
    this.collision.addBox({
      x,
      y: y - 1,
      z,
      width: isRotated90 ? thickness : length,
      height: height + 1.5,
      depth: isRotated90 ? length : thickness,
      blockCamera: true
    });

    return group;
  }

  /**
   * Konik çatılı taş kale burcu (kule).
   */
  createCastleTower(x, y, z, radius = 3.2, height = 10.5) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.94, radius * 1.04, height, 14),
      this.assets.materials.stone
    );
    shaft.position.y = height * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    const parapet = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.08, radius * 1.02, 1.1, 14),
      this.assets.materials.darkStone
    );
    parapet.position.y = height + 0.3;
    parapet.castShadow = true;
    group.add(parapet);

    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 1.18, 4.4, 14),
      this.assets.materials.roof
    );
    spire.position.y = height + 2.9;
    spire.castShadow = true;
    group.add(spire);

    this.collision.addCylinder({
      x,
      y: y - 1,
      z,
      radius: radius * 1.02,
      height: height + 2,
      blockCamera: true
    });

    return group;
  }

  /**
   * İçinden yürünebilen kemerli Kale Kapısı (Gatehouse).
   */
  createCastleGatehouse(x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const pillarW = 2.6;
    const pillarH = 7.0;
    const pillarD = 3.2;
    const passageHalf = 2.8;

    for (const side of [-1, 1]) {
      const px = side * (passageHalf + pillarW * 0.5);
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(pillarW, pillarH, pillarD),
        this.assets.materials.stone
      );
      pillar.position.set(px, pillarH * 0.5, 0);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      group.add(pillar);

      this.collision.addBox({
        x: x + px,
        y: y - 1,
        z,
        width: pillarW,
        height: pillarH + 2,
        depth: pillarD,
        blockCamera: true
      });
    }

    // Üst geçit köprüsü (yeterince yüksek: 4.5m -> oyuncu altından rahatça yürür)
    const archTop = new THREE.Mesh(
      new THREE.BoxGeometry(passageHalf * 2 + pillarW * 2, 2.4, pillarD),
      this.assets.materials.darkStone
    );
    archTop.position.set(0, 5.8, 0);
    archTop.castShadow = true;
    archTop.receiveShadow = true;
    group.add(archTop);

    this.collision.addBox({
      x,
      y: y + 4.6,
      z,
      width: passageHalf * 2 + pillarW * 2,
      height: 2.8,
      depth: pillarD,
      blockCamera: true
    });

    // Bordo sancaklar
    for (const side of [-1, 1]) {
      const banner = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 2.8),
        this.assets.materials.bannerCrimson
      );
      banner.position.set(side * (passageHalf + pillarW * 0.5), 4.2, pillarD * 0.5 + 0.08);
      group.add(banner);
    }

    return group;
  }

  /**
   * Işıklı ve titreyen alevli kamp ateşi / sığınak ocağı.
   */
  createCampfire(x, y, z, lightIntensity = 5.5, distance = 18) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    // Çevre taşları
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.26, 0),
        this.assets.materials.darkStone
      );
      stone.position.set(Math.cos(a) * 0.72, 0.12, Math.sin(a) * 0.72);
      stone.castShadow = true;
      group.add(stone);
    }

    // Çapraz odunlar
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 1.1, 6),
        this.assets.materials.darkWood
      );
      log.position.set(0, 0.16, 0);
      log.rotation.z = Math.PI / 2 - 0.28;
      log.rotation.y = (i * Math.PI) / 3;
      group.add(log);
    }

    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xff8c2a,
      transparent: true,
      opacity: 0.9
    });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 7), flameMat);
    flame.position.y = 0.55;
    group.add(flame);

    const pointLight = new THREE.PointLight(0xff7e26, lightIntensity, distance, 1.6);
    pointLight.position.set(0, 1.2, 0);
    group.add(pointLight);

    this.atmosphere.registerFireLight(pointLight, lightIntensity, flame);
    this.collision.addCylinder({ x, y, z, radius: 0.75, height: 1.0, blockCamera: false });

    return group;
  }

  /**
   * Duvar veya zemin meşalesi.
   */
  createTorch(x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6),
      this.assets.materials.darkWood
    );
    pole.position.y = 1.1;
    pole.castShadow = true;
    group.add(pole);

    const basket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.1, 0.25, 6),
      this.assets.materials.iron
    );
    basket.position.y = 2.2;
    group.add(basket);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.48, 6),
      new THREE.MeshBasicMaterial({ color: 0xff9a33 })
    );
    flame.position.y = 2.48;
    group.add(flame);

    const light = new THREE.PointLight(0xff8430, 4.2, 16, 1.6);
    light.position.set(0, 2.6, 0);
    group.add(light);
    this.atmosphere.registerFireLight(light, 4.2, flame);

    return group;
  }

  /**
   * Haydut kampı çadırı.
   */
  createBanditTent(x, y, z, rotationY = 0) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotationY;

    const tentGeo = new THREE.ConeGeometry(2.4, 2.7, 4);
    const tent = new THREE.Mesh(tentGeo, this.tentMat);
    tent.position.y = 1.35;
    tent.rotation.y = Math.PI / 4;
    tent.castShadow = true;
    tent.receiveShadow = true;
    group.add(tent);

    this.collision.addCylinder({ x, y, z, radius: 1.75, height: 2.5, blockCamera: true });
    return group;
  }

  /**
   * Yön tabelası (etkileşimli).
   */
  createSignpost(x, y, z) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 2.3, 7),
      this.assets.materials.darkWood
    );
    post.position.y = 1.15;
    post.castShadow = true;
    group.add(post);

    const board1 = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.28, 0.08),
      this.assets.materials.wood
    );
    board1.position.set(0.28, 2.0, 0);
    board1.rotation.y = 0.25;
    board1.castShadow = true;
    group.add(board1);

    const board2 = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.26, 0.08),
      this.assets.materials.wood
    );
    board2.position.set(-0.26, 1.64, 0.05);
    board2.rotation.y = -0.35;
    board2.castShadow = true;
    group.add(board2);

    this.collision.addCylinder({ x, y, z, radius: 0.25, height: 2.3, blockCamera: false });
    return group;
  }

  /**
   * Boss arenası için kadim taş dikilitaş.
   */
  createMonolith(x, y, z, height = 5.4, lean = 0.08) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.95, height, 6),
      this.assets.materials.darkStone
    );
    mesh.position.set(x, y + height * 0.45, z);
    mesh.rotation.z = lean;
    mesh.rotation.y = x * 0.4;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    this.collision.addCylinder({ x, y, z, radius: 0.9, height, blockCamera: true });
    return mesh;
  }
}
