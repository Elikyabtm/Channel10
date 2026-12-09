'use client';
/**
 * Icônes de l'interface (Lucide, tracés SVG) : aucune émoji sur le site, leur rendu varie selon le système.
 * Taille 1em : l'icône suit la taille du texte qui l'entoure.
 */
import type { LucideIcon, LucideProps } from 'lucide-react';
import {
  Banknote, Bike, Bird, Dices, Flashlight, Moon, Rocket, Skull, Snowflake, Spade, Star as StarSvg,
} from 'lucide-react';

export {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronLeft, ChevronRight, Coins, Crown, EyeOff, Gem, HelpCircle, Info, Lock, Maximize, Menu, Minimize,
  Play, Siren, Snowflake, Star, Users, X,
} from 'lucide-react';

/** Props communes : taille relative au texte, masquée aux lecteurs d'écran (le texte voisin porte le sens). */
export const ico = (extra: Partial<LucideProps> = {}): LucideProps => ({ size: '1em', 'aria-hidden': true, className: 'ico', ...extra });

/** Icône d'un épisode dans le catalogue (visuel provisoire en attendant les affiches). */
const EPISODE_ICONS: Record<string, LucideIcon> = {
  snowflake: Snowflake, banknote: Banknote, flashlight: Flashlight, bike: Bike, dices: Dices,
  skull: Skull, spade: Spade, bird: Bird, moon: Moon, rocket: Rocket,
};
export function EpisodeIcon({ name }: { name: string }) {
  const Icon = EPISODE_ICONS[name] ?? Snowflake;
  return <Icon {...ico({ strokeWidth: 1.5 })} />;
}

/** Étoiles de score (pleines / vides). */
export function Stars({ n, max = 3, showEmpty = true }: { n: number; max?: number; showEmpty?: boolean }) {
  return (
    <>
      {Array.from({ length: showEmpty ? max : n }, (_, i) => (
        <StarIcon key={i} on={i < n} />
      ))}
    </>
  );
}
function StarIcon({ on }: { on: boolean }) {
  return <StarSvg {...ico({ className: `ico star${on ? '' : ' off'}`, fill: on ? 'currentColor' : 'none' })} />;
}
