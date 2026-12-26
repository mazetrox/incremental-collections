// Volume settings shared by all games: General, Gameplay and Background music, each 0-100.
// General and Background music are the same in every game. Gameplay is set for each game on its own.
const KEY = 'maze-volume',
  DEFAULTS = { general: 80, music: 50 },
  GAMEPLAY = 80;
const good = (v) => typeof v === 'number' && v >= 0 && v <= 100;
const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    return {};
  }
};
const saved = read(KEY),
  vol = {};
for (const id in DEFAULTS) vol[id] = good(saved[id]) ? saved[id] : DEFAULTS[id];
// the music volume used to be saved together with the choice of track
if (!good(saved.music) && good(read('maze-music').vol)) vol.music = read('maze-music').vol;

const listeners = [];
// calls back now and every time a slider moves
export const onVolume = (f) => {
  listeners.push(f);
  f();
};
// General at its default of 80% is 1, so the sliders below it mean what they say
const general = () => (vol.general / DEFAULTS.general) ** 1.6;
export const musicLevel = () => Math.min(1, general() * (vol.music / 100) ** 1.6);
export const gameLevel = () => general() * (vol.gameplay / 100);
export const volumeState = () => ({ ...vol, musicLevel: musicLevel(), gameLevel: gameLevel() });

// Puts the sliders into a settings screen.
// o.game: name to save Gameplay under. Leave it out for a game without sounds of its own.
// o.old: the Gameplay volume from an older save, if the player had changed it
// o.apply(level): sets the loudness of the game's sounds. o.test(): plays a sound to try the new volume
export function volume(o) {
  const rows = { general: 'General' };
  if (o.game) {
    vol.gameplay = [read(KEY)[o.game], o.old, GAMEPLAY].find(good);
    rows.gameplay = 'Gameplay';
    onVolume(() => o.apply(gameLevel()));
  }
  rows.music = 'Background music';
  o.el.innerHTML = Object.entries(rows)
    .map(
      ([id, name]) =>
        `<label>${name}<input type="range" min="0" max="100" step="5" value="${vol[id]}" data-vol="${id}"><output>${vol[id]}%</output></label>`,
    )
    .join('');
  o.el.querySelectorAll('[data-vol]').forEach((input) => {
    const id = input.dataset.vol;
    input.oninput = () => {
      vol[id] = +input.value;
      input.nextElementSibling.textContent = vol[id] + '%';
      try {
        localStorage.setItem(KEY, JSON.stringify({ ...read(KEY), [id === 'gameplay' ? o.game : id]: vol[id] }));
      } catch {
        /* storage may be blocked */
      }
      for (const f of listeners) f();
    };
    if (id !== 'music' && o.test) input.onchange = o.test;
  });
}
