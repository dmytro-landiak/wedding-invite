import { beforeEach, describe, expect, test, vi } from 'vitest';
import { CONTENT } from '../src/content';
import { fillForm, mountForm, readForm, renderForm, validateAnswer } from '../src/invite/form';
import type { Answer, Guest } from '../src/types';

const full: Guest = { envelopeName: 'Олега та Марії', salutation: 'Любі', name: 'Олег та Марія', participants: ['Олег', 'Марія'],
  plusOne: true, kids: true, stay: true, task: '' };
const plain: Guest = { ...full, plusOne: false, kids: false, stay: false };
const answer: Answer = { attending: 'yes', who: ['Марія', 'Супутник(ця)'], plusOneName: 'Іра', kidsCount: 2, kidsAges: '3 і 5',
  transfer: 'no', drinks: ['Ігристе', 'Віскі', 'Безалкогольне'], songs: ['Без бою', '', 'Dancing Queen'], cottage: 'booked' };

function form(g: Guest) {
  const root = document.createElement('div');
  root.innerHTML = renderForm(g, CONTENT);
  document.body.append(root);
  return root.querySelector('form')!;
}

beforeEach(() => { document.body.innerHTML = ''; });

describe('renderForm', () => {
  test('guest without kids and stay has no such fields', () => {
    const f = form(plain);
    expect(f.querySelector('[name="kidsCount"]')).toBeNull();
    expect(f.querySelector('[name="cottage"]')).toBeNull();
    expect(f.querySelector('[name="plusOneName"]')).toBeNull();
  });

  test('guest with +1, kids and stay has them', () => {
    const f = form(full);
    expect(f.querySelector('input[name="who"][value="Супутник(ця)"]')).not.toBeNull();
    expect(f.querySelector('[name="plusOneName"]')).not.toBeNull();
    expect(f.querySelector('[name="kidsCount"]')).not.toBeNull();
    expect([...f.querySelectorAll<HTMLInputElement>('[name="cottage"]')].map((i) => i.value)).toEqual(['yes', 'booked', 'no']);
    expect([...f.querySelectorAll<HTMLInputElement>('[name="who"]')].map((i) => i.value)).toEqual(['Олег', 'Марія', 'Супутник(ця)']);
  });

  test('drinks with the strong ones by name, and the spec labels', () => {
    const f = form(full);
    expect([...f.querySelectorAll<HTMLInputElement>('[name="drinks"]')].map((i) => i.value))
      .toEqual(['Біле вино', 'Червоне вино', 'Ігристе', 'Віскі', 'Ром', 'Джин', 'Горілка', 'Безалкогольне']);
    for (const t of ['Будете на святі?', 'Хто прийде', 'Діти: скільки й вік', 'Потрібен трансфер?', "Що ви п'єте?",
      'Ваші треки для танцполу', 'Плануєте бронювати будиночок?', 'Ні, доберемось самі', 'Вже забронювали']) {
      expect(f.textContent).toContain(t);
    }
    expect(f.textContent).not.toContain('харчуванні');
    expect(f.textContent).not.toContain('Побажання');
    expect(f.querySelector('[name="food"], [name="wishes"]')).toBeNull();
    expect(f.querySelector('button[type="submit"]')!.textContent).toBe('Підтвердити');
  });

  test('the cottage question says it is for the couple, booking goes through the base', () => {
    const f = form(full);
    const group = f.querySelector('[name="cottage"]')!.closest('fieldset')!;
    expect(group.querySelector('.hint')!.textContent).toBe(
      'Це для нас, щоб знати, хто залишиться на ніч. Забронювати будиночок можна за телефоном бази в блоці вище.');
  });

  test('every field has a label', () => {
    const f = form(full);
    for (const el of f.querySelectorAll<HTMLElement>('input, textarea, select')) {
      const labelled = el.closest('label') || f.querySelector(`label[for="${el.id}"]`);
      expect(labelled, el.getAttribute('name') ?? '').toBeTruthy();
    }
  });
});

describe('read and fill', () => {
  test('round-trip', () => {
    const f = form(full);
    fillForm(f, answer);
    expect(readForm(f, full)).toEqual(answer);
  });

  test('fillForm skips names the form does not have', () => {
    const f = form(plain);
    expect(() => fillForm(f, { ...answer, who: ['Олег', 'Видалений'] })).not.toThrow();
    const checked = [...f.querySelectorAll<HTMLInputElement>('[name="who"]:checked')].map((i) => i.value);
    expect(checked).toEqual(['Олег']);
  });

  test('"no" hides the yes-only fields and reads them empty', () => {
    const f = form(full);
    fillForm(f, { ...answer, attending: 'no' });
    expect(f.querySelector<HTMLElement>('.if-yes')!.hidden).toBe(true);
    expect(readForm(f, full)).toEqual({ attending: 'no', who: [], plusOneName: '', kidsCount: null, kidsAges: '', transfer: '',
      drinks: [], songs: ['', '', ''], cottage: '' });
  });
});

test('validateAnswer', () => {
  expect(validateAnswer({ ...answer, attending: '' })).toBe('Оберіть, будь ласка, «Так» чи «Ні»');
  expect(validateAnswer({ ...answer, who: [] })).toBe('Позначте, хто прийде');
  expect(validateAnswer({ ...answer, attending: 'no', who: [] })).toBeNull();
  expect(validateAnswer(answer)).toBeNull();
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
