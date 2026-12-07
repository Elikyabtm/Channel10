import manifestJson from '../../public/assets/manifest.json';

/**
 * Tenues d'épisode (« ep02 » : combinaison rouge…). Une tenue n'est utilisée que si elle couvre
 * TOUTES les animations du héros de base : sinon le personnage changerait de style en cours de jeu
 * (grimper, porter, tomber…). Tant qu'elle est incomplète, l'épisode montre les héros de base.
 */
export interface SkinAnims { anims: Record<string, string[]> }
export interface SkinManifest { characters: Record<string, SkinAnims>; skins?: Record<string, Record<string, SkinAnims>> }

export function skinComplete(m: SkinManifest, avatar: string, skin?: string): boolean {
  const s = skin ? m.skins?.[skin]?.[avatar] : undefined;
  const base = m.characters[avatar];
  if (!s || !base) return false;
  return Object.keys(base.anims).every((a) => (s.anims[a]?.length ?? 0) > 0);
}

/** Tenue à afficher pour ce héros dans cet épisode, ou undefined (tenue de base). */
export const usableSkin = (avatar: string, skin?: string) => (skinComplete(manifestJson as SkinManifest, avatar, skin) ? skin : undefined);
