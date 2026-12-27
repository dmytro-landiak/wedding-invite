import { DRINKS, PLUS_ONE_LABEL } from '../config';
import { esc } from '../html';
import type { Answer, Content, Guest } from '../types';
import { isGroup } from './render';

type SubmitResult = 'ok' | 'not_found' | 'closed' | 'error';

const MSG_ATTENDING = 'Оберіть, будь ласка, «Так» чи «Ні»';
const MSG_WHO = 'Позначте, хто прийде';
const MSG_FAILED = 'Не вдалося надіслати. Спробуйте ще раз за хвилину.';
const KIDS_MAX = 20;

let seq = 0;
const uid = (name: string) => `rsvp-${name}-${++seq}`;

/** A choice drawn as a rectangular button; the radio inside keeps it a real, keyboard-friendly form control. */
function option(name: string, value: string, text: string): string {
  return `<label class="opt"><input class="visually-hidden" type="radio" name="${name}" value="${esc(value)}"><span>${esc(text)}</span></label>`;
}

function check(type: 'radio' | 'checkbox', name: string, value: string, text: string): string {
  return `<label class="ck"><input type="${type}" name="${name}" value="${esc(value)}"><span>${esc(text)}</span></label>`;
}

export function renderForm(g: Guest, c: Content): string {
  const group = isGroup(g);
  const plusId = uid('plus');
  const plusOne = g.plusOne
    ? `<div class="plus-one" hidden><label class="field" for="${plusId}"><span class="lbl">Ім'я супутника(ці)</span><input class="inp" type="text" id="${plusId}" name="plusOneName" maxlength="300" autocomplete="off"></label></div>`
    : '';
  const who = group
    ? `<fieldset class="q"><legend class="lbl">Хто прийде</legend>${[...g.participants, ...(g.plusOne ? [PLUS_ONE_LABEL] : [])].map((p) => check('checkbox', 'who', p, p)).join('')}${plusOne}</fieldset>`
    : '';
  const kidsId = uid('kids');
  const kids = g.kids
    ? `<div class="q"><span class="lbl" id="${kidsId}">Кількість дітей</span>
<div class="counter" role="group" aria-labelledby="${kidsId}"><button type="button" data-kids="-1" aria-label="Менше">−</button><b data-kids-value aria-live="polite">0</b><button type="button" data-kids="1" aria-label="Більше">+</button></div>
<input type="hidden" name="kidsCount" value="0"></div>`
    : '';
  const songs = [1, 2, 3].map((i) => `<input class="inp" type="text" name="song${i}" maxlength="300" placeholder="${i}. Виконавець — назва" aria-label="Пісня ${i}">`).join('');
  const attId = uid('att');
  return `<form class="rsvp-form" novalidate>
<div class="q"><span class="lbl" id="${attId}">Чи будете на святі?</span>
<div class="opts" role="radiogroup" aria-labelledby="${attId}">${option('attending', 'yes', group || g.kids ? 'Так, будемо' : 'Так, буду')}${option('attending', 'no', 'На жаль, ні')}</div></div>
<div class="if-yes">
${who}
${kids}
<fieldset class="q"><legend class="lbl">Потрібен трансфер?</legend>${check('radio', 'transfer', 'yes', 'Так')}${check('radio', 'transfer', 'no', 'Ні, доберемось самі')}</fieldset>
<fieldset class="q"><legend class="lbl">Що ви п'єте?</legend><p class="hint">Можна обрати кілька.</p><div class="grid2">${DRINKS.map((d) => check('checkbox', 'drinks', d, d)).join('')}</div></fieldset>
<fieldset class="q songs"><legend class="lbl">Ваші треки для танцполу</legend><p class="hint">Під які пісні ви точно вийдете танцювати? Назвіть дві-три, а ми передамо список діджею.</p>${songs}</fieldset>
</div>
<p class="form-error" role="alert" hidden></p>
<button type="submit" class="submit">Підтвердити</button>
<p class="deadline">Відповідь чекаємо до ${esc(c.rsvp.deadline)}</p>
</form>`;
}

const values = (f: HTMLFormElement, name: string) =>
  [...f.querySelectorAll<HTMLInputElement>(`input[name="${name}"]:checked`)].map((i) => i.value);
const value = (f: HTMLFormElement, name: string) => {
  const el = f.elements.namedItem(name);
  if (!el) return '';
  if (el instanceof RadioNodeList) return el.value.trim();
  return (el as HTMLInputElement).value.trim();
};

export function readForm(form: HTMLFormElement, g: Guest): Answer {
  const attending = value(form, 'attending') as Answer['attending'];
  const a: Answer = { attending, who: [], plusOneName: '', kidsCount: null, transfer: '', drinks: [],
    songs: ['', '', ''] };
  if (attending === 'no') return a;
  a.who = isGroup(g) ? values(form, 'who') : [...g.participants];
  if (a.who.includes(PLUS_ONE_LABEL)) a.plusOneName = value(form, 'plusOneName');
  if (g.kids) a.kidsCount = Number(value(form, 'kidsCount')) || 0;
  a.transfer = value(form, 'transfer') as Answer['transfer'];
  a.drinks = values(form, 'drinks');
  a.songs = [value(form, 'song1'), value(form, 'song2'), value(form, 'song3')];
  return a;
}

function setKids(form: HTMLFormElement, n: number) {
  const input = form.querySelector<HTMLInputElement>('input[name="kidsCount"]');
  const shown = form.querySelector<HTMLElement>('[data-kids-value]');
  if (!input || !shown) return;
  const k = Math.max(0, Math.min(KIDS_MAX, Math.round(n) || 0));
  input.value = String(k);
  shown.textContent = String(k);
}

function syncVisibility(form: HTMLFormElement) {
  form.querySelectorAll<HTMLInputElement>('.opt input').forEach((i) => i.closest('.opt')!.classList.toggle('on', i.checked));
  const yesOnly = form.querySelector<HTMLElement>('.if-yes');
  if (yesOnly) yesOnly.hidden = value(form, 'attending') === 'no';
  const plusOne = form.querySelector<HTMLElement>('.plus-one');
  if (plusOne) plusOne.hidden = !values(form, 'who').includes(PLUS_ONE_LABEL);
}

export function fillForm(form: HTMLFormElement, a: Answer): void {
  const tick = (name: string, chosen: string[]) =>
    form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((i) => { i.checked = chosen.includes(i.value); });
  const set = (name: string, v: string) => {
    const el = form.elements.namedItem(name) as HTMLInputElement | null;
    if (el && !(el instanceof RadioNodeList)) el.value = v;
  };
  tick('attending', [a.attending]);
  tick('who', a.who);
  set('plusOneName', a.plusOneName);
  setKids(form, a.kidsCount ?? 0);
  tick('transfer', [a.transfer]);
  tick('drinks', a.drinks);
  a.songs.forEach((s, i) => set(`song${i + 1}`, s));
  syncVisibility(form);
}

export function validateAnswer(a: Answer, g: Guest): string | null {
  if (a.attending !== 'yes' && a.attending !== 'no') return MSG_ATTENDING;
  if (a.attending === 'yes' && isGroup(g) && a.who.length === 0) return MSG_WHO;
  return null;
}

/** What stands in place of the questions once answers are final. */
export function showAnswersClosed(root: HTMLElement): void {
  root.innerHTML = '<div class="rsvp-thanks"><p>Відповіді вже зібрано. Дякуємо!</p></div>';
}

export function mountForm(root: HTMLElement, g: Guest, c: Content, initial: Answer | null,
  submit: (a: Answer) => Promise<SubmitResult>): void {
  root.innerHTML = renderForm(g, c) + `
<div class="rsvp-thanks" hidden>
<p class="script thanks-title">Дякуємо!</p>
<p>Вашу відповідь збережено. Змінити її можна до дня весілля за цим самим посиланням.</p>
<button type="button" class="btn-o" data-edit>Змінити відповідь</button>
</div>`;
  const form = root.querySelector('form')!;
  const thanks = root.querySelector<HTMLElement>('.rsvp-thanks')!;
  const error = form.querySelector<HTMLElement>('.form-error')!;
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  let pending = false;

  const showError = (msg: string) => {
    error.textContent = msg;
    error.hidden = false;
  };

  if (initial) fillForm(form, initial);
  else syncVisibility(form);
  if (initial?.kidsCount == null) setKids(form, g.kidsInvited);
  form.addEventListener('change', () => {
    error.hidden = true;
    syncVisibility(form);
  });
  // Enter (the phone keyboard's «Go») would send the answer from the middle of the form; it moves to the next field.
  form.addEventListener('keydown', (e) => {
    const field = e.target as HTMLElement;
    if (e.key !== 'Enter' || !field.matches('input[type="text"]')) return;
    e.preventDefault();
    const songs = [...form.querySelectorAll<HTMLInputElement>('.songs input')];
    const next = songs[songs.indexOf(field as HTMLInputElement) + 1];
    if (next && songs.includes(field as HTMLInputElement)) next.focus();
    else field.blur();
  });
  form.querySelectorAll<HTMLButtonElement>('[data-kids]').forEach((b) => b.addEventListener('click', () => {
    setKids(form, Number(value(form, 'kidsCount')) + Number(b.dataset.kids));
  }));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (pending) return;
    const a = readForm(form, g);
    const invalid = validateAnswer(a, g);
    if (invalid) {
      showError(invalid);
      // The message sits by the button, a long way below the question it is about.
      const first = form.querySelector<HTMLInputElement>(`input[name="${invalid === MSG_WHO ? 'who' : 'attending'}"]`);
      first?.closest('.q')?.prepend(error);
      first?.focus({ preventScroll: true });
      error.scrollIntoView?.({ block: 'center', behavior: 'auto' });
      return;
    }
    error.hidden = true;
    pending = true;
    button.disabled = true;
    button.textContent = 'Надсилаємо…';
    const result = await submit(a);
    pending = false;
    button.disabled = false;
    button.textContent = 'Підтвердити';
    if (result === 'ok') {
      form.hidden = true;
      thanks.hidden = false;
      thanks.scrollIntoView?.({ block: 'center' });
    } else if (result === 'closed') {
      showAnswersClosed(root);
    } else {
      button.before(error);
      showError(MSG_FAILED);
    }
  });

  thanks.querySelector<HTMLButtonElement>('[data-edit]')!.addEventListener('click', () => {
    thanks.hidden = true;
    form.hidden = false;
  });
}
