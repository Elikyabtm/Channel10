'use client';
import { useEffect, useRef } from 'react';
import { Logo } from './Logo';
import { sfx } from '@/lib/audio';
import { useAccount } from '@/lib/auth';

export interface MenuItem { label: string; sub?: string; onSelect: () => void; disabled?: boolean }

/** Menu vertical navigable au clavier (↑/↓/Entrée) et à la souris. */
export function VMenu({ items }: { items: MenuItem[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus(); }, []);
  const onKey = (e: React.KeyboardEvent) => {
    const btns = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') { btns[(i + 1) % btns.length]?.focus(); e.preventDefault(); sfx.click(); }
    if (e.key === 'ArrowUp') { btns[(i - 1 + btns.length) % btns.length]?.focus(); e.preventDefault(); sfx.click(); }
  };
  return (
    <div className="menu" ref={ref} onKeyDown={onKey} role="menu">
      {items.map((it) => (
        <button key={it.label} className="menu-btn" role="menuitem" disabled={it.disabled} onClick={() => { sfx.click(); it.onSelect(); }}>
          {it.label}{it.sub && <span className="sub">{it.sub}</span>}
        </button>
      ))}
    </div>
  );
}

export function MainMenu({ go, dev = false }: { go: (s: string) => void; dev?: boolean }) {
  const account = useAccount();
  return (
    <>
      <Logo />
      <VMenu items={[
        { label: 'Solo', sub: 'Jouer seul', onSelect: () => go('solo') },
        { label: 'Multijoueur', sub: 'Créer ou rejoindre un salon (2 à 4)', onSelect: () => go('multi') },
        // outil de développement (?dev=1) : parcours hors ligne et aperçu des zones
        ...(dev ? [{ label: 'Entraînement', sub: 'Hors ligne · développement', onSelect: () => go('training') }] : []),
        { label: 'Épisodes', onSelect: () => go('episodes') },
        { label: 'Compte', sub: account ? `Connecté : ${account.pseudo || account.email}` : 'Facultatif · garder sa progression', onSelect: () => go('account') },
        { label: 'Options', onSelect: () => go('options') },
        { label: 'Crédits', onSelect: () => go('credits') },
      ]} />
    </>
  );
}
