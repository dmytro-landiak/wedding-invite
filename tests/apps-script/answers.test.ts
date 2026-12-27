import { beforeEach, describe, expect, test } from 'vitest';
import { loadGas, type Gas } from './harness';

let gas: Gas;
beforeEach(() => { gas = loadGas(); });

const HEADERS = ['token', 'звертання', "ім'я", 'учасники', 'діти', 'житло', 'афтепаті', 'посилання'];
const guest = { salutation: 'Любі', name: 'Олег та Марія', participants: ['Олег', 'Марія'],
  plusOne: true, kids: true, stay: true };
const answer = { attending: 'yes', who: ['Олег', 'Супутник(ця)'], plusOneName: 'Іра', kidsCount: 2,
  transfer: 'no', drinks: ['Біле вино', 'Віскі'], songs: ['Океан Ельзи — Без бою', '', 'ABBA — Dancing Queen'] };
const now = new Date('2027-05-01T10:00:00Z');

describe('guest rows', () => {
  test('parseGuestRow_ reads human flags and +1', () => {
    const idx = gas.ctx.headerIndex_([' Token ', 'Звертання', 'ІМ’Я', 'учасники', 'діти', 'житло']);
    expect(gas.ctx.parseGuestRow_(['k7Qx9pLm', 'Любий', 'Влад', 'Влад, +1', 'ні', 'Так '], idx)).toEqual(
      { salutation: 'Любий', name: 'Влад', participants: ['Влад'], plusOne: true, kids: false, kidsInvited: 0, stay: true, afterparty: false });
    for (const [cell, kids, invited] of [[3, true, 3], ['2', true, 2], [1, true, 1], ['так', true, 0], ['ні', false, 0], [0, false, 0], ['', false, 0], [25, true, 20]]) {
      expect(gas.ctx.parseGuestRow_(['k7Qx9pLm', '', 'Влад', 'Влад', cell], idx)).toMatchObject({ kids, kidsInvited: invited });
    }
  });

  test('isYes_ accepts variants', () => {
    for (const v of ['так', 'Так ', 'TRUE', true, 'yes', '1']) expect(gas.ctx.isYes_(v)).toBe(true);
    for (const v of ['ні', '', false, 'no', null]) expect(gas.ctx.isYes_(v)).toBe(false);
  });

  test('headerIndex_ ignores case, spaces and apostrophe variant', () => {
    const idx = gas.ctx.headerIndex_([' Token ', 'Кількість Дітей', 'ІМʼЯ']);
    expect(idx.token).toBe(0);
    expect(idx['кількість дітей']).toBe(1);
    expect(idx["ім'я"]).toBe(2);
  });

  test('readTable_ skips blank rows in the middle', () => {
    const sheet = gas.ss.seed('Гості', [HEADERS, ['aaaaaaaa', 'А'], ['', '', ''], ['bbbbbbbb', 'Б']]);
    const t = gas.ctx.readTable_(sheet);
    expect(t.rows.map((r: any[]) => r[0])).toEqual(['aaaaaaaa', 'bbbbbbbb']);
    expect(t.rowNumbers).toEqual([2, 4]);
  });

  test('findGuest_ matches the exact token only', () => {
    gas.ss.seed('Гості', [HEADERS, ['', 'Нікого'], ['k7Qx9pLm', 'Любі', 'Олег та Марія', 'Олег, Марія', 'так', 'ні']]);
    expect(gas.ctx.findGuest_('k7Qx9pLm').row).toBe(3);
    expect(gas.ctx.findGuest_('k7qx9plm')).toBeNull();
    expect(gas.ctx.findGuest_('')).toBeNull();
    expect(gas.ctx.findGuest_('short')).toBeNull();
  });
});

describe('settings', () => {
  test('readSettings_ reads keys, formats the album date and defaults the limits', () => {
    gas.ss.seed('Налаштування', [['Параметр', 'Значення'], ['Альбом відкривається', new Date('2027-08-20T21:30:00Z')], ['Ліміт фото всього', ''], ['Код альбому', 'QrCode12']]);
    expect(gas.ctx.readSettings_()).toEqual({ notifyEmail: '', jarUrl: '',
      albumOpen: '2027-08-21', photoLimitTotal: 500, photoLimitGuest: 30, albumCode: 'QrCode12' });
  });
});

describe('answers', () => {
  test('drinks follow the site list: strong ones by name, the old «Міцне» dropped', () => {
    const a = gas.ctx.sanitizeAnswer_({ ...answer, drinks: ['Міцне', 'Горілка', 'Ром', 'Джин', 'Безалкогольне'] }, guest);
    expect(a.drinks).toEqual(['Ром', 'Джин', 'Горілка', 'Безалкогольне']);
  });

  test('sanitizeAnswer_ drops what the guest row does not allow', () => {
    const g = { participants: ['Олег', 'Марія'], plusOne: false, kids: false, stay: false };
    const a = gas.ctx.sanitizeAnswer_({ attending: 'yes', who: ['Олег', 'Чужий', 'Супутник(ця)'], plusOneName: 'X',
      kidsCount: 2, transfer: 'yes', drinks: ['Ігристе', 'Пиво'],
      songs: ['a', 'b', 'c'.repeat(400), 'd'] }, g);
    expect(a.who).toEqual(['Олег']);
    expect(a.plusOneName).toBe('');
    expect(a.kidsCount).toBeNull();
    expect(a.drinks).toEqual(['Ігристе']);
    expect(a.songs).toEqual(['a', 'b', 'c'.repeat(300)]);
  });

  test('sanitizeAnswer_ rejects a missing or unknown attending', () => {
    expect(gas.ctx.sanitizeAnswer_({ ...answer, attending: '' }, guest)).toBeNull();
    expect(gas.ctx.sanitizeAnswer_({ ...answer, attending: 'maybe' }, guest)).toBeNull();
    expect(gas.ctx.sanitizeAnswer_(null, guest)).toBeNull();
  });

  test('sanitizeAnswer_ clears everything else on "no"', () => {
    const a = gas.ctx.sanitizeAnswer_({ ...answer, attending: 'no' }, guest);
    expect(a).toEqual({ attending: 'no', who: [], plusOneName: '', kidsCount: null, transfer: '', drinks: [],
      songs: ['', '', ''] });
  });

  test('answerToRow_ / rowToAnswer_ round-trip', () => {
    const a = gas.ctx.sanitizeAnswer_(answer, guest);
    const row = gas.ctx.answerToRow_('k7Qx9pLm', a, guest, now);
    expect(row.slice(0, 4)).toEqual(['k7Qx9pLm', 'Олег та Марія', 'так', 'Олег, Супутник(ця)']);
    expect(row).toHaveLength(gas.ctx.ANSWER_HEADERS_.length);
    expect(row[11]).toBe(now);
    const idx = gas.ctx.headerIndex_(gas.ctx.ANSWER_HEADERS_);
    expect(gas.ctx.rowToAnswer_(row, idx)).toEqual(a);
  });

  test('answerToRow_ keeps a song Sheets would turn into a date or number', () => {
    const a = { ...gas.ctx.sanitizeAnswer_(answer, guest), songs: ['7 червня', '1999', "'Cause"] };
    expect(gas.ctx.answerToRow_('k7Qx9pLm', a, guest, now).slice(8, 11)).toEqual(["'7 червня", "'1999", "''Cause"]);
  });

  test('answerToRow_ guards formula-like text', () => {
    const a = { ...gas.ctx.sanitizeAnswer_(answer, guest), songs: ['-Ой у лузі', '=HYPERLINK("x")', '@me'] };
    const row = gas.ctx.answerToRow_('k7Qx9pLm', a, guest, now);
    expect(row.slice(8, 11)).toEqual(["'-Ой у лузі", `'=HYPERLINK("x")`, "'@me"]);
  });
});
