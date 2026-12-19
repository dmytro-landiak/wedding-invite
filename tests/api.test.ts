import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { fetchGuest, parseToken, submitAnswer } from '../src/api';
import type { Answer, GuestResponse } from '../src/types';

const answer: Answer = { attending: 'yes', who: ['Олег'], plusOneName: '', kidsCount: null, kidsAges: '', transfer: 'no',
  drinks: [], food: '', songs: ['', '', ''], cottage: '', wishes: '' };
const data: GuestResponse = {
  guest: { envelopeName: 'Олега', salutation: 'Любий', name: 'Олег', participants: ['Олег'], plusOne: false, kids: false, stay: false, task: '' },
  answer: null,
  contact: { name: '', phone: '', jarUrl: '', albumOpen: '' },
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
