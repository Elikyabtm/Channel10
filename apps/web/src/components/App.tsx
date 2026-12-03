'use client';
import { useEffect, useRef, useState } from 'react';
import { MSG, type AvatarId, type LobbyState } from '@channel10/shared';
import { NetSession } from '@/lib/net';
import { getName, setName } from '@/lib/profile';
import { initAuth, useRecovery } from '@/lib/auth';
import { Tv } from './Tv';
import { Logo } from './Logo';
import { MainMenu } from './MainMenu';
import { AccountScreen, CreditsScreen, EpisodesScreen, LobbyScreen, MultiScreen, OptionsScreen, SoloScreen, TrainingSetup } from './Screens';
import { GameView } from './GameView';

type Screen = 'boot' | 'menu' | 'solo' | 'launch' | 'multi' | 'lobby' | 'episodes' | 'options' | 'credits' | 'training' | 'game' | 'offline' | 'account';

export default function App() {
  const netRef = useRef<NetSession | null>(null);
  if (!netRef.current && typeof window !== 'undefined') netRef.current = new NetSession();
  const net = netRef.current!;
  const [screen, setScreen] = useState<Screen>('boot');
  const [lobby, setLobby] = useState<LobbyState | null>(null);
  const [episode, setEpisode] = useState(1);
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

  /** Solo : crée un salon d'un joueur, choisit l'avatar et lance aussitôt (l'écran « game » s'ouvre sur « started »). */
  const soloAvatar = useRef<AvatarId>('aya');
  const startSolo = async (name: string, avatar: AvatarId) => {
    soloAvatar.current = avatar;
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
    net.send(MSG.avatar, avatar);
    net.send(MSG.start);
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
    return <GameView mode="offline" avatar={trainingAvatar} name={getName() || 'Vous'} previewZone={previewZone} onExit={() => setScreen('menu')} />;
  }
  return (
    <Tv channel={screen === 'lobby' ? (lobby?.code ?? '10') : '10'}>
      {toast && <div className="toast" role="alert">{toast}</div>}
      {screen === 'boot' && (
        <div style={{ textAlign: 'center' }}>
          <Logo />
          <div className="progress" style={{ margin: '18px auto 0' }}><i style={{ width: '100%', transition: 'width 1.2s' }} /></div>
          <p>Chargement…</p>
        </div>
      )}
      {screen === 'menu' && <MainMenu go={(s) => setScreen(s as Screen)} dev={devMode} />}
      {screen === 'solo' && <SoloScreen start={startSolo} back={() => setScreen('menu')} />}
      {screen === 'launch' && <p>Lancement de la partie…</p>}
      {screen === 'multi' && <MultiScreen net={net} onJoined={() => setScreen('lobby')} back={() => setScreen('menu')} />}
      {screen === 'lobby' && lobby && <LobbyScreen net={net} lobby={lobby} leave={leave} />}
      {screen === 'lobby' && !lobby && <p>Connexion au salon…</p>}
      {screen === 'episodes' && <EpisodesScreen back={() => setScreen('menu')} />}
      {screen === 'account' && <AccountScreen back={() => setScreen('menu')} />}
      {screen === 'options' && <OptionsScreen back={() => setScreen('menu')} />}
      {screen === 'credits' && <CreditsScreen back={() => setScreen('menu')} />}
      {screen === 'training' && <TrainingSetup back={() => setScreen('menu')} start={(a) => { setTrainingAvatar(a); setScreen('offline'); }} />}
    </Tv>
  );
}
