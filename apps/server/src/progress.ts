import { promises as fs } from 'node:fs';
import path from 'node:path';

/**
 * Progression persistée côté serveur (prototype : fichier JSON).
 * Seul le serveur écrit ici, et uniquement lorsqu'une simulation autoritaire
 * a validé la victoire d'un épisode. Remplaçable par Supabase plus tard.
 */
export interface EpisodeRecord { stars: number; bestTime: number; completedAt: string }
export interface Profile { fragments: number[]; episodes: Record<string, EpisodeRecord> }

export class ProgressStore {
  private data: Record<string, Profile> = {};
  private file: string;
  private writing: Promise<void> = Promise.resolve();
  private loaded = false;

  constructor(dir: string) {
    this.file = path.join(dir, 'progress.json');
  }

  async load() {
    if (this.loaded) return;
    this.loaded = true;
    try {
      this.data = JSON.parse(await fs.readFile(this.file, 'utf8'));
    } catch {
      this.data = {};
    }
  }

  get(profileId: string): Profile {
    return this.data[profileId] ?? { fragments: [], episodes: {} };
  }

  /**
   * Rattache la progression d'un profil invité à un compte (connexion depuis cet appareil).
   * Fusion sans perte : union des fragments, meilleures étoiles, meilleur temps. Idempotente.
   */
  async merge(fromId: string, toId: string) {
    const from = this.data[fromId];
    if (!from || fromId === toId) return this.get(toId);
    const to = this.data[toId] ?? { fragments: [], episodes: {} };
    to.fragments = [...new Set([...to.fragments, ...from.fragments])].sort((a, b) => a - b);
    for (const [ep, r] of Object.entries(from.episodes)) {
      const cur = to.episodes[ep];
      to.episodes[ep] = cur
        ? { stars: Math.max(cur.stars, r.stars), bestTime: Math.min(cur.bestTime, r.bestTime), completedAt: cur.completedAt > r.completedAt ? cur.completedAt : r.completedAt }
        : { ...r };
    }
    this.data[toId] = to;
    await this.flush();
    return to;
  }

  /** Enregistre une victoire validée par le serveur. */
  async recordVictory(profileIds: string[], episode: number, stars: number, timeS: number) {
    const now = new Date().toISOString();
    for (const id of profileIds) {
      const p = this.data[id] ?? { fragments: [], episodes: {} };
      if (!p.fragments.includes(episode)) p.fragments.push(episode);
      p.fragments.sort((a, b) => a - b);
      const prev = p.episodes[episode];
      p.episodes[episode] = {
        stars: Math.max(stars, prev?.stars ?? 0),
        bestTime: prev ? Math.min(prev.bestTime, timeS) : timeS,
        completedAt: now,
      };
      this.data[id] = p;
    }
    await this.flush();
  }

  private flush() {
    this.writing = this.writing.then(async () => {
      await fs.mkdir(path.dirname(this.file), { recursive: true });
      const tmp = this.file + '.tmp';
      await fs.writeFile(tmp, JSON.stringify(this.data, null, 1));
      await fs.rename(tmp, this.file);
    }).catch((e) => console.error('[progress] écriture impossible', e));
    return this.writing;
  }
}

export const progress = new ProgressStore(process.env.DATA_DIR || path.resolve('data'));
