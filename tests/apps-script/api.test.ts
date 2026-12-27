import { beforeEach, describe, expect, test } from 'vitest';
import { isDate, loadGas, out, type Gas } from './harness';

const GUEST_HEADERS = ['token', 'для конверта', 'звертання', "ім'я", 'учасники', 'діти', 'житло', 'прохання', 'посилання'];
const ANSWER_HEADERS = ['token', "ім'я", 'будуть', 'хто прийде', "ім'я супутника", 'кількість дітей', 'вік дітей', 'трансфер',
  'напої', 'харчування', 'пісня 1', 'пісня 2', 'пісня 3', 'будиночок', 'побажання', 'оновлено'];
const answer = { attending: 'yes', who: ['Олег', 'Марія'], plusOneName: '', kidsCount: null, kidsAges: '', transfer: 'yes',
  drinks: ['Ігристе'], food: '', songs: ['Без бою', '', ''], cottage: '', wishes: '' };

let gas: Gas;
beforeEach(() => {
  gas = loadGas({ now: new Date('2027-05-01T10:00:00Z') });
  gas.ss.seed('Гості', [GUEST_HEADERS,
    ['', 'Порожнього', 'Любий', 'Порожній', 'Порожній', 'ні', 'ні', ''],
    ['k7Qx9pLm', 'Олега та Марії', 'Любі', 'Олег та Марія', 'Олег, Марія', 'ні', 'ні', 'Скажіть тост'],
    ['Zz9Yy8Xx', 'Влада', 'Любий', 'Влад', 'Влад, +1', 'ні', 'так', '']]);
  gas.ss.seed('Відповіді', [ANSWER_HEADERS]);
  gas.ss.seed('Налаштування', [['Параметр', 'Значення'], ["Контакт: ім'я", 'Олена'], ['Контакт: телефон', '+380000000001'],
    ['Банка monobank', 'https://send.monobank.ua/jar/abc'], ['Збір для ЗСУ', 'https://send.monobank.ua/jar/army'],
    ['Email для сповіщень', 'pair@example.com']]);
});

const get = (g: string) => out(gas.ctx.doGet({ parameter: { g } }));
const post = (body: unknown) => out(gas.ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }));
const answerRows = () => gas.ss.sheet('Відповіді').data.slice(1);

describe('GET', () => {
  test('the afterparty column, added at the end of an older sheet, marks the guest', () => {
    const guests = gas.ss.sheet('Гості').data;
    guests[0].push('афтепаті');
    guests[3][9] = 'так';
    expect(get('Zz9Yy8Xx').guest.afterparty).toBe(true);
    expect(get('k7Qx9pLm').guest.afterparty).toBe(false);
  });

  test('unknown, short and empty token → not_found', () => {
    for (const g of ['zzzzzzzz', 'abc', '']) expect(get(g)).toEqual({ error: 'not_found' });
    expect(out(gas.ctx.doGet({ parameter: {} }))).toEqual({ error: 'not_found' });
  });

  test('known token returns only that guest', () => {
    const res = gas.ctx.doGet({ parameter: { g: 'k7Qx9pLm' } });
    expect(res.mime).toBe('JSON');
    const body = JSON.parse(res.content);
    expect(body.guest).toEqual({ envelopeName: 'Олега та Марії', salutation: 'Любі', name: 'Олег та Марія',
      participants: ['Олег', 'Марія'], plusOne: false, kids: false, stay: false, afterparty: false, task: 'Скажіть тост' });
    expect(body.answer).toBeNull();
    expect(body.contact).toEqual({ name: 'Олена', phone: '+380000000001', jarUrl: 'https://send.monobank.ua/jar/abc',
      armyUrl: 'https://send.monobank.ua/jar/army', albumOpen: '' });
    expect(res.content).not.toContain('Влад');
    expect(res.content).not.toContain('pair@example.com');
  });

  test('returns the saved answer', () => {
    post({ action: 'answer', g: 'k7Qx9pLm', answer });
    expect(get('k7Qx9pLm').answer).toEqual(answer);
  });
});

describe('GET from the cache', () => {
  const reads = () => gas.ss.getSheets().reduce((n, sh) => n + sh.reads, 0);

  test('after one guest opens the invitation, the others are answered without reading the sheets', () => {
    get('k7Qx9pLm');
    const before = reads();
    expect(get('Zz9Yy8Xx').guest.name).toBe('Влад');
    expect(get('k7Qx9pLm').guest.name).toBe('Олег та Марія');
    expect(reads()).toBe(before);
  });

  test('an edit by hand in the sheet shows on the next request', () => {
    get('k7Qx9pLm');
    gas.ss.sheet('Гості').data[2][1] = 'Олега й Марії';
    gas.ctx.onEdit({});
    expect(get('k7Qx9pLm').guest.envelopeName).toBe('Олега й Марії');
  });

  test('a saved answer shows on the next request', () => {
    expect(get('k7Qx9pLm').answer).toBeNull();
    post({ action: 'answer', g: 'k7Qx9pLm', answer });
    expect(get('k7Qx9pLm').answer).toEqual(answer);
  });

  test('a saved answer is written out before the lock is released', () => {
    post({ action: 'answer', g: 'k7Qx9pLm', answer });
    expect(gas.flushes).toEqual([0]);
  });

  test('a menu action that rewrites the sheets starts a new cache', () => {
    get('k7Qx9pLm');
    const version = gas.props.get('cacheVersion');
    gas.ctx.generateLinks();
    expect(gas.props.get('cacheVersion')).not.toBe(version);
  });

  test('a guest whose entry the cache dropped is read from the sheets again', () => {
    get('k7Qx9pLm');
    gas.cache.clear();
    expect(get('Zz9Yy8Xx').guest.name).toBe('Влад');
  });

  test('an unknown token is still not found, and the cache holds nobody else\'s data under it', () => {
    get('k7Qx9pLm');
    expect(get('zzzzzzzz')).toEqual({ error: 'not_found' });
    expect([...gas.cache.keys()].some((k) => k.endsWith(':zzzzzzzz'))).toBe(false);
  });

  test('a long guest list is stored in several calls', () => {
    const rows = gas.ss.sheet('Гості').data;
    for (let i = 0; i < 250; i++) rows.push([`Tok${String(i).padStart(6, '0')}`, 'Гостя', 'Любий', 'Гість', 'Гість', 'ні', 'ні', '']);
    expect(get('Tok000249').guest.name).toBe('Гість');
  });
});

describe('POST answer', () => {
  test('writes one row, second POST overwrites it', () => {
    expect(post({ action: 'answer', g: 'k7Qx9pLm', answer })).toEqual({ ok: true });
    expect(post({ action: 'answer', g: 'k7Qx9pLm', answer: { ...answer, attending: 'no' } })).toEqual({ ok: true });
    const rows = answerRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].slice(0, 3)).toEqual(['k7Qx9pLm', 'Олег та Марія', 'ні']);
    expect(isDate(rows[0][15])).toBe(true);
  });

  test('two guests get two rows', () => {
    post({ action: 'answer', g: 'k7Qx9pLm', answer });
    post({ action: 'answer', g: 'Zz9Yy8Xx', answer: { ...answer, who: ['Влад'] } });
    expect(answerRows().map((r) => r[0])).toEqual(['k7Qx9pLm', 'Zz9Yy8Xx']);
  });

  test('unknown token → not_found and writes nothing', () => {
    expect(post({ action: 'answer', g: 'zzzzzzzz', answer })).toEqual({ error: 'not_found' });
    expect(answerRows()).toHaveLength(0);
  });

  test('formula-like song is stored as text', () => {
    post({ action: 'answer', g: 'k7Qx9pLm', answer: { ...answer, songs: ['=HYPERLINK("x")', '-Ой у лузі', ''] } });
    expect(gas.ss.sheet('Відповіді').formulaWrites).toEqual([]);
    expect(answerRows()[0].slice(10, 12)).toEqual(['=HYPERLINK("x")', '-Ой у лузі']);
  });

  test('invalid JSON, unknown action and missing attending → bad_request', () => {
    expect(post('{oops')).toEqual({ error: 'bad_request' });
    expect(post({ action: 'drop', g: 'k7Qx9pLm' })).toEqual({ error: 'bad_request' });
    expect(post({ action: 'answer', g: 'k7Qx9pLm', answer: { ...answer, attending: '' } })).toEqual({ error: 'bad_request' });
    expect(answerRows()).toHaveLength(0);
  });

  test('lock released when write throws', () => {
    gas.ss.sheet('Відповіді').failOnWrite = true;
    expect(post({ action: 'answer', g: 'k7Qx9pLm', answer })).toEqual({ error: 'server' });
    expect(gas.lock.waits).toBe(1);
    expect(gas.lock.releases).toBe(1);
  });
});

describe('notifications', () => {
  test('email set → one mail with name and "будуть", marked on update', () => {
    post({ action: 'answer', g: 'k7Qx9pLm', answer });
    post({ action: 'answer', g: 'k7Qx9pLm', answer });
    expect(gas.mail).toHaveLength(2);
    expect(gas.mail[0].to).toBe('pair@example.com');
    expect(gas.mail[0].subject).toBe('Відповідь на запрошення: Олег та Марія — будуть');
    expect(gas.mail[1].subject).toContain('(змінено)');
    expect(gas.mail[0].body).toContain('Без бою');
  });

  test('empty email → no mail', () => {
    gas.ss.seed('Налаштування', [['Параметр', 'Значення']]);
    post({ action: 'answer', g: 'k7Qx9pLm', answer });
    expect(gas.mail).toHaveLength(0);
  });

  test('MailApp throws → answer still saved', () => {
    gas.opts.mailThrows = true;
    expect(post({ action: 'answer', g: 'k7Qx9pLm', answer })).toEqual({ ok: true });
    expect(answerRows()).toHaveLength(1);
  });
});
