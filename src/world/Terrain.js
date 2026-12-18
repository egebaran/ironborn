import * as THREE from 'three';
import { REGIONS, WORLD_CONFIG } from '../data/worldConfig.js';
import { fbm2D, lerp, smoothstep } from '../utils/math.js';
import { getRoadMask, getTerrainHeightAt, getTerrainSlope } from './TerrainHeight.js';

/**
 * 3D yükseklik haritası tabanlı orta çağ vadi arazisi ve biyom/yol vertex boyaması.
 */
export class Terrain {
  constructor(assetManager) {
    this.assetManager = assetManager;
    this.mesh = null;
    this.build();
  }

  build() {
    const size = WORLD_CONFIG.size;
    const segments = 176;
    const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
    geometry.rotateX(-Math.PI / 2);

    const pos = geometry.attributes.position;
    const count = pos.count;
    const colors = new Float32Array(count * 3);

    const grassCol = new THREE.Color(0x415032);
    const forestCol = new THREE.Color(0x2b3926);
    const roadCol = new THREE.Color(0x635545);
    const cobbleCol = new THREE.Color(0x575a60);
    const rockCol = new THREE.Color(0x4a4d54);
    const ashCol = new THREE.Color(0x3a3536);
    const workColor = new THREE.Color();

    const forestCenter = REGIONS[1].center;
    const castleCenter = REGIONS[3].center;
    const bossCenter = REGIONS[4].center;
    const villageCenter = REGIONS[0].center;

    for (let i = 0; i < count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeightAt(x, z);
      pos.setY(i, y);

      const slope = getTerrainSlope(x, z);
      const roadMask = getRoadMask(x, z);
      const n = fbm2D(x * 0.08, z * 0.08, 2, 333);

      // Temel çimen rengi
      workColor.copy(grassCol).offsetHSL(0, (n - 0.5) * 0.08, (n - 0.5) * 0.06);

      // Orman zemini yosunlu koyu yeşil
      const dForest = Math.hypot(x - forestCenter.x, z - forestCenter.z);
      const wForest = 1 - smoothstep(18, 44, dForest);
      workColor.lerp(forestCol, wForest * 0.78);

      // Köy meydanı sıcak toprak/taş karışımı
      const dVillage = Math.hypot(x - villageCenter.x, z - villageCenter.z);
      const wVillage = 1 - smoothstep(8, 20, dVillage);
      workColor.lerp(roadCol, wVillage * 0.45);

      // Kale avlusu taş döşeme
      const dCastle = Math.hypot(x - castleCenter.x, z - castleCenter.z);
      const wCastle = 1 - smoothstep(14, 24, dCastle);
      workColor.lerp(cobbleCol, wCastle * 0.85);

      // Boss arenası koyu kül & taş
      const dBoss = Math.hypot(x - bossCenter.x, z - bossCenter.z);
      const wBoss = 1 - smoothstep(12, 22, dBoss);
      workColor.lerp(ashCol, wBoss * 0.88);

      // Yol boyaması
      if (roadMask > 0.01) {
        const pathTarget = z < -18 ? cobbleCol : roadCol;
        workColor.lerp(pathTarget, roadMask * 0.88);
      }

      // Dik yamaçlar ve dış dağlık alan kaya rengi
      const rockMask = smoothstep(0.45, 0.95, slope);
      if (rockMask > 0.01) {
        workColor.lerp(rockCol, lerp(0, 0.92, rockMask));
      }

      colors[i * 3] = workColor.r;
      colors[i * 3 + 1] = workColor.g;
      colors[i * 3 + 2] = workColor.b;
    }

    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      map: this.assetManager.textures.grass,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.03
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.receiveShadow = true;
    this.mesh.name = 'IRONBORN_Terrain';
  }
}
