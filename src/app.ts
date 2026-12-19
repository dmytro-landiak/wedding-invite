import { fetchGuest, parseToken, submitAnswer } from './api';
import { CONTENT } from './content';
import { mountEnvelope } from './envelope';
import { mountForm } from './invite/form';
import { HERO_SIZES, heroSrcset, renderInvite } from './invite/render';
import { startCountdown } from './invite/time';
import { forgetName, readName, saveName } from './nameCache';
import { initReveal } from './reveal';

export interface StartEnv {
  search: string;
  reducedMotion: boolean;
  doc: Document;
  storage?: Storage | null;
}

/** Starts loading the couple photo while the envelope animation plays. */
function preloadHero() {
  const base = import.meta.env.BASE_URL + 'img/';
  const img = new Image();
  img.sizes = HERO_SIZES;
  img.srcset = heroSrcset(base);
  img.src = `${base}couple-800.webp`;
}

export async function start({ search, reducedMotion, doc, storage = null }: StartEnv): Promise<void> {
  doc.documentElement.classList.add('js');
  const app = doc.getElementById('app')!;
  const envelope = mountEnvelope(doc.getElementById('envelope')!, { reducedMotion, onTap: preloadHero });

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
  app.innerHTML = `<div class="page">${renderInvite(CONTENT, d, token, new Date())}</div>`;
  mountForm(app.querySelector<HTMLElement>('#rsvp')!, d.guest, CONTENT, d.answer, (a) => submitAnswer(token, a));
  envelope.showGuest(d.guest.envelopeName);
  saveName(storage, token, d.guest.envelopeName);

  await envelope.opened;
  app.hidden = false;
  initReveal(app, { reducedMotion });
  startCountdown(app, new Date(CONTENT.start), reducedMotion);
}
