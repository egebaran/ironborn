import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { attachRoomServer } from './RoomServer.js';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const staticRoot = resolve(projectRoot, 'dist');
const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || '0.0.0.0';
const mimeTypes = {
  '.css': 'text/css; charset=utf-8', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.html': 'text/html; charset=utf-8', '.ico': 'image/x-icon', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.woff2': 'font/woff2'
};

if (!existsSync(join(staticRoot, 'index.html'))) {
  console.error('dist/index.html bulunamadı. Önce npm run build çalıştırın.');
  process.exit(1);
}

const httpServer = createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const relativePath = normalize(pathname).replace(/^([/\\]|\.\.(?:[/\\]|$))+/, '');
  let target = resolve(staticRoot, relativePath || 'index.html');
  if (target !== staticRoot && !target.startsWith(staticRoot + sep)) {
    response.writeHead(403).end('Forbidden');
    return;
  }
  if (!existsSync(target) || !statSync(target).isFile()) target = join(staticRoot, 'index.html');
  response.writeHead(200, {
    'Content-Type': mimeTypes[extname(target).toLowerCase()] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': extname(target) === '.html' ? 'no-cache' : 'public, max-age=3600'
  });
  createReadStream(target).pipe(response);
});

const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: 8_192 });
const roomServer = attachRoomServer(webSocketServer);
httpServer.on('upgrade', (request, socket, head) => {
  if (new URL(request.url, 'http://localhost').pathname !== '/ws') {
    socket.destroy();
    return;
  }
  webSocketServer.handleUpgrade(request, socket, head, (webSocket) => {
    webSocketServer.emit('connection', webSocket, request);
  });
});

httpServer.listen(port, host, () => {
  console.log(`IRONBORN hazır: http://${host}:${port}`);
  console.log(`Multiplayer WebSocket: ws://${host}:${port}/ws`);
});

const shutdown = () => {
  roomServer.dispose();
  webSocketServer.close();
  httpServer.close(() => process.exit(0));
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
