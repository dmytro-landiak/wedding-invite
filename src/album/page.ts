import { listPhotos, parseAlbumAuth, parseToken, uploadPhoto, type AlbumAuth } from '../api';
import { CONTENT } from '../content';
import { esc } from '../html';
import type { Photo } from '../types';
import { drawCollage, loadDirect, pickPhotos } from './collage';
import { MAX_SELECTED, mountGallery, type Gallery } from './gallery';
import { mountSlideshow } from './slideshow';
import { prepareFile, progressLabel, retryFailed, runQueue, type QueueDeps, type QueueItem } from './upload';

const TEXT = {
  notFound: 'Альбом не знайдено. Перевірте посилання.',
  closed: 'Альбом відкриється в день весілля',
  notAttending: 'Альбом доступний гостям свята. Якщо ви будете з нами, підтвердьте присутність у запрошенні.',
  network: "Немає зв'язку, спробуйте ще раз",
  loading: 'Завантажуємо альбом…',
  refreshing: 'Фото надіслано, оновлюємо альбом…',
  empty: 'Тут поки порожньо. Додайте перше фото!',
  collageBusy: 'Збираємо колаж…',
  collageFailed: 'Не вдалося зробити колаж. Спробуйте ще раз.',
};
const COLLAGE_RANDOM = 16;

export interface AlbumEnv {
  root: HTMLElement;
  search: string;
  hash: string;
}

function markup(c = CONTENT): string {
  return `
<header class="album-head center" data-head>
  <p class="kicker">СПІЛЬНИЙ АЛЬБОМ</p>
  <h1 class="album-title">${esc(c.couple.groom)} <span class="amp">&amp;</span> ${esc(c.couple.bride)}</h1>
  <p class="album-date">${esc(c.dateLabel)}</p>
</header>
<p class="album-loading center" role="status" data-loading hidden><span class="spinner" aria-hidden="true"></span>${TEXT.loading}</p>
<div class="album-msg center" data-msg-wrap hidden>
  <p class="body" data-msg></p>
  <button type="button" class="btn btn-outline" data-reload hidden>Спробувати ще раз</button>
</div>
<section class="album-add card card-soft center" data-add hidden>
  <p class="body">Смішні, щирі, несподівані: додайте свої фото зі свята. Без реєстрації та застосунків.</p>
  <button type="button" class="btn btn-solid btn-block" data-pick>Додати фото</button>
  <input type="file" accept="image/*" multiple class="visually-hidden" tabindex="-1" aria-hidden="true" data-file>
  <div class="album-progress" data-progress hidden>
    <p class="album-progress-label" role="status"><span class="spinner" aria-hidden="true"></span><span data-progress-label></span></p>
    <div class="album-steps" data-steps aria-hidden="true"></div>
    <p class="album-progress-note">Не закривайте сторінку, доки фото надсилаються.</p>
    <ul class="album-failed" data-failed></ul>
    <button type="button" class="btn btn-outline" data-retry hidden>Спробувати ще раз</button>
  </div>
</section>
<section class="album-gallery" data-gallery-wrap hidden>
  <p class="album-count center" data-count></p>
  <div class="album-tools" data-tools hidden>
    <button type="button" class="btn btn-outline" data-select>Обрати для колажу</button>
    <button type="button" class="btn btn-solid" data-collage>Зробити колаж</button>
  </div>
  <p class="album-tools-note center" role="status" data-tools-note></p>
  <div class="gallery" data-gallery></div>
</section>
<p class="album-back center" data-back hidden></p>`;
}

/** Album page: upload by guest link (`g`) or table QR (`a`), and the shared gallery. */
export async function startAlbum({ root, search, hash }: AlbumEnv): Promise<void> {
  const showMode = new URLSearchParams(search).get('show') === '1';
  const early = parseAlbumAuth(search);
  if (showMode && early) {
    const guest = parseToken(search);
    mountSlideshow(root, early, { intervalMs: 5000, refreshMs: 60000, back: guest ? `?g=${guest}` : undefined,
      messages: { empty: 'Тут поки порожньо', loading: TEXT.loading, closed: TEXT.closed, notFound: TEXT.notFound, notAttending: TEXT.notAttending, network: TEXT.network } });
    return;
  }
  root.innerHTML = markup();
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const msgWrap = $('[data-msg-wrap]');
  const showMessage = (text: string, reload = false) => {
    $('[data-msg]').textContent = text;
    $('[data-reload]').hidden = !reload;
    msgWrap.hidden = false;
    $('[data-add]').hidden = true;
    $('[data-gallery-wrap]').hidden = true;
  };

  const auth: AlbumAuth | null = parseAlbumAuth(search);
  if (!auth) {
    showMessage(TEXT.notFound);
    return;
  }
  const token = parseToken(search);
  if (token) {
    const back = $('[data-back]');
    back.innerHTML = `<a href="../?g=${esc(token)}">До запрошення</a>`;
    back.hidden = false;
  }

  let gallery: Gallery | null = null;
  let current: Photo[] = [];
  let selecting = false;
  const selectBtn = $<HTMLButtonElement>('[data-select]');
  const collageBtn = $<HTMLButtonElement>('[data-collage]');
  const note = $('[data-tools-note]');
  const setSelecting = (on: boolean) => {
    selecting = on;
    gallery?.setSelecting(on);
    selectBtn.textContent = on ? 'Скасувати вибір' : 'Обрати для колажу';
    note.textContent = on ? `Торкніться фото, щоб обрати (до ${MAX_SELECTED})` : '';
  };
  const showPhotos = (photos: Photo[]) => {
    gallery?.destroy();
    current = photos;
    $('[data-count]').textContent = photos.length ? `В альбомі ${photos.length} фото` : TEXT.empty;
    $('[data-tools]').hidden = photos.length === 0;
    $('[data-gallery-wrap]').hidden = false;
    gallery = mountGallery($('[data-gallery]'), photos);
    setSelecting(false);
  };
  $('[data-gallery]').addEventListener('selectionchange', (e) => {
    note.textContent = `Обрано ${(e as CustomEvent<number>).detail} з ${MAX_SELECTED}`;
  });
  selectBtn.addEventListener('click', () => setSelecting(!selecting));
  collageBtn.addEventListener('click', async () => {
    const chosen = selecting && gallery?.selected().length ? gallery.selected() : pickPhotos(current, COLLAGE_RANDOM);
    if (!chosen.length) return;
    collageBtn.disabled = true;
    note.textContent = TEXT.collageBusy;
    try {
      const blob = await drawCollage(chosen, `${CONTENT.couple.groom} & ${CONTENT.couple.bride} · ${CONTENT.dateLabel}`, loadDirect);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'kolazh.jpg';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      note.textContent = '';
    } catch (err) {
      console.error(err);
      note.textContent = TEXT.collageFailed;
    } finally {
      collageBtn.disabled = false;
    }
  });

  const load = async (): Promise<boolean> => {
    const res = await listPhotos(auth);
    $('[data-loading]').hidden = true;
    if ('photos' in res) {
      msgWrap.hidden = true;
      $('[data-add]').hidden = false;
      showPhotos(res.photos);
      return true;
    }
    if (res.error === 'closed') showMessage(TEXT.closed);
    else if (res.error === 'not_attending') showMessage(TEXT.notAttending);
    else if (res.error === 'not_found') showMessage(TEXT.notFound);
    else showMessage(TEXT.network, true);
    return false;
  };
  const firstLoad = () => {
    msgWrap.hidden = true;
    $('[data-loading]').hidden = false;
    return load();
  };
  $('[data-reload]').addEventListener('click', () => { void firstLoad(); });

  const deps: QueueDeps = { prepare: prepareFile, upload: (p) => uploadPhoto(auth, p) };
  const pick = $<HTMLButtonElement>('[data-pick]');
  const input = $<HTMLInputElement>('[data-file]');
  const retry = $<HTMLButtonElement>('[data-retry]');
  let lastFiles: File[] = [];
  let lastItems: QueueItem[] = [];

  const renderProgress = (items: QueueItem[], running: boolean) => {
    const box = $('[data-progress]');
    box.hidden = false;
    box.classList.toggle('is-busy', running);
    $('[data-steps]').innerHTML = items.map((i) => `<i class="is-${i.state}"></i>`).join('');
    const done = items.filter((i) => i.state === 'done').length;
    $('[data-progress-label]').textContent = !running ? `Додано ${done} з ${items.length}`
      : items.some((i) => i.state === 'waiting' || i.state === 'sending') ? `Надсилаємо фото ${progressLabel(items)}…` : TEXT.refreshing;
    $('[data-failed]').innerHTML = items.filter((i) => i.state === 'failed')
      .map((i) => `<li><span>${esc(i.name)}</span> — ${esc(i.message ?? '')}</li>`).join('');
    retry.hidden = running || !items.some((i) => i.state === 'failed');
  };

  const send = async (run: () => Promise<QueueItem[]>) => {
    pick.disabled = true;
    retry.hidden = true;
    lastItems = await run();
    // The new photos appear only after the list is read again, so the page stays busy until then.
    if (lastItems.some((i) => i.state === 'done')) {
      renderProgress(lastItems, true);
      await load();
    }
    renderProgress(lastItems, false);
    pick.disabled = false;
  };

  pick.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const files = [...(input.files ?? [])];
    input.value = '';
    if (!files.length) return;
    lastFiles = files;
    void send(() => runQueue(files, deps, (items) => renderProgress(items, true)));
  });
  retry.addEventListener('click', () => {
    void send(() => retryFailed(lastFiles, lastItems, deps, (items) => renderProgress(items, true)));
  });

  if (await firstLoad() && hash === '#add') {
    $('[data-add]').scrollIntoView?.({ block: 'start' });
    pick.focus();
  }
}
