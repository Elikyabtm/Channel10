/**
 * Comptes joueurs (Supabase Auth), facultatifs.
 *
 * Le serveur ne détient aucune clé secrète : il vérifie le jeton d'accès d'un joueur en le présentant à
 * Supabase (`GET /auth/v1/user`) avec la clé publique du projet. Supabase répond avec l'utilisateur
 * si le jeton est valide et non expiré, quel que soit le type de clé de signature du projet.
 * Sans SUPABASE_URL / SUPABASE_ANON_KEY, les comptes sont désactivés et tout le monde joue en invité.
 */
export interface Account { id: string; email: string | null }

const cache = new Map<string, { account: Account | null; until: number }>();
const CACHE_MS = 60_000;

function config() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_ANON_KEY || '';
  return url && key ? { url, key } : null;
}

export function accountsEnabled() { return config() !== null; }

/** Clé de progression d'un compte (distincte des identifiants invités). */
export const accountKey = (a: Account) => `user:${a.id}`;

/** Vérifie un jeton d'accès Supabase. `null` : jeton invalide, expiré, ou comptes désactivés. */
export async function verifyAccessToken(token: unknown): Promise<Account | null> {
  const cfg = config();
  if (!cfg || typeof token !== 'string' || token.length < 20 || token.length > 4096) return null;
  const hit = cache.get(token);
  if (hit && hit.until > Date.now()) return hit.account;
  let account: Account | null = null;
  try {
    const r = await fetch(`${cfg.url}/auth/v1/user`, {
      headers: { apikey: cfg.key, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    });
    if (r.ok) {
      const u = await r.json() as { id?: unknown; email?: unknown };
      if (typeof u.id === 'string' && /^[0-9a-f-]{36}$/i.test(u.id)) account = { id: u.id, email: typeof u.email === 'string' ? u.email : null };
    } else if (r.status >= 500) {
      throw new Error(`Supabase ${r.status}`);
    }
  } catch (e) {
    // Supabase injoignable : on refuse le jeton sans le mettre en cache
    console.warn('[auth] vérification impossible', String(e));
    return null;
  }
  if (cache.size > 5000) cache.clear();
  cache.set(token, { account, until: Date.now() + CACHE_MS });
  return account;
}

/** Jeton « Bearer » d'une requête HTTP. */
export function bearer(header: string | string[] | undefined): string | null {
  const h = Array.isArray(header) ? header[0] : header;
  const m = h?.match(/^Bearer\s+(\S+)$/i);
  return m ? m[1]! : null;
}
