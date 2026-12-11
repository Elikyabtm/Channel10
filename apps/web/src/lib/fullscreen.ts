'use client';
/** Plein écran du navigateur (API Fullscreen, préfixe WebKit pour Safari). Toujours silencieux en cas de refus. */
type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

export function isFullscreen(): boolean {
  const d = document as FsDoc;
  return !!(d.fullscreenElement ?? d.webkitFullscreenElement);
}

export async function enterFullscreen(): Promise<boolean> {
  if (isFullscreen()) return true;
  const el = document.documentElement as FsEl;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    else return false;
    // téléphone : garder le paysage (Android ; ignoré ailleurs)
    try { await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape'); } catch { /* non pris en charge */ }
    return true;
  } catch { return false; } // refusé : il faut un clic ou une touche de l'utilisateur
}

export async function exitFullscreen() {
  if (!isFullscreen()) return;
  const d = document as FsDoc;
  try { if (d.exitFullscreen) await d.exitFullscreen(); else await d.webkitExitFullscreen?.(); } catch { /* déjà sorti */ }
}

export function toggleFullscreen() { return isFullscreen() ? exitFullscreen() : enterFullscreen(); }

/** Suit l'état du plein écran (entrée, sortie par Échap ou F11). */
export function onFullscreenChange(cb: (on: boolean) => void): () => void {
  const h = () => cb(isFullscreen());
  document.addEventListener('fullscreenchange', h);
  document.addEventListener('webkitfullscreenchange', h);
  return () => { document.removeEventListener('fullscreenchange', h); document.removeEventListener('webkitfullscreenchange', h); };
}
