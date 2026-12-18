import { REGIONS, ROAD_SEGMENTS, WORLD_CONFIG } from '../data/worldConfig.js';
import { clamp, distanceToSegment2D, fbm2D, lerp, smoothstep } from '../utils/math.js';

/**
 * Verilen (x, z) noktasının en yakın yola olan mesafesini ve yol ağırlığını [0..1] hesaplar.
 */
export function getRoadMask(x, z) {
  let maxMask = 0;
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const seg = ROAD_SEGMENTS[i];
    const d = distanceToSegment2D(x, z, seg.ax, seg.az, seg.bx, seg.bz);
    const halfW = seg.width * 0.5;
    const mask = 1 - smoothstep(halfW * 0.55, halfW * 1.45, d);
    if (mask > maxMask) maxMask = mask;
  }
  return maxMask;
}

/**
 * Verilen (x, z) koordinatında dünya arazi yüksekliğini (metre) döner.
 * Köy ve kale platolarını düzleştirir, yollara yürünebilir eğim verir, harita sınırında dağ sırtı oluşturur.
 */
export function getTerrainHeightAt(x, z) {
  // Temel doğal tepeler
  const broad = (fbm2D(x * 0.011, z * 0.011, 4, 711) - 0.5) * 7.5;
  const detail = (fbm2D(x * 0.045, z * 0.045, 3, 919) - 0.5) * 1.4;
  let height = 1.4 + broad + detail;

  // Bölge bazlı yükseklik profilleri
  // 1) Külova Köyü (0, 68) - düz ve sıcak vadi zemini
  const village = REGIONS[0];
  const dVillage = Math.hypot(x - village.center.x, z - village.center.z);
  const wVillage = 1 - smoothstep(18, 36, dVillage);
  height = lerp(height, 1.2, wVillage * 0.92);

  // 2) Karanlık Koruluk (-56, 6) - hafif dalgalı orman zemini
  const forest = REGIONS[1];
  const dForest = Math.hypot(x - forest.center.x, z - forest.center.z);
  const wForest = 1 - smoothstep(22, 46, dForest);
  height = lerp(height, 2.2 + detail * 0.9, wForest * 0.55);

  // 3) Haydut Kampı (64, 12) - hafif yükseltilmiş açıklık
  const camp = REGIONS[2];
  const dCamp = Math.hypot(x - camp.center.x, z - camp.center.z);
  const wCamp = 1 - smoothstep(13, 27, dCamp);
  height = lerp(height, 2.8, wCamp * 0.9);

  // 4) Eski Kale (0, -48) - yüksek taş hisar platosu + güneyden yürünür rampa
  const castle = REGIONS[3];
  const dCastle = Math.hypot(x - castle.center.x, z - castle.center.z);
  const wCastle = 1 - smoothstep(21, 38, dCastle);
  height = lerp(height, 8.5, wCastle * 0.96);

  // Kale güney yaklaşım rampası (x ~ [-7..7], z ~ [0..-32])
  if (z <= 8 && z >= -36) {
    const rampX = 1 - smoothstep(3.5, 11.5, Math.abs(x));
    const rampT = smoothstep(4, -30, z);
    const rampHeight = lerp(1.6, 8.5, rampT);
    height = lerp(height, rampHeight, rampX * 0.92);
  }

  // 5) Demir Taht Alanı / Boss Arenası (0, -104)
  const boss = REGIONS[4];
  const dBoss = Math.hypot(x - boss.center.x, z - boss.center.z);
  const wBoss = 1 - smoothstep(18, 32, dBoss);
  height = lerp(height, 10.5, wBoss * 0.96);

  // Kaleden Boss Arenasına kuzey geçidi
  if (z <= -58 && z >= -98) {
    const bridgeX = 1 - smoothstep(3.5, 10.0, Math.abs(x));
    const bridgeT = smoothstep(-60, -90, z);
    const bridgeH = lerp(8.5, 10.5, bridgeT);
    height = lerp(height, bridgeH, bridgeX * 0.92);
  }

  // Yol üzeri mikro engebeleri yumuşat
  const roadMask = getRoadMask(x, z);
  if (roadMask > 0.01) {
    const smoothTarget = height - detail * 0.65;
    height = lerp(height, smoothTarget, roadMask * 0.85);
  }

  // Dünya sınırlarında doğal dağ duvarları
  const radial = Math.max(Math.abs(x), Math.abs(z));
  const rimStart = WORLD_CONFIG.playableHalfSize - 10;
  const rimEnd = WORLD_CONFIG.halfSize;
  if (radial > rimStart) {
    const rimT = smoothstep(rimStart, rimEnd, radial);
    const ridgeNoise = fbm2D(x * 0.04, z * 0.04, 3, 555) * 10;
    height += rimT * rimT * (18 + ridgeNoise);
  }

  return height;
}

/**
 * Arazinin (x, z) noktasındaki yaklaşık eğim normalini hesaplar.
 */
export function getTerrainSlope(x, z) {
  const eps = 0.75;
  const hL = getTerrainHeightAt(x - eps, z);
  const hR = getTerrainHeightAt(x + eps, z);
  const hD = getTerrainHeightAt(x, z - eps);
  const hU = getTerrainHeightAt(x, z + eps);

  const dx = (hR - hL) / (2 * eps);
  const dz = (hU - hD) / (2 * eps);
  return clamp(Math.hypot(dx, dz), 0, 5);
}

/**
 * Oyuncunun hangi adlandırılmış bölgede olduğunu döner.
 */
export function getRegionAt(x, z) {
  let best = null;
  let bestDist = Infinity;

  for (const region of REGIONS) {
    const d = Math.hypot(x - region.center.x, z - region.center.z);
    if (d <= region.radius && d < bestDist) {
      best = region;
      bestDist = d;
    }
  }

  return best || {
    id: 'wilderness',
    name: 'Vahşi Sınır Toprakları',
    subtitle: 'Açık Vadi'
  };
}
