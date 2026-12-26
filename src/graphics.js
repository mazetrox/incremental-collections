// Graphics setting shared by the 3D games: Low, Medium, High. Goes to Low by itself when a game runs slowly.
import { small } from './touch.js';
const KEY = 'maze-graphics',
  LEVELS = {
    low: ['Low', 'Fastest, no shadows'],
    medium: ['Medium', 'Simple shadows'],
    high: ['High', 'Everything on'],
  },
  STEPS = [0.7, 0.5, 0.36];
const all = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
// Is the browser drawing with the processor because it has no graphics card to use?
let soft;
export function noCard() {
  if (soft !== undefined) return soft;
  try {
    const c = document.createElement('canvas').getContext('webgl2'),
      e = c.getExtension('WEBGL_debug_renderer_info'),
      n = String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER));
    soft = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(n);
    c.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    soft = false;
  }
  return soft;
}
// A drop is remembered until the tab is closed, so the next visit gets a new chance
const dropped = (game) => {
  try {
    return sessionStorage.getItem(KEY + game) === '1';
  } catch {
    return false;
  }
};
export const startLevel = (game) => {
  const v = all()[game];
  return v in LEVELS ? v : noCard() || dropped(game) ? 'low' : small() ? 'medium' : 'high';
};
// The first frames are always uneven, so the middle one of many is what counts
export function slowWatch({ limit = 40, need = 3000, few = 5, rest = 1500 } = {}) {
  let list = [],
    sum = 0,
    quiet = rest;
  return {
    rest(ms = rest) {
      list = [];
      sum = 0;
      quiet = ms;
    },
    add(ms) {
      if (ms > 8000) {
        this.rest();
        return false;
      }
      if (quiet > 0) {
        quiet -= ms;
        return false;
      }
      list.push(ms);
      sum += ms;
      if (sum < need || list.length < few) return false;
      const m = [...list].sort((a, b) => a - b)[list.length >> 1];
      list = [];
      sum = 0;
      return m > limit;
    },
  };
}
// What an object gives up on Low: userData.few = how many copies to draw, userData.grid = points along one side of a ground mesh, which gets every second point
function trim(m, low) {
  const d = m.userData;
  if (d.few !== undefined) {
    d.full ??= m.count;
    m.count = low ? d.few : d.full;
  }
  if (d.grid) {
    if (!d.fine) {
      const n = d.grid,
        ix = [];
      d.fine = m.geometry.index;
      for (let j = 0; j < n - 2; j += 2)
        for (let i = 0; i < n - 2; i += 2) {
          const a = j * n + i,
            b = a + 2 * n;
          ix.push(a, b, a + 2, a + 2, b, b + 2);
        }
      d.rough = new d.fine.constructor(new Uint32Array(ix), 1);
    }
    m.geometry.setIndex(low ? d.rough : d.fine);
  }
}
// o: game, el, button, renderer, sun, scene, sky, size() called after each change, apply(level) for things only that game has
export function graphics(o) {
  let level = startLevel(o.game),
    step = noCard() ? 1 : 0,
    own = all()[o.game] in LEVELS;
  const watch = slowWatch(),
    $ = (q) => o.el.querySelector(q);
  const ratio = () =>
    level === 'high'
      ? Math.min(devicePixelRatio, 1.5)
      : level === 'medium'
        ? Math.min(devicePixelRatio, 1)
        : Math.min(devicePixelRatio, STEPS[step] * Math.min(1, 1500 / innerWidth));
  const put = () => {
    const low = level === 'low',
      q = level === 'high' ? 2048 : 1024,
      s = o.sun.shadow;
    o.sun.castShadow = !low;
    if (s.mapSize.x !== q) {
      s.mapSize.set(q, q);
      s.map?.dispose();
      s.map = null;
      s.mapPass?.dispose();
      s.mapPass = null;
    }
    o.renderer.setPixelRatio(ratio());
    o.scene.traverse((m) => {
      trim(m, low);
      for (const t of [m.material].flat())
        if (t?.userData.plain && !!t.defines.PLAIN !== low) {
          if (low) t.defines.PLAIN = 1;
          else delete t.defines.PLAIN;
          t.needsUpdate = true;
        }
    });
    if (o.sky) {
      o.sky.visible = !(low && step);
      o.scene.background = o.sky.visible ? null : o.scene.fog.color;
    }
    o.apply?.(level);
    o.size?.();
    watch.rest();
    draw();
  };
  const draw = () => {
    o.el.querySelectorAll('[data-gfx]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.gfx === level));
    $('p').textContent = noCard()
      ? 'Your browser is not using the graphics card, so 3D is slow. Turn on graphics acceleration in the browser settings.'
      : own
        ? 'You picked this. It stays as it is.'
        : 'Goes to Low by itself if the game runs slowly.';
  };
  o.el.innerHTML = `<div class="mus">${Object.entries(LEVELS)
    .map(
      ([id, [n, t]]) =>
        `<button type="button" class="${o.button || ''}" data-gfx="${id}"><b>${n}</b><small>${t}</small></button>`,
    )
    .join('')}</div><p></p>`;
  o.el.querySelectorAll('[data-gfx]').forEach(
    (b) =>
      (b.onclick = () => {
        level = b.dataset.gfx;
        own = true;
        try {
          localStorage.setItem(KEY, JSON.stringify({ ...all(), [o.game]: level }));
        } catch {
          /* fine */
        }
        note('');
        put();
      }),
  );
  let box, timer;
  function note(text) {
    clearTimeout(timer);
    if (!text) {
      box?.remove();
      box = null;
      return;
    }
    if (!box) {
      box = document.createElement('div');
      box.id = 'gfxnote';
      box.setAttribute('role', 'status');
      box.style.cssText =
        'position:fixed;z-index:50;left:50%;bottom:120px;transform:translateX(-50%);width:max-content;max-width:min(560px,90vw);background:#14191c;color:#fff;padding:12px 20px;font:700 18px/1.35 Bahnschrift,"DIN Alternate","Segoe UI",sans-serif;text-align:center;pointer-events:none';
      document.body.append(box);
    }
    box.textContent = text;
    timer = setTimeout(() => note(''), 12000);
  }
  let last = 0;
  const tick = (t) => {
    requestAnimationFrame(tick);
    const ms = t - last;
    last = t;
    if (document.hidden || !watch.add(ms)) return;
    if (level !== 'low') {
      if (own) return;
      level = 'low';
      try {
        sessionStorage.setItem(KEY + o.game, '1');
      } catch {
        /* fine */
      }
      note('The game ran slowly, so graphics are now Low. You can change it in Settings.');
      put();
    } else if (step < STEPS.length - 1) {
      step++;
      put();
    }
  };
  document.addEventListener('visibilitychange', () => watch.rest());
  addEventListener('resize', () => {
    if (level === 'low') o.renderer.setPixelRatio(ratio());
    watch.rest();
  });
  window.__gfxo = o;
  window.__gfx = () => ({ level, step, own, ratio: o.renderer.getPixelRatio(), noCard: noCard() });
  put();
  if (noCard())
    note(
      'Your browser is not using the graphics card. Turn on graphics acceleration in the browser settings to make this fast.',
    );
  requestAnimationFrame((t) => {
    last = t;
    tick(t);
  });
}
