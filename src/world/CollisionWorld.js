import { clamp } from '../utils/math.js';

/**
 * Statik dünya engelleri (duvarlar, evler, kuleler, ağaç gövdeleri, kayalar) için çarpışma yöneticisi.
 * Hem oyuncu hareketi (wall sliding) hem de kamera duvar içi engelleme (anti-clipping) tarafından kullanılır.
 */
export class CollisionWorld {
  constructor() {
    this.boxes = []; // { minX, maxX, minY, maxY, minZ, maxZ, walkableTop?: boolean, blockCamera?: boolean }
    this.cylinders = []; // { x, z, minY, maxY, radius, blockCamera?: boolean }
  }

  addBox({ x, y, z, width, height, depth, walkableTop = false, blockCamera = true }) {
    this.boxes.push({
      minX: x - width * 0.5,
      maxX: x + width * 0.5,
      minY: y,
      maxY: y + height,
      minZ: z - depth * 0.5,
      maxZ: z + depth * 0.5,
      walkableTop,
      blockCamera
    });
  }

  addCylinder({ x, y, z, radius, height, blockCamera = true }) {
    this.cylinders.push({
      x,
      z,
      minY: y,
      maxY: y + height,
      radius,
      blockCamera
    });
  }

  /**
   * Oyuncunun (x, y, z) silindirini tüm kutu ve silindirlere göre çözer;
   * ayrıca üzerinde yürünebilen taş platform/merdiven varsa zemin desteğini döner.
   */
  resolvePlayerMovement(x, y, z, radius = 0.45, playerHeight = 1.8) {
    let outX = x;
    let outZ = z;
    let supportY = -Infinity;

    // 1) AABB kutular
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];

      // Oyuncunun ayakları kutunun üstüne basabiliyorsa ve yatayda içindeyse yürünebilir taban say
      const withinXZ =
        outX + radius > b.minX &&
        outX - radius < b.maxX &&
        outZ + radius > b.minZ &&
        outZ - radius < b.maxZ;

      if (b.walkableTop && withinXZ && y >= b.maxY - 0.55) {
        if (b.maxY > supportY) supportY = b.maxY;
        continue;
      }

      // Dikey çakışma yoksa yatay çarpışma yapma
      if (y + playerHeight <= b.minY + 0.05 || y >= b.maxY - 0.15) {
        continue;
      }

      const closestX = clamp(outX, b.minX, b.maxX);
      const closestZ = clamp(outZ, b.minZ, b.maxZ);
      const dx = outX - closestX;
      const dz = outZ - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          outX += (dx / dist) * push;
          outZ += (dz / dist) * push;
        } else {
          // Merkez kutunun içine düştüyse en yakın kenara it
          const penLeft = Math.abs(outX - b.minX);
          const penRight = Math.abs(b.maxX - outX);
          const penBack = Math.abs(outZ - b.minZ);
          const penFront = Math.abs(b.maxZ - outZ);
          const minPen = Math.min(penLeft, penRight, penBack, penFront);

          if (minPen === penLeft) outX = b.minX - radius;
          else if (minPen === penRight) outX = b.maxX + radius;
          else if (minPen === penBack) outZ = b.minZ - radius;
          else outZ = b.maxZ + radius;
        }
      }
    }

    // 2) Silindir engeller (ağaç gövdeleri, kuleler, kayalar)
    for (let i = 0; i < this.cylinders.length; i++) {
      const c = this.cylinders[i];
      if (y + playerHeight <= c.minY + 0.05 || y >= c.maxY - 0.1) {
        continue;
      }

      const dx = outX - c.x;
      const dz = outZ - c.z;
      const minDist = radius + c.radius;
      const distSq = dx * dx + dz * dz;

      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = minDist - dist;
        outX += (dx / dist) * push;
        outZ += (dz / dist) * push;
      }
    }

    return { x: outX, z: outZ, supportY };
  }

  /**
   * Kamera için ışın çarpışma testi (origin -> dir yönünde maxDist içinde en yakın engel mesafesini döner).
   */
  intersectCameraRay(origin, dir, maxDist) {
    let closest = maxDist;

    // AABB Slab kesişimi
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (!b.blockCamera) continue;

      const t = this._rayIntersectsAABB(origin, dir, b);
      if (t !== null && t > 0.05 && t < closest) {
        closest = t;
      }
    }

    // Silindir (XZ çemberi + Y aralığı) kesişimi
    for (let i = 0; i < this.cylinders.length; i++) {
      const c = this.cylinders[i];
      if (!c.blockCamera) continue;

      const t = this._rayIntersectsCylinder(origin, dir, c);
      if (t !== null && t > 0.05 && t < closest) {
        closest = t;
      }
    }

    return closest;
  }

  _rayIntersectsAABB(origin, dir, box) {
    let tmin = -Infinity;
    let tmax = Infinity;

    const axes = [
      [origin.x, dir.x, box.minX, box.maxX],
      [origin.y, dir.y, box.minY, box.maxY],
      [origin.z, dir.z, box.minZ, box.maxZ]
    ];

    for (let i = 0; i < 3; i++) {
      const [o, d, minB, maxB] = axes[i];
      if (Math.abs(d) < 1e-7) {
        if (o < minB || o > maxB) return null;
      } else {
        let t1 = (minB - o) / d;
        let t2 = (maxB - o) / d;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return null;
      }
    }

    if (tmax < 0) return null;
    return tmin >= 0 ? tmin : tmax;
  }

  _rayIntersectsCylinder(origin, dir, cyl) {
    const ox = origin.x - cyl.x;
    const oz = origin.z - cyl.z;
    const a = dir.x * dir.x + dir.z * dir.z;
    if (a < 1e-7) return null;

    const b = 2 * (ox * dir.x + oz * dir.z);
    const c = ox * ox + oz * oz - cyl.radius * cyl.radius;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;

    const sqrtD = Math.sqrt(disc);
    const t1 = (-b - sqrtD) / (2 * a);
    const t2 = (-b + sqrtD) / (2 * a);

    const candidates = [t1, t2];
    for (const t of candidates) {
      if (t > 0.05) {
        const hitY = origin.y + dir.y * t;
        if (hitY >= cyl.minY && hitY <= cyl.maxY) {
          return t;
        }
      }
    }
    return null;
  }
}
