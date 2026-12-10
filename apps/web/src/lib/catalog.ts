/**
 * Catalogue affiché par l'interface façon streaming : résumés, genres et visuels des 10 épisodes.
 *
 * Visuels : les images commandées (documentation/BRIEF_IMAGES.md) iront dans public/assets/ui/ :
 *   epNN-banniere.jpg  epNN-vignette.jpg  epNN-affiche.jpg  epNN-titre.webp (logo détouré)
 * Sources dans art/source/ui/, préparées par `python3 tools/prepare_ui_art.py`.
 * En attendant, chaque épisode a un visuel provisoire : un décor du jeu (épisode 1) ou un dégradé à ses couleurs.
 * Quand une image définitive est ajoutée dans public/assets/ui/, l'inscrire dans UI_ART (évite des requêtes 404).
 */
import { EPISODES, type EpisodeInfo } from '@channel10/shared';

export interface CatalogEntry extends EpisodeInfo {
  synopsis: string;
  tags: string[];
  /** Deux couleurs du dégradé provisoire. */
  colors: [string, string];
  /** Icône décorative du visuel provisoire (en attendant les affiches), voir components/Icons.tsx. */
  glyph: string;
  /** Visuel provisoire déjà disponible (décor du jeu). */
  still?: string;
  /** L'affiche définitive contient déjà le logo du titre : ne pas le superposer. */
  posterLogo?: boolean;
}

const EXTRA: Record<number, Omit<CatalogEntry, keyof EpisodeInfo>> = {
  1: {
    synopsis: 'Aspirés par la télévision, les quatre amis se réveillent dans un royaume pris par les glaces. Torches, braseros, pont-levis et lac gelé : il faudra s\'entraider pour atteindre le Mur avant le Roi de glace.',
    tags: ['Aventure', 'Froid', 'Coopération'], colors: ['#1d3b6b', '#9fc6ff'], glyph: 'snowflake', still: '/assets/ep01/backgrounds/06-wall.jpg',
  },
  2: {
    synopsis: 'Un braquage impossible dans une banque-imprimerie. Caméras, gardes et chiens, lasers, terminaux à pirater et panneaux à couper ensemble : entrez sans déclencher l\'alarme, emportez le butin, puis fuyez par le tunnel avant la police.',
    tags: ['Braquage', 'Infiltration', 'Coopération'], colors: ['#5a0d12', '#e0443e'], glyph: 'banknote', still: '/assets/ep02/backgrounds/02-05-coffre.jpg', posterLogo: true,
  },
  3: { synopsis: 'Enfermés dans une prison de haute sécurité, les héros préparent l\'évasion : diversions, cachettes et tunnel secret.', tags: ['Évasion', 'Discrétion'], colors: ['#2b3440', '#c9a35c'], glyph: 'flashlight' },
  4: { synopsis: 'Une petite ville tranquille cache un monde à l\'envers. Passez d\'une dimension à l\'autre pour retrouver le chemin.', tags: ['Mystère', 'Dimensions'], colors: ['#2a0b2e', '#ff3b3b'], glyph: 'bike' },
  5: { synopsis: 'Des jeux d\'enfants devenus géants et dangereux. Mémoire, timing et sang-froid sont les seules règles.', tags: ['Épreuves', 'Timing'], colors: ['#0f4d47', '#ff4f8b'], glyph: 'dices' },
  6: { synopsis: 'La ville est tombée. Faites le moins de bruit possible, barricadez les rues et sauvez les survivants.', tags: ['Survie', 'Sauvetage'], colors: ['#2c2a1c', '#8fa65a'], glyph: 'skull' },
  7: { synopsis: 'Une ville vide, des cartes à jouer géantes et un compte à rebours. Chaque joueur détient une partie de la solution.', tags: ['Énigmes', 'Logique'], colors: ['#14141f', '#e8c547'], glyph: 'spade' },
  8: { synopsis: 'Un pensionnat gothique, des corbeaux et des passages secrets. Une enquête à mener au clair de lune.', tags: ['Enquête', 'Gothique'], colors: ['#141018', '#8a7fb5'], glyph: 'bird' },
  9: { synopsis: 'Sous la lune rouge, humains et vampires doivent unir leurs pouvoirs pour briser un rituel avant l\'aube.', tags: ['Magie', 'Pouvoirs'], colors: ['#3b0610', '#ff6a3d'], glyph: 'moon' },
  10: { synopsis: 'La Terre est dévastée. Rassemblez les dernières ressources et fuyez vers l\'espace avant la vague finale. Le dernier fragment vous attend.', tags: ['Survie', 'Finale'], colors: ['#0e2a24', '#7fffd4'], glyph: 'rocket' },
};

export const CATALOG: CatalogEntry[] = EPISODES.map((e) => ({ ...e, ...EXTRA[e.number]! }));

const nn = (n: number) => String(n).padStart(2, '0');

/** Images définitives présentes dans public/assets/ui/ (ex. 'ep01-banniere.png'). */
export const UI_ART = new Set<string>([
  'ep01-banniere.jpg', 'ep01-vignette.jpg', 'ep01-affiche.jpg', 'ep01-titre.webp',
  'ep02-banniere.jpg', 'ep02-vignette.jpg', 'ep02-affiche.jpg', 'ep02-titre.webp',
]);
export const uiArt = (file: string) => (UI_ART.has(file) ? `/assets/ui/${file}` : null);

type ArtKind = 'banniere' | 'vignette' | 'affiche' | 'titre';
/** Image définitive d'un épisode, quelle que soit son extension, ou null. */
export function finalArt(e: CatalogEntry, kind: ArtKind): string | null {
  for (const ext of ['jpg', 'webp', 'png']) { const u = uiArt(`ep${nn(e.number)}-${kind}.${ext}`); if (u) return u; }
  return null;
}
/** Logo détouré du titre de l'épisode, ou null. */
export const titleArt = (e: CatalogEntry) => finalArt(e, 'titre');

/** Fond CSS d'un visuel : image définitive si présente, sinon décor provisoire, sinon dégradé. */
export function artBackground(e: CatalogEntry, kind: 'banniere' | 'vignette' | 'affiche'): string {
  const layers: string[] = [];
  const final = finalArt(e, kind);
  if (final) layers.push(`url(${final})`);
  if (e.still) layers.push(`url(${e.still})`);
  layers.push(`radial-gradient(120% 90% at 70% 20%, ${e.colors[1]}55, transparent 60%)`, `linear-gradient(160deg, ${e.colors[0]}, #0b0910 85%)`);
  return layers.join(', ');
}
