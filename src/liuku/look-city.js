// Draws the city: walls, roofs, street, billboards, sky and flying cars. The map itself is in city.js.
// Everything is merged into a few meshes. Windows, light strips and the wet street are made in the shaders,
// so a building is only five flat faces.
import * as THREE from 'three';
import { ALLEY, BLOCK, BLOCKS, EDGE, PITCH } from './city.js';

const RED = '#ff2348',
  CYAN = '#29b6ff',
  BLUE = '#1c6cff',
  TILE = 16, // metres in one wall picture
  // the layers of the wall picture
  SMALL = 0,
  RIBBON = 1,
  PANEL = 2,
  HOUSE = 3,
  SHOP = 4,
  ROOF = 5,
  DECK = 6,
  METAL = 7,
  // the blocks on the outer wall: metal too, with warning marks from the shader
  WARN = 8, // the two sides that face along the wall
  VENT = 9; // the side towards the city

const colours = new Map();
const lin = (c) => {
  if (!colours.has(c)) colours.set(c, new THREE.Color(c));
  return colours.get(c);
};
function dice(seed) {
  let s = Math.floor(seed * 2147483000) + 1;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  r.in = (a, b) => a + r() * (b - a);
  r.of = (list) => list[Math.floor(r() * list.length)];
  return r;
}
const paper = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d', { willReadFrequently: true });
};
const font = (px) => `900 ${px}px "Arial Black","Segoe UI",sans-serif`;

// ---------- pictures ----------
// Colour from one canvas and the amount of light from another, put into the alpha channel
function mixed(colour, light, n) {
  const a = colour.getImageData(0, 0, n, n).data,
    b = light.getImageData(0, 0, n, n).data;
  for (let i = 0; i < a.length; i += 4) a[i + 3] = b[i];
  return a;
}
function wallPictures(n) {
  const all = new Uint8Array(n * n * 4 * 8),
    r = dice(0.37),
    c = paper(n, n),
    e = paper(n, n),
    k = n / TILE;
  // x, y in metres, y from the bottom. light: how much this shines, or how much window it is
  const box = (x, y, w, h, colour, light = 0) => {
    c.fillStyle = colour;
    c.fillRect(x * k, n - (y + h) * k, w * k, h * k);
    e.fillStyle = `rgb(${light * 255},${light * 255},${light * 255})`;
    e.fillRect(x * k, n - (y + h) * k, w * k, h * k);
  };
  const shade = (x, y, w, h, colour) => {
    c.fillStyle = colour;
    c.fillRect(x * k, n - (y + h) * k, w * k, h * k);
  };
  const dirt = (amount) => {
    for (let i = 0; i < 90; i++) {
      const w = r.in(0.05, 0.5),
        h = r.in(0.6, 4);
      shade(r.in(0, 15.5), r.in(0, 16 - h), w, h, `rgba(6,10,50,${r.in(0.03, amount)})`);
    }
  };
  const bolts = (x, y, w, h, colour) => {
    for (const [a, b] of [
      [0.1, 0.1],
      [w - 0.16, 0.1],
      [0.1, h - 0.16],
      [w - 0.16, h - 0.16],
    ])
      shade(x + a, y + b, 0.07, 0.07, colour);
  };
  const panel = (x, y, w, h, colour) => {
    box(x, y, w, h, '#1a2a66');
    box(x + 0.04, y + 0.04, w - 0.08, h - 0.08, colour);
    shade(x + 0.04, y + h - 0.1, w - 0.08, 0.06, 'rgba(190,215,255,.35)');
    shade(x + 0.04, y + 0.04, w - 0.08, 0.06, 'rgba(0,0,40,.35)');
  };
  const pipe = (x, y, w, h) => {
    const up = h > w,
      t = up ? w : h;
    box(x, y, w, h, '#27408f');
    if (up) shade(x + t * 0.2, y, t * 0.3, h, '#86aaf5');
    else shade(x, y + t * 0.5, w, t * 0.3, '#86aaf5');
    for (let i = 0.6; i < (up ? h : w); i += 2)
      up ? box(x - 0.05, y + i, w + 0.1, 0.14, '#6a86d8') : box(x + i, y - 0.05, 0.14, h + 0.1, '#6a86d8');
  };
  // a window with blinds, plants or somebody behind it
  const glass = (x, y, w, h, frame) => {
    box(x - 0.08, y - 0.08, w + 0.16, h + 0.16, frame);
    shade(x - 0.14, y - 0.16, w + 0.28, 0.09, '#93b2ff');
    box(x, y, w, h, '#ffffff', 1);
    const kind = r();
    if (kind < 0.4)
      for (let i = 0; i < h * r.in(0.4, 1); i += 0.16) shade(x, y + h - i - 0.06, w, 0.06, 'rgba(20,40,110,.55)');
    else if (kind < 0.6) shade(x, y, w * r.in(0.2, 0.5), h, 'rgba(40,60,130,.55)');
    else if (kind < 0.72) {
      const px = x + w * r.in(0.3, 0.7);
      shade(px - 0.2, y, 0.4, 0.75, '#101a44');
      shade(px - 0.13, y + 0.78, 0.26, 0.28, '#101a44');
    } else if (kind < 0.85) for (let i = 0; i < 4; i++) shade(x + r() * w * 0.8, y, 0.16, r.in(0.2, 0.8), '#1b3a70');
    shade(x, y + h * 0.75, w, h * 0.25, 'rgba(255,255,255,.25)');
    shade(x + w / 2 - 0.03, y, 0.06, h, frame);
  };
  const paint = [];
  paint[SMALL] = () => {
    box(0, 0, 16, 16, '#4c6bc4');
    for (let y = 0; y < 16; y += 4)
      for (let x = 0; x < 16; x += 2) {
        panel(x, y, 2, 4, r.of(['#4a68c0', '#5272cc', '#4662b6']));
        glass(x + 0.4, y + 1.2, 1.2, 1.9, '#22357c');
        if (r() < 0.25) for (let i = 0; i < 4; i++) shade(x + 0.5, y + 0.3 + i * 0.13, 1, 0.06, '#20306f');
      }
    dirt(0.16);
  };
  paint[RIBBON] = () => {
    box(0, 0, 16, 16, '#3f5cb4');
    for (let y = 0; y < 16; y += 4) {
      for (let x = 0; x < 16; x += 4) panel(x, y, 4, 1.3, r.of(['#4d6cc6', '#5675d0', '#4865bc']));
      for (let x = 0; x < 16; x += 2) glass(x + 0.1, y + 1.45, 1.8, 2.2, '#1d2f74');
    }
    dirt(0.14);
  };
  paint[PANEL] = () => {
    box(0, 0, 16, 16, '#4463bc');
    for (let y = 0; y < 16; y += 4)
      for (let x = 0; x < 16; x += 4) {
        const t = r();
        if (t < 0.45) {
          panel(x, y, 4, 4, '#4a69c4');
          glass(x + 0.5, y + 1.1, 1.2, 1.9, '#1d2f74');
          glass(x + 2.3, y + 1.1, 1.2, 1.9, '#1d2f74');
        } else if (t < 0.75) {
          panel(x, y, 2.4, 4, '#4f6fcb');
          bolts(x, y, 2.4, 4, '#a8c2ff');
          panel(x + 2.4, y, 1.6, 2, '#415eb4');
          panel(x + 2.4, y + 2, 1.6, 2, '#5776d2');
          for (let i = 0; i < 6; i++) shade(x + 2.65, y + 2.4 + i * 0.2, 1.1, 0.1, '#1a2a66');
          c.fillStyle = 'rgba(180,205,255,.5)';
          c.font = font(0.8 * k);
          c.fillText(String(Math.floor(r.in(10, 99))), (x + 0.4) * k, n - (y + 2.7) * k);
        } else {
          panel(x, y, 4, 2, '#4562b8');
          panel(x, y + 2, 4, 2, '#4d6bc4');
          pipe(x + 0.5, y, 0.24, 4);
          pipe(x + 0.95, y, 0.16, 4);
          box(x + 2, y + 0.7, 1.3, 1.6, '#2a4190');
          shade(x + 2.1, y + 0.8, 1.1, 1.4, '#5f7fdc');
          shade(x + 2.3, y + 1.9, 0.7, 0.09, '#ff4a62');
        }
      }
    pipe(0, 3.9, 16, 0.2);
    pipe(0, 11.9, 16, 0.2);
    dirt(0.2);
  };
  paint[HOUSE] = () => {
    // the low houses are violet brick, so one knows them from far away
    box(0, 0, 16, 16, '#54409a');
    for (let y = 0; y < 16; y += 0.4)
      for (let x = (Math.round(y / 0.4) % 2) * 0.5 - 0.5; x < 16; x += 1)
        shade(x + 0.03, y + 0.03, 0.94, 0.34, r.of(['#7356bd', '#7d5cc6', '#6a50b2', '#8562c8']));
    for (let y = 0; y < 16; y += 4)
      for (let x = 0; x < 16; x += 2) if (r() < 0.75) glass(x + 0.35, y + 1.2, 1.3, 1.8, '#35236c');
    dirt(0.18);
  };
  paint[SHOP] = () => {
    box(0, 0, 16, 16, '#33498f');
    for (let row = 0; row < 4; row++)
      for (let x = 0; x < 16; x += 4) {
        const y = row * 4,
          t = r(),
          hue = r.of(['#ff3155', '#2fa8ff', '#5b8cff', '#46d9ff', '#ff5a7a']);
        panel(x, y, 4, 4, '#3b54a6');
        if (t < 0.42) {
          // an open shop
          box(x + 0.3, y + 0.5, 2.3, 2.2, '#9fd8ff', 0.75);
          for (let i = 0; i < 9; i++)
            box(x + 0.4 + r() * 1.9, y + 0.5 + Math.floor(r() * 3) * 0.7, r.in(0.15, 0.35), 0.45, hue, 0.8);
          box(x + 0.3, y + 1.15, 2.3, 0.06, '#1a2a66');
          box(x + 0.3, y + 1.85, 2.3, 0.06, '#1a2a66');
          box(x + 2.8, y, 1, 2.6, '#18245c');
          box(x + 2.9, y + 0.1, 0.8, 2.4, '#5fb4ff', 0.45);
          for (let i = 0; i < 7; i++) box(x + 0.2 + i * 0.52, y + 2.75, 0.27, 0.4, hue, 0.35);
        } else if (t < 0.75) {
          // a closed shutter with spray paint
          box(x + 0.4, y, 3.2, 2.8, '#2a3d85');
          for (let i = 0; i < 2.8; i += 0.18) shade(x + 0.4, y + i, 3.2, 0.08, '#6483da');
          c.save();
          c.translate((x + 2) * k, n - (y + 1.4) * k);
          c.rotate(-0.12);
          c.textAlign = 'center';
          c.font = font(1.05 * k);
          c.lineWidth = 0.16 * k;
          c.strokeStyle = '#0b1238';
          const word = r.of(['LIU', 'MIAU', 'UP!', 'HEI', '404', 'BOO']);
          c.strokeText(word, 0, 0.4 * k);
          c.fillStyle = hue;
          c.fillText(word, 0, 0.4 * k);
          c.restore();
        } else {
          box(x + 0.5, y, 1.2, 2.5, '#16225a');
          box(x + 0.6, y + 0.1, 1, 2.3, '#4560b5');
          box(x + 0.8, y + 1.5, 0.6, 0.6, '#bfe8ff', 0.7);
          pipe(x + 2.2, y, 0.25, 4);
          box(x + 2.7, y + 0.9, 1, 1.3, '#22357c');
          shade(x + 2.8, y + 1, 0.8, 1.1, '#5d7bd4');
        }
        box(x + 0.3, y + 3.3, 3.4, 0.09, hue, 0.9);
      }
    dirt(0.12);
  };
  paint[ROOF] = () => {
    box(0, 0, 16, 16, '#6a78c8');
    for (let y = 0; y < 16; y += 2)
      for (let x = 0; x < 16; x += 2) panel(x, y, 2, 2, r.of(['#7482d2', '#6b79c8', '#7f8edc']));
    dirt(0.1);
  };
  paint[DECK] = () => {
    box(0, 0, 16, 16, '#3a55ab');
    for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x += 4) panel(x, y, 4, 4, r.of(['#3f5bb4', '#4562bd']));
    dirt(0.15);
  };
  paint[METAL] = () => {
    box(0, 0, 16, 16, '#2b408c');
    for (let y = 0; y < 16; y += 2)
      for (let x = 0; x < 16; x += 2) {
        panel(x, y, 2, 2, r.of(['#3a54a8', '#4260b8']));
        bolts(x, y, 2, 2, '#9ab8ff');
      }
    dirt(0.15);
  };
  paint.forEach((f, i) => {
    f();
    all.set(mixed(c, e, n), i * n * n * 4);
  });
  const t = new THREE.DataArrayTexture(all, n, n, 8);
  return finish(t);
}
function finish(t) {
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// One block of the city from above, with half of every street around it. Alpha: how wet it is
function streetPicture(n) {
  const c = paper(n, n),
    e = paper(n, n),
    r = dice(0.71),
    k = n / PITCH,
    mid = PITCH / 2,
    edge = BLOCK / 2 + 2.2;
  const rect = (x, z, w, d, colour) => {
    c.fillStyle = colour;
    c.fillRect((x + mid) * k, (z + mid) * k, w * k, d * k);
  };
  rect(-mid, -mid, PITCH, PITCH, '#26377c');
  for (let i = 0; i < 9000; i++)
    rect(r.in(-mid, mid), r.in(-mid, mid), 0.07, 0.07, r() < 0.5 ? 'rgba(120,150,235,.35)' : 'rgba(5,8,40,.4)');
  for (let i = 0; i < 26; i++)
    rect(r.in(-mid, mid), r.in(-mid, mid), r.in(1, 4), r.in(1, 4), `rgba(10,16,60,${r.in(0.1, 0.35)})`);
  // the pavement and the block
  rect(-edge, -edge, edge * 2, edge * 2, '#86a5ff');
  rect(-edge + 0.18, -edge + 0.18, edge * 2 - 0.36, edge * 2 - 0.36, '#22316f');
  for (let x = -17; x < 17; x += 1)
    for (let z = -17; z < 17; z += 1) rect(x + 0.03, z + 0.03, 0.94, 0.94, r.of(['#364689', '#3a4c93', '#324181']));
  // alleys: long plates with a drain in the middle
  for (const [w, d] of [
    [ALLEY, BLOCK],
    [BLOCK, ALLEY],
  ]) {
    rect(-w / 2, -d / 2, w, d, '#26357a');
    for (let i = -15; i < 15; i += 1.5)
      w < d
        ? rect(-w / 2, i + 0.04, w, 1.42, r.of(['#33468f', '#384c98']))
        : rect(i + 0.04, -d / 2, 1.42, d, r.of(['#33468f', '#384c98']));
    w < d ? rect(-0.3, -15, 0.6, 30, '#141f52') : rect(-15, -0.3, 30, 0.6, '#141f52');
    for (let i = -15; i < 15; i += 0.4)
      w < d ? rect(-0.3, i, 0.6, 0.14, '#5b74c8') : rect(i, -0.3, 0.14, 0.6, '#5b74c8');
  }
  // marks on the road. Every one is drawn on all four sides
  const around = (x, z, w, d, colour) => {
    for (const s of [0, 1]) {
      rect(x, s ? z : -z - d, w, d, colour);
      rect(s ? z : -z - d, x, d, w, colour);
    }
  };
  around(-13, edge + 0.7, 26, 0.13, '#7f9cf0');
  for (let x = -12; x < 10; x += 4.2) around(x, mid - 0.13, 2.4, 0.26, '#c8dcff');
  for (const s of [-1, 1])
    for (let i = 0; i < 5; i++) around(s * 13.4 - 1.5, edge + 0.55 + i * 1.12, 3, 0.62, '#c3d6ff');
  // steam comes up from these
  for (const [x, z] of [
    [-6, 20],
    [20, 5],
  ]) {
    c.fillStyle = '#141f52';
    c.beginPath();
    c.arc((x + mid) * k, (z + mid) * k, 0.62 * k, 0, 7);
    c.fill();
    for (let i = -2; i < 3; i++) rect(x - 0.4, z + i * 0.2 - 0.05, 0.8, 0.09, '#6e88d8');
  }
  // puddles
  e.fillStyle = 'rgb(60,60,60)';
  e.fillRect(0, 0, n, n);
  for (let i = 0; i < 46; i++) {
    const x = r() * n,
      y = r() * n,
      q = r.in(0.8, 3.4) * k;
    // near an edge it is drawn on the other side too, so the picture repeats without a seam
    for (const a of [-n, 0, n])
      for (const b of [-n, 0, n]) {
        if (x + a + q * 2 < 0 || y + b + q < 0 || x + a - q * 2 > n || y + b - q > n) continue;
        e.save();
        e.translate(x + a, y + b);
        e.scale(1 + (i % 3) * 0.4, 1);
        const g = e.createRadialGradient(0, 0, 0, 0, 0, q);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.7, 'rgba(255,255,255,.9)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        e.fillStyle = g;
        e.fillRect(-q, -q, q * 2, q * 2);
        e.restore();
      }
  }
  return finish(new THREE.DataTexture(mixed(c, e, n), n, n));
}

// ---------- billboards ----------
const slope = (g, w, h, a, b, flat) => {
  const G = flat ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, 0, w * 0.3, h);
  G.addColorStop(0, a);
  G.addColorStop(1, b);
  g.fillStyle = G;
  g.fillRect(0, 0, w, h);
};
const rays = (g, x, y, colour) => {
  g.fillStyle = colour;
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * 1200, y + Math.sin(a) * 1200);
    g.lineTo(x + Math.cos(a + 0.2) * 1200, y + Math.sin(a + 0.2) * 1200);
    g.fill();
  }
};
const speedLines = (g, w, h) => {
  g.fillStyle = 'rgba(255,255,255,.16)';
  for (let x = -h; x < w; x += 95) {
    g.beginPath();
    for (const [a, b] of [
      [x, h],
      [x + 40, h],
      [x + 40 + h * 0.6, 0],
      [x + h * 0.6, 0],
    ])
      g.lineTo(a, b);
    g.fill();
  }
};
// words that always fit: made smaller until they do
const words = (g, text, x, y, px, wide, colour = '#fff', style = '') => {
  g.textAlign = 'center';
  g.fillStyle = colour;
  do g.font = style + font(px);
  while (g.measureText(text).width > wide && (px -= 2) > 8);
  g.fillText(text, x, y);
};
const cat = (g, x, y, s) => {
  const poly = (colour, list) => {
    g.fillStyle = colour;
    g.beginPath();
    for (const [a, b] of list) g.lineTo(x + a * s, y + b * s);
    g.fill();
  };
  poly('#0b1238', [
    [-250, 60],
    [-274, -300],
    [-74, -160],
    [74, -160],
    [274, -300],
    [250, 60],
    [190, 220],
    [70, 300],
    [-70, 300],
    [-190, 220],
  ]);
  for (const k of [-1, 1])
    poly('#ff4d70', [
      [k * 244, -245],
      [k * 235, -100],
      [k * 130, -160],
    ]);
  poly('#6fe3ff', [
    [-234, -40],
    [234, -40],
    [206, 110],
    [46, 110],
    [0, 70],
    [-46, 110],
    [-206, 110],
  ]);
  poly('#ffffff', [
    [-194, -20],
    [-84, -20],
    [-144, 90],
    [-179, 90],
  ]);
  g.strokeStyle = '#ffd3dc';
  g.lineWidth = 12 * s;
  g.beginPath();
  for (const [a, b] of [
    [-50, 180],
    [-22, 212],
    [0, 180],
    [22, 212],
    [50, 180],
  ])
    g.lineTo(x + a * s, y + b * s);
  g.stroke();
};
const zombie = (g, x, y, s) => {
  const b = (colour, a, c, w, h) => {
    g.fillStyle = colour;
    g.fillRect(x + a * s, y + c * s, w * s, h * s);
  };
  b('#2c8f6d', -110, -120, 220, 230);
  b('#1c5f58', -110, -120, 220, 50);
  b('#ff3348', -80, -40, 60, 60);
  b('#ff3348', 25, -30, 48, 48);
  b('#0b1238', -70, 45, 140, 40);
  for (let i = 0; i < 4; i++) b('#fff', -62 + i * 34, 45, 18, 16);
};
// kind: wide, square, tall, blade or note
const ADS = [
  [
    'wide',
    (g, w, h) => (
      slope(g, w, h, '#0a49d8', '#17b7ff'),
      speedLines(g, w, h),
      words(g, 'LIUKU', w / 2, h * 0.62, 210, w * 0.86, '#fff', 'italic '),
      words(g, 'WALLS ARE FOR SLIDING', w / 2, h * 0.86, 44, w * 0.86)
    ),
  ],
  [
    'wide',
    (g, w, h) => (
      slope(g, w, h, '#ff2348', '#a5093f'),
      rays(g, w * 0.5, h * 0.45, 'rgba(255,220,200,.13)'),
      words(g, 'SAUNA 24', w / 2, h * 0.58, 170, w * 0.9),
      words(g, 'TOO HOT FOR ZOMBIES', w / 2, h * 0.84, 46, w * 0.86, '#ffd9a0')
    ),
  ],
  [
    'wide',
    (g, w, h) => {
      slope(g, w, h, '#16309c', '#0a1550');
      g.strokeStyle = '#ff4a50';
      g.lineCap = 'round';
      g.lineWidth = 74;
      g.beginPath();
      g.arc(w / 2, -150, 390, 0.95, 2.2);
      g.stroke();
      g.strokeStyle = '#ffb29a';
      g.lineWidth = 12;
      g.beginPath();
      g.arc(w / 2, -150, 374, 1.1, 2.05);
      g.stroke();
      words(g, 'MAKKARA', w / 2, h * 0.5, 130, w * 0.86);
      words(g, 'NOW WITH 4% MEAT', w / 2, h * 0.93, 50, w * 0.86, '#7fd8ff');
    },
  ],
  [
    'wide',
    (g, w, h) => {
      slope(g, w, h, '#ff2450', '#6a0a44', true);
      rays(g, w * 0.25, h * 0.5, 'rgba(255,200,210,.16)');
      cat(g, w * 0.25, h * 0.5, 0.56);
      words(g, 'NEKO', w * 0.7, h * 0.56, 150, w * 0.5);
      words(g, 'NINE LIVES. ONE JACKET.', w * 0.7, h * 0.76, 40, w * 0.5, '#ffd3dc');
    },
  ],
  [
    'wide',
    (g, w, h) => {
      slope(g, w, h, '#0b1c70', '#1450d0');
      zombie(g, w * 0.2, h * 0.5, 0.95);
      g.strokeStyle = '#ff2348';
      g.lineWidth = 26;
      g.beginPath();
      g.arc(w * 0.2, h * 0.5, 150, 0, 7);
      g.moveTo(w * 0.2 - 105, h * 0.5 - 105);
      g.lineTo(w * 0.2 + 105, h * 0.5 + 105);
      g.stroke();
      words(g, 'ZOMBI-OFF', w * 0.69, h * 0.5, 100, w * 0.54);
      words(g, 'WORKS ON MOST UNCLES', w * 0.69, h * 0.7, 40, w * 0.54, '#8fe0ff');
    },
  ],
  [
    'wide',
    (g, w, h) => (
      slope(g, w, h, '#12e0ff', '#1356e8'),
      speedLines(g, w, h),
      words(g, 'NOVA', w / 2, h * 0.6, 220, w * 0.86, '#06103c'),
      words(g, 'SHOES THAT HATE THE GROUND', w / 2, h * 0.86, 42, w * 0.88)
    ),
  ],
  [
    'square',
    (g, w, h) => (
      slope(g, w, h, '#ff1f48', '#5a0838'),
      rays(g, w / 2, h * 0.42, 'rgba(255,190,200,.2)'),
      cat(g, w / 2, h * 0.42, 0.5),
      words(g, 'NEKO', w / 2, h * 0.94, 92, w * 0.8)
    ),
  ],
  [
    'square',
    (g, w, h) => (
      slope(g, w, h, '#0a3fd0', '#19b4ff'),
      speedLines(g, w, h),
      words(g, 'LIUKU', w / 2, h * 0.4, 140, w * 0.88, '#fff', 'italic '),
      words(g, 'FLOORS ARE', w / 2, h * 0.64, 60, w * 0.8, '#d6f4ff'),
      words(g, 'OVERRATED', w / 2, h * 0.82, 60, w * 0.8, '#d6f4ff')
    ),
  ],
  [
    'square',
    (g, w, h) => {
      slope(g, w, h, '#0c1a66', '#1b49e8');
      g.fillStyle = '#ffb060';
      for (let i = 5; i > 0; i--) {
        g.fillStyle = i % 2 ? '#ff7a50' : '#ffd0a0';
        g.beginPath();
        g.ellipse(w / 2, h * 0.36, i * 32, i * 21, 0, 0, 7);
        g.fill();
      }
      words(g, 'PULLA', w / 2, h * 0.8, 120, w * 0.84);
      words(g, 'BIGGER THAN YOUR HEAD', w / 2, h * 0.93, 34, w * 0.84, '#8fe0ff');
    },
  ],
  [
    'square',
    (g, w, h) => {
      slope(g, w, h, '#c40b3c', '#ff4a50');
      g.fillStyle = '#fff';
      g.fillRect(w * 0.32, h * 0.2, w * 0.3, h * 0.32);
      g.strokeStyle = '#fff';
      g.lineWidth = 16;
      g.strokeRect(w * 0.62, h * 0.26, w * 0.1, h * 0.16);
      g.fillStyle = '#7a0730';
      g.fillRect(w * 0.35, h * 0.2, w * 0.24, 14);
      words(g, 'KAHVI', w / 2, h * 0.77, 110, w * 0.84);
      words(g, 'SLEEP IS A BUG', w / 2, h * 0.92, 44, w * 0.84, '#ffe0c0');
    },
  ],
  ...[
    ['NOVA', '#0b2bb0', '#0a9bf0', '#fff'],
    ['LIUKU', '#ff2348', '#7a0838', '#fff'],
    ['SAUNA', '#0a1a66', '#1b49e8', '#ff7088'],
    ['BAR 4', '#ff3a4c', '#c00a46', '#fff'],
    ['KIOSKI', '#0c2a9c', '#0b1450', '#6fe3ff'],
  ].map(([text, a, b, colour]) => [
    'blade',
    (g, w, h) => {
      slope(g, w, h, a, b);
      const list = [...text.replace(' ', '')],
        step = (h - 40) / list.length;
      list.forEach((q, i) => words(g, q, w / 2, 24 + step * (i + 0.86), Math.min(116, step * 0.98), w * 0.86, colour));
    },
  ]),
  [
    'tall',
    (g, w, h) => (
      slope(g, w, h, '#ff1f48', '#5a0838'),
      rays(g, w / 2, h * 0.42, 'rgba(255,190,200,.2)'),
      cat(g, w / 2, h * 0.42, 0.6),
      words(g, 'NEKO', w / 2, h * 0.92, 110, w * 0.86)
    ),
  ],
  [
    'tall',
    (g, w, h) => {
      slope(g, w, h, '#0b2bb0', '#18a8ff');
      g.fillStyle = '#dff2ff';
      g.fillRect(w * 0.26, h * 0.16, w * 0.48, h * 0.32);
      g.fillStyle = '#0b1238';
      g.fillRect(w * 0.32, h * 0.23, w * 0.36, h * 0.1);
      g.fillStyle = '#ff2348';
      g.fillRect(w * 0.37, h * 0.255, w * 0.08, h * 0.05);
      g.fillRect(w * 0.55, h * 0.255, w * 0.08, h * 0.05);
      g.fillRect(w * 0.2, h * 0.1, w * 0.6, h * 0.07);
      g.fillRect(w * 0.42, h * 0.05, w * 0.16, h * 0.06);
      words(g, 'ROBO', w / 2, h * 0.66, 100, w * 0.8);
      words(g, 'MUMMO', w / 2, h * 0.79, 100, w * 0.8);
      words(g, 'KNITS AT 400 KM/H', w / 2, h * 0.91, 40, w * 0.84, '#c8f0ff');
    },
  ],
  [
    'tall',
    (g, w, h) => {
      slope(g, w, h, '#07113f', '#1238b8');
      speedLines(g, w, h);
      words(g, 'WALL', w / 2, h * 0.28, 130, w * 0.86, '#ff4a62');
      words(g, 'FOR RENT', w / 2, h * 0.43, 80, w * 0.86);
      words(g, 'NICE VIEW', w / 2, h * 0.64, 46, w * 0.8, '#7fd8ff');
      words(g, 'NO FLOOR', w / 2, h * 0.74, 46, w * 0.8, '#7fd8ff');
    },
  ],
  ...[
    ['LOST', 'CAT', 'WEARS VISOR', '#e8f2ff', '#0b1c66', '#ff2348'],
    ['NO', 'RUN', 'SLIDE ONLY', '#ff2348', '#fff', '#fff'],
    ['HOT', 'SOUP', 'VERY WET', '#1450d8', '#fff', '#9fe8ff'],
    ['UP', 'IS OUT', 'JUMP HERE', '#0b1450', '#5fd8ff', '#ff5a70'],
    ['BIT', 'ME?', 'CALL MOM', '#ff5a60', '#0b1238', '#fff'],
    ['DJ', 'HIRVI', 'TONIGHT', '#26b8ff', '#06103c', '#fff'],
  ].map(([a, b, d, back, one, two]) => [
    'note',
    (g, w, h) => {
      slope(g, w, h, back, back);
      g.strokeStyle = one;
      g.lineWidth = 5;
      g.strokeRect(8, 8, w - 16, h - 16);
      words(g, a, w / 2, h * 0.37, 80, w * 0.8, one);
      words(g, b, w / 2, h * 0.68, 80, w * 0.8, one);
      words(g, d, w / 2, h * 0.88, 28, w * 0.82, two);
    },
  ]),
];
const SIZES = { wide: [680, 410], square: [480, 403], blade: [160, 530], tall: [371, 530], note: [205, 290] };
function adPicture(n) {
  const g = paper(2048, 2048),
    list = { wide: [], square: [], blade: [], tall: [], note: [] };
  let x = 0,
    y = 0,
    row = 0;
  for (const [kind, f] of ADS) {
    const [w, h] = SIZES[kind];
    if (x + w > 2048 || (row && h !== row)) {
      x = 0;
      y += row;
    }
    row = h;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    f(g, w, h);
    // thin lines, as on a screen
    g.fillStyle = 'rgba(0,0,40,.1)';
    if (kind !== 'note') for (let i = 0; i < h; i += 6) g.fillRect(0, i, w, 2);
    g.restore();
    // half a dot in from the sides, so the next picture does not shine through
    list[kind].push([(x + 2) / 2048, 1 - (y + h - 2) / 2048, (x + w - 2) / 2048, 1 - (y + 2) / 2048]);
    x += w;
  }
  let canvas = g.canvas;
  if (n < 2048) {
    const s = paper(n, n);
    s.drawImage(canvas, 0, 0, n, n);
    canvas = s.canvas;
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return { map, list };
}

// ---------- shaders ----------
const NOISE = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`;
// puts code into a built-in material, so light, fog and shadows keep working
const patch = (material, uniforms, vertex, fragment) => {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    for (const [at, code] of Object.entries(vertex))
      s.vertexShader = s.vertexShader.replace(`#include <${at}>`, (m) =>
        at === 'project_vertex' ? code : m + '\n' + code,
      );
    for (const [at, code] of Object.entries(fragment))
      s.fragmentShader = s.fragmentShader.replace(`#include <${at}>`, (m) => m + '\n' + code);
  };
  material.customProgramCacheKey = () => Object.values(vertex).join() + Object.values(fragment).join();
  return material;
};
const wallMaterial = (U, map) =>
  patch(
    new THREE.MeshLambertMaterial(),
    { uTime: U.uTime, uWall: { value: map } },
    {
      common: `attribute vec4 loc; attribute vec4 look; attribute vec3 neon;
        varying vec4 vLoc; flat varying vec4 vLook; flat varying vec3 vNeon;`,
      begin_vertex: 'vLoc = loc; vLook = look; vNeon = neon;',
      // the skyline is far away: less fog, or nobody sees it
      fog_vertex: 'if (look.w < 0.0) vFogDepth *= 0.42;',
    },
    {
      common: `uniform float uTime; uniform highp sampler2DArray uWall;
        varying vec4 vLoc; flat varying vec4 vLook; flat varying vec3 vNeon; vec3 shine;
        ${NOISE}
        float line(float d, float w) { float a = max(fwidth(d), 0.004); return (1.0 - smoothstep(w - a * 0.5, w + a, d)) * min(1.0, 0.45 + w / a); }
        // half on, half off, with smooth edges
        float bars(float c) { return clamp((0.25 - abs(fract(c) - 0.5)) / max(fwidth(c), 0.004) + 0.5, 0.0, 1.0); }
        float inside(float d) { return clamp(0.5 - d / max(fwidth(d), 0.004), 0.0, 1.0); }`,
      map_fragment: `
        vec2 m = vLoc.xy, S = vLoc.zw, at = m;
        float layer = vLook.x, seed = floor(vLook.y * 997.0 + 0.5) / 997.0, slide = vLook.w, cover = 0.0;
        bool roof = vLook.z > 0.5, metal = layer > 6.5;
        // whole windows only: the picture is stretched a little to fit
        if (!roof && !metal) at *= vec2(max(1.0, floor(S.x / 2.0 + 0.51)) * 2.0 / S.x, max(1.0, floor(S.y / 4.0 + 0.51)) * 4.0 / S.y);
        vec2 q = at + vec2(floor(seed * 8.0) * 2.0, 0.0);
        bool shop = !roof && !metal && slide >= 0.0 && at.y < 4.0;
        if (shop) { layer = 4.0; q.y += 4.0 * floor(fract(seed * 7.3) * 4.0); }
        vec2 gx = dFdx(at) / 16.0, gy = dFdy(at) / 16.0;
        vec4 t = textureGrad(uWall, vec3(q.x / 16.0, -q.y / 16.0, layer), vec2(gx.x, -gx.y), vec2(gy.x, -gy.y));
        shine = vec3(0.0);
        if (shop) shine = t.rgb * t.a * 1.15;
        else if (!roof && !metal) {
          vec2 id = floor(vec2(q.x / 2.0, at.y / 4.0));
          float a = hash(id + seed * 91.0), b = hash(id.yx + seed * 47.0 + 5.0), row = hash(vec2(id.y, seed * 63.0));
          float lit = step(row < 0.16 ? 0.05 : row < 0.28 ? 0.8 : 0.46, a);
          vec3 c = mix(vec3(0.02, 0.22, 1.0), vec3(0.3, 0.8, 1.0), b * b);
          if (b > 0.93) c = vec3(1.0, 0.05, 0.12); else if (b > 0.86) c = vec3(1.0, 0.55, 0.25);
          shine = t.rgb * t.a * c * mix(0.03, 0.8 + 0.7 * fract(a * 17.0), lit);
          t.rgb *= 1.0 - 0.85 * t.a;
          // not every tower has the same blue
          float kind = fract(seed * 13.7);
          if (layer < 2.5) t.rgb *= kind < 0.35 ? vec3(0.4, 0.5, 0.72) : kind < 0.65 ? vec3(0.45, 0.85, 0.95) : kind < 0.82 ? vec3(0.85, 0.55, 0.9) : vec3(0.7);
        }
        diffuseColor.rgb *= t.rgb;
        // light strips on every corner and along the top
        float side = min(m.x, S.x - m.x), over = S.y - m.y, far = min(side, min(over, m.y));
        if (roof) {
          float big = step(abs(vLook.z - 2.0), 0.1);
          shine += vNeon * (line(far, 0.3) * 1.3 + exp(-far * 1.1) * 0.5);
          // the roofs one can reach: a glowing frame with moving arrows towards the middle
          if (big > 0.5) {
            shine += vNeon * line(abs(far - 1.5), 0.06) * 0.9 + t.rgb * vec3(0.3, 0.34, 0.75) * 0.5;
            vec2 o = abs(m - S * 0.5);
            float ring = max(o.x, o.y);
            shine += vec3(0.1, 0.55, 1.0) * (line(abs(ring - 2.2), 0.09) + line(abs(o.x + o.y - 1.5), 0.09)) * 0.9;
          }
        } else {
          shine += vNeon * (exp(-side * 1.5) * 0.3 + exp(-over * 0.9) * 0.4);
          float rim = max(line(side, 0.13), line(abs(over - 0.12), 0.12));
          cover = rim;
          shine = mix(shine, vNeon, rim);
          shine += mix(vNeon, vec3(0.1, 0.35, 1.0), 0.6) * exp(-m.y * 0.35) * 0.12;
        }
        // slide here: strips along the wall, with lights that run on them
        vec3 guide = vNeon.r > 0.5 ? vec3(1.0, 0.16, 0.12) : vec3(0.03, 0.62, 1.0);
        if (!roof && slide > 0.0) {
          float gap = 3.4, y = m.y - 4.6, n = clamp(floor(y / gap + 0.5), 0.0, slide > 0.9 ? 5.0 : 0.0), h = 4.6 + n * gap;
          if (h < S.y - 1.2) {
            float d = abs(m.y - h), way = seed > 0.5 ? 1.0 : -1.0;
            float run = fract(m.x * way / 11.0 - uTime * 1.5 + n * 0.37 + seed * 9.0);
            run = pow(run, 4.0) * (1.0 - smoothstep(0.86, 1.0, run)) * 1.6;
            vec3 c = mix(guide, vec3(0.7, 0.95, 1.0), 0.65 * min(1.0, run));
            float on = line(d, 0.085) * min(1.0, slide * 1.3);
            shine += c * exp(-d * 2.4) * (0.2 + 0.55 * run) * slide;
            shine = mix(shine, c * (0.85 + 0.6 * run), on);
            cover = max(cover, on);
          }
          // arrows at both ends of an alley, pointing in
          if (slide > 0.9 && S.x > 9.0 && side < 6.0) {
            float d = abs(m.y - 6.3), v = fract((side + d * 0.9) / 1.5 - uTime * 0.9);
            float on = smoothstep(0.0, 0.06, v) * (1.0 - smoothstep(0.34, 0.4, v));
            on *= (1.0 - smoothstep(0.5, 0.56, d)) * smoothstep(0.5, 0.8, side) * (1.0 - smoothstep(3.5, 6.0, side));
            shine = mix(shine, guide * 0.95, on);
            cover = max(cover, on);
          }
        }
        // the blocks on the outer wall: something to jump over
        if (!roof && layer > 7.5) {
          vec3 red = vec3(1.0, 0.02, 0.07), white = vec3(0.8, 0.9, 1.0);
          float x = m.x - S.x * 0.5, mid = S.x * 0.5 - 0.42;
          vec3 tape = mix(red * 0.85, white * 0.8, bars((m.x + m.y) / 1.1));
          float frame, on = 0.0;
          vec3 mark = white;
          if (layer < 8.5) {
            // stripes all around, a warning sign at the top, and arrows that run upwards
            frame = 1.0 - inside(max(abs(x) - mid, over < m.y ? 1.15 - over : 0.4 - m.y));
            float up = over - 1.35, tri = max(up - 1.5, abs(x) * 1.75 - up);
            float hole = max(abs(x) - 0.1, abs(up - 0.86) - 0.26), dot_ = max(abs(x), abs(up - 1.3)) - 0.1;
            float board = inside(max(tri, 0.0 - up)), sign_ = board * (1.0 - max(inside(hole), inside(dot_)));
            float v = (m.y - abs(x) * -0.75) / 1.5 - uTime * 0.8;
            float arrow = bars(v) * inside(abs(x) - mid + 0.12) * inside(3.05 - over);
            on = max(sign_, arrow);
            mark = mix(red * 1.25, white, board);
          } else {
            // the housing of a machine: tape at the top and at the bottom, and a grille between them
            frame = 1.0 - inside(max(0.95 - over, 0.6 - m.y));
            float slot = bars(m.y / 0.42) * inside(abs(x) - S.x * 0.5 + 0.55) * inside(1.35 - over) * inside(1.0 - m.y);
            diffuseColor.rgb *= 1.0 - 0.8 * slot;
            on = slot * 0.5;
            mark = red * (0.35 + 0.25 * sin(uTime * 5.0 + seed * 20.0));
          }
          diffuseColor.rgb *= layer < 8.5 ? 0.3 : 0.75;
          shine = mix(shine * 0.6, mark, on);
          shine = mix(shine, tape, frame);
          cover = max(on, frame);
          // the lit edges
          float edge_ = max(line(side, 0.07), line(over, 0.14));
          shine = mix(shine, red * 1.3, edge_);
          cover = max(cover, edge_);
        }
        diffuseColor.rgb *= 1.0 - cover;`,
      emissivemap_fragment: `totalEmissiveRadiance += shine + diffuseColor.rgb * vec3(0.1, 0.13, 0.26);`,
    },
  );
const groundMaterial = (U, map, glow, squares) =>
  patch(
    new THREE.MeshLambertMaterial(),
    { uTime: U.uTime, uFancy: U.uFancy, uSquares: { value: squares }, uStreet: { value: map }, uGlow: { value: glow } },
    {
      common: 'varying vec3 vAt;',
      begin_vertex: 'vAt = (modelMatrix * vec4(position, 1.0)).xyz;',
    },
    {
      common: `uniform float uTime, uFancy; uniform sampler2D uStreet, uGlow; uniform vec2 uSquares[3]; varying vec3 vAt; float wet; vec3 sign_;
        float band(float d, float w) { float a = max(fwidth(d), 0.004); return 1.0 - smoothstep(w - a * 0.5, w + a, abs(d)); }
        ${NOISE}
        vec3 lamp(vec2 p) { return texture2D(uGlow, p / ${(EDGE * 2).toFixed(1)} + 0.5).rgb; }`,
      map_fragment: `
        vec4 t = texture2D(uStreet, vAt.xz / ${PITCH.toFixed(1)} + 0.5);
        // the water has an uneven, sharp edge
        wet = t.a * 0.9 + (soft(vAt.xz * 1.1) - 0.5) * 0.45 + (soft(vAt.xz * 3.7) - 0.5) * 0.12;
        sign_ = vec3(0.0);
        // the squares have their own tiles and a glowing emblem
        for (int i = 0; i < 3; i++) {
          vec2 d = vAt.xz - uSquares[i];
          if (max(abs(d.x), abs(d.y)) > 15.0) continue;
          vec2 f = abs(fract(d / 1.5) - 0.5);
          float l = length(d), a = max(fwidth(d.x), fwidth(d.y));
          t.rgb = mix(vec3(0.035, 0.055, 0.2), vec3(0.05, 0.08, 0.27) * (0.8 + 0.4 * hash(floor(d / 1.5))), smoothstep(0.0, 0.03 + a, 0.5 - max(f.x, f.y)));
          t.rgb = mix(t.rgb, vec3(0.03, 0.05, 0.19), 1.0 - smoothstep(7.9, 8.0, l));
          vec2 v = vec2(abs(d.x), d.y - abs(d.x) * 0.75 + 2.4);
          float w = v.x < 3.6 ? band(v.y - 0.0, 0.5) + band(v.y - 2.1, 0.5) + band(v.y - 4.2, 0.5) : 0.0;
          sign_ = vec3(0.12, 0.5, 1.0) * (band(l - 8.0, 0.16) + w) + vec3(1.0, 0.03, 0.09) * band(l - 7.1, 0.1);
          sign_ *= 0.75 + 0.35 * sin(uTime * 2.0 - l * 0.8);
        }
        diffuseColor.rgb *= t.rgb * mix(1.0, 0.5, smoothstep(0.55, 0.68, wet));`,
      emissivemap_fragment: `
        totalEmissiveRadiance += sign_ * 0.8;
        vec3 eye = normalize(vAt - cameraPosition);
        float pool = smoothstep(0.62, 0.68, wet) * (0.75 + 0.25 * smoothstep(0.66, 0.95, wet)), low = pow(1.0 - abs(eye.y), 3.0);
        vec3 here = lamp(vAt.xz);
        totalEmissiveRadiance += diffuseColor.rgb * (vec3(0.16, 0.2, 0.42) + here * 2.2) + here * (0.04 + 0.1 * pool);
        if (uFancy > 0.5) {
          // what shines in the water: the lights further away in the same direction, in broken stripes
          float w = soft(vAt.xz * 2.3 + uTime * 0.25) - 0.5, w2 = soft(vAt.zx * 3.1 - uTime * 0.2) - 0.5;
          vec2 way = normalize(eye.xz + vec2(w, w2) * mix(0.35, 0.12, pool));
          vec3 r = lamp(vAt.xz + way * 3.0) * 0.4 + lamp(vAt.xz + way * 7.0) * 0.6 + lamp(vAt.xz + way * 13.0) * 0.5 + lamp(vAt.xz + way * 22.0) * 0.3;
          vec3 sky = vec3(0.02, 0.09, 0.38) * (0.7 + w);
          totalEmissiveRadiance += (r * 1.7 + sky) * (0.13 + 0.8 * low) * (0.22 + 1.3 * pool);
        } else totalEmissiveRadiance += (here * 0.5 + vec3(0.01, 0.06, 0.26)) * (0.15 + 0.6 * low) * (0.2 + 1.3 * pool);`,
    },
  );
const skyMaterial = (moon) =>
  new THREE.ShaderMaterial({
    uniforms: { uMoon: { value: moon } },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 vDir;
      void main() {
        vDir = position;
        // always right behind everything, whatever the camera can see
        gl_Position = (projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0)).xyww;
      }`,
    fragmentShader: `uniform vec3 uMoon; varying vec3 vDir; ${NOISE}
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 c = mix(vec3(0.012, 0.075, 0.36), vec3(0.004, 0.018, 0.12), smoothstep(0.0, 0.75, h));
        c += vec3(0.01, 0.07, 0.3) * exp(-h * 5.0);
        float cloud = soft(d.xz / (h + 0.25) * 3.0) * 0.6 + soft(d.xz / (h + 0.25) * 8.0) * 0.4;
        c += vec3(0.01, 0.04, 0.16) * smoothstep(0.45, 0.8, cloud) * smoothstep(0.02, 0.3, h);
        // stars sit in cells on the sky
        vec2 p = vec2(atan(d.z, d.x) * 40.0, asin(clamp(d.y, -1.0, 1.0)) * 40.0), i = floor(p);
        float s = hash(i);
        vec2 o = fract(p) - 0.2 - 0.6 * vec2(hash(i + 7.0), hash(i + 13.0));
        o.x *= max(0.1, length(d.xz));
        c += vec3(0.6, 0.8, 1.0) * step(0.8, s) * smoothstep(0.075, 0.02, length(o)) * smoothstep(0.05, 0.3, h) * (s - 0.7) * 3.0;
        // the moon
        vec3 r = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0))), u = cross(r, uMoon);
        vec2 q = vec2(dot(d, r), dot(d, u)) / 0.15;
        float l = length(q), front = step(0.0, dot(d, uMoon));
        c += vec3(0.06, 0.2, 0.7) * exp(-max(l - 1.0, 0.0) * 1.7) * 0.75 * front;
        float disc = (1.0 - smoothstep(0.98, 1.01, l)) * front;
        float hole = smoothstep(0.55, 0.62, soft(q * 2.6 + 4.0)) * 0.3 + smoothstep(0.6, 0.66, soft(q * 6.0)) * 0.16;
        c = mix(c, mix(vec3(0.16, 0.38, 0.95), vec3(0.78, 0.92, 1.0), smoothstep(-1.0, 0.7, q.y - q.x * 0.5)) * (1.0 - hole), disc);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

// ---------- meshes made of many small parts ----------
class Bag {
  constructor(sizes) {
    this.sizes = sizes;
    this.data = Object.fromEntries(Object.keys(sizes).map((k) => [k, []]));
    this.index = [];
    this.n = 0;
  }
  // four corners in order, seen from outside: bottom left, bottom right, top right, top left
  quad(points) {
    for (const point of points) for (const k in point) this.data[k].push(...point[k]);
    const n = this.n;
    this.index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    this.n += 4;
  }
  into(mesh) {
    mesh.geometry.dispose();
    const g = new THREE.BufferGeometry();
    for (const k in this.sizes) g.setAttribute(k, new THREE.Float32BufferAttribute(this.data[k], this.sizes[k]));
    g.setIndex(this.index);
    g.computeBoundingSphere();
    mesh.geometry = g;
  }
}
// the five sides of a box that one can see. n: outside, r: to the right when looking at it
const SIDES = [
  { n: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0] },
  { n: [0, 0, -1], r: [-1, 0, 0], u: [0, 1, 0] },
  { n: [1, 0, 0], r: [0, 0, -1], u: [0, 1, 0] },
  { n: [-1, 0, 0], r: [0, 0, 1], u: [0, 1, 0] },
  { n: [0, 1, 0], r: [1, 0, 0], u: [0, 0, -1] },
  { n: [0, -1, 0], r: [1, 0, 0], u: [0, 0, 1] },
];
const CORNERS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

export function cityLook(scene) {
  const phone = Math.min(screen.width, screen.height) < 600,
    U = { uTime: { value: 0 }, uFancy: { value: 1 } },
    glow = paper(512, 512),
    glowMap = new THREE.CanvasTexture(glow.canvas),
    ads = adPicture(phone ? 1024 : 2048),
    moon = new THREE.Vector3(0, 0.4, -1).normalize(),
    squares = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()],
    empty = () => new THREE.BufferGeometry(),
    group = new THREE.Group();
  glowMap.colorSpace = THREE.SRGBColorSpace;
  glowMap.flipY = false;
  scene.add(group);
  const add = (geometry, material, more) => {
    const m = Object.assign(new THREE.Mesh(geometry, material), more);
    group.add(m);
    return m;
  };

  const walls = add(empty(), wallMaterial(U, wallPictures(phone ? 512 : 1024)), {
    castShadow: true,
    receiveShadow: true,
  });
  const parts = add(
    empty(),
    patch(
      new THREE.MeshLambertMaterial({ vertexColors: true }),
      {},
      { common: 'attribute float glow; varying float vGlow;', begin_vertex: 'vGlow = glow;' },
      {
        common: 'varying float vGlow;',
        emissivemap_fragment: 'totalEmissiveRadiance += diffuseColor.rgb * (vGlow + vec3(0.16, 0.2, 0.42));',
      },
    ),
  );
  const boards = add(
    empty(),
    new THREE.MeshBasicMaterial({
      map: ads.map,
      vertexColors: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const ground = add(
    new THREE.PlaneGeometry(EDGE * 2, EDGE * 2).rotateX(-Math.PI / 2),
    groundMaterial(U, streetPicture(phone ? 1024 : 2048), glowMap, squares),
    { receiveShadow: true },
  );
  ground.name = 'ground';
  add(new THREE.SphereGeometry(1, 24, 16), skyMaterial(moon), { frustumCulled: false, renderOrder: 5 });

  // ---------- flying cars ----------
  // The shader moves them, so they cost nothing on the processor
  const CARS = 56,
    lanes = new Float32Array(CARS * 4),
    ways = new Float32Array(CARS * 4),
    r = dice(0.55);
  for (let i = 0; i < CARS; i++) {
    const along = i % 2,
      street = ((i >> 1) % 4) - 1.5, // the four streets between the blocks
      back = (i >> 3) % 2 ? 1 : -1;
    lanes.set(
      [
        street * PITCH + back * 3 + r.in(-1, 1),
        33 + along * 6 + (back > 0 ? 13 : 0) + r.in(-1.5, 1.5),
        r(),
        r.in(20, 34) * back,
      ],
      i * 4,
    );
    ways.set([along, back, r(), 0], i * 4);
  }
  const move = `
    float trip = fract(lane.z + uTime * lane.w / 290.0) * 290.0 - 145.0, size = 1.0 - smoothstep(104.0, 119.0, abs(trip));
    vec3 v = transformed * size;
    v.x = v.x * way.y + trip;
    v.z = v.z * way.y + lane.x;
    v.y += lane.y + sin(uTime * 1.3 + lane.z * 40.0) * 0.3;
    transformed = way.x > 0.5 ? vec3(-v.z, v.y, v.x) : v;`;
  const flying = (boxes, material) => {
    const b = new Bag({ position: 3, color: 3 });
    for (const [x, y, z, w, h, d, colour, k = 1, end = k] of boxes)
      for (const { n, r: a, u } of SIDES)
        b.quad(
          CORNERS.map(([p, q]) => {
            const px = n[0] + a[0] * p + u[0] * q,
              c = lin(colour),
              l = px < 0 ? end : k;
            return {
              position: [
                x + (w / 2) * px,
                y + (h / 2) * (n[1] + a[1] * p + u[1] * q),
                z + (d / 2) * (n[2] + a[2] * p + u[2] * q),
              ],
              color: [c.r * l, c.g * l, c.b * l],
            };
          }),
        );
    const g = new THREE.InstancedBufferGeometry();
    for (const k in b.sizes) g.setAttribute(k, new THREE.Float32BufferAttribute(b.data[k], 3));
    g.setIndex(b.index);
    g.setAttribute('lane', new THREE.InstancedBufferAttribute(lanes, 4));
    g.setAttribute('way', new THREE.InstancedBufferAttribute(ways, 4));
    g.instanceCount = CARS;
    return add(
      g,
      patch(
        material,
        { uTime: U.uTime },
        { common: 'attribute vec4 lane, way; uniform float uTime;', begin_vertex: move },
        {},
      ),
      {
        frustumCulled: false,
      },
    );
  };
  const cars = flying(
    [
      [0, 0, 0, 4.6, 0.8, 2, '#3c5cc8'],
      [-0.3, 0.7, 0, 2.2, 0.7, 1.6, '#8fd4ff'],
      [2.3, 0, 0, 0.2, 0.3, 1.7, '#ffffff', 1.6],
      [-2.4, 0.05, 0, 0.2, 0.35, 1.8, '#ff2348', 2],
      [0, -0.45, 0, 3.4, 0.14, 1.5, '#29b6ff', 1.5],
    ],
    new THREE.MeshBasicMaterial({ vertexColors: true }),
  );
  const trails = flying(
    [
      [-10.5, 0.05, 0.65, 16, 0.16, 0.22, '#ff2348', 1.2, 0],
      [-10.5, 0.05, -0.65, 16, 0.16, 0.22, '#ff2348', 1.2, 0],
      [-7.5, -0.4, 0, 10, 0.06, 1, '#2f8bff', 0.5, 0],
    ],
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // ---------- steam from the street ----------
  const PUFFS = 8,
    spots = [];
  for (let j = 0; j < BLOCKS; j++)
    for (let i = 0; i < BLOCKS; i++) {
      const x = (i - (BLOCKS - 1) / 2) * PITCH,
        z = (j - (BLOCKS - 1) / 2) * PITCH;
      // the same places as the manholes in the picture of the street
      spots.push((i + j) % 2 ? [x - 6, z + 20] : [x + 20, z + 5]);
    }
  const cloud = paper(64, 64),
    round = cloud.createRadialGradient(32, 32, 0, 32, 32, 32);
  round.addColorStop(0, 'rgba(255,255,255,1)');
  round.addColorStop(0.5, 'rgba(255,255,255,.55)');
  round.addColorStop(1, 'rgba(255,255,255,0)');
  cloud.fillStyle = round;
  cloud.fillRect(0, 0, 64, 64);
  const puff = new THREE.InstancedBufferGeometry();
  {
    const p = new THREE.PlaneGeometry(1, 1);
    puff.index = p.index;
    puff.attributes.position = p.attributes.position;
    puff.attributes.uv = p.attributes.uv;
    puff.setAttribute(
      'puff',
      new THREE.InstancedBufferAttribute(
        new Float32Array(
          spots.flatMap(([x, z]) =>
            Array.from({ length: PUFFS }, (_, i) => [x, z, (i + r() * 0.5) / PUFFS, r()]).flat(),
          ),
        ),
        4,
      ),
    );
    puff.instanceCount = spots.length * PUFFS;
  }
  const steam = add(
    puff,
    patch(
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(cloud.canvas),
        color: '#b4d2ff',
        transparent: true,
        depthWrite: false,
      }),
      { uTime: U.uTime },
      {
        common: 'attribute vec4 puff; uniform float uTime; varying float vLife;',
        project_vertex: `
          vLife = fract(puff.z + uTime * 0.13);
          vec4 mvPosition = modelViewMatrix * vec4(puff.x + sin(vLife * 5.0 + puff.w * 6.0) * 0.5 + vLife * 1.2, 0.2 + vLife * 6.5, puff.y, 1.0);
          mvPosition.xy += position.xy * (1.1 + vLife * 3.2);
          gl_Position = projectionMatrix * mvPosition;`,
      },
      {
        common: 'varying float vLife;',
        map_fragment: 'diffuseColor.a *= 0.85 * smoothstep(0.0, 0.15, vLife) * (1.0 - vLife);',
      },
    ),
    { frustumCulled: false, renderOrder: 6 },
  );

  // ---------- a new city ----------
  function build(city) {
    const wall = new Bag({ position: 3, normal: 3, loc: 4, look: 4, neon: 3 }),
      part = new Bag({ position: 3, normal: 3, color: 3, glow: 1 }),
      board = new Bag({ position: 3, uv: 2, color: 3 });

    // one flat side of a building. o: its middle at the bottom (or the middle of a roof)
    const face = (o, { n, r, u }, w, h, look, neon) => {
      const c = lin(neon);
      wall.quad(
        CORNERS.map(([a, b]) => {
          const s = (a * w) / 2,
            t = ((b + 1) * h) / 2;
          return {
            position: [0, 1, 2].map((i) => o[i] + r[i] * s + u[i] * t),
            normal: n,
            loc: [s + w / 2, t, w, h],
            look,
            neon: [c.r, c.g, c.b],
          };
        }),
      );
    };
    // a small straight box. k: how much it shines
    const lump = (x, y, z, w, h, d, colour, k = 0) => {
      const c = lin(colour);
      for (const { n, r, u } of SIDES)
        part.quad(
          CORNERS.map(([a, b]) => ({
            position: [
              x + (w / 2) * (n[0] + r[0] * a + u[0] * b),
              y + (h / 2) * (n[1] + r[1] * a + u[1] * b),
              z + (d / 2) * (n[2] + r[2] * a + u[2] * b),
            ],
            normal: n,
            color: [c.r, c.g, c.b],
            glow: [k],
          })),
        );
    };
    // the same on a wall. f: the wall, s: metres right from its middle, out: how thick
    const on = (f, s, y, w, h, out, colour, k) => {
      const { n, r } = f.side,
        x = f.x + r[0] * s + (n[0] * out) / 2,
        z = f.z + r[2] * s + (n[2] * out) / 2;
      n[0] ? lump(x, y, z, out, h, w, colour, k) : lump(x, y, z, w, h, out, colour, k);
    };
    const poster = (x, y, z, { n, r }, w, h, uv, k = 1) =>
      board.quad(
        CORNERS.map(([a, b]) => ({
          position: [x + r[0] * a * (w / 2) + n[0] * 0.02, y + (b * h) / 2, z + r[2] * a * (w / 2) + n[2] * 0.02],
          uv: [a < 0 ? uv[0] : uv[2], b < 0 ? uv[1] : uv[3]],
          color: [k, k, k],
        })),
      );
    const spot = (x, z, size, colour) => {
      const k = 512 / (EDGE * 2),
        a = (x + EDGE) * k,
        b = (z + EDGE) * k,
        q = size * k,
        g = glow.createRadialGradient(a, b, 0, a, b, q);
      g.addColorStop(0, colour);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      glow.fillStyle = g;
      glow.fillRect(a - q, b - q, q * 2, q * 2);
    };
    // a billboard on a wall, with a frame and its light on the street
    const big = (f, s, y, w, h, uv, colour) => {
      used.push([s, y, w, h]);
      poster(f.x + f.side.r[0] * s, y, f.z + f.side.r[2] * s, f.side, w, h, uv, 1.05);
      for (const t of [-1, 1]) {
        on(f, s, y + t * (h / 2 + 0.08), w + 0.32, 0.16, 0.16, colour, 1.3);
        on(f, s + t * (w / 2 + 0.08), y, 0.16, h, 0.16, colour, 1.3);
      }
      const tint = colour === RED ? 'rgba(255,30,70,.5)' : 'rgba(30,130,255,.5)';
      for (const t of [-0.3, 0.3])
        spot(
          f.x + f.side.r[0] * (s + t * w) + f.side.n[0] * 3,
          f.z + f.side.r[2] * (s + t * w) + f.side.n[2] * 3,
          3 + w * 0.45,
          tint,
        );
    };

    glow.globalCompositeOperation = 'source-over';
    glow.fillStyle = '#000';
    glow.fillRect(0, 0, 512, 512);
    glow.globalCompositeOperation = 'lighter';

    // what is already on this wall, so that no pipe goes across a billboard
    let used = [];
    const fits = (s, y, w, h) => {
      for (const u of used)
        if (Math.abs(u[0] - s) < (u[2] + w) / 2 + 0.3 && Math.abs(u[1] - y) < (u[3] + h) / 2 + 0.3) return false;
      return true;
    };

    // how far it is from a wall to the next building in front of it
    const room = (b, n) => {
      let best = 99;
      for (const o of city.boxes) {
        if (o === b || o.kind === 'block') continue;
        const across = n[0] ? Math.abs(o.z - b.z) < (o.d + b.d) / 2 - 1 : Math.abs(o.x - b.x) < (o.w + b.w) / 2 - 1;
        if (!across) continue;
        const gap = n[0] ? (o.x - b.x) * n[0] - (o.w + b.w) / 2 : (o.z - b.z) * n[2] - (o.d + b.d) / 2;
        if (gap > 0 && gap < best) best = gap;
      }
      return best;
    };

    // a machine on the outer wall. Its sides are exactly where the hero hits it, only the light on the top edge stands out
    const block = (b) => {
      const nx = b.w < b.d ? -Math.sign(b.x) : 0,
        nz = nx ? 0 : -Math.sign(b.z);
      for (const side of SIDES.slice(0, 4)) {
        const [x, , z] = side.n;
        // this side is against the wall
        if (x * nx + z * nz < 0) continue;
        const front = x * nx + z * nz > 0;
        face(
          [b.x + (x * b.w) / 2, 0, b.z + (z * b.d) / 2],
          side,
          x ? b.d : b.w,
          b.h,
          [front ? VENT : WARN, b.seed, 0, 0],
          RED,
        );
      }
      face([b.x, b.h, b.z + b.d / 2], SIDES[4], b.w, b.d, [METAL, b.seed, 1, 0], RED);
      const w = b.w / 2,
        d = b.d / 2;
      for (const s of [-1, 1]) {
        if (s * nz >= 0) lump(b.x, b.h - 0.08, b.z + s * d, b.w + 0.2, 0.26, 0.2, RED, 1.6);
        if (s * nx >= 0) lump(b.x + s * w, b.h - 0.08, b.z, 0.2, 0.26, b.d - 0.2, RED, 1.6);
        // lamps at the back
        lump(
          b.x - nx * (w - 0.25) + (nz ? s * (w - 0.4) : 0),
          b.h + 0.22,
          b.z - nz * (d - 0.25) + (nx ? s * (d - 0.4) : 0),
          0.3,
          0.44,
          0.3,
          RED,
          2.2,
        );
      }
      spot(b.x + nx * 2, b.z + nz * 2, 6, 'rgba(255,30,60,.5)');
    };

    for (const b of city.boxes) {
      if (b.kind === 'block') {
        block(b);
        continue;
      }
      const r = dice(b.seed),
        { kind, h } = b,
        low = kind === 'low',
        sign = kind === 'sign',
        edge = kind === 'edge',
        neon = low ? RED : sign ? CYAN : edge ? BLUE : r.of([CYAN, BLUE, CYAN]),
        layer = low ? HOUSE : sign ? METAL : r.of([SMALL, RIBBON, PANEL, PANEL]);
      // the light of the strips on the street
      const k = 512 / (EDGE * 2);
      glow.strokeStyle = low ? 'rgba(255,30,70,.42)' : 'rgba(30,120,255,.42)';
      for (const w of [1, 3, 6]) {
        glow.lineWidth = w * k;
        glow.globalAlpha = 0.6;
        glow.strokeRect((b.x - b.w / 2 + EDGE) * k, (b.z - b.d / 2 + EDGE) * k, b.w * k, b.d * k);
      }
      glow.globalAlpha = 1;

      for (const side of SIDES.slice(0, 4)) {
        const [nx, , nz] = side.n,
          wide = nx ? b.d : b.w,
          f = { side, x: b.x + (nx * b.w) / 2, z: b.z + (nz * b.d) / 2 };
        // nobody sees the outside of the outer towers
        const inner = !edge || f.x * nx + f.z * nz < 0;
        if (edge && !inner && (nx ? Math.abs(b.x) > EDGE : Math.abs(b.z) > EDGE)) continue;
        const gap = room(b, side.n),
          alley = gap < ALLEY + 2 && !edge,
          slide = sign ? 1 : alley ? 1 : 0.6;
        used = [];
        face([f.x, 0, f.z], side, wide, h, [layer, r(), 0, slide], neon);
        if (sign) {
          if (wide < 3) continue;
          const uv = r.of(wide > 15 ? ads.list.wide : ads.list.square);
          big(f, 0, h / 2 + 0.55, wide - 0.8, h - 1.9, uv, r() < 0.5 ? RED : CYAN);
          continue;
        }
        if (edge && Math.abs(nx ? b.x : b.z) < EDGE) continue;
        // the blocks on this wall. Nothing is put behind them
        let over = 0;
        if (edge)
          for (const o of city.boxes) {
            const s = (o.x - f.x) * side.r[0] + (o.z - f.z) * side.r[2],
              away = Math.abs((o.x - f.x) * nx + (o.z - f.z) * nz);
            if (o.kind !== 'block' || away > 2 || Math.abs(s) > wide / 2 + 2) continue;
            used.push([s, o.h / 2, 3, o.h]);
            over = Math.max(over, o.h);
          }

        if (alley) {
          // between the light strips
          if (h > 11.6 && r() < 0.75)
            big(f, r.in(-wide / 6, wide / 6), 9.7, 4.7, 2.83, r.of(ads.list.wide), r.of([RED, CYAN]));
          if (nx + nz > 0 && !low)
            // wires with lamps, high over the alley
            for (let i = 0; i < 3; i++) {
              const s = r.in(-wide / 2 + 1, wide / 2 - 1),
                y = r.in(25.5, Math.min(h - 0.5, 36));
              on(f, s, y, 0.05, 0.05, gap, '#0c1746');
              lump(
                f.x + side.r[0] * s + (nx * gap) / 2,
                y - 0.4,
                f.z + side.r[2] * s + (nz * gap) / 2,
                0.4,
                0.5,
                0.4,
                r() < 0.5 ? RED : CYAN,
                1.6,
              );
            }
        } else if (low) {
          if (h > 8.6 && r() < 0.6) big(f, r.in(-1, 1), 6.7, 4.6, 2.77, r.of(ads.list.wide), r.of([RED, CYAN]));
        } else if (edge) {
          const w = r.in(13, 19);
          const y = Math.max(r.in(17, 27), over + w * 0.31 + 1);
          big(f, r.in(-8, 8), y, w, w * 0.603, r.of(ads.list.wide), r.of([RED, CYAN]));
          const s = r() < 0.5 ? -15 : 15,
            y2 = r.in(10, 14);
          if (r() < 0.7 && fits(s, y2, 6, 8.57)) big(f, s, y2, 6, 8.57, r.of(ads.list.tall), r.of([RED, CYAN]));
        } else if (r() < 0.8) {
          const t = r(),
            at = wide > 20 ? r.in(-7, 7) : 0;
          if (t < 0.4) big(f, at, r.in(11.5, 15), 7.2, 10.28, r.of(ads.list.tall), r.of([RED, CYAN]));
          else if (t < 0.75) big(f, at, r.in(9.5, 14), 9.6, 5.79, r.of(ads.list.wide), r.of([RED, CYAN]));
          else big(f, at, r.in(10.5, 15), 9, 7.55, r.of(ads.list.square), r.of([RED, CYAN]));
        }
        // things that make a wall look real up close. All thinner than the room the hero has
        on(f, 0, 4.12, wide + 0.1, 0.24, 0.14, low ? '#8a6ad0' : '#4a68c8');
        for (let i = 0; i < (low ? 1 : alley ? 3 : 2); i++) {
          const s = r.in(-wide / 2 + 0.8, wide / 2 - 0.8),
            top = Math.min(h - 0.5, r.in(9, 34));
          if (!fits(s, top / 2, 0.4, top)) continue;
          used.push([s, top / 2, 0.4, top]);
          on(f, s, top / 2, 0.2, top, 0.23, '#4a69c8');
          for (let y = 1.4; y < top; y += 4) on(f, s, y, 0.36, 0.16, 0.28, '#8fb0ff');
        }
        for (let i = 0; i < wide / (alley ? 4 : 6); i++) {
          const s = r.in(-wide / 2 + 1.4, wide / 2 - 1.4),
            y = 6.3 + 3.4 * Math.floor(r.in(0, Math.min(h - 6, 21) / 3.4));
          if (!fits(s, y, 1.2, 0.8)) continue;
          used.push([s, y, 1.2, 0.8]);
          on(f, s, y, 1.15, 0.8, 0.34, '#6f8fe8');
          on(f, s, y, 0.8, 0.5, 0.37, '#1c2c70');
          on(f, s + 0.42, y + 0.28, 0.08, 0.08, 0.38, RED, 2);
        }
        // lamps flat on the wall
        for (let s = -wide / 2 + 3; s < wide / 2 - 1; s += 7) {
          on(f, s, 3.72, 1.7, 0.14, 0.2, '#d8f2ff', 1.1);
          spot(f.x + side.r[0] * s + nx * 1.2, f.z + side.r[2] * s + nz * 1.2, 4.5, 'rgba(70,140,255,.4)');
        }
        // paper posters where one runs by
        for (let i = 0; i < wide / 6; i++) {
          const s = r.in(-wide / 2 + 1.2, wide / 2 - 1.2),
            y = r.in(1.3, 2.1);
          if (!fits(s, y, 0.92, 1.3)) continue;
          used.push([s, y, 0.92, 1.3]);
          poster(f.x + side.r[0] * s, y, f.z + side.r[2] * s, side, 0.92, 1.3, r.of(ads.list.note), 0.75);
        }
        // signs that stick out, only high above the hero
        if (!low && !alley && h > 40 && r() < 0.75) {
          const s = (r() < 0.5 ? -1 : 1) * (wide / 2 - 1.2),
            y = r.in(31, 34),
            uv = r.of(ads.list.blade),
            x = f.x + side.r[0] * s + nx * 1.9,
            z = f.z + side.r[2] * s + nz * 1.9;
          nx ? lump(x, y, z, 3.2, 10.4, 0.4, '#24398a') : lump(x, y, z, 0.4, 10.4, 3.2, '#24398a');
          for (const q of SIDES.slice(0, 4))
            if (!!q.n[0] !== !!nx) poster(x + q.n[0] * 0.21, y, z + q.n[2] * 0.21, q, 3, 10, uv, 1.1);
          for (const t of [-4, 4]) on(f, s, y + t, 0.2, 0.2, 0.5, '#7f9cf0');
        }
        // ledges break up the tall towers, out of reach
        if (!low && h > 52)
          for (let y = 46; y < h - 4; y += r.in(9, 16))
            on(f, 0, y, wide + 0.9, 0.5, 0.45, r() < 0.4 ? neon : '#4a68c4', r() < 0.4 ? 1 : 0);
      }

      // the roof. A bright rim, and nothing on it that would stop the hero
      face(
        [b.x, h, b.z + b.d / 2],
        SIDES[4],
        b.w,
        b.d,
        [low ? ROOF : sign ? METAL : DECK, b.seed, low ? 2 : 1, 0],
        neon,
      );
      for (const s of [-1, 1]) {
        lump(b.x, h, b.z + s * (b.d / 2), b.w + 0.24, 0.2, 0.24, neon, 1.4);
        lump(b.x + s * (b.w / 2), h, b.z, 0.24, 0.2, b.d - 0.24, neon, 1.4);
      }
      if (sign) continue;
      if (edge) {
        const t = r.in(6, 16);
        lump(b.x, h + t / 2, b.z, b.w * 0.6, t, b.d * 0.6, '#3a55ae');
        lump(b.x, h + t, b.z, b.w * 0.62, 0.5, b.d * 0.62, r.of([RED, CYAN]), 1.3);
        lump(b.x, h + t + 7, b.z, 0.5, 14, 0.5, '#6d8cec');
        lump(b.x, h + t + 14, b.z, 0.9, 0.9, 0.9, RED, 2);
        continue;
      }
      const tall = low ? 4.5 : 11;
      lump(b.x, h + tall / 2, b.z, 0.12, tall, 0.12, '#9ab8ff');
      lump(b.x, h + tall, b.z, 0.35, 0.35, 0.35, RED, 2.5);
      for (let i = 0; i < (b.w * b.d) / 45; i++) {
        const x = b.x + r.in(-b.w / 2 + 2.2, b.w / 2 - 2.2),
          z = b.z + r.in(-b.d / 2 + 2.2, b.d / 2 - 2.2);
        if (r() < 0.5) {
          lump(x, h + 0.08, z, 1.7, 0.16, 1.1, '#4a5fb8');
          lump(x, h + 0.1, z, 1.4, 0.18, 0.8, '#5fc8ff', 0.7);
        } else {
          lump(x, h + 0.2, z, 1.2, 0.4, 1.2, '#93a8f0');
          lump(x, h + 0.21, z, 0.85, 0.42, 0.85, '#2a3c86');
        }
      }
    }

    // the skyline behind the outer towers
    const r = dice(city.boxes[0].seed);
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2 + r.in(-0.04, 0.04),
        far = 195 + (i % 3) * 62 + r.in(-10, 10),
        w = r.in(22, 40),
        h = far * r.in(0.32, 0.72),
        x = Math.cos(a) * far,
        z = Math.sin(a) * far,
        neon = r.of([RED, CYAN, BLUE, BLUE]);
      for (const side of SIDES.slice(0, 4)) {
        if (side.n[0] * x + side.n[2] * z > 0) continue;
        face(
          [x + (side.n[0] * w) / 2, 0, z + (side.n[2] * w) / 2],
          side,
          w,
          h,
          [r.of([SMALL, RIBBON]), r(), 0, -1],
          neon,
        );
      }
    }

    // every square has two long billboards, 4 m to both sides of its middle
    let at = 0;
    for (const b of city.boxes) if (b.kind === 'sign' && b.w > b.d && at < 3) squares[at++].set(b.x, b.z + 13);

    wall.into(walls);
    part.into(parts);
    board.into(boards);
    glowMap.needsUpdate = true;

    // the moon stands over the lowest outer tower in front of the player
    let best = 1e9;
    for (const b of city.boxes)
      if (b.kind === 'edge' && b.z < -EDGE && Math.abs(b.x) < 70) {
        const up = b.h / Math.hypot(b.x, b.z);
        if (up < best) {
          best = up;
          moon.set(b.x, Math.hypot(b.x, b.z) * (up + 0.13), b.z);
        }
      }
    moon.normalize();
  }

  return {
    build,
    update(dt, time) {
      U.uTime.value = time;
    },
    quality(level) {
      const low = level === 'low';
      U.uFancy.value = low ? 0 : 1;
      steam.visible = !low;
      cars.geometry.instanceCount = trails.geometry.instanceCount = low ? 14 : level === 'medium' ? 36 : CARS;
    },
  };
}
