import { beforeEach, describe, expect, test } from 'vitest';
import { isDate, loadGas, out, type Gas } from './harness';

const GUEST_HEADERS = ['token', 'звертання', "ім'я", 'учасники', 'діти', 'житло', 'афтепаті', 'посилання'];
const PHOTO_HEADERS = ['час', 'token', "ім'я гостя", 'назва файла', 'id файла', 'w', 'h'];
const TOKEN = 'k7Qx9pLm';
const CODE = 'Tables2027';
const jpeg = (size = 64) => { const b = Buffer.alloc(size, 7); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; return b.toString('base64'); };
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]).toString('base64');

let gas: Gas;
function setup(now: string, settings: [string, unknown][] = []) {
  gas = loadGas({ now: new Date(now) });
  gas.ss.seed('Гості', [GUEST_HEADERS, [TOKEN, 'Любі', 'Олег та Марія', 'Олег, Марія', 'ні', 'ні']]);
  gas.ss.seed('Відповіді', [['token', "ім'я", 'будуть'], [TOKEN, 'Олег та Марія', 'так'], ['Trial12345', 'Тестовий гість', 'так']]);
  gas.ss.seed('Фото', [PHOTO_HEADERS]);
  gas.ss.seed('Налаштування', [['Параметр', 'Значення'], ['Альбом відкривається', '2027-06-13'], ['Код альбому', CODE], ...settings]);
}
beforeEach(() => setup('2027-06-13T09:00:00Z'));

const upload = (extra: Record<string, unknown> = {}) =>
  gas.ctx.handlePhoto_({ g: TOKEN, filename: 'IMG_1.jpg', data: jpeg(), w: 1600, h: 1200, ...extra });
const photoRows = () => gas.ss.sheet('Фото').data.slice(1);
const folder = () => gas.drive.getFolderById(gas.props.get('photoFolderId')!);
const seedRows = (n: number, uploader: string) => {
  const s = gas.ss.sheet('Фото');
  for (let i = 0; i < n; i++) s.appendRow([new Date('2027-06-13T08:00:00Z'), uploader, '', 'x.jpg', `old${s.data.length}`, 1, 1]);
};

describe('handlePhoto_', () => {
  test('closed before the opening day in Kyiv, open from Kyiv midnight', () => {
    setup('2027-06-12T20:59:59Z');
    expect(upload()).toEqual({ error: 'closed' });
    setup('2027-06-12T21:00:00Z');
    expect(upload()).toEqual({ ok: true, left: 29 });
  });

  test('the trial guest uses the album before the wedding, nobody else does', () => {
    setup('2027-01-05T09:00:00Z');
    gas.ss.sheet('Гості').appendRow(['Trial12345', 'Любий', 'Тестовий гість', 'Тест']);
    expect(upload({ g: 'Trial12345' })).toEqual({ ok: true, left: 29 });
    expect(gas.ctx.handleAlbumList_({ g: 'Trial12345' }).photos).toHaveLength(1);
    expect(out(gas.ctx.doGet({ parameter: { g: 'Trial12345' } })).contact.albumOpen).toBe('2000-01-01');
    expect(out(gas.ctx.doGet({ parameter: { g: TOKEN } })).contact.albumOpen).toBe('2027-06-13');
    for (const who of [{ g: TOKEN }, { g: '', album: CODE }]) {
      expect(upload(who)).toEqual({ error: 'closed' });
      expect(gas.ctx.handleAlbumList_(who)).toEqual({ error: 'closed' });
    }
  });

  test('only guests who answered yes get in by their link; the QR code on the tables always does', () => {
    const answer = (v: string) => { gas.ss.sheet('Відповіді').data[1][2] = v; };
    for (const v of ['ні', '']) {
      answer(v);
      expect(upload()).toEqual({ error: 'not_attending' });
      expect(gas.ctx.handleAlbumList_({ g: TOKEN })).toEqual({ error: 'not_attending' });
    }
    gas.ss.sheet('Відповіді').data.splice(1, 1);
    expect(upload()).toEqual({ error: 'not_attending' });
    expect(photoRows()).toEqual([]);
    expect(upload({ g: undefined, album: CODE })).toMatchObject({ ok: true });
    expect(gas.ctx.handleAlbumList_({ album: CODE }).photos).toHaveLength(1);
  });

  test('no opening date means closed', () => {
    setup('2027-06-13T09:00:00Z');
    gas.ss.seed('Налаштування', [['Параметр', 'Значення'], ['Альбом відкривається', '']]);
    expect(upload()).toEqual({ error: 'closed' });
  });

  test('PNG bytes → bad_type, 1.6 MB → too_large, nothing written', () => {
    expect(upload({ data: png })).toEqual({ error: 'bad_type' });
    expect(upload({ data: jpeg(Math.round(1.6 * 1024 * 1024)) })).toEqual({ error: 'too_large' });
    expect(photoRows()).toEqual([]);
    expect(gas.drive.files.size).toBe(0);
  });

  test('stores the file, shares it by link and writes a row', () => {
    expect(upload({ filename: '=HYPERLINK("x")' })).toEqual({ ok: true, left: 29 });
    const f = folder().files[0];
    expect(f.sharing).toEqual(['ANYONE_WITH_LINK', 'VIEW']);
    expect(f.name).toMatch(/^20270613-120000-guest-[A-Za-z0-9]{4}\.jpg$/);
    expect(f.name).not.toContain(TOKEN);
    expect(f.contentType).toBe('image/jpeg');
    const [row] = photoRows();
    expect(isDate(row[0])).toBe(true);
    expect(row.slice(1)).toEqual([TOKEN, 'Олег та Марія', '=HYPERLINK("x")', f.id, 1600, 1200]);
    expect(gas.ss.sheet('Фото').formulaWrites).toEqual([]);
    expect(gas.lock.waits).toBe(1);
    expect(gas.lock.releases).toBe(1);
  });

  test("the guest's 31st photo → limit, nothing written", () => {
    seedRows(30, TOKEN);
    expect(upload()).toEqual({ error: 'limit' });
    expect(photoRows()).toHaveLength(30);
    expect(gas.drive.files.size).toBe(0);
  });

  test('the 501st photo → limit', () => {
    seedRows(500, 'QR');
    expect(upload()).toEqual({ error: 'limit' });
    expect(upload({ g: undefined, album: CODE })).toEqual({ error: 'limit' });
  });

  test('QR uploads count only towards the total limit', () => {
    seedRows(40, 'QR');
    expect(upload({ g: undefined, album: CODE })).toEqual({ ok: true, left: 500 - 41 });
    expect(photoRows()[40].slice(1, 3)).toEqual(['QR', '']);
  });

  test('a guest is told the smaller of their own and the total remaining', () => {
    seedRows(498, 'QR');
    expect(upload()).toEqual({ ok: true, left: 1 });
  });

  test('wrong or empty album code → not_found', () => {
    expect(upload({ g: undefined, album: 'tables2027' })).toEqual({ error: 'not_found' });
    expect(upload({ g: 'zzzzzzzz' })).toEqual({ error: 'not_found' });
    gas.ss.seed('Налаштування', [['Параметр', 'Значення'], ['Альбом відкривається', '2027-06-13'], ['Код альбому', '']]);
    expect(upload({ g: undefined, album: '' })).toEqual({ error: 'not_found' });
    expect(gas.ctx.handleAlbumList_({ album: '' })).toEqual({ error: 'not_found' });
  });
});

describe('handleAlbumList_', () => {
  test('newest first, without files removed from the folder or trashed', () => {
    gas.ctx.now_ = () => new Date('2027-06-13T09:00:00Z');
    upload({ w: 1, h: 2 });
    gas.ctx.now_ = () => new Date('2027-06-13T10:00:00Z');
    upload({ w: 3, h: 4 });
    gas.ctx.now_ = () => new Date('2027-06-13T11:00:00Z');
    upload({ w: 5, h: 6 });
    gas.ctx.now_ = () => new Date('2027-06-13T12:00:00Z');
    upload({ w: 7, h: 8 });
    const [a, b, c, d] = folder().files;
    folder().remove(b.id);
    c.setTrashed(true);
    const res = gas.ctx.handleAlbumList_({ g: TOKEN });
    expect(JSON.parse(JSON.stringify(res))).toEqual({ photos: [
      { id: d.id, w: 7, h: 8, time: '2027-06-13T12:00:00.000Z' },
      { id: a.id, w: 1, h: 2, time: '2027-06-13T09:00:00.000Z' },
    ] });
  });

  test('closed before opening, not_found without access', () => {
    setup('2027-06-12T12:00:00Z');
    expect(gas.ctx.handleAlbumList_({ g: TOKEN })).toEqual({ error: 'closed' });
    expect(gas.ctx.handleAlbumList_({ album: 'nope' })).toEqual({ error: 'not_found' });
  });

  test('empty album before any upload', () => {
    expect(JSON.parse(JSON.stringify(gas.ctx.handleAlbumList_({ album: CODE })))).toEqual({ photos: [] });
  });
});

describe('ensurePhotoFolder_', () => {
  test('creates the folder once and again after it is trashed', () => {
    const first = gas.ctx.ensurePhotoFolder_();
    expect(first.getName()).toBe('Весілля: фото гостей');
    expect(gas.ctx.ensurePhotoFolder_().getId()).toBe(first.getId());
    first.setTrashed(true);
    const second = gas.ctx.ensurePhotoFolder_();
    expect(second.getId()).not.toBe(first.getId());
    expect(gas.props.get('photoFolderId')).toBe(second.getId());
  });
});

describe('routes', () => {
  test('GET album=1&g=token and album=<code> list photos; POST action photo uploads', () => {
    const post = out(gas.ctx.doPost({ postData: { contents: JSON.stringify({ action: 'photo', g: TOKEN, filename: 'a.jpg', data: jpeg(), w: 10, h: 20 }) } }));
    expect(post).toEqual({ ok: true, left: 29 });
    expect(out(gas.ctx.doGet({ parameter: { album: '1', g: TOKEN } })).photos).toHaveLength(1);
    expect(out(gas.ctx.doGet({ parameter: { album: CODE } })).photos).toHaveLength(1);
    expect(out(gas.ctx.doGet({ parameter: { album: '1' } }))).toEqual({ error: 'not_found' });
    expect(out(gas.ctx.doGet({ parameter: { g: TOKEN } })).guest.name).toBe('Олег та Марія');
  });
});
