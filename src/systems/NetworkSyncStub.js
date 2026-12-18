export const NETWORK_MESSAGE_TYPES = {
  AUTH_PROFILE: 'auth:profile',
  WORLD_JOIN: 'world:join',
  PLAYER_STATE_SYNC: 'player:state',
  COMBAT_ACTION: 'combat:attack',
  FRIEND_INVITE: 'friend:invite'
};

const SESSION_KEY = 'ironborn.multiplayer.session.v1';

function getSavedSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; }
}

export class NetworkSync {
  constructor(eventBus, { url = null } = {}) {
    this.eventBus = eventBus;
    this.mode = 'offline_singleplayer';
    this.connected = false;
    this.playerId = null;
    this.playerName = 'Gezgin';
    this.roomCode = null;
    this.ownerId = null;
    this.players = [];
    this.url = url || this._defaultUrl();
    this.socket = null;
    this._manualClose = false;
    this._retryTimer = null;
    this._retryDelay = 700;
    this._connectPromise = null;
    this._resumePending = false;
    this._resumeWaiters = [];
  }

  _defaultUrl() {
    const protocol = globalThis.location?.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = globalThis.location?.host || '127.0.0.1:5173';
    return `${protocol}//${host}/ws`;
  }

  serializeLocalPlayerSnapshot(playerState) {
    return {
      classId: playerState.classId,
      position: { ...playerState.position },
      rotationY: playerState.rotationY,
      speed: playerState.speed || 0,
      isRunning: Boolean(playerState.isRunning),
      isGrounded: Boolean(playerState.isGrounded),
      isGuarding: Boolean(playerState.isGuarding),
      isAttacking: Boolean(playerState.isAttacking),
      isMounted: Boolean(playerState.isMounted),
      equipped: {
        helmet: playerState.equipped?.helmet || null,
        chest: playerState.equipped?.chest || null,
        gloves: playerState.equipped?.gloves || null,
        boots: playerState.equipped?.boots || null,
        sword: playerState.equipped?.sword || null,
        shield: playerState.equipped?.shield || null,
        cape: playerState.equipped?.cape || null
      }
    };
  }

  async connect() {
    this._manualClose = false;
    if (this.connected && this.socket?.readyState === WebSocket.OPEN) return { ok: true };
    if (this._connectPromise) return this._connectPromise;
    this._connectPromise = new Promise((resolve, reject) => {
      let settled = false;
      let timer;
      const socket = new WebSocket(this.url);
      this.socket = socket;
      socket.addEventListener('open', () => {
        clearTimeout(timer);
        this.connected = true;
        this.mode = 'online';
        this._retryDelay = 700;
        const session = getSavedSession();
        if (session?.roomCode && session?.resumeToken) {
          this._resumePending = true;
          this.playerName = session.name || this.playerName;
          this._send({ type: 'session:resume', code: session.roomCode, token: session.resumeToken });
        }
        this.eventBus?.emit('network:status', { connected: true });
        settled = true;
        resolve({ ok: true });
      });
      socket.addEventListener('message', (event) => this._handleMessage(event.data));
      socket.addEventListener('error', () => {
        this.eventBus?.emit('network:status', { connected: false, reason: 'server-unavailable' });
        if (!settled) {
          clearTimeout(timer);
          settled = true;
          reject(new Error('server-unavailable'));
        }
      });
      socket.addEventListener('close', () => {
        this.connected = false;
        this.mode = 'offline_singleplayer';
        this.eventBus?.emit('network:status', { connected: false });
        if (!settled) {
          clearTimeout(timer);
          settled = true;
          reject(new Error('connection-closed'));
        }
        if (!this._manualClose && getSavedSession()?.roomCode) this._scheduleReconnect();
      });
      timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        socket.close();
        reject(new Error('connection-timeout'));
      }, 5_000);
    }).finally(() => { this._connectPromise = null; });
    return this._connectPromise;
  }

  async createRoom(name) {
    this.playerName = this._cleanName(name);
    await this._ensureConnected();
    this._send({ type: 'room:create', name: this.playerName });
  }

  async joinRoom(code, name) {
    this.playerName = this._cleanName(name);
    await this._ensureConnected();
    this._send({ type: 'room:join', code: String(code || '').trim().toUpperCase(), name: this.playerName });
  }

  async _ensureConnected() {
    if (!this.connected || this.socket?.readyState !== WebSocket.OPEN) await this.connect();
    if (this._resumePending) {
      await new Promise((resolve) => {
        const timeout = setTimeout(resolve, 900);
        this._resumeWaiters.push(() => { clearTimeout(timeout); resolve(); });
      });
    }
    // Leave a restored room before carrying out an explicit create/join action.
    if (this.playerId) this._send({ type: 'room:leave' });
  }

  startRoom() { this._send({ type: 'room:start' }); }
  sendSnapshot(snapshot) { this._send({ type: 'player:state', state: snapshot }); }
  sendAttack(attackId) { this._send({ type: 'combat:attack', attackId }); }

  leaveRoom() {
    this._send({ type: 'room:leave' });
    this._manualClose = true;
    clearTimeout(this._retryTimer);
    try { sessionStorage.removeItem(SESSION_KEY); } catch {}
    this.roomCode = null;
    this.playerId = null;
    this.players = [];
    this.socket?.close(1000, 'Left room');
  }

  _send(payload) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(payload));
  }

  _handleMessage(data) {
    let message;
    try { message = JSON.parse(data); } catch { return; }
    switch (message.type) {
      case 'room:joined': {
        this._settleResume();
        this.roomCode = message.roomCode;
        this.playerId = message.playerId;
        this.ownerId = message.ownerId;
        try { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ roomCode: this.roomCode, resumeToken: message.resumeToken, name: this.playerName })); } catch {}
        this.eventBus?.emit('network:joined', message);
        break;
      }
      case 'room:lobby':
        this.roomCode = message.roomCode;
        this.ownerId = message.ownerId;
        this.players = message.players || [];
        this.eventBus?.emit('network:lobby', message);
        break;
      case 'room:started': this.eventBus?.emit('network:started', message); break;
      case 'player:snapshot': this.eventBus?.emit('network:playerSnapshot', message); break;
      case 'player:action': this.eventBus?.emit('network:playerAction', message); break;
      case 'combat:impact': this.eventBus?.emit('network:combatImpact', message); break;
      case 'combat:miss': this.eventBus?.emit('network:combatMiss', message); break;
      case 'player:respawn': this.eventBus?.emit('network:respawn', message); break;
      case 'room:left': this.roomCode = null; this.playerId = null; this.players = []; this.eventBus?.emit('network:left'); break;
      case 'server:error':
        if (this._resumePending && message.reason === 'resume-expired') this._settleResume();
        this.eventBus?.emit('network:error', message);
        break;
      default: break;
    }
  }

  _scheduleReconnect() {
    if (this._retryTimer || this._manualClose) return;
    this.eventBus?.emit('network:status', { connected: false, reconnecting: true });
    this._retryTimer = setTimeout(async () => {
      this._retryTimer = null;
      try { await this.connect(); } catch { this._retryDelay = Math.min(this._retryDelay * 1.7, 8_000); this._scheduleReconnect(); }
    }, this._retryDelay);
  }

  _settleResume() {
    this._resumePending = false;
    for (const resolve of this._resumeWaiters.splice(0)) resolve();
  }

  _cleanName(name) {
    const clean = String(name || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 18);
    return clean || 'Gezgin';
  }
}

// Kept as an alias for any existing integrations that still import the old class name.
export class NetworkSyncStub extends NetworkSync {}
