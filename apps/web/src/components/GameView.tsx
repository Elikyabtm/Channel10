'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SOLO_SWITCH,
  ALERT, CRATE_SIZE, EPISODES, INTERACT_RANGE, LOOT_CARRY, MSG, PLAYER_H, PLAYER_W, REVIVE_RANGE, alertTier, entitiesOf, hackTimeLimit, lootType,
  type AvatarId, type LobbyState, type ResultMessage, type ZoneDef,
  PLAYER_MAX_HP, BALL_ID, CHAIN_CUT,
} from '@channel10/shared';
import { sfx } from '@/lib/audio';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Coins, EyeOff, Gem, HelpCircle, Maximize, Menu, Minimize, Siren, Snowflake, Star, Users, ico } from './Icons';
import { enterFullscreen, exitFullscreen, isFullscreen, onFullscreenChange, toggleFullscreen } from '@/lib/fullscreen';
import { GameController, type RPlayer, type RState } from '@/game/controller';
import type { Manifest } from '@/game/textures';
import type { NetSession } from '@/lib/net';
import { getSettings } from '@/lib/profile';
import { avatarColor, portrait } from './AvatarCard';
import { Logo } from './Logo';
import { VMenu } from './MainMenu';
import { TouchControls, RotateHint, useTouchDevice } from './TouchControls';
import { OptionsPanel } from './Screens';

type Props =
  | { mode: 'online'; net: NetSession; episode: number; lobby: LobbyState | null; onExit: () => void; /** solo : relancer l'épisode */ onReplay?: () => void }
  | { mode: 'offline'; avatar: AvatarId; name: string; previewZone?: number; previewEpisode?: number; onExit: () => void };

interface Hud { st: RState; me: RPlayer | null; zone: ZoneDef; prompt: string | null; hint: string | null }

export function GameView(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [hud, setHud] = useState<Hud | null>(null);
  const [paused, setPaused] = useState(false);
  const touch = useTouchDevice();
  /** solo (en ligne) ou entraînement : la pause fige vraiment la partie */
  const solo = props.mode !== 'online' || !!props.lobby?.solo;
  const [showOpts, setShowOpts] = useState(false);
  const [zoneCard, setZoneCard] = useState<{ key: number; zone: ZoneDef } | null>(null);
  const [glitch, setGlitch] = useState(0);
  const [result, setResult] = useState<ResultMessage | null>(null);
  const [net, setNet] = useState<{ ping: number; status: string }>({ ping: 0, status: 'connected' });
  const [restartKey, setRestartKey] = useState(0);
  const [loadErr, setLoadErr] = useState('');
  const ctrlRef = useRef<GameController | null>(null);
  /** Instant de la dernière alarme (pour expliquer la reprise au poste radio). */
  const alarmAt = useRef(0);

  const ctrl = useMemo(() => {
    ctrlRef.current?.destroy();
    const c = props.mode === 'online'
      ? new GameController({ mode: 'online', net: props.net, episode: props.episode })
      : new GameController({ mode: 'offline', avatar: props.avatar, name: props.name, previewZone: props.previewZone, previewEpisode: props.previewEpisode });
    ctrlRef.current = c;
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  // Phaser est chargé uniquement côté client
  useEffect(() => {
    let game: import('phaser').Game | null = null;
    let cancelled = false;
    setReady(false); setProgress(0);
    (async () => {
      try {
        const manifest: Manifest = await (await fetch('/assets/manifest.json')).json();
        const Phaser = await import('phaser');
        const { PlayScene } = await import('@/game/PlayScene');
        if (cancelled || !host.current) return;
        game = new Phaser.Game({
          type: Phaser.AUTO, parent: host.current, width: 1280, height: 720, backgroundColor: '#0c0714',
          scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
          render: { antialias: true, powerPreference: 'high-performance' },
          fps: { target: 60 }, banner: false, audio: { noAudio: true },
        });
        game.scene.add('play', PlayScene, true, { ctrl, manifest, onProgress: (p: number) => setProgress(p), onReady: () => setReady(true) });
        (window as unknown as { __c10?: unknown }).__c10 = { ctrl, game };
      } catch (e) {
        setLoadErr(String((e as Error).message ?? e));
      }
    })();
    return () => { cancelled = true; game?.destroy(true); ctrl.destroy(); };
  }, [ctrl]);

  // pause locale (n'arrête pas la simulation des autres)
  useEffect(() => {
    ctrl.keyboard.onPause = () => setPaused((p) => !p);
    return () => { ctrl.keyboard.onPause = null; };
  }, [ctrl]);
  useEffect(() => {
    ctrl.setPaused(paused, solo);
    if (props.mode === 'online' && solo) props.net.send(MSG.pause, paused);
    if (!paused) setShowOpts(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, ctrl, solo]);

  // résultats (en ligne)
  useEffect(() => {
    if (props.mode !== 'online') return;
    const offs = [
      props.net.on<ResultMessage>('result', (r) => setResult(r)),
      props.net.on<string>('status', (s) => setNet((n) => ({ ...n, status: s }))),
    ];
    return () => offs.forEach((o) => o());
  }, [props]);

  useEffect(() => {
    const f = (e: { t: string }) => { if (e.t === 'alarm') alarmAt.current = Date.now(); };
    ctrl.eventListeners.add(f);
    return () => { ctrl.eventListeners.delete(f); };
  }, [ctrl]);

  // HUD rafraîchi à 10 Hz depuis l'état rendu
  useEffect(() => {
    let lastZone = -1;
    const t = setInterval(() => {
      const st = ctrl.lastRenderState;
      if (!st) return;
      const zone = ctrl.zoneDef(st.zone);
      if (st.zone !== lastZone) {
        lastZone = st.zone;
        setZoneCard({ key: Date.now(), zone });
        setGlitch(Date.now());
      }
      const me = ctrl.me(st);
      setHud({ st, me, zone, prompt: me ? contextPrompt(st, me, zone) : null, hint: me ? zoneHint(me, zone, st.switches.has(SOLO_SWITCH)) : null });
      if (props.mode === 'online') setNet((n) => ({ ...n, ping: props.net.latency }));
    }, 100);
    return () => clearInterval(t);
  }, [ctrl, props]);

  // plein écran : tout de suite si le navigateur l'accepte, sinon au premier clic ou à la première touche ;
  // on en sort en quittant la partie
  const [fs, setFs] = useState(false);
  useEffect(() => {
    setFs(isFullscreen());
    const off = onFullscreenChange(setFs);
    if (!getSettings().fullscreen) return () => { off(); void exitFullscreen(); };
    let armed = true;
    const first = (e: Event) => {
      if (!armed || (e.target as Element | null)?.closest?.('[data-fs-btn]')) return; // le bouton plein écran gère lui-même
      armed = false; void enterFullscreen();
    };
    void enterFullscreen().then((ok) => { if (ok) armed = false; });
    window.addEventListener('keydown', first, true);
    window.addEventListener('pointerdown', first, true);
    return () => {
      off();
      window.removeEventListener('keydown', first, true);
      window.removeEventListener('pointerdown', first, true);
      void exitFullscreen();
    };
  }, []);

  const isOnline = props.mode === 'online';
  const isHost = isOnline && props.net.isHost;
  const offlineDone = !isOnline && hud?.st.phase === 'victory';
  const settings = getSettings();
  const epTitle = isOnline || props.previewZone !== undefined ? EPISODES.find((e) => e.number === ctrl.episode.number)?.title : 'Entraînement';

  return (
    <div className={`game-root${touch ? ' touch' : ''}`}>
      <div className="game-canvas" ref={host} aria-label="Zone de jeu" />
      {glitch > 0 && <div key={glitch} className="glitch" aria-hidden />}
      {!ready && (
        <div className="loading">
          <div style={{ textAlign: 'center' }}>
            <Logo small />
            <div className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)}><i style={{ width: `${progress * 100}%` }} /></div>
            <p>{loadErr ? `Erreur de chargement : ${loadErr}` : 'Chargement…'}</p>
          </div>
        </div>
      )}

      {ready && hud && (
        <div className="hud">
          {hud.me && <MeHud me={hud.me} cold={hud.zone.cold} skin={ctrl.episode.skin} zone={hud.zone} />}
          <div className="mates">
            {hud.st.players.filter((p) => !p.isMe).map((p) => <MateHud key={p.id} p={p} skin={ctrl.episode.skin} />)}
          </div>
          {hud.st.sys.alert !== undefined && <AlertGauge st={hud.st} />}
          {hud.st.sys.loot !== undefined && <LootChip st={hud.st} />}
          <HackOverlay ctrl={ctrl} solo={solo} />
          <div className="hud-right">
            <span className="chip">{epTitle} · {hud.zone.name}</span>
            {hud.zone.cold && <span className="chip" title="Zone glaciale"><Snowflake {...ico()} /> Froid</span>}
            {isOnline && !solo && <span className="chip" aria-label="Nombre de joueurs"><Users {...ico()} /> {hud.st.players.filter((p) => p.status !== 'away').length}</span>}
            <button type="button" data-fs-btn className="chip hud-btn" aria-label={fs ? 'Quitter le plein écran' : 'Plein écran'} title={fs ? 'Quitter le plein écran' : 'Plein écran'}
              onMouseDown={(e) => e.preventDefault()} onClick={() => { void toggleFullscreen(); }}>{fs ? <Minimize {...ico()} /> : <Maximize {...ico()} />}</button>
            <button type="button" className="chip hud-btn" aria-label="Menu pause (Échap)" title="Pause, options et retour à l'accueil (Échap)"
              onMouseDown={(e) => e.preventDefault()} onClick={() => setPaused(true)}><Menu {...ico()} /> Menu</button>
          </div>
          {zoneCard && (
            <div className="zone-card" key={zoneCard.key}>
              <div className="z1">{zoneCard.zone.subtitle}</div>
              <div className="z2">{zoneCard.zone.name}</div>
              <div className="z3">{zoneCard.zone.objective}</div>
            </div>
          )}
          {hud.st.phase === 'wipe' && (
            <div className="banner">{Date.now() - alarmAt.current < 6000 ? 'Repérés ! Retour au dernier drapeau…' : 'Équipe éliminée — reprise de la zone…'}</div>
          )}
          {hud.st.phase === 'transition' && <div className="banner">Zone suivante…</div>}
          {hud.st.phase === 'playing' && hud.me?.status === 'down' && <div className="banner" style={{ fontSize: 28 }}>À terre ! Un coéquipier peut vous relever (F) · {Math.ceil(hud.me.statusTimer / 60)} s</div>}
          {hud.st.phase === 'playing' && hud.me?.status === 'dead' && <div className="banner" style={{ fontSize: 28 }}>Retour au checkpoint dans {Math.ceil(hud.me.statusTimer / 60)} s…</div>}
          {hud.prompt && <div className="prompt" dangerouslySetInnerHTML={{ __html: touch ? touchText(hud.prompt) : hud.prompt }} />}
          {settings.showHints && hud.hint && <div className="hint">{touch ? touchText(hud.hint) : hud.hint}</div>}
          {isOnline && <div className={`netbadge${net.status !== 'connected' || net.ping > 200 ? ' bad' : ''}`}>{net.status === 'reconnecting' ? 'Reconnexion…' : `${net.ping} ms`}</div>}
        </div>
      )}

      {ready && touch && !paused && !result && !offlineDone && <TouchControls />}
      {touch && <RotateHint />}

      {paused && !result && !offlineDone && (
        <div className="overlay" role="dialog" aria-label="Pause">
          <div className="modal">
            <h2 className="title">Pause</h2>
            <p className="subtitle">{solo ? 'Partie en pause.' : 'La partie continue pour vos coéquipiers.'}</p>
            {showOpts ? <OptionsPanel onClose={() => setShowOpts(false)} /> : (
              <VMenu items={[
                { label: 'Reprendre', onSelect: () => setPaused(false) },
                ...(hud?.st.phase === 'playing' && hud.me?.status === 'alive' && hud.st.chase == null
                  ? [{ label: 'Revenir au dernier checkpoint', onSelect: () => { ctrl.returnToCheckpoint(); setPaused(false); } }] : []),
                { label: fs ? 'Quitter le plein écran' : 'Plein écran', onSelect: () => { void toggleFullscreen(); } },
                { label: 'Options', onSelect: () => setShowOpts(true) },
                ...(!isOnline ? [{ label: 'Recommencer', onSelect: () => { setPaused(false); setRestartKey((k) => k + 1); } }] : []),
                { label: isOnline ? 'Quitter la partie (accueil)' : 'Retour à l\'accueil', onSelect: props.onExit },
              ]} />
            )}
          </div>
        </div>
      )}

      {(result || offlineDone) && (
        <div className="overlay" role="dialog" aria-label="Résultats">
          <div className="modal">
            <div className="subtitle" style={{ margin: 0 }}>{result ? `Épisode ${String(result.episode).padStart(2, '0')} · ${epTitle}` : 'Entraînement'}</div>
            <h2 className="title">{result ? 'Épisode terminé !' : 'Parcours terminé !'}</h2>
            {result && (
              <>
                <div className="stars-big" aria-label={`${result.stars} étoiles`}>{[1, 2, 3].map((i) => <span key={i} className={i <= result.stars ? '' : 'off'}><Star {...ico({ fill: 'currentColor' })} /></span>)}</div>
                <div className="stat-row">
                  <span><b>{fmtTime(result.time)}</b>temps</span>
                  <span><b>{result.deaths}</b>chutes</span>
                  <span><b>{result.wipes}</b>reprises</span>
                </div>
                <p><Gem {...ico()} /> Fragment de télécommande n°{result.fragment} récupéré !</p>
              </>
            )}
            {result ? (
              <VMenu items={props.mode === 'online' && props.onReplay ? [
                { label: 'Rejouer l\'épisode', onSelect: props.onReplay },
                { label: 'Retour à l\'accueil', onSelect: props.onExit },
              ] : [
                ...(isHost ? [{ label: 'Retour au salon', onSelect: () => props.mode === 'online' && props.net.send('lobbyReturn') }] : []),
                { label: 'Quitter le salon', onSelect: props.onExit },
              ]} />
            ) : (
              <VMenu items={[
                { label: 'Recommencer', onSelect: () => setRestartKey((k) => k + 1) },
                { label: 'Retour au menu', onSelect: props.onExit },
              ]} />
            )}
            {result && !isHost && !solo && <p className="subtitle">L&apos;hôte peut ramener tout le monde au salon.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function fmtTime(s: number) { return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

function MeHud({ me, cold, skin, zone }: { me: RPlayer; cold: boolean; skin?: string; zone: ZoneDef }) {
  const loot = me.carrying?.startsWith('loot:') ? lootType(zone, me.carrying.slice(5)) : null;
  return (
    <div className="hud-me" style={{ ['--c' as string]: avatarColor(me.avatar) }}>
      <div className="avatar-bubble" style={{ backgroundImage: `url(${portrait(me.avatar, skin)})` }} />
      <div>
        <Hearts hp={me.hp} />
        {me.hidden && !me.busy && <div className="warmth-label"><EyeOff {...ico()} /> Caché</div>}
        {loot && <div className="warmth-label"><Coins {...ico()} /> {LOOT_CARRY[loot].label} · vous êtes ralenti</div>}
        {cold && (
          <>
            <div className="warmth" aria-label={`Chaleur ${Math.round(me.warmth)} %`}><i style={{ width: `${me.warmth}%` }} /></div>
            <div className="warmth-label">{me.warmth < 25 ? 'Vous gelez ! Rapprochez-vous d\'une flamme' : 'Chaleur'}</div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Cœurs dessinés en SVG : le caractère ♥ est rendu en emoji rouge sur certains systèmes (macOS, Windows, mobiles),
 * qui ignore la couleur CSS : les cœurs vides paraissaient alors pleins.
 */
function Hearts({ hp, small = false }: { hp: number; small?: boolean }) {
  const n = Math.max(0, Math.min(PLAYER_MAX_HP, hp));
  return (
    <div className={`hearts${small ? ' small' : ''}`} role="img" aria-label={`${n} ${n > 1 ? 'cœurs' : 'cœur'} sur ${PLAYER_MAX_HP}`}>
      {Array.from({ length: PLAYER_MAX_HP }, (_, i) => (
        <svg key={i} className={`heart${i < n ? '' : ' empty'}`} viewBox="0 0 24 22" aria-hidden="true">
          <path d="M12 21.2 10.4 19.8C4.6 14.6 1 11.3 1 7.2 1 3.9 3.6 1.3 6.9 1.3c1.9 0 3.7.9 5.1 2.3 1.4-1.4 3.2-2.3 5.1-2.3 3.3 0 5.9 2.6 5.9 5.9 0 4.1-3.6 7.4-9.4 12.6L12 21.2Z" />
        </svg>
      ))}
    </div>
  );
}

function MateHud({ p, skin }: { p: RPlayer; skin?: string }) {
  const st = p.status === 'down' ? 'À TERRE — F pour relever' : p.status === 'dead' ? 'au checkpoint…' : p.status === 'away' ? 'déconnecté…' : null;
  return (
    <div className="mate" style={{ ['--c' as string]: avatarColor(p.avatar) }}>
      <div className="avatar-bubble" style={{ backgroundImage: `url(${portrait(p.avatar, skin)})` }} />
      <span>{p.name}</span>
      {st ? <span className="st bad">{st}</span> : <Hearts hp={p.hp} small />}
    </div>
  );
}

/** Jauge d'alerte de l'épisode 2 : paliers (gardes plus rapides, caméras plus vives), puis alarme. */
function AlertGauge({ st }: { st: RState }) {
  const a = st.sys.alert as { lv: number; alarm: number };
  const tier = alertTier(a.lv);
  const label = a.alarm ? 'ALARME' : tier === 2 ? 'Alerte rouge' : tier === 1 ? 'Méfiance' : 'Discret';
  return (
    <div className={`alert-gauge t${a.alarm ? 3 : tier}`} role="meter" aria-label={`Alerte ${a.lv} %`} aria-valuenow={a.lv} aria-valuemin={0} aria-valuemax={100}>
      <span className="alert-label"><Siren {...ico()} /> {label}</span>
      <div className="alert-bar">
        <i style={{ width: `${Math.min(100, a.lv)}%` }} />
        <b style={{ left: `${ALERT.tier1}%` }} /><b style={{ left: `${ALERT.tier2}%` }} />
      </div>
    </div>
  );
}

function LootChip({ st }: { st: RState }) {
  const l = st.sys.loot as { dep: [string, number, number][] };
  if (!l.dep.length) return null;
  const [, count, need] = l.dep[0];
  return <div className="loot-chip"><Coins {...ico()} /> Butin déposé : <b>{Math.min(count, need)} / {need}</b>{count >= need && <> <Check {...ico()} /></>}</div>;
}

const LOOT_NAME: Record<string, string> = { cash: 'la liasse', bag: 'le sac de butin', gold: "le lingot d'or" };
const ARROW = { U: ArrowUp, D: ArrowDown, L: ArrowLeft, R: ArrowRight } as const;

/** Mini-jeu de piratage : séquence de flèches à taper (état lu dans la simulation, rafraîchi à 30 Hz). */
function HackOverlay({ ctrl, solo }: { ctrl: GameController; solo: boolean }) {
  const [run, setRun] = useState<{ seq: string; progress: number; timer: number; mode: string; reveal: number; limit: number } | null>(null);
  const last = useRef<{ seq: string; progress: number } | null>(null);
  useEffect(() => {
    const t = setInterval(() => {
      const st = ctrl.lastRenderState;
      const h = st?.sys.hacking as { runs: [string, string, string, number, number, string?, number?, number?][] } | undefined;
      const r = h?.runs.find((x) => x[0] === ctrl.myId);
      const next = r ? { seq: r[2], progress: r[3], timer: r[4], mode: r[5] ?? 'arrows', reveal: r[6] ?? 0, limit: r[7] ?? hackTimeLimit(r[2].length, solo) } : null;
      const prev = last.current;
      if (next && prev && next.seq === prev.seq && next.progress > prev.progress) sfx.key();
      last.current = next;
      setRun(next);
    }, 33);
    return () => clearInterval(t);
  }, [ctrl]);
  if (!run) return null;
  const frac = Math.max(0, Math.min(1, run.timer / run.limit));
  // mémoire : les flèches restantes sont masquées dès la fin de l'observation
  const hidden = run.mode === 'memory' && run.reveal === 0;
  const title = run.mode === 'memory' ? (hidden ? 'De mémoire !' : 'Mémorisez le code…') : run.mode === 'mirror' ? 'Code inversé' : 'Piratage en cours…';
  const help = run.mode === 'memory'
    ? <>Retenez la séquence, puis tapez-la de tête · la première touche la masque</>
    : run.mode === 'mirror' ? <>Tapez la direction <b>opposée</b> à chaque flèche (↑ → ↓, ← → →)</> : <>Tapez les flèches dans l&apos;ordre</>;
  return (
    <div className="hack" role="dialog" aria-label="Piratage du terminal">
      <div className="hack-title">{title}</div>
      <div className={`hack-seq${run.mode === 'mirror' ? ' mirror' : ''}`}>
        {run.seq.split('').map((k, i) => {
          const A = ARROW[k as keyof typeof ARROW];
          const cls = i < run.progress ? 'done' : i === run.progress ? 'cur' : '';
          return <span key={i} className={cls}>{hidden && i >= run.progress ? <HelpCircle {...ico({ strokeWidth: 3 })} /> : <A {...ico({ strokeWidth: 3 })} />}</span>;
        })}
      </div>
      <div className="hack-timer"><i style={{ width: `${frac * 100}%` }} className={frac < 0.3 ? 'low' : ''} /></div>
      <div className="hack-help">{help} · une erreur fait monter l&apos;alerte · <span className="kbd">E</span> abandonner</div>
    </div>
  );
}

const K = (k: string) => `<span class="kbd">${k}</span>`;

/** Commandes tactiles : remplace les touches de déplacement du clavier (E et F ont leur bouton du même nom). */
function touchText(t: string): string {
  return t
    .replace(/Q\s*\/\s*D,\s*A\/D ou ←\/→ : bouger · Espace \/ Z \/ W \/ ↑ : sauter/, 'Stick : bouger · bouton Saut : sauter')
    .replace(/Q \/ D ou ← \/ → pour bouger · Espace pour sauter/, 'Stick pour bouger · bouton Saut pour sauter')
    .replace(/\(Z \/ W \/ ↑\)/g, '(stick vers le haut)')
    .replace(/Z \/ W \/ ↑ :/g, 'Stick vers le haut :')
    .replace(`${K('S')} / ${K('↓')}`, 'Stick vers le bas :')
    .replace(`${K('←')} / ${K('→')}`, 'Stick :')
    .replace(/\(S \/ ↓\)/g, '(stick vers le bas)');
}

/** Action contextuelle (indication seulement : c'est le serveur qui décide). */
function contextPrompt(st: RState, me: RPlayer, z: ZoneDef): string | null {
  if (me.status !== 'alive') return null;
  const cx = me.x + PLAYER_W / 2, cy = me.y + PLAYER_H / 2;
  const near = (x: number, y: number, r = INTERACT_RANGE) => Math.abs(x - cx) < r && Math.abs(y - cy) < r + 30;
  const down = st.players.find((o) => !o.isMe && o.status === 'down' && Math.abs(o.x - me.x) < REVIVE_RANGE);
  if (down) return `${K('F')} maintenir pour relever ${down.name}`;
  const rider = st.players.find((o) => !o.isMe && o.status === 'alive' && Math.abs(o.x - me.x) < 24 && Math.abs(o.y + PLAYER_H - me.y) < 6);
  if (rider) return `${K('F')} courte échelle pour ${rider.name}`;
  if (me.carrying?.startsWith('torch:')) {
    const br = entitiesOf(z, 'brazier').find((b) => !st.switches.has(b.id) && near(b.x, b.y - 40, 90));
    return br ? `${K('E')} allumer le brasero` : `${K('E')} poser la torche`;
  }
  // épisode 3 : évasion
  const hooks = (st.sys.hooks as { h: [string, number, number, number][] } | undefined)?.h ?? [];
  if (hooks.some(([pid]) => pid === me.id)) return `${K('←')} / ${K('→')} se balancer · ${K('Saut')} lâcher`;
  if (me.carrying === 'crate:' + BALL_ID) return `${K('E')} poser le boulet`;
  if (me.carrying?.startsWith('crate:beam')) return `${K('E')} poser l'étai sous le plafond fissuré`;
  if (me.carrying?.startsWith('crate:')) return `${K('E')} poser la caisse`;
  const digging = (st.sys.dig as { d: [string, string, number][] } | undefined)?.d.find(([pid]) => pid === me.id);
  if (digging) return `${K('E')} maintenu : vous creusez… ${digging[2]} %`;
  // épisode 2 : infiltration
  if (me.busy) return null; // piratage (fenêtre dédiée) ou conduit
  if (me.carrying?.startsWith('loot:')) {
    const t = lootType(z, me.carrying.slice(5));
    const vent = entitiesOf(z, 'vent').some((v) => near(v.x, v.y - 40, 60));
    return vent ? 'Trop chargé pour le conduit : posez le butin' : `${K('E')} lâcher ${t ? LOOT_NAME[t] : 'le butin'} · portez-le jusqu'au dépôt`;
  }
  const term = entitiesOf(z, 'terminal').find((t) => !st.switches.has(t.id) && near(t.x, t.y - 40, 64));
  if (term) return `${K('E')} pirater le terminal${term.mode === 'memory' ? ' (mémoire)' : term.mode === 'mirror' ? ' (code inversé)' : ''}`;
  const relic = entitiesOf(z, 'relic').find((r) => !st.switches.has(r.id) && near(r.x, r.y - 40, 70));
  if (relic) return `${K('E')} prendre le fragment de télécommande${z.episode === 2 ? " · l'alarme va sonner !" : ''}`;
  const cutter = !st.switches.has(CHAIN_CUT) && entitiesOf(z, 'cutter').find((k) => near(k.x, k.y - 40, 80));
  if (cutter) return `${K('E')} couper la chaîne · vous serez libres`;
  const bars = entitiesOf(z, 'bars').find((b) => !st.switches.has(b.id) && Math.abs(b.x - cx) < 260 && Math.abs(b.y - (me.y + PLAYER_H)) < 40);
  if (bars) {
    const solo = st.crates.some((c) => c.id === BALL_ID);
    return Math.abs(bars.x - cx) < 60
      ? (solo ? `Posez le boulet contre l'anneau, reculez et maintenez ${K('F')}` : `${K('F')} maintenir : s'agripper à l'anneau`)
      : `${K('F')} maintenir en reculant : tirer la chaîne`;
  }
  const dirt = entitiesOf(z, 'dirt').find((d) => !st.switches.has(d.id) && (me.facing > 0 ? d.x - (me.x + PLAYER_W) : me.x - (d.x + d.w)) >= -4
    && (me.facing > 0 ? d.x - (me.x + PLAYER_W) : me.x - (d.x + d.w)) <= 26 && me.y + PLAYER_H > d.y + 6);
  if (dirt && !me.carrying) return `${K('E')} maintenir pour creuser`;
  const worn = (st.sys.disguise as { u: string[] } | undefined)?.u ?? [];
  const uni = entitiesOf(z, 'uniform').find((u) => near(u.x, u.y - 60));
  if (uni) {
    if (worn.includes(me.id)) return `${K('E')} reposer l'uniforme`;
    const other = st.players.find((o) => worn.includes(o.id));
    return other ? `Uniforme déjà porté par ${other.name}` : `${K('E')} enfiler l'uniforme de gardien · un seul pour l'équipe`;
  }
  const reader = entitiesOf(z, 'reader').find((r) => !st.switches.has(r.id) && near(r.x, r.y - 50));
  if (reader) return worn.includes(me.id) ? `${K('E')} badger` : "Badge de gardien requis : il faut l'uniforme";
  const chained = !!z.chain && !st.switches.has(CHAIN_CUT);
  const hook = !chained && !me.carrying && entitiesOf(z, 'hook').find((k) => Math.abs(k.x - cx) < 260 && k.y < me.y && me.y - k.y < 380);
  if (hook) return `Sautez vers le crochet puis ${K('E')} en l'air pour l'attraper`;
  const panel = entitiesOf(z, 'panel').find((pn) => !st.switches.has(pn.group) && !st.switches.has(pn.id) && near(pn.x, pn.y - 40, 64));
  if (panel) return `${K('E')} activer le panneau · tous en même temps !`;
  const lootIt = (st.sys.loot as { it: [string, number, number, string, number][] } | undefined)?.it
    .find(([, x, y, h, d]) => !h && !d && near(x + 22, y + 18, 64));
  if (lootIt) { const t = lootType(z, lootIt[0]); return `${K('E')} ramasser ${t ? LOOT_NAME[t] : 'le butin'}`; }
  const vent = entitiesOf(z, 'vent').find((v) => near(v.x, v.y - 40, 60));
  if (vent) return `${K('E')} se glisser dans le conduit`;
  const hide = entitiesOf(z, 'hide').find((h) => cx > h.x && cx < h.x + h.w && Math.abs(me.y + PLAYER_H - h.y) < 10);
  if (hide) return me.hidden ? 'Caché : restez immobile' : `${K('S')} / ${K('↓')} s'accroupir pour se cacher`;
  const lever = entitiesOf(z, 'lever').find((l) => !st.switches.has(l.id) && near(l.x, l.y - 30));
  if (lever) return `${K('E')} actionner le levier${lever.hold ? ` · retombe après ${Math.round(lever.hold / 60)} s` : ''}`;
  const torch = st.torches.find((t) => !t.holder && near(t.x, t.y - 30, 80));
  if (torch) return `${K('E')} prendre la torche`;
  const crate = st.crates.find((c) => !c.carriedBy && near(c.x + CRATE_SIZE / 2, c.y + CRATE_SIZE / 2, INTERACT_RANGE + 10));
  if (crate) return crate.id === BALL_ID ? `${K('E')} porter le boulet · plus lent` : crate.id.startsWith('beam') ? `${K('E')} porter l'étai` : `${K('E')} porter la caisse`;
  const ex = z.exit;
  if (cx > ex.x - 20 && cx < ex.x + ex.w + 20 && cy > ex.y) {
    const waiting = st.players.filter((p) => p.status !== 'away' && !(p.x + PLAYER_W > ex.x && p.x < ex.x + ex.w)).length;
    return waiting ? `En attente de ${waiting} coéquipier${waiting > 1 ? 's' : ''}…` : null;
  }
  return null;
}

function zoneHint(me: RPlayer, z: ZoneDef, solo: boolean): string | null {
  const cx = me.x + PLAYER_W / 2, cy = me.y + PLAYER_H / 2;
  const h = entitiesOf(z, 'hint').find((h) => cx >= h.x && cx <= h.x + h.w && cy >= h.y && cy <= h.y + h.h);
  return (solo && h?.solo) || h?.text || null;
}
