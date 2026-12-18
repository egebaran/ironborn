import * as THREE from 'three';
import { clamp, damp } from '../utils/math.js';
import { getTerrainHeightAt } from '../world/TerrainHeight.js';

/**
 * Üçüncü şahıs omuz-üstü takip kamerası.
 * - Pointer Lock ve sürükleme ile yörünge kontrolü
 * - Duvar / taş / ağaç / arazi içine girmeyi önleyen ışın süpürmeli çarpışma koruması
 * - Ana menü sinematik dönüşü ve karakter seçme önizleme modu desteği
 */
export class CameraController {
  constructor(camera, collisionWorld) {
    this.camera = camera;
    this.collision = collisionWorld;

    this.yaw = Math.PI; // Başlangıçta karakterin arkasından kuzeye bak
    this.pitch = 0.24; // Hafif aşağı eğim (orta çağ aksiyon RPG açısı)
    this.targetDistance = 4.6;
    this.currentDistance = 4.6;

    this.minDistance = 2.4;
    this.maxDistance = 7.4;
    this.minPitch = -0.38;
    this.maxPitch = 1.12;

    this.pivot = new THREE.Vector3();
    this.lookTarget = new THREE.Vector3();
    this._rayDir = new THREE.Vector3();
    this._desiredPos = new THREE.Vector3();

    this.baseFov = 58;
    this.sprintFov = 64;
    this.shakeTime = 0;
    this.shakeDuration = 0;
    this.shakeStrength = 0;
    this.shakePhase = 0;
  }

  triggerShake(duration = 0.22, strength = 0.1) {
    this.shakeDuration = Math.max(this.shakeDuration, duration);
    this.shakeTime = this.shakeDuration;
    this.shakeStrength = Math.max(this.shakeStrength, strength);
  }

  snapBehind(yaw) {
    // Karakter +Z yönüne bakıyorsa, arkadaki kamera +yaw + PI (yani -sin(yaw), -cos(yaw) tarafı)
    this.yaw = yaw + Math.PI;
    this.pitch = 0.24;
    this.currentDistance = this.targetDistance;
  }

  updateGameplay(dt, player, input, settings) {
    const sens = 0.0023 * (settings.mouseSensitivity ?? 1.0);
    const invertSign = settings.invertY ? -1 : 1;

    const { dx, dy } = input.consumeLookDelta();
    this.yaw -= dx * sens;
    this.pitch = clamp(this.pitch + dy * sens * invertSign, this.minPitch, this.maxPitch);

    const wheel = input.consumeWheelDelta();
    if (wheel !== 0) {
      this.targetDistance = clamp(
        this.targetDistance + wheel * 0.45,
        this.minDistance,
        this.maxDistance
      );
    }

    // Omuz üstü hafif sağa kaydırmalı takip noktası (karakter görüşü kapatmasın)
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const shoulderOffset = 0.34;

    const targetPivotX = player.position.x + rightX * shoulderOffset;
    const targetPivotY = player.position.y + (player.mountedHorse ? 2.05 : 1.48);
    const targetPivotZ = player.position.z + rightZ * shoulderOffset;

    this.pivot.x = damp(this.pivot.x, targetPivotX, 20, dt);
    this.pivot.y = damp(this.pivot.y, targetPivotY, 18, dt);
    this.pivot.z = damp(this.pivot.z, targetPivotZ, 20, dt);

    // İstenen kamera yönü
    const cosPitch = Math.cos(this.pitch);
    this._rayDir
      .set(
        Math.sin(this.yaw) * cosPitch,
        Math.sin(this.pitch),
        Math.cos(this.yaw) * cosPitch
      )
      .normalize();

    // Duvar & arazi içi kamera engelleme (anti-clipping)
    const safeDist = this._computeSafeDistance(this.pivot, this._rayDir, this.targetDistance);
    const distRate = safeDist < this.currentDistance ? 28 : 8;
    this.currentDistance = damp(this.currentDistance, safeDist, distRate, dt);

    this._desiredPos.copy(this.pivot).addScaledVector(this._rayDir, this.currentDistance);

    // Arazi alt sınır güvencesi
    const minGroundY = getTerrainHeightAt(this._desiredPos.x, this._desiredPos.z) + 0.42;
    if (this._desiredPos.y < minGroundY) {
      this._desiredPos.y = minGroundY;
    }

    this.camera.position.copy(this._desiredPos);

    // Bakış noktası karakterin biraz ilerisi
    this.lookTarget.set(
      this.pivot.x - Math.sin(this.yaw) * 1.1,
      this.pivot.y + 0.06,
      this.pivot.z - Math.cos(this.yaw) * 1.1
    );
    this.camera.lookAt(this.lookTarget);

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      this.shakePhase += dt * 58;
      const fade = this.shakeDuration > 0 ? this.shakeTime / this.shakeDuration : 0;
      const strength = this.shakeStrength * fade;
      this.camera.position.x += Math.sin(this.shakePhase) * strength;
      this.camera.position.y += Math.cos(this.shakePhase * 0.82) * strength * 0.62;
      this.camera.lookAt(this.lookTarget);
      if (this.shakeTime === 0) {
        this.shakeDuration = 0;
        this.shakeStrength = 0;
      }
    }

    // Koşuda dinamik FOV genişlemesi
    const targetFov = player.isRunning && player.currentSpeed > (player.mountedHorse ? 6 : 4.5) ? this.sprintFov : this.baseFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  _computeSafeDistance(origin, dir, desiredDist) {
    // 1) Statik duvarlar, evler, kuleler, ağaçlar
    const hitDist = this.collision.intersectCameraRay(origin, dir, desiredDist + 0.35);
    let safe = Math.min(desiredDist, Math.max(0.85, hitDist - 0.38));

    // 2) Arazi yükseltisi boyunca ışın örneklemesi
    const samples = 8;
    for (let i = 1; i <= samples; i++) {
      const d = (safe * i) / samples;
      const sx = origin.x + dir.x * d;
      const sy = origin.y + dir.y * d;
      const sz = origin.z + dir.z * d;
      const groundY = getTerrainHeightAt(sx, sz) + 0.38;
      if (sy < groundY) {
        safe = Math.max(0.85, d - 0.25);
        break;
      }
    }

    return safe;
  }

  updateMenuOrbit(elapsed) {
    // Külova Köyü ve kuzeydeki Eski Kale siluetini gösteren sinematik menü kamerası
    const angle = elapsed * 0.09;
    const cx = Math.sin(angle) * 26;
    const cz = 54 + Math.cos(angle) * 18;
    const cy = getTerrainHeightAt(cx, cz) + 9.5;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(0, 4.5, 16);
  }

  updateCharacterSelectPreview(player, elapsed) {
    // Seçili karakteri ekranın sağ yarısında (~%68 X) konumlandırarak sol panelle çakışmayı önle
    const px = player.position.x;
    const py = player.position.y;
    const pz = player.position.z;
    const yaw = player.rotationY;

    const narrow = this.camera.aspect < 1.38;
    const camDist = narrow ? 3.85 : 3.25;
    const sway = Math.sin(elapsed * 0.55) * 0.12;
    const camAngle = yaw + sway;

    const camX = px + Math.sin(camAngle) * camDist;
    const camZ = pz + Math.cos(camAngle) * camDist;
    this.camera.position.set(camX, py + 1.42, camZ);

    // Kameranın bakış yönüne göre ekran-sol vektörü: (-cos(camAngle), 0, sin(camAngle))
    // Hedefi ekran-sola kaydırınca karakter ekranın sağına yerleşir.
    const leftShift = narrow ? 0.92 : 0.72;
    const lookX = px - Math.cos(camAngle) * leftShift;
    const lookZ = pz + Math.sin(camAngle) * leftShift;
    this.camera.lookAt(lookX, py + 1.06, lookZ);
  }
}
