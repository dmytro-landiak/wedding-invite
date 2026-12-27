import { API_URL } from './config';
import type { Answer, GuestResponse, Photo } from './types';

const TOKEN_RE = /^[A-Za-z0-9]{8,}$/;

/** Drops trailing junk that messengers glue to links (a dot, a space) and checks the format. */
function cleanCode(raw: string | null): string | null {
  if (!raw) return null;
  const code = raw.replace(/[^A-Za-z0-9]+$/, '');
  return TOKEN_RE.test(code) ? code : null;
}

/** Reads the guest token `g` from a query string. */
export function parseToken(search: string): string | null {
  return cleanCode(new URLSearchParams(search).get('g'));
}

export type AlbumAuth = { g: string } | { album: string };

/** Album access: a guest token (`g`) or the album code from the table QR (`a`). */
export function parseAlbumAuth(search: string): AlbumAuth | null {
  const params = new URLSearchParams(search);
  const g = cleanCode(params.get('g'));
  if (g) return { g };
  const album = cleanCode(params.get('a'));
  return album ? { album } : null;
}

export interface RetryOptions {
  retries?: number;
  delayMs?: number;
  timeoutMs?: number;
}

type Reply = Record<string, unknown>;

/** Final means "do not retry": the server answered with something other than a transient failure. */
class Final {
  constructor(readonly body: Reply) {}
}

async function attempt(url: string, init: RequestInit, timeoutMs: number): Promise<Reply | Final> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal, redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = (await res.json()) as Reply;
    if (body && body.error === 'server') throw new Error('server');
    return new Final(body);
  } finally {
    clearTimeout(timer);
  }
}

/** Calls the API, retrying network errors, HTTP errors and {error:'server'}; returns null when every attempt failed. */
async function call(url: string, init: RequestInit, opts: RetryOptions = {}): Promise<Reply | null> {
  const { retries = 2, delayMs = 1000, timeoutMs = 10000 } = opts;
  for (let i = 0; i <= retries; i++) {
    try {
      const r = await attempt(url, init, timeoutMs);
      if (r instanceof Final) return r.body;
    } catch {
      if (i < retries && delayMs > 0) await new Promise((ok) => setTimeout(ok, delayMs * (i + 1)));
    }
  }
  return null;
}

export function postJson(body: object, opts?: RetryOptions): Promise<Reply | null> {
  return call(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  }, opts);
}

export function getJson(params: Record<string, string>, opts?: RetryOptions): Promise<Reply | null> {
  return call(`${API_URL}?${new URLSearchParams(params)}`, { method: 'GET' }, opts);
}

export type GuestResult = { status: 'ok'; data: GuestResponse } | { status: 'not_found' } | { status: 'error' };

/** The guest request index.html started while the page was loading, if it was for this token. Used once. */
function takeEarly(token: string): Promise<Reply | null> | null {
  const w = globalThis as { __guest?: { token: string; reply: Promise<Reply | null> } };
  const early = w.__guest;
  delete w.__guest;
  return early && early.token === token ? early.reply.catch(() => null) : null;
}

export async function fetchGuest(token: string, opts?: RetryOptions): Promise<GuestResult> {
  const early = takeEarly(token);
  // The early request has no time limit of its own; a stalled one must not keep the guest waiting for ever.
  const limit = new Promise<null>((ok) => { if (early) setTimeout(() => ok(null), opts?.timeoutMs ?? 10000); });
  let body = early ? await Promise.race([early, limit]) : null;
  if (!body || body.error === 'server') body = await getJson({ g: token }, opts);
  if (!body) return { status: 'error' };
  if (body.error === 'not_found') return { status: 'not_found' };
  if (body.guest) return { status: 'ok', data: body as unknown as GuestResponse };
  return { status: 'error' };
}

export async function submitAnswer(token: string, answer: Answer, opts?: RetryOptions): Promise<'ok' | 'not_found' | 'closed' | 'error'> {
  const body = await postJson({ action: 'answer', g: token, answer }, opts);
  if (body?.ok === true) return 'ok';
  if (body?.error === 'not_found') return 'not_found';
  if (body?.error === 'answers_closed') return 'closed';
  return 'error';
}

export interface PhotoUpload {
  filename: string;
  data: string;
  w: number;
  h: number;
}

export type UploadResult = { ok: true; left: number } | { error: string };

/** One attempt only: a retry after a lost response could store the same photo twice. */
export async function uploadPhoto(auth: AlbumAuth, p: PhotoUpload): Promise<UploadResult> {
  const body = await postJson({ action: 'photo', ...auth, ...p }, { retries: 0, timeoutMs: 60000 });
  if (!body) return { error: 'network' };
  if (body.ok === true) return { ok: true, left: Number(body.left) || 0 };
  return { error: typeof body.error === 'string' ? body.error : 'server' };
}

export type PhotoList = { photos: Photo[] } | { error: string };

export async function listPhotos(auth: AlbumAuth): Promise<PhotoList> {
  const params: Record<string, string> = 'g' in auth ? { g: auth.g, album: '1' } : { album: auth.album };
  const body = await getJson(params);
  if (!body) return { error: 'network' };
  if (Array.isArray(body.photos)) return { photos: body.photos as Photo[] };
  return { error: typeof body.error === 'string' ? body.error : 'server' };
}
