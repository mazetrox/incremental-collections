// Draws the airstrike and the atom bomb: planes, falling bombs and the mushroom cloud. The rules are in sim.js.
import * as THREE from 'three';
import { merged, box, cyl, paint } from './world.js';
import { STRIKES } from './sim.js';

const FLIGHTS = 2, // airstrikes that can show at the same time
  PLANES = FLIGHTS * 3 + 1, // the last one carries the atom bomb
  BOMBS = 12,
  SPEED = 30,
  UP = 32, // how high the planes fly
  FALL = 1.5, // seconds a small bomb is in the air
  DROP = 3.6, // seconds the atom bomb is in the air
  LAST = 13; // seconds the mushroom cloud lives
// what the puffs of the cloud are used for
const CAP = 60,
  TOP = 12,
  STEM = 26,
  RING = 34,
  PUFFS = CAP + TOP + STEM + RING;
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => {
  const q = clamp((v - a) / (b - a));
  return q * q * (3 - 2 * q);
};

function planeShape() {
  const body = 0x87927a,
    belly = 0xb9c0b2,
    dark = 0x2b3033,
    red = 0xc23a22,
    glass = 0x18262e,
    H = Math.PI / 2;
  // the nose points to +x
  const wing = (s) => {
    const g = box(2.5, 0.26, 6.4),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const q = (p.getZ(i) * s + 3.2) / 6.4;
      p.setX(i, p.getX(i) * (1 - q * 0.55) - q * 0.7);
      p.setY(i, p.getY(i) * (1 - q * 0.5) + q * 0.45);
    }
    g.computeVertexNormals();
    return [g, body, 0.7, 0.25, s * 3.6];
  };
  return merged([
    [cyl(0.85, 0.85, 5.4, 14), body, 0.9, 0, 0, 0, 0, H],
    [cyl(0.3, 0.85, 4.6, 14), body, -4.1, 0, 0, 0, 0, H],
    [new THREE.SphereGeometry(0.85, 14, 10), glass, 3.6, 0, 0],
    [box(1.5, 0.6, 0.85), glass, 2.2, 0.75, 0],
    [box(4.6, 0.12, 0.95), belly, 0.6, -0.8, 0],
    [box(2.4, 0.06, 0.6), dark, 0.6, -0.87, 0],
    [cyl(0.42, 0.42, 0.5, 10), dark, -0.9, 0.95, 0],
    wing(1),
    wing(-1),
    ...[2.2, 4.3, -2.2, -4.3].flatMap((z) => [
      [cyl(0.44, 0.34, 2, 10), dark, 1.7, 0.2 + Math.abs(z) * 0.06, z, 0, 0, -H],
      [cyl(0.46, 0.46, 0.25, 10), red, 2.5, 0.2 + Math.abs(z) * 0.06, z, 0, 0, -H],
    ]),
    [box(1.3, 0.14, 5), body, -5.7, 0.25, 0],
    [box(1.7, 2.1, 0.16), body, -5.8, 1.2, 0],
    [box(1.2, 0.5, 0.18), red, -5.9, 1.9, 0],
    [box(0.7, 0.29, 0.9), red, -0.1, 0.62, 5.6],
    [box(0.7, 0.29, 0.9), red, -0.1, 0.62, -5.6],
  ]);
}
const ENGINES = [2.2, 4.3, -2.2, -4.3];
const propShape = () =>
  merged([
    [new THREE.SphereGeometry(0.2, 8, 6), 0xd9a326, 0, 0, 0],
    [box(0.08, 2.1, 0.22), 0x15181a],
    [box(0.08, 2.1, 0.22), 0x15181a, 0, 0, 0, Math.PI / 2],
  ]);
// bombs point down, to -y
const bombShape = () =>
  merged([
    [new THREE.SphereGeometry(0.36, 12, 8).scale(1, 1.25, 1), 0x3a4238, 0, -0.55, 0],
    [cyl(0.36, 0.36, 0.9, 12), 0x3a4238],
    [cyl(0.37, 0.37, 0.14, 12), 0xe0b02c, 0, -0.3, 0],
    [cyl(0.12, 0.36, 0.8, 12), 0x3a4238, 0, 0.85, 0],
    [box(1, 0.5, 0.06), 0x24292b, 0, 1.2, 0],
    [box(0.06, 0.5, 1), 0x24292b, 0, 1.2, 0],
  ]);
function fatShape() {
  const skin = 0x66735a,
    parts = [
      [new THREE.SphereGeometry(1.75, 24, 16).scale(1, 1.2, 1), skin],
      [cyl(1.79, 1.79, 0.16, 28), 0xe0b02c, 0, 0.85, 0],
      [cyl(1.36, 1.5, 0.22, 24), 0xc23a22, 0, -1.25, 0],
      [cyl(0.3, 0.45, 0.4, 12), 0x202426, 0, -2.2, 0],
      [cyl(0.7, 1.3, 1.7, 16), skin, 0, 2.2, 0],
      [cyl(0.2, 0.2, 0.7, 8), 0x202426, 0, 3.6, 0],
    ];
  for (const s of [-1.05, 1.05]) {
    parts.push([box(2.3, 1.7, 0.1), 0x2c3230, 0, 2.7, s], [box(0.1, 1.7, 2.3), 0x2c3230, s, 2.7, 0]);
  }
  // the radiation sign on four sides
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.6,
      on = (r) => [Math.sin(a) * r, 0, Math.cos(a) * r, 0, a, 0];
    parts.push([new THREE.CylinderGeometry(0.85, 0.85, 0.3, 24).rotateX(Math.PI / 2), 0xe0b02c, ...on(1.6)]);
    for (let k = 0; k < 3; k++)
      parts.push([
        new THREE.CylinderGeometry(0.72, 0.72, 0.3, 8, 1, false, k * 2.094 + 0.52, 1.047).rotateX(Math.PI / 2),
        0x111111,
        ...on(1.63),
      ]);
  }
  return merged(parts);
}
function chuteShape() {
  const cloth = [];
  for (let i = 0; i < 12; i++)
    cloth.push([
      new THREE.SphereGeometry(4, 3, 7, (i * Math.PI) / 6, Math.PI / 6, 0, 1.35).scale(1, 0.75, 1),
      i % 2 ? 0xe9e4d6 : 0xc23a22,
      0,
      5.6,
      0,
    ]);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      rope = cyl(0.03, 0.03, 7.5, 4).rotateZ(-0.53).translate(1.95, 3, 0).rotateY(a);
    cloth.push([rope, 0x222222]);
  }
  return merged(cloth);
}

// Four puffs made of round lumps: which way the surface looks (r, g), how deep the gaps between the lumps are (b), and how solid it is (a)
function puffTexture() {
  const S = 128,
    W = S * 2,
    d = new Uint8Array(W * W * 4),
    f = new Float32Array(S * S * 5); // for each pixel: weight, x, y, height, solid
  // a soft "highest one wins", so the lumps melt together
  const lump = (a, b, c, r) => {
    const from = (v) => Math.max(0, Math.floor(((v - r + 1) * S) / 2)),
      to = (v) => Math.min(S - 1, Math.ceil(((v + r + 1) * S) / 2));
    for (let j = from(b); j <= to(b); j++)
      for (let i = from(a); i <= to(a); i++) {
        const u = ((i + 0.5) / S) * 2 - 1 - a,
          v = ((j + 0.5) / S) * 2 - 1 - b,
          q = r * r - u * u - v * v;
        if (q <= 0) continue;
        const up = Math.sqrt(q),
          w = Math.exp((c + up) * 34),
          k = (j * S + i) * 5;
        f[k] += w;
        f[k + 1] += (w * u) / r;
        f[k + 2] += (w * v) / r;
        f[k + 3] += w * (c + up);
        f[k + 4] = Math.max(f[k + 4], up / Math.min(r, 0.3));
      }
  };
  const high = (x, y) => {
    const k = ((((y + 1) * S) / 2) | 0) * S + ((((x + 1) * S) / 2) | 0);
    return f[k * 5] ? f[k * 5 + 3] / f[k * 5] : 0;
  };
  for (let n = 0; n < 4; n++) {
    f.fill(0);
    lump(0, 0, 0, 0.62);
    // big lumps, with smaller and smaller ones on them
    for (const [many, least, more] of [
      [18, 0.18, 0.14],
      [70, 0.08, 0.08],
      [260, 0.04, 0.04],
      [700, 0.022, 0.02],
    ])
      for (let i = 0; i < many; i++) {
        const a = i * 2.39996 + Math.random(),
          far = Math.sqrt((i + 0.5) / many) * (0.82 - least),
          r = least + Math.random() * more,
          x = Math.cos(a) * far,
          y = Math.sin(a) * far;
        lump(x, y, high(x, y) - r * 0.55, r);
      }
    for (let j = 0; j < S; j++)
      for (let i = 0; i < S; i++) {
        const x = ((i + 0.5) / S) * 2 - 1,
          y = ((j + 0.5) / S) * 2 - 1,
          p = (j * S + i) * 5,
          all = f[p] || 1,
          k = (((n >> 1) * S + j) * W + (n & 1) * S + i) * 4,
          bump = f[p + 3] / all - Math.sqrt(Math.max(0, 0.72 - x * x - y * y));
        d[k] = 128 + 127 * ((f[p + 1] / all) * 0.5 + x * 0.5);
        d[k + 1] = 128 + 127 * ((f[p + 2] / all) * 0.5 + y * 0.5);
        d[k + 2] = 255 * clamp(0.4 + bump * 3.2);
        d[k + 3] = 255 * clamp(f[p + 4] * 0.9) * smooth(1, 0.6, Math.hypot(x, y));
      }
  }
  const t = new THREE.DataTexture(d, W, W);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
// All puffs are one mesh. a: place and size. b: turn, picture, heat, how solid. c: which way this side of the cloud looks, and how dark it is
const puffMaterial = (map, sun) =>
  new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, sun: { value: sun } },
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 a, b, c; uniform vec3 sun; varying vec2 q, turn; varying float shade; varying vec3 heat, big, s, up;
void main(){ q=position.xy*2.; turn=vec2(cos(b.x),sin(b.x)); vec4 v=viewMatrix*vec4(a.xyz,1.); float near=smoothstep(a.w*.35,a.w*1.1,-v.z);
heat=vec3(b.y,b.z,b.w*near); s=(viewMatrix*vec4(sun,0.)).xyz; up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; big=(viewMatrix*vec4(c.xyz,0.)).xyz; shade=c.w;
v.xy+=mat2(turn.x,turn.y,-turn.y,turn.x)*position.xy*a.w; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 q, turn; varying float shade; varying vec3 heat, big, s, up;
void main(){ float n=floor(heat.x+.5), foot=n>3.5?smoothstep(-.62,-.05,q.y):1.; n=mod(n,4.); vec2 uv=(q*.5+.5)*.98+.01; vec4 t=texture2D(map,uv*.5+vec2(mod(n,2.),floor(n*.5))*.5);
float a=smoothstep(1.-heat.z,1.75-heat.z,t.a*(.62+.45*t.b)*1.08)*min(1.,heat.z*1.6)*foot; if(a<.01) discard;
vec2 p=t.rg*2.-1.; p=mat2(turn.x,turn.y,-turn.y,turn.x)*p; vec3 N=normalize(vec3(p,sqrt(max(.05,1.-dot(p,p))))+big*.9);
float gap=mix(.5,1.08,t.b), l=max(0.,dot(N,s)*.75+.25), sky=.5+.5*dot(N,up);
vec3 smoke=mix(vec3(.40,.32,.25),vec3(.56,.49,.42),shade), col=smoke*(vec3(3.1,2.5,1.85)*l*l+mix(vec3(.42,.34,.28),vec3(.75,.88,1.05),sky))*gap;
float h=heat.y*1.35-t.b*.42*(1.-heat.y)-.1, f=clamp(h,0.,1.2);
vec3 fire=mix(vec3(.9,.09,.01),vec3(5.,1.4,.14),smoothstep(.1,.6,f)); fire=mix(fire,vec3(13.,9.,4.6),smoothstep(.55,1.1,f));
col=mix(col,fire*(.55+.45*N.z),smoothstep(.0,.3,f)*min(1.,.45+f*1.6));
gl_FragColor=vec4(col,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*a,a); }`,
  });

export class StrikeShow {
  constructor(world) {
    this.world = world;
    const all = (this.all = new THREE.Group()),
      many = (g, n) => {
        const m = new THREE.InstancedMesh(g, paint, n);
        m.frustumCulled = false;
        m.castShadow = true;
        m.count = 0;
        m.visible = false;
        all.add(m);
        return m;
      };
    this.planes = many(planeShape(), PLANES);
    this.props = many(propShape(), PLANES * 4);
    this.small = many(bombShape(), FLIGHTS * BOMBS);
    this.flights = Array.from({ length: FLIGHTS }, () => ({
      on: false,
      t: 0,
      x: 0,
      z: 0,
      a: 0,
      n: 0,
      bombs: Array.from({ length: BOMBS }, () => ({ x: 0, z: 0, at: 0, lane: 0, sx: 0, sy: 0, sz: 0, spin: 0 })),
    }));
    this.next = 0;
    this.big = { on: false, t: 0, x: 0, z: 0, a: 0 };
    this.fat = new THREE.Mesh(fatShape(), paint);
    this.fat.castShadow = true;
    this.chute = new THREE.Mesh(
      chuteShape(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    );
    this.chute.castShadow = true;
    this.fat.add(this.chute);
    this.fat.visible = false;
    all.add(this.fat);
    this.cloud();
    world.scene.add(all);
    this.o = new THREE.Object3D();
    this.o.rotation.order = 'YXZ';
    this.m = new THREE.Matrix4();
    this.p = new THREE.Matrix4();
    this.spot = { x: 0, y: 0, z: 0 };
  }
  cloud() {
    const g = new THREE.InstancedBufferGeometry(),
      quad = new THREE.PlaneGeometry(1, 1);
    g.setIndex(quad.index);
    g.setAttribute('position', quad.attributes.position);
    this.at = ['a', 'b', 'c'].map((name) => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS * 4), 4);
      b.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, b);
      return b;
    });
    g.instanceCount = 0;
    this.map = puffTexture();
    this.puffs = new THREE.Mesh(g, puffMaterial(this.map, this.world.sun.position.clone().normalize()));
    this.puffs.frustumCulled = false;
    this.puffs.renderOrder = 5;
    this.list = Array.from({ length: PUFFS }, (_, i) => ({
      i,
      k: Math.random(),
      j: Math.random(),
      w: Math.random(),
      far: 0,
      v: new Float32Array(12),
    }));
    this.order = [...this.list];
    // the shock wave: only its edge shows
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 56, 20, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.ShaderMaterial({
        uniforms: { power: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec3 n, v; void main(){ n=normalize(normalMatrix*position); vec4 p=modelViewMatrix*vec4(position,1.); v=-p.xyz; gl_Position=projectionMatrix*p; }',
        fragmentShader:
          'varying vec3 n, v; uniform float power; void main(){ float e=1.-abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(vec3(1.,.93,.82),(pow(e,5.)*.9+pow(e,2.)*.12)*power); }',
      }),
    );
    // the blinding light in the middle, and the glow that stays in the cloud
    this.glow = new THREE.Mesh(
      quad,
      new THREE.ShaderMaterial({
        uniforms: { size: { value: 1 }, tint: { value: new THREE.Color() }, power: { value: 0 } },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'uniform float size; varying vec2 q; void main(){ q=position.xy*2.; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.); p.xy+=position.xy*size; gl_Position=projectionMatrix*p; }',
        fragmentShader:
          'varying vec2 q; uniform vec3 tint; uniform float power; void main(){ float d=max(0.,1.-length(q)); gl_FragColor=vec4(mix(tint,vec3(1.),d*d),(d*d*.8+pow(d,6.)*1.5)*power); }',
      }),
    );
    this.dome.frustumCulled = this.glow.frustumCulled = false;
    this.dome.renderOrder = 6;
    this.glow.renderOrder = 7;
    this.blast = { on: false, t: 0, x: 0, y: 0, z: 0, s: 1 };
    this.puffs.visible = this.dome.visible = this.glow.visible = false;
    this.all.add(this.puffs, this.dome, this.glow);
  }
  // The planes of a flight fly in an arrow. Where is this one at time t?
  place(f, lane, t) {
    const s = this.spot,
      late = Math.max(0, t - STRIKES.air.at - 3),
      early = Math.max(0, 1.2 - t),
      on = (t - STRIKES.air.at) * SPEED - early * early * 45 + late * late * 30 + (lane ? -5 : 5),
      side = lane * 9;
    s.x = f.x + Math.cos(f.a) * on - Math.sin(f.a) * side;
    s.z = f.z + Math.sin(f.a) * on + Math.cos(f.a) * side;
    s.y = UP + (lane ? -1 : 1) + Math.sin(t * 1.7 + lane * 2) * 0.5 + late * late * 5 + early * 6;
    return s;
  }
  call(o) {
    if (o.id === 'nuke') {
      Object.assign(this.big, { on: true, t: o.t, x: o.x, z: o.z, a: o.a });
      // get the cloud ready now, so the game does not stop for it when the bomb lands
      if (!this.ready) {
        this.ready = true;
        const { r, cam, scene } = this.world;
        r.initTexture?.(this.map);
        r.compile(this.all, cam, scene);
      }
      return;
    }
    const f = this.flights[this.next++ % FLIGHTS];
    Object.assign(f, { on: true, t: o.t, x: o.x, z: o.z, a: o.a, n: Math.min(BOMBS, o.bombs.length) });
    for (let i = 0; i < f.n; i++) {
      const b = f.bombs[i],
        q = o.bombs[i],
        side = Math.cos(o.a) * (q.z - o.z) - Math.sin(o.a) * (q.x - o.x);
      b.x = q.x;
      b.z = q.z;
      b.at = q.at;
      b.lane = Math.max(-1, Math.min(1, Math.round(side / 9)));
      b.spin = Math.random() * 6;
      const s = this.place(f, b.lane, b.at - FALL);
      b.sx = s.x;
      b.sy = s.y - 1.4;
      b.sz = s.z;
    }
  }
  nuke(e) {
    this.big.t = Math.max(this.big.t, STRIKES.nuke.at);
    Object.assign(this.blast, { on: true, t: 0, x: e.x, y: Math.max(0, e.y * 0.4), z: e.z });
    this.blast.s = Math.max(0.85, Math.min(1.2, e.r / 24));
  }
  addPlane(n, x, y, z, a, size, bank, climb, t) {
    const o = this.o;
    o.position.set(x, y, z);
    o.rotation.set(bank, -a, climb);
    o.scale.setScalar(size);
    o.updateMatrix();
    this.m.copy(o.matrix);
    this.planes.setMatrixAt(n, this.m);
    for (let i = 0; i < 4; i++) {
      o.position.set(2.8, 0.2 + Math.abs(ENGINES[i]) * 0.06, ENGINES[i]);
      o.rotation.set(t * 23 + i, 0, 0);
      o.scale.setScalar(1);
      o.updateMatrix();
      this.props.setMatrixAt(n * 4 + i, this.p.multiplyMatrices(this.m, o.matrix));
    }
  }
  update(dt, sim) {
    const { big, blast, planes, props, small, o } = this;
    let n = 0,
      k = 0;
    for (const f of this.flights) {
      if (!f.on) continue;
      f.t += dt;
      const t = f.t;
      if (t > STRIKES.air.at + 6.2) {
        f.on = false;
        continue;
      }
      for (let i = -1; i < 2; i++) {
        const s = this.place(f, i, t),
          out = Math.max(0, t - STRIKES.air.at - 3);
        this.addPlane(
          n++,
          s.x,
          s.y,
          s.z,
          f.a,
          1.15,
          Math.sin(t * 1.3 + i) * 0.09 + Math.min(0.5, out * 0.3),
          Math.min(0.25, out * 0.15) - Math.max(0, 1.2 - t) * 0.1,
          t + i,
        );
      }
      for (let i = 0; i < f.n; i++) {
        const b = f.bombs[i],
          q = 1 - (b.at - t) / FALL;
        if (q < 0 || q >= 1) continue;
        const g = sim.height(b.x, b.z);
        o.position.set(b.sx + (b.x - b.sx) * q, b.sy + (g - b.sy) * q * (0.25 + 0.75 * q), b.sz + (b.z - b.sz) * q);
        // it leaves the plane flat and turns its nose down
        o.rotation.set(0, -f.a, 1.45 - 1.2 * smooth(0, 0.9, q));
        o.scale.setScalar(1.5);
        o.updateMatrix();
        small.setMatrixAt(k++, o.matrix);
      }
    }
    if (big.on) {
      big.t += dt;
      const t = big.t,
        left = STRIKES.nuke.at - t, // seconds until it lands
        on = (t - STRIKES.nuke.at + DROP) * 34,
        s = big.t > 8 ? 0 : 1;
      this.addPlane(
        n++,
        big.x + Math.cos(big.a) * on,
        122,
        big.z + Math.sin(big.a) * on,
        big.a,
        2.4,
        Math.sin(t) * 0.05,
        0,
        t,
      );
      this.fat.visible = left > 0 && left < DROP;
      if (this.fat.visible) {
        const u = DROP - left,
          sway = Math.sin(t * 2.6) * 0.09 * smooth(0.6, 1.4, u),
          open = smooth(0.5, 1.1, u);
        this.fat.scale.setScalar(1.25);
        this.fat.position.set(big.x, sim.height(big.x, big.z) + 2 + left * 13 + left * left * 5, big.z);
        this.fat.rotation.set(sway, t * 0.35, (1 - smooth(0, 0.8, u)) * -1.3 + sway * 0.7);
        this.chute.visible = u > 0.5;
        this.chute.position.y = 3;
        this.chute.scale.set(0.15 + open * 0.95, 0.5 + open * 0.6, 0.15 + open * 0.95);
      }
      if (!s) big.on = this.fat.visible = false;
    }
    planes.visible = props.visible = n > 0;
    small.visible = k > 0;
    planes.count = n;
    props.count = n * 4;
    small.count = k;
    if (n) planes.instanceMatrix.needsUpdate = props.instanceMatrix.needsUpdate = true;
    if (k) small.instanceMatrix.needsUpdate = true;
    if (blast.on) this.drawBlast(dt, sim);
  }
  drawBlast(dt, sim) {
    const B = this.blast,
      { dome, glow, puffs, world } = this,
      t = (B.t += dt),
      s = B.s;
    if (t > LAST) {
      B.on = puffs.visible = dome.visible = glow.visible = false;
      return;
    }
    const pop = 1 - Math.exp(-t * 6), // the first moment
      grow = 1 - Math.exp(-t / 3),
      high = B.y + (5 + 9 * pop + 48 * (1 - Math.exp(-Math.max(0, t - 0.25) / 2.7))) * s,
      ring = (2 + 4 * pop + 20 * grow) * s,
      tube = (1 + 6.5 * pop + 2 * grow) * s,
      cool = Math.exp(-Math.max(0, t - 0.2) / 2.1),
      end = 1 - smooth(LAST - 4.5, LAST, t);
    // shock wave
    const wide = 125 * (1 - Math.exp(-t * 1.5));
    dome.visible = t < 2.2;
    dome.position.set(B.x, B.y * 0.5, B.z);
    dome.scale.set(wide, wide * 0.85, wide);
    dome.material.uniforms.power.value = (1 - smooth(0.3, 2.2, t)) * 0.95;
    // light
    const g = glow.material.uniforms;
    glow.visible = t < 7;
    glow.position.set(B.x, high, B.z);
    g.size.value = (50 + 130 * pop) * s;
    g.power.value = Math.min(1, t * 20) * (1.6 * Math.exp(-t * 4) + 0.24 * Math.exp(-t / 2)) * (1 - smooth(5, 7, t));
    g.tint.value.setRGB(1, 0.42 + 0.4 * Math.exp(-t * 1.5), 0.12 + 0.5 * Math.exp(-t * 2));
    world.flash.position.set(B.x, high + 4, B.z);
    world.flash.intensity = Math.max(world.flash.intensity, 5200 * Math.exp(-t * 1.5) + 900 * Math.exp(-t / 2.2) * end);
    // puffs
    for (const p of this.list) {
      const { i, k, j, w, v } = p;
      let x, y, z, size, heat, solid, nx, ny, nz, pale;
      if (i < CAP) {
        // a ring that rolls: up in the middle, out over the top, down on the outside
        const a = i * 2.39996 + (k - 0.5) * 0.3,
          roll = i * 1.618 * 2.1 - (t * 0.75 + 2.2 * (1 - Math.exp(-t / 1.6))) * (0.85 + j * 0.3),
          c = Math.cos(roll),
          e = Math.sin(roll),
          far = ring + c * tube * 1.1;
        nx = Math.cos(a) * c;
        nz = Math.sin(a) * c;
        ny = e;
        x = Math.cos(a) * far;
        z = Math.sin(a) * far;
        y = high + e * tube * 0.6;
        size = (7 + 8 * pop + 9 * grow) * (0.8 + w * 0.45) * s;
        // hot inside and under, cold on the outside
        heat = cool * (0.8 + 0.35 * k) + 0.55 * Math.exp(-t / 3.6) * clamp(-c * 0.7 - e * 0.5 + 0.2);
        solid = 1;
        pale = 0.55 + 0.45 * e;
      } else if (i < CAP + TOP) {
        const n = i - CAP,
          a = n * 2.39996 + t * 0.05,
          far = Math.sqrt((n + 0.4) / TOP) * ring * 1.1;
        x = Math.cos(a) * far;
        z = Math.sin(a) * far;
        y = high + (tube * 0.75 + 2 * s) * (1 - 0.3 * (far / ring) ** 2);
        nx = (Math.cos(a) * far) / ring / 2;
        nz = (Math.sin(a) * far) / ring / 2;
        ny = 0.9;
        size = (7 + 8 * pop + 15 * grow) * (0.85 + w * 0.4) * s;
        heat = cool * (0.75 + 0.3 * k);
        solid = 1;
        pale = 1;
      } else if (i < CAP + TOP + STEM) {
        // the stem climbs all the time and is wide at its foot
        const n = i - CAP - TOP,
          q = (n / STEM + t * 0.085) % 1,
          a = n * 2.39996 + q * 3 + t * 0.25,
          far = (2.6 + 1.2 * grow + 9 * (1 - q) ** 5 + 2.5 * q ** 6) * s * (0.55 + 0.6 * k);
        nx = Math.cos(a);
        nz = Math.sin(a);
        ny = 0;
        x = nx * far;
        z = nz * far;
        y = B.y * 0.6 + 1 + q * (high - B.y * 0.6 - tube * 0.3);
        size = (5 + 3.5 * pop + 2.5 * grow + 4 * (1 - q) ** 3) * (0.85 + w * 0.4) * s;
        heat = cool * (0.6 + 0.35 * k) + 0.5 * Math.exp(-t / 3.8) * q * k;
        solid = smooth(0, 0.06, q) * smooth(1, 0.93, q) * smooth(0.15, 0.6, t);
        pale = 0.25 + 0.4 * q;
      } else {
        // dust that runs along the ground
        const n = i - CAP - TOP - STEM,
          a = ((n + k * 0.8) / RING) * 6.2832,
          far = (5 + 58 * (1 - Math.exp(-t * (0.55 + 0.12 * j)))) * (0.88 + 0.24 * w);
        nx = Math.cos(a) * 0.7;
        nz = Math.sin(a) * 0.7;
        ny = 0.4;
        x = Math.cos(a) * far;
        z = Math.sin(a) * far;
        size = (5 + far * 0.26) * (0.8 + 0.5 * k);
        y = sim.height(B.x + x, B.z + z) + size * 0.24 + t * 0.35 * w;
        heat = 0.85 * Math.exp(-t * 2.6);
        solid = (1 - smooth(1.6 + 2.5 * j, 5 + 3 * j, t)) * 0.75;
        pale = 0.75;
      }
      v[0] = B.x + x;
      v[1] = y;
      v[2] = B.z + z;
      v[3] = solid * end > 0.01 ? size * (1 + 0.25 * (1 - end)) : 0;
      v[4] = i < CAP + TOP + STEM ? k * 6.28 + (j - 0.5) * t * 0.35 : 0;
      v[5] = (i & 3) + (i >= CAP + TOP + STEM ? 4 : 0); // 4 and up: soft where it meets the ground
      v[6] = Math.min(1.1, heat);
      v[7] = solid * end;
      v[8] = nx;
      v[9] = ny;
      v[10] = nz;
      v[11] = pale;
    }
    this.sort();
    puffs.visible = true;
  }
  // far puffs are drawn first. The order changes little between two frames, so this is quick
  sort() {
    const L = this.order,
      e = this.world.cam.matrixWorld.elements,
      [a, b, c] = this.at;
    for (let i = 0; i < PUFFS; i++) {
      const p = L[i];
      p.far = -(p.v[0] * e[8] + p.v[1] * e[9] + p.v[2] * e[10]);
      let j = i - 1;
      while (j >= 0 && L[j].far < p.far) {
        L[j + 1] = L[j];
        j--;
      }
      L[j + 1] = p;
    }
    let n = 0;
    for (let i = 0; i < PUFFS; i++) {
      const v = L[i].v;
      if (!v[3]) continue;
      for (let q = 0; q < 4; q++) {
        a.array[n * 4 + q] = v[q];
        b.array[n * 4 + q] = v[q + 4];
        c.array[n * 4 + q] = v[q + 8];
      }
      n++;
    }
    this.puffs.geometry.instanceCount = n;
    a.needsUpdate = b.needsUpdate = c.needsUpdate = true;
  }
}
