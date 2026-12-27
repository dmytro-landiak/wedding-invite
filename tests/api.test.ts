import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fetchGuest, parseToken, submitAnswer } from '../src/api';
import type { Answer, GuestResponse } from '../src/types';

const answer: Answer = { attending: 'yes', who: ['Олег'], plusOneName: '', kidsCount: null, kidsAges: '', transfer: 'no',
  drinks: [], songs: ['', '', ''], cottage: '' };
const data: GuestResponse = {
  guest: { envelopeName: 'Олега', salutation: 'Любий', name: 'Олег', participants: ['Олег'], plusOne: false, kids: false, stay: false, afterparty: false, task: '' },
  answer: null,
  contact: { name: '', phone: '', jarUrl: '', armyUrl: '', albumOpen: '' },
};
const ok = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('parseToken', () => {
  test.each([
    ['?g=k7Qx9pLm', 'k7Qx9pLm'],
    ['?g=k7Qx9pLm.', 'k7Qx9pLm'],
    ['?g=k7Qx9pLm%20', 'k7Qx9pLm'],
    ['?g=k7Qx9pLm&fbclid=abc', 'k7Qx9pLm'],
    ['?g=abc', null],
    ['', null],
    ['?g=%3Cscript%3E', null],
  ])('parseToken(%s)', (s, t) => expect(parseToken(s)).toBe(t));
});

describe('fetchGuest', () => {
  test('ok', async () => {
    fetchMock.mockImplementation(() => ok(data));
    expect(await fetchGuest('k7Qx9pLm', { delayMs: 0 })).toEqual({ status: 'ok', data });
    expect(String(fetchMock.mock.calls[0][0])).toContain('g=k7Qx9pLm');
  });

  test('not_found is not retried', async () => {
    fetchMock.mockImplementation(() => ok({ error: 'not_found' }));
    expect(await fetchGuest('k7Qx9pLm', { delayMs: 0 })).toEqual({ status: 'not_found' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('two network failures then ok → ok after 3 calls', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockImplementationOnce(() => Promise.resolve(new Response('busy', { status: 500 })))
      .mockImplementationOnce(() => ok(data));
    expect(await fetchGuest('k7Qx9pLm', { delayMs: 0 })).toEqual({ status: 'ok', data });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test('three failures → error', async () => {
    fetchMock.mockRejectedValue(new TypeError('offline'));
    expect(await fetchGuest('k7Qx9pLm', { delayMs: 0 })).toEqual({ status: 'error' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test('server error body is retried, then error', async () => {
    fetchMock.mockImplementation(() => ok({ error: 'server' }));
    expect(await fetchGuest('k7Qx9pLm', { delayMs: 0 })).toEqual({ status: 'error' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe('fetchGuest with the request index.html started early', () => {
  const early = (token: string, reply: Promise<unknown>) => {
    (globalThis as Record<string, unknown>).__guest = { token, reply };
  };
  afterEach(() => { delete (globalThis as Record<string, unknown>).__guest; });

  test('uses that reply instead of asking again', async () => {
    early('k7Qx9pLm', Promise.resolve(data));
    expect(await fetchGuest('k7Qx9pLm', { delayMs: 0 })).toEqual({ status: 'ok', data });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('an early request that never answers falls back to the usual one', async () => {
    early('k7Qx9pLm', new Promise(() => {}));
    const usual = vi.fn(() => Promise.resolve(new Response(JSON.stringify(data))));
    vi.stubGlobal('fetch', usual);
    expect((await fetchGuest('k7Qx9pLm', { timeoutMs: 20 })).status).toBe('ok');
    expect(usual).toHaveBeenCalledTimes(1);
  });

  test('an early not_found is final', async () => {
    early('k7Qx9pLm', Promise.resolve({ error: 'not_found' }));
    expect(await fetchGuest('k7Qx9pLm', { delayMs: 0 })).toEqual({ status: 'not_found' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each([['failed', () => Promise.resolve(null)], ['got a server error', () => Promise.resolve({ error: 'server' })],
    ['threw', () => Promise.reject(new Error('offline'))]])('an early request that %s falls back to the usual one', async (_, reply) => {
    early('k7Qx9pLm', reply());
    fetchMock.mockImplementation(() => ok(data));
    expect(await fetchGuest('k7Qx9pLm', { delayMs: 0 })).toEqual({ status: 'ok', data });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  test('an early request for another token is ignored, and used only once', async () => {
    early('Zz9Yy8Xx', Promise.resolve({ ...data, guest: { ...data.guest, name: 'Влад' } }));
    fetchMock.mockImplementation(() => ok(data));
    expect(await fetchGuest('k7Qx9pLm', { delayMs: 0 })).toEqual({ status: 'ok', data });
    expect((globalThis as Record<string, unknown>).__guest).toBeUndefined();
  });
});

describe('submitAnswer', () => {
  test('posts text/plain JSON', async () => {
    fetchMock.mockImplementation(() => ok({ ok: true }));
    expect(await submitAnswer('k7Qx9pLm', answer, { delayMs: 0 })).toBe('ok');
    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toBe('text/plain;charset=utf-8');
    expect(JSON.parse(init.body)).toEqual({ action: 'answer', g: 'k7Qx9pLm', answer });
  });

  test('not_found and repeated failure', async () => {
    fetchMock.mockImplementation(() => ok({ error: 'not_found' }));
    expect(await submitAnswer('k7Qx9pLm', answer, { delayMs: 0 })).toBe('not_found');
    fetchMock.mockReset();
    fetchMock.mockRejectedValue(new TypeError('offline'));
    expect(await submitAnswer('k7Qx9pLm', answer, { delayMs: 0 })).toBe('error');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe('album API', () => {
  test.each([
    ['?a=QrCode12', { album: 'QrCode12' }],
    ['?g=k7Qx9pLm', { g: 'k7Qx9pLm' }],
    ['?g=k7Qx9pLm.', { g: 'k7Qx9pLm' }],
    ['?a=short', null],
    ['', null],
  ])('parseAlbumAuth(%s)', async (search, expected) => {
    const { parseAlbumAuth } = await import('../src/api');
    expect(parseAlbumAuth(search)).toEqual(expected);
  });

  test('uploadPhoto posts text/plain with action photo and the album code, without retrying', async () => {
    const { uploadPhoto } = await import('../src/api');
    fetchMock.mockReturnValue(ok({ ok: true, left: 499 }));
    const res = await uploadPhoto({ album: 'QrCode12' }, { filename: 'a.jpg', data: 'AAAA', w: 10, h: 20 });
    expect(res).toEqual({ ok: true, left: 499 });
    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'text/plain;charset=utf-8' });
    expect(JSON.parse(init.body)).toEqual({ action: 'photo', album: 'QrCode12', filename: 'a.jpg', data: 'AAAA', w: 10, h: 20 });

    fetchMock.mockReset();
    fetchMock.mockRejectedValue(new TypeError('offline'));
    expect(await uploadPhoto({ g: 'k7Qx9pLm' }, { filename: 'a.jpg', data: 'AAAA', w: 1, h: 1 })).toEqual({ error: 'network' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('listPhotos asks with album=<code> or g=<token>&album=1', async () => {
    const { listPhotos } = await import('../src/api');
    fetchMock.mockImplementation(() => ok({ photos: [] }));
    expect(await listPhotos({ album: 'QrCode12' })).toEqual({ photos: [] });
    expect(await listPhotos({ g: 'k7Qx9pLm' })).toEqual({ photos: [] });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\?album=QrCode12$/);
    expect(fetchMock.mock.calls[1][0]).toMatch(/\?g=k7Qx9pLm&album=1$/);
  });
});
