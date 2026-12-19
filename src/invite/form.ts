import { DRINKS, PLUS_ONE_LABEL } from '../config';
import { esc } from '../html';
import type { Answer, Content, Guest } from '../types';

type SubmitResult = 'ok' | 'not_found' | 'error';

const MSG_ATTENDING = 'Оберіть, будь ласка, «Так» чи «Ні»';
const MSG_WHO = 'Позначте, хто прийде';
const MSG_FAILED = 'Не вдалося надіслати. Спробуйте ще раз за хвилину.';

let seq = 0;

function choice(type: 'radio' | 'checkbox', name: string, value: string, text: string, cls: string): string {
  const id = `rsvp-${name}-${++seq}`;
  return `<label class="${cls}" for="${id}"><input type="${type}" id="${id}" name="${name}" value="${esc(value)}"><span>${esc(text)}</span></label>`;
}

function field(name: string, label: string, attrs = '', type = 'text'): string {
  const id = `rsvp-${name}-${++seq}`;
  return `<label class="field" for="${id}"><span>${label}</span><input type="${type}" id="${id}" name="${name}" ${attrs}></label>`;
}

export function renderForm(g: Guest, c: Content): string {
  const who = [...g.participants.map((p) => choice('checkbox', 'who', p, p, 'check')),
    ...(g.plusOne ? [choice('checkbox', 'who', PLUS_ONE_LABEL, PLUS_ONE_LABEL, 'check')] : [])].join('');
  const plusOne = g.plusOne
    ? `<div class="plus-one" hidden>${field('plusOneName', "Ім'я супутника(ці)", 'maxlength="300" autocomplete="off"')}</div>` : '';
  const kids = g.kids
    ? `<fieldset class="group"><legend>Діти: скільки й вік</legend><div class="grid-2">
        ${field('kidsCount', 'Скільки дітей', 'inputmode="numeric" min="0" max="20" placeholder="1"', 'number')}
        ${field('kidsAges', 'Вік', 'maxlength="300" placeholder="5 років"')}
      </div></fieldset>` : '';
  const cottage = g.stay
    ? `<fieldset class="group"><legend>Плануєте бронювати будиночок?</legend><div class="pills pills-3">
        ${choice('radio', 'cottage', 'yes', 'Так', 'pill')}${choice('radio', 'cottage', 'booked', 'Вже забронювали', 'pill')}${choice('radio', 'cottage', 'no', 'Ні', 'pill')}
      </div></fieldset>` : '';
  const songs = [1, 2, 3].map((i) => {
    const id = `rsvp-song${i}-${++seq}`;
    return `<label class="visually-hidden" for="${id}">Пісня ${i}</label><input type="text" id="${id}" name="song${i}" maxlength="300" placeholder="Виконавець, назва">`;
  }).join('');
  const wishesId = `rsvp-wishes-${++seq}`;

  return `<form class="rsvp card" novalidate>
  <fieldset class="group"><legend>Будете на святі?</legend><div class="pills">
    ${choice('radio', 'attending', 'yes', 'Так, будемо', 'pill')}${choice('radio', 'attending', 'no', 'На жаль, ні', 'pill')}
  </div></fieldset>
  <div class="if-yes">
    <fieldset class="group"><legend>Хто прийде</legend>${who}${plusOne}</fieldset>
    ${kids}
    <fieldset class="group"><legend>Потрібен трансфер?</legend><div class="pills">
      ${choice('radio', 'transfer', 'yes', 'Так', 'pill')}${choice('radio', 'transfer', 'no', 'Ні, доберемось самі', 'pill')}
    </div></fieldset>
    <fieldset class="group"><legend>Що ви п'єте?</legend><div class="grid-2">${DRINKS.map((d) => choice('checkbox', 'drinks', d, d, 'check')).join('')}</div></fieldset>
    ${field('food', 'Особливості в харчуванні', 'maxlength="300" placeholder="Вегетаріанство, алергії"')}
    <fieldset class="group songs"><legend>Пісні, під які ви точно підете танцювати</legend>${songs}</fieldset>
    ${cottage}
  </div>
  <label class="field" for="${wishesId}"><span>Побажання або питання до нас</span><textarea id="${wishesId}" name="wishes" rows="3" maxlength="300" placeholder="Напишіть, якщо хочете"></textarea></label>
  <div>
    <p class="deadline">Відповідь чекаємо до ${esc(c.rsvpDeadline)}</p>
    <p class="form-error" role="alert" hidden></p>
    <button type="submit" class="btn btn-solid btn-block submit">Підтвердити</button>
  </div>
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
  const wishes = value(form, 'wishes');
  const a: Answer = { attending, who: [], plusOneName: '', kidsCount: null, kidsAges: '', transfer: '', drinks: [], food: '',
    songs: ['', '', ''], cottage: '', wishes };
  if (attending === 'no') return a;
  a.who = values(form, 'who');
  if (a.who.includes(PLUS_ONE_LABEL)) a.plusOneName = value(form, 'plusOneName');
  if (g.kids) {
    const n = value(form, 'kidsCount');
    a.kidsCount = n === '' || !Number.isFinite(Number(n)) ? null : Number(n);
    a.kidsAges = value(form, 'kidsAges');
  }
  a.transfer = value(form, 'transfer') as Answer['transfer'];
  a.drinks = values(form, 'drinks');
  a.food = value(form, 'food');
  a.songs = [value(form, 'song1'), value(form, 'song2'), value(form, 'song3')];
  if (g.stay) a.cottage = value(form, 'cottage') as Answer['cottage'];
  return a;
}

function syncVisibility(form: HTMLFormElement) {
  const yesOnly = form.querySelector<HTMLElement>('.if-yes');
  if (yesOnly) yesOnly.hidden = value(form, 'attending') === 'no';
  const plusOne = form.querySelector<HTMLElement>('.plus-one');
  if (plusOne) plusOne.hidden = !values(form, 'who').includes(PLUS_ONE_LABEL);
}

export function fillForm(form: HTMLFormElement, a: Answer): void {
  const check = (name: string, chosen: string[]) =>
    form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((i) => { i.checked = chosen.includes(i.value); });
  const set = (name: string, v: string) => {
    const el = form.elements.namedItem(name) as HTMLInputElement | null;
    if (el && !(el instanceof RadioNodeList)) el.value = v;
  };
  check('attending', [a.attending]);
  check('who', a.who);
  set('plusOneName', a.plusOneName);
  set('kidsCount', a.kidsCount == null ? '' : String(a.kidsCount));
  set('kidsAges', a.kidsAges);
  check('transfer', [a.transfer]);
  check('drinks', a.drinks);
  set('food', a.food);
  a.songs.forEach((s, i) => set(`song${i + 1}`, s));
  check('cottage', [a.cottage]);
  set('wishes', a.wishes);
  syncVisibility(form);
}

export function validateAnswer(a: Answer): string | null {
  if (a.attending !== 'yes' && a.attending !== 'no') return MSG_ATTENDING;
  if (a.attending === 'yes' && a.who.length === 0) return MSG_WHO;
  return null;
}

export function mountForm(root: HTMLElement, g: Guest, c: Content, initial: Answer | null,
  submit: (a: Answer) => Promise<SubmitResult>): void {
  root.innerHTML = renderForm(g, c) + `
<div class="rsvp-thanks card center" hidden>
  <p class="thanks-title">Дякуємо!</p>
  <p class="body">Вашу відповідь збережено. Змінити її можна будь-коли за цим самим посиланням.</p>
  <button type="button" class="btn btn-outline" data-edit>Змінити відповідь</button>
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
  form.addEventListener('change', () => syncVisibility(form));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (pending) return;
    const a = readForm(form, g);
    const invalid = validateAnswer(a);
    if (invalid) {
      showError(invalid);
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
    } else {
      showError(MSG_FAILED);
    }
  });

  thanks.querySelector<HTMLButtonElement>('[data-edit]')!.addEventListener('click', () => {
    thanks.hidden = true;
    form.hidden = false;
  });
}
