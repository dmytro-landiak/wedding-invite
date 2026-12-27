import { HINT_PAUSE, HINT_PLAY } from './hero';

/** What the page needs from an <audio> element; tests pass a stub. */
export interface Track {
  play(): Promise<void> | void;
  pause(): void;
  readonly paused: boolean;
  addEventListener(type: 'play' | 'pause', fn: () => void): void;
}

export interface Music {
  /** Starts the song; call it from a tap, the only moment phones allow sound. */
  play(): void;
  stop(): void;
  toggle(): void;
  /** Redraws every player on the page: the hero's and the copy on the envelope card. */
  sync(): void;
}

/** Background song: one track, the hero button toggles it, and it rests while the page is in the background. */
export function music(track: Track | null, doc: Document): Music {
  let resume = false;
  const sync = () => {
    const on = !!track && !track.paused;
    doc.querySelectorAll<HTMLElement>('.h-player').forEach((p) => {
      p.classList.toggle('on', on);
      p.classList.toggle('off', !on);
      const hint = p.querySelector('.h-hint');
      if (hint) hint.textContent = on ? HINT_PAUSE : HINT_PLAY;
      p.querySelector('button.h-btn')?.setAttribute('aria-pressed', String(on));
    });
  };
  const play = () => {
    if (!track) return;
    try {
      const p = track.play();
      if (p && typeof p.catch === 'function') p.catch(sync);
    } catch {
      // A browser that refuses to play leaves the button for the guest to try.
    }
    sync();
  };
  const toggle = () => {
    if (!track) return;
    if (track.paused) play();
    else track.pause();
  };

  track?.addEventListener('play', sync);
  track?.addEventListener('pause', sync);
  doc.addEventListener('click', (e) => {
    if ((e.target as Element | null)?.closest?.('button.h-btn')) toggle();
  });
  doc.addEventListener('visibilitychange', () => {
    if (!track) return;
    if (doc.visibilityState === 'hidden') {
      resume = !track.paused;
      track.pause();
    } else if (resume) {
      resume = false;
      play();
    }
  });
  return { play, stop: () => track?.pause(), toggle, sync };
}
