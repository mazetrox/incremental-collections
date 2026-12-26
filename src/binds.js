// Button settings shared by Nyrkki and Lapio. Numbers 1, 2, 3... always do action 1, 2, 3...; each action also has one button the player can choose.
import { touch } from './touch.js';
export const NAMES = {
  Mouse0: 'Left click',
  Mouse2: 'Right click',
  Mouse1: 'Middle click',
  Space: 'Space',
  ShiftLeft: 'Shift',
};
for (const c of 'QWERTFGZXCV') NAMES['Key' + c] = c;
export const same = (c) => (c === 'ShiftRight' ? 'ShiftLeft' : c);
export class Binds {
  // o: { store, actions: [names], def: [codes], keys: Set of what is held down, list, note, reset, button: css class, changed() }
  constructor(o) {
    Object.assign(this, o);
    this.grab = -1;
    let v;
    try {
      v = JSON.parse(localStorage.getItem(o.store));
    } catch {
      /* defaults */
    }
    this.codes =
      Array.isArray(v) && v.length <= o.def.length
        ? // a game can get more actions later: those start with their own button, if it is still free
          [...v, ...o.def.slice(v.length).map((c) => (v.includes(c) ? '' : c))].map((c, i, all) =>
            c in NAMES && all.indexOf(c) === i ? c : '',
          )
        : [...o.def];
    this.list.onclick = (e) => {
      const b = e.target.closest('[data-bind]');
      if (!b) return;
      this.grab = +b.dataset.bind;
      this.draw();
    };
    this.reset.onclick = () => {
      this.codes = [...this.def];
      this.grab = -1;
      this.save('Back to the first buttons.');
    };
    // while choosing, the next press belongs to the choice and to nothing else
    let eat = false;
    const stop = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    addEventListener(
      'mousedown',
      (e) => {
        eat = false;
        if (this.grab < 0) return;
        stop(e);
        eat = e.button === 0;
        this.take('Mouse' + e.button);
      },
      true,
    );
    addEventListener(
      'click',
      (e) => {
        if (eat) {
          eat = false;
          stop(e);
        }
      },
      true,
    );
    addEventListener(
      'keydown',
      (e) => {
        if (this.grab < 0) return;
        stop(e);
        if (!e.repeat) this.take(same(e.code));
      },
      true,
    );
    this.draw();
  }
  get noW() {
    return this.codes.includes('KeyW');
  }
  name(i) {
    if (touch.on) return this.actions[i]; // the button on the screen has the same name
    return NAMES[this.codes[i]] || String(i + 1);
  }
  of(code) {
    return /^Digit[1-9]$/.test(code)
      ? +code[5] <= this.def.length
        ? +code[5] - 1
        : -1
      : this.codes.indexOf(same(code));
  }
  on(i) {
    return this.keys.has('Digit' + (i + 1)) || (!!this.codes[i] && this.keys.has(this.codes[i]));
  }
  save(note) {
    try {
      localStorage.setItem(this.store, JSON.stringify(this.codes));
    } catch {
      /* fine */
    }
    this.keys.clear();
    this.draw(note);
    this.changed?.();
  }
  close() {
    this.grab = -1;
    this.draw();
  }
  take(c) {
    if (c === 'Escape') return this.close();
    if (c === 'Backspace') c = '';
    else if (!(c in NAMES))
      return this.draw(
        'That one can not be used. Pick left, right or middle click, Space, Shift, or Q W E R T F G Z X C V.',
      );
    const i = this.grab,
      j = c ? this.codes.indexOf(c) : -1;
    if (j >= 0) this.codes[j] = this.codes[i];
    this.codes[i] = c;
    this.grab = -1;
    this.save(j >= 0 && j !== i ? `${this.actions[j]} had that button, so they swapped.` : '');
  }
  draw(note) {
    this.list.innerHTML = this.actions
      .map(
        (a, i) =>
          `<div><b>${a}</b><kbd>${i + 1}</kbd><button class="${this.button}${this.grab === i ? ' on' : ''}" data-bind="${i}">${this.grab === i ? 'Press a button' : NAMES[this.codes[i]] || 'None'}</button></div>`,
      )
      .join('');
    this.note.textContent =
      note ||
      (this.grab >= 0
        ? 'Press the button you want. Backspace leaves it empty, Esc cancels.'
        : this.noW
          ? 'W has its own job now, so walk with the arrow keys.'
          : `Click a button to change it. ${this.def.length === 1 ? 'The number 1 always works' : `The numbers 1 to ${this.def.length} always work`}.`);
    // <span data-btn="0"> anywhere on the page shows the chosen button; data-num adds the number
    document.querySelectorAll('[data-btn]').forEach((e) => {
      const i = +e.dataset.btn;
      e.textContent = 'num' in e.dataset && this.codes[i] ? `${i + 1} / ${NAMES[this.codes[i]]}` : this.name(i);
    });
    document.querySelectorAll('[data-walk]').forEach((e) => (e.textContent = this.noW ? 'Arrow keys' : 'W A S D'));
  }
}
