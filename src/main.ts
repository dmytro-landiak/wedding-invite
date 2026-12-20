import './styles/envelope.css';
import './styles/page.css';
import { start } from './app';
import { watchLayout } from './layout';
import { localStore } from './nameCache';

/** Loaded only when the guest taps the envelope, so a guest who never opens it downloads no music. */
const song = new Audio();
song.preload = 'none';
song.loop = true;
song.volume = 0.4;
song.src = import.meta.env.BASE_URL + 'audio/ordinary.m4a';

watchLayout(window);

void start({
  search: location.search,
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  doc: document,
  storage: localStore(),
  track: song,
});
