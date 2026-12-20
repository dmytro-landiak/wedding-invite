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
/** The envelope shows whole once the fonts of its kicker and its seal letters are in, so nothing on it changes after it
 *  appears; only the corner sprigs then grow (src/styles/envelope.css). After this long it shows anyway. */
export const FONT_WAIT_MS = 1500;
/** The mockup's envelope is 390 px wide and needs about 700 px of height for its texts. */
const DESIGN_W = 390;
const DESIGN_H = 700;

export interface EnvelopeController {
  /** The guest's data is in: a tap now opens the invitation. */
  ready(): void;
  showNotFound(text: string): void;
  showError(text: string): void;
  opened: Promise<void>;
}

export interface EnvelopeOptions {
  reducedMotion: boolean;
  /** Runs inside the tap: the place to start the music, which browsers allow only from a gesture. */
  onTap?: () => void;
  /** Settles once the envelope's fonts are in; the default asks document.fonts. */
  loadFonts?: () => Promise<unknown>;
}

/** The faces the envelope writes in (src/styles/envelope.css): the seal letters and the kicker. */
function documentFonts(doc: Document) {
  return (): Promise<unknown> => {
    const fonts = doc.fonts as FontFaceSet | undefined;
    if (!fonts) return Promise.resolve();
    return Promise.all([
      fonts.load("400 48px 'Great Vibes'", 'D&O'),
      fonts.load("400 12px 'Jost'", 'ЗАПРОШЕННЯ НА ВЕСІЛЛЯ'),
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
  root.classList.add('envelope', 'is-loading', 'is-blank');
  root.innerHTML = template();
  const stage = root.querySelector<HTMLElement>('.e')!;
  const button = root.querySelector<HTMLButtonElement>('.e-tap')!;
  const msgEl = root.querySelector<HTMLElement>('[data-env-msg]')!;

  // Texts and the seal scale with the screen, so a short phone still sees the whole envelope.
  const fit = () => {
    const w = stage.clientWidth || DESIGN_W;
    const h = stage.clientHeight || DESIGN_H;
    stage.style.setProperty('--u', `${Math.min(w / DESIGN_W, h / DESIGN_H)}px`);
  };
  fit();
  window.addEventListener('resize', fit);

  // The seal letters and the kicker would pop in when their fonts arrive, so the envelope waits for them and appears
  // whole; the sprigs hold still until then.
  const show = () => {
    clearTimeout(fontWait);
    root.classList.remove('is-blank');
  };
  const fontWait = setTimeout(show, FONT_WAIT_MS);
  (opts.loadFonts ?? documentFonts(root.ownerDocument))().catch(() => {}).then(show);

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
    button.setAttribute('aria-disabled', 'true');
  };

  button.addEventListener('click', () => {
    if (state.phase !== 'closed' || (state.data !== 'loading' && state.data !== 'ready')) return;
    opts.onTap?.();
    dispatch({ type: 'tap' });
  });

  return {
    ready() {
      dispatch({ type: 'data', data: 'ready' });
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
