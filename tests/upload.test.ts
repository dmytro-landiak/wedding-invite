import { describe, expect, test, vi } from 'vitest';
import { progressLabel, retryFailed, runQueue, type QueueItem } from '../src/album/upload';

const file = (name: string) => new File([new Uint8Array([1, 2, 3])], name, { type: 'image/jpeg' });
const prepared = (f: File) => ({ filename: f.name, data: 'AAAA', w: 10, h: 10 });

describe('runQueue', () => {
  test('sends files one by one; a file that cannot be processed fails alone', async () => {
    const prepare = vi.fn(async (f: File) => {
      if (f.name === 'b.jpg') throw new Error('decode');
      return prepared(f);
    });
    let active = 0;
    let maxActive = 0;
    const upload = vi.fn(async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((ok) => setTimeout(ok, 1));
      active--;
      return { ok: true as const, left: 10 };
    });
    const labels: string[] = [];
    const items = await runQueue([file('a.jpg'), file('b.jpg'), file('c.jpg')], { prepare, upload }, (it) => labels.push(progressLabel(it)));
    expect(items.map((i) => i.state)).toEqual(['done', 'failed', 'done']);
    expect(items[1].message).toBe('Це фото не вдалося обробити');
    expect(maxActive).toBe(1);
    expect(labels).toContain('1 з 3');
    expect(labels).toContain('2 з 3');
    expect(labels.at(-1)).toBe('3 з 3');
    expect(labels.indexOf('1 з 3')).toBeLessThan(labels.indexOf('2 з 3'));
  });

  test('after limit the rest fail with the same message and are not sent', async () => {
    const upload = vi.fn()
      .mockResolvedValueOnce({ ok: true, left: 1 })
      .mockResolvedValueOnce({ error: 'limit' });
    const items = await runQueue([file('a.jpg'), file('b.jpg'), file('c.jpg')], { prepare: async (f) => prepared(f), upload }, () => {});
    expect(items.map((i) => [i.state, i.message])).toEqual([
      ['done', undefined], ['failed', 'Ліміт фото вичерпано'], ['failed', 'Ліміт фото вичерпано']]);
    expect(upload).toHaveBeenCalledTimes(2);
  });

  test('closed, too_large, bad_type and network errors get their messages', async () => {
    const run = async (error: string) => (await runQueue([file('a.jpg')],
      { prepare: async (f) => prepared(f), upload: async () => ({ error }) }, () => {}))[0].message;
    expect(await run('closed')).toBe('Альбом ще не відкрито');
    expect(await run('not_attending')).toBe('Альбом доступний гостям свята');
    expect(await run('too_large')).toBe('Це фото не вдалося обробити');
    expect(await run('bad_type')).toBe('Це фото не вдалося обробити');
    expect(await run('network')).toBe("Немає зв'язку, спробуйте ще раз");
  });
});

test('retryFailed sends only the failed files', async () => {
  const files = [file('a.jpg'), file('b.jpg'), file('c.jpg')];
  const items: QueueItem[] = [{ name: 'a.jpg', state: 'done' }, { name: 'b.jpg', state: 'failed', message: 'x' }, { name: 'c.jpg', state: 'done' }];
  const upload = vi.fn(async () => ({ ok: true as const, left: 5 }));
  const out = await retryFailed(files, items, { prepare: async (f) => prepared(f), upload }, () => {});
  expect(upload).toHaveBeenCalledTimes(1);
  expect((upload.mock.calls[0] as unknown[])[0]).toMatchObject({ filename: 'b.jpg' });
  expect(out.map((i) => i.state)).toEqual(['done', 'done', 'done']);
});

test('progressLabel names the photo being sent', () => {
  expect(progressLabel([{ name: 'a', state: 'done' }, { name: 'b', state: 'sending' }, { name: 'c', state: 'waiting' }])).toBe('2 з 3');
  expect(progressLabel([{ name: 'a', state: 'failed' }, { name: 'b', state: 'done' }])).toBe('2 з 2');
});
