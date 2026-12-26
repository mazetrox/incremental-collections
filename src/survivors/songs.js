// The music of this game: songs by Jone991. The menu has a song of its own, and every round starts with a random one.
// The files are in music/, and the build puts them next to the page. A song is only loaded when it plays.
import { musicLevel, onVolume } from '../volume.js';
export const MENU = 'menu-motif',
  SONGS = {
    'pixel-quest': 'Pixel Quest',
    'pixel-frontier': 'Pixel Frontier',
    'neon-roguelite': 'Neon Roguelite',
  };
const KEY = 'maze-music', // the other games save their choice there too
  GAME = 'survivors';
// any song for a round, but not the same one twice in a row
export const another = (last, random = Math.random) => {
  const all = Object.keys(SONGS).filter((k) => k !== last);
  return all[Math.floor(random() * all.length)];
};
const saved = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
let on = true,
  song = MENU,
  last = '', // the newest song of a round
  failed = 0,
  audio = null;
function play(k) {
  song = k;
  if (k !== MENU) last = k;
  if (audio) audio.src = `survivors-music/${song}.mp3`;
  go();
}
function go() {
  if (!on || document.hidden || failed > 2) return;
  if (!audio) {
    audio = new Audio();
    audio.volume = musicLevel();
    audio.onended = next;
    audio.onplaying = () => (failed = 0);
    // a song that can not be loaded is skipped, but not forever
    audio.onerror = () => ++failed < 3 && next();
    return play(song);
  }
  // browsers allow sound only after a click or a key: when this one says no, the next click tries again
  if (audio.paused) audio.play().catch(() => {});
}
// a song is over: the menu plays its own again, a long round gets another one
const next = () => play(song === MENU ? MENU : another(last));
export const menuSong = () => song !== MENU && play(MENU);
export const roundSong = () => play(another(last));
export const songState = () => ({ on, song, playing: !!audio && !audio.paused, at: audio?.currentTime });
// buttons: Music off and Music on in the settings
export function songs(buttons) {
  const show = () => {
    for (const b of buttons) b.setAttribute('aria-pressed', (b.dataset.music === 'on') === on);
  };
  on = saved()[GAME] !== 'off';
  show();
  for (const b of buttons)
    b.onclick = () => {
      on = b.dataset.music === 'on';
      show();
      try {
        localStorage.setItem(KEY, JSON.stringify({ ...saved(), [GAME]: on ? 'on' : 'off' }));
      } catch {
        /* storage may be blocked */
      }
      if (!on) return audio?.pause();
      if (failed) {
        failed = 0;
        return play(song);
      }
      go();
    };
  // on phones only a whole tap may start sound
  for (const e of ['pointerdown', 'click', 'touchend', 'keydown']) addEventListener(e, go, true);
  document.addEventListener('visibilitychange', () => (document.hidden ? audio?.pause() : go()));
  onVolume(() => audio && (audio.volume = musicLevel()));
  go();
}
