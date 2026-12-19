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
      <span class="seal">${esc(initials)}</span>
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
