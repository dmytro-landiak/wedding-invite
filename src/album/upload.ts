import imageCompression from 'browser-image-compression';
// The worker loads the library from this URL; by default it would come from a third-party CDN.
import compressionLibUrl from 'browser-image-compression/dist/browser-image-compression.js?url';
import type { PhotoUpload, UploadResult } from '../api';

export type QueueItem = { name: string; state: 'waiting' | 'sending' | 'done' | 'failed'; message?: string };

export interface QueueDeps {
  prepare: (file: File) => Promise<PhotoUpload>;
  upload: (p: PhotoUpload) => Promise<UploadResult>;
}

const MSG_LIMIT = 'Ліміт фото вичерпано';
const MSG_CLOSED = 'Альбом ще не відкрито';
const MSG_NOT_ATTENDING = 'Альбом доступний гостям свята';
const MSG_BAD = 'Це фото не вдалося обробити';
const MSG_NETWORK = "Немає зв'язку, спробуйте ще раз";

function messageFor(error: string): string {
  if (error === 'limit') return MSG_LIMIT;
  if (error === 'closed') return MSG_CLOSED;
  if (error === 'not_attending') return MSG_NOT_ATTENDING;
  if (error === 'too_large' || error === 'bad_type') return MSG_BAD;
  return MSG_NETWORK;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((ok, fail) => {
    const reader = new FileReader();
    reader.onload = () => ok(String(reader.result).replace(/^data:[^,]*,/, ''));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Shrinks a photo to a JPEG of at most 2048 px and about 0.5 MB, in a worker. */
export async function prepareFile(file: File): Promise<PhotoUpload> {
  const blob = await imageCompression(file, {
    maxWidthOrHeight: 2048, maxSizeMB: 0.5, fileType: 'image/jpeg', initialQuality: 0.85, useWebWorker: true,
    libURL: new URL(compressionLibUrl, location.href).href,
  });
  const bitmap = await createImageBitmap(blob);
  const { width: w, height: h } = bitmap;
  bitmap.close();
  return { filename: file.name, data: await blobToBase64(blob), w, h };
}

async function work(files: File[], items: QueueItem[], indices: number[], deps: QueueDeps,
  onUpdate: (items: QueueItem[]) => void): Promise<QueueItem[]> {
  let stop: string | null = null;
  for (const i of indices) {
    const name = items[i].name;
    if (stop) {
      items[i] = { name, state: 'failed', message: stop };
      continue;
    }
    items[i] = { name, state: 'sending' };
    onUpdate([...items]);
    let prepared: PhotoUpload;
    try {
      prepared = await deps.prepare(files[i]);
    } catch {
      items[i] = { name, state: 'failed', message: MSG_BAD };
      onUpdate([...items]);
      continue;
    }
    const res = await deps.upload(prepared);
    if ('ok' in res) {
      items[i] = { name, state: 'done' };
    } else {
      const message = messageFor(res.error);
      items[i] = { name, state: 'failed', message };
      if (res.error === 'limit' || res.error === 'closed' || res.error === 'not_attending') stop = message;
    }
    onUpdate([...items]);
  }
  onUpdate([...items]);
  return items;
}

/** Sends files one at a time; after `limit` or `closed` the rest fail with the same message. */
export function runQueue(files: File[], deps: QueueDeps, onUpdate: (items: QueueItem[]) => void): Promise<QueueItem[]> {
  const items: QueueItem[] = files.map((f) => ({ name: f.name, state: 'waiting' }));
  onUpdate([...items]);
  return work(files, items, files.map((_, i) => i), deps, onUpdate);
}

/** Sends again only the files that failed last time. */
export function retryFailed(files: File[], previous: QueueItem[], deps: QueueDeps,
  onUpdate: (items: QueueItem[]) => void): Promise<QueueItem[]> {
  const items = previous.map((it) => (it.state === 'failed' ? { name: it.name, state: 'waiting' as const } : { ...it }));
  const indices = previous.flatMap((it, i) => (it.state === 'failed' ? [i] : []));
  onUpdate([...items]);
  return work(files, items, indices, deps, onUpdate);
}

/** Which photo is being sent, counted from 1. */
export function progressLabel(items: QueueItem[]): string {
  const finished = items.filter((i) => i.state === 'done' || i.state === 'failed').length;
  return `${Math.min(items.length, finished + 1)} з ${items.length}`;
}
