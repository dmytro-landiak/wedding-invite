import { beforeEach, describe, expect, test, vi } from 'vitest';
import { CONTENT } from '../src/content';
import { fillForm, mountForm, readForm, renderForm, validateAnswer } from '../src/invite/form';
import type { Answer, Guest } from '../src/types';

const full: Guest = { salutation: 'Любі', name: 'Олег та Марія', participants: ['Олег', 'Марія'],
  plusOne: true, kids: true, kidsInvited: 0, stay: true, afterparty: false };
const couple: Guest = { ...full, plusOne: false, kids: false, stay: false };
const single: Guest = { ...couple, salutation: 'Любий', name: 'Олег', participants: ['Олег'] };
const answer: Answer = { attending: 'yes', who: ['Марія', 'Супутник(ця)'], plusOneName: 'Іра', kidsCount: 2,
  transfer: 'no', drinks: ['Ігристе', 'Віскі', 'Безалкогольне'], songs: ['Без бою', '', 'Dancing Queen'] };

function form(g: Guest) {
  const root = document.createElement('div');
  root.innerHTML = renderForm(g, CONTENT);
  document.body.append(root);
  return root.querySelector('form')!;
}
const choose = (f: HTMLFormElement, value: 'yes' | 'no') => {
  const input = f.querySelector<HTMLInputElement>(`input[name="attending"][value="${value}"]`)!;
  input.checked = true;
  input.dispatchEvent(new Event('change', { bubbles: true }));
};
const options = (f: HTMLFormElement) => [...f.querySelectorAll('.opt')].map((o) => o.textContent);

beforeEach(() => { document.body.innerHTML = ''; });

describe('renderForm', () => {
  test('two answer buttons, worded for a group or for one person', () => {
    expect(options(form(couple))).toEqual(['Так, будемо', 'На жаль, ні']);
    expect(options(form(single))).toEqual(['Так, буду', 'На жаль, ні']);
    expect(options(form({ ...single, plusOne: true }))).toEqual(['Так, будемо', 'На жаль, ні']);
  });

  test('«Хто прийде» only for a group', () => {
    expect(form(single).querySelector('[name="who"]')).toBeNull();
    expect([...form(couple).querySelectorAll<HTMLInputElement>('[name="who"]')].map((i) => i.value)).toEqual(['Олег', 'Марія']);
    expect([...form(full).querySelectorAll<HTMLInputElement>('[name="who"]')].map((i) => i.value)).toEqual(['Олег', 'Марія', 'Супутник(ця)']);
    expect(form(full).querySelector('[name="plusOneName"]')).not.toBeNull();
    expect(form(couple).querySelector('[name="plusOneName"]')).toBeNull();
  });

  test('the counter starts with the number from the guest row; a saved answer wins, a "no" leaves the number ready', () => {
    const family = { ...couple, kids: true, kidsInvited: 3 };
    const start = (a: Answer | null) => {
      const root = document.createElement('div');
      mountForm(root, family, CONTENT, a, vi.fn());
      return [root.querySelector<HTMLInputElement>('[name="kidsCount"]')!.value, root.querySelector('[data-kids-value]')!.textContent];
    };
    expect(start(null)).toEqual(['3', '3']);
    expect(start({ ...answer, kidsCount: 0 })).toEqual(['0', '0']);
    expect(start({ ...answer, attending: 'no', kidsCount: null })).toEqual(['3', '3']);
  });

  test('a parent with children answers for several people', () => {
    expect(options(form({ ...single, kids: true, kidsInvited: 1 }))).toEqual(['Так, будемо', 'На жаль, ні']);
  });

  test('a children counter only with the kids flag, and no ages or cottage question', () => {
    expect(form(couple).querySelector('[name="kidsCount"]')).toBeNull();
    const f = form(full);
    expect(f.querySelector<HTMLInputElement>('[name="kidsCount"]')!.value).toBe('0');
    expect(f.textContent).toContain('Кількість дітей');
    expect(f.querySelector('[name="kidsAges"], [name="cottage"]')).toBeNull();
    expect(f.textContent).not.toContain('будиночок');
  });

  test('the counter stays between 0 and 20', () => {
    const root = document.createElement('div');
    document.body.append(root);
    mountForm(root, full, CONTENT, null, vi.fn());
    const f = root.querySelector('form')!;
    const minus = f.querySelector<HTMLButtonElement>('[data-kids="-1"]')!;
    const plus = f.querySelector<HTMLButtonElement>('[data-kids="1"]')!;
    minus.click();
    expect(f.querySelector('[data-kids-value]')!.textContent).toBe('0');
    plus.click();
    plus.click();
    expect(f.querySelector<HTMLInputElement>('[name="kidsCount"]')!.value).toBe('2');
    for (let i = 0; i < 30; i++) plus.click();
    expect(f.querySelector('[data-kids-value]')!.textContent).toBe('20');
  });

  test('transfer, eight drinks and three songs; the deadline under the button', () => {
    const f = form(full);
    expect([...f.querySelectorAll<HTMLInputElement>('[name="transfer"]')].map((i) => i.value)).toEqual(['yes', 'no']);
    expect(f.textContent).toContain('Ні, доберемось самі');
    expect([...f.querySelectorAll<HTMLInputElement>('[name="drinks"]')].map((i) => i.value))
      .toEqual(['Біле вино', 'Червоне вино', 'Ігристе', 'Віскі', 'Ром', 'Джин', 'Горілка', 'Безалкогольне']);
    expect(f.querySelectorAll('input[name^="song"]')).toHaveLength(3);
    expect(f.querySelector('button[type="submit"]')!.textContent).toBe('Підтвердити');
    expect(f.querySelector('.deadline')!.textContent).toBe('Відповідь чекаємо до 1 березня');
  });

  test('every field has a label', () => {
    const f = form(full);
    for (const el of f.querySelectorAll<HTMLInputElement>('input:not([type="hidden"]), textarea, select')) {
      const labelled = el.closest('label') || f.querySelector(`label[for="${el.id}"]`) || el.getAttribute('aria-label');
      expect(labelled, el.getAttribute('name') ?? '').toBeTruthy();
    }
  });
});

describe('read and fill', () => {
  test('round-trip', () => {
    const f = form(full);
    fillForm(f, answer);
    expect(readForm(f, full)).toEqual(answer);
    expect(f.querySelector('.opt.on')!.textContent).toBe('Так, будемо');
  });

  test('a single guest answers for themself', () => {
    const f = form(single);
    choose(f, 'yes');
    expect(readForm(f, single).who).toEqual(['Олег']);
    expect(readForm(f, single).kidsCount).toBeNull();
  });

  test('fillForm skips names the form does not have', () => {
    const f = form(couple);
    expect(() => fillForm(f, { ...answer, who: ['Олег', 'Видалений'] })).not.toThrow();
    const checked = [...f.querySelectorAll<HTMLInputElement>('[name="who"]:checked')].map((i) => i.value);
    expect(checked).toEqual(['Олег']);
  });

  test('«На жаль, ні» hides everything else and reads it empty', () => {
    const root = document.createElement('div');
    document.body.append(root);
    mountForm(root, full, CONTENT, answer, vi.fn());
    const f = root.querySelector('form')!;
    choose(f, 'no');
    expect(f.querySelector<HTMLElement>('.if-yes')!.hidden).toBe(true);
    expect(f.querySelector('.opt.on')!.textContent).toBe('На жаль, ні');
    expect(readForm(f, full)).toEqual({ attending: 'no', who: [], plusOneName: '', kidsCount: null, transfer: '',
      drinks: [], songs: ['', '', ''] });
  });

  test('the companion name field shows once the companion is ticked', () => {
    const root = document.createElement('div');
    document.body.append(root);
    mountForm(root, full, CONTENT, null, vi.fn());
    const f = root.querySelector('form')!;
    const field = f.querySelector<HTMLElement>('.plus-one')!;
    expect(field.hidden).toBe(true);
    const box = f.querySelector<HTMLInputElement>('input[name="who"][value="Супутник(ця)"]')!;
    box.checked = true;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    expect(field.hidden).toBe(false);
  });
});

test('validateAnswer', () => {
  expect(validateAnswer({ ...answer, attending: '' }, full)).toBe('Оберіть, будь ласка, «Так» чи «Ні»');
  expect(validateAnswer({ ...answer, who: [] }, full)).toBe('Позначте, хто прийде');
  expect(validateAnswer({ ...answer, attending: 'no', who: [] }, full)).toBeNull();
  expect(validateAnswer({ ...answer, who: ['Олег'] }, single)).toBeNull();
  expect(validateAnswer(answer, full)).toBeNull();
});

describe('mountForm', () => {
  function mount(initial: Answer | null, submit: (a: Answer) => Promise<'ok' | 'not_found' | 'error'>) {
    const root = document.createElement('div');
    document.body.append(root);
    mountForm(root, full, CONTENT, initial, submit);
    return root;
  }
  const btn = (root: HTMLElement) => root.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const flush = () => new Promise((ok) => setTimeout(ok, 0));

  test('prefills from the saved answer', () => {
    const root = mount(answer, vi.fn());
    expect(readForm(root.querySelector('form')!, full)).toEqual(answer);
  });

  test('shows the validation message and does not submit', () => {
    const submit = vi.fn();
    const root = mount(null, submit);
    btn(root).click();
    expect(submit).not.toHaveBeenCalled();
    expect(root.querySelector('.form-error')!.textContent).toBe('Оберіть, будь ласка, «Так» чи «Ні»');
  });

  test('the validation message brings its question into view and goes away once it is answered', () => {
    const root = mount(null, vi.fn());
    const f = root.querySelector('form')!;
    btn(root).click();
    expect((document.activeElement as HTMLInputElement).name).toBe('attending');
    choose(f, 'yes');
    f.querySelector('[name="attending"]')!.dispatchEvent(new Event('change', { bubbles: true }));
    expect(root.querySelector<HTMLElement>('.form-error')!.hidden).toBe(true);
    btn(root).click();
    expect((document.activeElement as HTMLInputElement).name).toBe('who');
  });

  test('Enter in a text field moves on instead of sending the answer', () => {
    const submit = vi.fn();
    const root = mount(answer, submit);
    const song = (i: number) => root.querySelector<HTMLInputElement>(`[name="song${i}"]`)!;
    const enter = (el: HTMLElement) => {
      const e = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    };
    song(1).focus();
    expect(enter(song(1))).toBe(true);
    expect(document.activeElement).toBe(song(2));
    song(3).focus();
    expect(enter(song(3))).toBe(true);
    expect(document.activeElement).not.toBe(song(3));
    expect(submit).not.toHaveBeenCalled();
  });

  test('a second click while sending does nothing', async () => {
    let finish!: (r: 'ok') => void;
    const submit = vi.fn(() => new Promise<'ok'>((ok) => { finish = ok; }));
    const root = mount(answer, submit);
    btn(root).click();
    btn(root).click();
    expect(submit).toHaveBeenCalledTimes(1);
    expect(btn(root).disabled).toBe(true);
    expect(btn(root).textContent).toBe('Надсилаємо…');
    finish('ok');
    await flush();
    expect(root.querySelector<HTMLElement>('.rsvp-thanks')!.hidden).toBe(false);
    expect(root.querySelector('form')!.hidden).toBe(true);
    expect(root.textContent).toContain('Дякуємо!');
  });

  test('«Змінити відповідь» shows the filled form again', async () => {
    const root = mount(answer, vi.fn(async () => 'ok' as const));
    btn(root).click();
    await flush();
    root.querySelector<HTMLButtonElement>('[data-edit]')!.click();
    expect(root.querySelector('form')!.hidden).toBe(false);
    expect(btn(root).disabled).toBe(false);
    expect(btn(root).textContent).toBe('Підтвердити');
    expect(readForm(root.querySelector('form')!, full)).toEqual(answer);
  });

  test('error keeps the values and shows a message', async () => {
    const root = mount(answer, vi.fn(async () => 'error' as const));
    btn(root).click();
    await flush();
    expect(root.querySelector('.form-error')!.textContent).toBe('Не вдалося надіслати. Спробуйте ще раз за хвилину.');
    expect(root.querySelector('form')!.hidden).toBe(false);
    expect(readForm(root.querySelector('form')!, full)).toEqual(answer);
  });
});
