// Saving, shared by new games. The same rules run in the browser and in the checks.
// It never throws a save away: what it cannot read is kept under another name before anything new is written.
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
// Fills in what an older save is missing and drops values of the wrong kind. Things it does not know are kept.
export function fill(fresh, data) {
  if (!plain(data)) return structuredClone(fresh);
  const out = { ...data };
  for (const [k, want] of Object.entries(fresh)) {
    const v = data[k];
    if (plain(want)) out[k] = fill(want, v);
    else if (want === null) out[k] = v ?? null;
    else if (typeof v !== typeof want || Array.isArray(v) !== Array.isArray(want)) out[k] = structuredClone(want);
    else if (typeof v === 'number' && !Number.isFinite(v)) out[k] = want;
  }
  return out;
}
export class Save {
  // id: name of the game's folder
  // fresh: what a new player starts with
  // version: raise it only when old saves must be changed to fit, and add that change to upgrade
  // upgrade: { 2: (data) => data } turns a version 1 save into version 2, and so on
  constructor({ id, fresh, version = 1, upgrade = {}, storage }) {
    Object.assign(this, { id, fresh, version, upgrade, storage });
    this.key = 'maze-save-' + id;
    this.locked = false; // true after an import or erase, until the page loads again
    this.newest = version;
    this.found = false; // was there a save
  }
  get store() {
    return this.storage || localStorage;
  }
  read(text) {
    const box = JSON.parse(text);
    if (!plain(box) || !plain(box.data) || !Number.isInteger(box.v)) throw new Error('not a save');
    let data = box.data;
    for (let v = box.v + 1; v <= this.version; v++) if (this.upgrade[v]) data = this.upgrade[v](data);
    return { data: fill(this.fresh, data), v: box.v };
  }
  load() {
    let text = null;
    try {
      text = this.store.getItem(this.key);
      if (text) {
        const { data, v } = this.read(text);
        this.found = true;
        this.newest = Math.max(this.version, v);
        return data;
      }
    } catch (e) {
      console.warn('This save could not be read. A copy is kept as ' + this.key + '-broken', e);
      try {
        if (text) this.store.setItem(this.key + '-broken', text);
      } catch {
        this.locked = !!text; // no room for a copy, so leave the save alone
      }
    }
    return structuredClone(this.fresh);
  }
  // note: a few words about the progress, shown on the start page
  write(data, note = '') {
    if (this.locked) return false;
    try {
      this.store.setItem(this.key, JSON.stringify({ v: this.newest, at: Date.now(), note, data }));
      return true;
    } catch {
      return false; // storage may be full or blocked
    }
  }
  // one line of text the player can move to another computer
  export() {
    const text = JSON.stringify({ game: this.id, save: JSON.parse(this.store.getItem(this.key)) });
    return btoa(String.fromCharCode(...new TextEncoder().encode(text)));
  }
  // gives back '' when it worked, or what went wrong. Load the page again after it works.
  import(line) {
    let box;
    try {
      box = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(line.trim()), (c) => c.charCodeAt(0))));
      this.read(JSON.stringify(box.save));
    } catch {
      return 'That is not a full save. Copy the whole text and try again.';
    }
    if (box.game !== this.id) return 'That save is from another game.';
    if (box.save.v > this.version) return 'That save is from a newer version of the game. Refresh the page first.';
    try {
      this.store.setItem(this.key, JSON.stringify(box.save));
    } catch {
      return 'The browser did not let the game save.';
    }
    this.locked = true;
    return '';
  }
  erase() {
    this.store.removeItem(this.key);
    this.locked = true;
  }
}
