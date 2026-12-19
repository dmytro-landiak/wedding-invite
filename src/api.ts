import { API_URL } from './config';
import type { Answer, GuestResponse } from './types';

const TOKEN_RE = /^[A-Za-z0-9]{8,}$/;

/** Reads `g` from a query string; drops trailing junk that messengers glue to links (a dot, a space). */
export function parseToken(search: string): string | null {
  const raw = new URLSearchParams(search).get('g');
  if (!raw) return null;
  const token = raw.replace(/[^A-Za-z0-9]+$/, '');
  return TOKEN_RE.test(token) ? token : null;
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

export async function fetchGuest(token: string, opts?: RetryOptions): Promise<GuestResult> {
  const body = await getJson({ g: token }, opts);
  if (!body) return { status: 'error' };
  if (body.error === 'not_found') return { status: 'not_found' };
  if (body.guest) return { status: 'ok', data: body as unknown as GuestResponse };
  return { status: 'error' };
}

export async function submitAnswer(token: string, answer: Answer, opts?: RetryOptions): Promise<'ok' | 'not_found' | 'error'> {
  const body = await postJson({ action: 'answer', g: token, answer }, opts);
  if (body?.ok === true) return 'ok';
  if (body?.error === 'not_found') return 'not_found';
  return 'error';
}
