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

/** Silver wax seal pressed with an old-style stamp: poured edge, raised rim, beaded border, laurel wreath and two rings. */
const SEAL = `<svg class="seal-svg" viewBox="0 0 100 100" aria-hidden="true">
  <defs>
    <radialGradient id="seal-wax" cx="34%" cy="28%" r="80%">
      <stop offset="0" stop-color="#FFFFFF"/><stop offset=".18" stop-color="#E2E6EA"/><stop offset=".5" stop-color="#A3AAB4"/>
      <stop offset=".82" stop-color="#6D7480"/><stop offset="1" stop-color="#525862"/>
    </radialGradient>
    <radialGradient id="seal-well" cx="60%" cy="64%" r="75%">
      <stop offset="0" stop-color="#DCE0E5"/><stop offset=".6" stop-color="#B3BAC3"/><stop offset="1" stop-color="#8A929D"/>
    </radialGradient>
    <linearGradient id="seal-rim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFFFF"/><stop offset=".45" stop-color="#C9CDD2"/><stop offset="1" stop-color="#7C8189"/>
    </linearGradient>
    <filter id="seal-grain" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="4" result="noise"/>
      <feColorMatrix in="noise" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .3 0" result="speck"/>
      <feComposite in="speck" in2="SourceGraphic" operator="in" result="grain"/>
      <feBlend in="SourceGraphic" in2="grain" mode="soft-light"/>
    </filter>
    <filter id="seal-press" x="-10%" y="-10%" width="120%" height="120%">
      <feOffset in="SourceAlpha" dx="-.55" dy="-.55" result="up"/><feFlood flood-color="#5A5F66" flood-opacity=".85"/>
      <feComposite in2="up" operator="in" result="shade"/>
      <feOffset in="SourceAlpha" dx=".6" dy=".6" result="down"/><feFlood flood-color="#FFFFFF" flood-opacity=".95"/>
      <feComposite in2="down" operator="in" result="light"/>
      <feMerge><feMergeNode in="shade"/><feMergeNode in="light"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <path fill="url(#seal-wax)" filter="url(#seal-grain)" d="M94.2 50C94.3 51.9 94.4 53.9 94 55.8C93.7 57.7 92.8 59.5 92.1 61.3C91.5 63.1 90.7 64.8 90.2 66.6C89.7 68.5 89.8 70.7 89.2 72.6C88.5 74.5 87.8 76.6 86.5 78C85.2 79.4 83 80.3 81.2 81.2C79.3 82 77.2 82.5 75.5 83.2C73.7 84 72.2 84.8 70.6 85.7C69 86.6 67.6 87.8 66 88.5C64.3 89.3 62.5 89.9 60.8 90.2C59 90.5 57.1 90.2 55.3 90.2C53.5 90.1 51.8 89.8 50 89.8C48.2 89.8 46.5 90.1 44.7 90.2C42.9 90.3 41 90.6 39.1 90.5C37.3 90.4 35.5 89.9 33.7 89.4C31.9 88.9 30.2 88 28.4 87.4C26.6 86.7 24.8 86.1 22.8 85.4C20.9 84.8 18.5 84.3 16.7 83.3C15 82.2 13.1 80.8 12.2 79C11.2 77.3 11.1 74.7 10.9 72.6C10.7 70.4 11.1 68.1 11 66.1C10.9 64.2 10.6 62.4 10.4 60.6C10.1 58.8 9.8 57.1 9.7 55.3C9.7 53.5 10 51.7 10.2 50C10.3 48.3 10.6 46.6 10.7 44.8C10.8 43.1 10.6 41.3 10.6 39.4C10.7 37.6 10.6 35.6 11 33.8C11.4 32.1 12.2 30.3 13.2 28.7C14.1 27.2 15.5 25.9 16.7 24.5C17.9 23 19.1 21.7 20.3 20.3C21.5 18.9 22.6 17.3 23.8 15.9C25.1 14.5 26.4 13 27.9 11.7C29.3 10.4 30.9 9 32.6 8C34.3 7 36.2 6.3 38.1 5.8C40.1 5.3 42.1 5.2 44.1 5.1C46.1 5 48.1 5 50 5.3C51.9 5.6 53.9 6.2 55.7 6.9C57.5 7.5 59.2 8.5 60.9 9.4C62.6 10.2 64.2 10.9 65.8 11.8C67.4 12.7 69.1 13.5 70.5 14.5C71.9 15.6 73.2 17 74.3 18.3C75.5 19.6 76.4 21.2 77.5 22.5C78.7 23.8 79.8 24.9 81.2 26.1C82.5 27.2 84.2 28.2 85.6 29.5C87 30.7 88.4 32.1 89.4 33.7C90.4 35.2 91 37.1 91.6 38.8C92.2 40.6 92.6 42.5 93 44.3C93.5 46.2 94 48.1 94.2 50Z"/>
  <circle cx="50" cy="50" r="35" fill="none" stroke="url(#seal-rim)" stroke-width="3.2"/>
  <circle cx="50" cy="50" r="33" fill="url(#seal-well)"/>
  <circle cx="50" cy="50" r="33" fill="none" stroke="rgba(70,74,80,.45)" stroke-width="1"/>
  <g class="seal-imprint" filter="url(#seal-press)">
    <g fill="#6C737E"><circle cx="79" cy="50" r=".75"/><circle cx="78.6" cy="54.5" r=".75"/><circle cx="77.6" cy="59" r=".75"/><circle cx="75.8" cy="63.2" r=".75"/><circle cx="73.5" cy="67" r=".75"/><circle cx="70.5" cy="70.5" r=".75"/><circle cx="67" cy="73.5" r=".75"/><circle cx="63.2" cy="75.8" r=".75"/><circle cx="59" cy="77.6" r=".75"/><circle cx="54.5" cy="78.6" r=".75"/><circle cx="50" cy="79" r=".75"/><circle cx="45.5" cy="78.6" r=".75"/><circle cx="41" cy="77.6" r=".75"/><circle cx="36.8" cy="75.8" r=".75"/><circle cx="33" cy="73.5" r=".75"/><circle cx="29.5" cy="70.5" r=".75"/><circle cx="26.5" cy="67" r=".75"/><circle cx="24.2" cy="63.2" r=".75"/><circle cx="22.4" cy="59" r=".75"/><circle cx="21.4" cy="54.5" r=".75"/><circle cx="21" cy="50" r=".75"/><circle cx="21.4" cy="45.5" r=".75"/><circle cx="22.4" cy="41" r=".75"/><circle cx="24.2" cy="36.8" r=".75"/><circle cx="26.5" cy="33" r=".75"/><circle cx="29.5" cy="29.5" r=".75"/><circle cx="33" cy="26.5" r=".75"/><circle cx="36.8" cy="24.2" r=".75"/><circle cx="41" cy="22.4" r=".75"/><circle cx="45.5" cy="21.4" r=".75"/><circle cx="50" cy="21" r=".75"/><circle cx="54.5" cy="21.4" r=".75"/><circle cx="59" cy="22.4" r=".75"/><circle cx="63.2" cy="24.2" r=".75"/><circle cx="67" cy="26.5" r=".75"/><circle cx="70.5" cy="29.5" r=".75"/><circle cx="73.5" cy="33" r=".75"/><circle cx="75.8" cy="36.8" r=".75"/><circle cx="77.6" cy="41" r=".75"/><circle cx="78.6" cy="45.5" r=".75"/></g>
    <g fill="none" stroke="#69707B" stroke-width="1" stroke-linecap="round"><path class="seal-stem" d="M42.8 70.7A21 21 0 0 1 44.2 30.8M57.2 70.7A21 21 0 0 0 55.8 30.8M42.8 70.7Q50 75.7 57.2 70.7"/></g>
    <g fill="#69707B"><path class="seal-leaf" d="M41.5 70.2Q38 69.1 35.4 71.7Q38.9 72.8 41.5 70.2Z"/><path class="seal-leaf" d="M36.6 67.2Q37.8 63.8 35.3 61.2Q34.1 64.6 36.6 67.2Z"/><path class="seal-leaf" d="M32.8 63Q30.4 60.3 26.9 61.2Q29.3 64 32.8 63Z"/><path class="seal-leaf" d="M30.2 58Q33 55.7 32.2 52.1Q29.4 54.5 30.2 58Z"/><path class="seal-leaf" d="M29.1 52.5Q28.4 48.9 24.9 47.9Q25.6 51.4 29.1 52.5Z"/><path class="seal-leaf" d="M29.4 46.8Q33 46.2 34.1 42.8Q30.5 43.4 29.4 46.8Z"/><path class="seal-leaf" d="M31.3 41.5Q32.6 38.1 30.1 35.4Q28.8 38.8 31.3 41.5Z"/><path class="seal-leaf" d="M34.5 36.8Q37.9 38.2 40.6 35.8Q37.3 34.4 34.5 36.8Z"/><path class="seal-leaf" d="M38.9 33.2Q41.7 30.9 41 27.4Q38.1 29.6 38.9 33.2Z"/><path class="seal-leaf" d="M58.5 70.2Q62 69.1 64.6 71.7Q61.1 72.8 58.5 70.2Z"/><path class="seal-leaf" d="M63.4 67.2Q62.2 63.8 64.7 61.2Q65.9 64.6 63.4 67.2Z"/><path class="seal-leaf" d="M67.2 63Q69.6 60.3 73.1 61.2Q70.7 64 67.2 63Z"/><path class="seal-leaf" d="M69.8 58Q67 55.7 67.8 52.1Q70.6 54.5 69.8 58Z"/><path class="seal-leaf" d="M70.9 52.5Q71.6 48.9 75.1 47.9Q74.4 51.4 70.9 52.5Z"/><path class="seal-leaf" d="M70.6 46.8Q67 46.2 65.9 42.8Q69.5 43.4 70.6 46.8Z"/><path class="seal-leaf" d="M68.7 41.5Q67.4 38.1 69.9 35.4Q71.2 38.8 68.7 41.5Z"/><path class="seal-leaf" d="M65.5 36.8Q62.1 38.2 59.4 35.8Q62.7 34.4 65.5 36.8Z"/><path class="seal-leaf" d="M61.1 33.2Q58.3 30.9 59 27.4Q61.9 29.6 61.1 33.2Z"/></g>
    <g fill="none" stroke="#565D67" stroke-width="1.8"><circle class="seal-ring" cx="46.6" cy="53" r="6.6"/><circle class="seal-ring" cx="53.4" cy="53" r="6.6"/></g>
    <path fill="#565D67" d="M53.4 42.6l1.9 2.2-1.9 2-1.9-2z"/>
  </g>
</svg>`.replace(/>\s+</g, '><');

function template(): string {
  const { groom, bride } = CONTENT.couple;
  return `
<div class="env-stage">
  <p class="env-top fade">Запрошення на весілля</p>
  <button type="button" class="env-btn" aria-label="Відкрити запрошення">
    <span class="scene">
      <span class="back"></span>
      <span class="letter"><span class="letter-kicker">Запрошення</span><span class="letter-names">${esc(groom)} &amp; ${esc(bride)}</span></span>
      <span class="front"></span>
      <span class="flap"></span>
      <span class="seal">${SEAL}</span>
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
