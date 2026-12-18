import { REGIONS, ROAD_SEGMENTS, WORLD_CONFIG } from '../data/worldConfig.js';

/**
 * Sağ üst HUD için canlı orta çağ mini harita çizicisi.
 */
export class Minimap {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.size = 164;
    this.canvas.width = this.size;
    this.canvas.height = this.size;
  }

  _worldToMap(wx, wz) {
    const half = WORLD_CONFIG.halfSize;
    const x = ((wx + half) / (half * 2)) * this.size;
    const y = ((wz + half) / (half * 2)) * this.size;
    return [x, y];
  }

  render(playerPos, cameraYaw, discoveredRegions = []) {
    const ctx = this.ctx;
    const s = this.size;

    // Arka plan koyu parşömen/demir
    ctx.fillStyle = '#0e1116';
    ctx.fillRect(0, 0, s, s);

    // Bölge halkaları
    for (const region of REGIONS) {
      const [rx, ry] = this._worldToMap(region.center.x, region.center.z);
      const rPx = (region.radius / WORLD_CONFIG.size) * s;
      const discovered = discoveredRegions.includes(region.id);

      ctx.beginPath();
      ctx.arc(rx, ry, rPx, 0, Math.PI * 2);
      ctx.fillStyle = discovered ? 'rgba(180, 165, 130, 0.12)' : 'rgba(90, 96, 110, 0.06)';
      ctx.fill();
      ctx.strokeStyle = discovered ? region.color : 'rgba(130, 136, 148, 0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Yollar
    ctx.strokeStyle = '#6c5f4e';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (const seg of ROAD_SEGMENTS) {
      const [ax, ay] = this._worldToMap(seg.ax, seg.az);
      const [bx, by] = this._worldToMap(seg.bx, seg.bz);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }

    // Bölge merkez işaretleri
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.textAlign = 'center';
    for (const region of REGIONS) {
      const [rx, ry] = this._worldToMap(region.center.x, region.center.z);
      ctx.fillStyle = region.color;
      ctx.beginPath();
      ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Kuzey göstergesi
    ctx.fillStyle = '#c9a24d';
    ctx.font = 'bold 10px Cinzel, serif';
    ctx.fillText('K', s / 2, 11);

    // Oyuncu yön konisi & oku
    const [px, py] = this._worldToMap(playerPos.x, playerPos.z);
    // Kamera bakış yönü (-sin(yaw), -cos(yaw)) haritada (dx, dy)
    const lookAngle = Math.atan2(-Math.sin(cameraYaw), -Math.cos(cameraYaw));

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-lookAngle + Math.PI / 2);

    // Bakış konisi
    ctx.fillStyle = 'rgba(201, 162, 77, 0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 16, -0.45, 0.45);
    ctx.closePath();
    ctx.fill();

    // Oyuncu oku
    ctx.fillStyle = '#f2ede4';
    ctx.strokeStyle = '#7e1c25';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -3.8);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, 3.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
