/**
 * Sistemler arası gevşek bağlı iletişim için EventBus.
 * İleride multiplayer ağ senkronizasyonu ve savaş olayları bu hat üzerinden bağlanabilir.
 */
export class EventBus {
  constructor() {
    this._listeners = new Map();
  }

  on(eventName, handler) {
    if (!this._listeners.has(eventName)) {
      this._listeners.set(eventName, new Set());
    }
    this._listeners.get(eventName).add(handler);
    return () => this.off(eventName, handler);
  }

  off(eventName, handler) {
    const set = this._listeners.get(eventName);
    if (set) {
      set.delete(handler);
    }
  }

  emit(eventName, payload) {
    const set = this._listeners.get(eventName);
    if (!set) return;
    for (const handler of set) {
      handler(payload);
    }
  }
}
