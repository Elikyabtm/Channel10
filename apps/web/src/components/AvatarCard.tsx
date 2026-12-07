'use client';
import { AVATARS, type AvatarId } from '@channel10/shared';
import { ChevronLeft, ChevronRight, Crown, ico } from './Icons';
import { usableSkin } from '@/lib/skins';

const SLOT_COLORS = ['var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)'];
export const avatarColor = (a: AvatarId | null) => ['var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)'][Math.max(0, AVATARS.findIndex((x) => x.id === a))];
export const avatarName = (a: AvatarId | null) => AVATARS.find((x) => x.id === a)?.name ?? '—';
/** Portrait d'un héros ; `skin` : tenue d'un épisode (ex. « ep02 »), même visage, autres vêtements. */
export const portrait = (a: AvatarId, skin?: string) => {
  const s = usableSkin(a, skin);
  return s ? `/assets/characters/${a}/${s}/portrait.png` : `/assets/characters/${a}/portrait.png`;
};

export function AvatarCard(props: {
  slot: number; avatar: AvatarId | null; name?: string; state?: string; ready?: boolean; host?: boolean; me?: boolean;
  onPrev?: () => void; onNext?: () => void; empty?: boolean; locked?: boolean; /** tenue de l'épisode */ skin?: string;
}) {
  const { slot, avatar, name, state, ready, host, me, onPrev, onNext, empty, locked, skin } = props;
  return (
    <div className={`card${empty ? ' empty' : ''}${me ? ' me' : ''}`} style={{ ['--c' as string]: SLOT_COLORS[slot] }}>
      <div className="tab">Joueur {slot + 1}</div>
      {host && <span className="host" title="Hôte du salon" aria-label="Hôte"><Crown {...ico()} /></span>}
      {avatar && !empty
        // eslint-disable-next-line @next/next/no-img-element
        ? <img className="portrait" src={portrait(avatar, skin)} alt={avatarName(avatar)} />
        : <div className="portrait" style={{ display: 'grid', placeItems: 'center', color: 'var(--muted)' }}>En attente…</div>}
      <div className="who">
        <button className="arrow" aria-label="Avatar précédent" onClick={onPrev} disabled={!onPrev || locked}><ChevronLeft {...ico()} /></button>
        <strong>{empty ? '—' : avatarName(avatar)}</strong>
        <button className="arrow" aria-label="Avatar suivant" onClick={onNext} disabled={!onNext || locked}><ChevronRight {...ico()} /></button>
      </div>
      <div className={`state${ready ? ' ready' : ''}`}>{empty ? 'Place libre' : `${name ?? ''}${state ? ' · ' + state : ''}`}</div>
    </div>
  );
}
