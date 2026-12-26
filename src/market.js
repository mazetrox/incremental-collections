// The ore market in Lapio: a big open barn, only a roof on posts, where the player sells ore. The price screen stands on it.
// The rules are in sim.js (quote and sell). Here they are only shown.
import * as THREE from 'three';
import { MARKET, MATS, ORE } from './sim.js';
import { merged, box, cyl, paint, matColor } from './world.js';
import { fmt } from './ui.js';

const FONT = 'Impact, "Haettenschweiler", "Arial Black", Bahnschrift, sans-serif',
  KINDS = MATS.length - ORE,
  FACE = Math.atan2(-1, -0.1), // the front looks to the place where the player starts
  // the roof seen from the front, from the ridge to the edge: how far to the side, how high
  RIDGE = [0, 14.2],
  KNEE = [7.4, 10.6],
  EAVE = [11.4, 5.4],
  WIDE = 10, // the posts stand this far to both sides
  LONG = 11.5, // and this far to the front and back
  SW = 21,
  SH = 12.3,
  LOW = 15, // the screen: size, and its lower edge
  AT = 12.3, // and how far to the front it stands
  BIG = 1.25, // the counter and everything on the floor
  CW = 1024,
  CH = 600,
  HEAD = 152, // height of the status on the canvas
  PAST = 60, // seconds in the graph
  GREEN = '#2bf07c',
  RED = '#ff6a55',
  CRATES = [-5.1, -3.65, 3.65, 5.1],
  FULL = 1.5; // a cheer after a sale takes this long
const RED_WOOD = 0xa8281c,
  WHITE = 0xf1ebdc,
  W1 = 0x6b4526,
  W2 = 0x8a5d34,
  W3 = 0xa97a48,
  IRON = 0x2b2f33,
  STONE = 0x8b8983,
  BRASS = 0xd9a83a;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---------- shapes ----------
const ball = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b);
// A timber from one point to another
function beam(color, w, ax, ay, az, bx, by, bz) {
  const a = new THREE.Vector3(ax, ay, az),
    d = new THREE.Vector3(bx, by, bz).sub(a),
    g = box(w, w, d.length());
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize()));
  return [g, color, ax + d.x / 2, ay + d.y / 2, az + d.z / 2];
}
function barrel(x, z, s = 1) {
  return [
    [cyl(0.42 * s, 0.33 * s, 0.5 * s, 12), W3, x, 0.3 * s + 0.05, z],
    [cyl(0.33 * s, 0.42 * s, 0.5 * s, 12), W3, x, 0.8 * s + 0.05, z],
    ...[0.18, 0.55, 0.92].map((y) => [
      cyl((y === 0.55 ? 0.43 : 0.385) * s, (y === 0.55 ? 0.43 : 0.385) * s, 0.07 * s, 12),
      IRON,
      x,
      y * s + 0.05,
      z,
    ]),
  ];
}
const mug = (x, y, z) => [
  [cyl(0.075, 0.065, 0.17, 9), BRASS, x, y + 0.085, z],
  [cyl(0.07, 0.07, 0.05, 9), 0xfff6e0, x, y + 0.19, z],
  [box(0.07, 0.1, 0.025), BRASS, x + 0.09, y + 0.09, z],
];
// How high the roof is at this distance from the middle
const under = (x) => {
  const [a, b] = Math.abs(x) < KNEE[0] ? [RIDGE, KNEE] : [KNEE, EAVE];
  return a[1] + ((Math.abs(x) - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
};
function roof() {
  const p = [],
    tiles = [0x4d4a4c, 0x5a5557, 0x444247, 0x625a58, 0x514c50],
    long = 2 * LONG + 2.4,
    many = 17;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const s of [1, -1])
    for (const [a, b, rows] of [
      [RIDGE, KNEE, 7],
      [KNEE, EAVE, 6],
    ]) {
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        len = Math.hypot(dx, dy),
        tilt = Math.atan2(dy, dx),
        at = (d, up) => [
          s * (a[0] + d * Math.cos(tilt) - up * Math.sin(tilt)),
          a[1] + d * Math.sin(tilt) + up * Math.cos(tilt),
        ];
      p.push([box(len + 0.1, 0.12, long), W2, ...at(len / 2, 0), 0, 0, 0, s * tilt]);
      for (let i = 0; i < rows; i++)
        for (let k = 0; k < many; k++) {
          const w = (long + 0.3) / many;
          p.push([
            box(len / rows + 0.22, 0.09, w - 0.04),
            tiles[(rnd() * 5) | 0],
            ...at(((i + 0.5) * len) / rows + 0.06, 0.17 + rnd() * 0.03),
            (k + 0.5 + (i % 2 ? 0.2 : -0.2)) * w - (long + 0.3) / 2,
            0,
            0,
            s * (tilt + 0.05),
          ]);
        }
      // rafters below, and white boards along the edge at the front and back
      for (let z = -LONG + 2.3; z < LONG - 1; z += 2.3)
        p.push(beam(W1, 0.2, s * a[0], a[1] - 0.15, z, s * b[0], b[1] - 0.15, z));
      for (const z of [-long / 2 - 0.05, long / 2 + 0.05])
        p.push(beam(WHITE, 0.42, s * a[0], a[1] + 0.05, z, s * b[0], b[1] + 0.05, z));
    }
  p.push([box(0.7, 0.3, long + 0.3), 0x444247, 0, RIDGE[1] + 0.25, 0]);
  return p;
}
// The red wood under the roof at the front and back. Below it everything is open
function gable(z) {
  const p = [],
    s = Math.sign(z),
    low = 5.9,
    w = 0.62;
  for (let i = -17; i <= 17; i++) {
    const x = i * w,
      top = under(Math.abs(x) + w / 2) - 0.12;
    if (top > low + 0.1) p.push([box(w - 0.04, top - low, 0.14), i % 3 ? RED_WOOD : 0x98231a, x, (top + low) / 2, z]);
  }
  p.push([box(2 * WIDE + 1, 0.5, 0.4), WHITE, 0, low - 0.05, z]);
  // the hay door
  const d = z + s * 0.12,
    y = 11.3;
  p.push([box(2.7, 2.7, 0.1), 0x7f1c14, 0, y, d]);
  for (const k of [-1, 1]) {
    p.push([box(0.2, 2.9, 0.16), WHITE, k * 1.35, y, d], [box(2.9, 0.2, 0.16), WHITE, 0, y + k * 1.35, d]);
    p.push(beam(WHITE, 0.16, -1.3, y - k * 1.3, d + s * 0.03, 1.3, y + k * 1.3, d + s * 0.03));
  }
  return p;
}
// The frame of the big screen. It throws no shadow, or a part of the hill would be dark all day
function frame() {
  const p = [];
  for (const x of [-7.4, 7.4]) {
    // the legs stand on the roof behind the front
    p.push([box(0.6, SH + 4, 0.6), IRON, x, LOW + SH / 2 - 2.4, AT - 1.2]);
    for (const y of [LOW + 1.6, LOW + SH - 1.6]) p.push([box(0.3, 0.3, 1.4), IRON, x, y, AT - 0.5]);
  }
  const mid = LOW + SH / 2;
  p.push([box(SW + 0.7, SH + 0.7, 0.4), 0x171b1f, 0, mid, AT + 0.42]);
  for (const y of [LOW + 1.6, mid, LOW + SH - 1.6]) p.push([box(SW - 0.4, 0.22, 0.2), IRON, 0, y, AT + 0.12]);
  for (const s of [-1, 1]) {
    p.push([box(0.28, SH + 1, 0.6), BRASS, s * (SW / 2 + 0.36), mid, AT + 0.45]);
    p.push([box(SW + 1, 0.28, 0.6), BRASS, 0, mid + s * (SH / 2 + 0.36), AT + 0.45]);
  }
  return p;
}
function barn() {
  const p = [];
  // floor: a stone edge and boards
  p.push([box(2 * WIDE + 1.4, 0.1, 2 * LONG + 1.4), STONE, 0, -0.01, 0]);
  const n = 28,
    w = (2 * WIDE + 0.8) / n;
  for (let i = 0; i < n; i++)
    p.push([
      box(w - 0.02, 0.06, 2 * LONG + 0.8),
      i % 3 ? (i % 2 ? W3 : 0x9d7041) : W2,
      (i + 0.5) * w - WIDE - 0.4,
      0.04,
    ]);
  // posts and beams along both sides, with braces
  const rows = [-LONG, -LONG / 3, LONG / 3, LONG];
  for (const x of [-WIDE, WIDE]) {
    for (const z of rows) {
      p.push([box(0.6, 6, 0.6), W1, x, 3, z], [box(1, 0.5, 1), STONE, x, 0.25, z]);
      for (const s of [-1, 1]) if (Math.abs(z + s) < LONG) p.push(beam(W2, 0.28, x, 4.1, z, x, 5.7, z + s * 1.7));
      p.push(beam(W2, 0.28, x, 4, z, x - Math.sign(x) * 1.9, 5.8, z));
    }
    p.push([box(0.5, 0.5, 2 * LONG + 1), W1, x, 5.85, 0]);
  }
  // beams across, and what holds the roof up
  for (const z of rows) {
    p.push([box(2 * WIDE + 0.6, 0.45, 0.45), W1, 0, 5.9, z]);
    if (Math.abs(z) === LONG) continue;
    for (const s of [-1, 1]) {
      p.push([box(0.36, KNEE[1] - 6, 0.36), W1, s * 6.6, KNEE[1] / 2 + 2.9, z]);
      p.push(beam(W2, 0.24, s * 6.6, 8, z, s * 3.4, 10.3, z));
    }
    p.push([box(13.6, 0.36, 0.36), W1, 0, 10.4, z]);
  }
  p.push(...roof(), ...gable(LONG + 0.35), ...gable(-LONG - 0.35));
  // the board with the name
  p.push([box(12.2, 2.7, 0.2), W1, 0, 7.9, LONG + 0.62]);
  for (const s of [-1, 1]) p.push([box(12.6, 0.2, 0.36), BRASS, 0, 7.9 + s * 1.4, LONG + 0.62]);
  // hay
  const bale = (x, y, z, a = 0) => {
    p.push([box(1.7, 0.85, 0.95), 0xd9b04c, x, y, z, 0, a]);
    for (const k of [-0.45, 0.45])
      p.push([box(0.06, 0.88, 0.98), 0x8a5d34, x + Math.cos(a) * k, y, z - Math.sin(a) * k, 0, a]);
  };
  for (const [x, z] of [
    [-8, -9.8],
    [8, -9.8],
  ]) {
    for (const k of [-0.9, 0.9]) bale(x + k, 0.5, z);
    bale(x, 1.35, z, 0.1);
    bale(x + Math.sign(x) * 0.9, 0.5, z + 1.1, 0.05);
  }
  bale(8.6, 0.5, 8.6, 1.4);
  bale(-8.7, 0.5, 8.9, 1.7);
  bale(-8.7, 1.35, 8.9, 1.6);
  // the lanterns hang from the beams
  for (const [x, y, z] of LAMPS)
    p.push(
      beam(IRON, 0.05, x, y + 0.4, z, x, 5.8, z),
      [new THREE.ConeGeometry(0.4, 0.3, 6), IRON, x, y + 0.5, z],
      [cyl(0.3, 0.3, 0.08, 6), IRON, x, y - 0.38, z],
      ...[0, 1, 2].map((i) => [
        box(0.05, 0.76, 0.05),
        IRON,
        x + Math.cos(i * 2.1) * 0.28,
        y,
        z + Math.sin(i * 2.1) * 0.28,
      ]),
    );
  return p;
}
// Everything that stands on the floor. It is drawn BIG times as large, a little to the back
function inside() {
  const p = [];
  // the small one under the roof hangs from chains
  p.push([box(6.6, 3.95, 0.14), 0x171b1f, 0, 4.9, -1.12]);
  for (const x of [-3, 3]) p.push(beam(IRON, 0.08, x, 6.4, -1.12, x, 8.4, -1.12));
  // counter
  p.push([box(5.2, 0.98, 0.7), W2, 0, 0.55, -1.2], [box(5.6, 0.12, 1), W3, 0, 1.08, -1.2]);
  for (let i = 0; i < 7; i++) p.push([box(0.09, 0.9, 0.06), W1, i * 0.84 - 2.52, 0.55, -0.83]);
  p.push([box(5.3, 0.14, 0.08), W1, 0, 0.16, -0.82], [box(5.3, 0.1, 0.08), W1, 0, 0.95, -0.82]);
  // scales
  p.push(
    [cyl(0.17, 0.22, 0.07, 12), BRASS, 1.25, 1.17, -1.15],
    [cyl(0.025, 0.035, 0.75, 8), BRASS, 1.25, 1.55, -1.15],
    [ball(0.06, 8, 6), BRASS, 1.25, 1.95, -1.15],
    beam(BRASS, 0.04, 0.8, 1.83, -1.15, 1.7, 1.91, -1.15),
    [cyl(0.2, 0.1, 0.07, 12), BRASS, 0.8, 1.42, -1.15],
    [cyl(0.2, 0.1, 0.07, 12), BRASS, 1.7, 1.5, -1.15],
    [new THREE.IcosahedronGeometry(0.11), 0xf2b52a, 0.8, 1.52, -1.15],
    [cyl(0.07, 0.08, 0.14, 8), IRON, 1.7, 1.6, -1.15],
  );
  for (const x of [0.8, 1.7])
    for (const s of [-0.16, 0.16])
      p.push(beam(IRON, 0.012, x + s, x < 1 ? 1.44 : 1.52, -1.15, x, x < 1 ? 1.83 : 1.91, -1.15));
  // the book of sales, coins and mugs
  p.push(
    [box(0.6, 0.05, 0.42), 0x7c2a22, -1, 1.165, -1.1, 0, 0.2],
    [box(0.54, 0.03, 0.37), 0xf3ead2, -1, 1.2, -1.1, 0, 0.2],
  );
  for (const [x, z, n] of [
    [-0.25, -1, 5],
    [-0.12, -1.1, 3],
    [-0.3, -1.16, 2],
  ])
    p.push([cyl(0.05, 0.05, n * 0.025, 9), 0xf2b52a, x, 1.14 + n * 0.0125, z]);
  p.push(...mug(-2, 1.14, -1.05), ...mug(-2.3, 1.14, -1.25), ...mug(2.35, 1.14, -1.1));
  // four open crates for the ore
  for (const x of CRATES) {
    p.push([box(1.16, 0.08, 1.16), W1, x, 0.12, -1]);
    for (const s of [-1, 1])
      for (const y of [0.27, 0.54]) {
        p.push([box(1.22, 0.23, 0.07), y === 0.54 ? W2 : W3, x, y, -1 + s * 0.58]);
        p.push([box(0.07, 0.23, 1.1), y === 0.54 ? W2 : W3, x + s * 0.58, y, -1]);
      }
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) p.push([box(0.13, 0.66, 0.13), W1, x + sx * 0.57, 0.37, -1 + sz * 0.57]);
  }
  // barrels at the back and in the front corner
  p.push(...barrel(-5.6, -3.5, 1.1), ...barrel(-4.5, -3.8), ...barrel(5.5, -3.6, 1.1), ...barrel(4.4, -3.8));
  p.push(...barrel(5.3, 2.7, 1.05), ...mug(5.2, 1.13, 2.6), ...mug(5.45, 1.13, 2.85));
  p.push([cyl(0.42, 0.42, 0.05, 12), W2, 5.3, 1.1, 2.7]);
  // a low shelf behind the merchant, with bottles
  p.push([box(5, 0.09, 0.5), W2, 0, 1.25, -4.2], [box(5, 0.09, 0.5), W2, 0, 0.6, -4.2]);
  for (const x of [-2.4, 0, 2.4]) p.push([box(0.12, 1.3, 0.46), W1, x, 0.65, -4.2]);
  for (let i = 0; i < 9; i++) {
    const c = [0x2f6b45, 0x7c2a22, 0x35566f][i % 3],
      x = i * 0.5 - 2;
    p.push([cyl(0.08, 0.09, 0.28, 8), c, x, 1.43, -4.2], [cyl(0.03, 0.05, 0.16, 6), c, x, 1.64, -4.2]);
  }
  // a table with two benches
  p.push([box(1.1, 0.1, 2.5), W3, -5, 0.86, 2.2]);
  for (const z of [1.3, 3.1]) p.push([box(0.8, 0.8, 0.14), W1, -5, 0.45, z]);
  for (const x of [-5.95, -4.05]) {
    p.push([box(0.36, 0.08, 2.3), W2, x, 0.5, 2.2]);
    for (const z of [1.4, 3]) p.push([box(0.3, 0.44, 0.1), W1, x, 0.26, z]);
  }
  p.push(...mug(-5.2, 0.91, 1.6), ...mug(-4.75, 0.91, 2.4), ...mug(-5.25, 0.91, 2.9));
  p.push([cyl(0.24, 0.17, 0.06, 12), 0xd8d2c2, -4.95, 0.94, 2], [ball(0.13, 8, 6), 0xc98a44, -4.95, 1.02, 2]);
  return p;
}
const LAMPS = [
  [-5, 4.4, LONG / 3],
  [5, 4.4, LONG / 3],
  [-6, 4.4, -LONG / 3],
  [6, 4.4, -LONG / 3],
  [-5, 4.4, LONG],
  [5, 4.4, LONG],
];

// The light of the lanterns, worked out in the material: real lamps would make every other thing slower too
const SPOTS = LAMPS.map(([x, y, z]) =>
  new THREE.Vector3(x, y, z)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), FACE)
    .add(new THREE.Vector3(MARKET.x, 0, MARKET.z)),
);
function lamplight(m) {
  m.onBeforeCompile = (s) => {
    s.uniforms.spots = { value: SPOTS };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 lampP;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vec4 lampQ=vec4(position,1.);
#ifdef USE_INSTANCING
lampQ=instanceMatrix*lampQ;
#endif
lampP=(modelMatrix*lampQ).xyz;`,
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 lampP; uniform vec3 spots[${SPOTS.length}];`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float lamp=0.;
for(int i=0;i<${SPOTS.length};i++){
  vec3 to=spots[i]-lampP; float far=dot(to,to);
  lamp+=max(0.,dot(normal,normalize((viewMatrix*vec4(to,0.)).xyz))*.8+.2)/(1.+far*.2);
}
totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*lamp*2.6;`,
      );
  };
  return m;
}

// ---------- text ----------
const canvas = (w, h) => {
  const e = document.createElement('canvas');
  e.width = w;
  e.height = h;
  const tex = new THREE.CanvasTexture(e);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { c: e.getContext('2d'), tex };
};
// One line that never gets wider than w. y is the middle of the line
function text(c, s, x, y, size, color, w, align = 'left') {
  c.font = `${size}px ${FONT}`;
  const wide = c.measureText(s).width;
  if (wide > w) c.font = `${(size * w) / wide}px ${FONT}`;
  c.textAlign = align;
  c.fillStyle = color;
  c.fillText(s, x, y + c.measureText('H').actualBoundingBoxAscent / 2);
}
// An arrow by itself, so nobody has to see the colours
function arrow(c, x, y, s, up, color) {
  const d = up ? -1 : 1;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y + d * s);
  c.lineTo(x + s * 0.92, y - d * s * 0.05);
  c.lineTo(x + s * 0.38, y - d * s * 0.05);
  c.lineTo(x + s * 0.38, y - d * s);
  c.lineTo(x - s * 0.38, y - d * s);
  c.lineTo(x - s * 0.38, y - d * s * 0.05);
  c.lineTo(x - s * 0.92, y - d * s * 0.05);
  c.fill();
}
// Flat pictures that show parts of one texture: [w, h, x, y, z, left, top, right, bottom], the last four from 0 to 1.
// A width below zero turns the picture to the back
function labels(list) {
  const pos = [],
    uv = [],
    nor = [];
  for (const [w, h, x, y, z, u0, v0, u1, v1] of list)
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      pos.push(x + (a - 0.5) * w, y + (b - 0.5) * h, z);
      uv.push(u0 + a * (u1 - u0), 1 - v1 + b * (v1 - v0));
      nor.push(0, 0, Math.sign(w));
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

export class Market {
  constructor(world) {
    this.cam = world.cam;
    this.t = 0;
    this.wait = 0; // until the next look at the prices
    this.sample = 0; // until the next point in the graph
    this.sim = null;
    this.past = Array.from({ length: KINDS }, () => new Float32Array(PAST));
    this.n = 0; // points in the graph
    this.head = 0; // where the next one goes
    this.key = '';
    this.cheer = 0;
    this.seen = true;
    this.old = 0; // prices moved while nobody looked
    this.fills = new Float32Array(KINDS).fill(-1);
    this.v = new THREE.Vector3();
    this.o = new THREE.Object3D();
    const g = (this.g = new THREE.Group());
    g.position.set(MARKET.x, 0, MARKET.z);
    g.rotation.y = FACE;
    world.scene.add(g);

    const wood = lamplight(paint.clone());
    wood.roughness = 0.85;
    wood.metalness = 0.05;
    const put = (geo, m, shadow = true) => {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = o.receiveShadow = shadow;
      g.add(o);
      return o;
    };
    const inner = (this.in = new THREE.Group());
    inner.scale.setScalar(BIG);
    inner.position.z = -2;
    g.add(inner);
    put(merged(barn()), wood);
    const things = put(merged(inside()), wood);
    inner.add(things);
    put(merged(frame()), wood).castShadow = false;
    // glass of the lanterns
    put(
      merged(LAMPS.map(([x, y, z]) => [cyl(0.25, 0.25, 0.7, 6), 0xffc45a, x, y, z])),
      new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      false,
    );
    this.words(put);
    this.screens(put);
    this.heaps(inner);
    this.merchant(inner, wood);
    this.beacon(world.scene);
    g.updateMatrixWorld(true);
  }
  // The name on the roof and on the crates: one picture, one draw
  words(put) {
    const { c, tex } = canvas(1024, 384);
    c.fillStyle = '#4a2c16';
    c.fillRect(0, 0, 1024, 384);
    c.strokeStyle = '#e0ae3c';
    c.lineWidth = 8;
    c.strokeRect(14, 14, 996, 192);
    text(c, 'ORE MARKET', 512, 112, 166, '#ffd86b', 900, 'center');
    // the second one is on the back of the big screen
    const crates = [],
      list = [
        [12, 2.5, 0, 7.9, LONG + 0.74, 0, 0, 1, 220 / 384],
        [-15, 3.1, 0, LOW + SH / 2 + 1.5, AT - 0.42, 0, 0, 1, 220 / 384],
      ];
    CRATES.forEach((x, i) => {
      c.fillStyle = '#f3e6c6';
      c.fillRect(i * 256 + 6, 234, 244, 140);
      c.fillStyle = '#' + matColor[i + ORE].getHexString();
      c.fillRect(i * 256 + 18, 338, 220, 26);
      text(c, MATS[i + ORE].name.toUpperCase(), i * 256 + 128, 286, 84, '#2a1a0e', 216, 'center');
      crates.push([0.94, 0.5, x, 0.4, -0.37, (i * 256 + 6) / 1024, 234 / 384, (i * 256 + 250) / 1024, 374 / 384]);
    });
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex });
    m.emissiveIntensity = 0.8; // the front is in the shade
    lamplight(m);
    put(labels(list), m, false).receiveShadow = true;
    this.in.add(put(labels(crates), m, false));
  }
  // The big screen above the roof and a small one over the counter show the same picture
  screens(put) {
    this.pic = canvas(CW, CH);
    this.pic.c.textBaseline = 'alphabetic';
    const m = new THREE.MeshBasicMaterial({ map: this.pic.tex, toneMapped: false }),
      see = () => {
        this.seen = true;
        // somebody turned to look at old prices: draw the new ones at once
        if (this.old) this.old = this.wait = 0;
      };
    for (const [w, y, z] of [
      [SW, LOW + SH / 2, AT + 0.64],
      [6.3, 4.9, -1.04],
    ]) {
      const o = put(new THREE.PlaneGeometry(w, (w * SH) / SW), m, false);
      o.position.set(0, y, z);
      if (w !== SW) this.in.add(o);
      o.onBeforeRender = see; // nobody looks: no need to draw it again
    }
  }
  heaps(g) {
    const parts = [];
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 26) * 0.43;
      parts.push([
        new THREE.DodecahedronGeometry(0.13 + ((i * 7) % 5) * 0.012),
        0xffffff,
        Math.cos(a) * r,
        0.2 - r * r * 0.9,
        Math.sin(a) * r,
        i,
        i * 2,
      ]);
    }
    parts.push([box(1.04, 0.1, 1.04), 0xbbbbbb, 0, -0.04, 0]);
    this.ore = new THREE.InstancedMesh(
      merged(parts),
      lamplight(
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2, flatShading: true }),
      ),
      KINDS,
    );
    this.ore.receiveShadow = true;
    this.ore.frustumCulled = false;
    // a little lighter than in the hill, because it is dark under the roof
    const c = new THREE.Color();
    for (let i = 0; i < KINDS; i++) this.ore.setColorAt(i, c.copy(matColor[i + ORE]).multiplyScalar(1.5));
    g.add(this.ore);
  }
  merchant(g, mat) {
    const SKIN = 0xe9b089,
      SHIRT = 0x2f6f8f,
      HAIR = 0x7a3f1c;
    this.man = new THREE.Group();
    const add = (parts) => {
      const o = new THREE.Mesh(merged(parts), mat);
      o.castShadow = o.receiveShadow = true;
      this.man.add(o);
      return o;
    };
    add([
      [cyl(0.13, 0.15, 0.8, 8), 0x3a3230, 0.16, 0.42, 0],
      [cyl(0.13, 0.15, 0.8, 8), 0x3a3230, -0.16, 0.42, 0],
      [cyl(0.31, 0.38, 0.72, 12), SHIRT, 0, 1.12, 0],
      [ball(0.31, 12, 8), SHIRT, 0, 1.45, 0],
      [cyl(0.33, 0.4, 0.78, 12, 1), 0xf0e6cc, 0, 1.02, 0.035], // apron
      [cyl(0.385, 0.385, 0.07, 12), 0x7c2a22, 0, 0.95, 0.03],
      [cyl(0.1, 0.12, 0.16, 8), SKIN, 0, 1.74, 0],
    ]);
    this.headM = add([
      [ball(0.24, 12, 10), SKIN, 0, 0.14, 0],
      [ball(0.055, 8, 6), 0xd98e6a, 0, 0.12, 0.25],
      [ball(0.032, 6, 5), 0x1c1512, 0.09, 0.19, 0.215],
      [ball(0.032, 6, 5), 0x1c1512, -0.09, 0.19, 0.215],
      [box(0.09, 0.025, 0.03), HAIR, 0.09, 0.265, 0.215, 0, 0, -0.2],
      [box(0.09, 0.025, 0.03), HAIR, -0.09, 0.265, 0.215, 0, 0, 0.2],
      [ball(0.07, 8, 6).scale(1.5, 0.55, 0.8), 0x5e2f14, 0.085, 0.06, 0.225, 0, 0, -0.25],
      [ball(0.07, 8, 6).scale(1.5, 0.55, 0.8), 0x5e2f14, -0.085, 0.06, 0.225, 0, 0, 0.25],
      [ball(0.2, 10, 8), HAIR, 0, -0.03, 0.06], // beard
      [cyl(0.36, 0.38, 0.045, 14), 0xc9a55a, 0, 0.3, 0], // straw hat
      [cyl(0.19, 0.24, 0.2, 12), 0xc9a55a, 0, 0.41, 0],
      [cyl(0.245, 0.25, 0.06, 12), 0x7c2a22, 0, 0.345, 0],
    ]);
    this.headM.position.y = 1.8;
    this.arms = [-1, 1].map((s) => {
      const a = add([
        [ball(0.12, 8, 6), SHIRT],
        [cyl(0.1, 0.085, 0.36, 8), SHIRT, 0, -0.18, 0],
        [cyl(0.07, 0.06, 0.26, 8), SKIN, 0, -0.46, 0],
        [ball(0.085, 8, 6), SKIN, 0, -0.62, 0],
      ]);
      a.position.set(s * 0.37, 1.5, 0);
      return a;
    });
    this.man.position.set(0, 0.06, -2.05);
    g.add(this.man);
  }
  // A green light beam and a big arrow above the roof
  beacon(scene) {
    this.sign = new THREE.Group();
    this.sign.position.set(MARKET.x, 0, MARKET.z);
    this.sign.visible = false;
    const pos = [],
      col = [],
      ix = [],
      ys = [30, 38, 56, 90, 145],
      al = [0.1, 0.75, 0.7, 0.55, 0];
    const c = new THREE.Color(0x12e86a);
    ys.forEach((y, j) => {
      for (let i = 0; i < 5; i++) {
        pos.push((i - 2) * 0.85, y, 0);
        col.push(c.r, c.g, c.b, al[j] * [0, 0.55, 1, 0.55, 0][i]);
        const k = j * 5 + i;
        if (i < 4 && j < ys.length - 1) ix.push(k, k + 1, k + 5, k + 1, k + 6, k + 5);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setIndex(ix);
    const beamM = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    );
    // the arrow: a flat shape with a dark edge, always turned to the player
    const flat = (s, z) =>
      new THREE.ExtrudeGeometry(
        new THREE.Shape(
          [
            [0, -2.6 * s],
            [2.5 * s, 0.1],
            [1 * s, 0.1],
            [1 * s, 2.4 * s],
            [-1 * s, 2.4 * s],
            [-1 * s, 0.1],
            [-2.5 * s, 0.1],
          ].map(([x, y]) => new THREE.Vector2(x, y)),
        ),
        { depth: z, bevelEnabled: false },
      );
    this.down = new THREE.Mesh(
      merged([
        [flat(1.17, 0.5), 0x04381c, 0, 0, -0.25],
        [flat(0.96, 0.9), 0x2bff80, 0, 0, -0.45],
      ]),
      new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }),
    );
    this.down.position.y = 36;
    this.sign.add(beamM, this.down);
    scene.add(this.sign);
  }

  // ---------- the picture on the screens ----------
  draw(q, status) {
    const { c, tex } = this.pic,
      blink = this.blink;
    c.fillStyle = '#0a1014';
    c.fillRect(0, 0, CW, CH);
    // status
    const [words, back, ink] =
      status === 'sell'
        ? ['SELL NOW', '#17d765', '#03210f']
        : status === 'wait'
          ? ['WAIT FOR GREEN', '#5a1712', '#ffd9d0']
          : ['DIG FOR ORE', '#23323c', '#ffd34d'];
    c.fillStyle = back;
    c.fillRect(0, 0, CW, HEAD);
    const sell = status === 'sell';
    text(c, words, CW / 2, HEAD / 2, 150, ink, sell ? 700 : 980, 'center');
    if (sell) for (const x of [104, CW - 104]) arrow(c, x, HEAD / 2 + (blink ? 6 : -6), 52, false, ink);
    // one row for each ore
    const h = (CH - HEAD) / KINDS;
    q.rows.forEach((r, i) => {
      const y = HEAD + i * h,
        m = y + h / 2,
        hot = r.boom > 0,
        color = r.good ? GREEN : RED;
      c.fillStyle = r.good ? '#0c3320' : '#2a1413';
      c.fillRect(0, y + 4, CW, h - 4);
      c.fillStyle = '#' + matColor[r.i].getHexString();
      c.fillRect(18, m - 32, 68, 68);
      c.strokeStyle = '#e8eef0';
      c.lineWidth = 5;
      c.strokeRect(18, m - 32, 68, 68);
      const name = r.name.toUpperCase();
      if (hot) {
        text(c, name, 104, m - 24, 48, '#fff', 210);
        c.fillStyle = blink ? '#ffd93b' : '#ffffff';
        c.fillRect(102, m + 4, 214, 46);
        text(c, `3x  ${Math.ceil(r.boom)} s`, 209, m + 27, 44, '#1c1400', 200, 'center');
      } else text(c, name, 104, m + 2, 78, '#fff', 212);
      arrow(c, 368, m + 2, 38, r.good, color);
      text(c, r.pct + '%', 636, m + 2, 104, color, 218, 'right');
      text(c, fmt(r.price) + '/t', 824, m + 2, 62, '#fff', 166, 'right');
      this.graph(c, i, 842, y + 12, 170, h - 20);
      if (hot && blink) {
        c.strokeStyle = '#ffd93b';
        c.lineWidth = 7;
        c.strokeRect(4, y + 7, CW - 8, h - 10);
      }
    });
    tex.needsUpdate = true;
  }
  graph(c, i, x, y, w, h) {
    const p = this.past[i],
      n = this.n;
    let top = 170;
    for (let k = 0; k < n; k++) top = Math.max(top, p[k] * 1.05);
    const at = (v) => y + h - clamp01((v - 50) / (top - 50)) * h,
      line = at(100);
    c.fillStyle = '#05090b';
    c.fillRect(x, y, w, h);
    c.fillStyle = '#c9d3d6';
    for (let k = 0; k < 9; k++) c.fillRect(x + 2 + k * 19, line - 1.5, 12, 3); // the normal price
    if (n < 2) return;
    c.lineWidth = 6;
    c.lineJoin = 'round';
    // green above the line and red below it
    for (const up of [true, false]) {
      c.save();
      c.beginPath();
      c.rect(x, up ? y : line, w, up ? line - y : y + h - line);
      c.clip();
      c.strokeStyle = up ? GREEN : RED;
      c.beginPath();
      for (let k = 0; k < n; k++)
        c.lineTo(x + w - 4 - ((n - 1 - k) * (w - 8)) / (PAST - 1), at(p[(this.head - n + k + PAST) % PAST]));
      c.stroke();
      c.restore();
    }
  }
  // Twice a second: read the prices, and draw only when something is new
  look(sim) {
    const q = sim.quote(),
      status = q.sell ? 'sell' : q.value >= 1 ? 'wait' : 'dig';
    this.sign.visible = q.sell;
    let changed = false;
    for (let i = 0; i < KINDS; i++) {
      // a full crate is a tenth of the hill
      const f = clamp01(Math.log10(1 + (q.rows[i].t / sim.total) * 1e5) / 4);
      if (Math.abs(f - this.fills[i]) < 0.004) continue;
      this.fills[i] = f;
      changed = true;
      this.o.position.set(CRATES[i], 0.32 + f * 0.3, -1);
      this.o.scale.set(1, 0.6 + f * 0.9, 1);
      if (!f) this.o.scale.setScalar(0);
      this.o.updateMatrix();
      this.ore.setMatrixAt(i, this.o.matrix);
    }
    if (changed) this.ore.instanceMatrix.needsUpdate = true;
    if (!this.seen) return void (this.old = 1);
    this.blink = !this.blink;
    let key = status + this.head + '/' + this.n;
    for (const r of q.rows) key += `|${r.pct} ${fmt(r.price)} ${Math.ceil(r.boom)}`;
    if (q.sell || q.rows.some((r) => r.boom > 0)) key += this.blink;
    if (key === this.key) return;
    this.key = key;
    this.seen = false;
    this.draw(q, status);
  }
  update(dt, sim) {
    if (sim !== this.sim) {
      this.sim = sim;
      this.n = this.head = this.sample = this.wait = 0;
      this.sales = sim.s.sales;
      this.key = '';
      this.seen = true;
    }
    if (sim.s.sales > this.sales) {
      this.cheer = FULL;
      this.wait = 0;
    }
    this.sales = sim.s.sales;
    if (dt && (this.sample -= dt) <= 0) {
      this.sample = Math.max(0, this.sample + 1);
      for (let i = 0; i < KINDS; i++) this.past[i][this.head] = sim.mult(i + ORE) * 100;
      this.head = (this.head + 1) % PAST;
      this.n = Math.min(PAST, this.n + 1);
    }
    // a new game shows its prices at once, also when it is paused
    if ((this.wait -= dt) <= 0 && (dt || !this.key)) {
      this.wait = 0.5;
      this.look(sim);
    }
    if (!dt) return;
    this.t += dt;
    const t = this.t,
      p = this.cam.position;
    if (this.sign.visible) {
      this.sign.rotation.y = Math.atan2(p.x - MARKET.x, p.z - MARKET.z);
      this.down.position.y = 36 + Math.sin(t * 3.2) * 0.9;
    }
    // the merchant
    const v = this.in.worldToLocal(this.v.copy(p)),
      man = this.man,
      near = Math.hypot(v.x, v.z) < 16,
      to = near
        ? Math.max(-1.9, Math.min(1.9, Math.atan2(v.x - man.position.x, v.z - man.position.z)))
        : Math.sin(t * 0.4) * 0.5;
    if (Math.hypot(v.x, v.z) > 45) return;
    man.rotation.y += (to - man.rotation.y) * Math.min(1, dt * 5);
    this.cheer = Math.max(0, this.cheer - dt);
    const c = Math.min(1, this.cheer * 3, (FULL - this.cheer) * 8 + 0.2) * (this.cheer > 0 ? 1 : 0);
    man.position.y = 0.06 + Math.sin(t * 2.2) * 0.012 + Math.abs(Math.sin(this.cheer * 9)) * 0.22 * c;
    this.headM.rotation.set(Math.sin(t * 1.3) * 0.05 - c * 0.2, 0, Math.sin(t * 0.9) * 0.07);
    const wave = near ? Math.max(0, Math.sin(t * 0.7)) ** 6 : 0;
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1,
        up = Math.max(c, i ? wave : 0);
      a.rotation.x = -0.75 * (1 - up) + Math.sin(t * 2.2 + i) * 0.04;
      a.rotation.z = s * (0.12 + up * (2.5 + Math.sin(t * 11) * 0.25));
    });
  }
}
