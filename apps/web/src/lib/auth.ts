'use client';
/**
 * Comptes joueurs (Supabase Auth), facultatifs : sans compte on joue en invité.
 * Seules l'URL du projet et sa clé publique (« anon » / « publishable ») sont côté client : elles ne sont pas secrètes.
 * Le serveur de jeu vérifie lui-même le jeton d'accès envoyé à la connexion d'un salon.
 */
import { useEffect, useState } from 'react';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { HTTP_URL, getName, getProfileId, setName } from './profile';

// références littérales : Next.js remplace ces variables au build
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

let client: SupabaseClient | null = null;
function sb(): SupabaseClient | null {
  if (!URL_ || !KEY || typeof window === 'undefined') return null;
  if (!client) {
    client = createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'c10.auth' } });
    client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) void onSignedIn(session.access_token, session.user);
      // arrivée par le lien « mot de passe oublié » reçu par e-mail : il faut choisir un nouveau mot de passe
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
    });
  }
  return client;
}

export const authEnabled = () => !!URL_ && !!KEY;

/** À appeler au chargement : lit le lien reçu par e-mail (confirmation, mot de passe oublié) s'il y en a un. */
export function initAuth() { sb(); }

let recovery = false;
const recoveryListeners = new Set<(v: boolean) => void>();
function setRecovery(v: boolean) { recovery = v; recoveryListeners.forEach((f) => f(v)); }
/** true : le joueur vient du lien « mot de passe oublié » et doit choisir un nouveau mot de passe. */
export function useRecovery(): boolean {
  const [v, setV] = useState(recovery);
  useEffect(() => { setV(recovery); recoveryListeners.add(setV); return () => { recoveryListeners.delete(setV); }; }, []);
  return v;
}

/** Mot de passe oublié : Supabase envoie un lien qui ramène sur le jeu. */
export async function requestPasswordReset(email: string): Promise<string | null> {
  const c = sb(); if (!c) return 'Comptes non configurés.';
  if (!email.trim()) return 'Renseignez votre e-mail.';
  const { error } = await c.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
  return error ? frenchError(error.message) : null;
}

/** Nouveau mot de passe, après le lien « mot de passe oublié ». */
export async function setNewPassword(password: string): Promise<string | null> {
  const c = sb(); if (!c) return 'Comptes non configurés.';
  if (password.length < 8) return 'Mot de passe trop court (8 caractères minimum).';
  const { error } = await c.auth.updateUser({ password });
  if (error) return frenchError(error.message);
  setRecovery(false);
  return null;
}

export interface Account { email: string; pseudo: string }
const toAccount = (u: User): Account => ({ email: u.email ?? '', pseudo: String(u.user_metadata?.pseudo ?? '') });

/** Jeton d'accès à envoyer au serveur de jeu (rafraîchi automatiquement), ou undefined en invité. */
export async function getAccessToken(): Promise<string | undefined> {
  const c = sb();
  if (!c) return undefined;
  const { data } = await c.auth.getSession();
  return data.session?.access_token ?? undefined;
}

/** Après connexion : la progression invitée de cet appareil rejoint le compte ; le pseudo du compte est repris. */
async function onSignedIn(token: string, user: User) {
  const pseudo = toAccount(user).pseudo;
  if (pseudo && !getName()) setName(pseudo);
  try {
    await fetch(`${HTTP_URL}/progress/claim`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId: getProfileId() }),
    });
  } catch { /* serveur injoignable : nouvel essai à la prochaine connexion */ }
}

function frenchError(m: string): string {
  if (/invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/email not confirmed/i.test(m)) return 'Confirmez d\'abord votre adresse : ouvrez le lien reçu par e-mail.';
  if (/already registered|already been registered/i.test(m)) return 'Un compte existe déjà avec cet e-mail.';
  if (/password.*(at least|short)|weak/i.test(m)) return 'Mot de passe trop court (8 caractères minimum).';
  if (/invalid.*email|email.*invalid/i.test(m)) return 'Adresse e-mail invalide.';
  if (/different from the old/i.test(m)) return 'Le nouveau mot de passe doit être différent de l\'ancien.';
  if (/session missing|expired|invalid.*(token|link)/i.test(m)) return 'Lien expiré ou déjà utilisé. Redemandez un e-mail « mot de passe oublié ».';
  if (/rate limit|too many/i.test(m)) return 'Trop de tentatives. Réessayez dans quelques minutes.';
  if (/fetch|network/i.test(m)) return 'Service de comptes injoignable. Vérifiez votre connexion.';
  return m;
}

export async function signIn(email: string, password: string): Promise<string | null> {
  const c = sb(); if (!c) return 'Comptes non configurés.';
  const { error } = await c.auth.signInWithPassword({ email: email.trim(), password });
  return error ? frenchError(error.message) : null;
}

/** Création de compte. `confirm` : Supabase attend la confirmation de l'adresse e-mail. */
export async function signUp(email: string, password: string, pseudo: string): Promise<{ error: string | null; confirm: boolean }> {
  const c = sb(); if (!c) return { error: 'Comptes non configurés.', confirm: false };
  if (password.length < 8) return { error: 'Mot de passe trop court (8 caractères minimum).', confirm: false };
  const { data, error } = await c.auth.signUp({
    email: email.trim(), password,
    options: { data: { pseudo: pseudo.trim().slice(0, 16) }, emailRedirectTo: window.location.origin },
  });
  if (error) return { error: frenchError(error.message), confirm: false };
  return { error: null, confirm: !data.session };
}

export async function signOut() { await sb()?.auth.signOut(); }

/** Compte connecté (mis à jour en direct), `null` en invité, `undefined` pendant le chargement. */
export function useAccount(): Account | null | undefined {
  const [acc, setAcc] = useState<Account | null | undefined>(undefined);
  useEffect(() => {
    const c = sb();
    if (!c) { setAcc(null); return; }
    c.auth.getSession().then(({ data }) => setAcc(data.session ? toAccount(data.session.user) : null));
    const { data } = c.auth.onAuthStateChange((_e, s) => setAcc(s ? toAccount(s.user) : null));
    return () => data.subscription.unsubscribe();
  }, []);
  return acc;
}
