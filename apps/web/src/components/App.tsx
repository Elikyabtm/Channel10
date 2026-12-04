'use client';
import { useEffect, useRef, useState } from 'react';
import { MSG, type AvatarId, type LobbyState } from '@channel10/shared';
import { NetSession } from '@/lib/net';
import { getName, setName } from '@/lib/profile';
import { initAuth, useRecovery } from '@/lib/auth';
import { Logo } from './Logo';
import { Shell, type Nav } from './Shell';
import { EpisodesGrid, Home } from './Home';
import { AccountScreen, CreditsScreen, LobbyScreen, MultiScreen, OptionsScreen, SoloScreen, TrainingSetup } from './Screens';
import { GameView } from './GameView';

type Screen = 'boot' | 'menu' | 'solo' | 'launch' | 'multi' | 'lobby' | 'episodes' | 'options' | 'credits' | 'training' | 'game' | 'offline' | 'account';

export default function App() {
  const netRef = useRef<NetSession | null>(null);
  if (!netRef.current && typeof window !== 'undefined') netRef.current = new NetSession();
  const net = netRef.current!;
  const [screen, setScreen] = useState<Screen>('boot');
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const [episode, setEpisode] = useState(1);
  /** Épisode choisi dans le catalogue (solo, ou envoyé par l'hôte en créant un salon). */
  const [chosenEp, setChosenEp] = useState(1);
  const [trainingAvatar, setTrainingAvatar] = useState<AvatarId>('aya');
  const [toast, setToast] = useState('');
  const [devMode, setDevMode] = useState(false);
  useEffect(() => { setDevMode(new URLSearchParams(window.location.search).get('dev') === '1'); initAuth(); }, []);
  // lien « mot de passe oublié » : ouvrir directement l'écran Compte pour choisir le nouveau mot de passe
  const recovery = useRecovery();
  useEffect(() => { if (recovery) setScreen((s) => (s === 'game' ? s : 'account')); }, [recovery]);

  useEffect(() => {
    const offs = [
      net.on<LobbyState>('lobby', (l) => {
        setLobby(l);
        // retour serveur au salon (fin de partie, joueurs partis)
        setScreen((s) => (s === 'game' && l.phase === 'lobby' ? 'lobby' : s));
      }),
      net.on<{ episode: number }>('started', (s) => { setEpisode(s.episode); setScreen('game'); }),
      net.on<string>('status', (s) => { if (s === 'closed') { setScreen((cur) => (cur === 'lobby' || cur === 'game' ? 'menu' : cur)); setLobby(null); } }),
      net.on<string>('error', (e) => { setToast(e); setTimeout(() => setToast(''), 4000); }),
    ];
    // reprise après rechargement de la page (délai de grâce serveur)
    (async () => {
      const resumed = await net.resume();
      setTimeout(() => setScreen((s) => (s === 'boot' ? (resumed ? (net.lobby?.phase === 'playing' ? 'game' : 'lobby') : 'menu') : s)), resumed ? 300 : 1400);
    })();
    return () => offs.forEach((o) => o());
  }, [net]);

  // Échap : retour à l'accueil depuis les sous-menus (pas depuis le salon, pour ne pas le quitter par erreur)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setScreen((s) => (['solo', 'multi', 'episodes', 'options', 'credits', 'training', 'account'].includes(s) ? 'menu' : s));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const leave = async () => { await net.leave(); setLobby(null); setScreen('menu'); };

  /** Choisit l'épisode côté serveur (vérifie le déblocage) ; attend la confirmation dans l'état du salon. */
  const pickEpisode = async (ep: number) => {
    if (!net.lobby || net.lobby.episode === ep) return;
    let refused = '';
    const off = net.on<string>('error', (e) => { refused = e; });
    net.send(MSG.episode, ep);
    const t0 = Date.now();
    while (net.lobby?.episode !== ep && !refused && Date.now() - t0 < 4000) await new Promise((r) => setTimeout(r, 50));
    off();
    if (net.lobby?.episode !== ep) throw new Error(refused || 'Épisode indisponible sur ce serveur.');
  };

  /** Solo : crée un salon d'un joueur, choisit l'épisode et l'avatar puis lance aussitôt (l'écran « game » s'ouvre sur « started »). */
  const soloAvatar = useRef<AvatarId>('aya');
  const soloEp = useRef(1);
  const startSolo = async (name: string, avatar: AvatarId, ep = soloEp.current) => {
    soloAvatar.current = avatar;
    soloEp.current = ep;
    setName(name);
    if (net.room) await net.leave();
    try { await net.create(true); }
    catch (e) { throw new Error(`Connexion impossible au serveur (${String((e as Error)?.message ?? e)}).`); }
    const t0 = Date.now();
    while (!net.lobby && Date.now() - t0 < 4000) await new Promise((r) => setTimeout(r, 50));
    if (!net.lobby?.solo) {
      await net.leave();
      throw new Error('Le serveur ne gère pas encore le mode solo : il doit être redéployé avec la dernière version.');
    }
    try { await pickEpisode(ep); }
    catch (e) { await net.leave(); throw e; }
    net.send(MSG.avatar, avatar);
    net.send(MSG.start);
  };
  /** Ouvrir le solo ou le multijoueur sur un épisode donné (catalogue). */
  const openSolo = (n = 1) => { setChosenEp(n); setScreen('solo'); };
  const openMulti = (n = 1) => { setChosenEp(n); setScreen('multi'); };
  /** Salon créé : l'hôte y applique l'épisode choisi dans le catalogue. */
  const onJoined = async () => {
    setScreen('lobby');
    const t0 = Date.now();
    while (!net.lobby && Date.now() - t0 < 4000) await new Promise((r) => setTimeout(r, 50));
    if (net.isHost && chosenEp !== net.lobby?.episode) await pickEpisode(chosenEp).catch((e) => { setToast(String((e as Error).message)); setTimeout(() => setToast(''), 4000); });
  };
  const replaySolo = async () => {
    setScreen('launch');
    try { await startSolo(getName() || 'Vous', soloAvatar.current); }
    catch (e) { setToast(String((e as Error).message)); setScreen('solo'); }
  };

  if (screen === 'game' && net.room) {
    return <GameView mode="online" net={net} episode={episode} lobby={lobby} onExit={leave} onReplay={lobby?.solo ? replaySolo : undefined} />;
  }
  if (screen === 'offline') {
    const q = new URLSearchParams(window.location.search);
    const previewZone = q.get('dev') === '1' && q.get('zone') !== null ? Number(q.get('zone')) : undefined;
    const previewEpisode = q.get('ep') !== null ? Number(q.get('ep')) : undefined;
    return <GameView mode="offline" avatar={trainingAvatar} name={getName() || 'Vous'} previewZone={previewZone} previewEpisode={previewEpisode} onExit={() => setScreen('menu')} />;
  }
  if (screen === 'boot') {
    return (
      <div className="intro" aria-busy="true">
        <Logo />
        <p className="sr-only">Chargement…</p>
      </div>
    );
  }
  // navigation par la barre du haut ; quitter un salon passe par leave()
  const go = (s: Nav) => {
    const target: Screen = s === 'home' ? 'menu' : s;
    if (screen === 'lobby') void leave().then(() => setScreen(target));
    else setScreen(target);
  };
  const current = screen === 'menu' ? 'home' : screen === 'lobby' ? 'multi' : screen;
  const toMenu = () => setScreen('menu');
  return (
    <Shell current={current} go={go} dev={devMode} bare={screen !== 'menu' && screen !== 'episodes'}>
      {toast && <div className="toast" role="alert">{toast}</div>}
      {screen === 'menu' && <Home onSolo={openSolo} onMulti={openMulti} />}
      {screen === 'episodes' && <EpisodesGrid onSolo={openSolo} onMulti={openMulti} />}
      {screen === 'solo' && <SoloScreen start={startSolo} back={toMenu} episode={chosenEp} setEpisode={setChosenEp} />}
      {screen === 'launch' && <p className="center-msg">Lancement de la partie…</p>}
      {screen === 'multi' && <MultiScreen net={net} onJoined={onJoined} back={toMenu} />}
      {screen === 'lobby' && lobby && <LobbyScreen net={net} lobby={lobby} leave={leave} />}
      {screen === 'lobby' && !lobby && <p className="center-msg">Connexion au salon…</p>}
      {screen === 'account' && <AccountScreen back={toMenu} />}
      {screen === 'options' && <OptionsScreen back={toMenu} />}
      {screen === 'credits' && <CreditsScreen back={toMenu} />}
      {screen === 'training' && <TrainingSetup back={toMenu} start={(a) => { setTrainingAvatar(a); setScreen('offline'); }} />}
    </Shell>
  );
}
