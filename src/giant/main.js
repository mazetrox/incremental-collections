import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { merged, box, cyl } from '../world.js';
import { noise } from '../sim.js';
import {
  Core,
  GAIN,
  HARDER,
  HEAVIEST,
  PRESTIGE_AT,
  SKILL_LEVELS,
  canPrestige,
  dealRaise,
  huge,
  levelInfo,
  maxOf,
  prestige,
  raised,
  raisesOwed,
  readSave,
  score,
  takeRaise,
  tonnes,
  MAPS,
  START,
  POWERS,
  punchesFor,
  weightFor,
} from './core.js';
import * as snd from './sound.js';
import { Binds, same } from '../binds.js';
import { music, muteMusic, musicState } from '../music.js';
import { volume, volumeState } from '../volume.js';
import { touch, touchControls } from '../touch.js';
import { leaderboard } from '../shared/leaderboard.js';
import { graphics, startLevel } from '../graphics.js';
const { sfx } = snd,
  $ = (id) => document.getElementById(id),
  V3 = THREE.Vector3,
  rnd = Math.random,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  TAU = Math.PI * 2;
const canvas = $('view'),
  R = new THREE.WebGLRenderer({
    canvas,
    antialias: startLevel('giant') !== 'low',
    powerPreference: 'high-performance',
  });
R.setPixelRatio(Math.min(devicePixelRatio, 1.5));
R.shadowMap.enabled = true;
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = 0.6;
const scene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(78, 1, 0.02, 7000);
scene.add(cam);
cam.rotation.order = 'YXZ';
scene.fog = new THREE.Fog(0xb7c5d3, 250, 3600);
const size = () => {
  R.setSize(innerWidth, innerHeight, false);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
};
addEventListener('resize', size);
size();
const sunDir = new V3().setFromSphericalCoords(1, 1.0, 2.3),
  sky = new Sky();
sky.scale.setScalar(6000);
Object.entries({ turbidity: 4, rayleigh: 1.4, mieCoefficient: 0.004, mieDirectionalG: 0.8 }).forEach(
  ([k, v]) => (sky.material.uniforms[k].value = v),
);
sky.material.uniforms.sunPosition.value.copy(sunDir);
scene.add(sky);
const sun = new THREE.DirectionalLight(0xffe4c0, 4.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
const hemi = new THREE.HemisphereLight(0xc4d8f0, 0x6b6045, 1.9);
scene.add(sun, sun.target, hemi);
let mapId = 'city',
  core,
  inst = [];
const LOOK = {
  city: {
    fog: 0xb7c5d3,
    sun: 0xffe4c0,
    hemi: [0xc4d8f0, 0x6b6045],
    sky: [4, 1.4],
    base: 0x5f6e3e,
    grass: 0xffffff,
    dust: 0xb6a07c,
    tank: [1, 1, 1],
  },
  desert: {
    fog: 0xe3c9a2,
    sun: 0xffd9a0,
    hemi: [0xd5dcea, 0x9a7448],
    sky: [9, 1.1],
    base: 0xc49a62,
    grass: 0xffc27a,
    dust: 0xd9b27c,
    tank: [2.6, 1.75, 1.35],
  },
};

// ---------- ground: painted map + multi-scale grain, deformed by craters ----------
const GN = 401,
  GS = 2000 / (GN - 1),
  gh = new Float32Array(GN * GN),
  gb = new Float32Array(GN * GN); // gb = the untouched ground, gh = with craters
function paintDesert() {
  const S = 2048,
    c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d'),
    k = S / 2000,
    at = (v) => (v + 1000) * k;
  x.fillStyle = '#c69c64';
  x.fillRect(0, 0, S, S);
  for (let i = 0; i < 1500; i++) {
    x.fillStyle = ['rgba(225,185,125,.10)', 'rgba(150,100,55,.08)', 'rgba(205,150,90,.10)'][i % 3];
    x.beginPath();
    x.ellipse(rnd() * S, rnd() * S, 15 + rnd() * 90, 4 + rnd() * 18, 0.5 + rnd() * 0.3, 0, TAU);
    x.fill();
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = 150 + i * 75,
      px = at(Math.cos(a) * r),
      pz = at(Math.sin(a) * r),
      g = x.createRadialGradient(px, pz, 0, px, pz, 60);
    g.addColorStop(0, '#6f7d3acc');
    g.addColorStop(1, '#8a8a4a00');
    x.fillStyle = g;
    x.fillRect(px - 60, pz - 60, 120, 120);
  }
  for (let i = -4; i <= 4; i++) {
    const p = at(i * 240 + 120);
    for (const v of [0, 1])
      for (const [w, col] of [
        [14, '#b48a55'],
        [2.4, '#8f6b42'],
      ])
        for (const o of w > 5 ? [0] : [-2.4, 2.4]) {
          x.fillStyle = col;
          const q = p + (o - w / 2) * k;
          v ? x.fillRect(q, 0, w * k, S) : x.fillRect(0, q, S, w * k);
        }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function paintCity() {
  const ROAD = 120;
  const S = 2048,
    c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d'),
    k = S / 2000,
    at = (v) => (v + 1000) * k;
  x.fillStyle = '#65743f';
  x.fillRect(0, 0, S, S);
  const F = ['#6f7d42', '#8a8147', '#5c6d39', '#a08f52', '#75804a', '#586a3c'];
  for (let i = -9; i < 9; i++)
    for (let j = -9; j < 9; j++) {
      x.fillStyle = F[(noise(i * 3.7 + 60, j * 5.1 + 60) * 5.99) | 0];
      const d = Math.hypot(i + 0.5, j + 0.5) * ROAD;
      if (d > 300 && d < 720) x.fillStyle = noise(i + 90, j + 90) > 0.5 ? '#7d7c72' : '#85806f';
      x.fillRect(at(i * ROAD + 60), at(j * ROAD + 60), ROAD * k, ROAD * k);
    }
  for (let i = 0; i < 2600; i++) {
    x.fillStyle = `rgba(${rnd() < 0.5 ? '40,45,20' : '190,175,120'},.07)`;
    x.beginPath();
    x.arc(rnd() * S, rnd() * S, 2 + rnd() * 22, 0, TAU);
    x.fill();
  }
  const g = x.createRadialGradient(at(0), at(0), 0, at(0), at(0), 45 * k);
  g.addColorStop(0, '#8d7856');
  g.addColorStop(0.6, '#84754fcc');
  g.addColorStop(1, '#84754f00');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  for (let i = -9; i <= 9; i++) {
    const p = at(i * ROAD + 60);
    for (const v of [0, 1]) {
      const r = (w, col) => {
        x.fillStyle = col;
        v ? x.fillRect(p - w / 2, 0, w, S) : x.fillRect(0, p - w / 2, S, w);
      };
      r(13 * k, '#8b8470');
      r(9 * k, '#4a4c4e');
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function grainTex() {
  const S = 512,
    a = new Uint8Array(S * S * 4),
    os = [7, 17, 41, 97, 201].map((p) => [p, Float32Array.from({ length: p * p }, rnd)]);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let v = 0,
        m = 0.5;
      for (const [p, l] of os) {
        const u = (x / S) * p,
          w = (y / S) * p,
          i = u | 0,
          j = w | 0,
          s = u - i,
          t = w - j,
          i1 = (i + 1) % p,
          j1 = (j + 1) % p;
        v +=
          m *
          ((l[j * p + i] * (1 - s) + l[j * p + i1] * s) * (1 - t) + (l[j1 * p + i] * (1 - s) + l[j1 * p + i1] * s) * t);
        m *= 0.65;
      }
      const k = (y * S + x) * 4;
      a[k] = a[k + 1] = a[k + 2] = clamp((v / 1.25) * 255, 0, 255);
      a[k + 3] = 255;
    }
  const t = new THREE.DataTexture(a, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
const uH = { value: 0.5 },
  grain = grainTex(),
  groundMat = new THREE.MeshStandardMaterial({ map: paintCity(), vertexColors: true, roughness: 1 });
groundMat.onBeforeCompile = (s) => {
  s.uniforms.gr = { value: grain };
  s.uniforms.uH = uH;
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vG;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvG=position.xz;');
  s.fragmentShader = s.fragmentShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying vec2 vG; uniform sampler2D gr; uniform float uH; float gH(vec2 p){ float a=.45*(1.-smoothstep(2.,14.,uH)), b=.35*(1.-smoothstep(12.,60.,uH)); return texture2D(gr,p*.9).r*a+texture2D(gr,p*.13).r*b+texture2D(gr,p*.017).r*.2+texture2D(gr,p.yx*.0037).r*(.8-a-b); }',
    )
    .replace(
      '#include <color_fragment>',
      '#include <color_fragment>\nfloat h0=gH(vG); diffuseColor.rgb*=mix(.35,1.7,smoothstep(.22,.78,h0));',
    )
    .replace(
      '#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\n#ifndef PLAIN\n{ vec2 g=vec2(gH(vG+vec2(.02,0.))-h0,gH(vG+vec2(0.,.02))-h0)/.02*.09*(1.-smoothstep(5.,40.,length(vViewPosition))); normal=normalize(normal-mat3(viewMatrix)*vec3(g.x,0.,g.y)); }\n#endif',
    );
};
groundMat.userData.plain = true;
const gg = new THREE.PlaneGeometry(2000, 2000, GN - 1, GN - 1).rotateX(-Math.PI / 2),
  gc = new Float32Array(GN * GN * 3).fill(1);
gg.setAttribute('color', new THREE.BufferAttribute(gc, 3));
const ground = new THREE.Mesh(gg, groundMat);
ground.receiveShadow = true;
ground.userData.grid = GN;
ground.frustumCulled = false;
scene.add(ground);
const gy = (x, z) => {
  const u = clamp((x + 1000) / GS, 0, GN - 1.01),
    v = clamp((z + 1000) / GS, 0, GN - 1.01),
    i = u | 0,
    j = v | 0,
    a = u - i,
    b = v - j,
    k = j * GN + i;
  return (gh[k] * (1 - a) + gh[k + 1] * a) * (1 - b) + (gh[k + GN] * (1 - a) + gh[k + GN + 1] * a) * b;
};
let gDirty = false;
function crater(x, z, r, d) {
  const n = Math.ceil((r * 1.5) / GS),
    ci = Math.round((x + 1000) / GS),
    cj = Math.round((z + 1000) / GS);
  for (let j = Math.max(1, cj - n); j <= Math.min(GN - 2, cj + n); j++)
    for (let i = Math.max(1, ci - n); i <= Math.min(GN - 2, ci + n); i++) {
      const q = Math.hypot(i * GS - 1000 - x, j * GS - 1000 - z) / r;
      if (q > 1.5) continue;
      const k = j * GN + i;
      gh[k] = Math.max(gb[k] - d * 1.6, gh[k] + (q < 1 ? -d * (1 - q * q) : d * 0.35 * Math.sin((q - 1) * TAU)));
      const c = q < 1.1 ? 0.5 : 0.75;
      for (let m = 0; m < 3; m++) gc[k * 3 + m] = Math.max(0.33, gc[k * 3 + m] * (c + m * -0.03));
    }
  gDirty = true;
}
function flushGround() {
  if (!gDirty) return;
  gDirty = false;
  const p = gg.attributes.position,
    n = gg.attributes.normal;
  for (let j = 1; j < GN - 1; j++)
    for (let i = 1; i < GN - 1; i++) {
      const k = j * GN + i;
      p.array[k * 3 + 1] = gh[k];
      const a = gh[k - 1] - gh[k + 1],
        b = gh[k - GN] - gh[k + GN],
        m = 1 / Math.hypot(a, 2 * GS, b);
      n.array[k * 3] = a * m;
      n.array[k * 3 + 1] = 2 * GS * m;
      n.array[k * 3 + 2] = b * m;
    }
  p.needsUpdate = n.needsUpdate = gg.attributes.color.needsUpdate = true;
}
// mountains on the horizon: alpine around the city, flat-topped mesas around the desert
const ringG = new THREE.RingGeometry(985, 5200, 160, 34).rotateX(-Math.PI / 2);
ringG.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ringG.attributes.position.count * 3), 3));
scene.add(new THREE.Mesh(ringG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
const under = new THREE.Mesh(
  new THREE.CircleGeometry(1500, 64).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ roughness: 1 }),
);
under.position.y = -40;
scene.add(under);
const dune = (x, z) => {
  const r = Math.hypot(x, z),
    f = clamp((r - 50) / 120, 0, 1) * clamp((1000 - Math.max(Math.abs(x), Math.abs(z))) / 60, 0, 1),
    w = 1 - Math.abs(noise(x * 0.011 + z * 0.006 + 70, z * 0.013 - x * 0.004 + 70) * 2 - 1);
  return f * (w * w * 9 + noise(x * 0.03 + 90, z * 0.03 + 90) * 2);
};
function horizon() {
  const p = ringG.attributes.position,
    c = ringG.attributes.color.array,
    C = new THREE.Color(),
    des = mapId === 'desert';
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      r = Math.hypot(x, z),
      f = clamp((r - 1150) / 1300, 0, 1);
    let y;
    if (des) {
      const n = noise(x * 0.0021 + 9, z * 0.0021 + 3),
        top = clamp((n - 0.5) * 9, 0, 1);
      y =
        clamp((r - 1300) / 500, 0, 1) *
          (top * (260 + 220 * noise(x * 0.0007 + 30, z * 0.0007 + 30)) + 40 * noise(x * 0.004 + 20, z * 0.004 + 20)) -
        0.5;
      C.set([0xb9733f, 0xa35f36, 0xc98a52, 0x94532f][Math.floor(Math.max(0, y) / 45) % 4]).lerp(
        new THREE.Color(0xc69c64),
        y < 45 ? 1 : 0,
      );
    } else {
      y =
        f * f * (160 + 1000 * noise(x * 0.0016 + 9, z * 0.0016 + 3) + 260 * noise(x * 0.006 + 20, z * 0.006 + 20)) -
        0.5;
      C.set(y > 640 + 160 * noise(x * 0.01 + 50, z * 0.01 + 50) ? 0xe9eef3 : y > 330 ? 0x6b6d6c : 0x5a6a3c);
    }
    p.setY(i, y);
    C.toArray(c, i * 3);
  }
  p.needsUpdate = ringG.attributes.color.needsUpdate = true;
  ringG.computeVertexNormals();
}
// ---------- things to smash ----------
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 }),
  flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
const lump = (r, d, amp) => {
  const g = new THREE.IcosahedronGeometry(r, d),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r,
      y = p.getY(i) / r,
      z = p.getZ(i) / r,
      k = 1 + amp * (noise(x * 2 + y + 20, z * 2 - y + 20) - 0.5) * 2;
    p.setXYZ(i, x * r * k, y * r * k, z * r * k);
  }
  g.computeVertexNormals();
  return g;
};
const wheel = (x, z, r, w = 0.25) => [cyl(r, r, w, 12), 0x191b1d, x, r, z, 0, 0, Math.PI / 2];
function floors(w, h, d, wall, glass, step, y0 = 0) {
  const a = [[box(w, h, d), wall, 0, y0 + h / 2]];
  for (let y = step * 0.6; y < h - step * 0.3; y += step) {
    a.push(
      [box(w * 0.88, step * 0.45, d + 0.16), glass, 0, y0 + y],
      [box(w + 0.16, step * 0.45, d * 0.88), glass, 0, y0 + y],
    );
  }
  return a;
}
const GEO = {
  stone: [flat, [[lump(0.17, 0, 0.3), 0x8b857b, 0, 0.1]]],
  rock: [flat, [[lump(0.4, 1, 0.35), 0x7d7870, 0, 0.25]]],
  crate: [
    mat,
    [
      [box(0.78, 0.78, 0.78), 0xa5743f, 0, 0.39],
      [box(0.84, 0.1, 0.84), 0x7e5429, 0, 0.06],
      [box(0.84, 0.1, 0.84), 0x7e5429, 0, 0.73],
      [box(0.1, 0.8, 0.84), 0x7e5429, 0.37, 0.4],
      [box(0.1, 0.8, 0.84), 0x7e5429, -0.37, 0.4],
    ],
  ],
  barrel: [
    mat,
    [
      [cyl(0.38, 0.38, 1.1, 16), 0x2f6f9f, 0, 0.55],
      [cyl(0.41, 0.41, 0.07, 16), 0x24587f, 0, 0.36],
      [cyl(0.41, 0.41, 0.07, 16), 0x24587f, 0, 0.76],
      [cyl(0.33, 0.33, 0.03, 16), 0x1c4260, 0, 1.1],
    ],
  ],
  bush: [
    flat,
    [
      [lump(0.75, 1, 0.4), 0x4e6b2c, 0, 0.55],
      [lump(0.5, 1, 0.4), 0x5b7a33, 0.5, 0.45, 0.3],
      [lump(0.5, 1, 0.4), 0x44602a, -0.4, 0.4, -0.35],
    ],
  ],
  bale: [
    mat,
    [
      [cyl(0.8, 0.8, 1.5, 18), 0xc6a452, 0, 0.8, 0, 0, 0, Math.PI / 2],
      [cyl(0.5, 0.5, 1.54, 14), 0xa98a40, 0, 0.8, 0, 0, 0, Math.PI / 2],
    ],
  ],
  car: [
    mat,
    [
      [box(1.8, 0.62, 4.2), 0xffffff, 0, 0.68],
      [box(1.55, 0.58, 2.1), 0x24313a, 0, 1.24, -0.2],
      [box(1.5, 0.06, 1.9), 0xffffff, 0, 1.55, -0.2],
      [box(1.7, 0.16, 0.05), 0xfff2c8, 0, 0.78, 2.1],
      [box(1.7, 0.14, 0.05), 0xa31a12, 0, 0.8, -2.1],
      wheel(0.85, 1.3, 0.36),
      wheel(-0.85, 1.3, 0.36),
      wheel(0.85, -1.3, 0.36),
      wheel(-0.85, -1.3, 0.36),
    ],
  ],
  truck: [
    mat,
    [
      [box(2.4, 2.6, 5.6), 0xffffff, 0, 2.3, -1.1],
      [box(2.3, 2.1, 1.7), 0x35566f, 0, 1.75, 2.8],
      [box(2.1, 0.8, 0.06), 0x182127, 0, 2.2, 3.67],
      [box(1.6, 0.3, 7.4), 0x24282b, 0, 0.8],
      wheel(1.05, 2.6, 0.52, 0.35),
      wheel(-1.05, 2.6, 0.52, 0.35),
      wheel(1.05, -1.6, 0.52, 0.35),
      wheel(-1.05, -1.6, 0.52, 0.35),
      wheel(1.05, -2.9, 0.52, 0.35),
      wheel(-1.05, -2.9, 0.52, 0.35),
    ],
  ],
  tree: [
    flat,
    [
      [cyl(0.18, 0.32, 3.4, 7), 0x5a4330, 0, 1.7],
      [lump(2.1, 1, 0.35), 0x46652a, 0, 5],
      [lump(1.6, 1, 0.35), 0x55752f, 0.9, 6.6, 0.4],
      [lump(1.5, 1, 0.35), 0x3e5a26, -0.8, 6.3, -0.5],
      [lump(1.1, 1, 0.3), 0x5f8036, 0, 8],
    ],
  ],
  house: [
    mat,
    [
      [box(8, 4.6, 7), 0xffffff, 0, 2.3],
      [cyl(0.02, 5.7, 3.2, 4), 0x8c3f2c, 0, 6.15, 0, 0, Math.PI / 4],
      [box(1.1, 2.1, 0.1), 0x4a3324, 0, 1.05, 3.52],
      [box(1.3, 1.2, 0.1), 0x2a3a46, 2.4, 2.4, 3.52],
      [box(1.3, 1.2, 0.1), 0x2a3a46, -2.4, 2.4, 3.52],
      [box(0.1, 1.2, 1.3), 0x2a3a46, 4.02, 2.4, 1.5],
      [box(0.1, 1.2, 1.3), 0x2a3a46, -4.02, 2.4, -1],
      [box(0.8, 2.2, 0.8), 0x70483a, 2, 6.8, -1],
    ],
  ],
  barn: [
    mat,
    [
      [box(18, 7.5, 13), 0xffffff, 0, 3.75],
      [box(18.6, 0.5, 13.6), 0x50575c, 0, 7.7],
      [box(4, 5, 0.1), 0x3a454d, -4, 2.5, 6.55],
      [box(4, 5, 0.1), 0x3a454d, 3, 2.5, 6.55],
      [box(2, 1.2, 2), 0x767d81, 5, 8.4, 0],
      [box(2, 1.2, 2), 0x767d81, -3, 8.4, 2],
    ],
  ],
  silo: [
    mat,
    [
      [cyl(4.8, 4.8, 7, 20), 0xffffff, 0, 20.5],
      [new THREE.ConeGeometry(5.1, 2.6, 20), 0x4f6d80, 0, 25.2],
      [cyl(1, 1, 17, 10), 0x9ba3a7, 0, 8.5],
      ...[
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ].map(([a, b]) => [cyl(0.28, 0.35, 17.5, 6), 0x7d878c, a * 3.1, 8.7, b * 3.1]),
    ],
  ],
  flat: [mat, [...floors(24, 33, 15, 0xffffff, 0x33444f, 3.3), [box(5, 2.4, 4), 0x82878a, 3, 34.2, 0]]],
  tower: [
    mat,
    [
      ...floors(28, 58, 28, 0xffffff, 0x27465c, 4),
      ...floors(20, 30, 20, 0xffffff, 0x27465c, 4, 58),
      [cyl(0.3, 0.8, 11, 6), 0x9a9fa2, 0, 93],
    ],
  ],
  hill: [flat, [[lump(34, 3, 0.38), 0x77736a, 0, 6]]],
  // desert
  dstone: [flat, [[lump(0.17, 0, 0.3), 0xb08a5c, 0, 0.1]]],
  pot: [
    mat,
    [
      [
        new THREE.LatheGeometry(
          [
            [0.12, 0],
            [0.3, 0.2],
            [0.34, 0.42],
            [0.2, 0.64],
            [0.15, 0.7],
            [0.22, 0.8],
            [0.17, 0.8],
            [0.1, 0.66],
          ].map((q) => new THREE.Vector2(...q)),
          14,
        ),
        0xb5562f,
      ],
      [new THREE.CylinderGeometry(0.35, 0.345, 0.06, 14, 1, true), 0xe8cf9a, 0, 0.42],
      [new THREE.TorusGeometry(0.09, 0.025, 5, 8), 0x9a4524, 0.24, 0.62],
      [new THREE.TorusGeometry(0.09, 0.025, 5, 8), 0x9a4524, -0.24, 0.62],
    ],
  ],
  block: [
    flat,
    [
      [box(1.05, 0.62, 0.75), 0xd3a868, 0, 0.31],
      [box(0.5, 0.3, 0.5), 0xc29657, 0.2, 0.72, 0.05, 0, 0.5],
    ],
  ],
  cactus: [
    mat,
    [
      [cyl(0.2, 0.24, 2.2, 9), 0x4f7a3a, 0, 1.1],
      [new THREE.SphereGeometry(0.2, 9, 6), 0x4f7a3a, 0, 2.2],
      [cyl(0.12, 0.12, 0.5, 8), 0x568442, 0.38, 1.1, 0, 0, 0, Math.PI / 2],
      [cyl(0.12, 0.12, 0.7, 8), 0x568442, 0.6, 1.45],
      [cyl(0.12, 0.12, 0.4, 8), 0x568442, -0.34, 0.8, 0, 0, 0, Math.PI / 2],
      [cyl(0.12, 0.12, 0.55, 8), 0x568442, -0.52, 1.08],
      [new THREE.SphereGeometry(0.08, 6, 5), 0xd64f7a, 0, 2.42],
    ],
  ],
  shrub: [
    flat,
    [
      [lump(0.65, 1, 0.6), 0x9a8347, 0, 0.4],
      [lump(0.4, 1, 0.6), 0x86713a, 0.5, 0.3, 0.2],
    ],
  ],
  stall: [
    mat,
    [
      [box(2.4, 0.9, 1.1), 0x8a5a30, 0, 0.45],
      [box(2.8, 0.1, 1.9), 0xffffff, 0, 2.3, 0.1, 0.18],
      [box(0.08, 2.3, 0.08), 0x5f3f22, 1.2, 1.15, 0.8],
      [box(0.08, 2.3, 0.08), 0x5f3f22, -1.2, 1.15, 0.8],
      [box(0.08, 2.4, 0.08), 0x5f3f22, 1.2, 1.2, -0.6],
      [box(0.08, 2.4, 0.08), 0x5f3f22, -1.2, 1.2, -0.6],
      ...[-0.8, -0.3, 0.2, 0.7].map((x, i) => [
        new THREE.SphereGeometry(0.2, 8, 6),
        [0xd8761c, 0xb8301c, 0xd9b52c, 0x6f8f2c][i],
        x,
        1.02,
        0.1,
      ]),
    ],
  ],
  jeep: [
    mat,
    [
      [box(1.8, 0.7, 3.8), 0xffffff, 0, 0.85],
      [box(1.6, 0.35, 1.2), 0xffffff, 0, 1.3, 1.1],
      [box(1.6, 0.6, 0.08), 0x26343c, 0, 1.6, 0.5],
      [box(1.6, 0.08, 1.9), 0x3a3226, 0, 1.92, -0.6],
      [box(0.08, 0.7, 0.08), 0x3a3226, 0.75, 1.55, -1.5],
      [box(0.08, 0.7, 0.08), 0x3a3226, -0.75, 1.55, -1.5],
      [cyl(0.38, 0.38, 0.22, 12), 0x191b1d, 0, 1.15, -2, Math.PI / 2],
      wheel(0.9, 1.25, 0.45, 0.32),
      wheel(-0.9, 1.25, 0.45, 0.32),
      wheel(0.9, -1.2, 0.45, 0.32),
      wheel(-0.9, -1.2, 0.45, 0.32),
    ],
  ],
  tent: [
    flat,
    [
      [new THREE.ConeGeometry(2.9, 2.2, 8), 0xffffff, 0, 1.9],
      [cyl(2.6, 2.7, 0.9, 8), 0xd9c7a0, 0, 0.45],
      [box(1, 1.3, 0.1), 0x3a2a1c, 0, 0.65, 2.55],
      [cyl(0.05, 0.05, 0.6, 5), 0x5f3f22, 0, 3.1],
    ],
  ],
  tanker: [
    mat,
    [
      [cyl(1.15, 1.15, 5.4, 16), 0xffffff, 0, 2.15, -1.1, Math.PI / 2],
      [cyl(1.18, 1.18, 0.3, 16), 0xb5301f, 0, 2.15, -1.1, Math.PI / 2],
      [box(2.2, 2, 1.7), 0xb5301f, 0, 1.75, 2.8],
      [box(2, 0.8, 0.06), 0x182127, 0, 2.2, 3.67],
      [box(1.6, 0.3, 7.4), 0x24282b, 0, 0.8],
      wheel(1.05, 2.6, 0.52, 0.35),
      wheel(-1.05, 2.6, 0.52, 0.35),
      wheel(1.05, -1.6, 0.52, 0.35),
      wheel(-1.05, -1.6, 0.52, 0.35),
      wheel(1.05, -2.9, 0.52, 0.35),
      wheel(-1.05, -2.9, 0.52, 0.35),
    ],
  ],
  palm: [
    flat,
    [
      [cyl(0.24, 0.34, 4, 7), 0x8a6a44, 0, 2],
      [cyl(0.19, 0.25, 4, 7), 0x7d5f3c, 0.15, 5.8, 0, 0, 0, -0.08],
      ...Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * TAU,
          g = new THREE.ConeGeometry(0.42, 3.2, 4);
        g.scale(1, 1, 0.25)
          .rotateX(Math.PI / 2 + 0.42)
          .translate(0, -0.35, 1.45)
          .rotateY(a);
        return [g, i % 2 ? 0x5f7d30 : 0x4f6d2a, 0.3, 8];
      }),
      [new THREE.SphereGeometry(0.22, 6, 5), 0x5a3a1c, 0.5, 7.6, 0.2],
      [new THREE.SphereGeometry(0.22, 6, 5), 0x5a3a1c, 0.1, 7.6, -0.2],
    ],
  ],
  mud: [
    mat,
    [
      [box(8, 4.4, 7), 0xffffff, 0, 2.2],
      [box(4.2, 2.4, 4), 0xffffff, -1.6, 5.4, -1],
      [box(8.3, 0.35, 7.3), 0xb0854f, 0, 4.45],
      [box(1.2, 2.2, 0.1), 0x4a3018, 1.5, 1.1, 3.52],
      [box(0.8, 0.8, 0.1), 0x33241a, -1.8, 2.7, 3.52],
      [box(0.1, 0.8, 0.8), 0x33241a, 4.02, 2.7, 1],
      ...[-3, -1, 1, 3].map((x) => [cyl(0.12, 0.12, 0.8, 6), 0x6a4a2a, x, 3.9, 3.7, Math.PI / 2]),
    ],
  ],
  columns: [
    flat,
    [
      [box(15, 1, 7), 0xc09a63, 0, 0.5],
      ...[-6, -2, 2, 6].flatMap((x, i) =>
        [-2.3, 2.3].map((z, j) => {
          const h = [9, 6, 9, 3.5, 9, 4.5, 8, 9][i * 2 + j];
          return [cyl(0.75, 0.9, h, 10), 0xd8b57c, x, 1 + h / 2, z];
        }),
      ),
      [box(6, 1, 2), 0xcaa268, -4, 10.4, -2.3],
    ],
  ],
  derrick: [
    mat,
    [
      ...[
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ].map(([a, b]) => [box(0.45, 27, 0.45), 0x5a4a3c, a * 2.3, 13.3, b * 2.3, b * -0.085, 0, a * 0.085]),
      ...[4, 10, 16, 22].flatMap((y) => {
        const w = 7.6 - y * 0.2;
        return [[box(w, 0.3, w), 0x6e5a46, 0, y]];
      }),
      [box(5, 3, 4), 0xa33a22, 4.5, 1.5, 0],
      [box(1.6, 1.6, 1.6), 0x2b2b2b, 0, 27.2],
      [cyl(0.18, 0.18, 26, 6), 0x222222, 0, 13],
    ],
  ],
  obelisk: [
    flat,
    [
      [box(9, 3, 9), 0xb98f58, 0, 1.5],
      [box(7, 2, 7), 0xc79d64, 0, 4],
      [new THREE.CylinderGeometry(2.6, 3.9, 36, 4), 0xdcb87e, 0, 23, 0, 0, Math.PI / 4],
      [new THREE.ConeGeometry(2.6, 5, 4), 0xf0c23c, 0, 43.5, 0, 0, Math.PI / 4],
    ],
  ],
  temple: [
    flat,
    [
      [box(34, 2.4, 24), 0xb58c55, 0, 1.2],
      [box(24, 11, 14), 0xc9a068, 0, 7.9, -2],
      ...[-14, -8.4, -2.8, 2.8, 8.4, 14].flatMap((x) => [[cyl(1.3, 1.5, 12, 10), 0xdab87f, x, 8.4, 9]]),
      ...[-14, 14].flatMap((x) => [-9, -3, 3].map((z) => [cyl(1.3, 1.5, 12, 10), 0xdab87f, x, 8.4, z])),
      [box(33, 2, 23), 0xc49a60, 0, 15.4],
      [box(26, 2.4, 16), 0xb88e55, 0, 17.6],
      [box(5, 8, 0.4), 0x3a2817, 0, 6.4, 5.1],
    ],
  ],
  colossus: [
    flat,
    [
      [box(26, 7, 26), 0xb38a54, 0, 3.5],
      [box(18, 14, 16), 0xcfa66c, 0, 14, -2],
      [box(5.5, 14, 6), 0xd6af75, 5, 14, 8],
      [box(5.5, 14, 6), 0xd6af75, -5, 14, 8],
      [box(5.5, 4.5, 14), 0xd6af75, 5, 22, 4],
      [box(5.5, 4.5, 14), 0xd6af75, -5, 22, 4],
      [box(17, 18, 9), 0xd2aa70, 0, 31, -5],
      [box(4.5, 14, 5), 0xcaa066, 10.4, 32, -4],
      [box(4.5, 14, 5), 0xcaa066, -10.4, 32, -4],
      [box(9, 10, 9), 0xdab47a, 0, 46, -4],
      [box(14, 11, 5), 0x3e6d8a, 0, 47, -7],
      [box(10, 3, 10), 0xe0b63e, 0, 52.4, -4],
      [new THREE.ConeGeometry(3, 6, 6), 0xe0b63e, 0, 56.8, -4],
      [box(1.6, 1, 0.4), 0x2a1c10, 2, 47, 0.6],
      [box(1.6, 1, 0.4), 0x2a1c10, -2, 47, 0.6],
    ],
  ],
  pyramid: [
    flat,
    [
      ...Array.from({ length: 11 }, (_, i) => [
        box(62 - i * 5.4, 3.6, 62 - i * 5.4),
        i % 2 ? 0xcfa669 : 0xc0965a,
        0,
        1.8 + i * 3.6,
      ]),
      [new THREE.ConeGeometry(4, 4, 4), 0xe9bd45, 0, 41, 0, 0, Math.PI / 4],
    ],
  ],
  great: [
    flat,
    [
      ...Array.from({ length: 19 }, (_, i) => [
        box(108 - i * 5.5, 3.6, 108 - i * 5.5),
        i > 15 ? 0xeadfc4 : i % 2 ? 0xd9b277 : 0xc89f62,
        0,
        1.8 + i * 3.6,
      ]),
      [new THREE.ConeGeometry(6, 6, 4), 0xf2c640, 0, 71, 0, 0, Math.PI / 4],
      [box(9, 11, 4), 0x35230f, 0, 5.5, 52.6],
    ],
  ],
  mesa: [
    flat,
    [
      [cyl(26, 34, 16, 11), 0xa35f36, 0, 7],
      [cyl(24, 26, 10, 11), 0xc07a45, 0, 20],
      [cyl(25, 23, 9, 11), 0x9a5631, 0, 29.5],
      [cyl(20, 24, 13, 11), 0xb87041, 0, 40.5],
    ],
  ],
};
const TINT = {
  stall: [0xc23b22, 0x2f6f8f, 0xe0b040, 0x5f7f3a],
  jeep: [0xb59a62, 0x7d7f52, 0xd8cdb0],
  tent: [0xe6d3a8, 0xb5532f, 0x3f6f86],
  tanker: [0xdadada, 0xd9c28a],
  mud: [0xc99b62, 0xb98753, 0xdab27c],
  car: [0xb5301f, 0x2b5f94, 0xd9dadb, 0x33383c, 0xd2a52a, 0x4d7a56],
  truck: [0xdedcd4, 0xc06a28, 0x4f7ea0],
  house: [0xe6dcc6, 0xd6b98f, 0xc9d0cf, 0xc08a74],
  barn: [0xb9bfc1, 0x8f4a3b, 0xa8a48e],
  silo: [0xe3e5e4, 0xb9c4c9],
  flat: [0xcdbfa8, 0xb8745a, 0xbfc5c7, 0xd8cda9],
  tower: [0xaebbc4, 0xd2d5d3, 0x8f9da7, 0xc7b79d],
};
const DEB = {
  dstone: [0xb08a5c],
  pot: [0xb5562f, 0xe8cf9a],
  block: [0xd3a868],
  cactus: [0x4f7a3a, 0x568442],
  shrub: [0x9a8347],
  palm: [0x8a6a44, 0x4f6d2a],
  columns: [0xd8b57c, 0xc09a63],
  derrick: [0x5a4a3c, 0xa33a22, 0x2b2b2b],
  obelisk: [0xdcb87e, 0xf0c23c],
  temple: [0xdab87f, 0xb58c55],
  colossus: [0xcfa66c, 0x3e6d8a, 0xe0b63e],
  pyramid: [0xcfa669, 0xc0965a],
  great: [0xd9b277, 0xeadfc4, 0xf2c640],
  mesa: [0xa35f36, 0xc07a45],
  stone: [0x8b857b],
  rock: [0x7d7870, 0x666159],
  crate: [0xa5743f, 0x7e5429],
  barrel: [0x2f6f9f, 0x24587f],
  bush: [0x4e6b2c, 0x5b7a33],
  bale: [0xc6a452],
  tree: [0x46652a, 0x5a4330, 0x55752f],
  hill: [0x77736a, 0x5f5b54, 0x8a857a],
  tank: [0x565f3e, 0x3a3f33, 0xe07a1c],
};
const O = new THREE.Object3D(),
  Cc = new THREE.Color();
O.rotation.order = 'YXZ';
function buildMap(id) {
  mapId = id;
  const L = LOOK[id],
    M = MAPS[id];
  inst.forEach((m) => {
    scene.remove(m);
    m.geometry.dispose();
    m.dispose();
  });
  inst = M.types.map((T) => {
    const [m, parts] = GEO[T.id],
      im = new THREE.InstancedMesh(merged(parts.map((q) => [q[0].clone(), ...q.slice(1)])), m, T.n);
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    scene.add(im);
    return im;
  });
  scene.fog.color.set(L.fog);
  sun.color.set(L.sun);
  hemi.color.set(L.hemi[0]);
  hemi.groundColor.set(L.hemi[1]);
  sky.material.uniforms.turbidity.value = L.sky[0];
  sky.material.uniforms.rayleigh.value = L.sky[1];
  under.material.color.set(L.base);
  grassMat.color.set(L.grass);
  tankMat.color.setRGB(...L.tank);
  groundMat.map.dispose();
  groundMat.map = id === 'desert' ? paintDesert() : paintCity();
  for (let j = 0; j < GN; j++)
    for (let i = 0; i < GN; i++) gb[j * GN + i] = id === 'desert' ? dune(i * GS - 1000, j * GS - 1000) : 0;
  horizon();
}
const grassMat = flat.clone(),
  tankMat = mat.clone();
const debris = (o) =>
  o.tank
    ? DEB.tank
    : TINT[core.T[o.ti].id]
      ? [TINT[core.T[o.ti].id][o.i % TINT[core.T[o.ti].id].length], 0x4b5257]
      : DEB[core.T[o.ti].id];
function place(o, t) {
  if (o.st === 2) O.scale.setScalar(0);
  else O.scale.setScalar(o.k);
  const w = Math.max(0, o.shake) * 0.035;
  O.position.set(
    o.x + Math.sin(t * 70) * w * o.s * 0.4,
    (o.st === 1 ? o.y : 0) + gy(o.x, o.z) - (o.st ? 0 : (1 - Math.max(0, o.hp) / o.s) * o.tall * 0.12),
    o.z,
  );
  O.rotation.set((o.rx || 0) + o.tilt * 0.5, o.rot, (o.rz || 0) + o.tilt);
  O.updateMatrix();
  inst[o.ti].setMatrixAt(o.i, O.matrix);
  inst[o.ti].instanceMatrix.needsUpdate = true;
}
// grass, only there to make you feel tiny
const grass = new THREE.InstancedMesh(
  merged([
    [new THREE.ConeGeometry(0.02, 0.3, 3), 0x7d9440, 0, 0.15],
    [new THREE.ConeGeometry(0.02, 0.22, 3), 0x64803a, 0.05, 0.11, 0.03, 0.2, 0, -0.3],
    [new THREE.ConeGeometry(0.02, 0.24, 3), 0x8a9a48, -0.04, 0.12, -0.03, -0.2, 0, 0.3],
  ]),
  grassMat,
  7000,
);
for (let i = 0; i < 7000; i++) {
  const a = rnd() * TAU,
    r = Math.sqrt(rnd()) * 60 + 0.6;
  O.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
  O.rotation.set(0, rnd() * 6, 0);
  O.scale.setScalar(0.6 + rnd() * 0.9);
  O.updateMatrix();
  grass.setMatrixAt(i, O.matrix);
}
grass.frustumCulled = false;
grass.userData.few = 0;
grass.receiveShadow = true;
scene.add(grass);
// tanks and shells
const G = 0x5a6340,
  D = 0x33372c,
  tankB = new THREE.InstancedMesh(
    merged([
      [box(0.7, 0.95, 5.6), D, 1.35, 0.5],
      [box(0.7, 0.95, 5.6), D, -1.35, 0.5],
      [box(2.6, 0.8, 5.2), G, 0, 1.05],
      [box(2.4, 0.3, 1), G, 0, 0.9, 2.8],
    ]),
    tankMat,
    320,
  ),
  tankT = new THREE.InstancedMesh(
    merged([
      [box(2, 0.8, 2.6), G, 0, 1.85, -0.3],
      [cyl(0.12, 0.14, 3.8, 8), D, 0, 1.9, 2.8, Math.PI / 2],
      [cyl(0.4, 0.4, 0.2, 10), D, 0.3, 2.35, -0.5],
    ]),
    tankMat,
    320,
  ),
  shellM = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffa040 }),
    120,
  );
for (const m of [tankB, tankT, shellM]) {
  m.frustumCulled = false;
  m.castShadow = m !== shellM;
  scene.add(m);
}
// flying debris that homes in on you
const CN = 1400,
  bitM = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1),
    new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }),
    CN,
  );
bitM.frustumCulled = false;
bitM.castShadow = true;
scene.add(bitM);
const bits = Array.from({ length: CN }, (_, i) => {
  bitM.setColorAt(i, Cc.set(0xffffff));
  return { l: 0, p: new V3(), v: new V3(), s: 0, m: 1, home: false };
});
let bn = 0;
function bit(x, y, z, sp, s, life, col, home) {
  const i = bn++ % CN,
    b = bits[i];
  b.p.set(x, y, z);
  b.v.set(rnd() - 0.5, rnd() * 0.9 + 0.15, rnd() - 0.5).multiplyScalar(sp);
  b.s = s * (0.6 + rnd() * 0.8);
  b.l = b.m = life;
  b.home = home;
  b.o = b.p.clone();
  bitM.setColorAt(i, Cc.set(col[(rnd() * col.length) | 0]));
  bitM.instanceColor.needsUpdate = true;
}
const puffTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const puffs = Array.from({ length: 130 }, () => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false }));
  s.visible = false;
  s.v = new V3();
  s.l = 0;
  scene.add(s);
  return s;
});
let pn = 0;
function puff(x, y, z, vx, vy, vz, s, life, col = LOOK[mapId].dust, op = 0.55) {
  const p = puffs[pn++ % 130];
  p.position.set(x, y, z);
  p.v.set(vx, vy, vz);
  p.s = s;
  p.l = p.m = life;
  p.op = op;
  p.material.color.set(col);
  p.visible = true;
}
const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0xfff1d8, transparent: true, depthWrite: false, side: 2 }),
);
ring.visible = false;
scene.add(ring);
let ringT = 0,
  ringR = 1;
// the lost Bitcoin hard drive, under a beam of light you can see from anywhere
const hdd = new THREE.Group(),
  beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 60, 16, 1, true).translate(0, 30, 0),
    new THREE.MeshBasicMaterial({
      color: 0xffc93c,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      side: 2,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
beam.frustumCulled = false;
scene.add(hdd, beam);
hdd.visible = beam.visible = false;
{
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 360;
  const x = c.getContext('2d');
  x.fillStyle = '#f1efe6';
  x.fillRect(0, 0, 256, 360);
  x.fillStyle = '#f7931a';
  x.beginPath();
  x.arc(128, 122, 88, 0, TAU);
  x.fill();
  x.fillStyle = '#fff';
  x.font = '700 132px Arial, sans-serif';
  x.textAlign = 'center';
  x.fillText('\u20bf', 128, 168);
  x.fillStyle = '#1c2226';
  x.font = '700 36px Bahnschrift, sans-serif';
  x.fillText('MY COINS', 128, 268);
  x.font = '26px Bahnschrift, sans-serif';
  x.fillText('do not throw away', 128, 312);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 8;
  const label = new THREE.MeshStandardMaterial({
      map: tx,
      roughness: 0.6,
      emissive: 0xffffff,
      emissiveMap: tx,
      emissiveIntensity: 0.35,
    }),
    body = new THREE.Mesh(
      merged([
        [box(0.5, 0.7, 0.13), 0x9aa1a6],
        [box(0.44, 0.1, 0.14), 0x2b5a3a, 0, -0.31],
        [box(0.3, 0.04, 0.15), 0xe0b63e, 0, -0.35],
      ]),
      mat,
    );
  body.castShadow = true;
  hdd.add(body);
  for (const q of [0, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.52), label);
    m.position.set(0, 0.05, q ? -0.072 : 0.072);
    m.rotation.y = q * Math.PI;
    hdd.add(m);
  }
}
let drives = { city: 0, desert: 0 };
try {
  Object.assign(drives, JSON.parse(localStorage.getItem('giant-drives') || '{}'));
} catch {
  /* storage may be blocked */
}
// orange arrow over the best thing to smash next
const arrow = new THREE.Mesh(
  new THREE.ConeGeometry(0.5, 1, 4).rotateX(Math.PI),
  new THREE.MeshBasicMaterial({ color: 0xff6a1f, fog: false }),
);
arrow.visible = false;
scene.add(arrow);
let goal = null,
  goalT = 0;
function pickGoal() {
  const p = core.p,
    h = core.S;
  let b = 0;
  goal = null;
  for (const o of core.objs) {
    if (o.st || o.s > h * 1.3 || o.s < h * 0.2) continue;
    const d = Math.hypot(o.x - p.x, o.z - p.z),
      v = Math.min(o.s ** 3, h ** 3 * 1.3) / (d / core.speed + 0.6 + punchesFor(o.s, h) * core.swing);
    if (v > b) {
      b = v;
      goal = o;
    }
  }
}
// your fists: rubble that gets bulkier each time you grow 10x
const hands = new THREE.Group();
cam.add(hands);
const handMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
let fists = [];
function buildFists(stage) {
  fists.forEach((f) => {
    hands.remove(f);
    f.geometry.dispose();
  });
  const cols = [0x8b857b, 0x7d7870, 0xa5743f, 0x2f6f9f, 0xb5301f, 0xd6b98f, 0x9ba3a7, 0x33444f].slice(0, 2 + stage);
  fists = [-1, 1].map((sd) => {
    const parts = [
      [lump(0.1, 1, 0.25), 0x7d7870, 0, 0, 0],
      [lump(0.075, 1, 0.3), 0x6d6860, 0, -0.05, 0.13],
      [lump(0.085, 1, 0.3), 0x77726a, 0, -0.11, 0.27],
    ];
    for (let i = 0; i < 4; i++) parts.push([lump(0.036, 0, 0.2), 0x8b857b, (i - 1.5) * 0.046, 0.035, -0.085]);
    for (let i = 0; i < 5 + stage * 7; i++) {
      const a = rnd() * TAU,
        q = rnd(),
        r = 0.085 + rnd() * 0.025;
      parts.push([
        rnd() < 0.5
          ? box(0.03 + rnd() * 0.04, 0.03 + rnd() * 0.03, 0.03 + rnd() * 0.05)
          : lump(0.022 + rnd() * 0.022, 0, 0.3),
        cols[(rnd() * cols.length) | 0],
        Math.cos(a) * r,
        Math.sin(a) * r * 0.9 - q * 0.1,
        q * 0.3 - 0.02,
        rnd() * 3,
        rnd() * 3,
      ]);
    }
    const m = new THREE.Mesh(merged(parts), handMat);
    m.scale.setScalar(0.72);
    m.sd = sd;
    hands.add(m);
    return m;
  });
}
// ---------- state ----------
let H,
  yaw = 0,
  pitch = 0,
  t = 0,
  keys = new Set(),
  playing = false,
  locked = false,
  slow = 0,
  shake = 0,
  kick = 0,
  bob = 0,
  charge = 0,
  land = 0,
  hand = 0,
  sw = [1, 1],
  shown,
  best = {},
  hintT = 0;
for (const [id, k] of [
  ['city', 'giant-best'],
  ['desert', 'giant-best-desert'],
])
  try {
    best[id] = +localStorage.getItem(k) || null;
  } catch {
    /* storage may be blocked */
  }
const big = () => clamp(Math.log10(core.M / START) / 7, 0, 1);
// ---------- progress: skills are shared by all maps, and every map keeps its own unfinished run ----------
let saved = null;
try {
  saved = JSON.parse(localStorage.getItem('giant-progress') || 'null');
} catch {
  /* start clean */
}
const prog = readSave(saved, best),
  VERSION = '0.16';
$('ver').textContent = 'Version ' + VERSION; // raise this with every update
let saveT = 0;
function keep() {
  if (core && core.smashed) prog.runs[mapId] = core.snapshot();
  prog.last = mapId;
  try {
    localStorage.setItem('giant-progress', JSON.stringify(prog));
  } catch {
    /* storage may be blocked */
  }
}
function reset(id = mapId, level = prog.sel[id]) {
  if (id !== mapId || !inst.length) buildMap(id);
  core = null;
  try {
    if (prog.runs[id]) core = Core.restore(id, prog.runs[id], prog.skills, prog.over);
  } catch {
    delete prog.runs[id];
  }
  core ||= new Core(id, { skills: prog.skills, over: prog.over, level, prestige: prog.prestige });
  goal = null;
  hidePick();
  pickT = 0.8;
  puffs.forEach((u) => {
    u.l = 0;
    u.visible = false;
  });
  $('hurt').style.opacity = 0;
  slow = shake = 0;
  H = core.H;
  yaw = 0;
  pitch = -0.08;
  charge = 0;
  shown = core.M;
  gh.set(gb);
  gc.fill(1);
  gDirty = true;
  bits.forEach((b) => (b.l = 0));
  core.objs.forEach((o) => {
    place(o, 0);
    const id = core.T[o.ti].id,
      T = TINT[id];
    Cc.set(T ? T[o.i % T.length] : 0xffffff);
    if (!T) Cc.multiplyScalar(0.8 + rnd() * 0.35);
    inst[o.ti].setColorAt(o.i, Cc);
  });
  inst.forEach((m, i) => {
    m.count = core.objs.reduce((a, o) => a + (o.ti === i), 0);
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  buildFists(core.stage);
  $('stamp').className = 'hud';
}
export const fmt = (m) =>
  m >= 1e9
    ? huge(m / 1000, ' t')
    : m < 1000
      ? (m < 100 ? m.toFixed(1) : Math.round(m)) + ' kg'
      : (m < 1e5 ? (m / 1000).toFixed(m < 1e4 ? 2 : 1) : Math.round(m / 1000).toLocaleString('en-US')) + ' t';
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function stamp(a, b) {
  const s = $('stamp');
  s.firstChild.textContent = a;
  s.lastChild.textContent = b;
  s.className = 'hud';
  void s.offsetWidth;
  s.className = 'hud go';
}
function events() {
  const p = core.p,
    h = core.H,
    b = big();
  for (const e of core.ev) {
    const o = e.o;
    if (e.t === 'kill') {
      const cols = debris(o),
        base = gy(o.x, o.z) + o.y;
      for (const l of e.life)
        bit(
          o.x + (rnd() - 0.5) * o.s * 0.6,
          base + rnd() * Math.min(o.tall, h * 1.6),
          o.z + (rnd() - 0.5) * o.s * 0.6,
          h * 3 + o.s * 1.5,
          Math.min(o.s * 0.16, h * 0.13),
          l,
          cols,
          true,
        );
      const q = clamp(o.s / h, 0, 1.6);
      if (q > 0.25) {
        for (let i = 0; i < 2 + q * 5; i++)
          puff(
            o.x + (rnd() - 0.5) * o.s,
            base + rnd() * o.tall * 0.5,
            o.z + (rnd() - 0.5) * o.s,
            (rnd() - 0.5) * h,
            rnd() * h * 0.7,
            (rnd() - 0.5) * h,
            o.s * (0.35 + rnd() * 0.4),
            0.7 + rnd() * 0.7,
            o.tank ? 0x4a4440 : 0xb6a88c,
          );
        sfx.smash(b, clamp(q, 0, 1));
        shake = Math.max(shake, q * 0.3);
        if (o.tank) {
          puff(o.x, base + 2, o.z, 0, 2, 0, 9, 0.35, 0xffa030, 1);
        }
      } else if (rnd() < 0.3) sfx.smash(b, 0);
      if (!o.tank) place(o, t);
    } else if (e.t === 'crack') {
      for (let i = 0; i < 7; i++)
        bit(
          p.x + (o.x - p.x) * 0.75 + (rnd() - 0.5) * o.s * 0.4,
          gy(o.x, o.z) + Math.min(o.tall * 0.7, H * (0.5 + rnd() * 0.5)),
          p.z + (o.z - p.z) * 0.75 + (rnd() - 0.5) * o.s * 0.4,
          h * 3,
          h * 0.05,
          0.8,
          debris(o),
          false,
        );
    } else if (e.t === 'clank') {
      sfx.clank();
    } else if (e.t === 'swing') {
      hand ^= 1;
      sw[hand] = 0;
      sfx.swing(b);
    } else if (e.t === 'hit') {
      sfx.hit(b);
      shake = Math.max(shake, 0.22);
      kick = 1;
    } else if (e.t === 'jump') sfx.jump(b, e.c);
    else if (e.t === 'dive') sfx.dive();
    else if (e.t === 'slam') {
      land = 1;
      shake = Math.max(shake, 0.35 + e.c * 0.75);
      sfx.slam(b, e.c);
      if (e.c > 0.6) slow = Math.max(slow, 0.09);
      ringT = 1;
      ringR = e.R;
      ring.position.set(p.x, gy(p.x, p.z) + h * 0.05, p.z);
      const n = 14 + e.c * 16;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        puff(
          p.x + Math.cos(a) * h * 0.4,
          gy(p.x, p.z) + h * 0.06,
          p.z + Math.sin(a) * h * 0.4,
          Math.cos(a) * e.R * 1.5,
          h * 0.25,
          Math.sin(a) * e.R * 1.5,
          h * 0.4,
          0.8 + rnd() * 0.5,
        );
      }
      for (let i = 0; i < 18; i++) {
        const a = rnd() * TAU;
        bit(
          p.x + Math.cos(a) * h * 0.6,
          gy(p.x, p.z) + h * 0.05,
          p.z + Math.sin(a) * h * 0.6,
          h * 5,
          h * 0.05,
          1.1,
          mapId === 'desert' ? [0xc69c64, 0xa67c4a] : [0x7a6647, 0x5d4f38, 0x6c6a45],
          false,
        );
      }
      if (h > 4.5) crater(p.x, p.z, Math.max(7, h * (0.5 + e.c * 0.6)), h * (0.05 + 0.09 * e.c));
    } else if (e.t === 'shot') {
      const k = e.k;
      sfx.shot(clamp(26 / e.d, 0.04, 0.3));
      puff(k.x + Math.sin(k.tur) * 5, gy(k.x, k.z) + 2.3, k.z + Math.cos(k.tur) * 5, 0, 1, 0, 3, 0.25, 0xffb040, 1);
    } else if (e.t === 'ouch') {
      sfx.ouch();
      $('hurt').style.opacity = 0.75;
      shake = Math.max(shake, 0.3);
      for (let i = 0; i < 6; i++)
        bit(e.x, e.y + gy(e.x, e.z), e.z, h * 2, h * 0.04, 1, [0x8b857b, 0xa5743f, 0xff8030], false);
    } else if (e.t === 'stage') {
      const S = core.stages[e.i];
      stamp(S[1], S[2]);
      sfx.stage();
      slow = 0.55;
      shake = 0.8;
      buildFists(e.i + 1);
      pickT = Math.max(pickT, 1.1);
      more();
      if (e.i === 3) hintT = 9;
    } else if (e.t === 'boom') {
      if (e.s > h * 0.1) {
        const g = gy(e.x, e.z);
        puff(e.x, g + e.s * 0.5, e.z, 0, e.s, 0, e.s * 1.6, 0.35, 0xffa030, 1);
        for (let i = 0; i < 3; i++)
          puff(
            e.x + (rnd() - 0.5) * e.s * 2,
            g + e.s * 0.6,
            e.z + (rnd() - 0.5) * e.s * 2,
            0,
            e.s * 0.8,
            0,
            e.s,
            0.8,
            0x5a524a,
          );
        sfx.boom(b);
        shake = Math.max(shake, Math.min(0.35, (e.s / h) * 0.3));
      }
    } else if (e.t === 'drop') {
      sfx.drop();
      slow = Math.max(slow, 0.5);
    } else if (e.t === 'found') {
      drives[mapId]++;
      try {
        localStorage.setItem('giant-drives', JSON.stringify(drives));
      } catch {
        /* fine */
      }
      stamp('Hard drive found!', 'The lost Bitcoin is yours');
      $('stamp').classList.add('gold');
      sfx.found();
      slow = 0.9;
      shake = 0.5;
      for (let i = 0; i < 90; i++)
        bit(
          p.x - Math.sin(yaw) * h * 1.2,
          gy(p.x, p.z) + h * 0.6,
          p.z - Math.cos(yaw) * h * 1.2,
          h * 5,
          h * 0.05,
          1.2 + rnd(),
          [0xffc93c, 0xf7931a, 0xffe9a8],
          i < 40,
        );
    } else if (e.t === 'goal') {
      const L = core.level,
        run = core,
        old = prog.best[mapId][L],
        opened = L === prog.top[mapId],
        could = canPrestige(prog);
      stamp(tonnes(core.goal), 'Level ' + L + ' done in ' + clock(core.t));
      sfx.stage();
      slow = 1.2;
      hidePick(); // they come back if the player keeps smashing
      pickT = 4;
      if (!old || core.t < old) prog.best[mapId][L] = core.t;
      if (!(prog.now[mapId][L] <= core.t)) prog.now[mapId][L] = core.t;
      if (opened) prog.top[mapId] = L + 1;
      prog.sel[mapId] = L + 1;
      keep();
      setTimeout(() => {
        if (playing && core === run)
          menu(
            'Level ' + L + ' done',
            `You weigh ${tonnes(core.goal)}. It took you ${clock(core.t)} and ${core.smashed.toLocaleString('en-US')} smashed things, ${core.tanksDown} of them tanks. ${old && core.t >= old ? 'Your best is ' + clock(old) + '.' : 'That is your best time.'} ${opened ? `Level ${L + 1} is open${L < 20 ? ': a bigger goal, more tanks and better hard drive odds' : ''}.` : ''}${!could && canPrestige(prog) ? ' You can also prestige now.' : ''}`,
          );
      }, 3200);
    } else if (e.t === 'tanks') {
      if (!core.stages.some((q) => q[0] === core.lv.tankAt)) {
        stamp('Tanks!', 'They are coming for you');
        shake = 0.5;
      }
    }
  }
  core.ev.length = 0;
}
const look = new V3();
// ---------- prestige: from giant size you fall back to 10 kg, and land as a legend ----------
let fall = null; // { from, t }
const FALL = 1.9;
function doPrestige() {
  const from = clamp(core.H, 150, 500);
  if (!prestige(prog)) return;
  reset(mapId, 1);
  keep();
  $('pres').hidden = $('menu').hidden = true;
  snd.start();
  snd.hush(false);
  sfx.dive();
  fall = { from, t: 0 };
  $('flash').className = '';
  void $('flash').offsetWidth;
  $('flash').className = 'go';
}
function falling(dt) {
  const was = fall.t,
    q = Math.min(1, (fall.t += dt) / FALL),
    up = 1 - q * q; // slow first, then faster and faster
  H = core.H * (fall.from / core.H) ** up;
  pitch = -0.08 - 0.75 * up;
  if (was < FALL && fall.t >= FALL) {
    const p = core.p,
      g = gy(p.x, p.z),
      gold = [0xffc93c, 0xf7931a, 0xffe9a8];
    stamp('Prestige ' + prog.prestige, `You grow ${bonus()} faster, for good`);
    $('stamp').classList.add('gold');
    sfx.slam(1, 1);
    sfx.found();
    shake = 1.2;
    land = 1;
    ringT = 1;
    ringR = H * 9;
    ring.position.set(p.x, g + H * 0.05, p.z);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU;
      puff(p.x + Math.cos(a) * H, g + H * 0.1, p.z + Math.sin(a) * H, Math.cos(a) * 5, 0.3, Math.sin(a) * 5, H, 1.2);
    }
    for (let i = 0; i < 160; i++)
      bit(
        p.x - Math.sin(yaw) * H * 3 + (rnd() - 0.5) * H * 5,
        g + H * (0.2 + rnd() * 2.5),
        p.z - Math.cos(yaw) * H * 3 + (rnd() - 0.5) * H * 5,
        H * 5,
        H * 0.06,
        1.5 + rnd() * 1.3,
        gold,
        false,
      );
  }
  if (fall.t > FALL + 2.5) {
    fall = null;
    showRaise();
  }
}
const bonus = () => Math.round(prog.prestige * GAIN * 100) + '%';
// Choose the skill that may go over its max. Comes back until it is answered, also after the page is closed
let raising = false;
function showRaise() {
  if (!dealRaise(prog)) return raiseDone();
  keep();
  raising = true;
  pickAt = performance.now();
  $('stamp').className = 'hud';
  $('menu').hidden = true;
  $('pick3').firstElementChild.textContent = 'Raise the max of one skill';
  $('cards').innerHTML = prog.raise
    .map((id, i) => {
      const q = POWERS.find((q) => q.id === id),
        n = maxOf(q, prog.over);
      return `<button data-pw="${id}"><b>${q.name}</b><i>Max ${n} to ${n + 1}</i><span>${q.d(n + 1)}</span><span>You have level ${prog.skills[id]}</span><kbd>Press ${i + 1}</kbd></button>`;
    })
    .join('');
  document.querySelectorAll('[data-pw]').forEach((b) => (b.onclick = () => choose(b.dataset.pw)));
  $('pick3').hidden = false;
}
function raiseDone() {
  raising = false;
  $('pick3').hidden = true;
  if (raisesOwed(prog.prestige, prog.over) > 0) return showRaise();
  menu('Prestige ' + prog.prestige, 'You weigh 10 kg again, with all your skills. Show this town who is back.');
  $('go').hidden = true;
  $('pick').textContent = 'Pick a map';
}
function askPrestige() {
  const n = prog.prestige + 1,
    list = (id, rows) => ($(id).innerHTML = rows.map((q) => `<li>${q}</li>`).join(''));
  $('prt').textContent = `Start prestige ${n}?`;
  list('prnew', [
    `<b>${Math.round(GAIN * 100)}% more weight</b> from everything${n > 1 ? `, ${Math.round(n * GAIN * 100)}% in all` : ''}`,
    '<b>One skill</b> you choose can go a level over its max',
    'A higher place on the leaderboard',
  ]);
  list('prgo', ['Levels: back to level 1 on both maps', 'Unfinished runs']);
  list('prstay', ['All your skills', 'Hard drives', 'Best times', 'Settings']);
  $('prhard').textContent = `Every level gets harder: level 1 will be like level ${1 + HARDER} is now.`;
  overlay('pres');
}
$('presb').onclick = askPrestige;
$('pryes').onclick = doPrestige;
$('prno').onclick = () => closeOverlay();
function step(raw) {
  const wall = raw;
  slow = Math.max(0, slow - wall);
  const dt = raw * (slow > 0 ? 0.28 : 1);
  t += dt;
  const p = core.p;
  if (playing) {
    const k = (c) => (keys.has(c) ? 1 : 0),
      f = -touch.y || clamp((B.noW ? 0 : k('KeyW')) + k('ArrowUp') - k('KeyS') - k('ArrowDown'), -1, 1),
      r = touch.x || k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'),
      n = Math.hypot(f, r) || 1,
      s = Math.sin(yaw),
      c = Math.cos(yaw),
      slowC = charge > 0 ? 0.6 : 1;
    if (B.on(1) && !p.air) charge = Math.min(1, charge + dt / 0.75);
    if (B.on(0)) p.air ? core.dive() : core.punch(-s, -c);
    core.tick(dt, ((-s * f + c * r) / n) * slowC, ((-c * f - s * r) / n) * slowC, B.on(2) && !charge);
    if ((f || r) && !p.air) {
      const o = bob;
      bob += dt * Math.min(9, (core.speed / core.H) * 2.4 + 1.6) * (core.sprinting ? 1.45 : 1);
      if (Math.floor(bob / Math.PI) !== Math.floor(o / Math.PI) && core.H > 3) {
        sfx.step(big());
        shake = Math.max(shake, 0.1 * big());
        puff(p.x, gy(p.x, p.z), p.z, 0, core.H * 0.1, 0, core.H * 0.3, 0.6, LOOK[mapId].dust, 0.3);
      }
    }
    events();
    for (const o of core.objs) if (o.st === 1 || o.shake > 0) place(o, t);
  }
  if (fall) falling(wall);
  else H += (core.H - H) * Math.min(1, raw * 5);
  shown += (core.M - shown) * Math.min(1, raw * 9);
  // debris
  const cx = p.x,
    cy = gy(p.x, p.z) + p.y + H * 0.55,
    cz = p.z;
  bits.forEach((b, i) => {
    if (b.l > 0) {
      b.l -= dt;
      const q = 1 - b.l / b.m;
      if (b.home && q > 0.42) {
        const e = (q - 0.42) / 0.58;
        if (!b.h) {
          b.h = true;
          b.o.copy(b.p);
        }
        b.p.set(
          b.o.x + (cx - b.o.x) * e * e,
          b.o.y + (cy - b.o.y) * e * e + Math.sin(e * Math.PI) * H * 0.25,
          b.o.z + (cz - b.o.z) * e * e,
        );
        if (b.l <= 0) sfx.pop(core.combo);
      } else {
        b.h = false;
        b.v.y -= H * 7 * dt;
        b.p.addScaledVector(b.v, dt);
        const g = gy(b.p.x, b.p.z) + b.s * 0.5;
        if (b.p.y < g) {
          b.p.y = g;
          b.v.multiplyScalar(0.45);
          b.v.y *= -0.8;
        }
      }
      O.scale.setScalar(b.l > 0 ? b.s * (b.home ? 1 - q * q * 0.6 : Math.min(1, b.l * 4)) : 0);
    } else O.scale.setScalar(0);
    O.position.copy(b.p);
    O.rotation.set(t * 5 + i, t * 4 + i, 0);
    O.updateMatrix();
    bitM.setMatrixAt(i, O.matrix);
  });
  bitM.instanceMatrix.needsUpdate = true;
  for (const u of puffs)
    if (u.l > 0) {
      u.l -= dt;
      u.position.addScaledVector(u.v, dt);
      u.v.multiplyScalar(Math.max(0, 1 - dt * 2.4));
      const q = u.l / u.m;
      u.scale.setScalar(u.s * (1 + 2 * (1 - q)));
      u.material.opacity = Math.max(0, q) * u.op;
      if (u.l <= 0) u.visible = false;
    }
  if (ringT > 0) {
    ringT -= dt * 2.2;
    const q = 1 - Math.max(0, ringT);
    ring.scale.setScalar(0.1 + ringR * Math.sqrt(q));
    ring.material.opacity = Math.max(0, ringT) * 0.6;
    ring.visible = ringT > 0;
  }
  {
    const d = core.drive,
      on = !!d && !d.got;
    hdd.visible = beam.visible = on;
    if (on) {
      const g = gy(d.x, d.z),
        up = Math.min(1, d.age * 1.5);
      hdd.position.set(d.x, g + H * (0.45 + Math.sin(t * 2.5) * 0.06) + Math.sin(up * Math.PI) * H * 0.8, d.z);
      hdd.rotation.set(0.15, t * 1.8, 0);
      hdd.scale.setScalar(H * 0.75);
      beam.position.set(d.x, g, d.z);
      beam.scale.setScalar(H * 1.1);
      beam.material.opacity = 0.32 + Math.sin(t * 5) * 0.1;
    }
  }
  if (playing && ((goalT -= wall) < 0 || !goal || goal.st)) {
    if (!goal || goal.st || goalT < 0) pickGoal();
    goalT = 2.5;
  }
  arrow.visible = playing && !!goal && !goal.st && !(core.drive && !core.drive.got);
  if (arrow.visible) {
    const d = Math.hypot(goal.x - p.x, goal.z - p.z),
      z = Math.max(H * 0.22, d * 0.035);
    arrow.scale.setScalar(z);
    arrow.position.set(goal.x, gy(goal.x, goal.z) + goal.tall + z * (0.9 + Math.sin(t * 5) * 0.25), goal.z);
    arrow.rotation.y = t * 2;
  }
  // tanks and shells
  let n = 0;
  for (const k of core.tanks) {
    if (k.st === 2 || n >= 240) continue;
    O.scale.setScalar(1);
    O.position.set(k.x, gy(k.x, k.z) + k.y, k.z);
    O.rotation.set(k.rx || 0, k.rot, k.rz || 0);
    O.updateMatrix();
    tankB.setMatrixAt(n, O.matrix);
    O.rotation.y = k.tur;
    O.updateMatrix();
    tankT.setMatrixAt(n++, O.matrix);
  }
  tankB.count = tankT.count = n;
  tankB.instanceMatrix.needsUpdate = tankT.instanceMatrix.needsUpdate = true;
  n = 0;
  for (const b of core.shells) {
    if (n >= 120) break;
    const sy = b.y + gy(b.x, b.z);
    O.position.set(b.x, sy, b.z);
    O.rotation.set(0, 0, 0);
    O.scale.setScalar(0.35 + H * 0.009);
    O.updateMatrix();
    shellM.setMatrixAt(n++, O.matrix);
    if (rnd() < 0.3) puff(b.x, sy, b.z, 0, 0, 0, 0.5 + H * 0.015, 0.4, 0x8a8580, 0.5);
  }
  shellM.count = n;
  shellM.instanceMatrix.needsUpdate = true;
  grass.visible = H < 7;
  flushGround();
  // camera
  shake = Math.max(0, shake - wall * 1.9);
  land = Math.max(0, land - wall * 3);
  kick = Math.max(0, kick - wall * 6);
  const j = () => (rnd() - 0.5) * shake * shake * 0.09,
    base = gy(p.x, p.z),
    sq = charge * 0.22 + Math.sin(land * Math.PI) * 0.2;
  cam.position.set(p.x, base + p.y + H * (0.93 - sq) + Math.abs(Math.sin(bob)) * H * 0.025, p.z);
  cam.rotation.set(clamp(pitch + j() - kick * 0.012, -1.55, 1.55), yaw + j(), j() + Math.sin(bob) * 0.004);
  const fov =
    78 + (p.air ? (9 * (p.boost - 1)) / 1.6 : 0) + (slow > 0.1 ? 8 : 0) - charge * 5 + (core.sprinting ? 9 : 0);
  cam.fov += (fov - cam.fov) * Math.min(1, wall * 8);
  cam.near = H * 0.035;
  cam.far = 7000 * Math.max(1, H / 400);
  cam.updateProjectionMatrix();
  // The hands scale with you, so they always look like your own.
  uH.value = H;
  hands.scale.setScalar(H);
  lift += ((picking ? 1 : 0) - lift) * Math.min(1, wall * 9);
  fists.forEach((m, i) => {
    sw[i] = Math.min(1, sw[i] + dt / 0.24);
    const u = Math.sin(Math.sqrt(sw[i]) * Math.PI),
      b = Math.sin(bob + i * Math.PI) * 0.025,
      a = p.air ? (p.dive ? -0.16 : 0.16) : 0;
    m.a = (m.a || 0) + (a - (m.a || 0)) * Math.min(1, dt * 10);
    m.position.set(
      m.sd * (0.25 - u * 0.17),
      -0.23 + b + u * 0.12 + lift * 0.075 * (1 - u) + m.a - charge * 0.1 - Math.sin(land * Math.PI) * 0.12,
      -0.42 - u * 0.36 * (1 + 0.9 * core.pw.arms) + charge * 0.08,
    );
    m.rotation.set(0.25 - u * 0.2 - m.a, m.sd * (0.15 + u * 0.2), -m.sd * u * 0.5);
  });
  hands.visible = playing;
  // shadow box grows with you, in steps so shadows do not crawl
  const ext = clamp(1.3 ** Math.ceil(Math.log(H * 13) / Math.log(1.3)), 12, 700),
    sc = sun.shadow.camera;
  if (sc.right !== ext) {
    sc.left = sc.bottom = -ext;
    sc.right = sc.top = ext;
    sc.near = 1;
    sc.far = ext * 5;
    sun.shadow.normalBias = ext * 0.0016;
    sc.updateProjectionMatrix();
  }
  const snap = ext / 16;
  sun.target.position.set(Math.round(p.x / snap) * snap, 0, Math.round(p.z / snap) * snap);
  sun.position
    .copy(sunDir)
    .multiplyScalar(ext * 2.5)
    .add(sun.target.position);
  // far above the town everything has to reach further
  const far = Math.max(1, H / 400);
  sky.position.set(p.x, cam.position.y, p.z);
  sky.scale.setScalar(6000 * far);
  scene.fog.near = 250 * far;
  scene.fog.far = 3600 * far;
  if (playing && (saveT += wall) > 5) {
    saveT = 0;
    keep();
  }
  if (playing) hud(wall);
  if (playing && !picking && core.owed > 0 && (pickT -= wall) <= 0) showPick();
}
let hudT = 0,
  ns = 1;
const how = (n) => (n === 1 ? '1 punch' : n + ' punches'),
  cap = (m) => fmt(m).replace('.0 kg', ' kg').replace('.00 t', ' t').replace('.0 t', ' t');
let showNow = true,
  lastNow = '';
function nowList() {
  // the biggest easy things, then the next ones up
  const T = core.T,
    h = core.S,
    i = T.findLastIndex((q) => punchesFor(q.s, h) <= 2),
    from = Math.max(0, Math.min(i - 1, T.length - 5)),
    nx = core.stages[core.stage];
  let html = '<b>Smash now</b>',
    locked = false;
  T.slice(from, from + 5).forEach((q, k) => {
    const n = punchesFor(q.s, h);
    if (n === Infinity && !locked) {
      locked = true;
      html += '<b style="margin-top:10px">Too big for now</b>';
    }
    html += `<div class="${n === Infinity ? 'no' : from + k === i ? 'best' : ''}"><span>${q.name}</span><span>${n === Infinity ? 'at ' + cap(weightFor(q.s, core.lv.tough)) : how(n)}</span></div>`;
  });
  html += nx
    ? `<p>At ${nx[1]}: ${nx[2].replace(' now ', ' ')}</p>`
    : core.done
      ? ''
      : '<p>Goal: ' + tonnes(core.goal) + '</p>';
  const pw = owned();
  if (pw.length)
    html +=
      '<p><b>Skills</b>' +
      (pw.length > 4
        ? pw.length + ' skills. ' + (touch.on ? 'Tap Skills' : 'Press K') + ' to see them'
        : pw.join(', ')) +
      '</p>';
  if (html !== lastNow) $('now').innerHTML = lastNow = html;
  $('now').hidden = !showNow;
}
const owned = () =>
  POWERS.filter((q) => core.pw[q.id]).map((q) => q.name + (core.pw[q.id] > 1 ? ' ' + core.pw[q.id] : ''));
// ---------- picking a skill: the cards come up while the game goes on ----------
let pickT = 0,
  pickAt = 0,
  picking = false, // the cards are up, and 1 2 3 choose
  lift = 0; // the fists move up from behind the cards
const more = () => ($('pm').textContent = core.owed > 1 ? core.owed - 1 + ' more' : '');
function showPick() {
  picking = true;
  pickAt = performance.now();
  $('live').innerHTML = core
    .deal()
    .map((id, i) => {
      const q = POWERS.find((q) => q.id === id),
        n = core.pw[id];
      return `<button type="button" tabindex="-1" data-i="${i}"><kbd>${i + 1}</kbd><b>${q.name}</b><i>${n ? 'Level ' + n + ' to ' + (n + 1) : 'New'}</i><span>${q.d(n + 1)}</span></button>`;
    })
    .join('');
  more();
  $('picks').className = 'up';
  $('hud').classList.add('picking');
}
function hidePick() {
  picking = false;
  $('picks').className = '';
  $('hud').classList.remove('picking');
}
function take(i) {
  if (!picking || !playing || performance.now() - pickAt < 350 || !core.take(core.offer?.[i])) return;
  picking = false;
  pickT = 0.4;
  $('live').children[i].className = 'got';
  $('picks').className = 'out';
  if (!core.owed) $('hud').classList.remove('picking');
  keep();
  sfx.drop();
}
{
  // Never focused, or Space would press the card. A finger counts by itself, because phones send no click while another one is on the stick
  const box = $('live');
  let down = null;
  box.onmousedown = (e) => e.preventDefault();
  box.addEventListener('touchstart', (e) => e.cancelable && e.preventDefault(), { passive: false });
  box.onclick = (e) => {
    const b = e.target.closest('button');
    if (b) take(+b.dataset.i);
  };
  box.onpointerdown = (e) => {
    if (e.pointerType !== 'mouse')
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, b: e.target.closest('button') };
  };
  box.onpointerup = (e) => {
    if (down?.id !== e.pointerId) return;
    if (down.b?.isConnected && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 24) take(+down.b.dataset.i);
    down = null;
  };
}
function choose(id) {
  if ($('pick3').hidden || performance.now() - pickAt < 350 || !takeRaise(prog, id)) return;
  sfx.found();
  raiseDone();
}
// ---------- skill tree and settings: opened from the game, the menu or the pick screen, and "Back" returns there ----------
let backTo = null;
function overlay(id) {
  backTo = playing ? 'game' : null;
  if (playing) {
    playing = false;
    keys.clear();
    charge = 0;
    $('hud').hidden = true;
    document.exitPointerLock?.();
    snd.hush(true);
  }
  $(id).hidden = false;
  $({ tree: 'tb', set: 'sb', pres: 'prno' }[id]).focus({ preventScroll: true });
  $(id).firstElementChild.scrollTop = 0;
}
function closeOverlay() {
  B.close();
  const was = !$('tree').hidden || !$('set').hidden || !$('pres').hidden;
  $('tree').hidden = $('set').hidden = $('pres').hidden = true;
  if (backTo === 'game') {
    backTo = null;
    begin();
  }
  return was;
}
function showTree() {
  const got = Object.values(core.pw).reduce((a, b) => a + b, 0);
  $('tt').textContent =
    `You have ${got} of ${SKILL_LEVELS + raised(prog.over)} skill levels. They stay with you on every map and in every new run. At every 10x you choose one of three, and a skill opens the one below it.${raised(prog.over) ? ' Prestige raised the max of the gold ones.' : ''}`;
  $('tg').innerHTML = [...new Set(POWERS.map((q) => q.branch))]
    .map(
      (br) =>
        `<div class="br"><h3>${br}</h3>` +
        POWERS.filter((q) => q.branch === br)
          .map((q) => {
            const n = core.pw[q.id],
              ok = core.open(q),
              max = maxOf(q, prog.over),
              nx = n < max;
            return `<div class="nd ${n ? 'own' : ok ? 'can' : 'lock'}${max > q.max ? ' up' : ''}"><b>${q.name}</b><i>${n ? 'Level ' + n + ' of ' + max : ok ? 'Can be offered' : 'Needs ' + POWERS.find((k) => k.id === q.req).name}</i>${q.d(Math.max(1, n))}${n && nx ? '<br><br>Next: ' + q.d(n + 1) : ''}</div>`;
          })
          .join('') +
        '</div>',
    )
    .join('');
  $('tr').textContent = 'Forget all skills';
  $('tr').hidden = !got || !$('pick3').hidden;
  if ($('tree').hidden) overlay('tree');
}
const opt = { sound: 'rock', mouse: 100 };
try {
  Object.assign(opt, JSON.parse(localStorage.getItem('giant-settings') || '{}'));
} catch {
  /* defaults */
}
if (!snd.PUNCH[opt.sound]) opt.sound = 'rock';
function applyOpt() {
  snd.setTheme(opt.sound);
  $('mou').value = opt.mouse;
  $('mou').nextSibling.textContent = opt.mouse + '%';
  document.querySelectorAll('[data-snd]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.snd === opt.sound));
  try {
    localStorage.setItem('giant-settings', JSON.stringify(opt));
  } catch {
    /* fine */
  }
}
const tryPunch = () => {
  snd.start();
  snd.hush(false);
  sfx.swing(big());
  setTimeout(() => sfx.hit(big()), 110);
};
$('snds').innerHTML = Object.entries(snd.PUNCH)
  .map(([id, q]) => `<button data-snd="${id}"><b>${q.name}</b>${q.about}</button>`)
  .join('');
document.querySelectorAll('[data-snd]').forEach(
  (b) =>
    (b.onclick = () => {
      opt.sound = b.dataset.snd;
      applyOpt();
      tryPunch();
    }),
);
volume({
  game: 'giant',
  old: opt.volume === 100 ? undefined : opt.volume, // 100 was the old default
  el: $('volume'),
  apply: snd.setVolume,
  test: tryPunch,
});
$('mou').oninput = () => {
  opt.mouse = +$('mou').value;
  applyOpt();
};
$('tb').onclick = $('sb').onclick = closeOverlay;
$('tr').onclick = () => {
  if ($('tr').textContent === 'Forget all skills') {
    $('tr').textContent = 'Sure? This cannot be undone';
    return;
  }
  POWERS.forEach((q) => (prog.skills[q.id] = 0));
  core.offer = null;
  keep();
  showTree();
};
$('mall').onclick = () => {
  location.href = 'index.html';
};
document.querySelector('[data-tickets]').onclick = () => (location.href = 'tickets.html');
$('mset').onclick = () => overlay('set');
$('mtree').onclick = $('pt').onclick = showTree;
leaderboard({
  game: 'giant',
  title: 'Nyrkki Incremental',
  buttons: [$('mscore')],
  calm: () => !$('menu').hidden && $('tree').hidden && $('set').hidden && $('pres').hidden,
  best: () => score(prog),
});
function guide() {
  playing = false;
  keys.clear();
  charge = 0;
  const h = core.H;
  $('gt').textContent =
    `${MAPS[mapId].name}, level ${core.level}${core.prestige ? ', prestige ' + core.prestige : ''}. Goal: ${tonnes(core.goal)}. You weigh ${fmt(core.M)} and stand ${h < 10 ? h.toFixed(1) : Math.round(h)} m tall.`;
  $('gl').innerHTML =
    core.T.map((q) => {
      const n = punchesFor(q.s, core.S),
        w = q.s < core.S * 0.34;
      return `<div class="${n === Infinity ? 'no' : n <= 2 ? 'ok' : 'mid'}">${q.name}<span>${w ? 'just walk into it' : n === Infinity ? 'from ' + cap(weightFor(q.s, core.lv.tough)) : how(n)}</span></div>`;
    }).join('') +
    (core.peak >= core.lv.tankAt
      ? '<div class="ok">Tank<span>gives ' + +(core.lv.snack * 100).toFixed(1) + '% of your weight</span></div>'
      : '<div class="no">Tanks<span>arrive at ' + cap(core.lv.tankAt) + '</span></div>');
  $('gp').innerHTML =
    '<b>Your skills:</b> ' +
    (POWERS.filter((q) => core.pw[q.id])
      .map((q) => q.name + ' ' + core.pw[q.id] + ' (' + q.d(core.pw[q.id]).toLowerCase() + ')')
      .join(', ') || 'none yet') +
    '.';
  $('guide').hidden = false;
  $('hud').hidden = true;
  document.exitPointerLock?.();
  snd.hush(true);
  $('gb').focus();
}
function hud(dt) {
  const h = $('hurt');
  h.style.opacity = Math.max(0, h.style.opacity - dt * 2.2);
  const text = fmt(shown),
    lg = Math.min(8, Math.log10(shown / START)),
    fs = (46 + lg * 9) * Math.min(1, 10 / text.length); // long numbers stay on a phone
  ns += ((core.M > shown * 1.015 ? 1.1 : 1) - ns) * Math.min(1, dt * 14);
  $('num').style.fontSize = fs + 'px';
  $('num').style.transform = `scale(${ns})`;
  $('num').textContent = text;
  $('bar').style.top = fs + 22 + 'px';
  $('sub').style.top = fs + 34 + 'px';
  $('bar').firstChild.style.width = (Math.log10(shown) % 1) * 100 + '%';
  $('chg').hidden = !charge;
  $('chg').firstChild.style.width = charge * 100 + '%';
  $('sta').hidden = core.energy >= 1;
  $('sta').firstChild.style.width = core.energy * 100 + '%';
  $('sta').classList.toggle('tired', core.tired);
  if ((hudT -= dt) > 0) return;
  hudT = 0.1;
  hintT -= 0.1;
  $('sub').textContent = `${H < 10 ? H.toFixed(1) : Math.round(H)} m tall`;
  $('pb').hidden = !core.prestige;
  $('pb').lastChild.textContent = core.prestige;
  $('time').lastChild.textContent = 'Level ' + core.level + '   ' + clock(core.t);
  $('combo').textContent = core.combo > 4 ? core.combo + ' in a row' : '';
  const o = core.target(-Math.sin(yaw), -Math.cos(yaw));
  $('tag').textContent = !o
    ? ''
    : (o.tank ? 'Tank' : core.T[o.ti].name) +
      (o.s > core.S * 3.2
        ? ': too big for you'
        : ((q) => (q > 1 ? `: ${q} punches` : ''))(Math.ceil(o.hp / (core.S * 0.62))));
  const d = core.drive;
  let hd = '';
  if (d && !d.got) {
    const dx = d.x - core.p.x,
      dz = d.z - core.p.z,
      a = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - yaw), Math.cos(Math.atan2(-dx, -dz) - yaw));
    hd =
      'A hard drive fell out! Walk into the golden light, ' +
      Math.max(1, Math.round(Math.hypot(dx, dz))) +
      ' m ' +
      (Math.abs(a) < 0.6 ? 'ahead' : Math.abs(a) > 2.4 ? 'behind you' : a > 0 ? 'to your left' : 'to your right');
  }
  nowList();
  {
    const w = $('way');
    w.hidden = !arrow.visible;
    if (arrow.visible) {
      const dx = goal.x - core.p.x,
        dz = goal.z - core.p.z,
        a = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - yaw), Math.cos(Math.atan2(-dx, -dz) - yaw)),
        m = Math.max(0, Math.round(Math.hypot(dx, dz) - goal.rad));
      cam.updateMatrixWorld();
      look.copy(arrow.position).project(cam);
      const seen = Math.abs(a) < 1.3 && Math.abs(look.x) < 0.92 && Math.abs(look.y) < 0.9;
      w.hidden = seen;
      if (!seen) {
        const left = a > 0;
        w.style.left = left ? '110px' : 'calc(100% - 110px)';
        w.style.top = '58%';
        w.textContent = (left ? '\u25c0 ' : '') + core.T[goal.ti].name + ' ' + m + ' m' + (left ? '' : ' \u25b6');
      }
    }
  }
  $('hint').textContent = hd
    ? hd
    : hintT > 0
      ? 'Tanks knock pieces off you. Keep moving, and jump on them'
      : core.smashed < 4
        ? `Turn until you see the orange arrow, walk there and hold ${B.name(0)}`
        : core.M < 60 && core.smashed < 40
          ? `Hold ${B.name(1)}, then let go to jump. The landing smashes everything around you`
          : core.M >= HEAVIEST
            ? 'Nothing gets heavier than this. You win at everything'
            : '';
}
// ---------- input ----------
function lock() {
  if (touch.on) return;
  try {
    canvas.requestPointerLock()?.catch?.(() => {});
  } catch {
    /* playable without lock: drag to look */
  }
}
function menu(a, b) {
  playing = false;
  keys.clear();
  charge = 0;
  $('mt').textContent = a;
  $('mp').textContent = b;
  $('go').hidden = false;
  $('go').className = core.done ? 'b' : '';
  $('next').hidden = !core.done;
  $('next').textContent = 'Play level ' + (core.level + 1);
  $('pick').textContent = 'Or change map. Your skills come with you';
  keep();
  times();
  $('menu').hidden = false;
  $('hud').hidden = true;
  document.exitPointerLock?.();
  snd.hush(true);
}
const live = (id) => (prog.runs[id] && !prog.runs[id].done ? prog.runs[id] : null),
  pct = (q) => +(q * 100).toPrecision(2) + '%'; // live = an unfinished run waiting on that map
const times = () => {
  for (const id in MAPS) {
    const L = prog.sel[id],
      r = live(id),
      v = prog.best[id][L],
      w = prog.now[id][L],
      I = levelInfo(id, L, prog.prestige),
      b = document.querySelector(`[data-map=${id}]`),
      lv = document.querySelector(`[data-lv=${id}]`),
      nw = document.querySelector(`[data-new=${id}]`);
    b.querySelector('.run').textContent = r ? `Continue level ${r.level || 1} at ${fmt(r.M)}` : 'Start level ' + L;
    b.querySelector('.best').textContent = v
      ? `Best on level ${L}: ${clock(v)}${w && prog.prestige && w > v ? `. This prestige ${clock(w)}` : ''}`
      : '';
    b.querySelector('.best').hidden = !v;
    lv.children[1].innerHTML = `<strong>Level ${L}</strong>Goal: ${tonnes(I.goal)}<br>Hard drive: ${pct(I.drop)} per smash${L === prog.top[id] ? `<br>Finish it to open level ${L + 1}` : ''}`;
    lv.children[0].disabled = L <= 1;
    lv.children[2].disabled = L >= prog.top[id];
    nw.hidden = !r;
    nw.textContent = (r && (r.level || 1) === L ? 'Start over on level ' : 'Start level ') + L;
    nw.dataset.sure = '';
  }
  const n = drives.city + drives.desert;
  $('badge').hidden = !prog.prestige;
  $('badge').children[1].innerHTML = `<b>Prestige ${prog.prestige}</b> You grow ${bonus()} faster`;
  $('badge').querySelector('text').textContent = prog.prestige;
  $('offer').hidden = !canPrestige(prog);
  $('presb').textContent = 'Prestige ' + (prog.prestige + 1);
  $('hd').textContent = n
    ? `Lost Bitcoin hard drives found: ${n} (City ${drives.city}, Desert ${drives.desert})`
    : 'Somewhere in here is a lost Bitcoin hard drive. Anything you smash could hold it.';
};
const fresh = (id) => {
  if (id !== mapId) keep();
  delete prog.runs[id];
  reset(id, prog.sel[id]);
  keep();
  begin();
};
document.querySelectorAll('[data-d]').forEach(
  (b) =>
    (b.onclick = () => {
      const id = b.parentNode.dataset.lv;
      prog.sel[id] = clamp(prog.sel[id] + +b.dataset.d, 1, prog.top[id]);
      times();
    }),
);
function begin() {
  snd.start();
  snd.hush(false);
  $('menu').hidden = true;
  $('hud').hidden = false;
  if (picking) {
    // back from a menu: the same cards come up again
    hidePick();
    pickT = 0.4;
  }
  playing = true;
  lock();
}
$('go').onclick = begin;
document.querySelectorAll('[data-map]').forEach(
  (b) =>
    (b.onclick = () => {
      const id = b.dataset.map;
      if (!live(id)) return fresh(id);
      if (id !== mapId) {
        keep();
        reset(id);
      }
      begin();
    }),
);
document.querySelectorAll('[data-new]').forEach(
  (b) =>
    (b.onclick = () => {
      if (!b.dataset.sure) {
        b.dataset.sure = 1;
        b.textContent = 'Sure? Your skills stay';
        return;
      }
      fresh(b.dataset.new);
    }),
);
$('next').onclick = () => {
  prog.sel[mapId] = Math.min(prog.top[mapId], core.level + 1);
  fresh(mapId);
};
const pause = () => {
  if (playing) menu('Paused', `You weigh ${fmt(core.M)}.`);
};
document.addEventListener('pointerlockchange', () => {
  const w = locked;
  locked = document.pointerLockElement === canvas;
  if (w && !locked && playing) pause();
});
addEventListener('mousemove', (e) => {
  if (!playing || (!locked && !e.buttons)) return;
  const ms = (0.0022 * opt.mouse) / 100;
  yaw -= clamp(e.movementX, -200, 200) * ms;
  pitch = clamp(pitch - clamp(e.movementY, -200, 200) * ms, -1.5, 1.5);
});
graphics({ game: 'giant', el: $('graphics'), button: 'b', renderer: R, sun, scene, sky, size });
music({ game: 'giant', track: 'drums', el: $('music'), button: 'b' });
const B = new Binds({
  store: 'giant-buttons',
  actions: ['Punch', 'Jump', 'Sprint'],
  def: ['Mouse0', 'Space', 'ShiftLeft'],
  keys,
  list: $('binds'),
  note: $('bnote'),
  reset: $('breset'),
  button: 'b',
});
touchControls({
  canvas,
  playing: () => playing,
  look(dx, dy) {
    const v = (0.0055 * opt.mouse) / 100;
    yaw -= dx * v;
    pitch = clamp(pitch - dy * v, -1.5, 1.5);
  },
  buttons: [
    { name: 'Punch', code: 'Digit1' },
    { name: 'Jump', code: 'Digit2' },
  ],
  run: 'Digit3',
  menu: [
    { name: 'Menu', code: 'Escape' },
    { name: 'Guide', code: 'Tab' },
    { name: 'Skills', code: 'KeyK' },
  ],
  menuAt: 'top:12px;right:14px',
  changed: () => B.draw(),
});
function press(c) {
  if (B.of(c) === 1 && core.p.air) {
    core.jump(0.75);
    return;
  }
  keys.add(c);
}
function release(c) {
  keys.delete(c);
  if (B.of(c) === 1 && !B.on(1) && playing && charge > 0) {
    if (!core.p.air) core.jump(charge);
    charge = 0;
  }
}
canvas.addEventListener('mousedown', (e) => {
  if (!playing) return;
  if (!locked) lock();
  if (e.button === 1) e.preventDefault();
  press('Mouse' + e.button);
});
addEventListener('mouseup', (e) => release('Mouse' + e.button));
addEventListener('blur', () => {
  keys.clear();
  charge = 0;
});
addEventListener('contextmenu', (e) => e.preventDefault());
$('gb').onclick = () => {
  $('guide').hidden = true;
  begin();
};
addEventListener('keydown', (e) => {
  if (fall) return;
  if (!$('tree').hidden || !$('set').hidden || !$('pres').hidden) {
    if (e.code === 'Escape' || (e.code === 'KeyK' && !$('tree').hidden)) {
      e.preventDefault();
      if (!e.repeat) closeOverlay();
    }
    return;
  }
  if (e.code === 'KeyK' && !e.repeat && !e.ctrlKey && $('guide').hidden && (playing || !$('pick3').hidden))
    return showTree();
  if (!$('pick3').hidden) {
    const i = ['1', '2', '3'].indexOf(e.key);
    if (i >= 0 && !e.repeat) choose(prog.raise[i]);
    return;
  }
  if (e.code === 'Tab' && !e.repeat && (playing || !$('guide').hidden)) {
    e.preventDefault();
    if (playing) guide();
    else $('gb').click();
    return;
  }
  if (!playing || e.ctrlKey || e.metaKey) return;
  // the round buttons on a phone send the same codes, but those are not real key presses
  const card = picking && e.isTrusted ? /^(?:Digit|Numpad)([123])$/.exec(e.code) : null;
  if (card) {
    e.preventDefault();
    if (!e.repeat) take(card[1] - 1);
    return;
  }
  if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape' && !locked) return pause();
  if (e.repeat) return;
  if (e.code === 'KeyM') muteMusic(snd.toggle());
  if (e.code === 'KeyH') showNow = !showNow;
  press(same(e.code));
});
addEventListener('keyup', (e) => release(same(e.code)));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    keep();
  }
});
addEventListener('pagehide', keep);
reset(prog.last);
times();
applyOpt();
if (raisesOwed(prog.prestige, prog.over) > 0) showRaise(); // closed the page before choosing
let last = performance.now();
(function frame(now = last) {
  const dt = clamp((now - last) / 1000, 0.001, 0.05);
  last = now;
  step(dt);
  R.render(scene, cam);
  requestAnimationFrame(frame);
})();
window.__giant = {
  musicState,
  volumeState,
  get core() {
    return core;
  },
  prog,
  step,
  keys,
  R,
  scene,
  cam,
  press: (v) => (v ? keys.add('Digit1') : keys.delete('Digit1')),
  B,
  face: (y, p) => {
    yaw = y;
    pitch = p;
  },
  setMass: (m) => {
    core.M = core.peak = m;
    H = core.H;
    shown = m;
    core.stage = core.stages.filter((s) => m >= s[0]).length;
    buildFists(core.stage);
  },
}; // for testing
