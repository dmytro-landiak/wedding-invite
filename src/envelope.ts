import { CONTENT } from './content';
import { ENVELOPE_BOTTOM, SEAL, SPARKS, SPRIGS, SPRIGS_TOP } from './invite/art';
import { heroArt } from './invite/hero';

export type EnvData = 'loading' | 'ready' | 'not_found' | 'error';
/** closed → opening (the timeline plays) → open; `waiting` holds the risen card until the guest data arrives. */
export type EnvPhase = 'closed' | 'opening' | 'waiting' | 'open';
export interface EnvState {
  phase: EnvPhase;
  data: EnvData;
}
export type EnvEvent =
  | { type: 'tap' }
  | { type: 'end' }
  | { type: 'data'; data: 'ready' | 'not_found' | 'error' };

export function envReducer(s: EnvState, e: EnvEvent): EnvState {
  if (s.phase === 'open') return s;
  switch (e.type) {
    case 'tap':
      return s.phase === 'closed' && (s.data === 'loading' || s.data === 'ready') ? { ...s, phase: 'opening' } : s;
    case 'end':
      if (s.phase !== 'opening') return s;
      return { ...s, phase: s.data === 'ready' ? 'open' : 'waiting' };
    case 'data':
      if (e.data === 'ready') return { data: 'ready', phase: s.phase === 'waiting' ? 'open' : s.phase };
      return { data: e.data, phase: 'closed' };
  }
}

/** Stage classes after the tap, as in the mockup: the seal swells, the flap opens, sparks, the photo card rises. */
export const STAGES: [string, number][] = [['n1', 0], ['n2', 550], ['n3', 1250], ['n4', 2100]];
/** When the page may appear under the card (the envelope then fades out). */
export const OPEN_AT = 4200;
/** How long the fade takes before the envelope is hidden. */
export const FADE_MS = 700;
/** The envelope fills in three steps: the corner sprigs grow (src/styles/envelope.css), the seal fades in after
 *  SPRIGS_MS once its letters' font is in, and the writing at least SEAL_MS later, once the guest's name and its fonts are
 *  in. After REVEAL_MAX_MS everything shows anyway, with a shimmer where the name will be. */
export const SPRIGS_MS = 1100;
export const SEAL_MS = 700;
export const REVEAL_MAX_MS = 4000;
/** The mockup's envelope is 390 px wide and needs about 700 px of height for its texts. */
const DESIGN_W = 390;
const DESIGN_H = 700;

export interface EnvelopeController {
  showGuest(envelopeName: string): void;
  /** Shows a name saved from an earlier visit; the envelope still waits for fresh data. */
  previewName(envelopeName: string): void;
  showNotFound(text: string): void;
  showError(text: string): void;
  opened: Promise<void>;
}

export interface EnvelopeOptions {
  reducedMotion: boolean;
  /** Runs inside the tap: the place to start the music, which browsers allow only from a gesture. */
  onTap?: () => void;
  /** Settles once the envelope's fonts can draw this text; the default asks document.fonts. */
  loadFonts?: (text: string) => Promise<unknown>;
}

/** The faces the envelope writes in (src/styles/envelope.css), with the text each has to draw. */
function documentFonts(doc: Document) {
  return (text: string): Promise<unknown> => {
    const fonts = doc.fonts as FontFaceSet | undefined;
    if (!fonts) return Promise.resolve();
    return Promise.all([
      fonts.load("400 48px 'Great Vibes'", `D&O${text}`),
      fonts.load("400 12px 'Jost'", 'ЗАПРОШЕННЯ НА ВЕСІЛЛЯ ДЛЯ'),
      fonts.load("500 20px 'Cormorant Garamond'", text),
    ]);
  };
}

function template(): string {
  return `
<div class="e">
  <div class="e-inside"></div>
  <div class="e-glow"></div>
  ${SPARKS}
  <div class="e-side e-side-l"><i></i></div>
  <div class="e-side e-side-r"><i></i></div>
  <div class="e-bottom"><div class="e-bottom-shape" style="clip-path:${ENVELOPE_BOTTOM};-webkit-clip-path:${ENVELOPE_BOTTOM}">${SPRIGS}</div></div>
  <div class="e-top"><div class="e-top-shape">${SPRIGS_TOP}<p class="e-kicker">Запрошення на весілля</p></div><div class="e-seal">${SEAL}</div></div>
  <p class="e-text e-for">Для</p>
  <p class="e-text e-name" data-env-name></p>
  <p class="e-text e-msg" data-env-msg role="status" hidden></p>
  <div class="e-veil"></div>
  <div class="e-card">${heroArt(CONTENT, false)}</div>
  <button type="button" class="e-tap" aria-label="Відкрити запрошення"></button>
</div>`;
}

export function mountEnvelope(root: HTMLElement, opts: EnvelopeOptions): EnvelopeController {
  let state: EnvState = { phase: 'closed', data: 'loading' };
  let timers: ReturnType<typeof setTimeout>[] = [];
  let resolveOpened!: () => void;
  const opened = new Promise<void>((ok) => { resolveOpened = ok; });

  // The page is drawn under the envelope as soon as its data comes; it must not scroll until the envelope is gone.
  const html = root.ownerDocument.documentElement;
  html.classList.add('env-up');
  root.classList.add('envelope', 'is-loading', 'is-blank', 'no-seal');
  root.innerHTML = template();
  const stage = root.querySelector<HTMLElement>('.e')!;
  const button = root.querySelector<HTMLButtonElement>('.e-tap')!;
  const nameEl = root.querySelector<HTMLElement>('[data-env-name]')!;
  const forEl = root.querySelector<HTMLElement>('.e-for')!;
  const msgEl = root.querySelector<HTMLElement>('[data-env-msg]')!;

  // Texts and the seal scale with the screen, so a short phone still sees the whole envelope.
  const fit = () => {
    const w = stage.clientWidth || DESIGN_W;
    const h = stage.clientHeight || DESIGN_H;
    stage.style.setProperty('--u', `${Math.min(w / DESIGN_W, h / DESIGN_H)}px`);
  };
  fit();
  window.addEventListener('resize', fit);

  // On a first visit the name takes a couple of seconds, and the script font may come later still: rather than let
  // the seal letters and the name pop in, the envelope fills in steps that leave the request time to answer.
  const loadFonts = opts.loadFonts ?? documentFonts(root.ownerDocument);
  const wait = (ms: number) => new Promise<void>((ok) => {
    if (opts.reducedMotion) ok();
    else setTimeout(ok, ms);
  });
  const showSeal = () => root.classList.remove('no-seal');
  const reveal = () => {
    clearTimeout(revealCap);
    showSeal();
    root.classList.remove('is-blank');
  };
  const revealCap = setTimeout(reveal, REVEAL_MAX_MS);
  const sealShown = Promise.all([wait(SPRIGS_MS), loadFonts('').catch(() => {})]).then(showSeal);
  const writingMayCome = sealShown.then(() => wait(SEAL_MS));
  const revealWith = (text: string) => {
    Promise.all([loadFonts(text).catch(() => {}), writingMayCome]).then(reveal);
  };

  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };
  const setStage = (n: number) => STAGES.forEach(([cls], i) => stage.classList.toggle(cls, i < n));
  // The opening is drawn for a phone-sized envelope. On a wide screen (src/layout.ts) the narrow card would then have
  // to grow into the wide page, so there the envelope simply fades into the page.
  let quick = false;

  const play = () => {
    clearTimers();
    quick = !opts.reducedMotion && html.dataset.layout === 'split';
    if (opts.reducedMotion || quick) {
      if (quick) {
        dispatch({ type: 'end' });
        return;
      }
      setStage(STAGES.length);
      dispatch({ type: 'end' });
      return;
    }
    setStage(1);
    STAGES.slice(1).forEach(([, at], i) => timers.push(setTimeout(() => setStage(i + 2), at)));
    timers.push(setTimeout(() => dispatch({ type: 'end' }), OPEN_AT));
  };

  const finish = () => {
    // The risen card covers the whole envelope, so only it is left to fade. iPhone Safari fades the envelope's layers
    // (3D flap, glow, sparks) one by one rather than as one picture, which let the bright ones flash through the card.
    if (!quick && !opts.reducedMotion) {
      stage.querySelectorAll<HTMLElement>(':scope > :not(.e-card):not(.e-tap)').forEach((el) => { el.hidden = true; });
    }
    stage.classList.add('n5');
    root.classList.add('is-open');
    html.classList.remove('env-up');
    window.removeEventListener('resize', fit);
    resolveOpened();
    if (opts.reducedMotion) root.hidden = true;
    else timers.push(setTimeout(() => { root.hidden = true; }, FADE_MS));
  };

  const apply = (next: EnvState) => {
    const prev = state;
    state = next;
    root.classList.toggle('is-loading', next.data === 'loading');
    root.classList.toggle('is-waiting', next.phase === 'waiting');
    if (next.phase === 'closed' && prev.phase !== 'closed') {
      clearTimers();
      setStage(0);
    }
    if (next.phase === 'opening' && prev.phase === 'closed') play();
    if (next.phase === 'open' && prev.phase !== 'open') {
      if (!quick) setStage(STAGES.length);
      finish();
    }
  };

  function dispatch(e: EnvEvent) {
    apply(envReducer(state, e));
  }

  const showMessage = (text: string) => {
    msgEl.textContent = text;
    msgEl.hidden = false;
    forEl.hidden = true;
    nameEl.hidden = true;
    button.setAttribute('aria-disabled', 'true');
    revealWith(text);
  };

  button.addEventListener('click', () => {
    if (state.phase !== 'closed' || (state.data !== 'loading' && state.data !== 'ready')) return;
    opts.onTap?.();
    reveal();
    dispatch({ type: 'tap' });
  });

  return {
    showGuest(envelopeName) {
      nameEl.textContent = envelopeName;
      revealWith(envelopeName);
      dispatch({ type: 'data', data: 'ready' });
    },
    previewName(envelopeName) {
      nameEl.textContent = envelopeName;
      revealWith(envelopeName);
    },
    showNotFound(text) {
      showMessage(text);
      dispatch({ type: 'data', data: 'not_found' });
    },
    showError(text) {
      showMessage(text);
      dispatch({ type: 'data', data: 'error' });
    },
    opened,
  };
}
