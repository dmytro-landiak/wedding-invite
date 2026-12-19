import './styles/base.css';
import './styles/envelope.css';
import './styles/invite.css';
import './styles/reveal.css';
import { start } from './app';

void start({
  search: location.search,
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  doc: document,
});
