import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket, WebSocketServer } from 'ws';
import { attachRoomServer } from '../server/RoomServer.js';

class Peer {
  constructor(socket) {
    this.socket = socket;
    this.queue = [];
    this.waiters = [];
    socket.on('message', (raw) => {
      const message = JSON.parse(raw.toString());
      const index = this.waiters.findIndex((waiter) => waiter.predicate(message));
      if (index >= 0) this.waiters.splice(index, 1)[0].resolve(message);
      else this.queue.push(message);
    });
  }

  send(message) { this.socket.send(JSON.stringify(message)); }

  waitFor(type, predicate = () => true, timeoutMs = 2_000) {
    const matches = (message) => message.type === type && predicate(message);
    const queued = this.queue.findIndex(matches);
    if (queued >= 0) return Promise.resolve(this.queue.splice(queued, 1)[0]);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((waiter) => waiter.resolve !== wrappedResolve);
        reject(new Error(`Timed out waiting for ${type}; received: ${this.queue.map((message) => message.type).join(', ')}`));
      }, timeoutMs);
      const wrappedResolve = (message) => { clearTimeout(timer); resolve(message); };
      this.waiters.push({ predicate: matches, resolve: wrappedResolve });
    });
  }

  close() {
    if (this.socket.readyState < WebSocket.CLOSING) this.socket.close();
  }
}

async function startFixture(options = {}) {
  const webSocketServer = new WebSocketServer({ port: 0, maxPayload: 8_192 });
  await once(webSocketServer, 'listening');
  const roomServer = attachRoomServer(webSocketServer, options);
  const { port } = webSocketServer.address();
  const peers = [];
  return {
    roomServer,
    webSocketServer,
    async connect() {
      const socket = new WebSocket(`ws://127.0.0.1:${port}`);
      const peer = new Peer(socket);
      await once(socket, 'open');
      peers.push(peer);
      await peer.waitFor('server:ready');
      return peer;
    },
    async close() {
      for (const peer of peers) peer.close();
      roomServer.dispose();
      await new Promise((resolve) => webSocketServer.close(resolve));
    }
  };
}

function snapshot({ x = 0, z = 0, yaw = 0, guarding = false, shield = null } = {}) {
  return {
    position: { x, y: 0, z },
    rotationY: yaw,
    speed: 0,
    isRunning: false,
    isGrounded: true,
    isGuarding: guarding,
    isAttacking: false,
    isMounted: false,
    classId: 'warrior',
    equipped: { sword: 'sword_steel', shield }
  };
}

test('Multiplayer rooms relay validated movement and server-resolved PvP combat, and allow resume', async () => {
  const fixture = await startFixture({ reconnectGraceMs: 2_000 });
  try {
    const host = await fixture.connect();
    host.send({ type: 'room:create', name: '<Ege>' });
    const created = await host.waitFor('room:joined');
    assert.match(created.roomCode, /^[A-HJ-NP-Z2-9]{6}$/);
    const hostLobby = await host.waitFor('room:lobby');
    assert.equal(hostLobby.players[0].name, 'Ege');

    const guest = await fixture.connect();
    guest.send({ type: 'room:join', code: created.roomCode.toLowerCase(), name: 'Mira' });
    const joined = await guest.waitFor('room:joined');
    assert.equal(joined.roomCode, created.roomCode);
    await host.waitFor('room:lobby', (lobby) => lobby.players.length === 2);

    guest.send({ type: 'room:start' });
    assert.equal((await guest.waitFor('server:error')).reason, 'host-only');
    host.send({ type: 'room:start' });
    const started = await host.waitFor('room:started');
    await guest.waitFor('room:started');
    assert.equal(started.spawns.length, 2);

    host.send({ type: 'player:state', state: snapshot() });
    await guest.waitFor('player:snapshot', (message) => message.playerId === created.playerId);
    guest.send({ type: 'player:state', state: snapshot({ z: 1, yaw: Math.PI, guarding: true, shield: 'shield_wood' }) });
    await host.waitFor('player:snapshot', (message) => message.playerId === joined.playerId);

    const room = fixture.roomServer.rooms.get(created.roomCode);
    const hostState = room.players.get(created.playerId).state;
    host.send({ type: 'player:state', state: snapshot({ x: 80 }) });
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.equal(room.players.get(created.playerId).state.position.x, hostState.position.x, 'large teleport is rejected');

    host.send({ type: 'combat:attack', attackId: 3 });
    const blocked = await guest.waitFor('combat:impact');
    assert.equal(blocked.targetId, joined.playerId);
    assert.equal(blocked.blocked, true);
    assert.equal(blocked.damage, 6);
    assert.equal(blocked.hp, 144);

    guest.send({ type: 'player:state', state: snapshot({ z: 1, yaw: Math.PI }) });
    await host.waitFor('player:snapshot', (message) => message.playerId === joined.playerId && !message.state.isGuarding);
    await new Promise((resolve) => setTimeout(resolve, 600));
    host.send({ type: 'combat:attack', attackId: 1 });
    const hit = await guest.waitFor('combat:impact');
    assert.equal(hit.blocked, false);
    assert.equal(hit.damage, 20);
    assert.equal(hit.hp, 124);

    const offline = host.waitFor('room:lobby', (lobby) => lobby.players.some((player) => player.id === joined.playerId && !player.online));
    guest.close();
    await offline;
    const restored = await fixture.connect();
    restored.send({ type: 'session:resume', code: created.roomCode, token: joined.resumeToken });
    const resumed = await restored.waitFor('room:joined');
    assert.equal(resumed.playerId, joined.playerId);
    assert.equal(resumed.resumed, true);
    await host.waitFor('room:lobby', (lobby) => lobby.players.some((player) => player.id === joined.playerId && player.online));
  } finally {
    await fixture.close();
  }
});
