/**
 * Kare hızı (delta time) ve gündüz/gece döngüsü zaman yöneticisi.
 * timeOfDay: [0, 1) -> 0.0 gece yarısı, 0.25 şafak, 0.50 öğle, 0.75 gün batımı.
 */
export class TimeManager {
  constructor() {
    this.delta = 0;
    this.elapsed = 0;
    this.timeOfDay = 0.66; // Sinematik altın-karanlık ikindi başlangıcı
    this.dayDurationSeconds = 420; // 7 dakikada tam gün döngüsü
    this.dayNightSpeed = 1.0;
    this.paused = false;
    this._lastTimeMs = null;
  }

  setDayNightSpeed(speed) {
    this.dayNightSpeed = Math.max(0, speed);
  }

  setTimeOfDay(normalized) {
    this.timeOfDay = ((normalized % 1) + 1) % 1;
  }

  getTimeLabel() {
    const t = this.timeOfDay;
    if (t >= 0.22 && t < 0.34) return 'Şafak';
    if (t >= 0.34 && t < 0.62) return 'Gündüz';
    if (t >= 0.62 && t < 0.78) return 'Alacakaranlık';
    return 'Gece';
  }

  getFormattedClock() {
    const totalMinutes = Math.floor(this.timeOfDay * 24 * 60);
    const hours = Math.floor(totalMinutes / 60) % 24;
    const mins = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  tick(nowMs) {
    if (this._lastTimeMs === null) {
      this._lastTimeMs = nowMs;
      this.delta = 0.016;
      return this.delta;
    }

    const rawDt = (nowMs - this._lastTimeMs) / 1000;
    this._lastTimeMs = nowMs;

    // Sekme değiştirme sıçramalarını engelle
    this.delta = Math.min(Math.max(rawDt, 0.0001), 0.05);

    if (!this.paused) {
      this.elapsed += this.delta;
      if (this.dayNightSpeed > 0) {
        this.timeOfDay = (this.timeOfDay + (this.delta * this.dayNightSpeed) / this.dayDurationSeconds) % 1;
      }
    }

    return this.delta;
  }
}
