// Touch controls shared by the games: a stick under the left thumb, looking around and buttons under the right one.
// The buttons send the same key presses as a keyboard, so a game needs no second set of rules for phones.
const coarse = matchMedia('(pointer: coarse)');
// on: is the player using a touch screen. x, y: where the stick points, 1 long or 0
// fit: how small the menus and texts are drawn. A place on the screen divided by it is a place in them
export const touch = { on: coarse.matches && navigator.maxTouchPoints > 0, x: 0, y: 0, fit: 1 };
const root = document.documentElement;
root.classList.toggle('touch', touch.on);

const css = `
:root{--u:1px;--fit:1}
html.touch body>:not(canvas,#t-area,#t-pads,#t-turn){zoom:var(--fit);--u:calc(1px/var(--fit))}
html.touch,html.touch body{overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%}
html.touch textarea,html.touch input{-webkit-user-select:auto;user-select:auto}
html.touch button,html.touch a,html.touch label{touch-action:manipulation}
p.only-touch{margin-top:16px}
html.touch #binds,html.touch #bnote,html.touch #breset,html.touch #cards kbd,html:not(.touch) .only-touch,html.touch .no-touch{display:none!important}
/* nothing smaller than a fingertip, and no text too small to read */
html.touch :is(button,summary,input[type=range]){min-height:calc(var(--u)*30)}
html.touch .mus small{font-size:max(14px,calc(var(--u)*10))}
#t-area{position:fixed;inset:0;touch-action:none}
#t-pads{position:fixed;inset:0;z-index:6;pointer-events:none;font:700 calc(var(--u)*14)/1 Bahnschrift,"Roboto Condensed","Segoe UI",sans-serif;color:#fff}
#t-pads[hidden],#t-area[hidden],#t-turn[hidden]{display:none}
#t-pads button{position:absolute;pointer-events:auto;touch-action:none;margin:0;padding:0;border:calc(var(--u)*2) solid #ffffffa0;border-radius:50%;background:#10161a90;color:#fff;font:inherit;text-shadow:0 1px 2px #000}
#t-pads button.down{background:#ffffff70;transform:scale(.94)}
#t-pads .t-menu{position:absolute;display:flex;gap:calc(var(--u)*8)}
#t-pads .t-menu button{position:static;border-radius:calc(var(--u)*6);height:calc(var(--u)*34);min-width:calc(var(--u)*44);padding:0 calc(var(--u)*10);font-size:calc(var(--u)*13)}
#t-stick{position:absolute;width:calc(var(--u)*100);height:calc(var(--u)*100);margin:calc(var(--u)*-50) 0 0 calc(var(--u)*-50);border-radius:50%;border:calc(var(--u)*2) solid #ffffff70;background:#10161a50}
#t-stick.run{border-color:#7dff9b}
#t-stick.rest{opacity:.5}
#t-stick i{position:absolute;left:50%;top:50%;width:calc(var(--u)*44);height:calc(var(--u)*44);margin:calc(var(--u)*-22) 0 0 calc(var(--u)*-22);border-radius:50%;background:#ffffffb0}
#t-turn{position:fixed;inset:0;z-index:2000;display:grid;place-content:center;justify-items:center;gap:calc(var(--u)*16);padding:calc(var(--u)*24);text-align:center;background:#14191c;color:#fff;font:700 calc(var(--u)*22)/1.25 Bahnschrift,"Roboto Condensed","Segoe UI",sans-serif}
#t-turn svg{width:calc(var(--u)*96)}
#t-turn button{font:inherit;font-size:calc(var(--u)*17);color:#14191c;background:#fff;border:0;padding:calc(var(--u)*13) calc(var(--u)*22)}`;
const style = document.createElement('style');
style.textContent = css;
document.head.append(style);

const wide = matchMedia('(orientation: landscape)');
// Phones show everything but the picture smaller, so that menus made for computers fit. Tablets are big enough as they are.
// This is done with zoom, because phones forget the size in the viewport tag when a page fills the whole screen.
function fit(height, width) {
  // the keyboard of the phone makes the window low, and that is not a reason to shrink
  if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
  touch.fit = small() ? Math.min(1, wide.matches ? innerHeight / height : innerWidth / width) : 1;
  root.style.setProperty('--fit', touch.fit);
}
// For pages without a stick, such as a menu: only the size and the styles
export const small = () => touch.on && Math.min(screen.width, screen.height) < 600;

const send = (type, code) =>
  dispatchEvent(
    new KeyboardEvent(type, { code, key: code.replace(/^(Digit|Key)/, ''), bubbles: true, cancelable: true }),
  );

// A finger on the element works like the left mouse button. For things that are dragged, when(): is it on now
export function touchAsMouse(el, when) {
  const pass = (type, t) =>
    el.dispatchEvent(new MouseEvent(type, { clientX: t.clientX, clientY: t.clientY, button: 0, bubbles: true }));
  let id = null;
  el.addEventListener(
    'touchstart',
    (e) => {
      if (!when() || id !== null) return;
      e.preventDefault();
      const t = e.changedTouches[0];
      id = t.identifier;
      pass('mousemove', t);
      pass('mousedown', t);
    },
    { passive: false },
  );
  const find = (e) => [...e.changedTouches].find((t) => t.identifier === id);
  el.addEventListener(
    'touchmove',
    (e) => {
      const t = find(e);
      if (!t) return;
      e.preventDefault();
      pass('mousemove', t);
    },
    { passive: false },
  );
  for (const type of ['touchend', 'touchcancel'])
    el.addEventListener(
      type,
      (e) => {
        const t = find(e);
        if (!t) return;
        e.preventDefault();
        id = null;
        pass('mouseup', t);
      },
      { passive: false },
    );
}

// o.canvas: the picture. The touch area goes right on top of it, under everything else
// o.playing(): show the controls now?  o.stick(): and use the stick and the area? (always, if left out)
// o.buttons: [{ name, code }] in the order of importance, or [{ el, code }] for something that is already on the screen
// o.menu: [{ name, code }] small buttons, o.menuAt: where, as CSS
// o.run: key that is down while the stick is pushed far out
// o.look(dx, dy): a finger moved on the right side, in pixels of the phone
// o.point(x, y, down): a finger is on the right side, for games where one points at things
// o.lift: how much higher the stick and the buttons sit, when the game has something at the bottom of the screen
// o.height, o.width: how many pixels of a computer screen a phone has room for, sideways and upright
// o.changed(): the player started or stopped using touch
export function touchControls(o) {
  const area = document.createElement('div'),
    pads = document.createElement('div'),
    turn = document.createElement('div');
  area.id = 't-area';
  pads.id = 't-pads';
  turn.id = 't-turn';
  area.hidden = pads.hidden = turn.hidden = true;
  o.canvas.after(area);
  document.body.append(pads, turn);

  // ---------- buttons ----------
  const own = [],
    held = new Map(), // finger: { code, el, x, y } or { stick } or { look }
    SLOTS = [
      [18, 22, 68],
      [94, 14, 54],
      [80, 76, 54],
      [18, 98, 54],
      [156, 18, 50],
    ],
    at = (e) => ({ x: e.clientX, y: e.clientY });
  // the finger belongs to this element until it is lifted
  const grab = (el, id) => {
    try {
      el.setPointerCapture(id);
    } catch {
      /* it was lifted already */
    }
  };
  function letGo(id) {
    const f = held.get(id);
    if (!f) return;
    held.delete(id);
    f.el?.classList.remove('down');
    if (f.code) send('keyup', f.code);
    if (f.stick) rest();
    if (f.look) o.point?.(f.x, f.y, false);
  }
  function hold(el, code, looks) {
    el.addEventListener('pointerdown', (e) => {
      if (!touch.on) return;
      e.preventDefault();
      e.stopPropagation();
      grab(el, e.pointerId);
      el.classList.add('down');
      held.set(e.pointerId, { el, code, looks, ...at(e) });
      send('keydown', code);
    });
    el.addEventListener('touchstart', (e) => e.cancelable && touch.on && e.preventDefault(), { passive: false });
  }
  (o.buttons || []).forEach((b, i) => {
    let { el } = b;
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.tabIndex = -1;
      el.textContent = b.name;
      const [right, bottom, size] = SLOTS[i],
        u = (n) => `calc(var(--u)*${n})`;
      Object.assign(el.style, { right: u(right), bottom: u(bottom + (o.lift || 0)), width: u(size), height: u(size) });
      if (b.name.length > 7) el.style.fontSize = u(11);
      pads.append(el);
      own.push(el);
    }
    hold(el, b.code, !!o.look);
  });
  if (o.menu) {
    const box = document.createElement('div');
    box.className = 't-menu';
    box.style.cssText = o.menuAt;
    for (const b of o.menu) {
      const el = document.createElement('button');
      el.type = 'button';
      el.tabIndex = -1;
      el.textContent = b.name;
      el.addEventListener('click', () => {
        send('keydown', b.code);
        send('keyup', b.code);
      });
      box.append(el);
    }
    pads.append(box);
  }

  // ---------- stick and looking ----------
  const stick = document.createElement('div');
  stick.id = 't-stick';
  stick.innerHTML = '<i></i>';
  pads.append(stick);
  let running = false;
  function run(v) {
    if (v === running) return;
    running = v;
    stick.classList.toggle('run', v);
    if (o.run) send(v ? 'keydown' : 'keyup', o.run);
  }
  function rest() {
    touch.x = touch.y = 0;
    run(false);
    stick.className = 'rest';
    stick.style.cssText = `left:calc(var(--u)*80);bottom:calc(var(--u)*${70 + (o.lift || 0)})`;
    stick.firstChild.style.transform = '';
  }
  rest();
  area.addEventListener('pointerdown', (e) => {
    if (!touch.on) return;
    e.preventDefault();
    grab(area, e.pointerId);
    const p = at(e),
      free = ![...held.values()].some((f) => f.stick);
    if (free && (p.x < innerWidth * 0.45 || (!o.look && !o.point))) {
      held.set(e.pointerId, { stick: true, ...p });
      stick.className = '';
      stick.style.cssText = `left:${p.x}px;top:${p.y}px`;
    } else {
      held.set(e.pointerId, { look: true, ...p });
      o.point?.(p.x, p.y, true);
    }
  });
  area.addEventListener('touchstart', (e) => e.cancelable && touch.on && e.preventDefault(), { passive: false });
  addEventListener('pointermove', (e) => {
    const f = held.get(e.pointerId);
    if (!f) return;
    const p = at(e),
      dx = p.x - f.x,
      dy = p.y - f.y;
    if (f.stick) {
      const d = Math.hypot(dx, dy),
        k = Math.min(1, 46 / (d || 1));
      touch.x = d > 9 ? dx / d : 0;
      touch.y = d > 9 ? dy / d : 0;
      stick.firstChild.style.transform = `translate(${dx * k}px,${dy * k}px)`;
      if (o.run) run(d > (running ? 54 : 66));
      return;
    }
    if (f.look || f.looks) {
      if (o.look) {
        o.look(dx, dy);
        Object.assign(f, p);
      } else if (f.look) {
        Object.assign(f, p);
        o.point?.(p.x, p.y, true);
      }
    }
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => letGo(e.pointerId));
  addEventListener('blur', () => [...held.keys()].forEach(letGo));

  // ---------- turning the phone, and the whole screen ----------
  turn.innerHTML =
    '<svg viewBox="0 0 96 64" fill="none" stroke="#fff" stroke-width="4" aria-hidden="true"><rect x="4" y="12" width="88" height="44" rx="7"/><path d="M83 28v12"/></svg><div>Turn your phone sideways</div><button type="button">Play like this</button>';
  let fine = false,
    asked = false;
  async function whole() {
    asked = true;
    try {
      await root.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    } catch {
      /* iPhones do not allow this, and the game works without it */
    }
  }
  turn.lastChild.onclick = () => {
    fine = true;
    check();
    if (!asked) whole();
  };
  addEventListener('click', (e) => {
    // pressing Play is the moment when the browser allows the whole screen
    if (!turn.contains(e.target) && small() && !asked) setTimeout(() => o.playing() && whole(), 0);
  });

  function check() {
    const playing = touch.on && o.playing(),
      sticks = playing && (!o.stick || o.stick()),
      ask = small() && !wide.matches && !fine;
    if (ask && turn.hidden && playing) send('keydown', 'Escape');
    turn.hidden = !ask;
    if (area.hidden === sticks || pads.hidden === playing) {
      [...held.keys()].forEach(letGo);
      area.hidden = !sticks;
      pads.hidden = !playing;
      stick.hidden = !sticks;
      stick.style.display = sticks ? '' : 'none';
      own.forEach((el) => (el.style.display = sticks ? '' : 'none'));
    }
  }
  const resize = () => {
    const was = touch.fit;
    fit(o.height || 520, o.width || 600);
    check();
    // the game may have measured the window with the old size
    if (was !== touch.fit) dispatchEvent(new Event('resize'));
  };
  addEventListener('resize', resize);
  resize();
  setInterval(check, 100);

  function set(v) {
    touch.on = v;
    root.classList.toggle('touch', v);
    resize();
    o.changed?.();
  }
  // a laptop with a touch screen changes over when the player does
  addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch' && !touch.on) set(true);
      else if (e.pointerType === 'mouse' && touch.on && !coarse.matches) set(false);
    },
    true,
  );
}
