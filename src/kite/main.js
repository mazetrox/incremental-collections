import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { music, musicState } from '../music.js';
import { graphics } from '../graphics.js';
import { volume, volumeState } from '../volume.js';
import { touch, touchControls } from '../touch.js';
import { leaderboard } from '../shared/leaderboard.js';
import { withPrestige } from '../shared/ranks.js';
import {
  Core,
  NANOS,
  SKILLS,
  UPS,
  TYPES,
  ROCKS,
  R,
  CAP,
  BOSS_AT,
  fmt,
  upCost,
  xpFor,
  rng,
  bonus,
  PRESTIGE,
  prestigeAt,
  canPrestige,
  prestige,
  openSave,
} from './core.js';
import { Fx, HUE } from './fx.js';
import { sfx, start, setVolume } from './sound.js';
import { Bot } from './bot.js';
const VERSION = '0.11',
  KEY = 'kite-the-swarm';
const $ = (id) => document.getElementById(id),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  clock = (s) => ((s / 60) | 0) + ':' + String((s % 60) | 0).padStart(2, '0');

// ---- save ----
let old = null;
try {
  old = JSON.parse(localStorage.getItem(KEY));
} catch {}
const save = openSave(old);
// ---- buttons: 1-5 always work, and each nano has one more button you can choose ----
const BTN = { Mouse0: 'Left click', Mouse2: 'Right click', Mouse1: 'Middle click', Space: 'Space' };
for (const c of 'QWERTFGZXCV') BTN['Key' + c] = c;
const DEF = ['Mouse0', 'Space', 'Mouse2', 'KeyQ', 'KeyE'];
if (!Array.isArray(save.binds) || save.binds.length !== 5) save.binds = [...DEF];
save.binds = save.binds.map((c, i) => (c === '' || (c in BTN && save.binds.indexOf(c) === i) ? c : ''));
const btn = (n) => (touch.on && NANOS[n].name) || BTN[save.binds[n]] || NANOS[n].key,
  nanoOf = (c) => (c.startsWith('Digit') ? '12345'.indexOf(c[5]) : save.binds.indexOf(c));
const store = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {}
};

// ---- scene ----
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.25;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0c1420');
scene.fog = new THREE.Fog('#0c1420', 62, 125);
const cam = new THREE.PerspectiveCamera(44, 1, 1, 260);
let zoom = 41;
scene.add(new THREE.HemisphereLight('#a9c3e6', '#4a3a2c', 1.5));
const sun = new THREE.DirectionalLight('#ffe0b8', 2.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 5, far: 130 });
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const paint = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.62,
  metalness: 0.12,
  flatShading: true,
});
const part = (g, c, x = 0, y = 0, z = 0, s = [1, 1, 1], rx = 0, ry = 0, rz = 0, glow = 1) => {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  g.scale(...s)
    .rotateX(rx)
    .rotateY(ry)
    .rotateZ(rz)
    .translate(x, y, z);
  const q = new THREE.Color(c).multiplyScalar(glow),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) q.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};
const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  cone = (r, h, n = 5) => new THREE.ConeGeometry(r, h, n),
  cyl = (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n);
// everything looks along +x
const GEO = [
  mergeGeometries([
    part(ico(0.62, 1), '#5f8a86', -0.08, 0.62, 0, [1.05, 0.8, 1]),
    part(ico(0.36), '#7fb0a4', -0.32, 1, 0.22),
    part(ico(0.32), '#8cc0b0', -0.22, 1.03, -0.25),
    part(ico(0.3), '#6f9c92', 0.16, 1.02, 0.02),
    part(ico(0.32), '#48655f', 0.52, 0.52, 0),
    part(ico(0.1), '#ffd070', 0.78, 0.6, 0.14, [1, 1, 1], 0, 0, 0, 7),
    part(ico(0.1), '#ffd070', 0.78, 0.6, -0.14, [1, 1, 1], 0, 0, 0, 7),
    ...[
      [0.35, 0.5],
      [0.35, -0.5],
      [-0.4, 0.52],
      [-0.4, -0.52],
    ].map(([x, z]) => part(cone(0.17, 0.6, 4), '#384d49', x, 0.26, z, [1, 1, 1], Math.PI)),
  ]),
  mergeGeometries([
    part(cone(0.36, 1.6, 5), '#d9562a', 0.12, 0.55, 0, [1, 1, 1], 0, 0, -Math.PI / 2),
    part(cone(0.17, 0.8, 4), '#ffb03c', -0.35, 0.92, 0, [1, 1, 1], 0, 0, 0.9),
    part(cone(0.13, 0.7, 4), '#ff8f2e', -0.12, 0.72, 0.42, [1, 1, 1], 1.1),
    part(cone(0.13, 0.7, 4), '#ff8f2e', -0.12, 0.72, -0.42, [1, 1, 1], -1.1),
    part(ico(0.09), '#fff0a0', 0.62, 0.68, 0.13, [1, 1, 1], 0, 0, 0, 7),
    part(ico(0.09), '#fff0a0', 0.62, 0.68, -0.13, [1, 1, 1], 0, 0, 0, 7),
    ...[
      [0.25, 0.3],
      [0.25, -0.3],
      [-0.35, 0.3],
      [-0.35, -0.3],
    ].map(([x, z]) => part(cone(0.09, 0.5, 4), '#6e2412', x, 0.22, z, [1, 1, 1], Math.PI)),
  ]),
  mergeGeometries([
    part(ico(0.6, 1), '#55702f', -0.1, 0.85, 0, [1, 1.05, 1]),
    part(ico(0.4, 1), '#8fe83a', -0.3, 1.45, 0, [1, 1, 1], 0, 0, 0, 1.15),
    part(cyl(0.16, 0.3, 0.7), '#3e5223', 0.5, 1.05, 0, [1, 1, 1], 0, 0, -1.1),
    part(ico(0.1), '#e8ff9a', 0.4, 1.35, 0.22, [1, 1, 1], 0, 0, 0, 6),
    part(ico(0.1), '#e8ff9a', 0.4, 1.35, -0.22, [1, 1, 1], 0, 0, 0, 6),
    ...[0, 2.1, 4.2].map((a) =>
      part(cone(0.15, 0.9, 4), '#31421c', Math.cos(a) * 0.5 - 0.1, 0.36, Math.sin(a) * 0.5, [1, 1, 1], Math.PI),
    ),
  ]),
];
GEO.push(
  mergeGeometries([
    part(ico(2.4, 1), '#8c2f22', -0.2, 2.6, 0, [1.15, 0.85, 1.1]),
    part(ico(1.4), '#b5452c', -1.2, 4, 0.9),
    part(ico(1.5), '#a13a28', -1.1, 4.1, -0.9),
    part(ico(1.2), '#c9573a', 0.4, 4.2, 0),
    part(ico(1.15), '#5a221b', 2.3, 2.6, 0),
    part(ico(1), '#ff5a1e', 0.1, 3.3, 1.5, [1, 0.5, 1], 0, 0, 0, 3),
    part(ico(1), '#ff5a1e', 0.1, 3.3, -1.5, [1, 0.5, 1], 0, 0, 0, 3),
    part(ico(0.26), '#ffcf5a', 3.3, 3, 0.5, [1, 1, 1], 0, 0, 0, 8),
    part(ico(0.26), '#ffcf5a', 3.3, 3, -0.5, [1, 1, 1], 0, 0, 0, 8),
    part(cone(0.42, 2.6), '#e6d9c4', 2.5, 4.1, 0.9, [1, 1, 1], 0.5, 0, -0.7),
    part(cone(0.42, 2.6), '#e6d9c4', 2.5, 4.1, -0.9, [1, 1, 1], -0.5, 0, -0.7),
    ...[
      [1.5, 2.1],
      [1.5, -2.1],
      [-1.7, 2.1],
      [-1.7, -2.1],
    ].map(([x, z]) => part(cyl(0.75, 0.5, 2.4), '#4a4039', x, 1.2, z)),
  ]),
);
const herd = GEO.map((g, i) => {
  const m = new THREE.InstancedMesh(g, paint, i === 3 ? 2 : CAP);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((i === 3 ? 2 : CAP) * 3), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  m.frustumCulled = false;
  m.castShadow = m.receiveShadow = true;
  m.count = 0;
  scene.add(m);
  return m;
});
{
  // ground, rocks and crater wall
  const S = 1024,
    cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const x = cv.getContext('2d'),
    im = x.createImageData(S, S),
    f = rng(4),
    P = 256,
    v = Array.from({ length: P * P }, () => f());
  const nz = (a, b, w) => {
      const i = Math.floor(a),
        j = Math.floor(b),
        u = (a - i) ** 2 * (3 - 2 * (a - i)),
        t = (b - j) ** 2 * (3 - 2 * (b - j)),
        g = (p, q) => v[(((q % w) + w) % w) * P + (((p % w) + w) % w)];
      return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - t) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * t;
    },
    H = new Float32Array(S * S);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      let h = 0,
        a = 0.5;
      for (const w of [8, 16, 32, 64, 128]) {
        h += Math.abs(nz((i / S) * w, (j / S) * w, w) * 2 - 1) * a;
        a *= 0.45;
      }
      H[j * S + i] = h;
    }
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const h = H[j * S + i],
        d = (h - H[((j + 2) % S) * S + ((i + 2) % S)]) * 1.2,
        k = clamp(0.3 + h * 0.4 + d, 0, 1),
        o = (j * S + i) * 4;
      im.data[o] = 122 * k;
      im.data[o + 1] = 128 * k;
      im.data[o + 2] = 138 * k;
      im.data[o + 3] = 255;
    }
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9, 9);
  t.anisotropy = 8;
  const g = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }),
  );
  g.receiveShadow = true;
  scene.add(g);
  const stone = (x, z, r, h, seed) => {
    const q = ico(1, 2),
      p = q.attributes.position,
      w = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      w.fromBufferAttribute(p, i);
      const n = 1 + 0.3 * Math.sin(w.x * 4 + seed) * Math.cos(w.z * 3.3 + seed * 2) + 0.15 * Math.sin(w.y * 7 + seed);
      p.setXYZ(i, w.x * n, w.y * n, w.z * n);
    }
    return part(q, ['#6f6962', '#7b746b', '#625d58'][(seed % 3) | 0], x, h * 0.3, z, [r * 1.05, h, r * 1.05], 0, seed);
  };
  const all = ROCKS.map((o, i) => stone(o.x, o.y, o.r, o.r * 1.1 + 1, i + 1));
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * 6.283,
      d = R + 6 + f() * 5;
    all.push(stone(Math.cos(a) * d, Math.sin(a) * d, 5 + f() * 3, 6 + f() * 8, i + 40));
  }
  const m = new THREE.Mesh(
    mergeGeometries(all),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }),
  );
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
}
// the caster
const hero = new THREE.Group(),
  glow = (c) => new THREE.MeshBasicMaterial({ color: c });
{
  const m = new THREE.Mesh(
    mergeGeometries([
      part(cyl(0.3, 0.62, 1.25, 8), '#23303f', 0, 0.65, 0),
      part(cyl(0.42, 0.3, 0.5, 8), '#e8e2d2', 0, 1.45, 0),
      part(ico(0.3, 1), '#f2ead8', 0.04, 1.98, 0),
      part(cone(0.12, 0.75, 5), '#f7c64a', -0.02, 2.35, 0.24, [1, 1, 1], 0.5),
      part(cone(0.12, 0.75, 5), '#f7c64a', -0.02, 2.35, -0.24, [1, 1, 1], -0.5),
      part(cone(0.2, 0.9, 5), '#f7c64a', -0.05, 1.75, 0.52, [1, 1, 1], 1.1),
      part(cone(0.2, 0.9, 5), '#f7c64a', -0.05, 1.75, -0.52, [1, 1, 1], -1.1),
      part(cyl(0.1, 0.1, 0.8, 6), '#e8e2d2', 0.4, 1.35, 0.38, [1, 1, 1], 0, 0, -1.2),
      part(cyl(0.1, 0.1, 0.8, 6), '#e8e2d2', 0.4, 1.35, -0.38, [1, 1, 1], 0, 0, -1.2),
    ]),
    paint,
  );
  m.castShadow = true;
  hero.add(m);
  hero.scale.setScalar(1.25);
}
const hands = [0.38, -0.38].map((z) => {
  const m = new THREE.Mesh(ico(0.17, 1), glow(new THREE.Color(0.25, 0.8, 1.8)));
  m.position.set(0.82, 1.5, z);
  hero.add(m);
  return m;
});
// a king wears a crown: it comes with the first prestige
const crown = new THREE.Mesh(
  mergeGeometries([
    part(cyl(0.36, 0.33, 0.2, 10), '#a85e00'),
    part(cyl(0.28, 0.28, 0.02, 10), '#3a1c00', 0, 0.11, 0),
    ...[0, 1, 2, 3, 4].map((i) =>
      part(cone(0.13, 0.46, 4), '#e09a10', Math.cos(i * 1.257) * 0.29, 0.28, Math.sin(i * 1.257) * 0.29),
    ),
  ]),
  new THREE.MeshBasicMaterial({ vertexColors: true }), // its own light, so the lamp over the hero does not burn it white
);
crown.position.set(0.02, 2.75, 0);
crown.scale.setScalar(2);
hero.add(crown);
scene.add(hero);
const halo = new THREE.Mesh(
  new THREE.RingGeometry(1.05, 1.2, 48).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.8, depthWrite: false }),
);
scene.add(halo);
const lamp = new THREE.PointLight('#cfe4ff', 60, 24, 1.5);
scene.add(lamp);
const boltM = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.16, 1.5, 3, 6).rotateZ(Math.PI / 2),
    glow(new THREE.Color(1, 3.2, 6)),
    160,
  ),
  orbM = new THREE.InstancedMesh(ico(0.5, 1), glow(new THREE.Color(0.5, 3.4, 1.1)), 8);
for (const m of [boltM, orbM]) {
  m.frustumCulled = false;
  m.count = 0;
  scene.add(m);
}
const fx = new Fx(scene, GEO.slice(0, 3), paint);
const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })),
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.38, 0.5, 0.95);
comp.addPass(new RenderPass(scene, cam));
comp.addPass(bloom);
comp.addPass(new OutputPass());
let plain = false;
function size() {
  const w = innerWidth || 1,
    h = innerHeight || 1,
    p = renderer.getPixelRatio();
  renderer.setSize(w, h, false);
  comp.setPixelRatio(p);
  comp.setSize(w, h);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  fx.sparks.m.uniforms.px.value = fx.smoke.m.uniforms.px.value = (h * p) / (2 * Math.tan((cam.fov * Math.PI) / 360));
}
addEventListener('resize', size);
size();

// ---- run state ----
let g = { over: 'x' },
  mode = 'menu',
  keys = {},
  mouse = { x: innerWidth / 2, y: innerHeight / 2 },
  aim = { x: 5, y: 0 },
  shake = 0,
  slow = 0,
  slowCd = 0,
  burstN = 0,
  burstT = 0,
  bot = null,
  endT = 0,
  shown = 0,
  dryT = 0,
  from = 'menu',
  bankT = 0,
  banked = 0;
const cc = new THREE.Vector3();
const ray = new THREE.Raycaster(),
  floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
  V = new THREE.Vector3(),
  V2 = new THREE.Vector2();
function newRun() {
  start();
  const { level, ups, skills, lv, xp, picks } = save;
  g = new Core({ level, ups, skills, lv, xp, picks, prestige: save.prestige });
  fx.clear();
  shake = slow = burstN = endT = banked = 0;
  shown = save.credits;
  save.runs++;
  store();
  bot = null;
  cc.set(0, 0, 0);
  keys = {};
  show(null);
  $('hud').hidden = false;
  big(`Level ${save.level}`, `The Rockfather comes at ${clock(BOSS_AT)}`);
}
function bank() {
  const d = g.credits - banked;
  banked = g.credits;
  save.credits += d;
  save.best = Math.max(save.best, g.best);
  save.skills = { ...g.skills };
  save.lv = g.lv;
  save.xp = g.xp;
  save.picks = g.picks;
  store();
}
const SCREENS = ['menu', 'pick', 'shop', 'set', 'pause', 'ask', 'glory'];
function show(id) {
  for (const s of SCREENS) $(s).hidden = s !== id;
  mode = id || 'play';
  document.body.classList.toggle('play', !id);
  if (!id) document.activeElement?.blur();
}

// ---- HUD ----
const CROWN = '<svg viewBox="0 0 40 30"><path d="M3 5l9 9 8-13 8 13 9-9-4 18H7zM7 25h26v4H7z"/></svg>';
function badges() {
  crown.visible = save.prestige > 0;
  for (const e of document.querySelectorAll('.crown')) {
    e.hidden = !save.prestige;
    e.innerHTML = CROWN + (e.closest('#hud') ? '' : 'Prestige ') + save.prestige;
  }
}
$('bar').innerHTML = NANOS.map(
  (q, i) =>
    `<div class="slot" title="${q.about}"><svg viewBox="0 0 40 40">${['<path d="M23 3 9 23h9l-3 14 16-21h-9z"/>', '<circle cx="20" cy="20" r="6"/><path fill="none" stroke-width="3.5" d="M20 5a15 15 0 1 1-.1 0"/>', '<circle cx="14" cy="26" r="9"/><path d="M19 15 36 3 25 21z"/>', '<path fill="none" stroke-width="3.5" d="M20 3v34M5 11l30 18M35 11 5 29"/>', '<circle cx="20" cy="20" r="5"/><path fill="none" stroke-width="3.5" d="M20 6c10 0 15 8 13 15M20 34C10 34 5 26 7 19"/>'][i]}</svg><i></i><b>${q.name}</b><kbd></kbd><em>${q.cost}</em></div>`,
).join('');
const slots = [...document.querySelectorAll('.slot')];
function labels() {
  slots.forEach((e, i) => {
    e.querySelector('kbd').textContent = NANOS[i].key + (save.binds[i] ? ' / ' + BTN[save.binds[i]] : '');
  });
  $('keys').innerHTML =
    `<dt>${save.binds.includes('KeyW') ? 'Arrow keys' : 'W A S D'}</dt><dd>Run</dd><dt>Hold Shift</dt><dd>Sprint, until the green bar is empty</dd>` +
    NANOS.map(
      (q, i) =>
        `<dt>${q.key}${save.binds[i] ? ' / ' + BTN[save.binds[i]] : ''}</dt><dd>${q.name}: ${['wake and pull a pack', 'ball that explodes where you aim', 'slow cast, giant hit', 'freeze them', 'suck them together'][i]}</dd>`,
    ).join('') +
    '<dt>Wheel / Esc</dt><dd>Zoom / pause</dd>';
}
let bigT;
function big(a, b, cls = '') {
  const e = $('stamp');
  e.className = '';
  void e.offsetWidth;
  e.innerHTML = `<b>${a}</b><span>${b || ''}</span>`;
  e.className = 'go ' + cls;
  clearTimeout(bigT);
  bigT = setTimeout(() => (e.className = ''), 2600);
}
const floats = [];
function float(x, z, html, cls, sz, life = 1.5) {
  if (floats.length > 13) floats.shift().e.remove();
  const e = document.createElement('div');
  e.className = 'fl ' + cls;
  e.style.fontSize = sz + 'px';
  e.innerHTML = html;
  $('floats').append(e);
  floats.push({ e, x, z, t: 0, life });
}
const proj = (x, y, z) => {
  V.set(x, y, z).project(cam);
  return [(V.x * 0.5 + 0.5) * innerWidth, (-V.y * 0.5 + 0.5) * innerHeight];
};
const TIPS = [
  [
    () =>
      `${touch.on ? 'Slide your left thumb' : save.binds.includes('KeyW') ? 'Arrow keys' : 'W A S D'} to run. Follow the dots on the map to a pack.`,
    () => near() < 28,
  ],
  [() => `<b>${btn(0)}</b> at a pack to wake it. Everyone in it will chase you.`, () => g.train > 10],
  [
    () => 'Run in a <b>big circle</b>. They bunch up behind you. Try to collect 30.',
    () => g.train > 28 || g.kills > 40,
  ],
  [
    () =>
      touch.on
        ? '<b>Singularity</b> sucks the pack together. Then drop the <b>Meteor</b>.'
        : `<b>${btn(4)}</b> on the pack: Singularity sucks them together. Then <b>${btn(2)}</b> for the Meteor.`,
    () => g.best >= 15,
  ],
  [
    () =>
      (touch.on ? 'Push the stick <b>far out</b>' : 'Hold <b>Shift</b>') +
      ' to sprint away. The green bar shows how long you can.',
    () => g.p.stamina < 60 || g.t > 60,
  ],
  [
    () =>
      touch.on
        ? 'Too close? <b>Root</b> freezes them, <b>Nova</b> blasts them away.'
        : `Too close? <b>${btn(3)}</b> freezes them, <b>${btn(1)}</b> throws a Nova that blasts them away.`,
    () => g.t > 75 || g.lv > 6,
  ],
];
let nearC = 99,
  nearT = 0;
const near = () => {
  if (g.t - nearT > 0.3 || g.t < nearT) {
    nearT = g.t;
    nearC = 99;
    for (let i = 0; i < g.n; i++) nearC = Math.min(nearC, Math.hypot(g.x[i] - g.p.x, g.y[i] - g.p.y));
  }
  return nearC;
};
const radar = $('radar').getContext('2d');
let rf = 0,
  train = 0;
function hud(dt) {
  const p = g.p;
  $('hp').style.transform = `scaleX(${p.hp / g.maxHp})`;
  $('hpt').textContent = Math.ceil(p.hp) + ' health';
  $('np').style.transform = `scaleX(${p.nano / g.maxNano})`;
  $('npt').textContent = Math.floor(p.nano) + ' nano';
  $('st2').style.transform = `scaleX(${p.stamina / 100})`;
  $('sta').className = p.tired ? 'tired' : '';
  $('low').style.opacity = clamp((0.45 - p.hp / g.maxHp) * 1.6, 0, 0.6) + clamp(0.5 - p.hurtT * 1.6, 0, 0.5);
  slots.forEach((e, i) => {
    const N = NANOS[i],
      k = g.cd[i] / g.cdOf(i);
    e.children[1].style.transform = `scaleY(${clamp(k, 0, 1)})`;
    e.classList.toggle('poor', p.nano < g.costOf(i));
    e.classList.toggle('on', g.casting?.n === i);
  });
  {
    const c = g.costOf(0).toFixed(1).replace('.0', ''),
      e = slots[0].querySelector('em');
    if (e.textContent !== c) e.textContent = c;
  }
  train = g.train;
  $('train').innerHTML = `<b>${train}</b>${train === 1 ? 'enemy chases' : 'enemies chase'} you`;
  shown += (save.credits + g.credits - banked - shown) * Math.min(1, dt * 7);
  $('cred').textContent = fmt(shown + 0.5);
  $('xp').style.transform = `scaleX(${clamp(g.xp / xpFor(g.lv), 0, 1)})`;
  $('lvt').textContent = 'Power ' + g.lv;
  $('clock').textContent = g.bossIn ? 'The Rockfather' : `Boss in ${clock(Math.max(0, BOSS_AT - g.t))}`;
  $('bb').hidden = !g.bossIn;
  $('bb').firstElementChild.style.transform = `scaleX(${g.over === 'win' ? 0 : g.bossHp})`;
  $('cast').hidden = !g.casting;
  if (g.casting) $('cast').firstElementChild.style.transform = `scaleX(${1 - g.casting.t / g.casting.T})`;
  dryT -= dt;
  $('dry').hidden = dryT <= 0;
  if (save.tips < TIPS.length && !g.over) {
    if (TIPS[save.tips][1]()) {
      save.tips++;
      store();
    }
  }
  const tip = TIPS[save.tips];
  const h = tip && !g.over ? tip[0]() : '';
  if ($('tip').innerHTML !== h) $('tip').innerHTML = h;
  $('tip').hidden = !h;
  if (++rf % 3 === 0) {
    const S = 170,
      k = S / 2 / (R + 3),
      c = radar;
    c.clearRect(0, 0, S, S);
    c.fillStyle = '#0b121bcc';
    c.beginPath();
    c.arc(S / 2, S / 2, S / 2 - 1, 0, 7);
    c.fill();
    c.fillStyle = '#55606c';
    for (const o of ROCKS) {
      c.beginPath();
      c.arc(S / 2 + o.x * k, S / 2 + o.y * k, Math.max(1.5, o.r * k), 0, 7);
      c.fill();
    }
    for (const aw of [0, 1]) {
      c.fillStyle = aw ? '#ff5b3a' : '#9fb4bd';
      for (let i = 0; i < g.n; i++)
        if (g.awake[i] === aw && g.type[i] !== 3) c.fillRect(S / 2 + g.x[i] * k - 1, S / 2 + g.y[i] * k - 1, 2, 2);
    }
    if (g.boss != null) {
      c.fillStyle = '#ffb03c';
      c.beginPath();
      c.arc(S / 2 + g.x[g.boss] * k, S / 2 + g.y[g.boss] * k, 5, 0, 7);
      c.fill();
    }
    c.fillStyle = '#6dff7a';
    for (const o of g.orbs) c.fillRect(S / 2 + o.x * k - 2, S / 2 + o.y * k - 2, 4, 4);
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(S / 2 + p.x * k, S / 2 + p.y * k, 3.5, 0, 7);
    c.fill();
  }
}
// ---- events from the rules ----
function events() {
  let pops = 0;
  const p = g.p;
  for (const e of g.events)
    switch (e.t) {
      case 'bolt':
        sfx.bolt();
        fx.burst(e.x + Math.cos(e.a), e.y + Math.sin(e.a), 3, 5, HUE.bolt, 0.4, 0.2);
        break;
      case 'fizz':
        fx.burst(e.x, e.y, 5, 6, HUE.bolt, 0.4, 0.3);
        break;
      case 'cast':
        if (e.n === 2) {
          sfx.charge(e.in);
          fx.put('aim', e.x, 0.12, e.y, e.r, e.in + 0.5, HUE.meteor);
        }
        break;
      case 'fall':
        fx.fall(e.x, e.y, e.in, e.small ? 0.8 : 2.1);
        break;
      case 'ball':
        sfx.throw();
        fx.ball(e.x, e.y, e.x2, e.y2, e.in, e.r);
        break;
      case 'hole':
        sfx.hole(e.in);
        fx.hole(e.x, e.y, e.r, e.in);
        fx.flash(e.x, e.y, HUE.collapse, 200);
        break;
      case 'boom':
        fx.boom(e.kind, e.x, e.y, e.r);
        {
          const d = Math.hypot(e.x - p.x, e.y - p.y),
            n = clamp(1.4 - d / 60, 0.3, 1.2);
          if (e.kind === 'meteor' || e.kind === 'collapse') {
            sfx.meteor();
            shake = Math.max(shake, n);
            if (g.skills.fire && e.kind === 'meteor') fx.put('fire', e.x, 0.09, e.y, e.r * 0.95, 2 + g.skills.fire);
          } else if (e.kind === 'nova') {
            sfx.nova();
            shake = Math.max(shake, 0.55);
            if (g.skills.fire) fx.put('fire', e.x, 0.09, e.y, e.r * 0.95, 2 + g.skills.fire);
          } else if (e.kind === 'mini' || e.kind === 'charged') {
            sfx.mini();
            shake = Math.max(shake, 0.35);
          } else if (e.kind === 'corpse') sfx.pop();
          else if (e.kind === 'bolt') sfx.zap();
          else if (e.kind === 'root') sfx.root();
          else if (e.kind === 'finale') {
            sfx.mini();
            shake = Math.max(shake, 0.6);
          }
        }
        break;
      case 'arc':
        sfx.arc();
        fx.arc(e.x, e.y, e.x2, e.y2);
        break;
      case 'kill':
        if (e.type === 3) {
          for (let i = 0; i < 6; i++) fx.boom('corpse', e.x + Math.random() * 6 - 3, e.y + Math.random() * 6 - 3, 5);
          fx.boom('meteor', e.x, e.y, 14);
        } else {
          burstN++;
          if (pops++ < 260) {
            fx.body(e.type, e.x, e.y, e.bx, e.by, e.ice);
            if (pops < 70)
              fx.burst(e.x, e.y, 3, 8, e.ice ? HUE.root : [HUE.corpse, HUE.meteor, HUE.green][e.type], 0.45, 0.45);
          }
        }
        break;
      case 'spit':
        sfx.spit();
        fx.put('aim', e.x2, 0.13, e.y2, e.r, e.in, HUE.green);
        {
          const x = e.x,
            z = e.y;
          fx.put('aim', x, 0.1, z, 0.01, e.in, HUE.green, (q, k) => {
            const a = x + (e.x2 - x) * k,
              b = z + (e.y2 - z) * k;
            fx.sparks.put(a, 1 + Math.sin(k * 3.14) * 5, b, 0, 0, 0, 1.5, 0.22, HUE.green);
          });
        }
        break;
      case 'splat':
        sfx.splat();
        fx.burst(e.x, e.y, 22, 9, HUE.green, 0.6, 0.5);
        fx.put('ring', e.x, 0.2, e.y, 3, 0.3, HUE.green);
        break;
      case 'slam':
        fx.put('aim', e.x2, 0.14, e.y2, e.r, e.in, HUE.red);
        break;
      case 'slammed':
        sfx.slam();
        shake = Math.max(shake, 0.8);
        fx.put('ring', e.x, 0.4, e.y, e.r * 1.5, 0.6, HUE.red);
        fx.put('mark', e.x, 0.06, e.y, e.r, 6, HUE.red);
        fx.burst(e.x, e.y, 60, 17, HUE.meteor, 0.8, 0.8);
        fx.puff(e.x, e.y, e.r, 9);
        break;
      case 'hurt':
        sfx.hurt();
        shake = Math.max(shake, 0.3);
        break;
      case 'orb':
        sfx.orb();
        fx.burst(e.x, e.y, 14, 6, HUE.green, 0.5, 0.5);
        float(e.x, e.y, '+20% health', 'heal', 22, 1);
        break;
      case 'wake':
        if (e.n > 4 && Math.hypot(e.x - p.x, e.y - p.y) < 27) float(e.x, e.y, '!', 'wake', 44, 0.8);
        break;
      case 'level':
        sfx.level();
        fx.put('ring', p.x, 0.3, p.y, 6, 0.6, HUE.nova);
        break;
      case 'boss':
        sfx.boss();
        shake = 1;
        big('The Rockfather', 'He joined your train. Kill him to finish the level.', 'red');
        break;
      case 'pay':
        if (e.kind === 'finale') {
          big(`${e.kills.toLocaleString('en-US')} kills`, `+${fmt(e.pay)} credits`, 'gold');
          sfx.pay(200);
        } else if (e.kills >= 4) {
          sfx.pay(e.kills);
          const s = clamp(20 + Math.log2(e.kills) * 7.5, 24, 92);
          float(
            e.x,
            e.y,
            `<b>${fmt(e.dmg)}</b><span>${e.kills} kills, x${e.mult.toFixed(1)}<i>+${fmt(e.pay)}</i></span>`,
            e.kills >= 60 ? 'huge' : e.kills >= 20 ? 'lots' : '',
            s,
            e.kills > 40 ? 2.1 : 1.4,
          );
        }
        break;
      case 'dead':
        sfx.dead();
        shake = 1;
        slow = 1.1;
        fx.boom('collapse', p.x, p.y, 6);
        big('You got caught', 'You keep all your credits', 'red');
        break;
      case 'win':
        sfx.win();
        slow = 1.2;
        break;
    }
  g.events.length = 0;
}
// ---- draw ----
const COL = new THREE.Color();
function draw(dt, real) {
  const cnt = [0, 0, 0, 0],
    T = fx.time;
  for (let i = 0; i < g.n; i++) {
    const ty = g.type[i],
      m = herd[ty],
      w = cnt[ty]++,
      a = m.instanceMatrix.array,
      o = w * 16,
      aw = g.awake[i],
      ice = g.root[i] > 0,
      v = Math.hypot(g.vx[i], g.vy[i]);
    let fxx = 0,
      fz = 0;
    if (aw) {
      const dx = g.p.x - g.x[i],
        dz = g.p.y - g.y[i],
        l = Math.hypot(dx, dz) || 1;
      if (v > 1.5 && ty === 1) {
        fxx = g.vx[i] / v;
        fz = g.vy[i] / v;
      } else {
        fxx = dx / l;
        fz = dz / l;
      }
    } else {
      const q = Math.sin(g.t * 0.3 + g.ph[i]) * 3 + g.ph[i];
      fxx = Math.cos(q);
      fz = Math.sin(q);
    }
    const wob = ice ? 0 : Math.sin(T * (ty === 3 ? 7 : 9 + v) + g.ph[i] * 5),
      s = (0.9 + g.ph[i] * 0.035) * (ty === 3 ? 1.15 : 1.12),
      y = Math.max(0, wob) * (aw ? 0.22 : 0.04) * (ty === 3 ? 1.6 : 1),
      sy = s * (1 + wob * 0.07);
    a[o] = fxx * s;
    a[o + 1] = 0;
    a[o + 2] = fz * s;
    a[o + 3] = 0;
    a[o + 4] = -fz * wob * 0.12;
    a[o + 5] = sy;
    a[o + 6] = fxx * wob * 0.12;
    a[o + 7] = 0;
    a[o + 8] = -fz * s;
    a[o + 9] = 0;
    a[o + 10] = fxx * s;
    a[o + 11] = 0;
    a[o + 12] = g.x[i];
    a[o + 13] = y;
    a[o + 14] = g.y[i];
    a[o + 15] = 1;
    const c = m.instanceColor.array,
      f = g.flash[i] * 3,
      b = aw ? 1.15 : 0.62;
    if (ice) {
      c[w * 3] = 0.6 + f;
      c[w * 3 + 1] = 1.5 + f;
      c[w * 3 + 2] = 2.3 + f;
    } else {
      c[w * 3] = b + f;
      c[w * 3 + 1] = b + f;
      c[w * 3 + 2] = b + f;
    }
  }
  herd.forEach((m, i) => {
    m.count = cnt[i];
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  });
  const p = g.p,
    O = fx.O;
  hero.visible = halo.visible = g.over !== 'dead';
  const face = Math.atan2(aim.y - p.y, aim.x - p.x),
    run = Math.hypot(p.vx, p.vy);
  hero.position.set(p.x, Math.abs(Math.sin(T * 11)) * run * 0.02, p.y);
  hero.rotation.y = -face;
  hero.rotation.z = -0.012 * run;
  halo.position.set(p.x, 0.1, p.y);
  const ch = g.casting ? 1.3 + 1.1 * (1 - g.casting.t / g.casting.T) : 1;
  for (const h of hands) {
    h.scale.setScalar(ch * (1 + Math.sin(T * 30) * 0.08));
  }
  lamp.position.set(p.x, 4, p.y);
  lamp.intensity = 14 * ch;
  if (p.sprint && Math.random() < 0.7)
    fx.smoke.put(p.x, 0.3, p.y, -p.vx * 0.15, 1, -p.vy * 0.15, 1.6, 0.5, { r: 0.2, g: 0.2, b: 0.21 }, 0, 1, 0.3);
  if (g.casting && Math.random() < 0.5) fx.burst(p.x, p.y, 1, 9, g.casting.n === 2 ? HUE.meteor : HUE.nova, 0.5, 0.35);
  let k = 0;
  for (const b of g.bolts || []) {
    if (k >= 160) break;
    O.position.set(b.x, 1.3, b.y);
    O.rotation.set(0, -Math.atan2(b.vy, b.vx), 0);
    O.scale.setScalar(b.big ? 2.3 : 1);
    O.updateMatrix();
    boltM.setMatrixAt(k++, O.matrix);
    fx.sparks.put(b.x, 1.3, b.y, 0, 0, 0, b.big ? 2.4 : 0.9, 0.16, b.big ? HUE.charged : HUE.bolt);
  }
  boltM.count = k;
  boltM.instanceMatrix.needsUpdate = true;
  k = 0;
  for (const o of g.orbs) {
    O.position.set(o.x, 1 + Math.sin(T * 3) * 0.25, o.y);
    O.rotation.set(0, T * 2, 0);
    O.scale.setScalar(Math.min(1, o.t / 3));
    O.updateMatrix();
    orbM.setMatrixAt(k++, O.matrix);
  }
  orbM.count = k;
  orbM.instanceMatrix.needsUpdate = true;
  if (g.fires.length)
    for (const f of g.fires)
      if (Math.random() < 0.7) {
        const a = Math.random() * 6.283,
          d = Math.sqrt(Math.random()) * f.r;
        fx.sparks.put(
          f.x + Math.cos(a) * d,
          0.2,
          f.y + Math.sin(a) * d,
          0,
          3 + Math.random() * 4,
          0,
          1 + Math.random(),
          0.6,
          HUE.meteor,
        );
      }
  const e = 1 - Math.exp(-real * 7);
  if (mode === 'menu' || mode === 'glory') {
    const w = innerWidth > 900 && mode === 'menu' ? 9 : 0;
    cc.x += (p.x - w - cc.x) * e;
    cc.z += (p.y - cc.z) * e;
  } else {
    cc.x += (p.x + (aim.x - p.x) * 0.13 - cc.x) * e;
    cc.z += (p.y + (aim.y - p.y) * 0.13 - cc.z) * e;
  }
  shake = Math.max(0, shake - real * 1.9);
  const q = (shake * shake * 1.5 * save.shake) / 100,
    t = performance.now() / 1000;
  cam.position.set(cc.x + Math.sin(t * 61) * q, zoom, cc.z + zoom * 0.56 + Math.cos(t * 53) * q);
  cam.lookAt(cc.x + Math.sin(t * 47) * q * 0.4, 0, cc.z + Math.cos(t * 71) * q * 0.4);
  sun.position.set(cc.x - 32, 62, cc.z - 26);
  sun.target.position.copy(cc);
  scene.fog.near = zoom * 1.6;
  scene.fog.far = zoom * 3.3;
  if (save.glow && !plain) comp.render();
  else renderer.render(scene, cam);
}
// On a phone nobody has a mouse to aim with: a finger on the ground points there, and the buttons find a target by themselves
let finger = false;
const spot = { t: -1, bolt: null, pack: null };
function findTargets() {
  if (Math.abs(g.t - spot.t) < 0.1) return;
  spot.t = g.t;
  g.grid();
  const p = g.p,
    boss = g.boss != null ? g.boss : -1;
  let dBolt = 1e9,
    many = 0;
  spot.bolt = spot.pack = null;
  for (let i = 0; i < g.n; i++) {
    if (g.dead[i]) continue;
    const d = Math.hypot(g.x[i] - p.x, g.y[i] - p.y);
    if (d > 34) continue;
    // sleeping ones only when nobody is awake near by
    const far = i === boss ? d - 20 : g.awake[i] ? d : d + 40;
    if (far < dBolt) {
      dBolt = far;
      spot.bolt = { x: g.x[i], y: g.y[i] };
    }
  }
  for (let k = 0; k < 40 && g.n; k++) {
    const i = (Math.random() * g.n) | 0;
    if (g.dead[i] || Math.hypot(g.x[i] - p.x, g.y[i] - p.y) > 26) continue;
    const c = g.count(g.x[i], g.y[i], 6) * (g.awake[i] ? 1 : 0.4) + (i === boss ? 15 : 0);
    if (c > many) {
      many = c;
      spot.pack = { x: g.x[i], y: g.y[i] };
    }
  }
}
function look(n = 0) {
  if (touch.on && !finger) {
    findTargets();
    const q = (n ? spot.pack : spot.bolt) || spot.bolt;
    if (q) Object.assign(aim, { x: q.x, y: q.y });
    else {
      aim.x = g.p.x + touch.x * 12;
      aim.y = g.p.y + touch.y * 12;
    }
    return;
  }
  cam.updateMatrixWorld();
  V2.set((mouse.x / innerWidth) * 2 - 1, 1 - (mouse.y / innerHeight) * 2);
  ray.setFromCamera(V2, cam);
  if (ray.ray.intersectPlane(floor, V)) {
    aim.x = V.x;
    aim.y = V.z;
  }
}
function castNow(n) {
  if (mode !== 'play' || g.over) return;
  look(n);
  if (g.cast(n, aim.x, aim.y) === 'nano') {
    dryT = 0.8;
    if (n) sfx.no();
  }
}
let demo = new Bot(38);
function demoRun() {
  g = new Core({ seed: 11 });
  g.t = 60;
  g.maxHp = g.p.hp = 1e9;
  fx.clear();
  for (let i = 0; i < 600; i++) {
    const m = demo.play(g, 1 / 30);
    g.step(1 / 30, m.x, m.y);
  }
  g.events.length = 0;
}
function frame(real) {
  let dt = Math.min(real, 1 / 30);
  if (mode === 'play') {
    if (slow > 0) {
      slow -= real;
      dt *= 0.24;
    }
    slowCd -= real;
    if (!g.over && g.picks > 0) {
      const l = g.offerable();
      if (l.length === 1) {
        g.pick(l[0].id);
        float(g.p.x, g.p.y, `${l[0].name} ${g.skills[l[0].id]}`, '', 28, 1.6);
      } else if (!bot) openPick();
    }
    if (mode === 'play') {
      look();
      let mx = touch.x || (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0),
        my =
          touch.y ||
          (keys.KeyS || keys.ArrowDown ? 1 : 0) - ((keys.KeyW && !save.binds.includes('KeyW')) || keys.ArrowUp ? 1 : 0);
      let sh = keys.ShiftLeft || keys.ShiftRight;
      if (bot && !g.over) {
        ({ x: mx, y: my } = bot.play(g, dt));
        sh = bot.run;
      }
      if ((keys.Digit1 || keys[save.binds[0]]) && !bot) castNow(0);
      g.step(dt, mx, my, sh);
      burstN = Math.max(0, burstN - real * 60);
      const before = burstN;
      events();
      if (burstN - before >= 24 && slowCd <= 0 && !g.over) {
        slow = Math.min(0.55, 0.22 + (burstN - before) * 0.002);
        slowCd = 2.2;
      }
      fx.step(dt);
      hud(real);
      if ((bankT += real) > 2) {
        bankT = 0;
        bank();
      }
      if (g.over) {
        endT += real;
        if (endT > (g.over === 'win' ? 5.2 : 2.6)) finish();
      }
    }
  } else if (mode === 'menu' || mode === 'glory') {
    g.p.hp = g.maxHp;
    const m = demo.play(g, dt);
    aim.x = g.p.x + m.x * -9;
    aim.y = g.p.y + m.y * -9;
    g.step(dt, m.x, m.y, demo.run);
    if (g.t > 170 || g.over) demoRun();
    for (const e of g.events) {
      if (e.t === 'boom') fx.boom(e.kind, e.x, e.y, e.r);
      else if (e.t === 'kill') fx.body(Math.min(2, e.type), e.x, e.y, e.bx, e.by, false);
      else if (e.t === 'fall') fx.fall(e.x, e.y, e.in, 2.1);
      else if (e.t === 'ball') fx.ball(e.x, e.y, e.x2, e.y2, e.in, e.r);
      else if (e.t === 'hole') fx.hole(e.x, e.y, e.r, e.in);
    }
    g.events.length = 0;
    g.casts.length = 0;
    fx.step(dt);
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    if (mode === 'play') f.t += real;
    if (f.t > f.life) {
      f.e.remove();
      floats.splice(i, 1);
      continue;
    }
    const k = f.t / f.life,
      [x, y] = proj(f.x, 2 + k * 5, f.z);
    f.e.style.transform = `translate(-50%,-50%) translate(${clamp(x, 150, innerWidth - 230) / touch.fit}px,${clamp(y, 90, innerHeight - 190) / touch.fit}px) scale(${f.t < 0.1 ? 1.5 - f.t * 5 : 1})`;
    f.e.style.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
  }
  $('floats').hidden = mode === 'menu';
  draw(dt, real);
}
// ---- screens ----
let lock = 0,
  offer = [];
function openPick() {
  offer = g.offer();
  if (!offer.length) return;
  keys = {};
  lock = performance.now() + 450;
  $('cards').innerHTML = offer
    .map((q, i) => {
      const l = g.skills[q.id];
      return `<button data-i="${i}"><b>${q.name}</b><i>${l ? `Level ${l} to ${l + 1}${q.max < 99 ? ' of ' + q.max : ''}` : 'New skill'}</i><span>${q.text(l + 1)}</span><kbd>Press ${i + 1}</kbd></button>`;
    })
    .join('');
  show('pick');
  $('pt').textContent = `Power ${g.lv - g.picks + 1}: pick a skill`;
}
function choose(i) {
  if (mode !== 'pick' || performance.now() < lock || !offer[i]) return;
  g.pick(offer[i].id);
  bank();
  sfx.orb();
  show(null);
  if (g.picks > 0) openPick();
}
$('cards').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) choose(+b.dataset.i);
};
const total = () => Object.values(save.skills).reduce((a, b) => a + b, 0),
  have = () =>
    SKILLS.filter((q) => save.skills[q.id])
      .map((q) => `<li><b>${q.name} ${save.skills[q.id]}</b> ${q.text(save.skills[q.id])}</li>`)
      .join('');
function finish() {
  g.settleAll();
  bank();
  $('stamp').className = '';
  const win = g.over === 'win',
    first = win && save.level === save.top;
  if (first) save.top++;
  save.high = Math.max(save.high, save.top);
  if (win) save.level = Math.min(save.top, save.level + 1);
  store();
  $('st').textContent = win ? 'Level cleared' : 'You got caught';
  $('sr').innerHTML =
    `<div><b>+${fmt(g.credits)}</b>credits earned</div><div><b>${g.kills.toLocaleString('en-US')}</b>kills</div><div><b>${g.best}</b>kills with one nano</div><div><b>${fmt(g.bestHit)}</b>biggest hit</div>`;
  $('sn').textContent = win
    ? `Level ${save.level} is open. Enemies are 2.75x tougher, but they pay 2.5x more and give 1.5x more power.`
    : g.best < 40
      ? 'Bigger packs pay much more. Collect 40 or more before you drop the Meteor.'
      : g.bossIn
        ? 'You reached the boss. A few upgrades and he is dead.'
        : 'Buy upgrades and try again. The first ones are cheap.';
  if (first && save.top === prestigeAt(save.prestige) + 1)
    $('sn').textContent += ` You can also take prestige ${save.prestige + 1} now. The button is next to the levels.`;
  openShop();
}
const VALUE = { dmg: 0.55, hp: 0.8, regen: 0.9 };
function openShop() {
  show('shop');
  $('hud').hidden = true;
  const list = UPS.filter((u) => save.ups[u.id] < u.max),
    tip = list
      .filter((u) => upCost(u, save.ups[u.id]) <= save.credits)
      .sort(
        (a, b) => upCost(a, save.ups[a.id]) * (VALUE[a.id] || 1) - upCost(b, save.ups[b.id]) * (VALUE[b.id] || 1),
      )[0];
  $('sc').textContent = fmt(save.credits) + ' credits';
  const keep = document.activeElement?.dataset?.u;
  $('ups').innerHTML = UPS.map((u) => {
    const n = save.ups[u.id],
      full = n >= u.max,
      c = upCost(u, n);
    return `<button data-u="${u.id}" ${full || c > save.credits ? 'aria-disabled="true"' : ''} class="${tip === u ? 'tip' : ''}"><b>${u.name}${n ? ' ' + n : ''}</b><span>${u.text(n, save.prestige)}</span><span class="to">${full ? 'Maxed out' : 'Next: ' + u.text(n + 1, save.prestige)}</span><em>${full ? '' : fmt(c)}</em></button>`;
  }).join('');
  if (keep) document.querySelector(`[data-u=${keep}]`)?.focus();
  $('ssk').innerHTML = have() || '<li>None yet. Fill the yellow bar in a run to pick one.</li>';
  $('swait').textContent = save.picks
    ? `${save.picks} skill pick${save.picks > 1 ? 's' : ''} waiting. You choose when the next run starts.`
    : '';
  $('sgo').textContent = `Start level ${save.level}`;
  $('sl').textContent = `Level ${save.level} of ${save.top} open`;
  $('sm').disabled = save.level < 2;
  $('sp').disabled = save.level >= save.top;
  const open = canPrestige(save);
  $('pres').hidden = !open;
  $('pres').innerHTML = `${CROWN}Prestige ${save.prestige + 1}`;
  $('plater').textContent =
    open || (!save.prestige && save.top < 6)
      ? ''
      : `Clear level ${prestigeAt(save.prestige)} for prestige ${save.prestige + 1}.`;
  $('sbox').hidden = !g.over;
  $('st').hidden = false;
  if (!g.over) $('st').textContent = 'Upgrades';
}
$('ups').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const u = UPS.find((q) => q.id === b.dataset.u),
    n = save.ups[u.id],
    c = upCost(u, n);
  if (n >= u.max || c > save.credits) return sfx.no();
  start();
  save.credits -= c;
  save.ups[u.id]++;
  store();
  sfx.pay(4);
  openShop();
};
const lvl = (d) => {
  save.level = clamp(save.level + d, 1, save.top);
  store();
  openShop();
};
$('sm').onclick = () => lvl(-1);
$('sp').onclick = () => lvl(1);
$('sgo').onclick = $('go').onclick = newRun;
$('smenu').onclick = () => menu();
// ---- prestige ----
const percent = (v) => `+${Math.round((v - 1) * 100)}%`,
  gains = (p) => {
    const b = bonus(p),
      now = (v) => (p > 1 ? ` <i>x${fmtBonus(v)} in all</i>` : '');
    return [
      [`x${PRESTIGE.dmg}`, 'damage', b.dmg],
      [percent(PRESTIGE.hp), 'health', b.hp],
      [percent(PRESTIGE.pay), 'credits', b.pay],
      [percent(PRESTIGE.xp), 'power from kills', b.xp],
    ].map(([a, what, all]) => `<li><b>${a}</b> ${what}${now(all)}</li>`);
  },
  fmtBonus = (v) => (v < 100 ? String(+v.toFixed(1)) : fmt(v)),
  ready = () => performance.now() > lock;
$('pres').onclick = () => {
  if (!canPrestige(save)) return;
  const n = save.prestige + 1,
    waiting = save.picks ? ` and ${save.picks} waiting pick${save.picks > 1 ? 's' : ''}` : '';
  $('at').innerHTML = `${CROWN}Prestige ${n}?`;
  $('again').innerHTML =
    `<li><b>Credits</b> ${fmt(save.credits)}</li><li><b>Upgrades</b> all of them</li><li><b>Levels</b> back to level 1</li>`;
  $('stays').innerHTML =
    `<li><b>Skills</b> all ${total()} levels</li><li><b>Power</b> ${save.lv}${waiting}</li><li><b>Records</b> level ${save.high}, ${save.best} kills</li><li><b>Settings</b></li>`;
  $('gains').innerHTML = gains(n).join('');
  lock = performance.now() + 500; // a double tap must not answer
  show('ask');
  $('ask').scrollTop = 0;
};
$('ano').onclick = openShop;
$('ayes').onclick = () => {
  if (mode !== 'ask' || !ready() || !prestige(save)) return;
  store();
  start();
  demoRun();
  badges();
  $('gt').textContent = `Prestige ${save.prestige}`;
  $('gc').innerHTML = CROWN;
  $('gg').innerHTML = gains(save.prestige).join('');
  lock = performance.now() + 900;
  show('glory');
  // the biggest nuke of all, from the king himself
  const { x, y } = g.p,
    c = g.open('finale', x, y, 4);
  for (let k = 1; k <= 18; k++)
    g.jobs.push({ at: g.t + 0.1 + k * 0.1, do: () => g.blast(x, y, k * 9, 1e30, c, 'finale', 14) });
  shake = 1.2;
  cc.set(x, 0, y);
  sfx.meteor();
  sfx.win();
};
$('ggo').onclick = () => ready() && newRun();
$('gmenu').onclick = () => ready() && menu();
function menu() {
  if (g.over || mode === 'shop') demoRun();
  $('hud').hidden = true;
  show('menu');
  $('go').textContent = `Start level ${save.level}`;
  $('ms').textContent = save.runs
    ? `${fmt(save.credits)} credits, ${total()} skill levels. Best nuke: ${save.best} kills. Highest level: ${save.high}.`
    : '';
  $('mu').hidden = !save.runs;
}
$('mu').onclick = openShop;
$('mset').onclick = () => {
  from = 'menu';
  settings();
};
$('all').onclick = $('pall').onclick = () => {
  if (mode === 'pause') bank();
  location.href = 'index.html';
};
document.querySelectorAll('[data-tickets]').forEach(
  (b) =>
    (b.onclick = () => {
      if (mode === 'pause') bank();
      location.href = 'tickets.html';
    }),
);
leaderboard({
  game: 'kite',
  title: 'Kite-kuningas Incremental',
  buttons: document.querySelectorAll('[data-scores]'),
  calm: () => ['menu', 'shop', 'pause'].includes(mode),
  best: () => ({ main: withPrestige(save.prestige, save.top), extra: save.best }),
});
function pause() {
  if (mode !== 'play') return;
  if (g.over) return;
  bank();
  keys = {};
  $('psk').innerHTML = have() || '<li>None yet. Kill enemies to get your first pick.</li>';
  show('pause');
}
$('pgo').onclick = () => show(null);
$('pset').onclick = () => {
  from = 'pause';
  settings();
};
$('pend').onclick = () => {
  bank();
  g.over = 'dead';
  finish();
  $('st').textContent = 'Run ended';
};
function settings() {
  show('set');
  $('shk').value = save.shake;
  $('glow').checked = save.glow;
  outs();
  bindList();
}
const outs = () => {
  $('so').textContent = save.shake + '%';
};
volume({
  game: 'kite',
  old: save.vol === 70 ? undefined : save.vol, // 70 was the old default
  el: $('volume'),
  apply: setVolume,
  test: () => {
    start();
    sfx.nova();
  },
});
$('shk').oninput = (e) => {
  save.shake = +e.target.value;
  outs();
  store();
};
$('glow').onchange = (e) => {
  save.glow = e.target.checked;
  store();
};
$('sb').onclick = () => {
  grab = -1;
  if (from === 'pause') show('pause');
  else show('menu');
};
for (const e of document.querySelectorAll('.ver')) e.textContent = 'v' + VERSION;
// ---- input ----
let grab = -1,
  eatClick = false;
function bindList(note = '') {
  $('binds').innerHTML = NANOS.map(
    (q, i) =>
      `<div><b>${q.name}</b><kbd>${q.key}</kbd><button class="g${grab === i ? ' on' : ''}" data-b="${i}">${grab === i ? 'Press a button' : BTN[save.binds[i]] || 'None'}</button></div>`,
  ).join('');
  $('bnote').textContent =
    note ||
    (grab >= 0
      ? 'Press the button you want. Backspace leaves it empty, Esc cancels.'
      : save.binds.includes('KeyW')
        ? 'W is a nano button now, so run with the arrow keys.'
        : 'Click a button to change it. The numbers 1 to 5 always work.');
}
function bind(c) {
  if (c === 'Escape') {
    grab = -1;
    return bindList();
  }
  if (c === 'Backspace') c = '';
  else if (!(c in BTN))
    return bindList('That one can not be used. Pick left, right or middle click, Space, or Q W E R T F G Z X C V.');
  const old = save.binds[grab],
    other = c ? save.binds.indexOf(c) : -1;
  if (other >= 0) save.binds[other] = old;
  save.binds[grab] = c;
  const note = other >= 0 && other !== grab ? `${NANOS[other].name} had that button, so they swapped.` : '';
  grab = -1;
  keys = {};
  store();
  labels();
  bindList(note);
}
$('binds').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  grab = +b.dataset.b;
  bindList();
};
$('breset').onclick = () => {
  save.binds = [...DEF];
  grab = -1;
  store();
  labels();
  bindList('Back to the first buttons.');
};
// while choosing, the next press belongs to the choice and to nothing else
addEventListener(
  'mousedown',
  (e) => {
    eatClick = false;
    if (grab < 0) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    eatClick = e.button === 0;
    bind('Mouse' + e.button);
  },
  true,
);
addEventListener(
  'click',
  (e) => {
    if (eatClick) {
      eatClick = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
addEventListener(
  'keydown',
  (e) => {
    if (grab < 0) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) bind(e.code);
  },
  true,
);
labels();
touchControls({
  canvas: $('view'),
  playing: () => mode === 'play' && !bot,
  point(x, y, down) {
    if (down && !finger) spot.t = -1;
    finger = down;
    mouse.x = x;
    mouse.y = y;
    keys.Digit1 = down;
  },
  buttons: slots.map((el, i) => ({ el, code: 'Digit' + (i + 1) })),
  run: 'ShiftLeft',
  menu: [{ name: 'Menu', code: 'Escape' }],
  menuAt: 'top:14px;right:16px',
});
addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (mode === 'play') pause();
    else if (mode === 'pause') show(null);
    else if (mode === 'set') $('sb').click();
    else if (mode === 'ask') openShop();
    return;
  }
  if (mode === 'pick') {
    const i = { Digit1: 0, Digit2: 1, Digit3: 2 }[e.code];
    if (i != null && !e.repeat) choose(i);
    return;
  }
  if (mode !== 'play') return;
  if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Tab') e.preventDefault();
  keys[e.code] = true;
  const n = nanoOf(e.code);
  if (n >= 0 && !e.repeat) castNow(n);
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
});
addEventListener('blur', () => {
  keys = {};
  if (mode === 'play' && !bot) pause();
});
addEventListener('mousemove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});
addEventListener('mousedown', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  if (mode !== 'play') return;
  if (e.button === 1) e.preventDefault();
  const c = 'Mouse' + e.button,
    n = nanoOf(c);
  keys[c] = true;
  if (n >= 0) castNow(n);
});
addEventListener('mouseup', (e) => {
  keys['Mouse' + e.button] = false;
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener(
  'wheel',
  (e) => {
    if (mode === 'play') zoom = clamp(zoom + Math.sign(e.deltaY) * 2.5, 26, 50);
  },
  { passive: true },
);
addEventListener('pagehide', () => {
  if (!$('hud').hidden) bank();
});
let lastT = performance.now(),
  hold = false;
function loop(t) {
  requestAnimationFrame(loop);
  const d = Math.min(0.1, (t - lastT) / 1000);
  lastT = t;
  if (!hold && d > 0) frame(d);
}
badges();
menu();
requestAnimationFrame(loop);
graphics({
  game: 'kite',
  el: $('graphics'),
  button: 'g',
  renderer,
  sun,
  scene,
  size,
  apply: (l) => {
    plain = l === 'low';
    $('glow').disabled = plain;
  },
});
music({ game: 'kite', track: 'drums', el: $('music'), button: 'g' });
window.__kite = {
  musicState,
  volumeState,
  get g() {
    return g;
  },
  get mode() {
    return mode;
  },
  save,
  fx,
  frame,
  renderer,
  bot: (n) => {
    bot = n ? new Bot(n) : null;
  },
  hold: (v) => {
    hold = v;
  },
};
