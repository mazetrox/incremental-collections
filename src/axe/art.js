// All pictures are drawn here by code, pixel by pixel, once at the start.
import { rng, FW, FH, RAIL, DROP, GW, GH } from './core.js';
export const TILE = 24,
  TW = 1000,
  TH = 480,
  GX = 308,
  GY = 130,
  TRAIL = GY + GH * TILE + 34;
export const mk = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  if (f) f(x, c);
  return c;
};
const B = (x, c, a, b, w = 1, h = 1) => {
  x.fillStyle = c;
  x.fillRect(a | 0, b | 0, w, h);
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const RAMP = {
  pine: ['#10292b', '#17402f', '#25603a', '#3d8040', '#68a64b', '#a3cd63'],
  red: ['#430d16', '#71171c', '#a52a22', '#d2502b', '#ef8a3c', '#ffc96a'],
  gold: ['#4a1c08', '#79330c', '#a8570f', '#d38a1b', '#efc035', '#fff270'],
  snow: ['#1d3447', '#2f5466', '#4b7c8b', '#84afb8', '#c8e1e4', '#ffffff'],
  elder: ['#190f2e', '#322058', '#533788', '#8156b4', '#b588da', '#ecc9ff'],
  teal: ['#0d2030', '#12404a', '#1a6664', '#2f9482', '#66c7a0', '#c0f2c4'],
  shine: ['#6b3b00', '#a86a00', '#dc9d10', '#ffca2e', '#ffe778', '#fffbd6'],
};
// ---------- trees ----------
function leaf(x, bl, ramp, r, top, h) {
  for (const [bx, by, br] of bl) {
    const jag = Array.from({ length: 12 }, () => 0.8 + r() * 0.34),
      f = 1 - (by - top) / h;
    for (let j = (-br - 2) | 0; j <= br + 2; j++)
      for (let i = (-br - 2) | 0; i <= br + 2; i++) {
        const l = Math.hypot(i, j * 1.12),
          a = ((Math.atan2(j, i) / 6.2832 + 1) * 12) | 0;
        if (l > br * jag[a % 12]) continue;
        const v = 0.47 - 0.4 * (j / br) - 0.16 * (i / br) + (r() - 0.5) * 0.34 + (f - 0.5) * 0.34;
        B(x, ramp[Math.max(0, Math.min(5, (v * 6) | 0))], bx + i, by + j);
      }
  }
}
function tree(kind, ramp, k, seed) {
  const W = 72,
    H = 96,
    r = rng(seed * 77 + 5);
  return mk(W, H, (x) => {
    const cx = W / 2,
      gy = H - 6,
      birch = kind === 'birch',
      S = (v) => v * k;
    x.fillStyle = 'rgba(20,14,20,.3)';
    x.beginPath();
    x.ellipse(cx, gy + 1, S(kind === 'pine' ? 13 : 17), S(5), 0, 0, 7);
    x.fill();
    const tw = Math.max(2, S(kind === 'oak' ? 7 : 5)),
      th = S(kind === 'pine' ? 20 : 38),
      T = birch
        ? ['#f1e7d2', '#cdbda3', '#8d7b69']
        : kind === 'oak'
          ? ['#a0693f', '#7a4a2c', '#4f2d1f']
          : ['#8a5a38', '#643d27', '#40261c'];
    for (let j = 0; j < th; j++) {
      const w = tw + (j < 3 ? 3 - j : 0) * k,
        l = cx - w / 2;
      for (let i = 0; i < w; i++) B(x, T[i < w * 0.35 ? 0 : i < w * 0.72 ? 1 : 2], l + i, gy - j);
      if (birch && r() < 0.28) B(x, '#3a2f2c', l + r() * w * 0.6, gy - j, (1 + r() * 2) | 0, 1);
    }
    if (kind === 'oak')
      for (const s of [-1, 1])
        for (let j = 0; j < S(13); j++)
          B(x, T[s < 0 ? 0 : 2], cx + s * j * 0.9, gy - th * 0.62 - j, Math.max(1, (3 * k) | 0), 2);
    const bl = [];
    if (kind === 'pine') {
      for (let i = 0; i < 8; i++) {
        const hw = S(19 * (1 - i / 8) + 1),
          y = gy - S(17 + i * 8.2),
          n = Math.max(1, Math.round(hw / S(4.2)));
        for (let q = 0; q <= n; q++)
          bl.push([cx - hw + (2 * hw * q) / n + (r() - 0.5) * 2, y + Math.abs(q / n - 0.5) * S(7), S(7.2 - i * 0.5)]);
      }
    } else {
      const rx = S(birch ? 15 : 23),
        ry = S(birch ? 27 : 18),
        cy = gy - S(birch ? 53 : 51),
        n = birch ? 34 : 38;
      for (let i = 0; i < n; i++) {
        const a = r() * 6.2832,
          d = Math.sqrt(r());
        bl.push([cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, S(birch ? 5.5 + r() * 3 : 6.5 + r() * 3.4)]);
      }
      bl.sort((a, b) => b[1] - a[1]);
    }
    const ys = bl.map((b) => b[1]),
      top = Math.min(...ys);
    leaf(x, bl, ramp, r, top, Math.max(...ys) - top + 1);
  });
}
const KIND = [
  ['pine', ['pine']],
  ['birch', ['red', 'gold', 'red']],
  ['pine', ['snow']],
  ['oak', ['elder', 'teal', 'elder']],
];
export function trees(f) {
  const [kind, ramps] = KIND[f],
    set = (n, gold) =>
      [0.34, 0.66, 1].map((k) =>
        tree(
          f === 1 && n === 1 ? 'oak' : kind,
          RAMP[gold ? 'shine' : ramps[n % ramps.length]],
          k * (0.94 + n * 0.035),
          n + 1 + f * 9,
        ),
      );
  return {
    look: [0, 1, 2, 3].map((n) => set(n)),
    gold: set(0, true),
    leaf: RAMP[ramps[0]],
    leaf2: RAMP[ramps[1] || ramps[0]],
  };
}
export const stump = mk(16, 11, (x) => {
  B(x, '#3b241b', 2, 4, 12, 6);
  B(x, '#6d4329', 2, 4, 8, 6);
  B(x, '#8a5a38', 3, 5, 3, 5);
  B(x, '#d7a566', 3, 1, 10, 5);
  B(x, '#f0cd8c', 4, 2, 8, 3);
  B(x, '#b67f45', 6, 3, 4, 1);
});
// ---------- ground ----------
function noise(seed) {
  const r = rng(seed),
    G = Array.from({ length: 4096 }, r),
    g = (a, b) => G[(a & 63) + (b & 63) * 64],
    s = (t) => t * t * (3 - 2 * t),
    at = (x, y) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        u = s(x - i),
        v = s(y - j);
      return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v;
    };
  return (x, y) => at(x, y) * 0.62 + at(x * 2.3 + 9, y * 2.3) * 0.26 + at(x * 5 + 3, y * 5 + 7) * 0.12;
}
const SOIL = [
  {
    a: '#527f42',
    b: '#467239',
    c: '#8a6740',
    d: '#795735',
    tuft: ['#6d9c4c', '#87b556'],
    bits: ['#e8e2c8', '#d8533f'],
  },
  {
    a: '#a47c38',
    b: '#8f6a2e',
    c: '#7c4f27',
    d: '#6b4220',
    tuft: ['#c69a3a', '#d9c049'],
    bits: ['#cf5a2c', '#e9c9a0'],
  },
  {
    a: '#dfe9ee',
    b: '#cddbe4',
    c: '#a9bfce',
    d: '#94acbe',
    tuft: ['#f6fbfd', '#b4c9d6'],
    bits: ['#7f98aa', '#66839a'],
  },
  {
    a: '#3a3a5c',
    b: '#32314f',
    c: '#4d3652',
    d: '#432e48',
    tuft: ['#4f5a86', '#5f86a0'],
    bits: ['#7ef0d0', '#d58cf0'],
  },
];
function ground(x, W, H, s, seed) {
  const n = noise(seed),
    im = x.createImageData(W, H),
    d = im.data,
    A = rgb(s.a),
    Bb = rgb(s.b),
    C = rgb(s.c),
    D = rgb(s.d),
    r = rng(seed);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const v = n(i / 62, j / 46),
        w = n(i / 9 + 40, j / 9),
        e = v + (w - 0.5) * 0.1,
        q = e > 0.63 ? (w > 0.58 ? D : C) : e < 0.4 ? Bb : w > 0.66 ? Bb : A,
        k = (i + j * W) * 4,
        g = (r() - 0.5) * 5;
      d[k] = q[0] + g;
      d[k + 1] = q[1] + g;
      d[k + 2] = q[2] + g;
      d[k + 3] = 255;
    }
  x.putImageData(im, 0, 0);
  for (let i = 0; i < (W * H) / 260; i++) {
    const a = (r() * W) | 0,
      b = (r() * H) | 0,
      c = s.tuft[(r() * 2) | 0];
    if (n(a / 62, b / 46) > 0.61) continue;
    B(x, c, a, b, 1, 3);
    B(x, c, a + 2, b + 1, 1, 2);
    if (r() < 0.5) B(x, c, a - 2, b + 1, 1, 2);
  }
  for (let i = 0; i < (W * H) / 2600; i++) {
    const a = (6 + r() * (W - 12)) | 0,
      b = (6 + r() * (H - 12)) | 0;
    if (r() < 0.55) {
      B(x, '#00000030', a - 3, b + 2, 9, 2);
      B(x, '#55565e', a - 3, b - 1, 7, 4);
      B(x, '#7b7d86', a - 2, b - 3, 5, 3);
      B(x, '#a3a6ad', a - 1, b - 3, 2, 1);
    } else {
      const c = s.bits[(r() * 2) | 0];
      B(x, s.bits[0] === c ? '#c9b48f' : '#efe3cf', a, b, 1, 3);
      B(x, c, a - 1, b - 2, 3, 2);
    }
  }
}
export function rail(x, y, W, soil) {
  B(x, soil, 0, y - 3, W, 24);
  for (let i = 0; i < W; i += 9) {
    B(x, '#5a3b27', i, y - 1, 5, 20);
    B(x, '#7d5537', i, y - 1, 5, 2);
  }
  for (const j of [y + 2, y + 14]) {
    B(x, '#3c3d44', 0, j + 2, W, 1);
    B(x, '#8d8f99', 0, j, W, 2);
    B(x, '#d0d2d8', 0, j, W, 1);
  }
}
export const forestGround = (f) =>
  mk(FW, FH, (x) => {
    const s = SOIL[f];
    ground(x, FW, FH, s, 31 + f);
    B(x, s.d, 0, RAIL - 6, FW, 30);
    rail(x, RAIL, FW, s.d);
    x.fillStyle = s.c;
    x.beginPath();
    x.ellipse(DROP.x, DROP.y + 4, 54, 17, 0, 0, 7);
    x.fill();
    for (let i = -48; i < 48; i += 12) {
      B(x, '#8a5f3a', DROP.x + i, DROP.y - 8, 11, 13);
      B(x, '#a87a4c', DROP.x + i, DROP.y - 8, 11, 2);
      B(x, '#5d3d27', DROP.x + i, DROP.y + 5, 11, 3);
    }
  });
export const townGround = () =>
  mk(TW, TH, (x) => {
    ground(x, TW, TH, { ...SOIL[0], a: '#4a7a45', b: '#40703e', tuft: ['#5f9450', '#79ad58'] }, 91);
    B(x, '#5a4230', 0, TRAIL - 8, TW, 40);
    rail(x, TRAIL, TW, '#4d3829');
  });
export const road = (l, r, t, b) =>
  mk(TILE, TILE, (x) => {
    B(x, '#8b8791', 0, 0, TILE, TILE);
    const q = rng(7);
    for (let j = 0; j < 6; j++)
      for (let i = -1; i < 4; i++) {
        const a = i * 8 + (j % 2) * 4;
        B(x, ['#a39fa8', '#99959f', '#aeaab2', '#938f99'][(q() * 4) | 0], a, j * 4, 7, 3);
      }
    const e = '#c9c5cb',
      k = '#5f5c68';
    if (!l) {
      B(x, e, 0, 0, 2, TILE);
      B(x, k, 2, 0, 1, TILE);
    }
    if (!r) {
      B(x, k, TILE - 3, 0, 1, TILE);
      B(x, e, TILE - 2, 0, 2, TILE);
    }
    if (!t) {
      B(x, e, 0, 0, TILE, 2);
      B(x, k, 0, 2, TILE, 1);
    }
    if (!b) {
      B(x, e, 0, TILE - 4, TILE, 2);
      B(x, k, 0, TILE - 2, TILE, 2);
    }
  });
// ---------- goods ----------
const I = {
  log: (x) => {
    B(x, '#4a2b1d', 2, 5, 12, 9);
    B(x, '#7a4a2c', 2, 5, 12, 7);
    B(x, '#9a6540', 3, 7, 3, 5);
    B(x, '#4a2b1d', 2, 2, 12, 5);
    B(x, '#dfae6e', 3, 2, 10, 5);
    B(x, '#f6d59a', 4, 3, 8, 3);
    B(x, '#c08748', 6, 4, 4, 1);
  },
  plank: (x) => {
    for (const [a, b] of [
      [1, 10],
      [2, 6],
      [1, 2],
    ]) {
      B(x, '#7d4f28', a, b, 14, 4);
      B(x, '#e0ac65', a, b, 14, 3);
      B(x, '#f7d594', a, b, 14, 1);
      B(x, '#b67f45', a + 11, b + 1, 1, 2);
    }
  },
  coal: (x) => {
    for (const [a, b, w, h] of [
      [1, 8, 8, 6],
      [7, 7, 8, 7],
      [4, 3, 8, 6],
    ]) {
      B(x, '#15161c', a, b, w, h);
      B(x, '#363946', a + 1, b + 1, w - 3, 2);
      B(x, '#6b7082', a + 1, b + 1, 2, 1);
    }
    B(x, '#ff8a3a', 11, 11, 1, 1);
  },
  chair: (x) => {
    B(x, '#6b3d20', 3, 1, 9, 9);
    B(x, '#d08d4b', 4, 1, 1, 13);
    B(x, '#d08d4b', 10, 1, 2, 13);
    B(x, '#efba74', 4, 2, 8, 2);
    B(x, '#efba74', 4, 5, 8, 1);
    B(x, '#efba74', 3, 8, 11, 2);
    B(x, '#8a5530', 3, 10, 11, 1);
    B(x, '#8a5530', 3, 10, 2, 5);
    B(x, '#8a5530', 12, 10, 2, 5);
  },
  table: (x) => {
    B(x, '#efba74', 0, 4, 16, 3);
    B(x, '#fbd99c', 0, 4, 16, 1);
    B(x, '#8a5530', 0, 7, 16, 2);
    for (const a of [1, 13]) B(x, '#b87641', a, 9, 2, 6);
    B(x, '#e8584a', 6, 1, 4, 3);
    B(x, '#5aa04a', 7, 0, 2, 2);
  },
  bed: (x) => {
    B(x, '#8a5530', 0, 2, 2, 12);
    B(x, '#8a5530', 14, 6, 2, 8);
    B(x, '#d08d4b', 0, 2, 2, 2);
    B(x, '#efe9da', 2, 5, 5, 4);
    B(x, '#4f7fc4', 5, 6, 9, 5);
    B(x, '#7aa6e2', 5, 6, 9, 1);
    B(x, '#8a5530', 1, 11, 14, 2);
  },
  sauna: (x) => {
    B(x, '#6b3d20', 2, 7, 12, 8);
    for (const j of [7, 10, 13]) B(x, '#c58448', 2, j, 12, 2);
    B(x, '#3a2018', 6, 9, 4, 6);
    B(x, '#ffb347', 7, 10, 2, 2);
    for (let i = 0; i < 6; i++) B(x, '#b2402f', 1 + i, 6 - i, 14 - i * 2, 1);
    B(x, '#55565e', 11, 0, 2, 5);
  },
  coin: (x) => {
    B(x, '#8a5a10', 4, 1, 8, 14);
    B(x, '#8a5a10', 2, 3, 12, 10);
    B(x, '#ffc93c', 4, 2, 8, 12);
    B(x, '#ffc93c', 3, 4, 10, 8);
    B(x, '#fff0a0', 5, 3, 3, 2);
    B(x, '#b87c12', 7, 5, 2, 6);
  },
  axe: (x) => {
    for (let i = 0; i < 11; i++) B(x, i % 3 ? '#a86b3c' : '#c98a52', 3 + i, 13 - i, 2, 2);
    B(x, '#59616b', 8, 1, 4, 7);
    B(x, '#aeb8c2', 5, 1, 5, 7);
    B(x, '#eef3f6', 4, 2, 2, 5);
  },
  bag: (x) => {
    B(x, '#5c3420', 3, 3, 10, 12);
    B(x, '#a8623a', 4, 4, 8, 10);
    B(x, '#c9824f', 4, 4, 8, 4);
    B(x, '#ffc93c', 7, 7, 2, 2);
    B(x, '#5c3420', 6, 1, 4, 2);
    B(x, '#8a4c2d', 5, 10, 6, 3);
  },
  crew: (x) => {
    B(x, '#2f6fb0', 4, 1, 8, 4);
    B(x, '#4f97dc', 4, 1, 8, 2);
    B(x, '#eab98c', 5, 5, 6, 4);
    B(x, '#3b2418', 6, 6, 1, 1);
    B(x, '#3b2418', 9, 6, 1, 1);
    B(x, '#7a4a2c', 5, 8, 6, 2);
    B(x, '#c5463a', 3, 10, 10, 5);
    B(x, '#8e2c28', 7, 10, 2, 5);
  },
  crewAxe: (x) => {
    I.axe(x);
    B(x, '#4f97dc', 10, 10, 5, 5);
    B(x, '#eef3f6', 12, 11, 1, 3);
    B(x, '#eef3f6', 11, 12, 3, 1);
  },
  wagon: (x) => {
    B(x, '#7d2430', 1, 5, 14, 7);
    B(x, '#c9484a', 1, 5, 14, 2);
    B(x, '#dfae6e', 3, 2, 4, 3);
    B(x, '#dfae6e', 8, 2, 4, 3);
    B(x, '#2b2c33', 3, 11, 3, 3);
    B(x, '#2b2c33', 10, 11, 3, 3);
  },
  engine: (x) => {
    B(x, '#b83c3c', 3, 6, 9, 5);
    B(x, '#e46a55', 3, 6, 9, 2);
    B(x, '#2b2c33', 2, 1, 4, 5);
    B(x, '#7d2430', 10, 2, 5, 9);
    B(x, '#9fd0e0', 11, 4, 3, 3);
    B(x, '#2b2c33', 3, 11, 4, 4);
    B(x, '#2b2c33', 9, 11, 4, 4);
  },
  road: (x) => {
    B(x, '#8b8791', 0, 0, 16, 16);
    for (let j = 0; j < 4; j++)
      for (let i = -1; i < 3; i++) B(x, (i + j) % 2 ? '#aeaab2' : '#9d99a3', i * 7 + (j % 2) * 3, j * 4, 6, 3);
  },
};
// a slice of a log, the badge for prestige. The number goes on top of it
const slice = mk(24, 24, (x) => {
  for (let j = 0; j < 24; j++)
    for (let i = 0; i < 24; i++) {
      const a = Math.atan2(j - 11.5, i - 11.5),
        l = Math.hypot(i - 11.5, j - 11.5) + 0.35 * Math.sin(a * 9),
        lit = i + j < 21;
      if (l > 11.6) continue;
      const c =
        l > 10.7
          ? '#3b241b'
          : l > 8.9
            ? lit
              ? '#a5683c'
              : '#6d4329'
            : l > 8
              ? '#ffe9b8'
              : l > 6.4 && l < 7.2
                ? '#d79f58'
                : l > 4 && l < 4.7
                  ? '#e2b26d'
                  : lit
                    ? '#ffdc97'
                    : '#f5c97c';
      B(x, c, i, j);
    }
});
export const icon = {};
for (const k in I) icon[k] = mk(16, 16, I[k]);
export const url = {};
for (const k in icon) url[k] = icon[k].toDataURL();
url.slice = slice.toDataURL();
// ---------- buildings, 48 wide on 48 of ground ----------
function shed(x, roof, open = true) {
  x.fillStyle = 'rgba(12,20,16,.34)';
  x.fillRect(3, 38, 45, 25);
  B(x, '#2a1d1b', 7, 34, 34, 25);
  for (const a of [5, 40]) {
    B(x, '#3f2820', a, 30, 4, 32);
    B(x, '#7c5136', a, 30, 2, 32);
  }
  if (!open) B(x, '#8a5a38', 9, 36, 31, 23);
  for (let j = 0; j < 23; j++) {
    const w = 34 + Math.min(12, j),
      l = 24 - w / 2;
    for (let i = 0; i < w; i++) {
      const s = (i + (j >> 2) * 3) % 6;
      B(
        x,
        j < 2 ? roof[3] : s === 0 ? roof[0] : j % 5 === 4 ? roof[0] : i < w * 0.45 ? roof[2] : roof[1],
        l + i,
        11 + j,
      );
    }
  }
  B(x, roof[0], 1, 34, 46, 2);
}
function tent(x, c, d) {
  x.fillStyle = 'rgba(12,20,16,.34)';
  x.fillRect(3, 38, 45, 25);
  B(x, '#2a2420', 7, 34, 34, 25);
  for (const a of [5, 40]) B(x, '#5d4030', a, 34, 3, 28);
  for (let j = 0; j < 27; j++) {
    const w = 4 + j * 1.7,
      l = 24 - w / 2;
    for (let i = 0; i < w; i++)
      B(
        x,
        Math.abs(i - w / 2) < 1 ? d : i < w / 2 ? c[(i + j * 2) % 9 === 0 ? 1 : 2] : c[(i * 2 + j) % 7 === 0 ? 0 : 1],
        l + i,
        8 + j,
      );
  }
  B(x, c[0], 1, 35, 46, 2);
}
const put = (x, k, a, b) => x.drawImage(icon[k], a, b);
const HOUSE = {
  saw: (x) => {
    shed(x, ['#43222a', '#6b3a3c', '#84504a', '#a87264']);
    B(x, '#6f7f6d', 9, 48, 30, 6);
    B(x, '#98a892', 9, 48, 30, 2);
    put(x, 'log', -2, 34);
    put(x, 'log', -2, 45);
    put(x, 'plank', 34, 36);
    put(x, 'plank', 33, 47);
  },
  chair: (x) => {
    tent(x, ['#97806f', '#bda491', '#d9c4ae'], '#f0e2cf');
    put(x, 'chair', 9, 44);
    put(x, 'chair', 24, 44);
  },
  table: (x) => {
    shed(x, ['#1f3a5c', '#2f5a88', '#4379ad', '#7fb0da']);
    put(x, 'table', 9, 44);
    put(x, 'table', 25, 44);
  },
  bed: (x) => {
    shed(x, ['#1e4a3a', '#2f6e52', '#469070', '#86c8a2']);
    put(x, 'bed', 8, 45);
    put(x, 'bed', 25, 45);
  },
  kiln: (x) => {
    x.fillStyle = 'rgba(12,20,16,.34)';
    x.fillRect(5, 50, 42, 13);
    for (let j = 0; j < 40; j++) {
      const w = Math.round(38 * Math.sqrt(Math.min(1, (j + 3) / 30)));
      for (let i = 0; i < w; i++) {
        const m = ((j >> 2) % 2) * 4;
        B(
          x,
          j % 4 === 3 || (i + m) % 8 === 7 ? '#7a4a35' : i < w * 0.4 ? '#d08a5c' : i < w * 0.75 ? '#b26d48' : '#8f5239',
          24 - w / 2 + i,
          20 + j,
        );
      }
    }
    B(x, '#3a2018', 15, 40, 18, 20);
    B(x, '#ff7a2a', 18, 46, 12, 14);
    B(x, '#ffd05a', 21, 51, 6, 9);
    B(x, '#4a3a38', 18, 14, 12, 8);
    put(x, 'coal', 33, 47);
    put(x, 'log', -1, 46);
  },
  sauna: (x) => {
    x.fillStyle = 'rgba(12,20,16,.34)';
    x.fillRect(4, 44, 44, 19);
    for (let j = 0; j < 7; j++) {
      B(x, '#6b3d20', 4, 33 + j * 4, 40, 4);
      B(x, '#c58448', 4, 33 + j * 4, 40, 3);
      B(x, '#e2a967', 4, 33 + j * 4, 40, 1);
      B(x, '#f6d59a', 3, 33 + j * 4, 2, 3);
      B(x, '#f6d59a', 43, 33 + j * 4, 2, 3);
    }
    B(x, '#2a1712', 18, 41, 12, 20);
    B(x, '#ffb347', 34, 42, 6, 6);
    B(x, '#ffb347', 9, 42, 6, 6);
    for (let j = 0; j < 22; j++) {
      const w = 26 + j;
      for (let i = 0; i < w; i++)
        B(x, j % 5 === 4 ? '#5a1d1a' : i < w * 0.5 ? '#c24a38' : '#983228', 24 - w / 2 + i, 12 + j);
    }
    B(x, '#7d7f88', 32, 3, 7, 14);
    B(x, '#a9abb3', 32, 3, 3, 14);
  },
  shop: (x) => {
    x.fillStyle = 'rgba(12,20,16,.34)';
    x.fillRect(3, 40, 45, 23);
    B(x, '#5a3524', 4, 28, 40, 33);
    B(x, '#86553a', 6, 30, 36, 15);
    B(x, '#ffd98a', 9, 32, 12, 9);
    B(x, '#ffd98a', 26, 32, 12, 9);
    B(x, '#c58448', 2, 47, 44, 13);
    B(x, '#efba74', 2, 47, 44, 3);
    for (let i = 0; i < 46; i++) {
      const s = ((i / 6) | 0) % 2;
      B(x, s ? '#f3ead8' : '#d1463c', 1 + i, 14, 1, 14 + (i % 6 > 0 && i % 6 < 5 ? 3 : 1));
      B(x, s ? '#ffffff' : '#ee7060', 1 + i, 14, 1, 2);
    }
    put(x, 'coin', 16, 48);
  },
};
export const house = {};
for (const k in HOUSE) {
  house[k] = mk(48, 64, HOUSE[k]);
  url['b_' + k] = house[k].toDataURL();
}
export const blade = [0, 1].map((f) =>
  mk(14, 14, (x) => {
    for (let j = 0; j < 14; j++)
      for (let i = 0; i < 14; i++) {
        const l = Math.hypot(i - 6.5, j - 6.5),
          a = Math.atan2(j - 6.5, i - 6.5) * 6 + f * 3;
        if (l < 6 + (Math.sin(a) > 0 ? 1 : 0))
          B(x, l < 1.6 ? '#3a3d44' : l > 5 ? '#eef3f6' : (i + j) % 3 ? '#b8c2ca' : '#97a2ac', i, j);
      }
  }),
);
// ---------- train ----------
export const engine = mk(64, 36, (x) => {
  B(x, '#2b2c33', 2, 28, 60, 3);
  B(x, '#7d2430', 2, 6, 22, 22);
  B(x, '#a93540', 2, 6, 22, 4);
  B(x, '#9fd0e0', 6, 12, 6, 7);
  B(x, '#9fd0e0', 15, 12, 5, 7);
  B(x, '#3a2a2c', 0, 3, 26, 4);
  B(x, '#c9484a', 24, 12, 30, 15);
  B(x, '#ee7a62', 24, 13, 30, 4);
  B(x, '#8e2f36', 24, 24, 30, 3);
  for (const a of [30, 40, 50]) B(x, '#ffc93c', a, 12, 2, 15);
  B(x, '#2b2c33', 46, 2, 7, 10);
  B(x, '#4a4c56', 45, 1, 9, 3);
  B(x, '#ffc93c', 33, 8, 6, 4);
  B(x, '#fff0a0', 54, 14, 4, 5);
  B(x, '#4a4c56', 54, 24, 8, 6);
  for (const a of [6, 18, 32, 44]) {
    B(x, '#17181d', a, 25, 9, 9);
    B(x, '#8d8f99', a + 2, 27, 5, 5);
    B(x, '#17181d', a + 4, 29, 1, 1);
  }
});
export const wagon = mk(46, 30, (x) => {
  B(x, '#5b1a26', 1, 6, 44, 17);
  B(x, '#9a2f38', 1, 6, 44, 14);
  for (let i = 3; i < 44; i += 7) B(x, '#7d2430', i, 7, 2, 13);
  B(x, '#d8605a', 0, 4, 46, 3);
  for (const a of [6, 31]) {
    B(x, '#17181d', a, 20, 9, 9);
    B(x, '#8d8f99', a + 2, 22, 5, 5);
  }
  B(x, '#2b2c33', 0, 21, 46, 2);
});
// ---------- people ----------
export const LOOK = [
  ['#d1463c', '#7a3b22', '#47586e'],
  ['#4f97dc', '#2f6fb0', '#5b4636'],
  ['#e8a93a', '#a85f22', '#3f4f63'],
  ['#5aa04a', '#2f6e3c', '#5b4636'],
  ['#b588da', '#6d4698', '#3f4f63'],
  ['#ef8a3c', '#93452a', '#47586e'],
];
export function man(x, X, Y, o) {
  const [hat, coat, legs] = o.look,
    f = o.moving ? Math.floor(o.step / 5) % 4 : 0,
    up = f % 2,
    L = (c, a, b, w, h) => B(x, c, X + (o.dir < 0 ? -a - w : a), Y + b, w, h);
  X |= 0;
  Y |= 0;
  x.fillStyle = 'rgba(15,10,20,.32)';
  x.fillRect(X - 5, Y - 1, 10, 3);
  L(legs, -3, -5, 2, f === 1 ? 4 : 5);
  L(legs, 1, -5, 2, f === 3 ? 4 : 5);
  L('#2b1d18', -3, f === 1 ? -2 : -1, 3, 1);
  L('#2b1d18', 1, f === 3 ? -2 : -1, 3, 1);
  L(coat, -4, -12 - up, 8, 7);
  L(hat, -4, -12 - up, 3, 7);
  L('#eab98c', -3, -17 - up, 6, 5);
  L('#7a4a2c', -1, -14 - up, 5, 3);
  L('#2b1d18', 1, -16 - up, 1, 1);
  L(hat, -4, -20 - up, 8, 3);
  L(hat, -3, -21 - up, 5, 1);
  if (o.load)
    for (let i = 0; i < Math.min(3, o.load); i++) {
      L('#7a4a2c', -8, -14 - up - i * 3, 13, 3);
      L('#f0cd8c', 5, -14 - up - i * 3, 2, 3);
    }
  if (o.axe) {
    if (o.swing > 0) {
      const k = 1 - o.swing / 0.2;
      L('#a86b3c', 3, -14 + k * 8, 8, 2);
      L('#dfe6ea', 10, -17 + k * 9, 4, 6);
    } else {
      L('#a86b3c', 4, -15 - up, 2, 10);
      L('#dfe6ea', 4, -18 - up, 5, 4);
    }
  }
}
