import '../styles/base.css';
import '../styles/invite.css';
import '../styles/album.css';
import { startAlbum } from './page';

void startAlbum({ root: document.getElementById('album')!, search: location.search, hash: location.hash });
