import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, type Room } from 'colyseus.js';
import { matchMaker, type Server } from '@colyseus/core';
import { BTN, MSG, type LobbyState, type Snapshot, type ResultMessage } from '@channel10/shared';
import os from 'node:os';
import path from 'node:path';
import { promises as fs } from 'node:fs';

process.env.DATA_DIR = await fs.mkdtemp(path.join(os.tmpdir(), 'c10-'));
const { startServer } = await import('../src/index');
const { progress } = await import('../src/progress');
const { GameRoom } = await import('../src/rooms/GameRoom');

const PORT = 3900 + Math.floor(Math.random() * 500);
let server: Server;
const url = `ws://127.0.0.1:${PORT}`;

beforeAll(async () => { server = await startServer(PORT); });
afterAll(async () => { await server.gracefullyShutdown(false); });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(f: () => T | undefined | false, ms = 4000): Promise<T> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const v = f(); if (v) return v; await sleep(20); }
  throw new Error('délai dépassé');
}

interface Probe { room: Room; lobby?: LobbyState; snap?: Snapshot; errors: string[]; started: boolean; result?: ResultMessage }
function probe(room: Room): Probe {
  const p: Probe = { room, errors: [], started: false };
  room.onMessage(MSG.lobby, (l: LobbyState) => { p.lobby = l; });
  room.onMessage(MSG.snapshot, (s: Snapshot) => { p.snap = s; });
  room.onMessage(MSG.error, (e: string) => { p.errors.push(e); });
  room.onMessage(MSG.started, () => { p.started = true; });
  room.onMessage(MSG.result, (r: ResultMessage) => { p.result = r; });
  room.onMessage(MSG.pong, () => {});
  return p;
}
async function lobby(n: number) {
  const c = new Client(url);
  const host = probe(await c.create('channel10', { name: 'Hôte', profileId: 'profile-host-0001' }));
  const code = host.room.roomId;
  const others: Probe[] = [];
  for (let i = 1; i < n; i++) others.push(probe(await new Client(url).joinById(code, { name: 'J' + i, profileId: `profile-guest-000${i}` })));
  const all = [host, ...others];
  await until(() => all.every((p) => p.lobby?.players.length === n));
  return { code, all, host };
}
async function startGame(all: Probe[]) {
  for (const p of all) p.room.send(MSG.ready, true);
  await until(() => all[0].lobby?.players.every((x) => x.ready));
  all[0].room.send(MSG.start);
  await until(() => all.every((p) => p.started && p.snap));
}

describe('salon privé', () => {
  it('code à 5 caractères, avatars uniques attribués, 5e joueur refusé', async () => {
    const { code, all } = await lobby(4);
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
    const avatars = all[0].lobby!.players.map((p) => p.avatar);
    expect(new Set(avatars).size).toBe(4);
    await expect(new Client(url).joinById(code, { name: 'Cinq' })).rejects.toBeTruthy();
    for (const p of all) await p.room.leave();
  });

  it('un avatar déjà pris est refusé ; changer vers un avatar libre fonctionne', async () => {
    const { all } = await lobby(2);
    const [a, b] = all;
    const aAvatar = a.lobby!.players[0].avatar;
    b.room.send(MSG.avatar, aAvatar);
    await until(() => b.errors.length > 0);
    expect(b.errors[0]).toMatch(/déjà/);
    b.room.send(MSG.avatar, 'tom');
    await until(() => a.lobby!.players[1].avatar === 'tom');
    for (const p of all) await p.room.leave();
  });

  it('lancement : réservé à l\'hôte, exige 2 joueurs prêts', async () => {
    const solo = probe(await new Client(url).create('channel10', { name: 'Seul' }));
    await until(() => solo.lobby);
    solo.room.send(MSG.ready, true); await sleep(50);
    solo.room.send(MSG.start);
    await until(() => solo.errors.length);
    expect(solo.errors[0]).toMatch(/au moins 2/);
    await solo.room.leave();

    const { all } = await lobby(2);
    all[1].room.send(MSG.start); // pas l'hôte : ignoré
    all[0].room.send(MSG.start); // pas prêts
    await until(() => all[0].errors.length);
    expect(all[0].errors[0]).toMatch(/prêts/);
    await startGame(all);
    expect(all[0].snap!.ps.length).toBe(2);
    for (const p of all) await p.room.leave();
  });

  it('on ne peut pas rejoindre une partie lancée', async () => {
    const { code, all } = await lobby(2);
    await startGame(all);
    await expect(new Client(url).joinById(code, { name: 'Tard' })).rejects.toBeTruthy();
    for (const p of all) await p.room.leave();
  });
});

describe('simulation autoritaire', () => {
  it('les entrées déplacent le joueur ; le serveur acquitte les numéros de séquence', async () => {
    const { all } = await lobby(2);
    await startGame(all);
    const me = all[0];
    const x0 = me.snap!.ps.find((p) => p[0] === me.room.sessionId)![1];
    let seq = 1;
    for (let i = 0; i < 40; i++) { me.room.send(MSG.input, [seq, BTN.right, BTN.right]); seq += 2; await sleep(33); }
    await sleep(200);
    const mine = me.snap!.ps.find((p) => p[0] === me.room.sessionId)!;
    expect(mine[1]).toBeGreaterThan(x0 + 100);
    expect(mine[9]).toBeGreaterThan(60); // lastSeq acquitté
    for (const p of all) await p.room.leave();
  });

  it('accélération impossible : inonder d\'entrées ne fait pas aller plus vite ; un flot abusif est expulsé', async () => {
    const { all } = await lobby(2);
    await startGame(all);
    const me = all[0];
    const x0 = me.snap!.ps.find((p) => p[0] === me.room.sessionId)![1];
    const t0 = Date.now();
    let seq = 1;
    for (let i = 0; i < 150; i++) { me.room.send(MSG.input, [seq, ...Array(8).fill(BTN.right)]); seq += 8; }
    await sleep(500);
    const dt = (Date.now() - t0) / 1000;
    const x1 = me.snap!.ps.find((p) => p[0] === me.room.sessionId)![1];
    // vitesse max 300 px/s ; la file est bornée et consommée à 1 entrée par tick
    expect(x1 - x0).toBeLessThan(300 * (dt + 0.3));
    // flot massif : le serveur ferme la connexion (code 4002)
    let closeCode = 0;
    all[1].room.onLeave((c) => { closeCode = c; });
    for (let i = 0; i < 400; i++) all[1].room.send(MSG.input, [1, 0]);
    await until(() => closeCode === 4002);
    await me.room.leave();
  });

  it('messages forgés ignorés : impossible de débloquer une zone ou un épisode par message client', async () => {
    const { code, all } = await lobby(2);
    await startGame(all);
    const cheat = all[1].room;
    cheat.send('victory', { episode: 1 });
    cheat.send('zone', 5);
    cheat.send('complete');
    cheat.send(MSG.input, [1, 9999]);
    cheat.send(MSG.input, 'n\'importe quoi');
    cheat.send(MSG.input, [1, ...Array(50).fill(BTN.right)]);
    cheat.send(MSG.episode, 7);
    cheat.send(MSG.start);
    await sleep(400);
    expect(all[0].snap!.zone).toBe(0);
    expect(all[0].snap!.phase).toBe('playing');
    expect(all[0].result).toBeUndefined();
    expect(progress.get('profile-guest-0001').fragments).toEqual([]);
    const room = matchMaker.getLocalRoomById(code) as InstanceType<typeof GameRoom>;
    expect(room.world!.zoneIndex).toBe(0);
    for (const p of all) await p.room.leave();
  });

  it('victoire validée par la simulation serveur : résultat diffusé et fragment enregistré', async () => {
    const { code, all } = await lobby(2);
    await startGame(all);
    const room = matchMaker.getLocalRoomById(code) as InstanceType<typeof GameRoom>;
    // on amène les personnages dans la dernière zone, devant le portail (côté serveur uniquement)
    const w = room.world!;
    w.loadZone(5);
    const ex = w.zone.exit;
    for (const p of w.players.values()) { p.x = ex.x + 60 + p.slot * 50; p.y = ex.y + ex.h - 80; }
    await until(() => all.every((p) => p.result), 3000);
    expect(all[0].result!.fragment).toBe(1);
    expect(progress.get('profile-host-0001').fragments).toEqual([1]);
    expect(progress.get('profile-guest-0001').fragments).toEqual([1]);
    for (const p of all) await p.room.leave();
  });
});

describe('connexion', () => {
  it('déconnexion puis reconnexion pendant la partie (délai de grâce)', async () => {
    const { all } = await lobby(2);
    await startGame(all);
    const guest = all[1];
    const token = guest.room.reconnectionToken;
    const sid = guest.room.sessionId;
    guest.room.connection.close(); // coupure brutale (non consentie)
    await until(() => all[0].lobby!.players.find((p) => p.id === sid)?.connected === false);
    await until(() => all[0].snap!.ps.find((p) => p[0] === sid)![5] & 64); // personnage « absent »
    const back = probe(await new Client(url).reconnect(token));
    expect(back.room.sessionId).toBe(sid);
    await until(() => all[0].lobby!.players.find((p) => p.id === sid)?.connected === true);
    await until(() => back.snap);
    await until(() => (all[0].snap!.ps.find((p) => p[0] === sid)![5] & 8));
    await back.room.leave(); await all[0].room.leave();
  });

  it('transfert d\'hôte quand l\'hôte quitte le salon', async () => {
    const { all } = await lobby(3);
    const second = all[1].room.sessionId;
    await all[0].room.leave();
    await until(() => all[1].lobby!.hostId === second && all[1].lobby!.players.length === 2);
    for (const p of all.slice(1)) await p.room.leave();
  });

  it('départ en cours de partie : retour propre au salon s\'il reste moins de 2 joueurs', async () => {
    const { all } = await lobby(2);
    await startGame(all);
    await all[1].room.leave();
    await until(() => all[0].lobby!.phase === 'lobby' && all[0].lobby!.players.length === 1);
    expect(all[0].errors.some((e) => /Pas assez/.test(e))).toBe(true);
    await all[0].room.leave();
  });

  it('départ à 3 joueurs : la partie continue avec les 2 restants', async () => {
    const { all } = await lobby(3);
    await startGame(all);
    await all[2].room.leave();
    await until(() => all[0].snap!.ps.length === 2);
    expect(all[0].lobby!.phase).toBe('playing');
    for (const p of all.slice(0, 2)) await p.room.leave();
  });
});

describe('partie solo', () => {
  it('lancement à un joueur sans « prêt », salon impossible à rejoindre, monde en mode solo', async () => {
    const solo = probe(await new Client(url).create('channel10', { name: 'Solo', profileId: 'profile-solo-0001', solo: true }));
    await until(() => solo.lobby);
    expect(solo.lobby!.solo).toBe(true);
    expect(solo.lobby!.maxPlayers).toBe(1);
    await expect(new Client(url).joinById(solo.room.roomId, { name: 'Intrus' })).rejects.toBeTruthy();
    solo.room.send(MSG.start);
    await until(() => solo.started && solo.snap);
    expect(solo.snap!.sw).toContain('$solo');
    await solo.room.leave();
  });

  it('un salon normal ne peut pas démarrer seul (2 joueurs minimum)', async () => {
    const { all } = await lobby(1);
    all[0]!.room.send(MSG.ready, true);
    await sleep(100);
    all[0]!.room.send(MSG.start);
    await until(() => all[0]!.errors.length > 0);
    expect(all[0]!.started).toBe(false);
    await all[0]!.room.leave();
  });

  it('la pause solo fige la simulation serveur', async () => {
    const solo = probe(await new Client(url).create('channel10', { name: 'Solo', profileId: 'profile-solo-0002', solo: true }));
    await until(() => solo.lobby);
    solo.room.send(MSG.start);
    await until(() => solo.started && solo.snap);
    const room = matchMaker.getLocalRoomById(solo.room.roomId) as InstanceType<typeof GameRoom>;
    solo.room.send(MSG.pause, true);
    await until(() => room.soloPaused);
    const t = room.world!.tick;
    await sleep(300);
    expect(room.world!.tick).toBe(t);
    solo.room.send(MSG.pause, false);
    await until(() => room.world!.tick > t + 5);
    await solo.room.leave();
  });

  it('victoire solo : fragment enregistré', async () => {
    const solo = probe(await new Client(url).create('channel10', { name: 'Solo', profileId: 'profile-solo-0003', solo: true }));
    await until(() => solo.lobby);
    solo.room.send(MSG.start);
    await until(() => solo.started && solo.snap);
    const room = matchMaker.getLocalRoomById(solo.room.roomId) as InstanceType<typeof GameRoom>;
    const w = room.world!;
    w.loadZone(5);
    const ex = w.zone.exit;
    for (const p of w.players.values()) { p.x = ex.x + 60; p.y = ex.y + ex.h - 80; }
    await until(() => solo.result, 3000);
    expect(progress.get('profile-solo-0003').fragments).toEqual([1]);
    await solo.room.leave();
  });

  it('épisode 2 : verrouillé tant que l\'épisode 1 n\'est pas terminé, puis jouable avec ses systèmes', async () => {
    const fresh = probe(await new Client(url).create('channel10', { name: 'Neuf', profileId: 'profile-solo-0004', solo: true }));
    await until(() => fresh.lobby);
    fresh.room.send(MSG.episode, 2);
    await until(() => fresh.errors.length > 0);
    expect(fresh.errors[0]).toMatch(/Terminez/);
    expect(fresh.lobby!.episode).toBe(1);
    await fresh.room.leave();

    // profile-solo-0003 a gagné l'épisode 1 dans le test précédent
    const vet = probe(await new Client(url).create('channel10', { name: 'Vétéran', profileId: 'profile-solo-0003', solo: true }));
    await until(() => vet.lobby);
    vet.room.send(MSG.episode, 2);
    await until(() => vet.lobby!.episode === 2);
    vet.room.send(MSG.start);
    await until(() => vet.started && vet.snap);
    expect(vet.errors).toEqual([]);
    expect(vet.snap!.sys?.alert).toBeTruthy();
    const room = matchMaker.getLocalRoomById(vet.room.roomId) as InstanceType<typeof GameRoom>;
    const w = room.world!;
    expect(w.episode.number).toBe(2);
    w.loadZone(5);
    const ex = w.zone.exit;
    for (const p of w.players.values()) { p.x = ex.x + 60; p.y = ex.y + ex.h - 80; }
    await until(() => vet.result, 3000);
    expect(vet.result!.fragment).toBe(2);
    expect(progress.get('profile-solo-0003').fragments).toEqual([1, 2]);
    await vet.room.leave();
  });
});

describe('robustesse réseau', () => {
  it('un appui bref n\'est jamais perdu quand la file d\'entrées déborde (rafale réseau)', async () => {
    const { code, all } = await lobby(2);
    await startGame(all);
    const room = matchMaker.getLocalRoomById(code) as InstanceType<typeof GameRoom>;
    const me = room.world!.players.get(all[0]!.room.sessionId)!;
    await until(() => me.onGround);
    const y0 = me.y;
    // 16 entrées d'un coup (au-delà de la file de 8) : le saut est dans la toute première, qui sera jetée
    const burst = [BTN.jump, ...Array(15).fill(0)];
    for (let i = 0; i < burst.length; i += 8) all[0]!.room.send(MSG.input, [1 + i, ...burst.slice(i, i + 8)]);
    let minY = y0;
    const t0 = Date.now();
    while (Date.now() - t0 < 800) { minY = Math.min(minY, me.y); await sleep(10); }
    expect(minY).toBeLessThan(y0 - 60);
    for (const p of all) await p.room.leave();
  });
});
