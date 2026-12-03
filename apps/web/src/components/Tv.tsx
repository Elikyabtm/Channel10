import type { ReactNode } from 'react';

/** Télévision rétro codée en CSS. Le contenu des menus s'affiche dans l'écran. */
export function Tv({ children, channel = '10' }: { children: ReactNode; channel?: string }) {
  return (
    <div className="room">
      <div className="tv">
        <div className="tv-antenna" aria-hidden />
        <div className="tv-screen">
          <div className="tv-static" aria-hidden />
          <div className="screen-content">{children}</div>
        </div>
        <div className="tv-side" aria-hidden>
          <div className="tv-channel">CH {channel}</div>
          <div className="knob" />
          <div className="knob" />
          <div className="grille" />
          <div className="tv-led" />
        </div>
      </div>
    </div>
  );
}
