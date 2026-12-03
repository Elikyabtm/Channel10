'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SOLO_SWITCH,
  CRATE_SIZE, EPISODES, INTERACT_RANGE, MSG, PLAYER_H, PLAYER_W, REVIVE_RANGE, entitiesOf,
  type AvatarId, type LobbyState, type ResultMessage, type ZoneDef,
  PLAYER_MAX_HP,
} from '@channel10/shared';
import { GameController, type RPlayer, type RState } from '@/game/controller';
import type { Manifest } from '@/game/textures';
import type { NetSession } from '@/lib/net';
import { getSettings } from '@/lib/profile';
import { avatarColor, portrait } from './AvatarCard';
import { Logo } from './Logo';
import { VMenu } from './MainMenu';
import { OptionsPanel } from './Screens';

type Props =
  | { mode: 'online'; net: NetSession; episode: number; lobby: LobbyState | null; onExit: () => void; /** solo : relancer l'épisode */ onReplay?: () => void }
  | { mode: 'offline'; avatar: AvatarId; name: string; previewZone?: number; onExit: () => void };

interface Hud { st: RState; me: RPlayer | null; zone: ZoneDef; prompt: string | null; hint: string | null }

export function GameView(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [hud, setHud] = useState<Hud | null>(null);
  const [paused, setPaused] = useState(false);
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

  const ctrl = useMemo(() => {
    ctrlRef.current?.destroy();
    const c = props.mode === 'online'
      ? new GameController({ mode: 'online', net: props.net, episode: props.episode })
      : new GameController({ mode: 'offline', avatar: props.avatar, name: props.name, previewZone: props.previewZone });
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

  const isOnline = props.mode === 'online';
  const isHost = isOnline && props.net.isHost;
  const offlineDone = !isOnline && hud?.st.phase === 'victory';
  const settings = getSettings();
  const epTitle = isOnline ? EPISODES.find((e) => e.number === props.episode)?.title : 'Entraînement';

  return (
    <div className="game-root">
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
          {hud.me && <MeHud me={hud.me} cold={hud.zone.cold} />}
          <div className="mates">
            {hud.st.players.filter((p) => !p.isMe).map((p) => <MateHud key={p.id} p={p} />)}
          </div>
          <div className="hud-right">
            <span className="chip">{epTitle} · {hud.zone.name}</span>
            {hud.zone.cold && <span className="chip" title="Zone glaciale">❄️ Froid</span>}
            {isOnline && !solo && <span className="chip" aria-label="Nombre de joueurs">👥 {hud.st.players.filter((p) => p.status !== 'away').length}</span>}
            <button type="button" className="chip hud-btn" aria-label="Menu pause (Échap)" title="Pause, options et retour à l'accueil (Échap)"
              onMouseDown={(e) => e.preventDefault()} onClick={() => setPaused(true)}>☰ Menu</button>
          </div>
          {zoneCard && (
            <div className="zone-card" key={zoneCard.key}>
              <div className="z1">{zoneCard.zone.subtitle}</div>
              <div className="z2">{zoneCard.zone.name}</div>
              <div className="z3">{zoneCard.zone.objective}</div>
            </div>
          )}
          {hud.st.phase === 'wipe' && <div className="banner">Équipe éliminée — reprise de la zone…</div>}
          {hud.st.phase === 'transition' && <div className="banner">Zone suivante…</div>}
          {hud.st.phase === 'playing' && hud.me?.status === 'down' && <div className="banner" style={{ fontSize: 28 }}>À terre ! Un coéquipier peut vous relever (F) · {Math.ceil(hud.me.statusTimer / 60)} s</div>}
          {hud.st.phase === 'playing' && hud.me?.status === 'dead' && <div className="banner" style={{ fontSize: 28 }}>Retour au checkpoint dans {Math.ceil(hud.me.statusTimer / 60)} s…</div>}
          {hud.prompt && <div className="prompt" dangerouslySetInnerHTML={{ __html: hud.prompt }} />}
          {settings.showHints && hud.hint && <div className="hint">{hud.hint}</div>}
          {isOnline && <div className={`netbadge${net.status !== 'connected' || net.ping > 200 ? ' bad' : ''}`}>{net.status === 'reconnecting' ? 'Reconnexion…' : `${net.ping} ms`}</div>}
        </div>
      )}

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
                <div className="stars-big" aria-label={`${result.stars} étoiles`}>{[1, 2, 3].map((i) => <span key={i} className={i <= result.stars ? '' : 'off'}>★</span>)}</div>
                <div className="stat-row">
                  <span><b>{fmtTime(result.time)}</b>temps</span>
                  <span><b>{result.deaths}</b>chutes</span>
                  <span><b>{result.wipes}</b>reprises</span>
                </div>
                <p>💎 Fragment de télécommande n°{result.fragment} récupéré !</p>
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

function MeHud({ me, cold }: { me: RPlayer; cold: boolean }) {
  return (
    <div className="hud-me" style={{ ['--c' as string]: avatarColor(me.avatar) }}>
      <div className="avatar-bubble" style={{ backgroundImage: `url(${portrait(me.avatar)})` }} />
      <div>
        <Hearts hp={me.hp} />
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

function MateHud({ p }: { p: RPlayer }) {
  const st = p.status === 'down' ? 'À TERRE — F pour relever' : p.status === 'dead' ? 'au checkpoint…' : p.status === 'away' ? 'déconnecté…' : null;
  return (
    <div className="mate" style={{ ['--c' as string]: avatarColor(p.avatar) }}>
      <div className="avatar-bubble" style={{ backgroundImage: `url(${portrait(p.avatar)})` }} />
      <span>{p.name}</span>
      {st ? <span className="st bad">{st}</span> : <Hearts hp={p.hp} small />}
    </div>
  );
}

const K = (k: string) => `<span class="kbd">${k}</span>`;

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
  if (me.carrying?.startsWith('crate:')) return `${K('E')} poser la caisse`;
  const lever = entitiesOf(z, 'lever').find((l) => !st.switches.has(l.id) && near(l.x, l.y - 30));
  if (lever) return `${K('E')} actionner le levier`;
  const torch = st.torches.find((t) => !t.holder && near(t.x, t.y - 30, 80));
  if (torch) return `${K('E')} prendre la torche`;
  const crate = st.crates.find((c) => !c.carriedBy && near(c.x + CRATE_SIZE / 2, c.y + CRATE_SIZE / 2, INTERACT_RANGE + 10));
  if (crate) return `${K('E')} porter la caisse`;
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
