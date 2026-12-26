// All pictures are drawn here by code, pixel by pixel, once at the start.
import { rng, TILE } from './core.js';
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
// staff: tall green hat with a gold buckle, orange beard, green coat. daggers: long black hair, red band, purple clothes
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
      QUIVER: true,
    },
    staff: {
      HAIR: ['#f08a34', '#c05c20'],
      SHIRT: ['#4cb050', '#2f7c40'],
      BLUE: ['#3c9a48', '#2a7038', '#1f5430'],
      TALL: ['#5cc458', '#38943f', '#22602f'],
    },
    daggers: {
      HAIR: ['#3c3050', '#261c38', '#6a5688'],
      SHIRT: ['#8a54c0', '#613890'],
      BLUE: ['#54407c', '#3c2c5c', '#2c2044'],
      BAND: ['#e8483c', '#b02c38'],
    },
  };
// the leprechaun's hat: tall, with a dark band and a gold buckle
const tallHat = (x, [a, b, c], y) => {
  B(x, b, 1, y + 6, 18, 2);
  B(x, a, 3, y + 6, 13, 1);
  B(x, b, 5, y - 1, 10, 7);
  B(x, a, 5, y - 1, 6, 5);
  B(x, c, 13, y - 1, 2, 5);
  B(x, '#2b2a30', 5, y + 4, 10, 2);
  B(x, '#ffd45c', 8, y + 3, 4, 3);
  B(x, '#2b2a30', 9, y + 4, 2, 1);
};
const person = ({ HAIR, SHIRT, BLUE, BAND, QUIVER, TALL }) =>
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
            if (QUIVER) {
              B(x, '#8a4c28', 4, y + 14, 3, 6);
              B(x, '#fff', 3, y + 12, 1, 2);
              B(x, '#e8483c', 5, y + 12, 1, 2);
            }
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
          if (TALL) {
            B(x, HAIR[0], 9, y + 12, 6, 5);
            B(x, HAIR[1], 9, y + 15, 4, 3);
            B(x, SKIN[1], 12, y + 12, 2, 1);
            return tallHat(x, TALL, y);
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
            if (QUIVER) {
              B(x, '#8a4c28', 11, y + 13, 4, 7);
              B(x, '#fff', 11, y + 11, 1, 2);
              B(x, '#e8483c', 13, y + 11, 1, 2);
            }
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
        if (TALL) {
          if (!back) {
            // a long beard
            B(x, HAIR[0], 5, y + 11, 10, 4);
            B(x, HAIR[0], 7, y + 15, 6, 3);
            B(x, HAIR[1], 12, y + 12, 3, 3);
            B(x, HAIR[1], 9, y + 18, 3, 1);
            B(x, '#a85040', 9, y + 12, 2, 1);
          }
          return tallHat(x, TALL, y);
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

// Nightshade is no person: a dark flower with a face, leaves for arms and roots for feet
const LEAF = ['#6cc04c', '#3c8c40', '#28643a'],
  PETAL = ['#a05cd8', '#7038a8', '#4c2478', '#d09cf4'];
const nightshade = walker((side, f) =>
  outline(
    mk(HW, HH, (x) => {
      const y = f % 2 ? 0 : 1,
        a = f === 1 ? 2 : f === 3 ? -2 : 0,
        l = f === 1 ? 2 : 0,
        r = f === 3 ? 2 : 0;
      // roots
      if (side === 'right') {
        B(x, LEAF[2], 7 - a, 21, 3, 5);
        B(x, LEAF[1], 10 + a, 21, 3, 5);
        B(x, LEAF[1], 11 + a, 25, 3, 1);
      } else {
        B(x, LEAF[1], 6, 21, 3, 5 - l);
        B(x, LEAF[2], 11, 21, 3, 5 - r);
        B(x, LEAF[1], 5, 25 - l, 3, 1);
        B(x, LEAF[2], 12, 25 - r, 3, 1);
      }
      // body and leaf arms
      B(x, LEAF[0], 7, y + 14, 6, 8);
      B(x, LEAF[1], side === 'right' ? 7 : 11, y + 14, 2, 8);
      B(x, LEAF[2], 7, y + 20, 6, 1);
      if (side === 'right') {
        B(x, LEAF[1], 8 + a, y + 15, 5, 3);
        B(x, LEAF[0], 10 + a, y + 16, 5, 2);
      } else {
        B(x, LEAF[0], 2, y + 15 - l, 5, 3);
        B(x, LEAF[1], 1, y + 16 - l, 3, 3);
        B(x, LEAF[1], 13, y + 15 - r, 5, 3);
        B(x, LEAF[2], 16, y + 16 - r, 3, 3);
      }
      // petals
      for (const [i, j, c] of [
        [8, 0, 0],
        [3, 2, 0],
        [13, 2, 1],
        [1, 7, 1],
        [15, 7, 2],
        [3, 11, 1],
        [13, 11, 2],
      ])
        B(x, PETAL[c], i, y + j, 4, 4);
      B(x, PETAL[0], 5, y + 3, 10, 10);
      B(x, PETAL[1], 4, y + 5, 12, 7);
      B(x, PETAL[3], 8, y, 2, 2);
      B(x, PETAL[3], 4, y + 3, 2, 1);
      if (side === 'up') {
        B(x, PETAL[2], 7, y + 6, 6, 5);
        B(x, LEAF[1], 9, y + 8, 2, 7);
        return;
      }
      // the face: glowing eyes and a poison mouth
      const s = side === 'right' ? 2 : 0;
      B(x, '#33194f', 6 + s, y + 5, 8, 7);
      B(x, '#e4ff70', 7 + s, y + 7, 2, 2);
      B(x, '#e4ff70', 11 + s, y + 7, 2, 2);
      B(x, '#b4f03c', 8 + s, y + 10, 4, 1);
      B(x, '#b4f03c', 11 + s, y + 11, 1, 2);
    }),
  ),
);
export const heroes = {
  ...Object.fromEntries(Object.entries(LOOK).map(([k, v]) => [k, person(v)])),
  plant: nightshade,
};
// Nightshade's little helper: two steps, and one with the mouth open
export const sprout = [0, 1, 2].map((f) =>
  outline(
    mk(20, 20, (x) => {
      const y = f === 1 ? 1 : 0;
      B(x, '#3c8c40', 5 + y, 16, 3, 2);
      B(x, '#28643a', 11 - y, 16, 3, 2);
      B(x, '#6cc04c', 8, 11 + y, 3, 6 - y);
      B(x, '#3c8c40', 3, 13, 5, 2);
      B(x, '#3c8c40', 11, 13, 4, 2);
      // the head
      B(x, '#84d85c', 4, 3 + y, 11, 8);
      B(x, '#84d85c', 5, 2 + y, 9, 10);
      B(x, '#4ca044', 4, 8 + y, 10, 3);
      B(x, '#c8f48c', 6, 3 + y, 4, 2);
      B(x, '#2b1a30', 10, 4 + y, 2, 3);
      B(x, '#e4483c', 2, 1 + y, 3, 3);
      B(x, '#4ca044', 4, 1 + y, 3, 2);
      if (f === 2) {
        B(x, '#5a1c34', 11, 5, 7, 6);
        B(x, '#84d85c', 11, 3, 7, 2);
        B(x, '#4ca044', 11, 11, 6, 2);
        for (const i of [12, 14, 16]) {
          B(x, '#fff', i, 5, 1, 2);
          B(x, '#fff', i, 9, 1, 2);
        }
      } else B(x, '#2b1a30', 11, 8 + y, 4, 1);
    }),
  ),
);
// a drop of poison
export const drop = outline(
  mk(13, 11, (x) => {
    B(x, '#8a3cc0', 2, 3, 8, 5);
    B(x, '#8a3cc0', 3, 2, 6, 7);
    B(x, '#b4f03c', 5, 4, 5, 3);
    B(x, '#fff', 4, 3, 2, 1);
  }),
  '#33194f',
);
// the strange grass: only a little different from the grass around it
export const grass = [0, 1].map((f) =>
  outline(
    mk(16, 13, (x) => {
      const s = f;
      B(x, '#2f8c6c', 4, 5, 2, 7);
      B(x, '#2f8c6c', 7, 3, 2, 9);
      B(x, '#46b088', 10, 5, 2, 7);
      B(x, '#46b088', 2 + s, 3, 2, 4);
      B(x, '#7cdcb0', 7 + s, 1, 2, 4);
      B(x, '#7cdcb0', 11 + s, 3, 2, 3);
      B(x, '#a05cd8', 5, 7, 2, 2);
      B(x, '#a05cd8', 9, 9, 2, 2);
    }),
    '#1c4a3c',
  ),
);

// ---------- the goblin: big ears, big grin, arms out for a hug ----------
export const GOW = 24,
  GOH = 24;
const goblinIn = ([a, b, c], cloth, hug, pot) =>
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
        if (pot) {
          // a cooking pot, upside down, with a handle on each side
          B(x, '#5c6c88', 4, y + 3, 16, 2);
          B(x, '#8ca0bc', 5, y - 1, 14, 5);
          B(x, '#8ca0bc', 7, y - 2, 10, 1);
          B(x, '#d0dcec', 7, y - 1, 4, 3);
          B(x, '#5c6c88', 16, y - 1, 3, 5);
          B(x, '#5c6c88', 2, y, 2, 2);
          B(x, '#5c6c88', 20, y, 2, 2);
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
// yellow ones are rare and very fast
looks.push([
  ['#ffe04a', '#e0a020', '#9a5c14'],
  ['#d8483c', '#98283a'],
]);
// a pot on the head: takes more hits
looks.push([['#8cb860', '#5c8040', '#3c5830'], ['#4c6890', '#34486c'], true]);
// blue ones throw tomatoes
looks.push([
  ['#64c8dc', '#3488b0', '#1f5478'],
  ['#e8402c', '#a82430'],
]);
export const goblins = looks.map(([skin, cloth, pot]) => ({
  walk: goblinIn(skin, cloth, false, pot),
  hug: goblinIn(skin, cloth, true, pot),
}));

// ---------- the pale copies a dodge leaves behind ----------
export const ghosts = Object.fromEntries(
  Object.entries(heroes).map(([who, sides]) => [
    who,
    Object.fromEntries(
      Object.entries(sides).map(([k, v]) => [
        k,
        v.map((c) =>
          mk(c.width, c.height, (x) => {
            x.drawImage(c, 0, 0);
            x.globalCompositeOperation = 'source-atop';
            B(x, 'rgba(200,236,255,.7)', 0, 0, c.width, c.height);
          }),
        ),
      ]),
    ),
  ]),
);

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
// ---------- the troll: grey and green, with tusks, a fur and very big fists ----------
const trollIn = (pose) =>
  walker((side, f) =>
    outline(
      mk(38, 38, (x) => {
        const [a, b, c, hi] = ['#7f9a78', '#58735c', '#3a4f44', '#a8c090'],
          y = f % 2 ? 1 : 2,
          s = side === 'right',
          back = side === 'up',
          l = f === 1 ? 2 : 0,
          r = f === 3 ? 2 : 0,
          up = pose === 'lift',
          loud = pose === 'growl';
        // legs, short and wide
        B(x, b, 11 + (s ? l - r : 0), 31 - (s ? 0 : l), 6, 5);
        B(x, c, 21 - (s ? l - r : 0), 31 - (s ? 0 : r), 6, 5);
        B(x, hi, 11 + (s ? l - r : 0), 35 - (s ? 0 : l), 2, 1);
        // the arm behind
        if (s) {
          B(x, b, 9, y + 15, 5, 10);
          B(x, c, 8, y + 23, 7, 6);
        }
        // body with a fur over the shoulder
        B(x, a, 9, y + 13, 20, 16);
        B(x, a, 8, y + 16, 22, 11);
        B(x, b, 23, y + 14, 6, 15);
        B(x, hi, 11, y + 20, 8, 6);
        B(x, '#7a4a30', 8, y + 24, 22, 7);
        B(x, '#54301f', 20, y + 24, 10, 7);
        for (let i = 0; i < 6; i++) B(x, '#7a4a30', 8 + i * 4, y + 31, 2, 1);
        B(x, '#a8703c', 9, y + 24, 20, 1);
        // head: low between the shoulders
        const h = loud ? y - 1 : y + 1;
        B(x, a, 10, h + 3, 18, 13);
        B(x, a, 12, h + 1, 14, 3);
        B(x, b, 23, h + 3, 5, 13);
        B(x, hi, 13, h + 2, 8, 1);
        // ears
        if (!s) {
          B(x, a, 6, h + 6, 5, 4);
          B(x, b, 27, h + 6, 5, 4);
          B(x, '#c86468', 7, h + 7, 3, 2);
          B(x, '#a04c58', 28, h + 7, 3, 2);
        } else {
          B(x, b, 9, h + 6, 5, 4);
          B(x, '#a04c58', 10, h + 7, 3, 2);
        }
        // wild hair
        for (let i = 0; i < 5; i++) B(x, i % 2 ? '#8c3c28' : '#b8502c', 12 + i * 3, h - 1 - (i % 2), 3, 4);
        if (back) B(x, '#8c3c28', 12, h + 2, 14, 7);
        else {
          const o = s ? 5 : 0;
          // angry eyes under a heavy brow
          B(x, '#ffe054', 13 + o, h + 7, 4, 2);
          B(x, '#ffe054', 21 + (s ? 3 : 0), h + 7, 4, 2);
          B(x, '#a81828', 15 + o, h + 7, 2, 2);
          B(x, '#a81828', 21 + (s ? 5 : 0), h + 7, 2, 2);
          B(x, c, 12 + o, h + 5, 6, 2);
          B(x, c, 20 + (s ? 3 : 0), h + 5, 6, 2);
          B(x, c, 17 + o, h + 6, 4, 2);
          // nose, mouth and tusks
          B(x, b, 17 + o, h + 9, 4, 3);
          B(x, '#401428', 13 + o, h + 12, s ? 10 : 12, loud ? 7 : 3);
          if (loud) B(x, '#c84058', 15 + o, h + 16, s ? 6 : 8, 2);
          B(x, '#fff6d8', 13 + o, h + (loud ? 11 : 9), 2, 4);
          B(x, '#fff6d8', (s ? 21 : 23) + (s ? o - 4 : 0), h + (loud ? 11 : 9), 2, 4);
        }
        // arms and fists
        const fist = (i, j) => {
          B(x, a, i, j, 8, 7);
          B(x, hi, i + 1, j, 5, 1);
          B(x, c, i + 1, j + 5, 1, 2);
          B(x, c, i + 3, j + 5, 1, 2);
          B(x, c, i + 5, j + 5, 1, 2);
        };
        if (up) {
          B(x, a, s ? 24 : 3, y + 5, 5, 12);
          fist(s ? 25 : 1, y - 1);
          if (!s) {
            B(x, b, 30, y + 5, 5, 12);
            fist(29, y - 1);
          }
        } else if (s) {
          B(x, a, 17, y + 16, 6, 9);
          fist(17 + (f % 2) * 2, y + 23);
        } else {
          B(x, a, 4, y + 15, 6, 10);
          fist(2, y + 23 - (f === 1 ? 2 : 0));
          B(x, b, 28, y + 15, 6, 10);
          fist(28, y + 23 - (f === 3 ? 2 : 0));
        }
      }),
      '#1c2624',
    ),
  );
const troll = (() => {
  const walk = all(trollIn('walk'), double);
  return { walk, lift: all(trollIn('lift'), double), growl: all(trollIn('growl'), double), hurt: all(walk, white) };
})();
export const boss = {
  troll,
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
export const fork = outline(
  mk(34, 13, (x) => {
    B(x, '#c08048', 1, 6, 21, 1);
    B(x, '#8a5430', 1, 7, 21, 1);
    B(x, '#5c341f', 1, 6, 2, 2);
    B(x, '#86a0c4', 21, 2, 2, 9);
    for (const j of [2, 6, 10]) {
      B(x, '#f4fbff', 22, j, 10, 1);
      if (j < 10) B(x, '#86a0c4', 22, j + 1, 8, 1);
    }
    B(x, '#c4d8ec', 19, 6, 3, 2);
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
// the staff points to the right, with a leafy top
export const staff = outline(
  mk(34, 13, (x) => {
    B(x, '#8a5430', 1, 6, 24, 2);
    B(x, '#c08048', 1, 6, 24, 1);
    B(x, '#5c341f', 8, 7, 3, 1);
    B(x, '#2f7c3c', 22, 3, 9, 7);
    B(x, '#2f7c3c', 24, 2, 5, 9);
    B(x, '#4ca044', 23, 3, 7, 5);
    B(x, '#84c850', 25, 3, 4, 3);
    B(x, '#ffe054', 26, 6, 2, 2);
  }),
);
export const dagger = outline(
  mk(19, 9, (x) => {
    B(x, '#5c3870', 1, 3, 4, 3);
    B(x, '#ffd45c', 1, 3, 1, 3);
    B(x, '#ffd45c', 5, 1, 2, 7);
    B(x, '#f4fbff', 7, 3, 9, 1);
    B(x, '#c4d8ec', 7, 4, 10, 1);
    B(x, '#86a0c4', 7, 5, 8, 1);
  }),
);
// a ball of leaves, it turns while it flies
export const leaves = outline(
  mk(20, 20, (x) => {
    const r = rng(8);
    B(x, '#2f7c3c', 5, 5, 10, 10);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 12.6,
        d = 3 + (i % 3) * 1.8;
      B(
        x,
        ['#2f7c3c', '#4ca044', '#84c850', '#c8dc58'][i % 4],
        9 + Math.cos(a) * d,
        9 + Math.sin(a) * d,
        3 + r() * 1.5,
        2,
      );
    }
    B(x, '#e8f8a0', 9, 9, 2, 2);
  }),
  '#173a2c',
);
export const tomatoBall = outline(
  mk(11, 11, (x) => {
    B(x, '#e8402c', 2, 3, 7, 5);
    B(x, '#e8402c', 3, 2, 5, 7);
    B(x, '#b02430', 6, 6, 3, 2);
    B(x, '#ffa080', 3, 3, 2, 2);
    B(x, '#4fa648', 4, 1, 3, 2);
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
const turned = (c, a, x, y) => (q) => {
  q.translate(x, y);
  q.rotate(a);
  q.drawImage(c, -c.width / 2, -c.height / 2);
};
// these skills look different for the other weapons
const lines = (x) => {
  for (const [i, j, w] of [
    [0, 4, 8],
    [0, 10, 5],
    [0, 16, 8],
  ])
    B(x, '#fff', i, j, w, 1);
};
const bowIcons = {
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
const staffIcons = {
  fast: mk(26, 20, (x) => {
    x.drawImage(leaves, 6, 0);
    lines(x);
  }),
  reach: mk(26, 26, (x) => {
    for (let a = 0; a < 6.28; a += 0.45)
      B(x, a % 0.9 < 0.45 ? '#84c850' : '#4ca044', 12 + Math.cos(a) * 11, 12 + Math.sin(a) * 11, 3, 2);
    x.drawImage(leaves, 3, 3);
  }),
};
const daggerIcons = {
  fast: mk(26, 20, (x) => {
    x.drawImage(dagger, 7, 6);
    lines(x);
  }),
  reach: mk(28, 13, (x) => x.drawImage(dagger, 0, 0, 28, 13)),
  wide: mk(20, 24, (x) => {
    for (const j of [0, 8, 16]) x.drawImage(dagger, j === 8 ? 1 : 0, j);
  }),
};
const swordIcons = {
  reach: mk(26, 26, turned(fork, -Math.PI / 4, 13, 13)),
  fast: mk(34, 20, (x) => {
    x.drawImage(fork, 7, 4, 27, 11);
    lines(x);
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
  dodge: icon((x) => {
    // wind lines and two arrows
    for (const [a, b, w] of [
      [1, 5, 7],
      [2, 10, 5],
      [1, 15, 7],
    ])
      B(x, '#fff', a, b, w, 1);
    for (const q of [6, 12])
      for (let i = 0; i < 6; i++) {
        B(x, q === 6 ? '#8fe0ff' : '#2f8fe0', q + i - 1, 4 + i, 3, 1);
        B(x, q === 6 ? '#8fe0ff' : '#2f8fe0', q + i - 1, 15 - i, 3, 1);
      }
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
const pool = (x, a, b, r) => {
  for (let j = -r; j <= r; j++) {
    const w = Math.sqrt(r * r - j * j);
    B(x, '#8a3cc0', a - w, b + j * 0.6, Math.round(w * 2), 1);
  }
  B(x, '#b4f03c', a - r / 2, b - 1, 2, 2);
  B(x, '#b4f03c', a + r / 3, b + 1, 2, 1);
};
const plantIcons = {
  fast: mk(26, 20, (x) => {
    x.drawImage(drop, 9, 5);
    lines(x);
  }),
  reach: outline(
    mk(26, 20, (x) => pool(x, 13, 10, 11)),
    '#33194f',
  ),
  wide: outline(
    mk(22, 24, (x) => {
      pool(x, 11, 17, 8);
      x.drawImage(drop, 4, 0);
    }),
    '#33194f',
  ),
};
// the pictures for the upgrade cards of every hero
export const icons = {
  sword: swordIcons,
  bow: { ...swordIcons, ...bowIcons },
  staff: { ...swordIcons, ...staffIcons },
  daggers: { ...swordIcons, ...daggerIcons },
  plant: { ...swordIcons, ...plantIcons },
};
// the Farmer's plant: a sprout, a bud, a flower, and the flower while it shoots
export const plant = [0, 1, 2, 3].map((f) =>
  outline(
    mk(28, 34, (x) => {
      const top = [24, 16, 9, 10][f];
      B(x, '#8c4a28', 8, 30, 12, 2);
      B(x, '#6a3420', 6, 31, 16, 1);
      B(x, '#2f7c3c', 13, top, 2, 31 - top);
      B(x, '#4ca044', 13, top, 1, 31 - top);
      // leaves
      B(x, '#4ca044', 8, 26, 5, 2);
      B(x, '#84c850', 7, 25, 4, 2);
      B(x, '#2f7c3c', 15, 24, 5, 2);
      B(x, '#4ca044', 17, 23, 4, 2);
      if (f === 0) return;
      if (f === 1) {
        B(x, '#4ca044', 11, 12, 6, 6);
        B(x, '#84c850', 11, 12, 3, 4);
        B(x, '#ffd45c', 12, 10, 4, 3);
        return;
      }
      const w = f === 3 ? 1 : 0;
      for (let i = 0; i < 10; i++) {
        const a = i * 0.628;
        B(x, i % 2 ? '#ffd45c' : '#f0a02c', 12 + Math.cos(a) * (7 + w), 9 + Math.sin(a) * (7 + w), 4, 4);
      }
      B(x, '#7a4428', 9, 6, 10, 10);
      B(x, '#a8602f', 9, 6, 7, 7);
      // a cheeky face
      B(x, '#2b1a30', 11, 8, 1, 3);
      B(x, '#2b1a30', 16, 8, 1, 3);
      f === 3 ? B(x, '#2b1a30', 12, 11, 4, 4) : B(x, '#2b1a30', 12, 12, 4, 1);
    }),
  ),
);
export const seed = outline(
  mk(9, 7, (x) => {
    B(x, '#f0cc60', 2, 2, 5, 3);
    B(x, '#fff3a0', 2, 2, 3, 1);
    B(x, '#a8602f', 5, 4, 2, 1);
  }),
);
// the pot of gold at the end of the rainbow; the coins twinkle
export const pot = [0, 1].map((f) =>
  outline(
    mk(26, 25, (x) => {
      B(x, '#ffd45c', 6, 4, 14, 6);
      B(x, '#ffd45c', 9, 2, 8, 3);
      B(x, '#f0a02c', 8, 6, 3, 2);
      B(x, '#f0a02c', 14, 5, 3, 2);
      B(x, '#fff3a0', 11, 3, 3, 2);
      B(x, '#fff3a0', 6, 6, 2, 2);
      B(x, '#fff', f ? 16 : 9, f ? 3 : 4, 2, 2);
      B(x, '#5a5470', 3, 9, 20, 3);
      B(x, '#8a84a0', 4, 9, 9, 1);
      B(x, '#3c3650', 4, 12, 18, 7);
      B(x, '#3c3650', 6, 19, 14, 2);
      B(x, '#5a5470', 6, 12, 3, 6);
      B(x, '#2c2640', 17, 12, 5, 7);
      B(x, '#2c2640', 6, 21, 3, 2);
      B(x, '#2c2640', 17, 21, 3, 2);
      // a clover
      B(x, '#4ca044', 11, 13, 5, 2);
      B(x, '#84c850', 12, 12, 3, 4);
      B(x, '#4ca044', 13, 16, 1, 2);
    }),
  ),
);
// shows the way to a golden circle that is not on the screen
export const way = outline(
  mk(17, 17, (x) => {
    for (let i = 0; i < 7; i++) B(x, '#ffd45c', 8 + i, 1 + i, 1, 15 - i * 2);
    B(x, '#ffd45c', 2, 5, 6, 7);
    B(x, '#fff3a0', 2, 5, 6, 2);
  }),
);
// single leaves for the whirl, in three colours
export const leaf = [
  ['#84c850', '#4ca044', '#d8f088'],
  ['#c8dc58', '#8cb038', '#f4ffb0'],
  ['#f0b040', '#c07828', '#ffe08a'],
].map(([a, b, c]) =>
  outline(
    mk(13, 9, (x) => {
      B(x, a, 3, 2, 6, 5);
      B(x, a, 2, 3, 9, 3);
      B(x, b, 4, 5, 5, 2);
      B(x, c, 3, 4, 7, 1);
    }),
    '#173a2c',
  ),
);
// the sign with the special attack
export const powers = {
  sword: mk(34, 34, (x) => x.drawImage(plant[2], 3, 0)),
  plant: mk(34, 34, (x) => {
    x.imageSmoothingEnabled = false;
    x.drawImage(sprout[2], 0, 0, 34, 34);
  }),
  bow: mk(34, 34, (x) => {
    for (const [a, b] of [
      [9, 12],
      [18, 21],
      [26, 11],
    ]) {
      x.save();
      turned(arrow, Math.PI / 2 - 0.15, a, b)(x);
      x.restore();
    }
    B(x, '#fff', 4, 30, 26, 1);
  }),
  staff: mk(34, 34, (x) => {
    for (let i = 0; i < 9; i++) {
      const a = i * 0.785;
      x.save();
      if (i < 8) turned(leaf[i % 3], a + 1.8, 17 + Math.cos(a) * 11, 17 + Math.sin(a) * 11)(x);
      else turned(leaf[0], 0.6, 17, 17)(x);
      x.restore();
    }
  }),
  daggers: mk(34, 34, (x) => {
    for (const [a, b] of [
      [-0.6, 8],
      [0, 17],
      [0.6, 26],
    ]) {
      x.save();
      turned(dagger, a, 18, b)(x);
      x.restore();
    }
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
const bush = (seed) =>
  outline(
    mk(34, 28, (x) => {
      const r = rng(seed),
        G = ['#1f5a34', '#2f7c3c', '#4ca044', '#84c850'];
      B(x, G[0], 7, 17, 20, 6);
      B(x, G[0], 9, 23, 16, 1);
      for (let k = 0; k < 4; k++)
        for (let i = 0; i < 15; i++) {
          const a = r() * 6.283,
            d = Math.sqrt(r()),
            q = 7 - k * 1.5,
            cx = 17 + Math.cos(a) * 11 * d - k,
            cy = 15 + Math.sin(a) * 7 * d - k * 1.5;
          B(x, G[k], cx - q / 2, cy - q / 2 + 1, q, q - 2);
          B(x, G[k], cx - q / 2 + 1, cy - q / 2, q - 2, q);
        }
      // berries or flowers
      if (seed % 3)
        for (let i = 0; i < 7; i++) {
          const a = 7 + r() * 19,
            b = 8 + r() * 13;
          B(x, seed % 3 === 1 ? '#e8402c' : '#fff2f0', a, b, 2, 2);
          B(x, seed % 3 === 1 ? '#ffa080' : '#ffd850', a, b);
        }
    }),
    '#173a2c',
  );
// a shed: 66 wide on the ground, with a roof that sticks out
const shed = outline(
  mk(82, 72, (x) => {
    const a = 8,
      w = 66;
    B(x, LINE, a - 1, 27, w + 2, 42);
    for (let i = 0; i < 11; i++) {
      B(x, i % 2 ? '#a8623a' : '#b87044', a + i * 6, 28, 6, 40);
      B(x, '#7c4426', a + i * 6 + 5, 28, 1, 40);
      B(x, '#d49458', a + i * 6, 28, 1, 40);
    }
    B(x, '#6a3a24', a, 65, w, 3);
    // roof
    B(x, LINE, 1, 4, 80, 28);
    for (let j = 0; j < 4; j++) {
      B(x, j % 2 ? '#4c7c94' : '#568aa2', 2, 5 + j * 6.5, 78, 6);
      B(x, '#80b4c4', 2, 5 + j * 6.5, 78, 1);
      for (let i = 0; i < 10; i++) B(x, '#38607c', 5 + i * 8 + (j % 2) * 4, 6 + j * 6.5, 1, 5);
    }
    // two doors with a cross
    B(x, LINE, 27, 38, 28, 30);
    for (const q of [28, 42]) {
      B(x, '#d8543c', q, 39, 12, 29);
      B(x, '#f4e0c0', q, 39, 12, 2);
      B(x, '#f4e0c0', q, 66, 12, 2);
      B(x, '#f4e0c0', q, 39, 2, 29);
      B(x, '#f4e0c0', q + 10, 39, 2, 29);
      for (let i = 0; i < 24; i++) B(x, '#f4e0c0', q + 1 + i * 0.4, 41 + i, 2, 1);
    }
    // hay at the side
    B(x, '#c88a2c', 60, 57, 13, 11);
    B(x, '#f0cc60', 60, 57, 13, 3);
    B(x, '#f0cc60', 62, 62, 9, 1);
    B(x, '#8a5a30', 65, 57, 1, 11);
  }),
);
const three = (draw, from) => [0, 1, 2].map((i) => draw(from + i));
// torches have three frames; trees and bushes three looks
// ---------- the farm house and its garden ----------
const trees = three(tree, 40);
const apple = trees.map((c, k) =>
  mk(c.width, c.height, (x) => {
    const r = rng(k + 5);
    x.drawImage(c, 0, 0);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        d = Math.sqrt((i + 0.6) / 13),
        p = 28 + Math.cos(a) * 19 * d + r() * 2,
        q = 24 + Math.sin(a) * 15 * d + r() * 2;
      B(x, '#6a1424', p, q, 5, 5);
      B(x, '#e83a34', p, q, 4, 4);
      B(x, '#ffb0a0', p + 1, q + 1);
      B(x, '#54301f', p + 2, q - 1);
    }
  }),
);
const berry = ['#c02858', '#4858d0'].map((dark, k) =>
  mk(36, 30, (x) => {
    const r = rng(k + 90);
    x.drawImage(bush(63 + k * 3), 0, 0);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        d = Math.sqrt((i + 0.5) / 17),
        p = 16 + Math.cos(a) * 11 * d + r(),
        q = 14 + Math.sin(a) * 7 * d + r();
      B(x, LINE, p, q, 4, 4);
      B(x, dark, p, q, 3, 3);
      B(x, k ? '#a8b8ff' : '#ff90a8', p, q);
    }
  }),
);
// The house from outside. The door is open: one looks through it at the floor
const HOUSE = { w: 208, over: 10, wall: 38, roof: 136 };
const house = mk(HOUSE.w + HOUSE.over * 2, HOUSE.roof + HOUSE.wall + 16, (x) => {
  const { w, over: o, wall, roof } = HOUSE,
    W = w + o * 2,
    top = 14,
    foot = top + roof;
  // front wall
  B(x, LINE, o - 1, foot - 6, w + 2, wall + 8);
  for (let j = 0; j < 6; j++) {
    B(x, '#e8d0a0', o, foot - 4 + j * 7, w, 6);
    B(x, '#f8e8c4', o, foot - 4 + j * 7, w, 2);
    B(x, '#b89464', o, foot + 2 + j * 7, w, 1);
  }
  B(x, '#8c7464', o, foot + wall - 4, w, 5);
  B(x, '#b0988a', o, foot + wall - 4, w, 1);
  for (let i = 0; i < w; i += 13) B(x, '#6a5448', o + i, foot + wall - 4, 1, 5);
  for (const i of [0, w - 5]) {
    B(x, '#94552f', o + i, foot - 4, 5, wall + 5);
    B(x, '#c8844a', o + i, foot - 4, 2, wall + 5);
  }
  // windows with flowers
  for (const i of [24, 164 - 14]) {
    const a = o + i;
    B(x, LINE, a - 1, foot + 4, 36, 22);
    B(x, '#fff6e0', a, foot + 5, 34, 20);
    B(x, '#7cc4dc', a + 3, foot + 8, 28, 14);
    B(x, '#c8f0f4', a + 5, foot + 9, 6, 5);
    B(x, '#c8f0f4', a + 20, foot + 9, 5, 4);
    B(x, '#fff6e0', a + 16, foot + 7, 2, 16);
    B(x, '#fff6e0', a + 2, foot + 14, 30, 1);
    for (const s of [-7, 35]) {
      B(x, LINE, a + s - 1, foot + 4, 8, 22);
      B(x, '#4a8a70', a + s, foot + 5, 6, 20);
      for (let j = 0; j < 5; j++) B(x, '#78b898', a + s + 1, foot + 7 + j * 4, 4, 1);
    }
    B(x, LINE, a - 1, foot + 25, 36, 7);
    B(x, '#94552f', a, foot + 26, 34, 5);
    for (let k = 0; k < 9; k++) {
      B(x, '#4ca044', a + 1 + k * 4, foot + 23, 3, 4);
      B(x, ['#f85868', '#ffe054', '#fff2f0'][k % 3], a + 1 + k * 4, foot + 21 + (k % 2), 3, 3);
    }
  }
  // the door
  const d = o + 80;
  B(x, LINE, d - 6, foot - 1, 60, wall + 2);
  B(x, '#94552f', d - 5, foot, 58, wall + 1);
  B(x, '#c8844a', d - 5, foot, 58, 2);
  x.clearRect(d, foot + 5, 48, wall);
  B(x, 'rgba(40,16,20,.45)', d, foot + 5, 48, 8);
  // the open door leaf
  B(x, LINE, d - 1, foot + 5, 8, wall - 4);
  B(x, '#4a8a70', d, foot + 6, 6, wall - 6);
  B(x, '#78b898', d + 1, foot + 8, 2, wall - 12);
  B(x, '#ffd45c', d + 4, foot + 20, 2, 2);
  // the roof
  B(x, LINE, 0, top - 1, W, roof + 2);
  for (let j = 0; j < 17; j++) {
    const y = top + j * 8,
      back = j < 5; // behind the top edge it is darker
    for (let i = -1; i < W / 11; i++) {
      const a = Math.max(1, i * 11 + (j % 2) * 5),
        e = Math.min(W - 1, i * 11 + (j % 2) * 5 + 10);
      if (e <= a) continue;
      const n = (i * 7 + j * 3 + 20) % 4;
      B(
        x,
        back ? ['#8c3434', '#943a36', '#883034', '#903638'][n] : ['#d8603c', '#c44c38', '#cc5438', '#d05a3a'][n],
        a,
        y,
        e - a,
        7,
      );
      B(x, back ? '#ac4c40' : '#f08850', a, y, e - a, 1);
    }
  }
  B(x, LINE, 0, top + 39, W, 6);
  B(x, '#f0a068', 1, top + 40, W - 2, 3);
  B(x, 'rgba(60,20,30,.35)', 1, top + roof - 3, W - 2, 3);
  // a small window in the roof
  const q = W / 2 - 17;
  B(x, LINE, q - 5, top + 66, 44, 7);
  B(x, '#e07048', q - 4, top + 67, 42, 4);
  B(x, LINE, q - 1, top + 72, 36, 27);
  B(x, '#f8e8c4', q, top + 72, 34, 26);
  B(x, LINE, q + 7, top + 76, 20, 17);
  B(x, '#ffe07c', q + 8, top + 77, 18, 15);
  B(x, '#fff6c8', q + 9, top + 78, 6, 5);
  B(x, '#94552f', q + 16, top + 77, 2, 15);
  B(x, '#94552f', q + 8, top + 84, 18, 1);
  // the chimney
  B(x, LINE, 45, 0, 24, 40);
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 3; i++) B(x, (i + j) % 2 ? '#a8988c' : '#94847c', 46 + i * 7.4, 6 + j * 5, 7, 4);
  B(x, '#c8b8a8', 44, 1, 26, 5);
  B(x, LINE, 48, 2, 18, 2);
});
const bed = outline(
  mk(28, 42, (x) => {
    B(x, '#94552f', 2, 4, 24, 10);
    B(x, '#c8844a', 2, 4, 24, 3);
    B(x, '#fff6e8', 3, 11, 22, 24);
    B(x, '#d8ccc0', 3, 18, 22, 1);
    B(x, '#ffffff', 6, 12, 16, 6);
    B(x, '#4c78c0', 3, 20, 22, 15);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 5; i++) if ((i + j) % 2) B(x, '#88b0e8', 4 + i * 4, 21 + j * 5, 4, 4);
    B(x, '#94552f', 2, 34, 24, 5);
    B(x, '#c8844a', 2, 34, 24, 1);
  }),
);
const fire = [0, 1, 2].map((f) =>
  outline(
    mk(46, 46, (x) => {
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 6; i++)
          B(x, (i * 3 + j) % 3 ? '#94847c' : '#aca094', 2 + i * 7 + (j % 2 ? 0 : 1), 3 + j * 5, 6, 4);
      B(x, '#6a5a54', 1, 6, 44, 1);
      B(x, '#94552f', 0, 6, 46, 4);
      B(x, '#c8844a', 0, 6, 46, 1);
      // things on the shelf
      B(x, '#4c78c0', 6, 1, 4, 5);
      B(x, '#e8b83c', 34, 2, 5, 4);
      B(x, '#2a1418', 10, 18, 26, 25);
      B(x, '#2a1418', 13, 16, 20, 2);
      B(x, '#7a4426', 14, 38, 18, 4);
      B(x, '#e8602c', 14 + f, 29 - f, 16 - f, 10 + f);
      B(x, '#e8602c', 18 + ((f * 3) % 7), 24, 5, 8);
      B(x, '#ffb03c', 17 + f, 32, 10, 7);
      B(x, '#fff0a0', 20 + (f % 2) * 2, 35, 5, 4);
    }),
  ),
);
const shelf = outline(
  mk(42, 44, (x) => {
    B(x, '#7a4426', 2, 3, 38, 38);
    B(x, '#c8844a', 2, 3, 38, 2);
    const C = ['#d8483c', '#4c78c0', '#4a8a70', '#e8b83c', '#9a5cb0'],
      r = rng(8);
    for (let j = 0; j < 3; j++) {
      B(x, '#3c2018', 4, 6 + j * 12, 34, 10);
      for (let i = 0; i < 34;) {
        const w = 2 + ((r() * 3) | 0),
          h = 6 + ((r() * 3) | 0);
        if (i + w > 34) break;
        if (r() < 0.86) {
          B(x, C[(r() * 5) | 0], 4 + i, 16 + j * 12 - h, w, h);
          B(x, 'rgba(255,255,255,.35)', 4 + i, 16 + j * 12 - h, 1, h);
        }
        i += w;
      }
      B(x, '#c8844a', 3, 16 + j * 12, 36, 1);
    }
  }),
);
const table = outline(
  mk(48, 34, (x) => {
    // a chair on each side
    for (const i of [2, 38]) {
      B(x, '#94552f', i, 10, 8, 16);
      B(x, '#d8483c', i + 1, 16, 6, 5);
      B(x, '#7a4426', i, 26, 2, 5);
      B(x, '#7a4426', i + 6, 26, 2, 5);
    }
    B(x, '#7a4426', 13, 20, 3, 12);
    B(x, '#7a4426', 32, 20, 3, 12);
    B(x, '#c8844a', 10, 8, 28, 14);
    B(x, '#ecb068', 10, 8, 28, 2);
    B(x, '#94552f', 10, 21, 28, 2);
    // bread, a jug
    B(x, '#a8602c', 14, 11, 10, 6);
    B(x, '#e0a050', 15, 10, 8, 4);
    B(x, '#4c78c0', 29, 6, 6, 9);
    B(x, '#a8c8f0', 30, 7, 2, 5);
  }),
);
// The tower. The sails turn in front of it
const mill = outline(
  mk(56, 88, (x) => {
    for (let j = 0; j < 56; j++) {
      const w = 26 + Math.floor(j * 0.24);
      B(x, j % 7 === 6 ? '#b8a088' : '#f0e0c4', 28 - w / 2, 28 + j, w, 1);
      B(x, j % 7 === 6 ? '#987c68' : '#ccb498', 28 + w / 2 - 9, 28 + j, 9, 1);
    }
    B(x, '#8c7464', 7, 80, 42, 5);
    B(x, '#b0988a', 7, 80, 42, 1);
    // cap
    for (let j = 0; j < 20; j++) {
      const w = 8 + j * 1.5;
      B(x, j % 5 === 4 ? '#983838' : '#c84c3c', 28 - w / 2, 9 + j, w, 1);
      B(x, '#f08850', 28 - w / 2, 9 + j, 3, 1);
    }
    B(x, '#7a2c30', 12, 28, 32, 2);
    // door and window
    B(x, LINE, 20, 64, 16, 21);
    B(x, '#7a4426', 22, 66, 12, 19);
    B(x, '#a86438', 23, 67, 4, 17);
    B(x, '#ffd45c', 31, 75, 2, 2);
    B(x, LINE, 23, 46, 10, 11);
    B(x, '#ffe07c', 24, 47, 8, 9);
    B(x, '#94552f', 27, 47, 1, 9);
  }),
);
export const sails = outline(
  mk(83, 83, (x) => {
    for (const [a, b] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      x.setTransform(a, b, -b, a, 41, 41);
      B(x, '#7a4426', -1, -39, 3, 38);
      B(x, '#fff6e0', 2, -38, 9, 28);
      B(x, '#e0c8a0', 2, -38, 9, 1);
      for (let j = 0; j < 6; j++) B(x, '#c09468', 2, -34 + j * 5, 9, 1);
      B(x, '#c09468', 6, -38, 1, 28);
    }
    B(x, '#54301f', -3, -3, 7, 7);
    B(x, '#c8844a', -2, -2, 4, 4);
    x.resetTransform();
  }),
);
// a chair of cloth that hangs from a stand and swings a little
const swing = [0, 1, 2, 1, 0, -1, -2, -1].map((s) =>
  outline(
    mk(56, 54, (x) => {
      B(x, '#94552f', 8, 47, 40, 4);
      B(x, '#c8844a', 8, 47, 40, 1);
      for (let j = 0; j < 42; j++) {
        const a = Math.sqrt(Math.max(0, 1 - ((42 - j) / 42) ** 2)) * 0;
        B(x, '#94552f', 9 - a, 6 + j, 4, 1);
        B(x, '#c8844a', 9 - a, 6 + j, 1, 1);
      }
      B(x, '#94552f', 9, 4, 24, 4);
      B(x, '#c8844a', 9, 4, 24, 1);
      for (let i = 0; i < 8; i++) B(x, '#94552f', 12 + i, 15 - i, 2, 2);
      // ropes
      for (let j = 0; j < 16; j++) {
        B(x, '#f0dcb0', 30 - j * 0.65 + (s * j) / 14, 8 + j);
        B(x, '#f0dcb0', 30 + j * 0.75 + (s * j) / 14, 8 + j);
      }
      // the cloth with stripes, deep in the middle
      for (let i = 0; i < 24; i++) {
        const deep = Math.round(Math.sin(((i + 1) / 25) * Math.PI) * 16);
        B(x, ['#e8503c', '#fff2dc', '#3c90a8', '#fff2dc'][(i >> 1) % 4], 19 + s + i, 23, 1, 4 + deep);
      }
      for (let i = 0; i < 20; i++)
        B(x, 'rgba(60,20,30,.28)', 21 + s + i, 25, 1, Math.sin(((i + 1) / 21) * Math.PI) * 8);
      B(x, '#ffe054', 25 + s, 25, 9, 5);
      B(x, '#fff6c0', 25 + s, 25, 9, 1);
      B(x, '#f0dcb0', 19 + s, 23, 24, 1);
    }),
  ),
);
// the rail of a bridge
const rail = outline(
  mk(88, 18, (x) => {
    B(x, '#b8743c', 2, 5, 84, 3);
    B(x, '#e0a058', 2, 5, 84, 1);
    B(x, '#b8743c', 2, 11, 84, 2);
    for (let i = 0; i < 6; i++) {
      B(x, '#94552f', 2 + i * 16, 2, 4, 15);
      B(x, '#d8964c', 2 + i * 16, 2, 2, 14);
    }
  }),
);
const pickets = {};
// a white garden fence of any size
export const picket = (w, h) =>
  (pickets[w + ' ' + h] ||= outline(
    mk(Math.round(w) + 6, Math.round(h) + 18, (x) => {
      if (w > h) {
        B(x, '#d8ccc0', 2, 9, w, 2);
        B(x, '#d8ccc0', 2, 15, w, 2);
        for (let i = 0; i <= w - 4; i += 8) {
          B(x, '#fffaf0', 2 + i, 5, 4, 15);
          B(x, '#fffaf0', 3 + i, 4, 2, 1);
          B(x, '#c8b8b0', 5 + i, 6, 1, 14);
        }
      } else
        for (let j = 0; j <= h - 4; j += 10) {
          B(x, '#d8ccc0', 4, 6 + j, 2, 10);
          B(x, '#fffaf0', 2, 2 + j, 5, 13);
          B(x, '#c8b8b0', 6, 3 + j, 1, 12);
        }
    }),
  ));
export const prop = {
  scarecrow: [scarecrow],
  torch,
  tree: trees,
  bush: three(bush, 60),
  shed: [shed],
  apple,
  berry,
  house: [house],
  bed: [bed],
  fire,
  shelf: [shelf],
  table: [table],
  mill: [mill],
  swing,
  rail: [rail],
};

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
function fence(x, y, FW) {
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
// what lies on the ground: the rooms of the house, flower beds, water lilies, and the bridges
function home(x, house, garden, pond, river) {
  const T = TILE,
    r = rng(77),
    a = house.x - house.w / 2,
    b = house.y - house.h / 2,
    { w, h } = house;
  B(x, LINE, a - 1, b - 13, w + 2, h + 14);
  // floor of wood
  for (let j = 0; j < (h - T) / 8; j++) {
    B(x, '#c08850', a + T, b + T + j * 8, w - T * 2, 8);
    B(x, '#d8a468', a + T, b + T + j * 8, w - T * 2, 1);
    B(x, '#94603a', a + T, b + T + j * 8 + 7, w - T * 2, 1);
    for (let i = (j % 3) * 14; i < w - T * 2; i += 42) B(x, '#94603a', a + T + i, b + T + j * 8, 1, 8);
  }
  // the wall in the back shows its front, of the others we see the top
  B(x, '#7a4426', a, b - 12, w, 6);
  B(x, '#e8d0a0', a + T, b - 6, w - T * 2, 22);
  for (let i = 0; i < w - T * 2; i += 8) B(x, '#d8bc88', a + T + i, b - 6, 3, 22);
  B(x, '#94552f', a + T, b + 13, w - T * 2, 3);
  for (const i of [0, w - T]) {
    B(x, '#7a4426', a + i, b - 12, T, h + 12);
    B(x, '#94552f', a + i + 2, b - 10, T - 4, h + 8);
  }
  for (const [i, l] of [
    [0, 80],
    [128, 80],
  ]) {
    B(x, '#7a4426', a + i, b + h - T, l, T);
    B(x, '#94552f', a + i + 2, b + h - T + 2, l - 4, T - 6);
  }
  B(x, '#a8703c', a + 80, b + h - T, 48, T);
  // a picture and a round rug
  B(x, LINE, a + 48, b - 3, 18, 13);
  B(x, '#e8b83c', a + 49, b - 2, 16, 11);
  B(x, '#7cc4dc', a + 51, b, 12, 4);
  B(x, '#4ca044', a + 51, b + 4, 12, 3);
  for (const [k, c] of [
    [27, '#7a2c38'],
    [25, '#d8483c'],
    [20, '#ffe0a0'],
    [16, '#d8483c'],
    [8, '#ffe0a0'],
  ])
    for (let j = -k; j <= k; j++) {
      const q = Math.sqrt(k * k - j * j) * 1.35;
      B(x, c, house.x - q, house.y + 12 + j * 0.62, q * 2, 1);
    }
  B(x, 'rgba(255,170,70,.16)', house.x - 34, b + T, 68, 34);
  // steps in front of the door
  B(x, LINE, a + 76, b + h, 56, 9);
  B(x, '#b0988a', a + 77, b + h, 54, 4);
  B(x, '#8c7464', a + 77, b + h + 4, 54, 4);
  // flower beds along the house
  for (const i of [2, 134])
    for (let k = 0; k < 14; k++) {
      const p = a + i + k * 5,
        q = b + h + 3 + (k % 2) * 3;
      if (!k) B(x, '#7a4426', a + i, b + h + 1, 71, 11);
      B(x, '#3f8a3c', p, q, 3, 5);
      B(x, ['#f880a0', '#ffe054', '#fff2f0', '#e8503c'][(k * 3) % 4], p, q - 2, 3, 3);
    }
  // apples in the grass
  for (let k = 0; k < 16; k++) {
    const p = garden.x + garden.w / 2 - 20 - r() * 110,
      q = garden.y - garden.h / 2 + 70 + r() * 135;
    B(x, '#6a1424', p, q, 4, 4);
    B(x, '#e83a34', p, q, 3, 3);
    B(x, '#ffb0a0', p, q);
  }
  // lilies on the pond, reed and stones around it
  for (const [i, j] of [
    [-12, -9],
    [9, -14],
    [13, 7],
    [-6, 12],
    [-17, 4],
  ]) {
    const p = pond.x + i,
      q = pond.y + j;
    B(x, '#2f7c3c', p - 4, q - 2, 9, 5);
    B(x, '#5cb04c', p - 3, q - 3, 7, 5);
    B(x, '#3488bc', p, q - 3, 2, 3);
    if (i > 0) {
      B(x, '#f8a0c0', p - 3, q - 2, 4, 3);
      B(x, '#fff2f0', p - 2, q - 3, 2, 2);
    }
  }
  for (let k = 0; k < 15; k++) {
    const m = k * 0.42 + 0.2,
      p = pond.x + Math.cos(m) * (pond.r + 4),
      q = pond.y + Math.sin(m) * (pond.r + 4);
    if (k % 3) {
      B(x, LINE, p - 4, q - 3, 9, 7);
      B(x, '#a8a09c', p - 3, q - 2, 7, 5);
      B(x, '#d0c8c0', p - 3, q - 2, 5, 1);
    } else
      for (let i = 0; i < 4; i++) {
        B(x, '#3f8a3c', p - 4 + i * 3, q - 11 - (i % 2) * 3, 1, 13);
        if (i % 2) B(x, '#7a4426', p - 5 + i * 3, q - 17, 3, 6);
      }
  }
  // bridges of wood
  for (const g of river.bridges) {
    const l = g.x - 44,
      t = g.y - g.h / 2;
    B(x, LINE, l - 1, t - 1, 90, g.h + 5);
    for (let i = 0; i < 11; i++) {
      B(x, i % 3 ? '#b8743c' : '#a86834', l + i * 8, t, 8, g.h);
      B(x, '#dc9c58', l + i * 8, t, 1, g.h);
      B(x, '#6a3a24', l + i * 8 + 7, t, 1, g.h);
      B(x, '#6a3a24', l + i * 8 + 3, t + 5, 1, 2);
      B(x, '#6a3a24', l + i * 8 + 3, t + g.h - 8, 1, 2);
    }
    B(x, '#54301f', l, t + g.h, 88, 4);
  }
}
// the ground of a map, with the fields and the fences
export function ground({ w: FW, h: FH, fields, edge, glades = [], start, house, garden, pond, river }) {
  return mk(FW, FH, (x) => {
    const n = noise(7),
      r = rng(21),
      im = x.createImageData(FW, FH),
      d = im.data,
      hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
      SAND = ['#eab054', '#e2a448', '#f2be66'].map(hex),
      GRASS = ['#68ac3c', '#5a9c38', '#80c048'].map(hex),
      EDGE = hex('#3f7a34'),
      // under the trees it is darker
      DEEP = ['#3f8c40', '#347a3a', '#4c9c48'].map(hex),
      SHADE = hex('#28603a'),
      PATH = ['#a8783c', '#9a6c36', '#b88848'].map(hex),
      WATER = ['#3c94c8', '#3488bc', '#58acd8'].map(hex),
      FOAM = hex('#b8ecf4'),
      BANK = hex('#5c4030');
    const border = edge && Array.from({ length: FH + 2 }, (_, j) => edge(j));
    const middle = river && Array.from({ length: FH }, (_, j) => river.mid(j));
    // how far it is to the water; below 0 it is wet
    const shore = (i, j) => {
      const d = river && j > 70 && j < FH - 14 ? Math.abs(i - middle[j]) - river.half : 99,
        q = pond && Math.abs(i - pond.x) < 60 ? Math.hypot(i - pond.x, j - pond.y) - pond.r : 99;
      if (Math.min(d, q) > 14) return 99;
      const wob = (n(i / 9 + 60, j / 9) - 0.5) * 5;
      return Math.min(d + wob, q + wob * 0.6);
    };
    // a short lawn around the house, with a way to the door and out of the garden
    const lawn = (i, j) => {
      if (!garden || Math.abs(i - garden.x) > garden.w / 2 + 13 || Math.abs(j - garden.y) > garden.h / 2 + 13) return 0;
      const wob = (n(i / 14 + 20, j / 14) - 0.5) * 16,
        a = Math.abs(i - garden.x) - garden.w / 2 + wob,
        b = Math.abs(j - garden.y) - garden.h / 2 + wob;
      if (Math.max(a, b) > 4) return 0;
      const door = house.y + house.h / 2,
        way = Math.abs(i - start.x + wob * 0.5) < 22 && j > door - 8,
        across = Math.abs(j - door - 48 + wob * 0.5) < 13;
      return way || across ? 2 : 1;
    };
    const isGreen = (i, j) => {
      const l = lawn(i, j);
      if (l) return l === 1;
      const v = n(i / 70, j / 60) * 0.7 + n(i / 17 + 9, j / 17) * 0.22 + n(i / 4, j / 4 + 5) * 0.08,
        side = Math.max(0, 1 - Math.min(i, FW - i, j - 50, FH - j) / 60);
      return v + side * 0.25 + (edge ? Math.max(-0.05, Math.min(0.14, (i - border[j]) / 500)) : 0) > 0.57;
    };
    // the light places between the trees have wobbly edges too
    const deep = (i, j) => {
      if (!edge || lawn(i, j)) return false;
      if (i < border[j] - 36) return false;
      const wob = (n(i / 22 + 3, j / 22) - 0.5) * 70;
      return i > border[j] + wob && !glades.some((g) => Math.hypot(i - g.x, (j - g.y) * 1.15) < g.r + wob * 0.8);
    };
    // every point is asked for several times, so remember the answers
    const map = new Uint8Array(FW * (FH + 2));
    for (let j = 0; j < FH + 2; j++) for (let i = 0; i < FW; i++) map[i + j * FW] = isGreen(i, j) ? 1 : 0;
    const green = (i, j) => map[i + j * FW];
    for (let j = 0; j < FH; j++)
      for (let i = 0; i < FW; i++) {
        const g = green(i, j),
          w = n(i / 5 + 30, j / 3),
          dark = deep(i, j),
          set = g ? (dark ? DEEP : GRASS) : dark ? PATH : SAND,
          c = g && !green(i, j + 2) ? (dark ? SHADE : EDGE) : set[w > 0.7 ? 2 : w < 0.3 ? 1 : 0],
          k = (i + j * FW) * 4,
          s = river ? shore(i, j) : 99,
          // small waves in the water, a light line at the edge, and wet earth next to it
          v = s < 6 ? n(i / 11 + 5, j / 3.5) : 0,
          e = s >= 6 ? c : s > 1.5 ? BANK : s > -1.5 ? FOAM : WATER[v > 0.68 ? 2 : v < 0.36 || s > -7 ? 1 : 0];
        d[k] = e[0];
        d[k + 1] = e[1];
        d[k + 2] = e[2];
        d[k + 3] = 255;
      }
    x.putImageData(im, 0, 0);
    // tufts, flowers and pebbles
    for (let k = 0; k < (6000 * FW * FH) / 1843200; k++) {
      const i = (r() * FW) | 0,
        j = (r() * FH) | 0;
      if (river && shore(i, j) < 9) continue;
      if (green(i, j)) {
        const dark = deep(i, j),
          c = r() < 0.5 ? (dark ? '#6cb850' : '#94d455') : dark ? '#28603a' : '#428634';
        B(x, c, i, j, 1, 3);
        B(x, c, i + 2, j - 1, 1, 4);
        B(x, c, i + 4, j, 1, 3);
        if (dark && r() < 0.05) {
          // a mushroom
          B(x, 'rgba(20,40,30,.4)', i - 1, j + 4, 6, 1);
          B(x, '#f6e6c4', i + 1, j + 1, 2, 3);
          B(x, '#d8483c', i - 1, j - 1, 6, 2);
          B(x, '#d8483c', i, j - 2, 4, 1);
          B(x, '#fff', i + 1, j - 1);
          B(x, '#fff', i + 3, j - 2);
        } else if (r() < 0.07) {
          const f = ['#fff2f0', '#f880a0', '#ffe054'][(r() * 3) | 0];
          B(x, f, i - 1, j - 2, 3, 1);
          B(x, f, i, j - 3, 1, 3);
        }
      } else if (r() < 0.3) {
        B(x, '#b8782e', i, j + 1, 3, 1);
        B(x, r() < 0.3 ? '#d8d0c0' : '#c88c3c', i, j, 3, 1);
      }
    }
    // tilled fields. Ten pictures of every crop are enough
    const crops = {};
    for (const k in CROPS) crops[k] = Array.from({ length: 10 }, () => CROPS[k](r));
    for (const f of fields) {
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
          const c = crops[f.crop][(r() * 10) | 0];
          B(x, 'rgba(50,20,20,.35)', X + i * TILE + 2, Y + j * TILE + 12, 12, 3);
          x.drawImage(c, X + i * TILE - 1, Y + j * TILE + 15 - c.height);
        }
    }
    // the forest behind the fence, the cabin and both fences
    B(x, '#2f6a34', 0, 0, FW, 34);
    for (let i = 0; i < FW / 34; i++)
      x.drawImage(prop.tree[(i * 5 + (i >> 2)) % 3], i * 36 - 26, -30 + ((i * 7) % 3) * 5);
    fence(x, 58, FW);
    if (house) home(x, house, garden, pond, river);
    else cabin(x, start.x - 65, 8);
    fence(x, FH - 22, FW);
  });
}
// a stick with a sharp end, for the bushes that are not bushes
export const stick = outline(
  mk(24, 7, (x) => {
    B(x, '#7a4628', 1, 2, 17, 3);
    B(x, '#a8703c', 1, 2, 15, 1);
    B(x, '#7a4628', 7, 1, 2, 1);
    B(x, '#f0dcb0', 17, 2, 4, 3);
    B(x, '#f0dcb0', 20, 3, 3, 1);
  }),
);
