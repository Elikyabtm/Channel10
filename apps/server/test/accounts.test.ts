import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client } from 'colyseus.js';
import { matchMaker, type Server } from '@colyseus/core';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { MSG, type LobbyState, type ResultMessage } from '@channel10/shared';

/**
 * Faux Supabase Auth : même route et même format de réponse que `GET /auth/v1/user`.
 * Le serveur de jeu ne connaît que l'URL et la clé publique, comme en production.
 */
const USER = { id: '11111111-2222-4333-8444-555555555555', email: 'joueur@example.com' };
const GOOD = 'jeton-valide-' + 'x'.repeat(30);
let authCalls = 0;
const fake = http.createServer((req, res) => {
  authCalls++;
  const ok = req.url === '/auth/v1/user' && req.headers.apikey === 'cle-publique' && req.headers.authorization === `Bearer ${GOOD}`;
  res.writeHead(ok ? 200 : 401, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(ok ? { ...USER, aud: 'authenticated' } : { msg: 'invalid JWT' }));
});
await new Promise<void>((r) => fake.listen(0, '127.0.0.1', () => r()));
process.env.SUPABASE_URL = `http://127.0.0.1:${(fake.address() as { port: number }).port}/`;
process.env.SUPABASE_ANON_KEY = 'cle-publique';
process.env.DATA_DIR = await fs.mkdtemp(path.join(os.tmpdir(), 'c10-acc-'));

const { startServer } = await import('../src/index');
const { progress } = await import('../src/progress');
const { GameRoom } = await import('../src/rooms/GameRoom');

const PORT = 4500 + Math.floor(Math.random() * 400);
const url = `ws://127.0.0.1:${PORT}`;
const httpUrl = `http://127.0.0.1:${PORT}`;
let server: Server;
beforeAll(async () => { server = await startServer(PORT); });
afterAll(async () => { await server.gracefullyShutdown(false); fake.close(); });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(f: () => T | undefined | false, ms = 4000): Promise<T> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const v = f(); if (v) return v; await sleep(20); }
  throw new Error('délai dépassé');
}

describe('comptes joueurs (Supabase)', () => {
  it('/health annonce les comptes', async () => {
    const h = await (await fetch(`${httpUrl}/health`)).json();
    expect(h.features).toContain('accounts');
  });

  it('jeton invalide : connexion au salon refusée', async () => {
    await expect(new Client(url).create('channel10', { name: 'X', profileId: 'profile-bad-0001', accessToken: 'jeton-faux-' + 'y'.repeat(30) }))
      .rejects.toThrow(/Session expirée/);
  });

  it('sans jeton : on joue en invité comme avant', async () => {
    const room = await new Client(url).create('channel10', { name: 'Invité', profileId: 'profile-guest-0042' });
    expect(room.roomId).toHaveLength(5);
    await room.leave();
  });

  it('victoire d\'un joueur connecté : le fragment est enregistré sur son compte', async () => {
    const room = await new Client(url).create('channel10', { name: 'Compte', profileId: 'profile-acc-0001', accessToken: GOOD, solo: true });
    let lobby: LobbyState | undefined; let result: ResultMessage | undefined; let started = false;
    room.onMessage(MSG.lobby, (l: LobbyState) => { lobby = l; });
    room.onMessage(MSG.started, () => { started = true; });
    room.onMessage(MSG.result, (r: ResultMessage) => { result = r; });
    room.onMessage(MSG.snapshot, () => {});
    await until(() => lobby);
    room.send(MSG.start);
    await until(() => started);
    const w = (matchMaker.getLocalRoomById(room.roomId) as InstanceType<typeof GameRoom>).world!;
    w.loadZone(5);
    for (const p of w.players.values()) { p.x = w.zone.exit.x + 60; p.y = w.zone.exit.y + w.zone.exit.h - 80; }
    await until(() => result, 3000);
    expect(progress.get(`user:${USER.id}`).fragments).toEqual([1]);
    expect(progress.get('profile-acc-0001').fragments).toEqual([]); // pas sur le profil invité
    await room.leave();

    // lisible depuis n'importe quel appareil avec le jeton
    const me = await (await fetch(`${httpUrl}/progress/me`, { headers: { Authorization: `Bearer ${GOOD}` } })).json();
    expect(me.fragments).toEqual([1]);
    expect((await fetch(`${httpUrl}/progress/me`)).status).toBe(401);
    expect((await fetch(`${httpUrl}/progress/me`, { headers: { Authorization: 'Bearer faux-jeton-zzzzzzzzzzzzzzzzzzzz' } })).status).toBe(401);
  });

  it('connexion : la progression invitée de l\'appareil est rattachée au compte, sans perte', async () => {
    await progress.recordVictory(['profile-device-0001'], 2, 2, 300);
    const claim = (token: string) => fetch(`${httpUrl}/progress/claim`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId: 'profile-device-0001' }),
    });
    expect((await claim('faux-jeton-zzzzzzzzzzzzzzzzzzzz')).status).toBe(401);
    const merged = await (await claim(GOOD)).json();
    expect(merged.fragments).toEqual([1, 2]);
    expect(merged.episodes['2'].stars).toBe(2);
    // idempotent
    expect((await (await claim(GOOD)).json()).fragments).toEqual([1, 2]);
  });

  it('le jeton est mis en cache (pas un appel Supabase par requête)', async () => {
    const before = authCalls;
    for (let i = 0; i < 5; i++) await fetch(`${httpUrl}/progress/me`, { headers: { Authorization: `Bearer ${GOOD}` } });
    expect(authCalls - before).toBe(0);
  });
});
