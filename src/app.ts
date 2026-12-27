import { fetchGuest, parseToken, submitAnswer } from './api';
import { CONTENT } from './content';
import { mountEnvelope } from './envelope';
import { mountForm, showAnswersClosed } from './invite/form';
import { initHeart } from './invite/heart';
import { heroPhoto } from './invite/hero';
import { music, type Track } from './invite/music';
import { albumActions, answersClosed, renderInvite } from './invite/render';
import { startCountdown } from './invite/time';

export interface StartEnv {
  search: string;
  reducedMotion: boolean;
  doc: Document;
  /** The background song; null plays nothing. */
  track?: Track | null;
  /** Loads the page again after a loading error. */
  reload?: () => void;
}

/** Makes sure the couple photo is coming before the envelope card shows it. */
function preloadHero() {
  const img = new Image();
  img.src = heroPhoto();
}

export async function start({ search, reducedMotion, doc, track = null, reload }: StartEnv): Promise<void> {
  doc.documentElement.classList.add('js');
  const app = doc.getElementById('app')!;
  const song = music(track, doc);
  const envelope = mountEnvelope(doc.getElementById('envelope')!, {
    reducedMotion,
    onRetry: reload,
    onTap: () => {
      song.play();
      preloadHero();
    },
  });

  const token = parseToken(search);
  if (!token) {
    song.stop();
    envelope.showNotFound(CONTENT.notFound);
    return;
  }
  const res = await fetchGuest(token);
  if (res.status === 'not_found') {
    song.stop();
    envelope.showNotFound(CONTENT.notFound);
    return;
  }
  if (res.status === 'error') {
    song.stop();
    envelope.showError(CONTENT.fallbackError);
    return;
  }

  const d = res.data;
  app.innerHTML = renderInvite(CONTENT, d, token, new Date());
  const rsvp = app.querySelector<HTMLElement>('#rsvp')!;
  if (answersClosed(d.contact.answersClose, new Date())) showAnswersClosed(rsvp);
  else mountForm(rsvp, d.guest, CONTENT, d.answer, async (a) => {
    const result = await submitAnswer(token, a);
    if (result === 'ok') {
      app.querySelector('[data-album-actions]')!.innerHTML = albumActions(d.contact, a.attending, token, new Date());
    }
    return result;
  });
  // Shown under the opaque envelope right away, so the first screen's photo is painted before the envelope fades.
  // Until then the keyboard and screen readers must not reach it.
  app.setAttribute('inert', '');
  app.hidden = false;
  song.sync();
  envelope.ready();

  await envelope.opened;
  app.removeAttribute('inert');
  initHeart(app, { reducedMotion });
  startCountdown(app, new Date(CONTENT.start));
}
