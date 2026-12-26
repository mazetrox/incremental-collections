// Which key does what. No page here, so the checks can test it. The arrow keys and Esc always work and can not be changed.
export const ACTIONS = {
  up: ['Walk up', 'KeyW', 'W'],
  left: ['Walk left', 'KeyA', 'A'],
  down: ['Walk down', 'KeyS', 'S'],
  right: ['Walk right', 'KeyD', 'D'],
  dodge: ['Dodge', 'Space', 'Space'],
  power: ['Special attack', 'KeyF', 'F'],
  pause: ['Pause', 'KeyP', 'P'],
};
export const first = () =>
  Object.fromEntries(Object.entries(ACTIONS).map(([k, [, code, name]]) => [k, { code, name }]));
// 1, 2 and 3 choose upgrades, Enter presses buttons, and the browser needs the others for itself
export const allowed = (code) =>
  !!code &&
  !/^(Escape|Enter|NumpadEnter|Tab|Arrow.*|(Digit|Numpad)[123]|F\d+|(Control|Alt|Meta).*|ContextMenu|CapsLock)$/.test(
    code,
  );
const WORDS = { Space: 'Space', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', Backspace: 'Backspace' };
// the name the player's own keyboard gives the key
export const nameOf = (code, key) => WORDS[code] || (key && key.trim().length === 1 ? key.toUpperCase() : code);
// a saved choice, or the first keys if something is wrong with it
export function read(v) {
  const keys = first(),
    all = Object.keys(ACTIONS);
  // a choice from before the special attack: it gets F, or the next free key
  if (v && typeof v === 'object' && !v.power) {
    const c = ['F', 'E', 'Q', 'R', 'G', 'T', 'C'].find((c) => all.every((k) => v[k]?.code !== 'Key' + c));
    v = { ...v, power: { code: 'Key' + c, name: c } };
  }
  if (!all.every((k) => allowed(v?.[k]?.code) && typeof v[k].name === 'string')) return keys;
  if (new Set(all.map((k) => v[k].code)).size < all.length) return keys;
  for (const k of all) keys[k] = { code: v[k].code, name: v[k].name.slice(0, 14) };
  return keys;
}
// gives a key to an action. If another action had it, the two swap, and the answer is the name of that action
export function put(keys, action, code, name) {
  const other = Object.keys(keys).find((k) => k !== action && keys[k].code === code);
  if (other) keys[other] = keys[action];
  keys[action] = { code, name };
  return other ? ACTIONS[other][0] : '';
}
