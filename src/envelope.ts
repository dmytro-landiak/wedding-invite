import { CONTENT } from './content';
import { esc } from './html';

export type EnvData = 'loading' | 'ready' | 'not_found' | 'error';
export type EnvPhase = 'closed' | 'opening' | 'paused' | 'open';
export interface EnvState {
  phase: EnvPhase;
  data: EnvData;
}
export type EnvEvent =
  | { type: 'tap' }
  | { type: 'half' }
  | { type: 'end' }
  | { type: 'data'; data: 'ready' | 'not_found' | 'error' };

export function envReducer(s: EnvState, e: EnvEvent): EnvState {
  if (s.phase === 'open') return s;
  switch (e.type) {
    case 'tap':
      return s.phase === 'closed' && (s.data === 'loading' || s.data === 'ready') ? { ...s, phase: 'opening' } : s;
    case 'half':
      return s.phase === 'opening' && s.data === 'loading' ? { ...s, phase: 'paused' } : s;
    case 'end':
      if (s.phase !== 'opening') return s;
      return { ...s, phase: s.data === 'ready' ? 'open' : 'paused' };
    case 'data':
      if (e.data === 'ready') return { data: 'ready', phase: s.phase === 'paused' ? 'opening' : s.phase };
      return { data: e.data, phase: 'closed' };
  }
}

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
  durationMs?: number;
  onTap?: () => void;
}

/** Silver wax seal: uneven wax edge, grain, a pressed ring and a debossed monogram. */
const SEAL = `<svg class="seal-svg" viewBox="0 0 100 100" aria-hidden="true">
  <defs>
    <radialGradient id="seal-wax" cx="34%" cy="28%" r="82%">
      <stop offset="0" stop-color="#FFFFFF"/><stop offset=".2" stop-color="#E2E4E7"/><stop offset=".52" stop-color="#A3A7AD"/>
      <stop offset=".8" stop-color="#6E7278"/><stop offset="1" stop-color="#46494E"/>
    </radialGradient>
    <linearGradient id="seal-rim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#55595E"/><stop offset=".5" stop-color="#D3D6DA"/><stop offset="1" stop-color="#4B4E53"/>
    </linearGradient>
    <filter id="seal-grain" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="4" result="noise"/>
      <feColorMatrix in="noise" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .35 0" result="speck"/>
      <feComposite in="speck" in2="SourceGraphic" operator="in" result="grain"/>
      <feBlend in="SourceGraphic" in2="grain" mode="soft-light"/>
    </filter>
    <filter id="seal-press" x="-10%" y="-10%" width="120%" height="120%">
      <feOffset in="SourceAlpha" dx="-.6" dy="-.6" result="up"/><feFlood flood-color="#33363A" flood-opacity=".75"/>
      <feComposite in2="up" operator="in" result="shade"/>
      <feOffset in="SourceAlpha" dx=".7" dy=".7" result="down"/><feFlood flood-color="#FFFFFF" flood-opacity=".8"/>
      <feComposite in2="down" operator="in" result="light"/>
      <feMerge><feMergeNode in="shade"/><feMergeNode in="light"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <path fill="url(#seal-wax)" filter="url(#seal-grain)" d="M94.9 50.0C95.0 53.9 91.7 57.8 90.5 61.9C89.3 65.9 89.9 70.9 87.7 74.2C85.5 77.5 80.6 78.9 77.4 81.6C74.1 84.2 71.8 88.0 68.4 90.2C64.9 92.4 60.5 94.5 56.4 94.6C52.4 94.8 48.2 92.0 44.1 91.3C39.9 90.5 35.3 91.7 31.7 90.1C28.2 88.4 25.8 84.2 22.8 81.4C19.7 78.7 15.7 76.8 13.3 73.6C10.8 70.4 9.1 66.2 8.2 62.3C7.3 58.3 8.1 54.1 8.1 50.0C8.1 45.9 7.6 41.8 8.2 37.7C8.7 33.6 9.2 28.5 11.6 25.3C13.9 22.0 19.1 20.8 22.5 18.2C25.8 15.6 28.0 11.7 31.6 9.6C35.1 7.6 39.5 6.7 43.6 5.8C47.8 4.9 52.5 3.5 56.6 4.1C60.7 4.8 64.8 7.4 68.4 9.6C72.1 11.8 74.8 14.8 78.5 17.2C82.2 19.5 88.7 20.4 90.6 23.9C92.5 27.4 89.2 33.9 90.0 38.3C90.7 42.6 94.8 46.1 94.9 50.0Z"/>
  <circle cx="50" cy="50" r="35.5" fill="none" stroke="rgba(0,0,0,.28)" stroke-width=".9"/>
  <circle cx="50" cy="50" r="33.5" fill="none" stroke="url(#seal-rim)" stroke-width="2.4"/>
  <circle cx="50" cy="50" r="31" fill="none" stroke="rgba(255,255,255,.6)" stroke-width=".8"/>
  <text class="seal-mono" x="50" y="58.5" text-anchor="middle" filter="url(#seal-press)">%INITIALS%</text>
</svg>`.replace(/>\s+</g, '><');

function template(): string {
  const { groom, bride, initials } = CONTENT.couple;
  return `
<div class="env-stage">
  <p class="env-top fade">Запрошення на весілля</p>
  <button type="button" class="env-btn" aria-label="Відкрити запрошення">
    <span class="scene">
      <span class="back"></span>
      <span class="letter"><span class="letter-kicker">Запрошення</span><span class="letter-names">${esc(groom)} &amp; ${esc(bride)}</span></span>
      <span class="front"></span>
      <span class="flap"></span>
      <span class="seal">${SEAL.replace('%INITIALS%', esc(initials))}</span>
    </span>
    <span class="env-for fade">
      <span class="env-for-label">Для</span>
      <span class="env-name" data-env-name><span class="env-shimmer" aria-hidden="true"></span></span>
    </span>
    <span class="env-hint fade">Торкніться, щоб відкрити</span>
  </button>
  <p class="env-msg" data-env-msg role="status" hidden></p>
  <p class="env-bottom fade">${esc(groom)} &amp; ${esc(bride)} · ${esc(CONTENT.dateLabel)}</p>
</div>`;
}

export function mountEnvelope(root: HTMLElement, opts: EnvelopeOptions): EnvelopeController {
  const duration = opts.durationMs ?? 1850;
  const half = duration * 0.5;
  let state: EnvState = { phase: 'closed', data: 'loading' };
  let timers: ReturnType<typeof setTimeout>[] = [];
  let resolveOpened!: () => void;
  const opened = new Promise<void>((ok) => { resolveOpened = ok; });

  root.classList.add('envelope', 'is-loading');
  root.innerHTML = template();
  const button = root.querySelector<HTMLButtonElement>('.env-btn')!;
  const nameEl = root.querySelector<HTMLElement>('[data-env-name]')!;
  const forEl = root.querySelector<HTMLElement>('.env-for')!;
  const hintEl = root.querySelector<HTMLElement>('.env-hint')!;
  const msgEl = root.querySelector<HTMLElement>('[data-env-msg]')!;

  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };

  const schedule = (resuming: boolean) => {
    clearTimers();
    root.classList.toggle('is-resuming', resuming);
    if (opts.reducedMotion) {
      dispatch({ type: 'half' });
      dispatch({ type: 'end' });
      return;
    }
    if (!resuming) timers.push(setTimeout(() => dispatch({ type: 'half' }), half));
    timers.push(setTimeout(() => dispatch({ type: 'end' }), resuming ? half : duration));
  };

  const apply = (next: EnvState) => {
    const prev = state;
    state = next;
    root.classList.toggle('is-loading', next.data === 'loading');
    root.classList.toggle('is-opening', next.phase === 'opening');
    root.classList.toggle('is-paused', next.phase === 'paused');
    root.classList.toggle('is-open', next.phase === 'open');
    if (next.phase === 'closed') clearTimers();
    if (next.phase === 'opening' && prev.phase !== 'opening') schedule(prev.phase === 'paused');
    else if (next.phase === 'open' && prev.phase !== 'open') resolveOpened();
  };

  function dispatch(e: EnvEvent) {
    apply(envReducer(state, e));
  }

  const showMessage = (text: string) => {
    msgEl.textContent = text;
    msgEl.hidden = false;
    forEl.hidden = true;
    hintEl.hidden = true;
    button.setAttribute('aria-disabled', 'true');
  };

  button.addEventListener('click', () => {
    if (state.phase !== 'closed' || (state.data !== 'loading' && state.data !== 'ready')) return;
    opts.onTap?.();
    dispatch({ type: 'tap' });
  });

  return {
    showGuest(envelopeName) {
      nameEl.textContent = envelopeName;
      nameEl.classList.add('is-in');
      dispatch({ type: 'data', data: 'ready' });
    },
    previewName(envelopeName) {
      nameEl.textContent = envelopeName;
      nameEl.classList.add('is-in');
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
