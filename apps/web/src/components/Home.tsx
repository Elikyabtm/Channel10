'use client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AVATARS, getEpisode } from '@channel10/shared';
import { CATALOG, artBackground, finalArt, titleArt, type CatalogEntry } from '@/lib/catalog';
import { fetchProgress, isUnlocked, type ServerProgress } from '@/lib/profile';
import { portrait } from './AvatarCard';
import { Check, ChevronLeft, ChevronRight, EpisodeIcon, Gem, Info, Lock, Play, Stars, X, ico } from './Icons';
import { sfx } from '@/lib/audio';

const HERO_ROLES: Record<string, string> = { aya: 'La meneuse', nail: 'Le casse-cou', lea: 'La stratège', tom: 'Le bricoleur' };
/** URL d'un fond de zone à partir de sa clé (« ep02:backgrounds:02-01-entree »). */
const bgUrl = (key: string) => { const [ep, group, name] = key.split(':'); return `/assets/${ep}/${group}/${name}.jpg`; };
const fmtTime = (s: number) => `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;

export function useProgress() {
  const [prog, setProg] = useState<ServerProgress | null>(null);
  useEffect(() => { fetchProgress().then(setProg); }, []);
  return prog;
}

/** Titre d'un épisode : logo détouré s'il existe, sinon texte. */
function EpisodeTitle({ e }: { e: CatalogEntry }) {
  const logo = titleArt(e);
  // eslint-disable-next-line @next/next/no-img-element
  return logo ? <img className="title-logo" src={logo} alt={e.title} /> : <>{e.title}</>;
}

/** Bas d'affiche : rien de visible si l'affiche contient déjà le logo, sinon logo ou texte. */
function PosterTitle({ e }: { e: CatalogEntry }) {
  if (e.posterLogo && finalArt(e, 'affiche')) return <span className="sr-only">{e.title}</span>;
  const logo = titleArt(e);
  // eslint-disable-next-line @next/next/no-img-element
  return logo ? <span className="poster-title has-logo"><img src={logo} alt={e.title} /></span> : <span className="poster-title">{e.title}</span>;
}

/** Rangée horizontale défilante avec flèches (souris) ; au clavier, Tab parcourt les cartes. */
function Row({ title, children, id }: { title: string; children: ReactNode; id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  // flèches affichées seulement s'il reste quelque chose à faire défiler de ce côté
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update); ro.observe(el);
    return () => { el.removeEventListener('scroll', update); ro.disconnect(); };
  }, []);
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section className="row-section" aria-labelledby={id}>
      <h2 className="row-title" id={id}>{title}</h2>
      <div className="row-wrap">
        <button className="row-arrow left" hidden={!edges.left} aria-label={`${title} : défiler vers la gauche`} onClick={() => scroll(-1)}><ChevronLeft {...ico()} /></button>
        <div className="row-track" ref={ref}>{children}</div>
        <button className="row-arrow right" hidden={!edges.right} aria-label={`${title} : défiler vers la droite`} onClick={() => scroll(1)}><ChevronRight {...ico()} /></button>
      </div>
    </section>
  );
}

function Meta({ e, prog }: { e: CatalogEntry; prog: ServerProgress | null }) {
  const rec = prog?.episodes[e.number];
  return (
    <div className="meta">
      {rec ? <span className="meta-stars" aria-label={`${rec.stars} étoiles sur 3`}><Stars n={rec.stars} /></span>
        : !e.available ? <span className="meta-soon">Bientôt</span>
        : isUnlocked(prog, e.number) ? <span className="meta-new">Nouveau</span> : <span className="meta-soon"><Lock {...ico()} /> Verrouillé</span>}
      <span>Épisode {e.number}</span>
      {e.available && <span>6 zones</span>}
      <span className="meta-box">Solo · 2 à 4 joueurs</span>
      {e.tags.map((t) => <span key={t}>{t}</span>)}
    </div>
  );
}

/** Fenêtre « Plus d'infos » d'un épisode : visuel, boutons, résumé et liste des zones. */
export function EpisodeModal({ e, prog, onClose, onSolo, onMulti }: {
  e: CatalogEntry; prog: ServerProgress | null; onClose: () => void; onSolo: (n: number) => void; onMulti: (n: number) => void;
}) {
  const unlocked = isUnlocked(prog, e.number);
  const zones = useMemo(() => getEpisode(e.number)?.zones ?? [], [e.number]);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  const rec = prog?.episodes[e.number];
  return (
    <div className="ep-overlay" onMouseDown={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}>
      <div className="ep-modal" role="dialog" aria-modal="true" aria-labelledby="ep-modal-title">
        <div className="ep-modal-art" style={{ backgroundImage: artBackground(e, 'banniere') }}>
          {!e.still && <span className="art-glyph big" aria-hidden="true"><EpisodeIcon name={e.glyph} /></span>}
          <button ref={closeRef} className="ep-close" aria-label="Fermer" onClick={onClose}><X {...ico()} /></button>
          <div className="ep-modal-head">
            <h2 id="ep-modal-title" className="ep-title"><EpisodeTitle e={e} /></h2>
            <div className="hero-actions">
              {e.available && unlocked ? (
                <>
                  <button className="cta play" onClick={() => onSolo(e.number)}><Play {...ico({ fill: 'currentColor' })} /> Jouer en solo</button>
                  <button className="cta ghost" onClick={() => onMulti(e.number)}>Jouer à plusieurs</button>
                </>
              ) : e.available ? <span className="cta disabled" aria-disabled="true"><Lock {...ico()} /> Terminez l&apos;épisode {e.number - 1} pour débloquer</span>
                : <span className="cta disabled" aria-disabled="true">Bientôt disponible</span>}
            </div>
          </div>
        </div>
        <div className="ep-modal-body">
          <div className="ep-cols">
            <div>
              <Meta e={e} prog={prog} />
              <p className="synopsis">{e.synopsis}</p>
            </div>
            <div className="ep-side">
              <p><span className="muted">Thème :</span> {e.theme}</p>
              {rec && <p><span className="muted">Votre record :</span> {fmtTime(rec.bestTime)}</p>}
              <p><span className="muted">Récompense :</span> fragment {e.number} / 10</p>
            </div>
          </div>
          {zones.length > 0 && (
            <>
              <h3 className="ep-zones-title">Zones</h3>
              <ol className="ep-zones">
                {zones.map((z, i) => (
                  <li key={z.id} className="ep-zone">
                    <span className="ep-zone-num">{i + 1}</span>
                    <span className="ep-zone-thumb" style={{ backgroundImage: `url(${bgUrl(z.background)})` }} />
                    <span className="ep-zone-text"><strong>{z.name}</strong><span className="muted">{z.subtitle.replace(/^Zone \d+ · /, '')}</span><span>{z.objective}</span></span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Accueil : grande bannière de l'épisode mis en avant, puis rangées. */
export function Home({ onSolo, onMulti }: { onSolo: (n: number) => void; onMulti: (n: number) => void }) {
  const prog = useProgress();
  const [open, setOpen] = useState<CatalogEntry | null>(null);
  // à la une : le prochain épisode à jouer (jouable, débloqué, pas encore terminé), sinon le dernier débloqué
  const playable = CATALOG.filter((e) => e.available && isUnlocked(prog, e.number));
  const featured = playable.find((e) => !prog?.fragments.includes(e.number)) ?? playable[playable.length - 1] ?? CATALOG[0]!;
  const def = useMemo(() => getEpisode(featured.number), [featured.number]);
  const zones = def?.zones ?? [];
  const frags = prog?.fragments.length ?? 0;
  const show = (e: CatalogEntry) => { sfx.click(); setOpen(e); };
  return (
    <>
      <section className="hero" style={{ backgroundImage: artBackground(featured, 'banniere') }} aria-label="Épisode à la une">
        <div className="hero-shade" />
        <div className="hero-content">
          <p className="hero-kicker"><span className="kicker-badge">10</span> CHAÎNE 1 · À LA UNE</p>
          <h1 className="hero-title"><EpisodeTitle e={featured} /></h1>
          <Meta e={featured} prog={prog} />
          <p className="hero-synopsis">{featured.synopsis}</p>
          <div className="hero-actions">
            <button className="cta play" onClick={() => onSolo(featured.number)}><Play {...ico({ fill: 'currentColor' })} /> Jouer en solo</button>
            <button className="cta ghost" onClick={() => onMulti(featured.number)}>Jouer à plusieurs</button>
            <button className="cta round" onClick={() => show(featured)} aria-label={`Plus d'infos sur ${featured.title}`}><Info {...ico()} /></button>
          </div>
        </div>
        <div className="hero-side" aria-label={`${frags} fragments sur 10`}>
          <span className="frag-icon" aria-hidden="true"><Gem {...ico()} /></span>
          <span><b>{frags}</b> / 10 fragments</span>
        </div>
      </section>

      <div className="rows">
        <Row title="Les 10 chaînes" id="row-top10">
          {CATALOG.map((e) => (
            <button key={e.number} className={`top10${e.available && isUnlocked(prog, e.number) ? '' : ' locked'}`} onClick={() => show(e)}
              aria-label={`Épisode ${e.number} : ${e.title}${e.available ? (isUnlocked(prog, e.number) ? '' : ' (verrouillé)') : ' (bientôt)'}`}>
              <span className="top10-num" aria-hidden="true">{e.number}</span>
              <span className="poster" style={{ backgroundImage: artBackground(e, 'affiche') }}>
                {!e.still && <span className="art-glyph" aria-hidden="true"><EpisodeIcon name={e.glyph} /></span>}
                <PosterTitle e={e} />
                {!e.available && <span className="badge-soon">Bientôt</span>}
                {e.available && !isUnlocked(prog, e.number) && <span className="badge-soon" aria-label="Verrouillé"><Lock {...ico()} /></span>}
                {prog?.fragments.includes(e.number) && <span className="badge-done" aria-label="Terminé"><Check {...ico()} /></span>}
              </span>
            </button>
          ))}
        </Row>

        <Row title={`Épisode ${featured.number} · Les zones`} id="row-zones">
          {zones.map((z, i) => (
            <button key={z.id} className="tile" onClick={() => show(featured)} aria-label={`Zone ${i + 1} : ${z.name}`}>
              <span className="tile-art" style={{ backgroundImage: `url(${bgUrl(z.background)})` }} />
              <span className="tile-info">
                <strong>{i + 1}. {z.name}</strong>
                <span>{z.objective}</span>
              </span>
            </button>
          ))}
        </Row>

        <Row title="Les héros" id="row-heroes">
          {AVATARS.map((a) => (
            <div key={a.id} className="hero-card" style={{ ['--c' as string]: a.color }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={portrait(a.id, def?.skin)} alt="" />
              <span className="hero-card-name">{a.name}</span>
              <span className="hero-card-role">{HERO_ROLES[a.id]}</span>
            </div>
          ))}
        </Row>
      </div>

      {open && <EpisodeModal e={open} prog={prog} onClose={() => setOpen(null)} onSolo={onSolo} onMulti={onMulti} />}
    </>
  );
}

/** Page « Épisodes » : toutes les chaînes en grille d'affiches. */
export function EpisodesGrid({ onSolo, onMulti }: { onSolo: (n: number) => void; onMulti: (n: number) => void }) {
  const prog = useProgress();
  const [open, setOpen] = useState<CatalogEntry | null>(null);
  return (
    <div className="page-section">
      <div className="page-head">
        <h1 className="page-title">Épisodes</h1>
        <span className="chip"><Gem {...ico()} /> {prog?.fragments.length ?? 0} / 10 fragments</span>
      </div>
      <p className="muted">Chaque épisode terminé rapporte un fragment de télécommande et débloque la chaîne suivante.</p>
      <div className="grid-posters">
        {CATALOG.map((e) => (
          <button key={e.number} className={`grid-poster${e.available ? '' : ' locked'}`} onClick={() => { sfx.click(); setOpen(e); }}
            aria-label={`Épisode ${e.number} : ${e.title}${e.available ? '' : ' (bientôt)'}`}>
            <span className="poster" style={{ backgroundImage: artBackground(e, 'affiche') }}>
              {!e.still && <span className="art-glyph" aria-hidden="true"><EpisodeIcon name={e.glyph} /></span>}
              <span className="poster-num">{String(e.number).padStart(2, '0')}</span>
              <PosterTitle e={e} />
              {!e.available && <span className="badge-soon">Bientôt</span>}
              {e.available && !isUnlocked(prog, e.number) && <span className="badge-soon" aria-label="Verrouillé"><Lock {...ico()} /></span>}
              {prog?.episodes[e.number] && <span className="badge-done" aria-label="Terminé"><Stars n={prog.episodes[e.number]!.stars} showEmpty={false} /></span>}
            </span>
          </button>
        ))}
      </div>
      {open && <EpisodeModal e={open} prog={prog} onClose={() => setOpen(null)} onSolo={onSolo} onMulti={onMulti} />}
    </div>
  );
}
