'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Logo } from './Logo';
import { useAccount } from '@/lib/auth';
import { sfx } from '@/lib/audio';

export type Nav = 'home' | 'episodes' | 'multi' | 'account' | 'options' | 'credits' | 'training';

/** Barre de navigation façon plateforme de streaming : fixe en haut, transparente puis opaque au défilement. */
function NavBar({ current, go, dev }: { current: string; go: (s: Nav) => void; dev: boolean }) {
  const account = useAccount();
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const el = document.querySelector('.app');
    const onScroll = () => setSolid((el?.scrollTop ?? 0) > 20);
    el?.addEventListener('scroll', onScroll);
    return () => el?.removeEventListener('scroll', onScroll);
  }, []);
  const link = (id: Nav, label: string) => (
    <button key={id} className={`nav-link${current === id ? ' on' : ''}`} aria-current={current === id ? 'page' : undefined}
      onClick={() => { sfx.click(); go(id); }}>{label}</button>
  );
  const initial = (account?.pseudo || account?.email || '?').slice(0, 1).toUpperCase();
  return (
    <header className={`topbar${solid ? ' solid' : ''}`}>
      <button className="brand" onClick={() => go('home')} aria-label="CHANNEL 10, accueil"><Logo inline /></button>
      <nav aria-label="Navigation principale">
        {link('home', 'Accueil')}
        {link('episodes', 'Épisodes')}
        {link('multi', 'Multijoueur')}
        {dev && link('training', 'Entraînement')}
      </nav>
      <div className="topbar-right">
        <button className="icon-btn" aria-label="Options" title="Options" onClick={() => go('options')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.8 1.7 1l.4 2.5h4l.4-2.5c.6-.2 1.2-.6 1.7-1l2.4 1 2-3.4-2-1.6ZM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7Z" /></svg>
        </button>
        <button className={`account-btn${account ? ' on' : ''}`} onClick={() => go('account')}
          aria-label={account ? `Compte : connecté en tant que ${account.pseudo || account.email}` : 'Compte : se connecter'}>
          {account ? <span className="account-avatar" aria-hidden="true">{initial}</span> : <span>Se connecter</span>}
        </button>
      </div>
    </header>
  );
}

/** Page avec barre de navigation. `bare` : contenu centré (formulaires) plutôt que pleine largeur. */
export function Shell({ current, go, dev = false, children, bare = false }: {
  current: string; go: (s: Nav) => void; dev?: boolean; children: ReactNode; bare?: boolean;
}) {
  return (
    <div className="app">
      <NavBar current={current} go={go} dev={dev} />
      <main className={bare ? 'page' : 'page-wide'}>{children}</main>
      <footer className="footer">
        <button className="linkbtn" onClick={() => go('credits')}>Crédits</button>
        <span>CHANNEL 10 · Ten worlds. One way out.</span>
      </footer>
    </div>
  );
}
