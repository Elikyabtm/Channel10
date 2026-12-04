import http from 'node:http';
import { Server, matchMaker } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { isProfileId, isRoomCode } from '@channel10/shared';
import { GameRoom, UNLOCK_ALL } from './rooms/GameRoom';
import { progress } from './progress';
import { accountKey, accountsEnabled, bearer, verifyAccessToken } from './auth';

const PORT = Number(process.env.PORT || 2567);
const ALLOWED = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);

function cors(req: http.IncomingMessage, res: http.ServerResponse) {
  const origin = req.headers.origin;
  if (origin && (ALLOWED.length === 0 || ALLOWED.includes(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Vary', 'Origin');
  }
}

function json(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function readBody(req: http.IncomingMessage, max = 2048): Promise<unknown> {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > max) throw new Error('corps trop long'); }
  try { return JSON.parse(raw || '{}'); } catch { return null; }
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
      features: ['solo', 'checkpoint', 'episodes', ...(accountsEnabled() ? ['accounts'] : [])],
      // tous les épisodes ouverts (démonstration, tests) : l'interface ne les affiche plus verrouillés
      unlockAll: UNLOCK_ALL,
    }));
    return true;
  }
  // préflight CORS des routes de progression (en-tête Authorization)
  if (req.method === 'OPTIONS' && url.pathname.startsWith('/progress')) {
    cors(req, res); res.writeHead(204); res.end(); return true;
  }
  // progression du compte connecté
  if (url.pathname === '/progress/me' && req.method === 'GET') {
    cors(req, res);
    const account = await verifyAccessToken(bearer(req.headers.authorization));
    if (!account) { json(res, 401, { error: 'Non connecté' }); return true; }
    json(res, 200, progress.get(accountKey(account)));
    return true;
  }
  // rattacher la progression invitée de cet appareil au compte connecté
  if (url.pathname === '/progress/claim' && req.method === 'POST') {
    cors(req, res);
    const account = await verifyAccessToken(bearer(req.headers.authorization));
    if (!account) { json(res, 401, { error: 'Non connecté' }); return true; }
    const body = await readBody(req).catch(() => null) as { profileId?: unknown } | null;
    if (!body || !isProfileId(body.profileId)) { json(res, 400, { error: 'profileId invalide' }); return true; }
    json(res, 200, await progress.merge(body.profileId, accountKey(account)));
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
