import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';

// The inline script in index.html that starts the guest request before the fonts and scripts load.
const html = readFileSync(join(__dirname, '../index.html'), 'utf8');
const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((c) => c.includes('__guest'));

function run(search: string) {
  const reply = Promise.resolve(new Response('{"guest":{}}'));
  const fetchFn = vi.fn(() => reply);
  const win: Record<string, unknown> = { fetch: fetchFn };
  new Function('window', 'location', 'fetch', code!.replace('__API_URL__', 'https://api.test/exec'))(win, { search }, fetchFn);
  return { win, fetchFn };
}

test('index.html starts the guest request while the page loads', async () => {
  expect(code).toBeDefined();
  const { win, fetchFn } = run('?g=k7Qx9pLm.&fbclid=x');
  expect(fetchFn).toHaveBeenCalledWith('https://api.test/exec?g=k7Qx9pLm');
  const early = win.__guest as { token: string; reply: Promise<unknown> };
  expect(early.token).toBe('k7Qx9pLm');
  expect(await early.reply).toEqual({ guest: {} });
});

test('it comes before the font stylesheet, which would hold it back', () => {
  expect(html.indexOf('__guest')).toBeGreaterThan(0);
  expect(html.indexOf('__guest')).toBeLessThan(html.indexOf('rel="stylesheet"'));
});

test('without a guest code it asks nothing', () => {
  for (const search of ['', '?g=abc', '?x=k7Qx9pLm']) expect(run(search).fetchFn).not.toHaveBeenCalled();
});

test('the script font is never drawn in a stand-in font first, so the seal letters do not change while it loads', () => {
  const links = [...html.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)"/g)].map((m) => m[1].replaceAll('&amp;', '&'));
  const vibes = links.filter((l) => l.includes('Great+Vibes'));
  expect(vibes).toHaveLength(1);
  expect(vibes[0]).toContain('display=block');
  expect(links.filter((l) => !l.includes('Great+Vibes')).every((l) => l.includes('display=swap'))).toBe(true);
});
