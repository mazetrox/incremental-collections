// All pictures are drawn here by code, pixel by pixel, once at the start.
import { rng, TILE, FW, FH, FIELDS } from './core.js';
export const mk = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  // the pictures are tiny, so the processor draws them faster than a missing or slow graphics card
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingEnabled = false;
  if (f) f(x, c);
  return c;
};
const B = (x, c, a, b, w = 1, h = 1) => {
  x.fillStyle = c;
  x.fillRect(a | 0, b | 0, w, h);
};
const LINE = '#3a1a24';
// a thin dark line around everything that was drawn
function outline(c, color = LINE) {
  const x = c.getContext('2d'),
    { width: w, height: h } = c,
    d = x.getImageData(0, 0, w, h).data,
    on = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d[(i + j * w) * 4 + 3] > 0;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) B(x, color, i, j);
  return c;
}
const flip = (c) =>
  mk(c.width, c.height, (x) => {
    x.translate(c.width, 0);
    x.scale(-1, 1);
    x.drawImage(c, 0, 0);
  });
// every walker: four steps for each direction
const walker = (draw) => {
  const four = (side) => [0, 1, 2, 3].map((f) => draw(side, f)),
    right = four('right');
  return { down: four('down'), up: four('up'), right, left: right.map(flip) };
};

// ---------- the heroes ----------
// sword: straw hat, red shirt, blue dungarees. bow: long red hair, green band and tunic, a quiver on the back
export const HW = 20,
  HH = 28;
const SKIN = ['#ffd0a0', '#e8a070'],
  HAT = ['#ffe48a', '#f0bc4c', '#c78530'],
  BOOT = ['#8a4c28', '#5c2e1c'],
  LOOK = {
    sword: {
      HAIR: ['#7a3d20', '#552516'],
      SHIRT: ['#e8483c', '#b02c38'],
      BLUE: ['#4a78d0', '#345098', '#263a74'],
    },
    bow: {
      HAIR: ['#e0692c', '#a83c24', '#ff9a4c'],
      SHIRT: ['#f6e6c4', '#d0b088'],
      BLUE: ['#3fa65a', '#2a7a4a', '#5c3a2c'],
      BAND: ['#3fa65a', '#2a7a4a'],
    },
  };
const person = ({ HAIR, SHIRT, BLUE, BAND }) =>
  walker((side, f) =>
    outline(
      mk(HW, HH, (x) => {
        const up = f % 2,
          y = up ? 0 : 1,
          l = f === 1 ? 2 : 0,
          r = f === 3 ? 2 : 0;
        if (side === 'right') {
          const a = f === 1 ? 2 : f === 3 ? -2 : 0;
          // legs
          B(x, BLUE[2], 8 - a, 20, 4, 4);
          B(x, BOOT[1], 8 - a, 24, 5, 2);
          B(x, BLUE[1], 8 + a, 20, 4, 4);
          B(x, BOOT[0], 8 + a, 24, 5, 2);
          // body
          B(x, SHIRT[0], 7, y + 14, 6, 3);
          B(x, BLUE[0], 7, y + 16, 6, 5);
          B(x, BLUE[1], 7, y + 16, 2, 5);
          B(x, SHIRT[1], 8 + a, y + 15, 3, 3);
          B(x, SKIN[0], 8 + a, y + 18, 3, 2);
          // head
          B(x, SKIN[0], 6, y + 7, 9, 7);
          B(x, SKIN[1], 7, y + 13, 8, 1);
          B(x, HAIR[0], 5, y + 7, 5, 6);
          B(x, HAIR[1], 5, y + 10, 2, 4);
          B(x, SKIN[1], 9, y + 10, 2, 2);
          B(x, '#2b1a30', 12, y + 9, 1, 3);
          B(x, '#f09078', 11, y + 12, 2, 1);
          if (BAND) {
            // quiver, long hair and the green band
            B(x, '#8a4c28', 4, y + 14, 3, 6);
            B(x, '#fff', 3, y + 12, 1, 2);
            B(x, '#e8483c', 5, y + 12, 1, 2);
            B(x, HAIR[0], 5, y + 2, 9, 6);
            B(x, HAIR[0], 6, y + 1, 7, 1);
            B(x, HAIR[2], 8, y + 2, 4, 1);
            B(x, HAIR[0], 3, y + 5, 5, 9);
            B(x, HAIR[1], 3, y + 11, 3, 6);
            B(x, HAIR[1], 6, y + 11, 2, 2);
            B(x, BAND[0], 5, y + 5, 10, 2);
            B(x, BAND[1], 5, y + 6, 4, 1);
            return;
          }
          // hat
          B(x, HAT[1], 2, y + 6, 15, 2);
          B(x, HAT[0], 4, y + 6, 12, 1);
          B(x, HAT[1], 5, y + 1, 9, 5);
          B(x, HAT[0], 7, y + 1, 6, 3);
          B(x, SHIRT[0], 5, y + 4, 9, 2);
          return;
        }
        const back = side === 'up';
        // legs
        B(x, BLUE[1], 6, 20 - l, 4, 4);
        B(x, BOOT[0], 6, 24 - l, 4, 2);
        B(x, BLUE[2], 10, 20 - r, 4, 4);
        B(x, BOOT[1], 10, 24 - r, 4, 2);
        // arms
        B(x, SHIRT[0], 4, y + 14, 2, 3);
        B(x, SKIN[0], 4, y + 17 - l, 2, 3);
        B(x, SHIRT[1], 14, y + 14, 2, 3);
        B(x, SKIN[1], 14, y + 17 - r, 2, 3);
        // body
        B(x, SHIRT[0], 6, y + 14, 8, 3);
        B(x, BLUE[0], 6, y + 16, 8, 5);
        B(x, BLUE[1], 12, y + 16, 2, 5);
        B(x, BLUE[0], 7, y + 14, 1, 2);
        B(x, BLUE[0], 12, y + 14, 1, 2);
        if (!back) {
          B(x, HAT[0], 7, y + 16);
          B(x, HAT[0], 12, y + 16);
          B(x, BLUE[1], 9, y + 18, 2, 2);
        }
        // head
        B(x, back ? HAIR[0] : SKIN[0], 5, y + 7, 10, 7);
        if (back) B(x, HAIR[1], 5, y + 11, 10, 3);
        else {
          B(x, SKIN[1], 5, y + 13, 10, 1);
          B(x, HAIR[0], 4, y + 7, 2, 5);
          B(x, HAIR[1], 14, y + 7, 2, 5);
          B(x, HAIR[0], 6, y + 7, 5, 1);
          B(x, '#2b1a30', 7, y + 9, 1, 3);
          B(x, '#2b1a30', 12, y + 9, 1, 3);
          B(x, '#f09078', 6, y + 12, 2, 1);
          B(x, '#f09078', 12, y + 12, 2, 1);
          B(x, '#a85040', 9, y + 12, 2, 1);
        }
        if (BAND) {
          B(x, HAIR[0], 5, y + 2, 10, 6);
          B(x, HAIR[0], 6, y + 1, 8, 1);
          B(x, HAIR[2], 7, y + 2, 4, 1);
          if (back) {
            // the hair falls over the back, next to the quiver
            B(x, HAIR[0], 4, y + 5, 12, 9);
            B(x, HAIR[1], 13, y + 6, 3, 8);
            B(x, HAIR[1], 6, y + 14, 6, 3);
            B(x, '#8a4c28', 11, y + 13, 4, 7);
            B(x, '#fff', 11, y + 11, 1, 2);
            B(x, '#e8483c', 13, y + 11, 1, 2);
          } else {
            B(x, HAIR[0], 3, y + 5, 3, 11);
            B(x, HAIR[1], 14, y + 5, 3, 11);
            B(x, HAIR[0], 6, y + 7, 3, 1);
            B(x, HAIR[0], 12, y + 7, 2, 1);
          }
          B(x, BAND[0], 4, y + 5, 12, 2);
          B(x, BAND[1], 12, y + 5, 4, 2);
          return;
        }
        // hat
        B(x, HAT[1], 1, y + 6, 18, 2);
        B(x, HAT[0], 3, y + 6, 13, 1);
        B(x, HAT[1], 5, y + 1, 10, 5);
        B(x, HAT[0], 6, y + 1, 6, 3);
        B(x, HAT[2], 13, y + 2, 2, 3);
        B(x, SHIRT[0], 5, y + 4, 10, 2);
        B(x, SHIRT[1], 12, y + 4, 3, 2);
      }),
    ),
  );

export const heroes = { sword: person(LOOK.sword), bow: person(LOOK.bow) };

// ---------- the goblin: big ears, big grin, arms out for a hug ----------
export const GOW = 24,
  GOH = 24;
const goblinIn = ([a, b, c], cloth, hug) =>
  walker((side, f) =>
    outline(
      mk(GOW, GOH, (x) => {
        const y = f % 2 ? 1 : 2,
          l = f === 1 ? 2 : 0,
          r = f === 3 ? 2 : 0,
          s = side === 'right',
          back = side === 'up';
        // legs
        B(x, b, 8 + (s ? l - r : 0), 19 - (s ? 0 : l), 3, 3);
        B(x, c, 13 - (s ? l - r : 0), 19 - (s ? 0 : r), 3, 3);
        // body
        B(x, a, 8, y + 12, 8, 6);
        B(x, b, 13, y + 12, 3, 6);
        B(x, cloth[0], 7, y + 15, 10, 3);
        B(x, cloth[1], 12, y + 15, 5, 3);
        B(x, cloth[0], 9, y + 18, 3, 1);
        // ears
        if (!s) {
          B(x, a, 1, y + 4, 4, 3);
          B(x, a, 3, y + 6, 3, 3);
          B(x, '#e88a80', 3, y + 5, 2, 2);
          B(x, b, 19, y + 4, 4, 3);
          B(x, b, 18, y + 6, 3, 3);
          B(x, '#c86468', 19, y + 5, 2, 2);
        } else {
          B(x, b, 1, y + 3, 5, 3);
          B(x, b, 3, y + 5, 4, 3);
          B(x, '#c86468', 3, y + 4, 3, 2);
        }
        // head
        B(x, a, 6, y + 2, 12, 9);
        B(x, a, 5, y + 4, 14, 6);
        B(x, b, 15, y + 3, 3, 8);
        B(x, b, 6, y + 10, 12, 2);
        B(x, '#d8f088', 8, y + 2, 5, 1);
        B(x, c, 11, y, 2, 2);
        if (!back) {
          const o = s ? 3 : 0;
          // eyes
          if (!s) B(x, '#fff3a0', 7, y + 5, 4, 3);
          B(x, '#fff3a0', 13 + (s ? 1 : 0), y + 5, 4, 3);
          if (!s) B(x, '#40122c', 9, y + 6, 2, 2);
          B(x, '#40122c', s ? 16 : 13, y + 6, 2, 2);
          // nose and grin
          B(x, c, 11 + (s ? 7 : 0), y + 7, 2, 2);
          B(x, '#5c1830', 9 + o, y + 9, 6, 2);
          B(x, '#fff', 10 + o, y + 9);
          B(x, '#fff', 13 + o, y + 9);
        }
        // arms
        if (s) {
          const h = hug ? 10 : 12 + (f % 2);
          B(x, b, 12, y + h + 1, 7, 2);
          B(x, a, 13, y + h + 3 - (hug ? 0 : 1), hug ? 9 : 7, 2);
          B(x, '#d8f088', hug ? 20 : 18, y + h + 3 - (hug ? 0 : 1), 2, 2);
        } else if (hug) {
          B(x, a, 4, y + 11, 4, 2);
          B(x, a, 2, y + 9, 3, 3);
          B(x, b, 16, y + 11, 4, 2);
          B(x, b, 19, y + 9, 3, 3);
        } else {
          B(x, a, 5, y + 12 - (f === 1 ? 1 : 0), 3, 4);
          B(x, b, 16, y + 12 - (f === 3 ? 1 : 0), 3, 4);
        }
      }),
      '#1f2a20',
    ),
  );
const looks = [
  [
    ['#8ad04a', '#4f9a3c', '#2f6a34'],
    ['#a8643c', '#74402c'],
  ],
  [
    ['#a8d058', '#6c9a34', '#43692c'],
    ['#8a5a9c', '#5c3a70'],
  ],
  [
    ['#62c070', '#2f8a5c', '#1f5c48'],
    ['#c8843c', '#8c5428'],
  ],
];
// purple ones come late and need more than one hit
looks.push([
  ['#a08ad8', '#6c56a8', '#443474'],
  ['#5c5868', '#3c3848'],
]);
export const goblins = looks.map(([skin, cloth]) => ({
  walk: goblinIn(skin, cloth, false),
  hug: goblinIn(skin, cloth, true),
}));

// ---------- the boss: the same goblin, twice as big and red ----------
// makes a picture twice as big and rounds the steps, so it does not look like blocks
const double = (c) => {
  const { width: w, height: h } = c,
    d = new Uint32Array(c.getContext('2d').getImageData(0, 0, w, h).data.buffer),
    at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : d[i + j * w]);
  return mk(w * 2, h * 2, (x) => {
    const im = x.createImageData(w * 2, h * 2),
      o = new Uint32Array(im.data.buffer);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const p = at(i, j),
          up = at(i, j - 1),
          down = at(i, j + 1),
          left = at(i - 1, j),
          right = at(i + 1, j),
          k = i * 2 + j * 2 * w * 2;
        o[k] = left === up && left !== down && up !== right ? up : p;
        o[k + 1] = up === right && up !== left && right !== down ? right : p;
        o[k + w * 2] = down === left && down !== right && left !== up ? left : p;
        o[k + w * 2 + 1] = right === down && right !== up && down !== left ? down : p;
      }
    x.putImageData(im, 0, 0);
  });
};
// the same three times as big, for the purple giant
const triple = (c) => {
  const { width: w, height: h } = c,
    d = new Uint32Array(c.getContext('2d').getImageData(0, 0, w, h).data.buffer),
    at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : d[i + j * w]);
  return mk(w * 3, h * 3, (x) => {
    const im = x.createImageData(w * 3, h * 3),
      o = new Uint32Array(im.data.buffer);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const p = at(i, j),
          [up, down, left, right] = [at(i, j - 1), at(i, j + 1), at(i - 1, j), at(i + 1, j)],
          [ul, ur, dl, dr] = [at(i - 1, j - 1), at(i + 1, j - 1), at(i - 1, j + 1), at(i + 1, j + 1)],
          a = left === up && left !== down && up !== right,
          b = up === right && up !== left && right !== down,
          e = down === left && down !== right && left !== up,
          f = right === down && right !== up && down !== left,
          put = (m, n, v) => (o[i * 3 + m + (j * 3 + n) * w * 3] = v);
        put(0, 0, a ? up : p);
        put(1, 0, (a && p !== ur) || (b && p !== ul) ? up : p);
        put(2, 0, b ? right : p);
        put(0, 1, (a && p !== dl) || (e && p !== ul) ? left : p);
        put(1, 1, p);
        put(2, 1, (b && p !== dr) || (f && p !== ur) ? right : p);
        put(0, 2, e ? left : p);
        put(1, 2, (e && p !== dr) || (f && p !== dl) ? down : p);
        put(2, 2, f ? down : p);
      }
    x.putImageData(im, 0, 0);
  });
};
const all = (o, fn) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.map(fn)]));
const white = (c) =>
  mk(c.width, c.height, (x) => {
    x.drawImage(c, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    B(x, 'rgba(255,255,255,.75)', 0, 0, c.width, c.height);
  });
const bossOf = (skin, cloth, bigger) => {
  const walk = all(goblinIn(skin, cloth, false), bigger);
  return { walk, hug: all(goblinIn(skin, cloth, true), bigger), hurt: all(walk, white) };
};
export const boss = {
  red: bossOf(['#f0583c', '#b82c34', '#78182c'], ['#5c4048', '#3c2834'], double),
  purple: bossOf(['#b04ce0', '#7a2cb0', '#481a78'], ['#e8b83c', '#a8742c'], triple),
};
export const axe = outline(
  mk(20, 20, (x) => {
    for (let i = 0; i < 13; i++) B(x, i % 4 ? '#a8602f' : '#c8844a', 4 + i, 16 - i, 2, 2);
    B(x, '#86a0c4', 9, 3, 6, 8);
    B(x, '#c4d8ec', 7, 2, 5, 6);
    B(x, '#c4d8ec', 6, 4, 3, 6);
    B(x, '#f4fbff', 5, 4, 2, 7);
    B(x, '#f4fbff', 7, 2, 4, 2);
    B(x, '#a8602f', 13, 6, 3, 2);
  }),
);

// ---------- small things ----------
export const sword = outline(
  mk(30, 9, (x) => {
    B(x, '#7a4428', 1, 3, 6, 3);
    B(x, '#ffd45c', 1, 3, 1, 3);
    B(x, '#ffd45c', 7, 1, 2, 7);
    B(x, '#c88a2c', 8, 1, 1, 7);
    B(x, '#f4fbff', 9, 3, 18, 1);
    B(x, '#c4d8ec', 9, 4, 19, 1);
    B(x, '#86a0c4', 9, 5, 18, 1);
  }),
);
// the bow points to the right; f 1: the string is pulled
export const bow = [0, 1].map((f) =>
  outline(
    mk(16, 25, (x) => {
      const q = f ? 3 : 8;
      for (let j = 2; j < 23; j++) {
        const k = 1 - Math.abs(j - 12) / 10;
        B(x, '#fff6dc', 8 - (8 - q) * k, j);
        B(x, j < 12 ? '#c8844a' : '#94552f', 8 + 5 * Math.sqrt(Math.max(0, k)), j, 2, 1);
      }
      B(x, '#5c341f', 12, 10, 3, 5);
    }),
  ),
);
export const arrow = outline(
  mk(19, 7, (x) => {
    B(x, '#c8844a', 3, 3, 11, 1);
    B(x, '#f4fbff', 13, 2, 2, 3);
    B(x, '#f4fbff', 15, 3, 2, 1);
    B(x, '#e8483c', 2, 2, 3, 1);
    B(x, '#e8483c', 2, 4, 3, 1);
    B(x, '#fff', 3, 3, 2, 1);
  }),
);
const HEART = ['.XX...XX.', 'XXXX.XXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'];
const heartOf = (a, b, shine) =>
  outline(
    mk(13, 12, (x) => {
      HEART.forEach((row, j) =>
        [...row].forEach((q, i) => {
          if (q === 'X') B(x, j > 4 || i > 6 ? b : a, i + 2, j + 2);
        }),
      );
      B(x, shine, 4, 3, 2, 1);
      B(x, shine, 3, 4, 1, 2);
    }),
  );
export const heart = heartOf('#f43c48', '#bc2440', '#ffc0b8'),
  heartGrey = heartOf('#8c8890', '#6c6872', '#aaa6ae');
// two frames, so the gems twinkle
export const gem = [0, 1].map((f) =>
  outline(
    mk(9, 11, (x) => {
      B(x, '#2f8fe0', 3, 1, 3, 9);
      B(x, '#2f8fe0', 2, 3, 5, 5);
      B(x, '#1c5cb0', 5, 4, 2, 4);
      B(x, '#1c5cb0', 4, 8, 2, 2);
      B(x, '#8fe0ff', 3, 2, 2, 4);
      B(x, '#fff', f ? 4 : 3, f ? 4 : 2, 1, 2);
    }),
    '#1a2450',
  ),
);
// the pictures on the upgrade cards
const icon = (draw) => outline(mk(20, 20, draw));
const arc = (x, c, r, from, to, w = 2) => {
  for (let a = from; a < to; a += 0.05) B(x, c, 10 + Math.cos(a) * r, 10 + Math.sin(a) * r, w, w);
};
const steel = (x, a, b, n) => {
  for (let i = 0; i < n; i++) {
    B(x, '#c4d8ec', a + i, b - i, 2, 2);
    B(x, '#f4fbff', a + i, b - i);
  }
  for (let i = -2; i < 3; i++) B(x, '#ffd45c', a + i, b + i, 2, 2);
  B(x, '#7a4428', a - 2, b + 1, 2, 2);
  B(x, '#7a4428', a - 3, b + 2, 2, 2);
};
const turned = (c, a, x, y) => (q) => {
  q.translate(x, y);
  q.rotate(a);
  q.drawImage(c, -c.width / 2, -c.height / 2);
};
// these skills look different for the archer
export const bowIcons = {
  fast: mk(26, 20, (x) => {
    x.drawImage(arrow, 7, 7);
    for (const [i, j, w] of [
      [3, 4, 9],
      [0, 10, 6],
      [3, 16, 9],
    ])
      B(x, '#fff', i, j, w, 1);
  }),
  reach: mk(20, 26, (x) => {
    x.drawImage(bow[1], 2, 0);
    x.drawImage(arrow, 1, 9);
  }),
  wide: mk(22, 22, (x) => {
    for (const [a, b] of [
      [-0.5, 5],
      [0, 11],
      [0.5, 17],
    ]) {
      x.save();
      turned(arrow, a, 11, b)(x);
      x.restore();
    }
  }),
};
export const icons = {
  reach: icon((x) => steel(x, 5, 13, 12)),
  fast: icon((x) => {
    steel(x, 9, 12, 8);
    for (const [a, b, w] of [
      [1, 4, 8],
      [2, 8, 6],
      [1, 12, 4],
    ])
      B(x, '#fff', a, b, w, 1);
  }),
  wide: icon((x) => {
    arc(x, '#9ccdf4', 7, -2.6, 1.6, 2);
    arc(x, '#fff', 8, -1.6, 1.6, 1);
    B(x, '#ffd45c', 8, 9, 4, 4);
  }),
  boots: icon((x) => {
    B(x, '#a8602f', 5, 3, 6, 11);
    B(x, '#c8844a', 5, 3, 3, 11);
    B(x, '#a8602f', 5, 11, 11, 4);
    B(x, '#ffd996', 4, 2, 8, 3);
    B(x, '#5c2e1c', 4, 15, 13, 2);
  }),
  magnet: icon((x) => {
    arc(x, '#e8483c', 5, 0, 3.2, 4);
    B(x, '#e8483c', 5, 5, 4, 6);
    B(x, '#b02c38', 15, 5, 4, 6);
    B(x, '#f4fbff', 5, 2, 4, 4);
    B(x, '#c4d8ec', 15, 2, 4, 4);
  }),
  heart: icon((x) => {
    x.drawImage(heart, 3, 4);
    B(x, '#fff', 14, 2, 2, 6);
    B(x, '#fff', 12, 4, 6, 2);
  }),
  tough: icon((x) => {
    B(x, '#e8483c', 5, 4, 10, 13);
    B(x, '#e8483c', 2, 4, 16, 5);
    B(x, '#b02c38', 12, 4, 3, 13);
    B(x, '#b02c38', 15, 6, 3, 3);
    B(x, '#ffd0a0', 8, 3, 4, 3);
    B(x, '#ffd45c', 9, 8, 1, 1);
    B(x, '#ffd45c', 9, 12, 1, 1);
  }),
};
const scarecrow = outline(
  mk(28, 40, (x) => {
    B(x, '#7a4a2a', 13, 14, 3, 24);
    B(x, '#7a4a2a', 3, 18, 22, 2);
    B(x, '#4a70b4', 8, 17, 12, 12);
    B(x, '#345090', 16, 17, 4, 12);
    B(x, '#4a70b4', 5, 17, 18, 4);
    B(x, '#d8543c', 11, 22, 3, 3);
    B(x, '#f0cc60', 2, 17, 3, 4);
    B(x, '#f0cc60', 23, 17, 3, 4);
    for (let i = 0; i < 5; i++) B(x, '#f0cc60', 8 + i * 2.6, 29, 1, 2 + (i % 2));
    B(x, '#ecc890', 9, 8, 10, 9);
    B(x, '#c89860', 16, 8, 3, 9);
    B(x, LINE, 11, 11, 2, 2);
    B(x, LINE, 15, 11, 2, 2);
    B(x, LINE, 11, 14, 6, 1);
    B(x, '#8a5a30', 5, 7, 18, 2);
    B(x, '#a87038', 9, 2, 10, 5);
    B(x, '#c84838', 9, 5, 10, 2);
  }),
);
const torch = [0, 1, 2].map((f) =>
  outline(
    mk(12, 28, (x) => {
      B(x, '#8a5430', 5, 11, 3, 15);
      B(x, '#5c341f', 7, 11, 1, 15);
      B(x, '#c88a48', 4, 11, 5, 2);
      B(x, '#f07828', 4, 5, 5, 6);
      B(x, '#f07828', 5 + (f === 1 ? 1 : 0), 3 - (f === 2 ? 1 : 0), 2, 4);
      B(x, '#ffd850', 5, 7, 3, 4);
      B(x, '#fff6c0', 6, 8 + (f % 2), 1, 2);
    }),
  ),
);
export const prop = { scarecrow: [scarecrow], torch };

// ---------- crops ----------
const cabbage = (r) =>
  outline(
    mk(18, 18, (x) => {
      const G = ['#2f7a3c', '#4fa648', '#8ed060'];
      for (const [i, j] of [
        [3, 3],
        [10, 3],
        [2, 9],
        [11, 9],
        [6, 11],
        [6, 2],
      ]) {
        B(x, G[0], i, j, 5, 5);
        B(x, G[1], i, j, 4, 4);
        B(x, G[2], i + r() * 2 + 1, j, 1, 3);
      }
      B(x, '#6a2a78', 6, 6, 7, 6);
      B(x, '#a044a8', 6, 6, 5, 5);
      B(x, '#d880d0', 7, 7, 2, 2);
      B(x, '#6a2a78', 9, 9, 3, 1);
    }),
    '#1c4030',
  );
const corn = (r) =>
  outline(
    mk(18, 30, (x) => {
      B(x, '#3f8a3c', 8, 5, 2, 23);
      for (let j = 0; j < 5; j++) {
        const y = 8 + j * 4 + ((r() * 2) | 0),
          s = j % 2 ? 1 : -1;
        for (let i = 0; i < 6; i++)
          B(x, i < 3 ? '#6cc04c' : '#3f8a3c', 8 + s * (i + 1), y - 3 + ((i * i) / 9) * 2, 2, 2);
      }
      B(x, '#ffd84c', 10, 12, 3, 6);
      B(x, '#e09c2c', 12, 13, 1, 5);
      B(x, '#f0cc70', 7, 2, 1, 4);
      B(x, '#f0cc70', 9, 1, 1, 5);
      B(x, '#f0cc70', 11, 3, 1, 3);
    }),
    '#1c4030',
  );
const tomato = (r) =>
  outline(
    mk(18, 24, (x) => {
      B(x, '#b07840', 8, 3, 2, 19);
      for (let i = 0; i < 9; i++) {
        const a = 2 + r() * 9,
          b = 4 + r() * 12;
        B(x, '#2f7a3c', a, b, 5, 4);
        B(x, '#5cb04c', a, b, 4, 2);
      }
      for (let i = 0; i < 3; i++) {
        const a = 3 + i * 4,
          b = 8 + ((r() * 8) | 0);
        B(x, '#e8402c', a, b, 3, 3);
        B(x, '#ffa080', a, b);
      }
    }),
    '#1c4030',
  );
const CROPS = { cabbage, corn, tomato };

// ---------- the farm ----------
const noise = (seed) => {
  const r = rng(seed),
    G = Array.from({ length: 4096 }, r),
    g = (a, b) => G[(a & 63) + (b & 63) * 64],
    s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = s(x - i),
      v = s(y - j);
    return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
  };
};
const tree = (seed) =>
  outline(
    mk(60, 72, (x) => {
      const r = rng(seed);
      B(x, '#7a4628', 26, 46, 9, 22);
      B(x, '#54301f', 32, 46, 3, 22);
      B(x, '#7a4628', 23, 65, 15, 3);
      const G = ['#1f5a34', '#2f7c3c', '#4ca044', '#84c850'];
      for (let k = 0; k < 4; k++)
        for (let i = 0; i < 26; i++) {
          const a = r() * 6.283,
            d = Math.sqrt(r()),
            q = 9 - k * 2,
            cx = 30 + Math.cos(a) * 20 * d - k * 1.5,
            cy = 27 + Math.sin(a) * 17 * d - k * 3;
          B(x, G[k], cx - q / 2, cy - q / 2 + 1, q, q - 2);
          B(x, G[k], cx - q / 2 + 1, cy - q / 2, q - 2, q);
        }
    }),
    '#173a2c',
  );
function fence(x, y) {
  B(x, 'rgba(70,30,20,.3)', 0, y + 17, FW, 3);
  for (const j of [4, 10]) {
    B(x, LINE, 0, y + j - 1, FW, 5);
    B(x, '#b8743c', 0, y + j, FW, 3);
    B(x, '#e0a058', 0, y + j, FW, 1);
  }
  for (let i = 2; i < FW; i += 10) {
    B(x, LINE, i - 1, y, 7, 18);
    B(x, LINE, i, y - 1, 5, 1);
    B(x, '#c8844a', i, y, 5, 17);
    B(x, '#ecb068', i, y, 2, 16);
    B(x, '#94552f', i + 4, y + 1, 1, 16);
  }
}
function cabin(x, a, b) {
  const w = 130,
    h = 66;
  B(x, 'rgba(60,30,20,.35)', a + 3, b + h, w, 5);
  B(x, LINE, a - 1, b + 24, w + 2, h - 23);
  for (let j = 0; j < 6; j++) {
    B(x, '#b06a38', a, b + 25 + j * 7, w, 6);
    B(x, '#d48c4c', a, b + 25 + j * 7, w, 2);
    B(x, '#7c4426', a, b + 31 + j * 7, w, 1);
  }
  // roof
  B(x, LINE, a - 9, b - 1, w + 18, 28);
  for (let j = 0; j < 4; j++)
    for (let i = -1; i < 19; i++) {
      const q = a - 8 + i * 8 + (j % 2) * 4,
        l = Math.max(a - 8, q),
        e = Math.min(a + w + 8, q + 7);
      if (e <= l) continue;
      B(x, ['#d8603c', '#c44c38', '#cc5438'][(i + j * 2 + 9) % 3], l, b + j * 6.5, e - l, 6);
      B(x, '#f08850', l, b + j * 6.5, e - l, 1);
    }
  // door
  B(x, LINE, a + 53, b + 34, 24, 33);
  B(x, '#7a4426', a + 55, b + 36, 20, 31);
  B(x, '#96582f', a + 57, b + 38, 7, 27);
  B(x, '#96582f', a + 66, b + 38, 7, 27);
  B(x, '#ffd45c', a + 71, b + 51, 2, 3);
  // windows with a warm light
  for (const q of [16, 92]) {
    B(x, LINE, a + q, b + 34, 22, 19);
    B(x, '#ecb068', a + q + 1, b + 35, 20, 17);
    B(x, '#ffe07c', a + q + 3, b + 37, 16, 13);
    B(x, '#fff6c8', a + q + 4, b + 38, 5, 4);
    B(x, '#ecb068', a + q + 10, b + 37, 2, 13);
    B(x, '#ecb068', a + q + 3, b + 43, 16, 1);
  }
}
export function farm() {
  return mk(FW, FH, (x) => {
    const n = noise(7),
      r = rng(21),
      im = x.createImageData(FW, FH),
      d = im.data,
      hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
      SAND = ['#eab054', '#e2a448', '#f2be66'].map(hex),
      GRASS = ['#68ac3c', '#5a9c38', '#80c048'].map(hex),
      EDGE = hex('#3f7a34');
    const green = (i, j) => {
      const v = n(i / 70, j / 60) * 0.7 + n(i / 17 + 9, j / 17) * 0.22 + n(i / 4, j / 4 + 5) * 0.08,
        side = Math.max(0, 1 - Math.min(i, FW - i, j - 50, FH - j) / 60);
      return v + side * 0.25 > 0.57;
    };
    for (let j = 0; j < FH; j++)
      for (let i = 0; i < FW; i++) {
        const g = green(i, j),
          w = n(i / 5 + 30, j / 3),
          set = g ? GRASS : SAND,
          c = g && !green(i, j + 2) ? EDGE : set[w > 0.7 ? 2 : w < 0.3 ? 1 : 0],
          k = (i + j * FW) * 4;
        d[k] = c[0];
        d[k + 1] = c[1];
        d[k + 2] = c[2];
        d[k + 3] = 255;
      }
    x.putImageData(im, 0, 0);
    // tufts, flowers and pebbles
    for (let k = 0; k < 1500; k++) {
      const i = (r() * FW) | 0,
        j = (r() * FH) | 0;
      if (green(i, j)) {
        const c = r() < 0.5 ? '#94d455' : '#428634';
        B(x, c, i, j, 1, 3);
        B(x, c, i + 2, j - 1, 1, 4);
        B(x, c, i + 4, j, 1, 3);
        if (r() < 0.07) {
          const f = ['#fff2f0', '#f880a0', '#ffe054'][(r() * 3) | 0];
          B(x, f, i - 1, j - 2, 3, 1);
          B(x, f, i, j - 3, 1, 3);
        }
      } else if (r() < 0.3) {
        B(x, '#b8782e', i, j + 1, 3, 1);
        B(x, r() < 0.3 ? '#d8d0c0' : '#c88c3c', i, j, 3, 1);
      }
    }
    // tilled fields
    for (const f of FIELDS) {
      const X = f.x * TILE,
        Y = f.y * TILE,
        w = f.w * TILE,
        h = f.h * TILE;
      B(x, '#b8742e', X - 3, Y - 2, w + 6, h + 5);
      B(x, '#6a3420', X - 1, Y - 1, w + 2, h + 2);
      for (let j = 0; j < f.h; j++)
        for (let i = 0; i < f.w; i++) {
          const a = X + i * TILE,
            b = Y + j * TILE;
          B(x, '#8c4a28', a, b, 16, 16);
          B(x, '#a45c30', a + 1, b + 1, 14, 3);
          B(x, '#743a22', a + 1, b + 12, 14, 3);
          for (let k = 0; k < 4; k++) B(x, r() < 0.5 ? '#a45c30' : '#743a22', a + 2 + r() * 11, b + 5 + r() * 5, 2, 1);
        }
      for (let j = 0; j < f.h; j++)
        for (let i = 0; i < f.w; i++) {
          if (i === Math.floor(f.w / 2) || r() < 0.06) continue;
          const c = CROPS[f.crop](r);
          B(x, 'rgba(50,20,20,.35)', X + i * TILE + 2, Y + j * TILE + 12, 12, 3);
          x.drawImage(c, X + i * TILE - 1, Y + j * TILE + 15 - c.height);
        }
    }
    // the forest behind the fence, the cabin and both fences
    B(x, '#2f6a34', 0, 0, FW, 34);
    for (let i = 0; i < 24; i++) x.drawImage(tree(i + 3), i * 36 - 26, -30 + ((i * 7) % 3) * 5);
    fence(x, 58);
    cabin(x, 25 * TILE - 65, 8);
    fence(x, FH - 22);
  });
}
