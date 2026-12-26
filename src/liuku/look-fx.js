// Effects: tracers, crystals, sparks, trails, rings, damage numbers and broken zombies.
// Everything is drawn in five instanced batches, and all particles are made once and used again.
import * as THREE from 'three';
import { floorAt } from './city.js';
import { FAST, RADIUS } from './core.js';

const LINES = 1000, // streaks: sparks, tracers, scratches, trail
  FLATS = 420, // rings, glows and pixels
  BITS = 180, // broken pieces of zombies
  GEMS = 350,
  NUMBERS = 60,
  DIGITS = 5; // most digits in one number

const rnd = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  // much brighter than 1 turns pale in the tone mapping, so only the middle of a line gets that hot
  ink = (c, k = 1) => new THREE.Color(c).multiplyScalar(k);
const ORANGE = ink('#ff6a08', 1.05),
  YELLOW = ink('#ffa31f', 1.15),
  EMBER = ink('#f0280a', 0.9),
  RED = ink('#ff1238', 1.05),
  BLUE = ink('#2f8dff', 1.2),
  CYAN = ink('#58c8ff', 1.15),
  DEEP = ink('#1c50ff', 1.2),
  WHITE = ink('#dff2ff', 1.5),
  DUST = ink('#7fa6ee', 0.8);
const PIECES = ['#3f9d6a', '#2f7f5b', '#5cc07a', '#8fa3c4', '#55658c', '#3b3f7a'].map((c) => ink(c, 2));
const NUMBER = { gun: ink('#e0f3ff', 0.85), spark: ink('#ffab3d', 1.1), ram: ink('#ff4a5e', 1.15) };

// ---------- drawing many small things at once ----------
// parts: { name: size }. put() starts one more thing and gives its place in the arrays, or -1 when full
function batch(scene, most, parts, shaders, order) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const list = Object.entries(parts).map(([name, size]) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
    return a;
  });
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // between glowing (adds light) and solid (covers): the shader chooses, so orange stays orange on a blue wall
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    ...shaders,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  scene.add(mesh);
  let n = 0;
  return {
    data: list.map((a) => a.array),
    put: () => (n < most ? n++ : -1),
    send() {
      g.instanceCount = n;
      mesh.visible = n > 0;
      for (const a of list) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * a.itemSize);
        a.needsUpdate = n > 0;
      }
      n = 0;
    },
  };
}
// colour c, how visible a, and solid 0 (only light) to 1 (covers what is behind)
const FINISH = `
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * solid);`;
// with bloom the light is added up before the picture is made, and soft edges would look hard and wide
const SOFTER = `
      #ifndef TONE_MAPPING
        a *= sqrt(a);
      #endif`;
// a little closer to the camera in depth only, so that things on a wall do not sink into it
const NEARER = `
  vec4 nearer = projectionMatrix * vec4(mv * (1.0 - min(0.3, 0.25 / max(0.3, -mv.z))), 1.0);
  gl_Position = projectionMatrix * vec4(mv, 1.0);
  gl_Position.z = nearer.z / nearer.w * gl_Position.w;`;

// a line from A to B that always turns its side to the camera
const LINE = {
  vertexShader: `
    attribute vec4 lineA, lineB, tint;
    attribute vec3 look;
    varying vec2 at; varying vec4 col; varying vec3 how;
    void main() {
      vec3 a = (viewMatrix * vec4(lineA.xyz, 1.0)).xyz, b = (viewMatrix * vec4(lineB.xyz, 1.0)).xyz;
      // an end behind the camera would turn the whole line inside out
      if (a.z > -0.2 && b.z < -0.2) a = mix(b, a, (b.z + 0.2) / (b.z - a.z));
      if (b.z > -0.2 && a.z < -0.2) b = mix(a, b, (a.z + 0.2) / (a.z - b.z));
      float t = position.y * 0.5 + 0.5;
      vec3 mv = mix(a, b, t), side = cross(b - a, mv);
      float l = length(side);
      side = l > 0.0001 ? side / l : vec3(1.0, 0.0, 0.0);
      mv += side * position.x * lineA.w;
      at = vec2(position.x, t); col = tint; how = vec3(look.xy, lineB.w);
      ${NEARER}
    }`,
  fragmentShader: `
    varying vec2 at; varying vec4 col; varying vec3 how; // how: tail fade, solid, hot
    void main() {
      float x = abs(at.x), tail = mix(1.0, at.y, how.x), core = smoothstep(0.5, 0.2, x / max(0.05, mix(1.0, tail, 0.7)));
      float a = col.a * tail * max(core, (1.0 - x) * (1.0 - x) * 0.45);
      vec3 c = mix(col.rgb, vec3(1.5, 1.25, 0.95), how.z * smoothstep(0.28, 0.0, x) * tail * 0.85);
      float solid = how.y * core;
      ${SOFTER}
      if (a < 0.004) discard;
      ${FINISH}
    }`,
};
// rings, glows, light columns, pixels and flashes. facing 0 0 0: towards the camera
const RING = 0,
  GLOW = 1,
  COLUMN = 2,
  PIXEL = 3,
  STAR = 4;
const FLAT = {
  vertexShader: `
    attribute vec4 spot, facing, tint;
    attribute vec3 look;
    varying vec2 at; varying vec4 col; varying vec3 how;
    void main() {
      vec3 mv;
      vec2 q = position.xy * look.xy;
      if (spot.w == 2.0) {
        vec3 to = normalize(vec3(cameraPosition.x - spot.x, 0.0, cameraPosition.z - spot.z));
        mv = (viewMatrix * vec4(spot.xyz + vec3(to.z, 0.0, -to.x) * q.x + vec3(0.0, q.y + look.y, 0.0), 1.0)).xyz;
      } else if (dot(facing.xyz, facing.xyz) < 0.1) {
        mv = (viewMatrix * vec4(spot.xyz, 1.0)).xyz;
        float s = sin(facing.w), k = cos(facing.w);
        mv.xy += vec2(q.x * k - q.y * s, q.x * s + q.y * k);
      } else {
        vec3 u = normalize(cross(abs(facing.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), facing.xyz));
        mv = (viewMatrix * vec4(spot.xyz + u * q.x + cross(facing.xyz, u) * q.y, 1.0)).xyz;
      }
      at = position.xy; col = tint; how = vec3(spot.w, look.z, 0.0);
      ${NEARER}
    }`,
  fragmentShader: `
    varying vec2 at; varying vec4 col; varying vec3 how; // how: kind, solid
    void main() {
      float r = length(at), a = 1.0, solid = how.y;
      vec3 c = col.rgb;
      if (how.x < 0.5) {
        // a ring gets thinner while it fades
        float w = 0.06 + 0.12 * col.a, d = abs(r - 0.8);
        a = max(smoothstep(w, w * 0.4, d), 0.35 * smoothstep(0.2, 0.0, d)) + 0.1 * smoothstep(0.8, 0.3, r) * step(r, 0.8);
      } else if (how.x < 1.5) a = pow(max(0.0, 1.0 - r), 2.0);
      else if (how.x < 2.5) {
        float x = abs(at.x), up = at.y * 0.5 + 0.5;
        a = (pow(1.0 - x, 2.0) * 0.6 + smoothstep(0.3, 0.1, x) * 0.7) * pow(1.0 - up, 1.3) * smoothstep(0.0, 0.02, up);
      } else if (how.x > 3.5) {
        vec2 q = abs(at);
        a = smoothstep(0.1, 0.0, q.x * q.y * 6.0 + r * r * 0.12) * step(r, 1.0) * (1.0 - r);
        a = max(a, pow(max(0.0, 1.0 - r * 2.2), 2.0));
        c = mix(c, vec3(1.7), smoothstep(0.35, 0.0, r));
      }
      a *= col.a;
      ${SOFTER}
      if (a < 0.004) discard;
      ${FINISH}
    }`,
};
const FIGURE = {
  depthTest: false,
  toneMapped: false,
  vertexShader: `
    attribute vec4 spot, tint;
    attribute vec4 look; // x and y from the middle, half width, digit
    varying vec2 at; varying vec4 col;
    void main() {
      vec4 mv = viewMatrix * vec4(spot.xyz, 1.0);
      mv.xy += look.xy + position.xy * vec2(look.z, spot.w);
      at = vec2((look.w + position.x * 0.5 + 0.5) / 10.0, position.y * 0.5 + 0.5); col = tint;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform sampler2D map;
    varying vec2 at; varying vec4 col;
    void main() {
      vec4 t = texture2D(map, at);
      float a = t.a * col.a, solid = 1.0;
      if (a < 0.01) discard;
      vec3 c = t.rgb / max(t.a, 0.01) * col.rgb;
      ${FINISH}
    }`,
};
// white digits with a dark edge, so that they can be read on anything. The colour comes from the shader
function digits() {
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 128;
  const g = c.getContext('2d');
  g.font = 'italic 900 94px "Arial Black", Bahnschrift, Roboto, "Segoe UI", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  for (let i = 0; i < 10; i++) {
    g.strokeStyle = '#050a24';
    g.lineWidth = 20;
    g.strokeText(i, 48 + i * 96, 68, 74);
    g.fillStyle = '#ffffff';
    g.fillText(i, 48 + i * 96, 68, 74);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.premultiplyAlpha = true;
  t.anisotropy = 4;
  return t;
}

// ---------- things that live for a moment ----------
// a fixed number of objects. When all are in use the oldest one is taken again
function pool(most, make) {
  const all = Array.from({ length: most }, make);
  return {
    all,
    n: 0,
    top: most,
    add() {
      if (this.n < this.top) return all[this.n++];
      const old = all[0];
      for (let i = 1; i < this.n; i++) all[i - 1] = all[i];
      return (all[this.n - 1] = old);
    },
    // moves time on and drops the ones that are over, in the same order so that nothing flickers
    age(dt) {
      let k = 0;
      for (let i = 0; i < this.n; i++) {
        const o = all[i];
        if ((o.t += dt) >= o.life) continue;
        all[i] = all[k];
        all[k++] = o;
      }
      this.n = k;
    },
  };
}

export function effects(scene) {
  const lines = batch(scene, LINES, { lineA: 4, lineB: 4, tint: 4, look: 3 }, LINE, 6),
    flats = batch(scene, FLATS + GEMS, { spot: 4, facing: 4, tint: 4, look: 3 }, FLAT, 5),
    figures = batch(
      scene,
      NUMBERS * DIGITS,
      { spot: 4, tint: 4, look: 4 },
      { ...FIGURE, uniforms: { map: { value: digits() } } },
      20,
    );

  const sparks = pool(520, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, c: ORANGE })),
    marks = pool(230, () => ({ ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, t: 0, life: 1.5, w: 0.1 })),
    puffs = pool(FLATS, () => ({ x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, c: BLUE })),
    bits = pool(BITS, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, turn: 0, spin: 0, size: 0.1 })),
    numbers = pool(NUMBERS, () => ({ x: 0, y: 0, z: 0, t: 0, life: 0.8, n: 0, how: 'gun', side: 0 })),
    pools = [sparks, marks, puffs, bits, numbers];

  const dull = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.6, metalness: 0.15 }),
    pieces = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0).scale(1, 0.62, 0.8), dull, BITS);
  // crystals: each side has its own blue, so they sparkle when they turn without any light
  const cut = new THREE.OctahedronGeometry(1, 0).scale(0.24, 0.4, 0.24),
    shades = ['#d9f6ff', '#3fa4ff', '#1f63ff', '#86dcff', '#2b7dff', '#63c4ff', '#1647d8', '#3c8dff'],
    paint = new Float32Array(72);
  for (let i = 0; i < 24; i++) ink(shades[Math.floor(i / 3)], 1.35).toArray(paint, i * 3);
  cut.setAttribute('color', new THREE.BufferAttribute(paint, 3));
  const crystals = new THREE.InstancedMesh(cut, new THREE.MeshBasicMaterial({ vertexColors: true }), GEMS);
  for (const m of [pieces, crystals]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = 0;
    scene.add(m);
  }
  pieces.setColorAt(0, WHITE); // makes the list of colours

  let much = 1, // how many particles: 1 is all
    city = null,
    hot = 0, // 0 blue trail, 1 red
    quick = false,
    slideDebt = 0,
    windDebt = 0,
    slideLeft = false; // sliding in the last frame too
  const was = { x: 0, y: 0, z: 0, set: false },
    step = { x: 0, y: 0, z: 0 }, // where the last mark ended
    mix = new THREE.Color(),
    pos = new THREE.Vector3(),
    size = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    axis = new THREE.Vector3(),
    ahead = new THREE.Vector3(),
    matrix = new THREE.Matrix4();
  // the last places of the hero, newest at `head`
  const TRAIL = 26,
    trail = Array.from({ length: TRAIL }, () => ({ x: 0, y: 0, z: 0, sx: 0, sz: 0, t: 9, hot: 0, a: 0 }));
  let head = 0;

  const some = (n) => Math.floor(n * much + Math.random());
  function line(ax, ay, az, bx, by, bz, w, c, a, fade = 1, solid = 1, white = 0) {
    const i = lines.put();
    if (i < 0) return;
    const [A, B, T, L] = lines.data;
    A[i * 4] = ax;
    A[i * 4 + 1] = ay;
    A[i * 4 + 2] = az;
    A[i * 4 + 3] = w;
    B[i * 4] = bx;
    B[i * 4 + 1] = by;
    B[i * 4 + 2] = bz;
    B[i * 4 + 3] = white;
    T[i * 4] = c.r;
    T[i * 4 + 1] = c.g;
    T[i * 4 + 2] = c.b;
    T[i * 4 + 3] = a;
    L[i * 3] = fade;
    L[i * 3 + 1] = solid;
  }
  function flat(kind, x, y, z, nx, ny, nz, spin, w, h, c, a, solid) {
    const i = flats.put();
    if (i < 0) return;
    const [S, F, T, L] = flats.data;
    S[i * 4] = x;
    S[i * 4 + 1] = y;
    S[i * 4 + 2] = z;
    S[i * 4 + 3] = kind;
    F[i * 4] = nx;
    F[i * 4 + 1] = ny;
    F[i * 4 + 2] = nz;
    F[i * 4 + 3] = spin;
    T[i * 4] = c.r;
    T[i * 4 + 1] = c.g;
    T[i * 4 + 2] = c.b;
    T[i * 4 + 3] = a;
    L[i * 3] = w;
    L[i * 3 + 1] = h;
    L[i * 3 + 2] = solid;
  }

  function spark(x, y, z, vx, vy, vz, c, life, w = 0.05, long = 0.05, fall = 18) {
    const o = sparks.add();
    o.x = x;
    o.y = y;
    o.z = z;
    o.vx = vx;
    o.vy = vy;
    o.vz = vz;
    o.c = c;
    o.t = 0;
    o.life = life;
    o.w = w;
    o.long = long; // seconds of flight that the streak shows
    o.fall = fall;
    o.a = 1;
    o.solid = 1;
  }
  // from, to: half its size at the start and at the end
  function puff(kind, x, y, z, c, life, from, to, a = 1, solid = 0) {
    const o = puffs.add();
    o.kind = kind;
    o.x = x;
    o.y = y;
    o.z = z;
    o.c = c;
    o.t = 0;
    o.life = life;
    o.from = from;
    o.to = to;
    o.tall = 0;
    o.a = a;
    o.solid = solid;
    o.nx = o.ny = o.nz = o.vx = o.vy = o.vz = o.fall = 0;
    o.spin = 0;
    o.follow = false;
    return o;
  }
  function pixel(x, y, z, vx, vy, vz, c, life, big, fall = 6) {
    const o = puff(PIXEL, x, y, z, c, life, big, big * 0.25, 1, 0.8);
    o.vx = vx;
    o.vy = vy;
    o.vz = vz;
    o.fall = fall;
  }
  function ring(x, y, z, nx, ny, nz, c, life, from, to, a = 1, solid = 0.5) {
    const o = puff(RING, x, y, z, c, life, from, to, a, solid);
    o.nx = nx;
    o.ny = ny;
    o.nz = nz;
  }
  // sparks in all directions, away from a wall if n is given
  function burst(n, x, y, z, v, c, life, nx = 0, nz = 0) {
    for (let i = some(n); i > 0; i--) {
      const a = rnd(0, 6.3),
        up = rnd(-0.5, 1),
        k = rnd(0.35, 1) * v;
      spark(x, y, z, Math.cos(a) * k + nx * v * 0.5, up * k, Math.sin(a) * k + nz * v * 0.5, c, life * rnd(0.6, 1));
    }
  }
  function number(e) {
    const how = NUMBER[e.how] ? e.how : 'gun';
    // sparks hit many times a second: they add up in one number instead of covering the screen
    if (how === 'spark')
      for (let i = numbers.n - 1; i >= 0; i--) {
        const o = numbers.all[i];
        if (o.how !== 'spark' || o.t > 0.4 || Math.abs(o.x - e.x) + Math.abs(o.z - e.z) > 1.3) continue;
        o.n += e.n;
        o.x = e.x;
        o.z = e.z;
        o.t = Math.min(o.t, 0.06);
        return;
      }
    const o = numbers.add();
    o.x = e.x;
    o.y = e.y + 0.7;
    o.z = e.z;
    o.t = 0;
    o.life = how === 'ram' ? 1 : 0.75;
    o.n = e.n;
    o.how = how;
    o.side = rnd(-1, 1);
  }

  const on = {
    jump(e) {
      if (!e.air) return ring(e.x, e.y + 0.08, e.z, 0, 1, 0, DUST, 0.3, 0.3, 1.3, 0.6);
      ring(e.x, e.y + 0.1, e.z, 0, 1, 0, CYAN, 0.35, 0.3, 1.8, 0.9);
      for (let i = some(8); i > 0; i--)
        pixel(e.x, e.y, e.z, rnd(-3, 3), rnd(-5, -1), rnd(-3, 3), CYAN, rnd(0.25, 0.45), 0.07);
    },
    walljump(e) {
      const x = e.x - e.nx * (RADIUS - 0.06),
        z = e.z - e.nz * (RADIUS - 0.06),
        y = e.y + 0.6;
      ring(x, y, z, e.nx, 0, e.nz, CYAN, 0.5, 0.4, 3.6, 1);
      ring(x, y, z, e.nx, 0, e.nz, WHITE, 0.3, 0.2, 1.9, 1);
      puff(STAR, x + e.nx * 0.2, y, z + e.nz * 0.2, CYAN, 0.16, 1.1, 1.9);
      burst(12, x, y, z, 11, CYAN, 0.35, e.nx, e.nz);
    },
    wall(e) {
      const x = e.x - e.nx * (RADIUS - 0.08),
        z = e.z - e.nz * (RADIUS - 0.08);
      puff(STAR, x, e.y + 1.4, z, YELLOW, 0.14, 0.8, 1.4);
      burst(14, x, e.y + 1.4, z, 9, ORANGE, 0.45, e.nx, e.nz);
      ring(x, e.y + 1, z, e.nx, 0, e.nz, ORANGE, 0.3, 0.3, 1.6, 0.8);
    },
    land(e) {
      const k = clamp(e.hard / 18, 0.3, 1.4);
      ring(e.x, e.y + 0.07, e.z, 0, 1, 0, DUST, 0.3 + 0.15 * k, 0.4, 1.4 + 2 * k, 0.5 + 0.3 * k);
      for (let i = some(5 + 9 * k); i > 0; i--) {
        const a = rnd(0, 6.3),
          v = rnd(2, 5) * k,
          o = puff(GLOW, e.x, e.y + 0.2, e.z, DUST, rnd(0.35, 0.6), 0.3, 0.9 * k, 0.4, 0.6);
        o.vx = Math.cos(a) * v;
        o.vz = Math.sin(a) * v;
        o.vy = rnd(0.2, 1.2);
      }
    },
    // against a block that stands out from the wall around the city
    bump(e, p) {
      const k = clamp((e.hard - 5) / 25, 0.4, 1.2);
      // which side of which block it was
      let x = e.x - Math.sin(p.face) * RADIUS,
        z = e.z - Math.cos(p.face) * RADIUS,
        best = 2;
      for (const b of city?.boxes ?? []) {
        if (b.kind !== 'block') continue;
        const bx = clamp(e.x, b.x - b.w / 2, b.x + b.w / 2),
          bz = clamp(e.z, b.z - b.d / 2, b.z + b.d / 2),
          d = Math.hypot(e.x - bx, e.z - bz);
        if (d < best) [best, x, z] = [d, bx, bz];
      }
      const l = Math.hypot(e.x - x, e.z - z) || 1,
        nx = (e.x - x) / l,
        nz = (e.z - z) / l,
        y = e.y + 1.1;
      x += nx * 0.08;
      z += nz * 0.08;
      puff(STAR, x, y, z, YELLOW, 0.2, 1.2 * k, 2.6 * k);
      ring(x, y, z, nx, 0, nz, ORANGE, 0.4, 0.4, 3.4 * k, 1);
      burst(34 * k, x, y, z, 9 + 9 * k, ORANGE, 0.6, nx, nz);
      burst(14 * k, x, y, z, 7 + 6 * k, YELLOW, 0.45, nx, nz);
      for (let i = some(13 * k); i > 0; i--) {
        const o = puff(GLOW, x, y + rnd(-1, 0.9), z, DUST, rnd(0.5, 0.95), 0.35, 1.5 * k, 0.45, 0.6),
          v = rnd(1, 4) * k,
          s = rnd(-3.5, 3.5) * k;
        o.vx = nx * v - nz * s;
        o.vz = nz * v + nx * s;
        o.vy = rnd(-0.6, 1.6);
      }
    },
    dash(e, p) {
      const v = Math.hypot(p.vx, p.vz) || 1,
        dx = p.vx / v,
        dz = p.vz / v;
      ring(e.x, e.y + 1, e.z, dx, 0, dz, CYAN, 0.35, 0.4, 2, 0.9);
      // long lines that fly with the hero for a moment
      for (let i = some(12); i > 0; i--) {
        const s = rnd(-0.9, 0.9);
        spark(e.x - dz * s, e.y + rnd(0.1, 2.1), e.z + dx * s, p.vx * 0.85, 0, p.vz * 0.85, CYAN, 0.3, 0.05, 0.11, 0);
      }
    },
    shot(e) {
      const x = e.x + e.dx * 0.95,
        z = e.z + e.dz * 0.95;
      puff(STAR, x, e.y, z, RED, 0.07, 0.35, 0.6, 0.9).spin = rnd(0, 3);
    },
    miss(e) {
      burst(4, e.x, e.y, e.z, 6, RED, 0.25);
    },
    hit(e) {
      number(e);
      if (e.how === 'spark') return burst(1, e.x, e.y - 0.5, e.z, 6, YELLOW, 0.3);
      const big = e.how === 'ram';
      puff(STAR, e.x, e.y - 0.3, e.z, big ? ORANGE : RED, 0.13, big ? 0.9 : 0.4, big ? 1.8 : 0.9).spin = rnd(0, 3);
      burst(big ? 9 : 5, e.x, e.y - 0.3, e.z, big ? 13 : 8, big ? YELLOW : RED, 0.35);
    },
    kill(e) {
      // everything flies on the way the zombie was going
      const v = Math.hypot(e.vx, e.vz),
        k = v > 14 ? 14 / v : 1,
        vx = e.vx * k,
        vz = e.vz * k,
        ram = e.how === 'ram',
        floor = city ? floorAt(city, e.x, e.z, e.y + 0.4) : 0;
      for (let i = some(ram ? 11 : 8); i > 0; i--) {
        const o = bits.add();
        o.x = e.x + rnd(-0.3, 0.3);
        o.y = e.y + rnd(0.3, 1.8);
        o.z = e.z + rnd(-0.3, 0.3);
        o.vx = vx * rnd(0.5, 1.1) + rnd(-3.5, 3.5);
        o.vy = rnd(3, ram ? 11 : 8);
        o.vz = vz * rnd(0.5, 1.1) + rnd(-3.5, 3.5);
        o.t = 0;
        o.life = rnd(0.8, 1.3);
        o.turn = rnd(0, 6);
        o.spin = rnd(-16, 16);
        o.ax = rnd(-1, 1);
        o.az = rnd(-1, 1);
        o.size = rnd(0.12, 0.32);
        o.floor = floor;
        o.c = PIECES[Math.floor(rnd(0, PIECES.length))];
      }
      for (let i = some(ram ? 18 : 13); i > 0; i--)
        pixel(
          e.x + rnd(-0.4, 0.4),
          e.y + rnd(0.2, 1.9),
          e.z + rnd(-0.4, 0.4),
          vx * rnd(0.6, 1.4) + rnd(-2.5, 2.5),
          rnd(0.5, 6),
          vz * rnd(0.6, 1.4) + rnd(-2.5, 2.5),
          Math.random() < 0.35 ? CYAN : BLUE,
          rnd(0.45, 0.95),
          rnd(0.05, 0.12),
        );
      puff(GLOW, e.x, e.y + 1, e.z, BLUE, 0.2, 0.8, 1.7, 0.7);
    },
    hurt(e, p) {
      const y = p.y + 1.1;
      puff(GLOW, p.x, y, p.z, RED, 0.25, 1, 2, 0.7);
      for (let i = some(8); i > 0; i--)
        pixel(p.x, y, p.z, rnd(-5, 5), rnd(1, 6), rnd(-5, 5), RED, rnd(0.3, 0.5), rnd(0.05, 0.09), 14);
    },
    gem(e, p) {
      const o = puff(
        STAR,
        p.x + rnd(-0.4, 0.4),
        p.y + rnd(0.7, 1.6),
        p.z + rnd(-0.4, 0.4),
        CYAN,
        0.16,
        0.15,
        0.45,
        0.7,
      );
      o.follow = true;
    },
    level(e, p) {
      const o = puff(COLUMN, p.x, p.y, p.z, CYAN, 1.2, 2.4, 1, 0.95, 0.15);
      o.tall = 10;
      o.follow = true;
      ring(p.x, p.y + 0.1, p.z, 0, 1, 0, CYAN, 0.7, 0.5, 5, 1);
      ring(p.x, p.y + 0.1, p.z, 0, 1, 0, BLUE, 1, 0.3, 3.2, 1);
      for (let i = some(34); i > 0; i--) {
        const a = rnd(0, 6.3),
          r = rnd(0.5, 1.7);
        const x = p.x + Math.cos(a) * r,
          z = p.z + Math.sin(a) * r;
        pixel(x, p.y + rnd(0, 1.5), z, p.vx * 0.9, rnd(3, 11), p.vz * 0.9, WHITE, rnd(0.5, 1.1), rnd(0.04, 0.09), 0);
      }
    },
    pick(e, p) {
      ring(p.x, p.y + 0.1, p.z, 0, 1, 0, RED, 0.5, 0.4, 3.4, 1);
      for (let i = some(16); i > 0; i--) {
        const a = rnd(0, 6.3);
        pixel(
          p.x + Math.cos(a) * 0.6,
          p.y + rnd(0, 1.2),
          p.z + Math.sin(a) * 0.6,
          p.vx * 0.9,
          rnd(3, 8),
          p.vz * 0.9,
          WHITE,
          rnd(0.4, 0.8),
          0.07,
          0,
        );
      }
    },
    // the next run has already begun: the hero lights up in the new city
    dead(e, p) {
      reset();
      ring(p.x, p.y + 0.1, p.z, 0, 1, 0, BLUE, 0.8, 0.3, 4, 1);
      for (let i = some(20); i > 0; i--)
        pixel(p.x, p.y + rnd(0, 2), p.z, rnd(-3, 3), rnd(1, 6), rnd(-3, 3), BLUE, rnd(0.4, 0.8), 0.08, 0);
    },
  };

  function reset() {
    for (const p of pools) p.n = 0;
    for (const o of trail) o.t = 9;
    was.set = slideLeft = quick = false;
    hot = slideDebt = windDebt = 0;
  }

  function mark(ax, ay, az, bx, by, bz, w) {
    const o = marks.add();
    o.ax = ax;
    o.ay = ay;
    o.az = az;
    o.bx = bx;
    o.by = by;
    o.bz = bz;
    o.t = 0;
    o.w = w;
  }
  // hand and foot against the wall
  const TOUCH = [
    { y: 1.55, front: 0.35, w: 0.13, part: 0.55 },
    { y: 0.12, front: -0.1, w: 0.17, part: 0.45 },
  ];
  function slide(dt, p, speed) {
    const { nx, nz, tx, tz } = p.wall,
      off = RADIUS - 0.05,
      x = p.x - nx * off,
      z = p.z - nz * off;
    if (!slideLeft) {
      step.x = x;
      step.y = p.y;
      step.z = z;
      slideLeft = true;
    }
    const far = Math.hypot(x - step.x, p.y - step.y, z - step.z);
    for (const q of TOUCH) {
      const fx = tx * q.front,
        fz = tz * q.front;
      if (far > 0.8) mark(step.x + fx, step.y + q.y, step.z + fz, x + fx, p.y + q.y, z + fz, q.w);
      // the piece between the last mark and the hero
      else line(step.x + fx, step.y + q.y, step.z + fz, x + fx, p.y + q.y, z + fz, q.w, YELLOW, 1, 0, 1, 0.7);
      const cx = x + fx,
        cz = z + fz;
      flat(GLOW, cx + nx * 0.1, p.y + q.y, cz + nz * 0.1, nx, 0, nz, 0, 1.5, 1.5, ORANGE, rnd(0.55, 0.8), 0.1);
      flat(STAR, cx + nx * 0.1, p.y + q.y, cz + nz * 0.1, 0, 0, 0, rnd(0, 3), 0.55, 0.55, YELLOW, rnd(0.6, 1), 0.3);
    }
    if (far > 0.8) {
      step.x = x;
      step.y = p.y;
      step.z = z;
    }
    slideDebt += dt * much * (170 + speed * 11);
    for (; slideDebt > 1; slideDebt--) {
      const q = Math.random() < TOUCH[0].part ? TOUCH[0] : TOUCH[1],
        back = rnd(0, dt), // spread over the frame, so a fast slide has no gaps
        k = rnd(0.15, 1) ** 1.5,
        v = speed * (0.6 - 1.1 * k),
        out = rnd(0.2, 5.5) * (1.2 - k);
      spark(
        x + tx * q.front - p.vx * back,
        p.y + q.y - p.vy * back,
        z + tz * q.front - p.vz * back,
        tx * v + nx * out,
        rnd(-2, 7),
        tz * v + nz * out,
        Math.random() < 0.4 ? YELLOW : ORANGE,
        rnd(0.25, 0.7),
        rnd(0.025, 0.06),
        rnd(0.045, 0.11),
      );
    }
  }

  function drawTrail(dt, p, speed) {
    hot += ((speed >= FAST ? 1 : 0) - hot) * Math.min(1, 8 * dt);
    const last = trail[head];
    for (const o of trail) o.t += dt;
    if (last.t > 5 || Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) > 0.4) {
      head = (head + 1) % TRAIL;
      const o = trail[head],
        v = speed || 1;
      o.x = p.x;
      o.y = p.y;
      o.z = p.z;
      o.sx = -p.vz / v;
      o.sz = p.vx / v;
      o.t = 0;
      o.hot = hot;
      o.a = clamp((speed - 8) / 8, 0, 1);
    }
    // two thin ribbons, one from each side of the hero
    const long = 0.5,
      v = speed || 1;
    for (let s = -1; s <= 1; s += 2) {
      const y = s < 0 ? 0.75 : 1.15;
      let ax = p.x - (p.vz / v) * 0.32 * s - (p.vx / v) * 0.45,
        ay = p.y + y,
        az = p.z + (p.vx / v) * 0.32 * s - (p.vz / v) * 0.45;
      for (let i = 0; i < TRAIL; i++) {
        const o = trail[(head - i + TRAIL) % TRAIL];
        if (o.t > long) break;
        if (Math.hypot(o.x - p.x, o.z - p.z) < 0.45) continue; // not through the hero
        const k = 1 - o.t / long,
          bx = o.x + o.sx * 0.32 * s,
          by = o.y + y,
          bz = o.z + o.sz * 0.32 * s;
        mix.copy(k > 0.6 ? CYAN : DEEP).lerp(RED, o.hot);
        line(bx, by, bz, ax, ay, az, 0.05 + 0.13 * k, mix, k * o.a * 0.9, 0, 0.8, 0.5 * k);
        ax = bx;
        ay = by;
        az = bz;
      }
    }
  }
  // thin lines in the air around the way ahead
  function wind(dt, p, speed, camera) {
    windDebt += dt * much * clamp((speed - 14) * 3.2, 0, 45);
    if (windDebt < 1) return;
    ahead.set(p.vx, p.vy * 0.5, p.vz).normalize();
    for (; windDebt >= 1; windDebt--) {
      const a = rnd(0, 6.3),
        r = rnd(3.2, 7),
        s = Math.cos(a) * r,
        d = rnd(9, 20);
      const o = sparks.add();
      o.x = camera.position.x + ahead.x * d - ahead.z * s;
      o.y = Math.max(0.3, camera.position.y + ahead.y * d + Math.sin(a) * r * 0.8);
      o.z = camera.position.z + ahead.z * d + ahead.x * s;
      // almost still in the air. The length comes from the speed
      o.vx = p.vx * 0.06;
      o.vy = p.vy * 0.06;
      o.vz = p.vz * 0.06;
      o.long = 1.6;
      o.c = hot > 0.5 && Math.random() < 0.3 ? RED : CYAN;
      o.t = 0;
      o.life = 0.4;
      o.w = 0.028;
      o.fall = 0;
      o.a = 0.42;
      o.solid = 0.2;
    }
  }

  function drawNumbers(camera) {
    const [S, T, L] = figures.data;
    for (let i = 0; i < numbers.n; i++) {
      const o = numbers.all[i],
        q = o.t / o.life,
        d = camera.position.distanceTo(pos.set(o.x, o.y, o.z)),
        n = clamp(Math.round(o.n), 1, 99999),
        count = n < 10 ? 1 : n < 100 ? 2 : n < 1000 ? 3 : n < 10000 ? 4 : 5,
        // bigger for a bigger number, and never too small to read far away
        base = (0.36 + 0.13 * Math.log10(n) + (o.how === 'ram' ? 0.14 : 0)) * clamp(d / 12, 0.5, 3.2),
        h = base * (1 + 0.8 * Math.max(0, 1 - o.t / 0.12)),
        a = clamp((1 - q) * 3.5, 0, 1),
        c = NUMBER[o.how],
        gap = h * 1.02; // from the middle of one digit to the next
      let rest = n;
      for (let k = 0; k < count; k++) {
        const j = figures.put();
        if (j < 0) return;
        S[j * 4] = o.x;
        S[j * 4 + 1] = o.y;
        S[j * 4 + 2] = o.z;
        S[j * 4 + 3] = h;
        T[j * 4] = c.r;
        T[j * 4 + 1] = c.g;
        T[j * 4 + 2] = c.b;
        T[j * 4 + 3] = a;
        L[j * 4] = ((count - 1) / 2 - k) * gap + o.side * (0.3 + q * 0.6) * base * 1.5;
        L[j * 4 + 1] = (1 - (1 - q) ** 2) * 1.3 * clamp(d / 12, 0.6, 2.5);
        L[j * 4 + 2] = h * 0.75;
        L[j * 4 + 3] = rest % 10;
        rest = Math.floor(rest / 10);
      }
    }
  }

  // writes a turned and stretched thing straight into the list of an instanced mesh
  function drawGems(time, gems, camera) {
    const m = crystals.instanceMatrix.array,
      n = Math.min(GEMS, gems.length);
    for (let i = 0; i < n; i++) {
      const q = gems[i],
        a = time * (q.pull ? 9 : 2.4) + q.id * 1.7,
        k = Math.min(1, 0.3 + q.t * 4) * (q.pull ? 0.8 : 1),
        c = Math.cos(a) * k,
        s = Math.sin(a) * k,
        y = q.y + 0.1 + (q.pull ? 0 : Math.sin(time * 3 + q.id) * 0.14),
        j = i * 16;
      m[j] = c;
      m[j + 2] = -s;
      m[j + 5] = k;
      m[j + 8] = s;
      m[j + 10] = c;
      m[j + 12] = q.x;
      m[j + 13] = y;
      m[j + 14] = q.z;
      m[j + 15] = 1;
      if (much > 0.5 && Math.abs(q.x - camera.position.x) + Math.abs(q.z - camera.position.z) < 45)
        flat(GLOW, q.x, y, q.z, 0, 0, 0, 0, 0.75, 0.75, BLUE, 0.4, 0);
    }
    crystals.count = n;
    crystals.visible = n > 0;
    crystals.instanceMatrix.needsUpdate = true;
  }

  return {
    event(e, p) {
      on[e.type]?.(e, p);
    },
    update(dt, time, game, camera) {
      const { p } = game,
        speed = Math.hypot(p.vx, p.vz);
      city = game.city;
      // a jump this long is a new run, not a move
      if (was.set && Math.hypot(p.x - was.x, p.z - was.z) > 8) for (const o of trail) o.t = 9;
      const mx = was.set ? p.x - was.x : 0,
        my = was.set ? p.y - was.y : 0,
        mz = was.set ? p.z - was.z : 0;
      was.x = p.x;
      was.y = p.y;
      was.z = p.z;
      was.set = true;
      for (const q of pools) q.age(dt);

      // the oldest marks are under the newer ones
      for (let i = 0; i < marks.n; i++) {
        const o = marks.all[i],
          k = o.t / o.life;
        if (k < 0.25) mix.copy(YELLOW).lerp(ORANGE, k * 4);
        else mix.copy(ORANGE).lerp(EMBER, (k - 0.25) / 0.75);
        const a = 1 - k * k;
        line(o.ax, o.ay, o.az, o.bx, o.by, o.bz, o.w * (1.1 - 0.6 * k), mix, a, 0, 0.9, Math.max(0, 0.7 - k * 4));
      }
      if (p.wall) slide(dt, p, speed);
      else slideLeft = false;
      drawTrail(dt, p, speed);
      if (dt > 0) wind(dt, p, speed, camera);
      if (speed >= FAST && !quick) {
        quick = true;
        // a dash has its own ring
        if (p.dash <= 0) ring(p.x, p.y + 1, p.z, p.vx / speed, 0, p.vz / speed, RED, 0.4, 0.5, 2.6, 0.9);
      } else if (speed < FAST - 2) quick = false;

      for (let i = 0; i < sparks.n; i++) {
        const o = sparks.all[i],
          k = 1 - o.t / o.life;
        o.vy -= o.fall * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.z += o.vz * dt;
        if (o.y < 0.03 && o.vy < 0) {
          o.y = 0.03;
          o.vy *= -0.4;
        }
        const l = o.long;
        line(
          o.x - o.vx * l,
          o.y - o.vy * l,
          o.z - o.vz * l,
          o.x,
          o.y,
          o.z,
          o.w * (0.35 + 0.65 * k), // gets thinner, because a faded orange looks brown
          o.c,
          o.a * Math.min(1, k * 5),
          1,
          o.solid,
          k,
        );
      }
      for (const b of game.bullets) {
        // not longer than the way it has flown, or it would start behind the hero
        const l = Math.min(0.05, b.t);
        line(b.x - b.vx * l, b.y - b.vy * l, b.z - b.vz * l, b.x, b.y, b.z, 0.17, RED, 1, 0.9, 0.9, 0.55);
        flat(GLOW, b.x, b.y, b.z, 0, 0, 0, 0, 0.6, 0.6, RED, 0.6, 0);
      }
      for (let i = 0; i < puffs.n; i++) {
        const o = puffs.all[i],
          k = o.t / o.life,
          w = o.from + (o.to - o.from) * (1 - (1 - k) ** 2);
        o.vy -= o.fall * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.z += o.vz * dt;
        if (o.follow) {
          o.x += mx;
          o.y += my;
          o.z += mz;
        }
        const a = o.a * (o.kind === PIXEL ? Math.min(1, (1 - k) * 3) : (1 - k) ** 1.2);
        flat(o.kind, o.x, o.y, o.z, o.nx, o.ny, o.nz, o.spin, w, o.tall || w, o.c, a, o.solid);
      }
      for (let i = 0; i < bits.n; i++) {
        const o = bits.all[i];
        o.vy -= 24 * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.z += o.vz * dt;
        o.turn += o.spin * dt;
        if (o.y < o.floor + o.size * 0.6 && o.vy < 0) {
          o.y = o.floor + o.size * 0.6;
          o.vy *= -0.35;
          o.vx *= 0.6;
          o.vz *= 0.6;
          o.spin *= 0.5;
        }
        turn.setFromAxisAngle(axis.set(o.ax, 0.5, o.az).normalize(), o.turn);
        size.setScalar(o.size * Math.min(1, (1 - o.t / o.life) * 4));
        pieces.setMatrixAt(i, matrix.compose(pos.set(o.x, o.y, o.z), turn, size));
        pieces.setColorAt(i, o.c);
      }
      pieces.count = bits.n;
      pieces.visible = bits.n > 0;
      pieces.instanceMatrix.needsUpdate = pieces.instanceColor.needsUpdate = bits.n > 0;
      drawGems(time, game.gems, camera);
      drawNumbers(camera);
      lines.send();
      flats.send();
      figures.send();
    },
    quality(level) {
      much = level === 'low' ? 0.5 : level === 'medium' ? 0.75 : 1;
      // the numbers are never cut: they tell how the player is doing
      for (const p of pools)
        if (p !== numbers) {
          p.top = Math.floor(p.all.length * much);
          p.n = Math.min(p.n, p.top);
        }
    },
    reset,
  };
}
