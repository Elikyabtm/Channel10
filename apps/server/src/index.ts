import http from 'node:http';
import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { isProfileId, isRoomCode } from '@channel10/shared';
import { GameRoom } from './rooms/GameRoom';
import { progress } from './progress';

const PORT = Number(process.env.PORT || 2567);
const ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);

function cors(req: http.IncomingMessage, res: http.ServerResponse) {
  const origin = req.headers.origin;
  if (origin && (ALLOWED.length === 0 || ALLOWED.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
}

/** Petites routes HTTP en plus du matchmaking Colyseus. */
async function routes(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  const url = new URL(req.url || '/', 'http://x');
  if (url.pathname === '/health') {
    cors(req, res);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      ok: true,
      rooms: (await matchMaker.query({})).length,
      // version déployée (commit fourni par Railway) et fonctions gérées : diagnostic d'un serveur pas à jour
      version: (process.env.RAILWAY_GIT_COMMIT_SHA ?? 'local').slice(0, 7),
      features: ['solo'],
    }));
    return true;
  }
  const pm = url.pathname.match(/^\/progress\/([^/]+)$/);
  if (pm && req.method === 'GET') {
    cors(req, res);
    if (!isProfileId(pm[1])) { res.writeHead(400); res.end(); return true; }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(progress.get(pm[1])));
    return true;
  }
  const rm = url.pathname.match(/^\/rooms\/([^/]+)$/);
  if (rm && req.method === 'GET') {
    cors(req, res);
    const code = rm[1].toUpperCase();
    if (!isRoomCode(code)) { res.writeHead(400); res.end(); return true; }
    const found = await matchMaker.query({ roomId: code });
    res.writeHead(found.length ? 200 : 404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(found.length ? { code, clients: found[0].clients, locked: found[0].locked } : { error: 'Salon introuvable' }));
    return true;
  }
  return false;
}

export async function startServer(port = PORT) {
  await progress.load();
  const httpServer = http.createServer();
  // nos routes passent avant le matchmaking Colyseus
  const colyListeners: http.RequestListener[] = [];
  const gameServer = new Server({ transport: new WebSocketTransport({ server: httpServer, pingInterval: 3000, pingMaxRetries: 3 }) });
  gameServer.define('channel10', GameRoom);
  await gameServer.listen(port);
  // Colyseus a installé son propre écouteur « request » : on l'enveloppe
  for (const l of httpServer.listeners('request') as http.RequestListener[]) colyListeners.push(l);
  httpServer.removeAllListeners('request');
  httpServer.on('request', async (req, res) => {
    try {
      if (await routes(req, res)) return;
    } catch (e) { console.error(e); res.writeHead(500); res.end(); return; }
    for (const l of colyListeners) l(req, res);
  });
  console.log(`[CHANNEL 10] serveur temps réel sur :${port}`);
  return gameServer;
}

if (!process.env.VITEST) {
  startServer().catch((e) => { console.error(e); process.exit(1); });
}
