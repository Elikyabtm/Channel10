'use client';
import { useEffect, useState } from 'react';
import { AVATARS, EPISODES, MSG, getEpisode, type AvatarId, type LobbyState } from '@channel10/shared';
import { AvatarCard, portrait } from './AvatarCard';
import { Logo } from './Logo';
import { VMenu } from './MainMenu';
import type { NetSession } from '@/lib/net';
import { fetchProgress, getName, getSettings, isUnlocked, saveSettings, setName, type ServerProgress, type Settings } from '@/lib/profile';
import { CATALOG, artBackground } from '@/lib/catalog';
import { useProgress } from './Home';
import { Check, ChevronLeft, Gem, Lock, Play, Users, ico } from './Icons';
import { sfx } from '@/lib/audio';
import { authEnabled, requestPasswordReset, setNewPassword, signIn, signOut, signUp, useAccount, useRecovery } from '@/lib/auth';

/* -------------------------------------------------------------- Multijoueur */
/** Multijoueur : pseudo puis création / jonction d'un salon privé. */
export function MultiScreen({ net, onJoined, back }: { net: NetSession; onJoined: () => void; back: () => void }) {
  const [name, setN] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => setN(getName()), []);
  const run = async (f: () => Promise<unknown>) => {
    if (!name.trim()) { setErr('Choisissez un pseudo.'); return; }
    setName(name.trim()); setBusy(true); setErr('');
    try { await f(); onJoined(); }
    catch (e) {
      const m = String((e as Error)?.message ?? e);
      setErr(/not found|introuvable|locked|déjà lancée/i.test(m) ? 'Salon introuvable, complet ou déjà en partie.' : `Connexion impossible au serveur (${m}).`);
    } finally { setBusy(false); }
  };
  return (
    <>
      <h1 className="title">Multijoueur</h1>
      <p className="subtitle">Coopération en ligne de 2 à 4 joueurs · salon privé avec code</p>
      <div className="panel" style={{ display: 'grid', gap: 16, minWidth: 'min(460px, 90%)' }}>
        <div className="field">
          <label htmlFor="pseudo">Pseudo</label>
          <input id="pseudo" className="input" maxLength={16} value={name} onChange={(e) => setN(e.target.value)} placeholder="Votre pseudo" autoComplete="nickname" />
        </div>
        <button className="btn primary" disabled={busy} onClick={() => run(() => net.create())}>Créer un salon privé</button>
        <div className="or" aria-hidden="true">— ou —</div>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <input aria-label="Code du salon" className="input code" maxLength={5} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="CODE" />
          <button className="btn" disabled={busy || code.length !== 5} onClick={() => run(() => net.join(code))}>Rejoindre</button>
        </div>
        <p className="error" role="alert">{err}</p>
      </div>
      <button className="btn ghost back" onClick={back}><ChevronLeft {...ico()} /> Retour</button>
    </>
  );
}

/* -------------------------------------------------------------- Choix de l'épisode */
/** Épisodes jouables ; ceux dont l'épisode précédent n'est pas terminé sont verrouillés. */
export function EpisodePicker({ value, onChange, prog, disabled = false }: {
  value: number; onChange: (n: number) => void; prog: ServerProgress | null; disabled?: boolean;
}) {
  return (
    <div className="ep-picker" role="radiogroup" aria-label="Épisode">
      {CATALOG.filter((e) => e.available).map((e) => {
        const ok = isUnlocked(prog, e.number);
        return (
          <button key={e.number} role="radio" aria-checked={value === e.number} className={`ep-pick${value === e.number ? ' on' : ''}${ok ? '' : ' locked'}`}
            disabled={disabled || !ok} onClick={() => { sfx.click(); onChange(e.number); }} style={{ backgroundImage: artBackground(e, 'vignette') }}
            title={ok ? e.title : `Terminez l'épisode ${e.number - 1} pour débloquer ${e.title}`}>
            <span className="ep-pick-num">Épisode {String(e.number).padStart(2, '0')}</span>
            <span className="ep-pick-title">{e.title}</span>
            {!ok && <span className="ep-pick-lock"><Lock {...ico()} /> Terminez l&apos;épisode {e.number - 1}</span>}
            {prog?.fragments.includes(e.number) && <span className="ep-pick-done" aria-label="Terminé"><Check {...ico()} /></span>}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------- Solo : « Qui joue ? » */
/** Solo : choix du héros façon profils de streaming, pseudo, puis la partie démarre directement. */
export function SoloScreen({ start, back, episode, setEpisode }: {
  start: (name: string, avatar: AvatarId, episode: number) => Promise<void>; back: () => void; episode: number; setEpisode: (n: number) => void;
}) {
  const prog = useProgress();
  // épisode verrouillé (lien direct, progression perdue) : on revient au premier
  useEffect(() => { if (prog && !isUnlocked(prog, episode)) setEpisode(1); }, [prog, episode, setEpisode]);
  const skin = getEpisode(episode)?.skin;
  const [name, setN] = useState('');
  const [a, setA] = useState<AvatarId>('aya');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { setN(getName()); }, []);
  const go = async () => {
    if (!name.trim()) { setErr('Choisissez un pseudo.'); return; }
    setBusy(true); setErr('');
    try { await start(name.trim(), a, episode); }
    catch (e) { setErr(String((e as Error)?.message ?? e)); setBusy(false); }
  };
  return (
    <div className="who-plays">
      <h1 className="who-title">Qui joue ?</h1>
      <EpisodePicker value={episode} onChange={setEpisode} prog={prog} disabled={busy} />
      <div className="profiles" role="radiogroup" aria-label="Personnage">
        {AVATARS.map((x) => (
          <button key={x.id} className={`profile${a === x.id ? ' on' : ''}`} role="radio" aria-checked={a === x.id}
            style={{ ['--c' as string]: x.color }} onClick={() => { sfx.click(); setA(x.id); }}>
            <span className="profile-pic">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={portrait(x.id, skin)} alt="" />
            </span>
            <span className="profile-name">{x.name}</span>
          </button>
        ))}
      </div>
      <div className="who-form">
        <label htmlFor="pseudo-solo" className="sr-only">Pseudo</label>
        <input id="pseudo-solo" className="input" maxLength={16} value={name} onChange={(e) => setN(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') go(); }} placeholder="Votre pseudo" autoComplete="nickname" />
        <button className="cta play" disabled={busy} onClick={go}><Play {...ico({ fill: 'currentColor' })} /> {busy ? 'Lancement…' : 'Jouer'}</button>
      </div>
      <p className="error" role="alert">{err}</p>
      <p className="muted">Partie solo · les obstacles coopératifs ont une variante pour un joueur.</p>
      <button className="btn ghost" onClick={back}>Retour à l&apos;accueil</button>
    </div>
  );
}

/* -------------------------------------------------------------- Lobby */
export function LobbyScreen({ net, lobby, leave }: { net: NetSession; lobby: LobbyState; leave: () => void }) {
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => { const off = net.on<string>('error', (e) => { setErr(e); setTimeout(() => setErr(''), 3500); }); return () => { off(); }; }, [net]);
  const me = lobby.players.find((p) => p.id === net.sessionId);
  const isHost = lobby.hostId === net.sessionId;
  const taken = new Set(lobby.players.filter((p) => p.id !== net.sessionId).map((p) => p.avatar));
  const cycle = (dir: number) => {
    if (!me) return;
    const ids = AVATARS.map((a) => a.id);
    let i = Math.max(0, ids.indexOf(me.avatar as AvatarId));
    for (let k = 0; k < 4; k++) { i = (i + dir + 4) % 4; if (!taken.has(ids[i])) { net.send(MSG.avatar, ids[i]); sfx.click(); return; } }
  };
  const solo = lobby.solo;
  const allReady = solo ? !!me?.avatar && !!me.connected
    : lobby.players.length >= lobby.minPlayers && lobby.players.every((p) => p.ready && p.connected);
  const slots = (solo ? [0] : [0, 1, 2, 3]).map((s) => lobby.players.find((p) => p.slot === s));
  const ep = EPISODES.find((e) => e.number === lobby.episode);
  const skin = getEpisode(lobby.episode)?.skin;
  const prog = useProgress();
  return (
    <>
      <div className="lobby-head">
        <div>
          <h1 className="title" style={{ margin: 0 }}>{solo ? 'Partie solo' : 'Sélection des personnages'}</h1>
          <span className="subtitle">Épisode {String(lobby.episode).padStart(2, '0')} · {ep?.title}</span>
        </div>
        {!solo && <div className="row">
          <span className="players-badge" aria-label="Nombre de joueurs"><Users {...ico()} /> {lobby.players.length} / {lobby.maxPlayers}</span>
          <button className="code-badge" title="Copier le code" onClick={() => { navigator.clipboard?.writeText(lobby.code); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
            {lobby.code}
          </button>
        </div>}
      </div>
      {isHost && !solo && (
        <EpisodePicker value={lobby.episode} prog={prog}
          onChange={(n) => net.send(MSG.episode, n)} />
      )}
      <div className="cards">
        {slots.map((p, s) => p
          ? <AvatarCard key={s} slot={s} avatar={p.avatar} skin={skin} name={p.name} me={p.id === net.sessionId} host={!solo && p.id === lobby.hostId}
              ready={p.ready} state={!p.connected ? 'reconnexion…' : solo ? 'en solo' : p.ready ? 'Prêt !' : 'pas prêt'} locked={p.ready}
              onPrev={p.id === net.sessionId ? () => cycle(-1) : undefined} onNext={p.id === net.sessionId ? () => cycle(1) : undefined} />
          : <AvatarCard key={s} slot={s} avatar={null} empty />)}
      </div>
      <div className="row" style={{ marginTop: 16 }}>
        {!solo && <button className="btn" onClick={() => net.send(MSG.ready, !me?.ready)} disabled={!me?.avatar}>{me?.ready ? 'Annuler' : 'Prêt !'}</button>}
        {isHost && (
          <button className="btn primary" disabled={!allReady} onClick={() => net.send(MSG.start)}
            title={allReady ? '' : solo ? 'Choisissez un avatar' : `Il faut ${lobby.minPlayers} à 4 joueurs prêts`}>
            Lancer la partie
          </button>
        )}
        {solo && <span className="subtitle" style={{ margin: 0 }}>Les obstacles coopératifs ont une variante solo.</span>}
        {!isHost && <span className="subtitle" style={{ margin: 0 }}>L&apos;hôte lance la partie quand tout le monde est prêt.</span>}
      </div>
      <p className="error" role="alert">{err || (copied ? '' : '')}</p>
      {copied && <p style={{ color: 'var(--ok)', margin: 0 }}>Code copié : partagez-le à vos amis.</p>}
      <button className="btn ghost back" onClick={leave}><ChevronLeft {...ico()} /> {solo ? 'Retour' : 'Quitter le salon'}</button>
    </>
  );
}

/* -------------------------------------------------------------- Options */
export function OptionsPanel({ onClose }: { onClose?: () => void }) {
  const [s, setS] = useState<Settings>(getSettings());
  const upd = (p: Partial<Settings>) => { const n = { ...s, ...p }; setS(n); saveSettings(n); };
  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div className="options">
        <label htmlFor="vol">Volume</label>
        <input id="vol" type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => upd({ volume: Number(e.target.value) })} onMouseUp={() => sfx.click()} />
        <label htmlFor="sfx">Effets sonores</label>
        <input id="sfx" type="checkbox" checked={s.sfx} onChange={(e) => upd({ sfx: e.target.checked })} />
        <label htmlFor="shake">Tremblements de caméra</label>
        <input id="shake" type="range" min={0} max={1} step={0.25} value={s.shakeStrength} aria-valuetext={`${Math.round(s.shakeStrength * 100)} %`} onChange={(e) => upd({ shakeStrength: Number(e.target.value) })} />
        <label htmlFor="flash">Réduire les flashs</label>
        <input id="flash" type="checkbox" checked={s.reduceFlash} onChange={(e) => upd({ reduceFlash: e.target.checked })} />
        <label htmlFor="hints">Afficher les astuces</label>
        <input id="hints" type="checkbox" checked={s.showHints} onChange={(e) => upd({ showHints: e.target.checked })} />
        <label htmlFor="fullscreen">Plein écran automatique en jeu</label>
        <input id="fullscreen" type="checkbox" checked={s.fullscreen} onChange={(e) => upd({ fullscreen: e.target.checked })} />
      </div>
      <div className="controls-list" aria-label="Contrôles">
        <span><span className="kbd">Q</span><span className="kbd">D</span>/<span className="kbd">A</span><span className="kbd">D</span>/<span className="kbd">←</span><span className="kbd">→</span></span><span>Se déplacer</span>
        <span><span className="kbd">Espace</span><span className="kbd">Z</span>/<span className="kbd">W</span>/<span className="kbd">↑</span></span><span>Sauter (maintenir = plus haut) · grimper</span>
        <span><span className="kbd">S</span>/<span className="kbd">↓</span> + <span className="kbd">Espace</span></span><span>Descendre d&apos;une plateforme</span>
        <span><span className="kbd">E</span></span><span>Interagir : levier, caisse, torche, brasero</span>
        <span><span className="kbd">F</span></span><span>Entraide : courte échelle / réanimer (maintenir)</span>
        <span><span className="kbd">Échap</span>/<span className="kbd">P</span></span><span>Pause locale</span>
        <span><span className="kbd">Manette</span></span><span>Stick ou croix : bouger · A : sauter · X/B : interagir · Y : entraide · Start : pause</span>
      </div>
      {onClose && <button className="btn" onClick={onClose}>Fermer</button>}
    </div>
  );
}
export function OptionsScreen({ back }: { back: () => void }) {
  return (
    <>
      <h1 className="title">Options</h1>
      <div className="panel"><OptionsPanel /></div>
      <button className="btn ghost back" onClick={back}><ChevronLeft {...ico()} /> Retour</button>
    </>
  );
}

export function CreditsScreen({ back }: { back: () => void }) {
  return (
    <>
      <Logo small />
      <h1 className="title">Crédits</h1>
      <div className="panel" style={{ maxWidth: 620, textAlign: 'center', lineHeight: 1.6 }}>
        <p><b>CHANNEL 10</b> — Ten worlds. One way out.</p>
        <p>Illustrations, personnages et décors : pack d&apos;assets du projet.<br />Moteur : Phaser 3 · Réseau : Colyseus · Interface : Next.js.</p>
        <p style={{ color: 'var(--muted)', fontSize: 14 }}>Prototype privé. Les références aux séries sont provisoires : droits à obtenir ou éléments à remplacer avant toute publication.</p>
      </div>
      <button className="btn ghost back" onClick={back}><ChevronLeft {...ico()} /> Retour</button>
    </>
  );
}

/* -------------------------------------------------------------- Entraînement */
export function TrainingSetup({ start, back }: { start: (a: AvatarId) => void; back: () => void }) {
  const [i, setI] = useState(0);
  const a = AVATARS[i].id;
  return (
    <>
      <h1 className="title">Entraînement</h1>
      <p className="subtitle">Outil de développement : parcours hors ligne, sans serveur.</p>
      <div style={{ width: 220 }}>
        <AvatarCard slot={i} avatar={a} name="Vous" onPrev={() => setI((i + 3) % 4)} onNext={() => setI((i + 1) % 4)} me />
      </div>
      <VMenu items={[{ label: 'Commencer', onSelect: () => start(a) }]} />
      <button className="btn ghost back" onClick={back}><ChevronLeft {...ico()} /> Retour</button>
    </>
  );
}

/* -------------------------------------------------------------- Compte */
/** Compte joueur facultatif : la progression suit le joueur d'un appareil à l'autre. */
export function AccountScreen({ back }: { back: () => void }) {
  const account = useAccount();
  const recovery = useRecovery();
  const [mode, setMode] = useState<'in' | 'up' | 'forgot'>('in');
  const [pw2, setPw2] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pseudo, setPseudo] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState<ServerProgress | null>(null);
  useEffect(() => { setPseudo(getName()); }, []);
  useEffect(() => { if (account) { const t = setTimeout(() => fetchProgress().then(setProg), 400); return () => clearTimeout(t); } }, [account]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setMsg('');
    if (mode === 'forgot') {
      setBusy(true);
      const r = await requestPasswordReset(email);
      setBusy(false);
      if (r) setErr(r);
      else setMsg('Si un compte existe avec cet e-mail, un lien vient d\'être envoyé. Ouvrez-le pour choisir un nouveau mot de passe (pensez aux spams).');
      return;
    }
    if (!email.trim() || !pw) { setErr('Renseignez l\'e-mail et le mot de passe.'); return; }
    if (mode === 'up' && !pseudo.trim()) { setErr('Choisissez un pseudo.'); return; }
    setBusy(true);
    try {
      if (mode === 'in') { const r = await signIn(email, pw); if (r) setErr(r); }
      else {
        const r = await signUp(email, pw, pseudo);
        if (r.error) setErr(r.error);
        else if (r.confirm) { setMsg('Compte créé ! Ouvrez le lien reçu par e-mail pour confirmer votre adresse, puis connectez-vous.'); setMode('in'); }
        if (!r.error) setName(pseudo.trim());
      }
    } finally { setBusy(false); setPw(''); }
  };

  if (!authEnabled()) {
    return (
      <>
        <h1 className="title">Compte</h1>
        <div className="panel" style={{ maxWidth: 520 }}><p style={{ margin: 0 }}>Les comptes ne sont pas encore activés sur ce site. Vous jouez en invité : votre progression est gardée sur cet appareil.</p></div>
        <button className="btn ghost back" onClick={back}><ChevronLeft {...ico()} /> Retour</button>
      </>
    );
  }
  return (
    <>
      <h1 className="title">Compte</h1>
      {account === undefined && <p>Chargement…</p>}
      {recovery && account && (
        <form className="panel account" style={{ display: 'grid', gap: 14, minWidth: 'min(460px, 90%)' }} onSubmit={async (e) => {
          e.preventDefault(); setErr('');
          if (pw !== pw2) { setErr('Les deux mots de passe ne sont pas identiques.'); return; }
          setBusy(true); const r = await setNewPassword(pw); setBusy(false);
          if (r) setErr(r); else { setMsg('Mot de passe modifié. Vous êtes connecté.'); setPw(''); setPw2(''); }
        }}>
          <p style={{ margin: 0 }}>Choisissez un nouveau mot de passe pour <strong>{account.email}</strong>.</p>
          <div className="field"><label htmlFor="acc-new">Nouveau mot de passe</label>
            <input id="acc-new" className="input" type="password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
          <div className="field"><label htmlFor="acc-new2">Confirmer le mot de passe</label>
            <input id="acc-new2" className="input" type="password" minLength={8} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></div>
          <button className="btn primary" type="submit" disabled={busy}>Enregistrer le mot de passe</button>
          <p className="error" role="alert" style={{ margin: 0 }}>{err}</p>
        </form>
      )}
      {account && !recovery && (
        <>{msg && <p style={{ color: 'var(--ok)', margin: '0 0 10px' }} role="status">{msg}</p>}</>
      )}
      {account && !recovery && (
        <div className="panel account" style={{ display: 'grid', gap: 12, minWidth: 'min(460px, 90%)' }}>
          <p style={{ margin: 0 }}>Connecté : <strong>{account.pseudo || account.email}</strong><br /><span className="muted">{account.email}</span></p>
          <p style={{ margin: 0 }}><Gem {...ico()} /> {prog?.fragments.length ?? 0} / 10 fragments · votre progression vous suit sur tous vos appareils.</p>
          <button className="btn" onClick={() => signOut()}>Se déconnecter</button>
        </div>
      )}
      {account === null && (
        <form className="panel account" onSubmit={submit} style={{ display: 'grid', gap: 14, minWidth: 'min(460px, 90%)' }}>
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'in'} className={`tab${mode === 'in' ? ' on' : ''}`} onClick={() => { setMode('in'); setErr(''); }}>Se connecter</button>
            <button type="button" role="tab" aria-selected={mode === 'up'} className={`tab${mode === 'up' ? ' on' : ''}`} onClick={() => { setMode('up'); setErr(''); }}>Créer un compte</button>
          </div>
          <p className="muted" style={{ margin: 0 }}>Facultatif : sans compte, vous jouez en invité. Avec un compte, vos fragments vous suivent sur tous vos appareils ; ceux déjà gagnés ici sont conservés.</p>
          {mode === 'forgot' && <p style={{ margin: 0 }}>Mot de passe oublié : entrez votre e-mail, vous recevrez un lien pour en choisir un nouveau.</p>}
          {mode === 'up' && (
            <div className="field"><label htmlFor="acc-pseudo">Pseudo</label>
              <input id="acc-pseudo" className="input" maxLength={16} value={pseudo} onChange={(e) => setPseudo(e.target.value)} autoComplete="nickname" /></div>
          )}
          <div className="field"><label htmlFor="acc-email">E-mail</label>
            <input id="acc-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></div>
          {mode !== 'forgot' && (
            <div className="field"><label htmlFor="acc-pw">Mot de passe</label>
              <input id="acc-pw" className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} minLength={mode === 'up' ? 8 : undefined} /></div>
          )}
          <button className="btn primary" type="submit" disabled={busy}>{mode === 'in' ? 'Se connecter' : mode === 'up' ? 'Créer mon compte' : 'Recevoir le lien'}</button>
          {mode === 'in' && <button type="button" className="linkbtn" onClick={() => { setMode('forgot'); setErr(''); setMsg(''); }}>Mot de passe oublié ?</button>}
          {mode === 'forgot' && <button type="button" className="linkbtn" onClick={() => { setMode('in'); setErr(''); setMsg(''); }}><ChevronLeft {...ico()} /> Retour à la connexion</button>}
          {msg && <p style={{ color: 'var(--ok)', margin: 0 }} role="status">{msg}</p>}
          <p className="error" role="alert" style={{ margin: 0 }}>{err}</p>
        </form>
      )}
      <button className="btn ghost back" onClick={back}><ChevronLeft {...ico()} /> Retour</button>
    </>
  );
}
