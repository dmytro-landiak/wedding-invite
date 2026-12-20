import { fetchGuest, parseToken, submitAnswer } from './api';
import { CONTENT } from './content';
import { mountEnvelope } from './envelope';
import { mountForm } from './invite/form';
import { initHeart } from './invite/heart';
import { heroPhoto } from './invite/hero';
import { music, type Track } from './invite/music';
import { renderInvite } from './invite/render';
import { startCountdown } from './invite/time';
import { forgetName, readName, saveName } from './nameCache';

export interface StartEnv {
  search: string;
  reducedMotion: boolean;
  doc: Document;
  storage?: Storage | null;
  /** The background song; null plays nothing. */
  track?: Track | null;
}

/** Makes sure the couple photo is coming before the envelope card shows it. */
function preloadHero() {
  const img = new Image();
  img.src = heroPhoto();
}

export async function start({ search, reducedMotion, doc, storage = null, track = null }: StartEnv): Promise<void> {
  doc.documentElement.classList.add('js');
  const app = doc.getElementById('app')!;
  const song = music(track, doc);
  const envelope = mountEnvelope(doc.getElementById('envelope')!, {
    reducedMotion,
    onTap: () => {
      song.play();
      preloadHero();
    },
  });

  const token = parseToken(search);
  if (!token) {
    envelope.showNotFound(CONTENT.notFound);
    return;
  }
  const saved = readName(storage, token);
  if (saved) envelope.previewName(saved);
  const res = await fetchGuest(token);
  if (res.status === 'not_found') {
    forgetName(storage, token);
    envelope.showNotFound(CONTENT.notFound);
    return;
  }
  if (res.status === 'error') {
    envelope.showError(CONTENT.fallbackError);
    return;
  }

  const d = res.data;
  app.innerHTML = renderInvite(CONTENT, d, token, new Date());
  mountForm(app.querySelector<HTMLElement>('#rsvp')!, d.guest, CONTENT, d.answer, (a) => submitAnswer(token, a));
  // Shown under the opaque envelope right away, so the first screen's photo is painted before the envelope fades.
  app.hidden = false;
  song.sync();
  envelope.showGuest(d.guest.envelopeName);
  saveName(storage, token, d.guest.envelopeName);

  await envelope.opened;
  initHeart(app, { reducedMotion });
  startCountdown(app, new Date(CONTENT.start), reducedMotion);
}
