import { createServer as createViteServer } from 'vite';
import { WebSocketServer } from 'ws';
import { attachRoomServer } from './RoomServer.js';

const hostArg = process.argv.indexOf('--host');
const host = hostArg >= 0 ? process.argv[hostArg + 1] : (process.env.HOST || '127.0.0.1');
const portArg = process.argv.indexOf('--port');
const port = portArg >= 0 ? Number(process.argv[portArg + 1]) : Number(process.env.PORT || 5173);
const vite = await createViteServer({
  server: { host, port, strictPort: true, open: process.argv.includes('--open') }
});
await vite.listen();

const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: 8_192 });
const roomServer = attachRoomServer(webSocketServer);
vite.httpServer.on('upgrade', (request, socket, head) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (pathname !== '/ws') return;
  webSocketServer.handleUpgrade(request, socket, head, (webSocket) => {
    webSocketServer.emit('connection', webSocket, request);
  });
});

let closing = false;
const close = async () => {
  if (closing) return;
  closing = true;
  roomServer.dispose();
  webSocketServer.close();
  await vite.close();
  process.exit(0);
};
process.once('SIGINT', close);
process.once('SIGTERM', close);

vite.printUrls();
console.log('IRONBORN multiplayer WebSocket: ws://%s:%s/ws', host, port);
