/**
 * Tests de bout en bout CHANNEL 10 : vrais navigateurs (contextes isolés) + vrai serveur Colyseus.
 * Prérequis : `npm run dev` (web :3000 + serveur :2567) déjà lancé.
 *   BASE_URL=http://localhost:3000 node tests/e2e/run.mjs [--only=nom] [--shots=dossier]
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import net from 'node:net';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node-tools/node_modules/playwright')); }

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const SHOTS = args.shots || 'test-results/e2e';
mkdirSync(SHOTS, { recursive: true });

const results = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(f, ms = 10000, label = 'condition') {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const v = await f(); if (v) return v; await sleep(100); }
  throw new Error(`délai dépassé : ${label}`);
}
function assert(c, m) { if (!c) throw new Error(m); }

/** Proxy TCP qui retarde chaque paquet de `ms` dans les deux sens (latence réseau réelle pour WebSocket). */
function latencyProxy(port, target, ms) {
  const server = net.createServer((client) => {
    const upstream = net.connect(target.port, target.host);
    const pipe = (from, to) => from.on('data', (d) => setTimeout(() => { if (!to.destroyed) to.write(d); }, ms));
    pipe(client, upstream); pipe(upstream, client);
    const end = () => { client.destroy(); upstream.destroy(); };
    client.on('error', end); upstream.on('error', end); client.on('close', end); upstream.on('close', end);
  });
  return new Promise((r) => server.listen(port, () => r(server)));
}

const SERVER = new URL((process.env.SERVER_URL || 'ws://localhost:2567').replace(/^ws/, 'http'));
let proxyPort = 0;
async function newPlayer(browser, name, latency = 0) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  let url = BASE;
  if (latency) {
    if (!proxyPort) { proxyPort = 2600 + Math.floor(Math.random() * 300); await latencyProxy(proxyPort, { host: SERVER.hostname, port: Number(SERVER.port) }, latency); }
    url = `${BASE}/?server=ws://localhost:${proxyPort}`;
  }
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await nav(page, 'Multijoueur').click({ timeout: 15000 });
  await page.getByLabel('Pseudo').fill(name);
  return { ctx, page, name, errors };
}

/** État du jeu exposé par le client (lecture seule, pour les tests). */
const state = (p) => p.page.evaluate(() => {
  const c = window.__c10?.ctrl; const st = c?.lastRenderState;
  if (!st) return null;
  return { me: c.myId, zone: st.zone, phase: st.phase, corrections: c.correctionCount, players: st.players.map((x) => ({ id: x.id, x: x.x, y: x.y, status: x.status, name: x.name })) };
});

async function setupGame(browser, n, latency = 0, episode = 1) {
  const players = [];
  const host = await newPlayer(browser, 'Hôte', latency);
  players.push(host);
  await host.page.getByRole('button', { name: 'Créer un salon privé' }).click();
  const codeEl = host.page.locator('.code-badge');
  await codeEl.waitFor({ timeout: 10000 });
  const code = (await codeEl.textContent()).trim();
  for (let i = 1; i < n; i++) {
    const p = await newPlayer(browser, `Joueur${i + 1}`, latency);
    await p.page.getByLabel('Code du salon').fill(code);
    await p.page.getByRole('button', { name: 'Rejoindre' }).click();
    await p.page.locator('.code-badge').waitFor({ timeout: 10000 });
    players.push(p);
  }
  try {
    await until(async () => (await host.page.locator('.card:not(.empty)').count()) === n, 10000, 'cartes joueurs');
    if (episode > 1) {
      // l'hôte choisit l'épisode dans le salon ; tout le monde voit le changement
      const title = { 2: 'Bella Ciao', 3: 'The Escape' }[episode];
      await host.page.getByRole('radio', { name: new RegExp(title) }).click();
      for (const p of players) await p.page.getByText(`Épisode 0${episode} · ${title}`).waitFor({ timeout: 8000 });
    }
    for (const p of players) await p.page.getByRole('button', { name: 'Prêt !' }).click();
    const start = host.page.getByRole('button', { name: 'Lancer la partie' });
    await until(() => start.isEnabled({ timeout: 2000 }).catch(() => false), 10000, 'bouton lancer actif');
    await start.click();
    for (const p of players) await until(async () => (await state(p))?.players.length === n, 30000, `jeu chargé (${p.name})`);
  } catch (e) {
    for (const [i, p] of players.entries()) await p.page.screenshot({ path: `${SHOTS}/fail-setup-${i}.png` }).catch(() => {});
    await teardown(players);
    throw e;
  }
  return { players, code };
}
async function teardown(players) { for (const p of players) await p.ctx.close().catch(() => {}); }

async function hold(page, key, ms) { await page.keyboard.down(key); await sleep(ms); await page.keyboard.up(key); }

/** Lien de la barre de navigation. */
const nav = (page, name) => page.getByRole('navigation').getByRole('button', { name, exact: true });
const SKIP = Symbol('ignoré');
const skipped = [];
async function test(name, f) {
  if (args.only && !name.includes(args.only)) return;
  const t0 = Date.now();
  try {
    const r = await f();
    if (r === SKIP) { skipped.push(name); console.log(`– ${name} : ignoré`); return; }
    results.push({ name, ok: true, ms: Date.now() - t0 }); console.log(`✓ ${name} (${Date.now() - t0} ms)`);
  }
  catch (e) { results.push({ name, ok: false, err: e.message }); console.log(`✗ ${name}\n   ${e.message}`); }
}

const browser = await chromium.launch();

for (const n of [2, 3, 4]) {
  await test(`${n} clients réels : salon, lancement, mouvements synchronisés`, async () => {
    const { players } = await setupGame(browser, n);
    try {
      const s0 = await state(players[0]);
      // chaque joueur avance ; les autres doivent voir son déplacement via le serveur
      for (let i = 0; i < n; i++) {
        const me = (await state(players[i])).me;
        const before = (await state(players[(i + 1) % n])).players.find((p) => p.id === me).x;
        await hold(players[i].page, 'KeyD', 700);
        await until(async () => (await state(players[(i + 1) % n])).players.find((p) => p.id === me).x > before + 80, 5000, `déplacement de ${players[i].name} vu par un autre client`);
      }
      assert(s0.zone === 0, 'zone initiale');
      await players[0].page.screenshot({ path: `${SHOTS}/game-${n}p.png` });
      for (const p of players) assert(p.errors.length === 0, `erreurs console chez ${p.name}: ${p.errors.join(' | ')}`);
    } finally { await teardown(players); }
  });
}

await test('saut (Espace) et chute dans le vide : mort puis réapparition au point de départ', async () => {
  const { players } = await setupGame(browser, 2);
  try {
    const [a] = players;
    const me = (await state(a)).me;
    // attendre que le personnage soit posé (il peut encore tomber au point d'apparition)
    let y0 = -1;
    await until(async () => { const y = (await state(a)).players.find((p) => p.id === me).y; const ok = Math.abs(y - y0) < 0.5; y0 = y; await sleep(150); return ok; }, 5000, 'personnage posé');
    // saut tenu 250 ms (le saut est variable : un appui très bref donne un petit saut) ; hauteur observée à chaque image
    const jumped = a.page.waitForFunction(([id, y]) => window.__c10.ctrl.lastRenderState?.players.find((p) => p.id === id)?.y < y - 60, [me, y0], { timeout: 4000, polling: 'raf' });
    await hold(a.page, 'Space', 250);
    await jumped.catch(() => { throw new Error('délai dépassé : saut visible'); });
    await sleep(800);
    // courir vers la fosse (x≈1100) en sautant la marche de pierre (x≈620)
    await a.page.keyboard.down('KeyD');
    let hopped = false;
    await until(async () => {
      const p = (await state(a)).players.find((x) => x.id === me);
      if (!hopped && p.x > 470) { hopped = true; await hold(a.page, 'Space', 250); }
      return p.status === 'dead';
    }, 10000, 'mort dans la fosse');
    await a.page.keyboard.up('KeyD');
    await until(async () => { const p = (await state(a)).players.find((x) => x.id === me); return p.status === 'alive' && p.x < 600; }, 6000, 'réapparition');
  } finally { await teardown(players); }
});

await test('déconnexion / reconnexion : rechargement de la page pendant la partie', async () => {
  const { players } = await setupGame(browser, 2);
  try {
    const [a, b] = players;
    const bid = (await state(b)).me;
    // observé dans la page de A à chaque frame : l'absence peut ne durer qu'un instant si le rechargement est rapide
    const sawAway = a.page.waitForFunction((id) => window.__c10.ctrl.lastRenderState?.players.find((p) => p.id === id)?.status === 'away', bid, { timeout: 8000, polling: 'raf' });
    await b.page.reload({ waitUntil: 'domcontentloaded' });
    await sawAway.catch(() => { throw new Error('délai dépassé : absent vu par A'); });
    await until(async () => (await state(b))?.me === bid, 20000, 'B reprend sa session');
    await until(async () => (await state(a)).players.find((p) => p.id === bid)?.status === 'alive', 8000, 'B de retour vu par A');
  } finally { await teardown(players); }
});

await test('latence 150 ms : prédiction locale réactive, réconciliation stable', async () => {
  const { players } = await setupGame(browser, 2, 150);
  try {
    const [a, b] = players;
    const me = (await state(a)).me;
    const x0 = (await state(a)).players.find((p) => p.id === me).x;
    await a.page.keyboard.down('KeyD');
    await sleep(120); // moins que la latence aller : seule la prédiction peut avoir bougé le joueur
    const xEarly = (await state(a)).players.find((p) => p.id === me).x;
    await sleep(900);
    await a.page.keyboard.up('KeyD');
    await sleep(800);
    const sa = await state(a), sb = await state(b);
    const xa = sa.players.find((p) => p.id === me).x, xb = sb.players.find((p) => p.id === me).x;
    assert(xEarly > x0 + 5, `la prédiction locale doit réagir avant la réponse serveur (x0=${x0}, early=${xEarly})`);
    assert(Math.abs(xa - xb) < 12, `positions convergentes entre clients (A=${xa}, B=${xb})`);
    console.log(`   corrections de réconciliation : ${sa.corrections}`);
  } finally { await teardown(players); }
});

await test('triche : messages forgés depuis la console sans effet sur la progression', async () => {
  const { players } = await setupGame(browser, 2);
  try {
    const [a] = players;
    await a.page.evaluate(() => {
      const room = window.__c10.ctrl.net.room;
      room.send('victory', { episode: 1 }); room.send('zone', 5); room.send('complete');
      room.send('i', [1, 999999]); room.send('episode', 9);
    });
    await sleep(800);
    const s = await state(a);
    assert(s.zone === 0 && s.phase === 'playing', 'la zone et la phase ne doivent pas changer');
    const prog = await a.page.evaluate(async () => (await fetch(`http://localhost:2567/progress/${localStorage.getItem('c10.profileId')}`)).json());
    assert(prog.fragments.length === 0, 'aucun fragment débloqué');
  } finally { await teardown(players); }
});

await test('partie solo en ligne : lancement seul, déplacement, pause qui fige la partie, retour au checkpoint, retour accueil', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  const p = { ctx, page, errors: [] };
  page.on('pageerror', (e) => p.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
  try {
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Jouer en solo' }).first().click({ timeout: 15000 });
    await page.getByLabel('Pseudo').fill('Solitaire');
    await page.getByRole('radio', { name: 'Naïl' }).click(); // « Qui joue ? » : choisir Naïl
    await page.getByRole('button', { name: 'Jouer' }).click(); // la partie démarre directement, sans salon
    await until(async () => (await state(p))?.players.length === 1, 30000, 'jeu solo chargé');
    const avatar = await page.evaluate(() => window.__c10.ctrl.lastRenderState.players[0].avatar);
    assert(avatar === 'nail', `personnage choisi conservé (${avatar})`);
    const x0 = (await state(p)).players[0].x;
    await hold(p.page, 'KeyD', 600);
    await until(async () => (await state(p)).players[0].x > x0 + 80, 5000, 'déplacement confirmé par le serveur');
    await p.page.getByRole('button', { name: /Menu pause/ }).click();
    await p.page.getByRole('dialog', { name: 'Pause' }).getByText('Partie en pause.').waitFor();
    const tick = () => p.page.evaluate(() => window.__c10.ctrl.lastSnapshot?.tick ?? window.__c10.ctrl.lastRenderState?.tick);
    await sleep(400); const t1 = await tick(); await sleep(800); const t2 = await tick();
    assert(t1 === t2, `le serveur doit être figé pendant la pause (${t1} -> ${t2})`);
    await p.page.screenshot({ path: `${SHOTS}/solo-pause.png` });
    // « Revenir au dernier checkpoint » : reprend la partie et le serveur replace le joueur au départ
    await p.page.getByRole('menuitem', { name: /dernier checkpoint/ }).click();
    await until(async () => (await state(p)).players[0].x < x0 + 40, 5000, 'retour au checkpoint validé par le serveur');
    await p.page.getByRole('button', { name: /Menu pause/ }).click();
    await p.page.getByRole('menuitem', { name: /accueil/ }).click();
    await nav(p.page, 'Multijoueur').waitFor({ timeout: 8000 });
    assert(p.errors.length === 0, `erreurs console : ${p.errors.join(' | ')}`);
  } finally { await p.ctx.close(); }
});

await test('compte joueur : création, connexion, partie avec le compte, déconnexion (faux Supabase)', async () => {
  const health = await (await fetch(new URL('/health', SERVER))).json();
  if (!health.features?.includes('accounts')) { console.log('   (serveur lancé sans SUPABASE_URL ; voir tests/e2e/fake-supabase.mjs)'); return SKIP; }
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /^Compte/ }).click({ timeout: 15000 });
    // création : Supabase exige la confirmation de l'adresse
    await page.getByRole('tab', { name: 'Créer un compte' }).click();
    await page.getByLabel('Pseudo').fill('Nouveau');
    await page.getByLabel('E-mail').fill(`nouveau-${Date.now()}@channel10.dev`);
    await page.getByLabel('Mot de passe').fill('motdepasse123');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await page.getByText(/Ouvrez le lien reçu par e-mail/).waitFor({ timeout: 8000 });
    // mauvais mot de passe : message en français
    await page.getByLabel('E-mail').fill('test@channel10.dev');
    await page.getByLabel('Mot de passe').fill('faux-mot-de-passe');
    await page.getByRole('button', { name: 'Se connecter', exact: true }).last().click();
    await page.getByText('E-mail ou mot de passe incorrect.').waitFor({ timeout: 8000 });
    // connexion
    await page.getByLabel('Mot de passe').fill('motdepasse123');
    await page.getByRole('button', { name: 'Se connecter', exact: true }).last().click();
    await page.getByText(/Connecté : /).first().waitFor({ timeout: 8000 });
    await page.getByText('Testeur').first().waitFor();
    await page.screenshot({ path: `${SHOTS}/compte.png` });
    // le serveur de jeu accepte le jeton et sert la progression du compte
    const status = await page.evaluate(async (srv) => {
      const t = JSON.parse(localStorage.getItem('c10.auth')).access_token;
      return (await fetch(`${srv}/progress/me`, { headers: { Authorization: `Bearer ${t}` } })).status;
    }, SERVER.origin);
    assert(status === 200, `progression du compte lisible (${status})`);
    await page.getByRole('button', { name: /Retour/ }).click();
    await page.getByRole('button', { name: /connecté en tant que Testeur/ }).waitFor();
    // une partie solo démarre avec le compte (jeton vérifié par le serveur à la connexion)
    await page.getByRole('button', { name: 'Jouer en solo' }).first().click();
    await page.getByRole('button', { name: 'Jouer' }).click();
    await until(async () => (await state({ page }))?.players.length === 1, 30000, 'partie lancée avec le compte');
    await page.getByRole('button', { name: /Menu pause/ }).click();
    await page.getByRole('menuitem', { name: /accueil/ }).click();
    // déconnexion
    await page.getByRole('button', { name: /^Compte/ }).click();
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    await page.getByRole('tab', { name: 'Se connecter' }).waitFor({ timeout: 8000 });
    assert(errors.length === 0, `erreurs : ${errors.join(' | ')}`);
  } finally { await ctx.close(); }
});

await test('mot de passe oublié : e-mail, lien, nouveau mot de passe, connexion (faux Supabase)', async () => {
  const health = await (await fetch(new URL('/health', SERVER))).json();
  if (!health.features?.includes('accounts')) return SKIP;
  const newPw = `nouveau-${Date.now()}`; // test relançable sur le même faux Supabase
  const FAKE = process.env.FAKE_SUPABASE_URL || 'http://localhost:54329';
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  let page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /^Compte/ }).click({ timeout: 15000 });
    await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click();
    await page.getByLabel('E-mail').fill('oubli@channel10.dev');
    await page.getByRole('button', { name: 'Recevoir le lien' }).click();
    await page.getByText(/un lien vient d'être envoyé/).waitFor({ timeout: 8000 });
    // le joueur ouvre le lien reçu par e-mail
    const { hash } = await (await fetch(`${FAKE}/test/recovery-link?email=oubli@channel10.dev`)).json();
    assert(hash, 'lien de réinitialisation émis');
    // comme un lien cliqué dans un e-mail : nouvel onglet
    await page.close();
    page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE}/${hash}`, { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Nouveau mot de passe').waitFor({ timeout: 15000 });
    await page.getByLabel('Nouveau mot de passe').fill(newPw);
    await page.getByLabel('Confirmer le mot de passe').fill('autrechose123');
    await page.getByRole('button', { name: 'Enregistrer le mot de passe' }).click();
    await page.getByText('Les deux mots de passe ne sont pas identiques.').waitFor();
    await page.getByLabel('Confirmer le mot de passe').fill(newPw);
    await page.getByRole('button', { name: 'Enregistrer le mot de passe' }).click();
    await page.getByText('Mot de passe modifié. Vous êtes connecté.').waitFor({ timeout: 8000 });
    await page.screenshot({ path: `${SHOTS}/mot-de-passe-modifie.png` });
    // l'ancien mot de passe ne marche plus, le nouveau oui
    await page.getByRole('button', { name: 'Se déconnecter' }).click();
    await page.getByLabel('E-mail').fill('oubli@channel10.dev');
    await page.getByLabel('Mot de passe').fill('ancienmotdepasse');
    await page.getByRole('button', { name: 'Se connecter', exact: true }).last().click();
    await page.getByText('E-mail ou mot de passe incorrect.').waitFor({ timeout: 8000 });
    await page.getByLabel('Mot de passe').fill(newPw);
    await page.getByRole('button', { name: 'Se connecter', exact: true }).last().click();
    await page.getByText('Oublieux').first().waitFor({ timeout: 8000 });
    assert(errors.length === 0, `erreurs : ${errors.join(' | ')}`);
  } finally { await ctx.close(); }
});

await test('accueil : les carrousels défilent (flèches, trackpad) et la fenêtre d\'épisode s\'ouvre', async () => {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    try {
      await page.goto(BASE, { waitUntil: 'domcontentloaded' });
      await nav(page, 'Accueil').waitFor({ timeout: 15000 });
      const track = page.locator('.row-track').first();
      const fits = await track.evaluate((t) => t.clientWidth <= window.innerWidth);
      assert(fits, `la rangée ne doit pas dépasser l'écran (${w} px)`);
      const left = () => track.evaluate((t) => t.scrollLeft);
      if (w > 600) {
        const right = page.getByRole('button', { name: 'Les 10 chaînes : défiler vers la droite' });
        await track.hover(); await right.click();
        await until(async () => (await left()) > 300, 3000, 'défilement par la flèche');
        await page.getByRole('button', { name: 'Les 10 chaînes : défiler vers la gauche' }).click();
        await until(async () => (await left()) < 5, 3000, 'retour au début');
      }
      await track.scrollIntoViewIfNeeded();
      const box = await track.boundingBox();
      await page.mouse.move(box.x + 150, box.y + 80); await page.mouse.wheel(400, 0);
      await until(async () => (await left()) > 100, 3000, 'défilement au trackpad / au doigt');
      // épisode 2 : jouable si l'épisode 1 est terminé (ou serveur « tous ouverts »), sinon verrouillé
      const unlockAll = (await (await fetch(new URL('/health', SERVER))).json()).unlockAll;
      await page.getByRole('button', { name: /Épisode 2 : Bella Ciao/ }).click();
      await page.getByRole('dialog').getByText(unlockAll ? 'Jouer en solo' : /Terminez l.épisode 1/).first().waitFor({ timeout: 3000 });
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 3000 });
      await page.getByRole('button', { name: /Épisode 4 :/ }).click();
      await page.getByRole('dialog').getByText('Bientôt disponible').waitFor({ timeout: 3000 });
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 3000 });
    } finally { await ctx.close(); }
  }
});

await test('entraînement hors ligne (outil de développement ?dev=1)', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/?dev=1`);
  await nav(page, 'Entraînement').click({ timeout: 15000 });
  await page.getByRole('menuitem', { name: /Commencer/ }).click();
  const p = { page };
  await until(async () => (await state(p))?.players.length === 1, 30000, 'entraînement chargé');
  const x0 = (await state(p)).players[0].x;
  await hold(page, 'ArrowRight', 500);
  assert((await state(p)).players[0].x > x0 + 60, 'flèches fonctionnelles');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Pause' }).waitFor();
  await page.screenshot({ path: `${SHOTS}/pause.png` });
  await ctx.close();
});

await test('manette (API Gamepad simulée) : stick, saut, Start = pause', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  // fausse manette « standard » pilotée depuis le test (window.__pad)
  await ctx.addInitScript(() => {
    const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    window.__pad = pad;
    navigator.getGamepads = () => [{ id: 'test', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: pad.axes, buttons: pad.buttons }];
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/?dev=1`);
  await nav(page, 'Entraînement').click({ timeout: 15000 });
  await page.getByRole('menuitem', { name: /Commencer/ }).click();
  const p = { page };
  await until(async () => (await state(p))?.players.length === 1, 30000, 'entraînement chargé');
  const x0 = (await state(p)).players[0].x;
  await page.evaluate(() => { window.__pad.axes[0] = 0.9; });
  await sleep(500);
  await page.evaluate(() => { window.__pad.axes[0] = 0.2; }); // dans la zone morte : on s'arrête
  await sleep(300);
  const x1 = (await state(p)).players[0].x;
  assert(x1 > x0 + 60, 'le stick déplace le personnage');
  await sleep(300);
  assert(Math.abs((await state(p)).players[0].x - x1) < 8, 'zone morte : pas de dérive');
  const y0 = (await state(p)).players[0].y;
  await page.evaluate(() => { window.__pad.buttons[0].pressed = true; });
  await until(async () => (await state(p)).players[0].y < y0 - 40, 2000, 'A fait sauter');
  await page.evaluate(() => { window.__pad.buttons[0].pressed = false; window.__pad.buttons[9].pressed = true; });
  await page.getByRole('dialog', { name: 'Pause' }).waitFor({ timeout: 3000 });
  await ctx.close();
});

/* ------------------------------------------------------------------ épisode 2 : Bella Ciao */
const ARROWS = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' };
/** Clé de texture affichée pour le joueur local (tenue d'épisode : « aya@ep02:… »). */
const myTexture = (page) => page.evaluate(() => {
  const { ctrl, game } = window.__c10; const v = game.scene.getScene('play').players.get(ctrl.myId);
  return v?.sprite.texture.key ?? '';
});
/**
 * Tenue attendue pour un héros dans l'épisode 2 : « <héros>@ep02 » si la tenue couvre toutes les
 * animations du héros de base, sinon le héros de base (pas de mélange de styles en cours de jeu).
 */
const expectedOwner = (page, avatar) => page.evaluate(async (a) => {
  const m = await (await fetch('/assets/manifest.json')).json();
  const s = m.skins?.ep02?.[a];
  const ok = !!s && Object.keys(m.characters[a].anims).every((k) => (s.anims[k]?.length ?? 0) > 0);
  return ok ? `${a}@ep02` : a;
}, avatar);
const myAvatar = (page) => page.evaluate(() => window.__c10.ctrl.lastRenderState.players.find((p) => p.isMe).avatar);

await test('téléphone (Pixel 7, tactile) : stick, bouton Saut, astuces adaptées, invite à tourner l\'écran en portrait', async () => {
  const { devices } = require('playwright');
  const ctx = await browser.newContext({ ...devices['Pixel 7 landscape'] });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/?dev=1`);
  await nav(page, 'Entraînement').click({ timeout: 15000 });
  await page.getByRole('menuitem', { name: /Commencer/ }).click();
  const p = { page };
  await until(async () => (await state(p))?.players.length === 1, 30000, 'entraînement chargé');
  await page.locator('.tc-stick').waitFor({ timeout: 10000 });
  assert(await page.locator('.rotate-hint').isHidden(), 'pas d\'invite à tourner en paysage');
  const hint = await page.locator('.hint').textContent();
  assert(/Stick/.test(hint) && !/Espace/.test(hint), `astuce tactile : ${hint}`);
  const x0 = (await state(p)).players[0].x;
  const s = await page.locator('.tc-stick').boundingBox();
  await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2); await page.mouse.down();
  await page.mouse.move(s.x + s.width / 2 + 50, s.y + s.height / 2, { steps: 3 });
  await sleep(600);
  await page.mouse.up();
  const x1 = (await state(p)).players[0].x;
  assert(x1 > x0 + 60, `le stick déplace le personnage (${x0} -> ${x1})`);
  const y0 = (await state(p)).players[0].y;
  const j = await page.locator('.tc-btn.jump').boundingBox();
  await page.mouse.move(j.x + j.width / 2, j.y + j.height / 2); await page.mouse.down(); await sleep(200);
  const y1 = (await state(p)).players[0].y; await page.mouse.up();
  assert(y1 < y0 - 30, `le bouton Saut fait sauter (${y0} -> ${y1})`);
  await page.screenshot({ path: `${SHOTS}/mobile-paysage.png` });
  await ctx.close();
  const ctx2 = await browser.newContext({ ...devices['Pixel 7'] });
  const pg = await ctx2.newPage();
  await pg.goto(`${BASE}/?dev=1`);
  await nav(pg, 'Entraînement').click({ timeout: 15000 });
  await pg.getByRole('menuitem', { name: /Commencer/ }).click();
  await pg.locator('.rotate-hint').waitFor({ state: 'visible', timeout: 30000 });
  await ctx2.close();
});

await test('plein écran (première touche, bouton) et fragment de télécommande de l\'épisode 1', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  const p = { page, errors: [] };
  page.on('pageerror', (e) => p.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
  try {
    await page.goto(`${BASE}/?dev=1&ep=1&zone=4`);
    await nav(page, 'Entraînement').click({ timeout: 15000 });
    await page.getByRole('menuitem', { name: /Commencer/ }).click();
    await until(async () => (await state(p))?.players.length === 1, 30000, 'Lac gelé chargé');
    const fs = () => page.evaluate(() => !!document.fullscreenElement);
    await page.keyboard.press('ArrowRight');
    await until(fs, 3000, 'plein écran à la première touche');
    await page.getByRole('button', { name: 'Quitter le plein écran' }).click();
    await until(async () => !(await fs()), 3000, 'sortie par le bouton');
    await page.getByRole('button', { name: 'Plein écran', exact: true }).click();
    await until(fs, 3000, 'retour en plein écran par le bouton');
    // fragment de télécommande sur la rive : E le prend, la herse se lève
    await page.evaluate(() => { const w = window.__c10.ctrl.world; for (const e of w.enemies) e.alive = false; const pl = w.players.get('me'); pl.x = 5980 - 17; pl.y = 800; pl.vx = 0; pl.vy = 0; });
    await page.getByText('prendre le fragment de télécommande').waitFor({ timeout: 3000 });
    await page.keyboard.press('KeyE');
    await until(() => page.evaluate(() => window.__c10.ctrl.lastRenderState.switches.has('frag')), 3000, 'fragment pris');
    await until(() => page.evaluate(() => window.__c10.ctrl.world.gates.gf >= 100), 3000, 'herse de sortie levée');
    await page.screenshot({ path: `${SHOTS}/ep01-relic-taken.png` });
    assert(p.errors.length === 0, `erreurs console : ${p.errors.join(' | ')}`);
  } finally { await ctx.close(); }
});

await test('épisode 2 (aperçu ?dev=1) : tenue Bella Ciao, cachette, piratage d\'un terminal au clavier', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  const p = { page, errors: [] };
  page.on('pageerror', (e) => p.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
  try {
    await page.goto(`${BASE}/?dev=1&ep=2&zone=0`);
    await nav(page, 'Entraînement').click({ timeout: 15000 });
    await page.getByRole('menuitem', { name: /Commencer/ }).click();
    await until(async () => (await state(p))?.players.length === 1, 30000, 'aperçu chargé');
    assert(await page.evaluate(() => window.__c10.ctrl.episode.number) === 2, 'épisode 2 chargé');
    const own = await expectedOwner(page, await myAvatar(page));
    await until(async () => (await myTexture(page)).startsWith(own + ':'), 5000, `héros affiché avec la bonne tenue (${own})`);
    await page.locator('.alert-gauge').waitFor({ timeout: 5000 });
    // aperçu hors ligne : on place le personnage (outil de test, la simulation reste celle du jeu)
    const place = (x) => page.evaluate((x) => { const pl = window.__c10.ctrl.world.players.get('me'); pl.x = x; pl.y = 800; pl.vx = 0; pl.vy = 0; }, x);
    // cachette : accroupi derrière la palette = invisible
    await place(1700);
    await sleep(400);
    await page.keyboard.down('ArrowDown');
    await until(() => page.evaluate(() => window.__c10.ctrl.lastRenderState.players[0].hidden), 3000, 'caché derrière la palette');
    await page.getByText('Caché : restez immobile').waitFor({ timeout: 2000 });
    await page.keyboard.up('ArrowDown');
    // terminal : E ouvre le mini-jeu, les flèches tapées dans l'ordre le piratent
    await place(2944);
    await sleep(400);
    await page.getByText('pirater le terminal').waitFor({ timeout: 3000 });
    await page.keyboard.press('KeyE');
    await page.locator('.hack').waitFor({ timeout: 3000 });
    const seq = await page.evaluate(() => window.__c10.ctrl.lastRenderState.sys.hacking.runs[0][2]);
    for (const k of seq) { await hold(page, ARROWS[k], 60); await sleep(60); }
    await until(() => page.evaluate(() => window.__c10.ctrl.lastRenderState.switches.has('t1')), 3000, 'terminal piraté');
    await page.locator('.hack').waitFor({ state: 'detached', timeout: 3000 });
    await page.screenshot({ path: `${SHOTS}/ep02-hacked.png` });
    assert(p.errors.length === 0, `erreurs console : ${p.errors.join(' | ')}`);
  } finally { await ctx.close(); }
});

await test('épisode 2 (aperçu ?dev=1) : garde, caisse en main, terminal de mémoire, tapis roulant, terminal miroir, fragment', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  const p = { page, errors: [] };
  page.on('pageerror', (e) => p.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
  const rs = () => page.evaluate(() => { const r = window.__c10.ctrl.lastRenderState; return { sw: [...r.switches], runs: r.sys?.hacking?.runs ?? [], me: r.players[0] }; });
  const place = (x, y = 800) => page.evaluate(([x, y]) => { const pl = window.__c10.ctrl.world.players.get('me'); pl.x = x - 17; pl.y = y - 80; pl.vx = 0; pl.vy = 0; }, [x, y]);
  const open = async (zone) => {
    await page.goto(`${BASE}/?dev=1&ep=2&zone=${zone}`);
    await nav(page, 'Entraînement').click({ timeout: 15000 });
    await page.getByRole('menuitem', { name: /Commencer/ }).click();
    await until(async () => (await state(p))?.players.length === 1, 30000, `zone ${zone + 1} chargée`);
    // ennemis neutralisés : on regarde les mécaniques, pas la détection
    await page.evaluate(() => { const w = window.__c10.ctrl.world; for (const e of w.enemies) if (e.type !== 'guard') e.alive = false; });
  };
  try {
    // zone 1 : le garde, à la même échelle que les héros
    await open(0);
    await page.evaluate(() => { const w = window.__c10.ctrl.world; const g = w.enemies.find((e) => e.type === 'guard'); const pl = w.players.get('me'); g.x = pl.x + 260; });
    await sleep(500);
    const sizes = await page.evaluate(() => { const w = window.__c10.ctrl.world; const g = w.enemies.find((e) => e.type === 'guard'); return { g: g.h, p: 80 }; });
    assert(Math.abs(sizes.g - sizes.p) <= 4, `garde ${sizes.g} px, héros ${sizes.p} px`);
    await page.screenshot({ path: `${SHOTS}/ep02-guard-scale.png` });
    // zone 3 : la caisse dans les mains, puis le terminal de mémoire
    await open(2);
    await page.evaluate(() => { for (const e of window.__c10.ctrl.world.enemies) e.alive = false; });
    await place(1740); await sleep(300);
    await page.keyboard.press('KeyE');
    await until(async () => ((await rs()).me.carrying ?? '').startsWith('crate'), 3000, 'caisse portée');
    await sleep(300);
    await page.screenshot({ path: `${SHOTS}/ep02-crate-in-hands.png` });
    await page.keyboard.press('KeyE'); await sleep(300);
    await place(520); await sleep(400);
    await page.getByText(/de mémoire/).waitFor({ timeout: 3000 });
    await page.keyboard.press('KeyE');
    await page.locator('.hack').waitFor({ timeout: 3000 });
    const mem = (await rs()).runs[0];
    assert(mem[5] === 'memory' && mem[6] > 0, 'mode mémoire, séquence visible');
    await page.screenshot({ path: `${SHOTS}/ep02-hack-memory-shown.png` });
    await until(async () => (await rs()).runs[0]?.[6] === 0, 6000, 'séquence cachée');
    await page.locator('.hack-title', { hasText: 'De mémoire' }).waitFor({ timeout: 2000 });
    await page.screenshot({ path: `${SHOTS}/ep02-hack-memory-hidden.png` });
    for (const k of mem[2]) { await hold(page, ARROWS[k], 60); await sleep(60); }
    await until(async () => (await rs()).sw.includes('tl'), 3000, 'lasers coupés par le terminal');
    // zone 4 : le tapis roulant entraîne le joueur immobile
    await open(3);
    await place(400); await sleep(300);
    const x0 = (await rs()).me.x;
    await sleep(1000);
    const x1 = (await rs()).me.x;
    assert(x1 - x0 > 50, `entraîné par le tapis (${Math.round(x1 - x0)} px en 1 s)`);
    await page.screenshot({ path: `${SHOTS}/ep02-belt.png` });
    // zone 5 : terminal miroir puis fragment de télécommande
    await open(4);
    await page.evaluate(() => { for (const e of window.__c10.ctrl.world.enemies) e.alive = false; });
    await place(2700, 750); await sleep(400);
    await page.keyboard.press('KeyE');
    await page.locator('.hack-seq.mirror').waitFor({ timeout: 3000 });
    await page.screenshot({ path: `${SHOTS}/ep02-hack-mirror.png` });
    const mir = (await rs()).runs[0];
    const FLIP = { U: 'D', D: 'U', L: 'R', R: 'L' };
    for (const k of mir[2]) { await hold(page, ARROWS[FLIP[k]], 60); await sleep(60); }
    await until(async () => (await rs()).sw.includes('t2'), 3000, 'terminal miroir piraté');
    await place(4860); await sleep(400);
    await page.getByText(/fragment de télécommande/).first().waitFor({ timeout: 3000 });
    await page.screenshot({ path: `${SHOTS}/ep02-relic.png` });
    await page.keyboard.press('KeyE');
    await until(async () => (await rs()).sw.includes('frag'), 3000, 'fragment pris');
    await sleep(400);
    await page.screenshot({ path: `${SHOTS}/ep02-relic-alarm.png` });
    assert(p.errors.length === 0, `erreurs console : ${p.errors.join(' | ')}`);
  } finally { await ctx.close(); }
});

await test('épisode 2 en solo en ligne : choix de l\'épisode, tenues, HUD d\'alerte', async () => {
  const health = await (await fetch(new URL('/health', SERVER))).json();
  if (!health.unlockAll) { console.log('   (serveur sans UNLOCK_ALL_EPISODES=1 : l\'épisode 2 exige d\'avoir fini le 1)'); return SKIP; }
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  const p = { page, errors: [] };
  page.on('pageerror', (e) => p.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
  try {
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Jouer en solo' }).first().click({ timeout: 15000 });
    await page.getByRole('radio', { name: /Bella Ciao/ }).click();
    // portraits : tenue de l'épisode 2 seulement si elle est complète
    const pOwn = await expectedOwner(page, 'aya');
    await until(async () => ((await page.locator('.profile-pic img').first().getAttribute('src')) ?? '').includes(pOwn.includes('@') ? '/aya/ep02/' : '/aya/portrait'), 3000, 'portraits cohérents avec la tenue');
    await page.getByLabel('Pseudo').fill('Braqueuse');
    await page.getByRole('radio', { name: 'Anna' }).click();
    await sleep(300);
    await page.screenshot({ path: `${SHOTS}/ep02-who-plays.png` });
    await page.getByRole('button', { name: 'Jouer' }).click();
    await until(async () => (await state(p))?.players.length === 1, 30000, 'partie chargée');
    assert(await page.evaluate(() => window.__c10.ctrl.episode.number) === 2, 'le serveur a lancé l\'épisode 2');
    const lOwn = await expectedOwner(page, 'lea');
    await until(async () => (await myTexture(page)).startsWith(lOwn + ':'), 5000, `Anna affichée (${lOwn})`);
    await page.locator('.alert-gauge').waitFor({ timeout: 5000 });
    const x0 = (await state(p)).players[0].x;
    await hold(page, 'KeyD', 600);
    await until(async () => (await state(p)).players[0].x > x0 + 80, 5000, 'déplacement confirmé par le serveur');
    await page.screenshot({ path: `${SHOTS}/ep02-solo.png` });
    assert(p.errors.length === 0, `erreurs console : ${p.errors.join(' | ')}`);
  } finally { await ctx.close(); }
});

await test('épisode 2 à 2 clients : l\'hôte choisit Bella Ciao, tenues et alerte partagées', async () => {
  const health = await (await fetch(new URL('/health', SERVER))).json();
  if (!health.unlockAll) { console.log('   (serveur sans UNLOCK_ALL_EPISODES=1)'); return SKIP; }
  const { players } = await setupGame(browser, 2, 0, 2);
  try {
    for (const pl of players) {
      assert(await pl.page.evaluate(() => window.__c10.ctrl.episode.number) === 2, `épisode 2 chez ${pl.name}`);
      const o = await expectedOwner(pl.page, await myAvatar(pl.page));
      await until(async () => (await myTexture(pl.page)).startsWith(o + ':'), 5000, `tenue chez ${pl.name} (${o})`);
      await pl.page.locator('.alert-gauge').waitFor({ timeout: 5000 });
    }
    const me = (await state(players[0])).me;
    const before = (await state(players[1])).players.find((x) => x.id === me).x;
    await hold(players[0].page, 'KeyD', 700);
    await until(async () => (await state(players[1])).players.find((x) => x.id === me).x > before + 80, 5000, 'déplacement vu par l\'autre client');
    await players[1].page.screenshot({ path: `${SHOTS}/ep02-2p.png` });
    for (const pl of players) assert(pl.errors.length === 0, `erreurs console chez ${pl.name}: ${pl.errors.join(' | ')}`);
  } finally { await teardown(players); }
});

await test('épisode 3 (aperçu ?dev=1) : boulet enchaîné en solo, traîné puis porté, chaîne dessinée', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const p = { page, errors: [] };
  page.on('pageerror', (e) => p.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
  try {
    await page.goto(`${BASE}/?dev=1&ep=3&zone=0`);
    await nav(page, 'Entraînement').click({ timeout: 15000 });
    await page.getByRole('menuitem', { name: /Commencer/ }).click();
    await until(async () => (await state(p))?.players.length === 1, 30000, 'aperçu chargé');
    const chain = () => page.evaluate(() => { const s = window.__c10.ctrl.lastRenderState; const b = s.crates.find((c) => c.id === 'ball'); const me = s.players[0]; return { l: s.sys.chain?.l ?? [], ball: b && { x: b.x, by: b.carriedBy }, x: me.x }; });
    const c0 = await chain();
    assert(c0.l.length === 1 && c0.l[0][1] === 'crate:ball' && c0.ball, `boulet enchaîné : ${JSON.stringify(c0)}`);
    await hold(page, 'KeyD', 1500);
    const c1 = await chain();
    assert(c1.ball.x > c0.ball.x + 100 && c1.x - c1.ball.x < 200, `boulet traîné : ${JSON.stringify(c1)}`);
    await page.screenshot({ path: `${SHOTS}/ep03-boulet.png` });
    // revenir au boulet, puis E
    await until(async () => { const c = await chain(); if (c.x - c.ball.x > 90) { await hold(page, 'KeyA', 120); return false; } return true; }, 6000, 'revenir au boulet');
    await page.keyboard.press('KeyE');
    await until(async () => (await chain()).ball.by, 3000, 'boulet porté (E)');
    await page.getByText(/poser le boulet/).waitFor({ timeout: 3000 });
    assert(p.errors.length === 0, `erreurs console : ${p.errors.join(' | ')}`);
  } finally { await ctx.close(); }
});

await test('épisode 3 (aperçu ?dev=1) : creuser, uniforme et gardien, montée des eaux, monte-charge', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const p = { page, errors: [] };
  page.on('pageerror', (e) => p.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
  const open = async (zone) => {
    await page.goto(`${BASE}/?dev=1&ep=3&zone=${zone}`);
    await nav(page, 'Entraînement').click({ timeout: 15000 });
    await page.getByRole('menuitem', { name: /Commencer/ }).click();
    await until(async () => (await state(p))?.zone === zone && (await state(p))?.players.length === 1, 30000, `zone ${zone + 1} chargée`);
  };
  const st = () => page.evaluate(() => { const s = window.__c10.ctrl.lastRenderState; const me = s.players[0]; return { x: me.x, sw: [...s.switches], sys: s.sys }; });
  const walkTo = async (x, tol = 12) => until(async () => {
    const d = x - ((await st()).x + 17);
    if (Math.abs(d) <= tol) return true;
    await hold(page, d > 0 ? 'KeyD' : 'KeyA', Math.min(250, Math.abs(d) * 2.5));
    return false;
  }, 15000, `aller à ${x}`);
  try {
    // zone 4, le tunnel : E maintenu contre la terre
    await open(3);
    await walkTo(670, 8);
    await hold(page, 'KeyD', 60);
    await page.getByText(/maintenir pour creuser/).waitFor({ timeout: 4000 });
    await page.keyboard.down('KeyE');
    await until(async () => (await st()).sw.includes('d1'), 4000, 'terre creusée');
    await page.keyboard.up('KeyE');
    await walkTo(950);
    await page.screenshot({ path: `${SHOTS}/ep03-tunnel.png` });
    // zone 5, le vestiaire : enfiler l'uniforme (casquette), passer devant le gardien
    await open(4);
    await walkTo(520);
    await page.getByText(/enfiler l'uniforme/).waitFor({ timeout: 4000 });
    await page.keyboard.press('KeyE');
    await until(async () => (await st()).sys.disguise?.u?.length === 1, 3000, 'uniforme enfilé');
    await walkTo(1500);
    assert((await state(p)).phase === 'playing', 'le gardien laisse passer le faux gardien');
    await page.screenshot({ path: `${SHOTS}/ep03-vestiaire.png` });
    // zone 6, les égouts : l'eau se met à monter
    await open(5);
    await walkTo(650);
    await until(async () => (await st()).sys.water?.on === 1, 4000, "l'eau monte");
    await sleep(2500);
    await page.screenshot({ path: `${SHOTS}/ep03-egouts.png` });
    // zone 2, le puits : le monte-charge dessiné
    await open(1);
    await walkTo(900);
    await page.screenshot({ path: `${SHOTS}/ep03-puits.png` });
    assert(p.errors.length === 0, `erreurs console : ${p.errors.join(' | ')}`);
  } finally { await ctx.close(); }
});

await test('épisode 3 à 2 clients : enchaînés, la chaîne retient l\'autre joueur chez les deux clients', async () => {
  const health = await (await fetch(new URL('/health', SERVER))).json();
  if (!health.unlockAll) { console.log('   (serveur sans UNLOCK_ALL_EPISODES=1)'); return SKIP; }
  const { players } = await setupGame(browser, 2, 0, 3);
  try {
    for (const pl of players) assert(await pl.page.evaluate(() => window.__c10.ctrl.episode.number) === 3, `épisode 3 chez ${pl.name}`);
    const link = () => players[1].page.evaluate(() => window.__c10.ctrl.lastRenderState.sys.chain?.l ?? []);
    await until(async () => (await link()).length === 1, 5000, 'un maillon entre les deux joueurs');
    const me = (await state(players[0])).me;
    const other = (await state(players[1])).me;
    // p0 court seul vers la droite : la chaîne entraîne l'autre, vu des deux côtés
    const startOther = (await state(players[0])).players.find((x) => x.id === other).x;
    await hold(players[0].page, 'KeyD', 1800);
    await sleep(400);
    for (const pl of players) {
      const ps = (await state(pl)).players;
      const a = ps.find((x) => x.id === me), b = ps.find((x) => x.id === other);
      assert(Math.abs(a.x - b.x) < 200, `distance limitée par la chaîne chez ${pl.name} : ${Math.round(a.x)} / ${Math.round(b.x)}`);
      assert(b.x > startOther + 40, `l'autre joueur est entraîné chez ${pl.name} : ${Math.round(startOther)} → ${Math.round(b.x)} (moi ${Math.round(a.x)})`);
    }
    await players[1].page.screenshot({ path: `${SHOTS}/ep03-2p.png` });
    for (const pl of players) assert(pl.errors.length === 0, `erreurs console chez ${pl.name}: ${pl.errors.join(' | ')}`);
  } finally { await teardown(players); }
});

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} tests e2e réussis${skipped.length ? ` (${skipped.length} ignoré${skipped.length > 1 ? 's' : ''})` : ''}`);
process.exit(failed.length ? 1 : 0); // ferme aussi le proxy éventuel
