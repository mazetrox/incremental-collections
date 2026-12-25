import * as THREE from 'three';
import { startLevel } from './graphics.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { N, CELL, HALF, MATS, HOPPER, DOCK, noise } from './sim.js';

const C = new THREE.Color(), C2 = new THREE.Color();
const clamp01 = v => Math.max(0, Math.min(1, v));
export const matColor = MATS.map(m => new THREE.Color().setRGB(...m.color, THREE.SRGBColorSpace));

// Merge coloured primitives: [geometry, colour, x, y, z, rx, ry, rz]
export function merged(parts) {
  return mergeGeometries(parts.map(([g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]) => {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    C.set(c);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) C.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  }));
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, s = 10) => new THREE.CylinderGeometry(a, b, h, s);
export const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .25 });
const mesh = (parts, m = paint) => { const o = new THREE.Mesh(merged(parts), m); o.castShadow = o.receiveShadow = true; return o; };

// Tileable fractal noise used for rock grain
function detailTexture() {
  const S = 512, a = new Uint8Array(S * S * 4), v = new Float32Array(S * S);
  let amp = .5;
  for (const p of [8, 19, 43, 101, 211]) {
    const lat = new Float32Array(p * p).map(() => Math.random());
    for (let y = 0; y < S; y++) {
      const w = y / S * p, j = w | 0, j1 = (j + 1) % p; let t = w - j; t = t * t * (3 - 2 * t);
      for (let x = 0; x < S; x++) {
        const u = x / S * p, i = u | 0, i1 = (i + 1) % p; let s = u - i; s = s * s * (3 - 2 * s);
        v[y * S + x] += amp * ((lat[j * p + i] * (1 - s) + lat[j * p + i1] * s) * (1 - t) + (lat[j1 * p + i] * (1 - s) + lat[j1 * p + i1] * s) * t);
      }
    }
    amp *= .62;
  }
  for (let k = 0; k < v.length; k++) { a[k * 4] = a[k * 4 + 1] = a[k * 4 + 2] = Math.min(255, v[k] / 1.2 * 255); a[k * 4 + 3] = 255; }
  const t = new THREE.DataTexture(a, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

function rockMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), tex = detailTexture();
  m.onBeforeCompile = s => {
    s.uniforms.grain = { value: tex };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz; vWN=objectNormal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWP; varying vec3 vWN; uniform sampler2D grain; float hh;
float triP(vec3 p,float k){ vec3 w=pow(abs(normalize(vWN+vec3(0.,1e-5,0.))),vec3(4.)); w/=w.x+w.y+w.z; return texture2D(grain,p.zy*k).r*w.x+texture2D(grain,p.xz*k).r*w.y+texture2D(grain,p.xy*k).r*w.z; }
float tri(float k){ vec3 w=pow(abs(normalize(vWN)),vec3(4.)); w/=w.x+w.y+w.z; return texture2D(grain,vWP.zy*k).r*w.x+texture2D(grain,vWP.xz*k).r*w.y+texture2D(grain,vWP.xy*k).r*w.z; }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nhh=tri(.31)*.65+tri(.06)*.35; diffuseColor.rgb*=mix(.35,1.65,smoothstep(.2,.8,hh));')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifndef PLAIN
{ float fade=1.-smoothstep(20.,70.,length(vViewPosition)); if(fade>0.){ vec3 n0=normalize(vWN+vec3(0.,1e-5,0.)); const float e=.03; float c0=triP(vWP,.31);
vec3 g=vec3(triP(vWP+vec3(e,0.,0.),.31),triP(vWP+vec3(0.,e,0.),.31),triP(vWP+vec3(0.,0.,e),.31))-c0; g=g/e*.13*fade; g-=n0*dot(g,n0); normal=normalize(normal-mat3(viewMatrix)*g); } }
#endif`);
  }; m.userData.plain = true;
  return m;
}

export class World {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: startLevel('mountain') !== 'low', powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.shadowMap.enabled = true;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .62;
    const sc = this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(72, 1, .05, 3000); sc.add(this.cam);
    sc.fog = new THREE.Fog(0xb9c6d2, 90, 950);
    const sun = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(58), THREE.MathUtils.degToRad(55));
    const sky = new Sky(); sky.scale.setScalar(2500);
    const u = sky.material.uniforms;
    u.turbidity.value = 5; u.rayleigh.value = 1.3; u.mieCoefficient.value = .004; u.mieDirectionalG.value = .8; u.sunPosition.value.copy(sun);
    sc.add(sky); this.sky = sky;
    const l = this.sun = new THREE.DirectionalLight(0xffe6c4, 4.2);
    l.position.copy(sun).multiplyScalar(120); l.castShadow = true; l.shadow.mapSize.set(2048, 2048);
    const c = l.shadow.camera; c.left = c.bottom = -62; c.right = c.top = 62; c.near = 10; c.far = 260;
    l.shadow.bias = -.0004; l.shadow.normalBias = .12; sc.add(l);
    sc.add(new THREE.HemisphereLight(0xc4d8f0, 0x6b5a45, 1.9));
    this.rock = rockMaterial();
    this.terrain(); this.land(); this.yard(); this.fx(); this.extras();
    addEventListener('resize', () => this.size()); this.size();
  }
  size() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  terrain() {
    const g = this.tg = new THREE.BufferGeometry(), p = new Float32Array(N * N * 3), ix = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * N + i; p[a * 3] = i * CELL - HALF; p[a * 3 + 2] = j * CELL - HALF;
      if (i < N - 1 && j < N - 1) ix.push(a, a + N, a + 1, a + 1, a + N, a + N + 1);
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.length), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.length), 3));
    g.setIndex(ix);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 70);
    const m = new THREE.Mesh(g, this.rock); m.castShadow = m.receiveShadow = true; m.userData.grid = N; this.scene.add(m);
  }
  updateTerrain(sim) {
    if (!sim.anyDirty) return;
    sim.anyDirty = false;
    const { position: P, normal: Q, color: K } = this.tg.attributes, h = sim.h, D = sim.dirty;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      if (!(D[k] || (i && D[k - 1]) || (i < N - 1 && D[k + 1]) || (j && D[k - N]) || (j < N - 1 && D[k + N]))) continue;
      P.array[k * 3 + 1] = h[k];
      const l = h[i ? k - 1 : k], r = h[i < N - 1 ? k + 1 : k], a = h[j ? k - N : k], b = h[j < N - 1 ? k + N : k];
      const nx = l - r, nz = a - b, m = Math.hypot(nx, 2 * CELL, nz);
      Q.array[k * 3] = nx / m; Q.array[k * 3 + 1] = 2 * CELL / m; Q.array[k * 3 + 2] = nz / m;
      if (h[k] < .03) C.set(0x85745a);
      else if (sim.orig[k] - h[k] < .05 && sim.orig[k] > .3) C.set(0x59683a).lerp(matColor[0], Math.min(1, sim.n2[k] * .8 + (m > 1.25 ? .3 : 0)));
      else C.copy(matColor[sim.mat(k, h[k])]);
      C.toArray(K.array, k * 3);
    }
    D.fill(0); P.needsUpdate = Q.needsUpdate = K.needsUpdate = true;
  }
  landH(x, z) {
    const r = Math.hypot(x, z), a = clamp01((r - 75) / 130), f = clamp01((r - 330) / 450);
    return -.06 + a * a * noise(x * .012 + 50, z * .012 + 50) * 38 + f * f * (3 - 2 * f) * (90 + 330 * noise(x * .0045 + 9, z * .0045 + 3) + 80 * noise(x * .018, z * .018));
  }
  land() {
    const g = new THREE.PlaneGeometry(2200, 2200, 200, 200).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      // squeeze vertices towards the centre so nearby ground is finer
      let x = p.getX(i), z = p.getZ(i);
      const f = .25 + .75 * Math.max(Math.abs(x), Math.abs(z)) / 1100; x *= f; z *= f;
      const y = this.landH(x, z), r = Math.hypot(x, z); p.setXYZ(i, x, y, z);
      if (y > 210 + 60 * noise(x * .02, z * .02)) C.set(0xe8edf2);
      else if (y > 110) C.set(0x666a68);
      else C.set(0x85745a).lerp(C2.set(0x4d5f35), clamp01((r - 58 + noise(x * .1, z * .1) * 14) / 16));
      C.toArray(c, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.rock); m.receiveShadow = true; m.userData.grid = 201; this.scene.add(m);
    const tree = merged([
      [cyl(.18, .28, 2), 0x4a3728, 0, 1],
      [new THREE.ConeGeometry(2, 4, 7), 0x24401f, 0, 3.4],
      [new THREE.ConeGeometry(1.5, 3.4, 7), 0x2b4a24, 0, 5.4],
      [new THREE.ConeGeometry(.95, 2.8, 7), 0x33552a, 0, 7.4]]);
    const n = 1500, t = new THREE.InstancedMesh(tree, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }), n), o = new THREE.Object3D();
    for (let i = 0; i < n;) {
      const a = Math.random() * 6.283, r = 76 + Math.random() ** 1.6 * 300, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (noise(x * .03, z * .03) < .38) continue;
      o.position.set(x, this.landH(x, z) - .3, z); o.rotation.y = a * 9; o.scale.setScalar(.7 + Math.random() * .9); o.updateMatrix(); t.setMatrixAt(i++, o.matrix);
    }
    t.frustumCulled = false; t.userData.few = 450; this.scene.add(t);
  }
  yard() {
    const S = this.scene, Y = 0xd9a326, G = 0x3b4247;
    const add = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; S.add(o); return o; };
    // hopper
    add(mesh([
      [cyl(2.1, 1.2, 1.5, 4), Y, 0, 1.4, 0, 0, Math.PI / 4], [box(2.6, .02, 2.6), 0x111111, 0, 2.16],
      [box(.2, 1.4, .2), G, 1.2, .7, 1.2], [box(.2, 1.4, .2), G, -1.2, .7, 1.2],
      [box(.2, 1.4, .2), G, 1.2, .7, -1.2], [box(.2, 1.4, .2), G, -1.2, .7, -1.2]]), HOPPER.x, 0, HOPPER.z);
    // belt from hopper to stockpiles
    add(mesh([[box(1, .25, 15), G], [box(.8, .06, 15), 0x17191a, 0, .16]]), -.2, 2.2, 49).rotation.x = -.16;
    // site office
    add(mesh([
      [box(7, 2.8, 2.6), 0xb9bcb6, 0, 1.6], [box(7.3, .15, 3), G, 0, 3.1],
      [box(1, 2, .06), 0x3f5666, -2, 1.25, -1.32], [box(2.4, 1, .06), 0x20303a, 1, 1.9, -1.32]]), -17, 0, 50, -.35);
    // truck dock
    add(mesh([[box(7, .3, 5), 0x6e7173, 0, .1], [box(.3, .8, 5), Y, 3.4, .5], [box(.3, .8, 5), Y, -3.4, .5]]), DOCK.x, 0, DOCK.z);
    for (const [x, z] of [[-9, 47], [18, 48]]) add(mesh([[cyl(.09, .13, 9), G, 0, 4.5], [box(1.6, .4, .3), 0xe8e4d4, 0, 9]]), x, 0, z);
    const sign = document.createElement('canvas'); sign.width = 512; sign.height = 128;
    const x = sign.getContext('2d');
    x.fillStyle = '#e9e6da'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#20262a';
    x.font = '700 62px Bahnschrift, sans-serif'; x.textAlign = 'center'; x.fillText('CREW ONLY', 256, 86);
    const tx = new THREE.CanvasTexture(sign); tx.colorSpace = THREE.SRGBColorSpace;
    const signMat = new THREE.MeshStandardMaterial({ map: tx });
    for (const ry of [0, Math.PI]) add(new THREE.Mesh(new THREE.PlaneGeometry(2.6, .65), signMat), HOPPER.x, 2.7, HOPPER.z, ry);
    // stockpiles
    this.piles = MATS.map((_, i) => {
      const g = new THREE.ConeGeometry(1, .62, 26, 5), p = g.attributes.position, c = new Float32Array(p.count * 3);
      for (let k = 0; k < p.count; k++) {
        const s = 1 + (noise(p.getX(k) * 4 + i * 7, p.getZ(k) * 4) - .5) * .35;
        p.setX(k, p.getX(k) * s); p.setZ(k, p.getZ(k) * s); matColor[i].toArray(c, k * 3);
      }
      g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      const o = new THREE.Mesh(g, this.rock); o.castShadow = o.receiveShadow = true; o.scale.setScalar(.01); o.visible = false;
      return add(o, -20 + i * 8, 0, 61);
    });
    // conveyor upgrade
    this.belt = add(mesh([
      [box(1.4, .3, 36), G], [box(1.1, .06, 36), 0x17191a, 0, .18],
      ...[14, 4, -6, -16].map(z => [box(.2, 1.6, .2), G, 0, -.8, z])]), -7, 1.7, 26);
    this.belt.visible = false;
    this.rockSmall = new THREE.MeshStandardMaterial({ roughness: .9, flatShading: true });
    this.beltRocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.28), this.rockSmall, 40);
    this.beltRocks.frustumCulled = false; this.beltRocks.visible = false;
    for (let i = 0; i < 40; i++) this.beltRocks.setColorAt(i, matColor[[0, 1, 1, 2, 3, 4][i % 6]]);
    S.add(this.beltRocks);
  }
  fx() {
    this.bits = []; this.bn = 0; this.dn = 0; this.o = new THREE.Object3D(); this.sv = new THREE.Vector3();
    this.bm = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), this.rockSmall, 1200);
    this.bm.frustumCulled = false; this.bm.castShadow = true;
    for (let i = 0; i < 1200; i++) { this.bits.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0 }); this.bm.setColorAt(i, matColor[0]); }
    this.scene.add(this.bm);
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(190,172,145,.75)'); g.addColorStop(1, 'rgba(190,172,145,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.dust = Array.from({ length: 130 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
      s.visible = false; s.life = 0; s.v = new THREE.Vector3(); this.scene.add(s); return s;
    });
  }
  // boulders, fireballs, cracks, dynamite and the sparkles over hidden things
  extras() {
    const S = this.scene, g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = .82 + .36 * noise(p.getX(i) * 2.3 + 5, p.getY(i) * 2.3 + p.getZ(i) * 3.1); p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * q); } g.computeVertexNormals();
    this.rocks = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: .9, flatShading: true }), 48); this.rocks.frustumCulled = false; this.rocks.castShadow = this.rocks.receiveShadow = true; for (let i = 0; i < 48; i++) this.rocks.setColorAt(i, matColor[0]); this.rocks.count = 0; S.add(this.rocks); this.qa = new THREE.Quaternion(); this.ax = new THREE.Vector3();
    const tex = (stops, star) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([a, b]) => q.addColorStop(a, b)); x.fillStyle = q; if (!star) x.fillRect(0, 0, 128, 128); else { x.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 9 : i % 4 ? 30 : 62; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const fire = tex([[0, 'rgba(255,244,205,1)'], [.25, 'rgba(255,186,70,.95)'], [.6, 'rgba(240,90,20,.5)'], [1, 'rgba(120,30,5,0)']]), star = tex([[0, 'rgba(255,255,235,1)'], [1, 'rgba(255,205,70,.9)']], true);
    this.fires = Array.from({ length: 40 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fire, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; s.life = 0; s.v = new THREE.Vector3(); S.add(s); return s; }); this.fn = 0;
    this.stars = Array.from({ length: 24 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); s.visible = false; S.add(s); return s; });
    this.flash = new THREE.PointLight(0xffa040, 0, 0, 1.2); S.add(this.flash);
    const cg = this.cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(7 * 5 * 6 * 3), 3)); this.crackM = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0x0d0a08, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.crackM.frustumCulled = false; this.crackM.visible = false; S.add(this.crackM); this.cs = Array.from({ length: 7 }, (_, i) => Array.from({ length: 6 }, () => i * .9 + (Math.random() - .5) * .9));
    const sg = merged([[cyl(.05, .05, .3), 0xb3261e, 0, 0, 0], [cyl(.05, .05, .3), 0xb3261e, .09, 0, 0], [cyl(.05, .05, .3), 0xb3261e, .045, 0, .08], [box(.2, .05, .2), 0x222222, .045, 0, .03]]); this.sticks = new THREE.InstancedMesh(sg, paint, 60); this.sticks.count = 0; this.sticks.frustumCulled = false; this.sticks.castShadow = true; S.add(this.sticks);
  }
  boom(x, y, z, r, main) {
    for (let i = 0; i < (main ? 7 : 3); i++) { const s = this.fires[this.fn++ % 40], a = Math.random() * 6.283, w = r * (1 + Math.random() * 2); s.life = s.max = .35 + Math.random() * .4; s.position.set(x, y + r * .4, z); s.v.set(Math.cos(a) * w, r * (1 + Math.random() * 3), Math.sin(a) * w); s.size = r * (1.1 + Math.random() * 1.1); s.visible = true; }
    if (main) { this.flash.position.set(x, y + r + 2, z); this.flash.intensity = Math.min(500, 45 * r * r); }
  }
  drawCrack(sim) {
    const C = sim.crack, m = this.crackM; m.visible = C.v > .05; if (!m.visible) return; const P = this.cg.attributes.position, R = (.5 + C.v) * (.8 + sim.size(sim.chunkT) * .9), w = .05 + R * .035; let n = 0;
    for (const ray of this.cs) { let x = C.x, z = C.z; for (let k = 0; k < 5; k++) { const a = ray[k], L = R / 5, X = x + Math.cos(a) * L, Z = z + Math.sin(a) * L, w0 = w * (1 - k / 5), w1 = w * (1 - (k + 1) / 5), px = -Math.sin(a), pz = Math.cos(a), v = (q, r) => P.setXYZ(n++, q, sim.height(q, r) + .05, r); v(x + px * w0, z + pz * w0); v(x - px * w0, z - pz * w0); v(X + px * w1, Z + pz * w1); v(X + px * w1, Z + pz * w1); v(x - px * w0, z - pz * w0); v(X - px * w1, Z - pz * w1); x = X; z = Z; } }
    P.needsUpdate = true;
  }
  drawExtras(dt, sim, t) {
    const o = this.o; sim.chunks.slice(0, 48).forEach((c, i) => {
      const v = Math.hypot(c.vx, c.vz) || 1; this.ax.set(c.vz / v, 0, -c.vx / v); this.qa.setFromAxisAngle(this.ax, c.age * 2.2 * Math.min(1, v) + c.roll); o.position.set(c.x, c.y, c.z); o.quaternion.copy(this.qa); o.scale.setScalar(c.r * 1.12 * (c.rest > 4 ? 1 - (c.rest - 4) * .15 : 1)); o.updateMatrix(); this.rocks.setMatrixAt(i, o.matrix); let b = 0; c.m.forEach((q, k) => { if (q > c.m[b]) b = k; }); this.rocks.setColorAt(i, C.copy(matColor[b]).multiplyScalar(c.gold ? 1.5 : 1.15));
    }); this.rocks.count = Math.min(48, sim.chunks.length); this.rocks.instanceMatrix.needsUpdate = this.rocks.instanceColor.needsUpdate = true;
    sim.bombs.slice(0, 60).forEach((b, i) => { o.position.set(b.x, b.y, b.z); o.rotation.set(b.t * 11, b.t * 5, 0); o.scale.setScalar(b.k ? 1.5 : 1.1); o.updateMatrix(); this.sticks.setMatrixAt(i, o.matrix); }); this.sticks.count = Math.min(60, sim.bombs.length); this.sticks.instanceMatrix.needsUpdate = true;
    for (const s of this.fires) if (s.life > 0) { s.life -= dt; s.position.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.max(0, 1 - dt * 3)); const q = Math.max(0, s.life / s.max); s.scale.setScalar(s.size * (1.5 - q * .7)); s.material.opacity = q * .75; if (s.life <= 0) s.visible = false; } this.flash.intensity *= Math.exp(-dt * 9);
    this.stars.forEach((s, i) => { const f = sim.finds[i], h = f && !f.got ? sim.height(f.x, f.z) : 0; s.visible = !!f && !f.got && h - f.y < sim.sense && !sim.s.cleared; if (!s.visible) return; s.position.set(f.x, h + .5, f.z); const d = this.cam.position.distanceTo(s.position), q = .75 + .25 * Math.sin(t * 5 + i * 2); s.scale.setScalar((.5 + d * .035) * q); s.material.rotation = Math.sin(t * 1.3 + i) * .3; s.material.color.set(f.id === 'drive' ? 0xff9a2e : 0xffffff); });
    this.drawCrack(sim);
  }
  burst(x, y, z, mats, n, power = 1) {
    const pool = []; mats?.forEach((v, i) => { if (v > 0) pool.push(i); });
    for (let i = 0; i < n; i++) {
      const k = this.bn++ % 1200, b = this.bits[k];
      b.life = 1.2 + Math.random(); b.p.set(x, y + .1, z);
      b.v.set(Math.random() - .5, .5 + Math.random() * .7, Math.random() - .5).multiplyScalar(4.5 * power);
      b.s = (.02 + Math.random() * .06) * Math.sqrt(power) * 1.3;
      this.bm.setColorAt(k, matColor[pool[Math.random() * pool.length | 0] || 0]);
    }
    this.bm.instanceColor.needsUpdate = true;
    for (let i = 0; i < Math.min(20, 1 + n / 10); i++) {
      const d = this.dust[this.dn++ % 130];
      d.life = d.max = 1 + Math.random() * power * .6; d.position.set(x, y + .2, z);
      d.v.set(Math.random() - .5, .4 + Math.random() * .4, Math.random() - .5).multiplyScalar(1.4 * power);
      d.size = .6 * power; d.visible = true;
    }
  }
  update(dt, sim, t) {
    const o = this.o; this.drawExtras(dt, sim, t);
    this.bits.forEach((b, i) => {
      if (b.life > 0) {
        b.life -= dt; b.v.y -= 12 * dt; b.p.addScaledVector(b.v, dt);
        const g = sim.height(b.p.x, b.p.z) + b.s * .6;
        if (b.p.y < g) { b.p.y = g; b.v.multiplyScalar(.35); b.v.y *= -.5; }
      }
      o.position.copy(b.p); o.rotation.set(b.p.x * 3, b.p.z * 3, 0);
      o.scale.setScalar(b.life > 0 ? b.s * Math.min(1, b.life * 3) : 0); o.updateMatrix(); this.bm.setMatrixAt(i, o.matrix);
    });
    this.bm.instanceMatrix.needsUpdate = true;
    for (const d of this.dust) if (d.life > 0) {
      d.life -= dt; d.position.addScaledVector(d.v, dt); d.v.multiplyScalar(Math.max(0, 1 - dt * 1.5));
      const q = Math.max(0, d.life / d.max); d.scale.setScalar(d.size * (1.4 + 3 * (1 - q))); d.material.opacity = q * .5;
      if (d.life <= 0) d.visible = false;
    }
    this.piles.forEach((p, i) => {
      const v = sim.s.stock[i], s = v > .01 ? Math.min(4.6, .5 + Math.log10(1 + v) * 1.15) : .01;
      p.scale.lerp(this.sv.set(s, s, s), Math.min(1, dt * 4)); p.position.y = .3 * p.scale.y; p.visible = p.scale.x > .05;
    });
    const on = sim.L('belt') > 0 && !sim.s.cleared;
    this.belt.visible = this.beltRocks.visible = on;
    if (on) {
      for (let i = 0; i < 40; i++) {
        const q = (i / 40 + t * .05) % 1;
        o.position.set(-7 + Math.sin(i * 7) * .3, 2, 8 + q * 36); o.rotation.set(i, i * 2, 0); o.scale.setScalar(.7 + (i % 5) * .15);
        o.updateMatrix(); this.beltRocks.setMatrixAt(i, o.matrix);
      }
      this.beltRocks.instanceMatrix.needsUpdate = true;
    }
  }
}

// Workers, excavators and trucks
export class Actors {
  constructor(scene) {
    this.scene = scene;
    const crewMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
    const im = g => { const m = new THREE.InstancedMesh(g, crewMat, 60); m.count = 0; m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; };
    const V = 0xe2611c, P = 0x2c3644, K = 0xb98a68;
    this.body = im(merged([
      [box(.46, .62, .28), V, 0, 1.18], [box(.48, .07, .3), 0xd9dccb, 0, 1.12],
      [new THREE.SphereGeometry(.13, 10, 8), K, 0, 1.65],
      [new THREE.SphereGeometry(.17, 10, 6, 0, Math.PI * 2, 0, 1.6), 0xe9c22e, 0, 1.69], [box(.34, .03, .42), 0xe9c22e, 0, 1.7, .04]]));
    const leg = merged([[box(.18, .85, .2), P, 0, -.42], [box(.19, .12, .3), 0x231d18, 0, -.82, .05]]);
    this.leg = im(leg); this.leg2 = im(leg);
    this.arm = im(merged([
      [box(.13, .13, .6), V, .3, 0, .25], [box(.13, .13, .6), V, -.3, 0, .25],
      [cyl(.025, .025, 1.3, 6), 0x7d5a38, 0, .1, .6, 1.2], [box(.6, .06, .08), 0x4a4f54, 0, .32, 1.15]]));
    this.heap = im(merged([[new THREE.DodecahedronGeometry(.32), 0x6d655a, 0, 1.25, .5], [box(.62, .3, .6), 0x3f5a46, 0, 1.02, .5]]));
    this.loadMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
    this.ex = []; this.tr = [];
    this.o = new THREE.Object3D(); this.p = new THREE.Object3D(); this.p.add(this.o);
  }
  excavator() {
    const g = new THREE.Group(), Y = 0xdb9f1f, D = 0x24282b;
    g.add(mesh([[box(.6, .9, 4), D, 1.2, .45], [box(.6, .9, 4), D, -1.2, .45], [box(2, .4, 2), D, 0, .9]]));
    const top = new THREE.Group(); top.position.y = 1.1;
    top.add(mesh([[box(2.6, 1.1, 3), Y, 0, .65, -.6], [box(1, 1.5, 1.5), 0x25343d, -.8, 1.4, .5], [box(1.1, .1, 1.6), Y, -.8, 2.2, .5], [box(2.6, .9, .6), D, 0, .6, -2.2]]));
    const boom = new THREE.Group(); boom.position.set(.3, .8, .8); boom.add(mesh([[box(.4, .5, 3.6), Y, 0, 0, 1.7]]));
    const st = new THREE.Group(); st.position.z = 3.4;
    st.add(mesh([[box(.3, .4, 2.4), Y, 0, 0, 1.1], [box(1.2, .9, .8), D, 0, -.3, 2.4], [box(1.2, .1, .5), 0x8b8f91, 0, -.75, 2.7]]));
    boom.add(st); top.add(boom); g.add(top); g.rotation.order = 'YXZ';
    Object.assign(g, { top, boom, st }); this.scene.add(g); return g;
  }
  truck() {
    const g = new THREE.Group(), R = 0xc9691e, D = 0x222628, w = (x, z) => [cyl(.62, .62, .5, 14), D, x, .62, z, 0, 0, Math.PI / 2];
    g.add(mesh([
      [box(1.6, .4, 6), D, 0, .9], [box(2.3, 1.7, 1.6), R, 0, 1.9, 2.3], [box(2.1, .7, .06), 0x22333d, 0, 2.2, 3.12],
      w(1.1, 2), w(-1.1, 2), w(1.1, -.8), w(-1.1, -.8), w(1.1, -2.2), w(-1.1, -2.2)]));
    const bed = new THREE.Group(); bed.position.set(0, 1.2, -2.8);
    bed.add(mesh([[box(2.5, .15, 4.2), R, 0, .1, 2], [box(.12, 1.1, 4.2), R, 1.2, .6, 2], [box(.12, 1.1, 4.2), R, -1.2, .6, 2], [box(2.5, 1.3, .12), R, 0, .7, 4.05]]));
    const l = mesh([[new THREE.IcosahedronGeometry(1, 1), 0x6b6154]], this.loadMat); l.position.set(0, .7, 2); l.scale.set(1.05, .8, 1.8);
    bed.add(l); g.add(bed); g.rotation.order = 'YXZ';
    Object.assign(g, { bed, l }); this.scene.add(g); return g;
  }
  update(sim, t, dt) {
    const off = sim.s.cleared, { p, o } = this;
    const put = (m, i, y, rx, x = 0, s = 1) => { o.position.set(x, y, 0); o.rotation.x = rx; o.scale.setScalar(s); p.updateMatrixWorld(true); m.setMatrixAt(i, o.matrixWorld); };
    const n = off ? 0 : Math.min(60, sim.workers.length);
    for (let i = 0; i < n; i++) {
      const w = sim.workers[i], mv = w.st !== 1, ph = t * 9 * w.v + i, sw = mv ? Math.sin(ph) * .55 : .12;
      p.position.set(w.x, sim.height(w.x, w.z) + (mv ? Math.abs(Math.cos(ph)) * .05 : 0), w.z); p.rotation.y = w.a;
      put(this.body, i, 0, mv ? 0 : .18); put(this.leg, i, .87, sw, .12); put(this.leg2, i, .87, -sw, -.12);
      put(this.arm, i, 1.35, mv ? .5 : Math.sin(t * 5 + i) * .8, 0, w.st === 2 ? 0 : 1);
      put(this.heap, i, 0, 0, 0, w.st === 2 ? 1 : 0);
    }
    for (const m of [this.body, this.leg, this.leg2, this.arm, this.heap]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
    const pose = (g, e, len) => {
      const s = Math.sin(e.a), c = Math.cos(e.a), a = sim.height(e.x + s * len, e.z + c * len), b = sim.height(e.x - s * len, e.z - c * len);
      const y = Math.max((a + b) / 2, sim.height(e.x, e.z) - .3), pitch = Math.max(-.5, Math.min(.5, Math.atan2(b - a, 2 * len)));
      g.visible = !off; g.position.set(e.x, g.seen ? g.position.y + (y - g.position.y) * Math.min(1, dt * 5) : y, e.z);
      g.rotation.y = e.a; g.rotation.x = g.seen ? g.rotation.x + (pitch - g.rotation.x) * Math.min(1, dt * 4) : pitch; g.seen = true;
    };
    while (this.ex.length > sim.excs.length) this.scene.remove(this.ex.pop());
    while (this.tr.length > sim.trucks.length) this.scene.remove(this.tr.pop());
    sim.excs.forEach((e, i) => {
      const g = this.ex[i] ??= this.excavator(); pose(g, e, 1.8);
      const q = e.dig ? e.t / 3 : 0, d = Math.sin(q * Math.PI * 2 - Math.PI / 2) * .5 + .5;
      g.boom.rotation.x = -.75 + (1 - d) * .75; g.st.rotation.x = 1.5 + d * .5;
      g.top.rotation.y = Math.sin(q * Math.PI) * Math.min(q, 1 - q) * 1.1;
    });
    sim.trucks.forEach((k, i) => {
      const g = this.tr[i] ??= this.truck(); pose(g, k, 2.4); g.l.visible = !!k.load;
      g.bed.rotation.x += ((k.st === 4 ? -.8 : 0) - g.bed.rotation.x) * Math.min(1, dt * 6);
    });
  }
}
