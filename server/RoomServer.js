import { randomBytes, randomUUID } from 'node:crypto';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const VALID_CLASSES = new Set(['peasant', 'warrior', 'knight']);
const VALID_EQUIPMENT = new Set([
  'sword_simple', 'sword_bandit', 'sword_steel', 'sword_fine', 'sword_ironborn_king', 'sword_legendary',
  'shield_wood', 'shield_reinforced_wood', 'shield_metal', 'shield_royal_steel', 'shield_legendary',
  'helmet_iron_kettle', 'helmet_knight_great', 'chest_linen_tunic', 'chest_light_armor', 'chest_chainmail',
  'chest_heavy_plate', 'chest_warlord_plate', 'gloves_leather_bracers', 'gloves_steel_gauntlets',
  'boots_leather_worn', 'boots_reinforced', 'boots_steel_greaves', 'cape_traveler', 'cape_crimson', null
]);

function sanitizeName(value) {
  const clean = String(value || 'Gezgin').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 18);
  return clean || 'Gezgin';
}

function safeSend(socket, payload) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(payload));
}

function makeCode() {
  const bytes = randomBytes(6);
  return Array.from(bytes, (byte) => ROOM_ALPHABET[byte % ROOM_ALPHABET.length]).join('');
}

export class RoomServer {
  constructor({ maxPlayers = 4, reconnectGraceMs = 15_000, roomTtlMs = 5 * 60_000 } = {}) {
    this.maxPlayers = maxPlayers;
    this.reconnectGraceMs = reconnectGraceMs;
    this.roomTtlMs = roomTtlMs;
    this.rooms = new Map();
    this.connections = new Set();
    this.cleanupTimer = setInterval(() => this.cleanup(), 5_000);
    this.cleanupTimer.unref?.();
  }

  attach(socket) {
    const connection = { socket, roomCode: null, playerId: null, messageWindowAt: Date.now(), messageCount: 0 };
    this.connections.add(connection);
    socket.on('message', (data) => this._onMessage(connection, data));
    socket.on('close', () => this._onClose(connection));
    socket.on('error', () => this._onClose(connection));
    safeSend(socket, { type: 'server:ready', protocol: 1 });
  }

  _onMessage(connection, data) {
    if (data.length > 8_192) return connection.socket.close(1009, 'Message too large');
    const now = Date.now();
    if (now - connection.messageWindowAt > 1_000) {
      connection.messageWindowAt = now;
      connection.messageCount = 0;
    }
    connection.messageCount += 1;
    if (connection.messageCount > 40) return connection.socket.close(1008, 'Rate limit');

    let message;
    try { message = JSON.parse(data.toString()); } catch { return this._error(connection, 'invalid-message'); }
    if (!message || typeof message.type !== 'string') return this._error(connection, 'invalid-message');

    switch (message.type) {
      case 'room:create': return this._createRoom(connection, message);
      case 'room:join': return this._joinRoom(connection, message);
      case 'session:resume': return this._resume(connection, message);
      case 'room:start': return this._startRoom(connection);
      case 'player:state': return this._updateState(connection, message.state);
      case 'combat:attack': return this._queueAttack(connection, message.attackId);
      case 'room:leave': return this._leaveRoom(connection);
      default: return this._error(connection, 'unknown-message');
    }
  }

  _createRoom(connection, message) {
    if (connection.playerId) return this._error(connection, 'already-in-room');
    let code;
    do { code = makeCode(); } while (this.rooms.has(code));
    const room = { code, ownerId: null, players: new Map(), started: false, spawns: [], createdAt: Date.now() };
    this.rooms.set(code, room);
    this._addPlayer(connection, room, message.name);
  }

  _joinRoom(connection, message) {
    if (connection.playerId) return this._error(connection, 'already-in-room');
    const code = String(message.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const room = this.rooms.get(code);
    if (!room) return this._error(connection, 'room-not-found');
    if (room.started) return this._error(connection, 'room-already-started');
    if (room.players.size >= this.maxPlayers) return this._error(connection, 'room-full');
    this._addPlayer(connection, room, message.name);
  }

  _addPlayer(connection, room, name, playerId = randomUUID(), resumeToken = randomBytes(24).toString('base64url')) {
    const player = {
      id: playerId,
      name: sanitizeName(name),
      resumeToken,
      socket: connection.socket,
      disconnectedAt: null,
      state: null,
      hp: 100,
      maxHp: 100,
      lastStateAt: Date.now(),
      lastAttackAt: 0
    };
    room.players.set(playerId, player);
    if (!room.ownerId) room.ownerId = playerId;
    connection.roomCode = room.code;
    connection.playerId = playerId;
    safeSend(connection.socket, {
      type: 'room:joined',
      roomCode: room.code,
      playerId,
      resumeToken,
      ownerId: room.ownerId,
      started: room.started
    });
    this._broadcastLobby(room);
  }

  _resume(connection, message) {
    if (connection.playerId) return this._error(connection, 'already-in-room');
    const room = this.rooms.get(String(message.code || '').toUpperCase());
    const player = room && Array.from(room.players.values()).find((candidate) => candidate.resumeToken === message.token);
    if (!player || !player.disconnectedAt || Date.now() - player.disconnectedAt > this.reconnectGraceMs) {
      return this._error(connection, 'resume-expired');
    }
    player.socket?.close(4001, 'Session resumed elsewhere');
    player.socket = connection.socket;
    player.disconnectedAt = null;
    connection.roomCode = room.code;
    connection.playerId = player.id;
    safeSend(connection.socket, {
      type: 'room:joined',
      roomCode: room.code,
      playerId: player.id,
      resumeToken: player.resumeToken,
      ownerId: room.ownerId,
      started: room.started,
      resumed: true
    });
    this._broadcastLobby(room);
    if (room.started) safeSend(connection.socket, { type: 'room:started', roomCode: room.code, spawns: room.spawns });
    for (const other of room.players.values()) if (other.state) this._send(connection.socket, { type: 'player:snapshot', playerId: other.id, name: other.name, hp: other.hp, maxHp: other.maxHp, state: other.state });
  }

  _startRoom(connection) {
    const room = this._roomFor(connection);
    if (!room) return this._error(connection, 'not-in-room');
    if (room.ownerId !== connection.playerId) return this._error(connection, 'host-only');
    if (room.started) return this._error(connection, 'already-started');
    room.started = true;
    const players = Array.from(room.players.values()).filter((player) => player.socket);
    room.spawns = players.map((player, index) => ({ playerId: player.id, x: (index - (players.length - 1) / 2) * 1.6, z: 68 }));
    this._broadcast(room, { type: 'room:started', roomCode: room.code, spawns: room.spawns });
    this._broadcastLobby(room);
  }

  _updateState(connection, state) {
    const room = this._roomFor(connection);
    const player = room?.players.get(connection.playerId);
    if (!room || !player || !room.started || !state || typeof state !== 'object') return;
    const pos = state.position;
    const values = [pos?.x, pos?.y, pos?.z, state.rotationY, state.speed];
    if (!values.every(Number.isFinite)) return;
    if (Math.abs(pos.x) > 150 || Math.abs(pos.z) > 150 || pos.y < -5 || pos.y > 100) return;
    const now = Date.now();
    const dt = Math.min(1, Math.max(0.05, (now - player.lastStateAt) / 1_000));
    if (player.state) {
      const dx = pos.x - player.state.position.x;
      const dz = pos.z - player.state.position.z;
      if (Math.hypot(dx, dz) > 1.2 + 16 * dt) return;
    }
    player.lastStateAt = now;
    const classId = VALID_CLASSES.has(state.classId) ? state.classId : 'warrior';
    if (!player.state) {
      player.maxHp = ({ peasant: 100, warrior: 150, knight: 200 })[classId];
      player.hp = player.maxHp;
    }
    const equipped = state.equipped && typeof state.equipped === 'object' ? state.equipped : {};
    player.state = {
      position: { x: pos.x, y: pos.y, z: pos.z },
      rotationY: ((state.rotationY % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2),
      speed: Math.max(0, Math.min(12, state.speed)),
      isRunning: Boolean(state.isRunning),
      isGrounded: Boolean(state.isGrounded),
      isGuarding: Boolean(state.isGuarding),
      isAttacking: Boolean(state.isAttacking),
      isMounted: Boolean(state.isMounted),
      classId,
      equipped: {
        helmet: VALID_EQUIPMENT.has(equipped.helmet) ? equipped.helmet : null,
        chest: VALID_EQUIPMENT.has(equipped.chest) ? equipped.chest : null,
        gloves: VALID_EQUIPMENT.has(equipped.gloves) ? equipped.gloves : null,
        boots: VALID_EQUIPMENT.has(equipped.boots) ? equipped.boots : null,
        sword: VALID_EQUIPMENT.has(equipped.sword) ? equipped.sword : null,
        shield: VALID_EQUIPMENT.has(equipped.shield) ? equipped.shield : null,
        cape: VALID_EQUIPMENT.has(equipped.cape) ? equipped.cape : null
      }
    };
    this._broadcast(room, { type: 'player:snapshot', playerId: player.id, name: player.name, hp: player.hp, maxHp: player.maxHp, state: player.state }, player.id);
  }

  _queueAttack(connection, attackId) {
    const room = this._roomFor(connection);
    const attacker = room?.players.get(connection.playerId);
    if (!room?.started || !attacker?.state || attacker.state.isMounted) return;
    const now = Date.now();
    if (now - attacker.lastAttackAt < 560) return;
    attacker.lastAttackAt = now;
    const safeAttackId = [1, 2, 3].includes(Number(attackId)) ? Number(attackId) : 1;
    this._broadcast(room, { type: 'player:action', playerId: attacker.id, action: 'attack', attackId: safeAttackId });
    setTimeout(() => this._resolveAttack(room.code, attacker.id, safeAttackId), 280).unref?.();
  }

  _resolveAttack(roomCode, attackerId, attackId) {
    const room = this.rooms.get(roomCode);
    const attacker = room?.players.get(attackerId);
    if (!room?.started || !attacker?.state) return;
    const { position, rotationY } = attacker.state;
    let target = null;
    let bestDistance = 3.0;
    for (const other of room.players.values()) {
      if (other.id === attacker.id || !other.socket || !other.state || other.hp <= 0) continue;
      const dx = other.state.position.x - position.x;
      const dz = other.state.position.z - position.z;
      const distance = Math.hypot(dx, dz);
      const facing = (Math.sin(rotationY) * dx + Math.cos(rotationY) * dz) / (distance || 1);
      if (distance <= bestDistance && facing > 0.12 && Math.abs(other.state.position.y - position.y) < 1.8) {
        target = other;
        bestDistance = distance;
      }
    }
    if (!target) return this._broadcast(room, { type: 'combat:miss', attackerId, attackId });

    const towardX = position.x - target.state.position.x;
    const towardZ = position.z - target.state.position.z;
    const targetFacing = (Math.sin(target.state.rotationY) * towardX + Math.cos(target.state.rotationY) * towardZ) / (Math.hypot(towardX, towardZ) || 1);
    const blocked = target.state.isGuarding && Boolean(target.state.equipped.shield) && targetFacing > 0.35;
    const rawDamage = attackId === 3 ? 32 : attackId === 2 ? 25 : 20;
    const damage = blocked ? Math.max(1, Math.round(rawDamage * 0.2)) : rawDamage;
    target.hp = Math.max(0, target.hp - damage);
    const impact = { type: 'combat:impact', attackerId, targetId: target.id, damage, hp: target.hp, maxHp: target.maxHp, blocked, attackId };
    this._broadcast(room, impact);
    if (target.hp === 0) {
      setTimeout(() => {
        const liveRoom = this.rooms.get(roomCode);
        const liveTarget = liveRoom?.players.get(target.id);
        if (!liveTarget) return;
        liveTarget.hp = liveTarget.maxHp;
        this._send(liveTarget.socket, { type: 'player:respawn', hp: liveTarget.hp, maxHp: liveTarget.maxHp });
      }, 4_000).unref?.();
    }
  }

  _leaveRoom(connection) {
    const room = this._roomFor(connection);
    const player = room?.players.get(connection.playerId);
    if (room && player) this._removePlayer(room, player.id);
    connection.roomCode = null;
    connection.playerId = null;
    this._send(connection.socket, { type: 'room:left' });
  }

  _onClose(connection) {
    this.connections.delete(connection);
    const room = this._roomFor(connection);
    const player = room?.players.get(connection.playerId);
    if (!player || player.socket !== connection.socket) return;
    player.socket = null;
    player.disconnectedAt = Date.now();
    this._broadcastLobby(room);
  }

  _removePlayer(room, playerId) {
    room.players.delete(playerId);
    if (room.ownerId === playerId) room.ownerId = room.players.keys().next().value || null;
    if (room.players.size === 0) this.rooms.delete(room.code);
    else this._broadcastLobby(room);
  }

  _broadcastLobby(room) {
    this._broadcast(room, {
      type: 'room:lobby',
      roomCode: room.code,
      ownerId: room.ownerId,
      started: room.started,
      players: Array.from(room.players.values(), ({ id, name, socket, hp, maxHp }) => ({ id, name, online: Boolean(socket), hp, maxHp }))
    });
  }

  _roomFor(connection) {
    return connection.roomCode ? this.rooms.get(connection.roomCode) : null;
  }

  _broadcast(room, message, exceptId = null) {
    for (const player of room.players.values()) {
      if (player.id !== exceptId) this._send(player.socket, message);
    }
  }

  _send(socket, message) { safeSend(socket, message); }
  _error(connection, reason) { this._send(connection.socket, { type: 'server:error', reason }); }

  cleanup() {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      for (const player of room.players.values()) {
        if (player.disconnectedAt && now - player.disconnectedAt > this.reconnectGraceMs) this._removePlayer(room, player.id);
      }
      if (!room.started && room.players.size === 0 && now - room.createdAt > this.roomTtlMs) this.rooms.delete(room.code);
      else if (room.players.size === 0) this.rooms.delete(room.code);
    }
  }

  dispose() {
    clearInterval(this.cleanupTimer);
    for (const connection of this.connections) connection.socket.close(1001, 'Server shutting down');
    this.connections.clear();
    this.rooms.clear();
  }
}

export function attachRoomServer(webSocketServer, options) {
  const roomServer = new RoomServer(options);
  webSocketServer.on('connection', (socket) => roomServer.attach(socket));
  return roomServer;
}
