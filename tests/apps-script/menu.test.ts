import { beforeEach, expect, test } from 'vitest';
import { loadGas, type Gas } from './harness';

let gas: Gas;
beforeEach(() => { gas = loadGas(); });

const OLD_GUEST_HEADERS = ['token', 'для конверта', 'звертання', "ім'я", 'учасники', 'діти', 'житло', 'прохання', 'посилання'];
const GUEST_HEADERS = ['token', 'звертання', "ім'я", 'учасники', 'діти', 'житло', 'афтепаті', 'посилання'];
const OLD_ANSWER_HEADERS = ['token', "ім'я", 'будуть', 'хто прийде', "ім'я супутника", 'кількість дітей', 'вік дітей', 'трансфер',
  'напої', 'харчування', 'пісня 1', 'пісня 2', 'пісня 3', 'будиночок', 'побажання', 'оновлено'];
const SITE = 'https://dmytro-landiak.github.io/wedding-invite/';

test('setup creates five sheets with exact headers', () => {
  gas.ctx.setup();
  expect(gas.ss.sheet('Гості').data[0]).toEqual(GUEST_HEADERS);
  expect(gas.ss.sheet('Відповіді').data[0]).toEqual([...gas.ctx.ANSWER_HEADERS_]);
  expect(gas.ss.sheet('Фото').data[0]).toEqual(['час', 'token', "ім'я гостя", 'назва файла', 'id файла', 'w', 'h']);
  expect(gas.ss.sheet('Плейлист').data[0]).toEqual(['Пісня']);
  expect(gas.ss.sheet('Налаштування').data[0]).toEqual(['Параметр', 'Значення']);
  for (const name of ['Гості', 'Відповіді', 'Фото', 'Плейлист', 'Налаштування']) expect(gas.ss.sheet(name).frozenRows).toBe(1);
});

test('setup adds the afterparty column to an older guest sheet and keeps its rows', () => {
  gas.ss.seed('Гості', [OLD_GUEST_HEADERS, ['Keep1234', '', 'Любий', 'Андрій', 'Андрій', 'ні', 'так', '', 'x']]);
  gas.ctx.setup();
  const data = gas.ss.sheet('Гості').data;
  expect(data[0]).toEqual(['token', 'звертання', "ім'я", 'учасники', 'діти', 'житло', 'посилання', 'афтепаті']);
  expect(data[1].slice(0, 6)).toEqual(['Keep1234', 'Любий', 'Андрій', 'Андрій', 'ні', 'так']);
  expect(data).toHaveLength(2);
});

test('setup takes out unused columns and settings when they are empty or hold only the trial guest\'s data', () => {
  gas.ss.seed('Гості', [OLD_GUEST_HEADERS, ['Trial12345', 'Тестового гостя', 'Любий', 'Тестовий гість', 'Тест', 'так', 'так', '', 'x']]);
  gas.ss.seed('Відповіді', [OLD_ANSWER_HEADERS, ['Trial12345', 'Тестовий гість', 'так', 'Тест', '', 0, '3', 'ні', 'Ром', '', 'a', 'b', 'c', '', '', 'x']]);
  gas.ss.seed('Налаштування', [['Параметр', 'Значення'], ["Контакт: ім'я", ''], ['Контакт: телефон', ''], ['Збір для ЗСУ', '']]);
  gas.ctx.setup();
  expect(gas.ss.sheet('Відповіді').data).toEqual([[...gas.ctx.ANSWER_HEADERS_],
    ['Trial12345', 'Тестовий гість', 'так', 'Тест', '', 0, 'ні', 'Ром', 'a', 'b', 'c', 'x']]);
  expect(gas.ss.sheet('Плейлист').formulas.get('2,1')).toBe(gas.ctx.PLAYLIST_FORMULA_);
  expect(gas.ss.sheet('Налаштування').data.slice(1).map((r) => r[0]).sort()).toEqual(Object.values(gas.ctx.SETTINGS_KEYS_).sort());
  expect(gas.ui.alerts.at(-1)).not.toContain('Більше не використовується');
});

test('setup keeps an unused column or setting with data, says so, and points the playlist at the songs', () => {
  gas.ss.seed('Відповіді', [OLD_ANSWER_HEADERS, ['Keep1234', 'Андрій', 'так', 'Андрій', '', '', '', 'ні', 'Ром', 'без глютену', 'a', '', '', '', '', 'x']]);
  gas.ss.seed('Налаштування', [['Параметр', 'Значення'], ['Контакт: телефон', '+380000000001']]);
  gas.ctx.setup();
  expect(gas.ss.sheet('Відповіді').data[0]).toContain('харчування');
  expect(gas.ss.sheet('Відповіді').data[0]).not.toContain('побажання');
  expect(gas.ss.sheet('Плейлист').formulas.get('2,1')).toContain("'Відповіді'!J2:L");
  expect(gas.ss.sheet('Налаштування').data[1]).toEqual(['Контакт: телефон', '+380000000001']);
  expect(gas.ui.alerts.at(-1)).toMatch(/Відповіді: харчування; Налаштування: Контакт: телефон/);
});

test('setup sets the album to the wedding day when no day is written', () => {
  gas.ss.seed('Налаштування', [['Параметр', 'Значення'], ['Альбом відкривається', '']]);
  gas.ctx.setup();
  expect(gas.ss.sheet('Налаштування').data[1]).toEqual(['Альбом відкривається', '2027-06-13']);
});

test('setup adds a test guest with a link', () => {
  gas.ctx.setup();
  const rows = gas.ss.sheet('Гості').data.slice(1);
  expect(rows).toHaveLength(1);
  expect(rows[0][2]).toBe('Тестовий гість');
  expect(rows[0][0]).toMatch(/^[A-Za-z0-9]{10}$/);
  expect(rows[0][7]).toBe(SITE + '?g=' + rows[0][0]);
});

test('setup creates the album folder', () => {
  gas.ctx.setup();
  expect(gas.drive.getFolderById(gas.props.get('photoFolderId')!).getName()).toBe('Весілля: фото гостей');
});

test('settings get limits 500/30 and an 8-char album code', () => {
  gas.ctx.setup();
  const rows = gas.ss.sheet('Налаштування').data.slice(1);
  expect(rows.map((r) => r[0])).toEqual(Object.values(gas.ctx.SETTINGS_KEYS_));
  const value = (k: string) => rows.find((r) => r[0] === k)![1];
  expect(value('Ліміт фото всього')).toBe(500);
  expect(value('Ліміт фото на гостя')).toBe(30);
  expect(value('Код альбому')).toMatch(/^[A-Za-z0-9]{8}$/);
});

test('playlist A2 formula equals PLAYLIST_FORMULA_', () => {
  gas.ctx.setup();
  expect(gas.ss.sheet('Плейлист').formulas.get('2,1')).toBe(gas.ctx.PLAYLIST_FORMULA_);
  expect(gas.ctx.PLAYLIST_FORMULA_).toBe(`=IFERROR(UNIQUE(FILTER(FLATTEN('Відповіді'!I2:K);FLATTEN('Відповіді'!I2:K)<>""));"")`);
});

test('setup is idempotent', () => {
  gas.ctx.setup();
  const code = gas.ss.sheet('Налаштування').data.at(-1)![1];
  gas.ss.sheet('Налаштування').data[1][1] = 'Олена';
  gas.ctx.setup();
  expect(gas.ss.sheet('Гості').data).toHaveLength(2);
  expect(gas.ss.sheet('Налаштування').data).toHaveLength(Object.keys(gas.ctx.SETTINGS_KEYS_).length + 1);
  expect(gas.ss.sheet('Налаштування').data[1][1]).toBe('Олена');
  expect(gas.ss.sheet('Налаштування').data.at(-1)![1]).toBe(code);
});

test('setup adds the missing rows to an existing settings sheet', () => {
  gas.ss.seed('Налаштування', [['Параметр', 'Значення'], ['Банка monobank', 'https://send.monobank.ua/jar/abc']]);
  gas.ctx.setup();
  const rows = gas.ss.sheet('Налаштування').data;
  expect(rows[1]).toEqual(['Банка monobank', 'https://send.monobank.ua/jar/abc']);
  expect(rows.some((r: unknown[]) => r[0] === 'Код альбому')).toBe(true);
});

test('generateLinks fills only empty tokens of named rows', () => {
  const rows = [GUEST_HEADERS, ['Keep1234', 'Любий', 'Андрій', 'Андрій'], ['', '', '', '', '']];
  for (let i = 0; i < 200; i++) rows.push(['', 'Любий', `Гість ${i}`, `Гість ${i}`]);
  rows.push(['', 'Любий', '', 'Без імені']);
  gas.ss.seed('Гості', rows);
  expect(gas.ctx.generateLinks()).toBe(200);
  const data = gas.ss.sheet('Гості').data;
  expect(data[1][0]).toBe('Keep1234');
  expect(data[1][7]).toBe(SITE + '?g=Keep1234');
  const tokens = data.slice(3, 203).map((r) => r[0]);
  for (const t of tokens) expect(t).toMatch(/^[A-Za-z0-9]{10}$/);
  expect(new Set(tokens).size).toBe(200);
  expect(data[203][0] ?? '').toBe('');
  expect(gas.ui.alerts.at(-1)).toContain('200');
});

test('onOpen registers both menu items', () => {
  gas.ctx.onOpen();
  expect(gas.ui.menus).toEqual([{ name: 'Запрошення', items: [['Створити посилання', 'generateLinks'], ['Налаштувати', 'setup']] }]);
});

test('the times of answers and photos are shown with hours and minutes', () => {
  gas.ctx.setup();
  expect(gas.ss.sheet('Відповіді').formats.get(12)).toBe('dd.MM.yyyy HH:mm');
  expect(gas.ss.sheet('Фото').formats.get(1)).toBe('dd.MM.yyyy HH:mm');
});
