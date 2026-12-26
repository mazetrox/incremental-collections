// How the hero and the zombies look and move. The rules are in core.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const { PI, sin, cos, abs, min, max, hypot, atan2, exp } = Math;
const RED = '#ff1428',
  DARK_RED = '#d00c22',
  WHITE = '#eef4ff',
  BLACK = '#12143a',
  CYAN = '#22b4ff';

// ---------- building blocks ----------
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d),
  ball = (r, a = 10, b = 8) => new THREE.SphereGeometry(r, a, b),
  tube = (top, bottom, h, n = 7) => new THREE.CylinderGeometry(top, bottom, h, n),
  spike = (r, h, n = 4) => new THREE.ConeGeometry(r, h, n);

// one coloured piece. `kind` is three numbers for the shader, the same for every corner of the piece
function piece(geo, colour, kind, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]) {
  const g = geo.index ? geo.toNonIndexed() : geo,
    c = new THREE.Color(colour),
    n = g.attributes.position.count,
    colours = new Float32Array(n * 3),
    kinds = new Float32Array(n * 3);
  g.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
      new THREE.Vector3(...size),
    ),
  );
  for (let i = 0; i < n; i++) {
    c.toArray(colours, i * 3);
    kinds.set(kind, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  g.setAttribute('kind', new THREE.BufferAttribute(kinds, 3));
  g.deleteAttribute('uv');
  return g;
}

// Toon-like light: a bright edge, some light of its own, and glowing parts. All in one material, so one draw call.
// `lit` is GLSL that may change `glow` (vec3) at the end
function material(uniforms, { vertexHead = '', vertexBody = '', colour = '', lit = '' }) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 kind;\nvarying vec3 vKind;\n${vertexHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvKind = kind;\n${vertexBody}`)
      .replace('#include <color_vertex>', `#include <color_vertex>\n${colour}`);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vKind;\nuniform vec3 rim;\nuniform float own;\n${lit ? vertexHead.replace(/attribute.*/g, '') : ''}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `vec3 glow = diffuseColor.rgb * (own + vKind.y);
        diffuseColor.rgb *= 1.0 - min(vKind.y, 1.0);
        float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6);
        glow += rim * edge * (1.0 - min(vKind.y, 1.0));
        ${lit}
        totalEmissiveRadiance += glow;`,
      );
  };
  return m;
}

// ---------- hero ----------
// The hero looks to -z, his right hand is at +x. The skeleton: name, parent, place
const BONES = [
    ['body', null, 0, 0.8, 0],
    ['torso', 'body', 0, 0, 0],
    ['head', 'torso', 0, 0.68, -0.02],
    ['armR', 'torso', 0.39, 0.46, 0],
    ['foreR', 'armR', 0, -0.3, 0],
    ['armL', 'torso', -0.39, 0.46, 0],
    ['foreL', 'armL', 0, -0.3, 0],
    ['legR', 'body', 0.18, 0, 0],
    ['shinR', 'legR', 0, -0.36, 0],
    ['footR', 'shinR', 0, -0.3, 0],
    ['legL', 'body', -0.18, 0, 0],
    ['shinL', 'legL', 0, -0.36, 0],
    ['footL', 'shinL', 0, -0.3, 0],
    ['gun', 'foreR', 0, -0.34, 0],
    ['tail0', 'torso', -0.2, 0.6, 0.24],
    ['tail1', 'tail0', 0, -0.26, 0],
    ['tail2', 'tail1', 0, -0.26, 0],
    ['tail3', 'tail2', 0, -0.26, 0],
  ],
  BONE = Object.fromEntries(BONES.map(([name], i) => [name, i]));

function heroBody() {
  const all = [],
    add = (bone, geo, colour, at, turn, size, glow = 0) =>
      all.push([bone, piece(geo, colour, [0, glow, 0], at, turn, size)]),
    lamp = (bone, glow, geo, colour, at, turn, size) => add(bone, geo, colour, at, turn, size, glow);
  // hips and jacket
  add('body', tube(0.3, 0.25, 0.24, 8), BLACK, [0, 0, 0], [0, PI / 8, 0], [1.05, 1, 0.85]);
  add('torso', tube(0.43, 0.33, 0.56, 8), RED, [0, 0.33, 0], [0, PI / 8, 0], [1.06, 1, 0.8]);
  add('torso', tube(0.35, 0.37, 0.12, 8), '#0c1030', [0, 0.06, 0], [0, PI / 8, 0], [1.04, 1, 0.84]);
  add('torso', tube(0.24, 0.36, 0.13, 8), WHITE, [0, 0.62, 0], [0, PI / 8, 0], [1.05, 1, 0.92]);
  // the back is what one sees most: two glowing arrows and a line down the spine
  for (const s of [-1, 1])
    for (const y of [0.24, 0.41])
      lamp(
        'torso',
        1.5,
        box(0.27, 0.075, 0.05),
        '#46d2ff',
        [s * 0.1, y, 0.31 + (y - 0.24) * 0.2],
        [-0.13, 0, s * -0.65],
      );
  for (const s of [-1, 1]) {
    add('torso', box(0.1, 0.5, 0.06), WHITE, [s * 0.27, 0.34, 0.27], [-0.13, s * 0.5, s * -0.12]);
    // ... and lights on the chest
    lamp('torso', 1.2, box(0.05, 0.3, 0.05), CYAN, [s * 0.15, 0.32, -0.33], [0.16, 0, 0]);
  }
  // helmet
  add('head', new THREE.IcosahedronGeometry(0.41, 2), WHITE, [0, 0.24, 0]);
  add('head', new THREE.SphereGeometry(0.425, 12, 8, PI * 1.02, PI * 0.96, 0.98, 1.0), '#0c1030', [0, 0.24, 0]);
  lamp('head', 1.1, new THREE.SphereGeometry(0.445, 12, 5, PI * 1.05, PI * 0.9, 1.1, 0.74), '#0aa2ff', [0, 0.24, 0]);
  lamp('head', 1.4, new THREE.SphereGeometry(0.455, 4, 2, PI * 1.2, 0.45, 1.18, 0.2), '#d8f8ff', [0, 0.24, 0]);
  add('head', box(0.34, 0.13, 0.14), RED, [0, -0.05, -0.3], [-0.3, 0, 0]);
  lamp('head', 1.3, box(0.36, 0.06, 0.08), CYAN, [0, 0.07, 0.36], [0.35, 0, 0]);
  for (const s of [-1, 1]) {
    add('head', tube(0.14, 0.14, 0.09, 8), RED, [s * 0.42, 0.21, 0.05], [0, 0, PI / 2]);
    lamp('head', 1.3, tube(0.07, 0.07, 0.03, 8), CYAN, [s * 0.475, 0.21, 0.05], [0, 0, PI / 2]);
  }
  // red spikes from the forehead to the neck
  for (let i = 0; i < 6; i++) {
    const a = -0.6 + i * 0.44,
      h = 0.36 - abs(i - 2.3) * 0.04;
    add('head', spike(0.1, h), RED, [0, 0.24 + cos(a) * 0.52, sin(a) * 0.52], [a, 0, 0], [0.75, 1, 1.5]);
    // a row on both sides too, so that they show from behind
    if (i % 2)
      for (const s of [-1, 1]) {
        const at = new THREE.Vector3(0, 0.49, 0).applyEuler(new THREE.Euler(a, 0, -s * 0.55, 'XZY'));
        at.y += 0.24;
        add('head', spike(0.095, 0.27), RED, at.toArray(), [a, 0, -s * 0.55 * cos(a * 0.5)]);
      }
  }
  for (const side of ['R', 'L']) {
    const s = side === 'R' ? 1 : -1;
    add('arm' + side, ball(0.17, 7, 5), RED);
    add('arm' + side, tube(0.155, 0.135, 0.3), RED, [0, -0.15, 0]);
    lamp('arm' + side, 1.4, tube(0.158, 0.153, 0.05), CYAN, [0, -0.17, 0]);
    add('fore' + side, tube(0.14, 0.12, 0.24), DARK_RED, [0, -0.12, 0]);
    add('fore' + side, tube(0.15, 0.15, 0.07), WHITE, [0, -0.23, 0]);
    add('fore' + side, new THREE.IcosahedronGeometry(0.14, 1), WHITE, [0, -0.33, 0]);
    add('leg' + side, tube(0.175, 0.145, 0.38), BLACK, [0, -0.17, 0]);
    lamp('leg' + side, 0.9, box(0.03, 0.26, 0.07), RED, [s * 0.16, -0.17, 0], [0, 0, s * 0.07]);
    add('shin' + side, tube(0.145, 0.13, 0.24), BLACK, [0, -0.08, 0]);
    add('shin' + side, box(0.22, 0.16, 0.09), WHITE, [0, 0.01, -0.14], [0.15, 0, 0]);
    // big boots with light under the soles and on the heels
    add('shin' + side, tube(0.19, 0.17, 0.17, 8), RED, [0, -0.23, 0]);
    add('foot' + side, box(0.29, 0.17, 0.46), '#d5def5', [0, -0.01, -0.07]);
    add('foot' + side, box(0.27, 0.12, 0.14), RED, [0, 0.0, -0.27]);
    add('foot' + side, box(0.31, 0.055, 0.52), '#0c1030', [0, -0.112, -0.07]);
    lamp('foot' + side, 1.3, box(0.2, 0.03, 0.4), CYAN, [0, -0.14, -0.07]);
    lamp('foot' + side, 1.3, box(0.15, 0.08, 0.03), CYAN, [0, 0.01, 0.17]);
  }
  // the pistol points along the arm
  add('gun', box(0.13, 0.5, 0.17), '#5570cc', [0, -0.16, -0.08]);
  add('gun', box(0.16, 0.2, 0.13), WHITE, [0, -0.08, -0.14]);
  add('gun', box(0.1, 0.13, 0.22), '#28357e', [0, 0.02, 0.06], [0.2, 0, 0]);
  lamp('gun', 0.7, box(0.14, 0.3, 0.045), RED, [0, -0.22, -0.18]);
  lamp('gun', 1.0, tube(0.055, 0.055, 0.05, 6), '#ff5a6a', [0, -0.43, -0.08]);
  // scarf: tail0 to tail3, wider and brighter towards the end
  add('torso', tube(0.31, 0.34, 0.12, 8), DARK_RED, [0, 0.63, 0], [0.08, 0, 0]);
  for (let i = 0; i < 4; i++) {
    add('tail' + i, box(0.17 + i * 0.03, 0.28, 0.045), RED, [0, -0.13, 0], undefined, undefined, 0.15);
    lamp('tail' + i, 1.1, box(0.05, 0.27, 0.055), '#ffd0d6', [0.05 + i * 0.012, -0.13, 0]);
  }
  // every piece belongs to one bone
  for (const [bone, g] of all) {
    const n = g.attributes.position.count,
      index = new Uint16Array(n * 4),
      weight = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      index[i * 4] = BONE[bone];
      weight[i * 4] = 1;
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  }
  return mergeGeometries(all.map(([, g]) => g));
}

// A pose is a list of angles. Left and right limbs use the same signs (out: away from the body), so a pose can be
// mirrored by swapping them.
// x y z: moves the hips. lean: forward. roll: to the right. yaw: to the left. t: torso. h: head
// a: right arm, b: left arm. ax forward, ay across the chest, az out, ae elbow
// l: right leg, m: left leg. lx forward, ly toes out, lz out, lk knee, lf toes up, lr ankle out
const KEYS =
    'x y z lean roll yaw tlean troll tyaw hlean hroll hyaw ax ay az ae bx by bz be lx ly lz lk lf lr mx my mz mk mf mr'.split(
      ' ',
    ),
  K = Object.fromEntries(KEYS.map((k, i) => [k, i])),
  LIMB = [
    ['ax', 'bx', 4],
    ['lx', 'mx', 6],
  ].map(([a, b, n]) => [K[a], K[b], n]),
  MIRROR = ['x', 'roll', 'yaw', 'troll', 'tyaw', 'hroll', 'hyaw'].map((k) => K[k]),
  pose = (o) => Float32Array.from(KEYS, (k) => o[k] || 0);

const IDLE = pose({
    y: -0.03,
    lean: 0.05,
    tyaw: 0.2,
    hyaw: -0.2,
    ax: 0.45,
    az: 0.35,
    ae: 0.9,
    bx: -0.15,
    bz: 0.5,
    be: 0.6,
    lx: -0.05,
    lz: 0.2,
    ly: 0.3,
    lk: 0.15,
    lf: 0.05,
    lr: -0.18,
    mx: 0.25,
    mz: 0.2,
    my: 0.3,
    mk: 0.3,
    mr: -0.18,
  }),
  RISE = pose({
    y: 0.08,
    lean: 0.12,
    tlean: -0.1,
    hlean: -0.2,
    ax: 1.0,
    az: 0.6,
    ae: 0.7,
    bx: 2.5,
    bz: 0.5,
    be: 0.4,
    lx: 1.35,
    lz: 0.12,
    lk: 1.75,
    lf: -0.3,
    mx: -0.45,
    mz: 0.12,
    mk: 0.5,
    mf: -0.7,
  }),
  FALL = pose({
    y: 0.06,
    lean: 0.18,
    tlean: 0.1,
    hlean: 0.15,
    ax: 0.5,
    az: 1.45,
    ae: 0.5,
    bx: 0.3,
    bz: 1.9,
    be: 0.35,
    lx: 0.75,
    lz: 0.35,
    lk: 1.1,
    lf: 0.1,
    mx: 0.1,
    mz: 0.4,
    mk: 0.9,
    mf: -0.2,
  }),
  TUCK = pose({
    y: 0.1,
    tlean: 0.7,
    hlean: 0.4,
    ax: 1.2,
    az: 0.2,
    ae: 1.6,
    bx: 1.2,
    bz: 0.2,
    be: 1.6,
    lx: 1.9,
    lk: 2.2,
    mx: 1.7,
    mk: 2.1,
  }),
  LAND = pose({
    y: -0.3,
    lean: 0.45,
    tlean: 0.15,
    hlean: -0.4,
    ax: 0.7,
    az: 0.9,
    ae: 0.6,
    bx: -0.6,
    bz: 1.0,
    be: 0.4,
    lx: 1.35,
    lz: 0.35,
    ly: 0.2,
    lk: 1.55,
    lf: 0.6,
    lr: -0.3,
    mx: 0.75,
    mz: 0.35,
    my: 0.2,
    mk: 1.6,
    mf: 1.2,
    mr: -0.3,
  }),
  DASH = pose({
    y: 0.06,
    lean: 1.12,
    tlean: 0.1,
    hlean: -0.85,
    ax: 2.7,
    az: 0.12,
    ae: 0.1,
    bx: -0.55,
    bz: 0.35,
    be: 0.1,
    lx: 0.75,
    lk: 1.5,
    lf: -0.5,
    mx: -0.45,
    mk: 0.15,
    mf: -0.9,
  }),
  // The wall is on the left here, 0.6 m away. Left hand and both soles on it, the rest leans out
  WALL_L = pose({
    x: -0.02,
    y: -0.21,
    lean: 0.2,
    roll: 0.8,
    yaw: 0.6,
    tlean: 0.1,
    troll: -0.09,
    tyaw: 0.1,
    hlean: -0.15,
    hroll: -0.45,
    hyaw: -0.6,
    ax: 0.6,
    az: 1.35,
    ae: 0.35,
    bx: 0.14,
    by: 0.37,
    bz: 1.04,
    be: 0.24,
    lx: 0.8,
    ly: 0.49,
    lz: -0.1,
    lk: 0.25,
    lf: -0.18,
    lr: -0.61,
    mx: -0.04,
    my: -0.43,
    mz: -0.03,
    mk: 0.5,
    mf: 0.7,
    mr: 0.8,
  }),
  WALL_R = WALL_L.slice();
for (const i of MIRROR) WALL_R[i] = -WALL_L[i];
for (const [a, b, n] of LIMB)
  for (let i = 0; i < n; i++) {
    WALL_R[a + i] = WALL_L[b + i];
    WALL_R[b + i] = WALL_L[a + i];
  }

export function heroLook(scene) {
  const g = new THREE.Group(),
    bones = BONES.map(() => new THREE.Bone()),
    bone = Object.fromEntries(BONES.map(([name], i) => [name, bones[i]])),
    none = new THREE.Matrix4(),
    u = { rim: { value: new THREE.Color() }, own: { value: 0.42 }, blink: { value: 0 } },
    mesh = new THREE.SkinnedMesh(
      heroBody(),
      material(u, {
        vertexHead: 'uniform float blink;',
        lit: 'glow = mix(glow, vec3(1.0, 0.75, 0.8), blink);',
      }),
    );
  BONES.forEach(([, parent, x, y, z], i) => {
    (parent ? bone[parent] : g).add(bones[i]);
    bones[i].position.set(x, y, z);
  });
  // legs, arms and the body: turned around z last, so a lean to the side is a lean of the whole hero
  bone.body.rotation.order = 'ZXY';
  for (const n of ['armR', 'armL', 'legR', 'legL']) bone[n].rotation.order = 'YXZ';
  mesh.bind(
    new THREE.Skeleton(
      bones,
      bones.map(() => none),
    ),
    none,
  );
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  // shines through a crowd, so the player never loses the hero. Its depth is moved a little towards the camera:
  // the hero's own arms and legs do not count as something in front
  const through = new THREE.MeshBasicMaterial({
    color: '#ff4d6d',
    transparent: true,
    opacity: 0.8,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    fog: false,
  });
  through.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 nearer = projectionMatrix * vec4(mvPosition.xyz + vec3(0.0, 0.0, 0.9), 1.0);
      gl_Position.z = nearer.z / nearer.w * gl_Position.w;`,
    );
  };
  const ghost = new THREE.SkinnedMesh(mesh.geometry, through);
  ghost.bind(mesh.skeleton, none);
  ghost.frustumCulled = false;
  ghost.renderOrder = 40;
  g.add(mesh, ghost);
  scene.add(g);

  const now = IDLE.slice(),
    goal = IDLE.slice(),
    slow = new THREE.Color('#5fb4ff').multiplyScalar(0.6),
    fast = new THREE.Color('#7fd8ff').multiplyScalar(1.9),
    aim = new THREE.Quaternion(),
    held = new THREE.Quaternion(),
    around = new THREE.Euler(0, 0, 0, 'YXZ'),
    tail = [0, 0, 0, 0],
    side = [0, 0, 0, 0];
  let face = null,
    turn = 0, // how fast the hero turns
    step = 0, // where in the running step
    time = 0,
    wasGround = true,
    wasAir = 0,
    wasHp = 0,
    fallen = 0, // speed down in the last frame
    land = 0,
    flip = 0,
    squash = 0,
    bounce = 0,
    dash = 0,
    shine = 0,
    blink = 0,
    aimFor = 0,
    aimYaw = 0,
    aimDown = 0,
    kick = 0,
    left = false; // is the gun in the left hand?

  function run(speed) {
    const s = sin(step),
      c = cos(step),
      big = min(1, 0.35 + speed / 14);
    goal.fill(0);
    goal[K.y] = -0.05 - 0.08 * cos(step * 2) * big;
    goal[K.lean] = 0.14 + min(0.4, speed * 0.018);
    goal[K.roll] = 0.07 * s;
    goal[K.tyaw] = -0.32 * s * big;
    goal[K.hyaw] = 0.3 * s * big;
    goal[K.hlean] = -0.22;
    goal[K.lx] = 0.25 + 1.05 * s * big;
    goal[K.lk] = 0.3 + 1.45 * max(0, c) * big;
    goal[K.lf] = 0.35 * s;
    goal[K.mx] = 0.25 - 1.05 * s * big;
    goal[K.mk] = 0.3 + 1.45 * max(0, -c) * big;
    goal[K.mf] = -0.35 * s;
    goal[K.lz] = goal[K.mz] = 0.07;
    // the hand with the gun stays more in front
    goal[K.ax] = 0.5 - 0.6 * s * big;
    goal[K.ae] = 1.35;
    goal[K.az] = 0.35;
    goal[K.bx] = 0.05 + 1.15 * s * big;
    goal[K.be] = 1.35;
    goal[K.bz] = 0.35;
  }

  function limbs(arm, fore, i, s) {
    arm.rotation.set(now[i], s * now[i + 1], s * now[i + 2]);
    fore.rotation.x = now[i + 3];
  }
  function legs(leg, shin, foot, i, s) {
    leg.rotation.set(now[i], -s * now[i + 1], s * now[i + 2]);
    shin.rotation.x = -now[i + 3];
    foot.rotation.set(now[i + 4], 0, s * now[i + 5]);
  }

  return {
    g,
    hide(yes) {
      g.visible = !yes;
    },
    // the gun points there for a moment. dx, dz: from the shot event, shorter than 1 when it also goes down
    shot(dx, dz) {
      aimYaw = atan2(-dx, -dz);
      aimDown = Math.acos(min(1, hypot(dx, dz)));
      aimFor = 0.45;
      kick = 1;
    },
    update(dt, p, speed) {
      time += dt;
      // place and turning
      if (face === null) face = p.face;
      let d = p.face - face;
      d -= Math.round(d / (2 * PI)) * 2 * PI;
      const move = d * (1 - exp(-(p.wall ? 20 : 13) * dt));
      face += move;
      if (dt > 0) turn += (max(-4, min(4, move / dt)) - turn) * (1 - exp(-10 * dt));
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = face;

      // what just happened?
      if (p.ground && !wasGround) {
        land = fallen > 9 ? 0.2 : 0.1;
        bounce -= min(5, fallen * 0.28);
        flip = 0;
      }
      if (!p.ground && wasGround && p.vy > 5) bounce += 3.2;
      if (p.air > wasAir) {
        flip = 1;
        bounce += 2;
      }
      if (p.wall) flip = 0;
      if (p.hp < wasHp) blink = 0.4;
      wasGround = p.ground;
      wasAir = p.air;
      wasHp = p.hp;
      fallen = -p.vy;
      land -= dt;
      blink -= dt;
      flip = max(0, flip - dt / 0.42);
      // a spring: flat after a landing, long after a jump
      bounce += (-squash * 420 - bounce * 17) * dt;
      squash = max(-0.35, min(0.3, squash + bounce * dt));
      dash += ((p.dash > 0 ? 1 : 0) - dash) * (1 - exp(-(p.dash > 0 ? 40 : 14) * dt));

      // choose the pose
      let quick = 17;
      step += dt * 2 * PI * (0.9 + speed * 0.105);
      if (p.wall) {
        const w = p.wall,
          onLeft = w.nx * cos(p.face) - w.nz * sin(p.face) > 0,
          k = sin(time * 9);
        goal.set(onLeft ? WALL_L : WALL_R);
        goal[K.y] += 0.025 * k;
        goal[K.lean] += 0.03 * sin(time * 6.3);
        goal[onLeft ? K.az : K.bz] += 0.14 * sin(time * 7);
        // the free hand has the gun
        left = !onLeft;
        quick = 22;
      } else {
        left = false;
        if (p.dash > 0) {
          goal.set(DASH);
          quick = 34;
        } else if (!p.ground && (flip > 0.25 || p.late > 0.07)) {
          goal.set(flip > 0.25 ? TUCK : p.vy > -2 ? RISE : FALL);
          if (p.vy < -2) {
            goal[K.az] += 0.25 * sin(time * 17);
            goal[K.bz] -= 0.25 * sin(time * 17 + 1);
          }
        } else if (land > 0) {
          goal.set(LAND);
          quick = 30;
        } else if (speed > 1.2) {
          run(speed);
          quick = 30;
        } else {
          goal.set(IDLE);
          goal[K.y] += 0.02 * sin(time * 3);
          goal[K.tlean] += 0.04 * sin(time * 3);
          goal[K.hyaw] += 0.25 * sin(time * 0.9);
          goal[K.az] += 0.06 * sin(time * 3 + 1);
          goal[K.bz] += 0.06 * sin(time * 3 + 1);
          quick = 14;
        }
        // leans into turns
        goal[K.roll] -= turn * (p.ground ? 0.11 : 0.05);
      }
      const k = 1 - exp(-quick * dt);
      for (let i = 0; i < now.length; i++) now[i] += (goal[i] - now[i]) * k;

      // put it on the skeleton
      const { body, torso, head } = bone;
      body.position.set(now[K.x], 0.8 + now[K.y], now[K.z]);
      // a flip goes once around, fast at first
      body.rotation.set(-now[K.lean] - flip * flip * (3 - 2 * flip) * -2 * PI, now[K.yaw], -now[K.roll]);
      torso.rotation.set(-now[K.tlean], now[K.tyaw], -now[K.troll]);
      head.rotation.set(-now[K.hlean], now[K.hyaw], -now[K.hroll]);
      limbs(bone.armR, bone.foreR, K.ax, 1);
      limbs(bone.armL, bone.foreL, K.bx, -1);
      legs(bone.legR, bone.shinR, bone.footR, K.lx, 1);
      legs(bone.legL, bone.shinL, bone.footL, K.mx, -1);
      const hand = left ? bone.foreL : bone.foreR;
      if (bone.gun.parent !== hand) hand.add(bone.gun);

      // shooting: the arm goes straight to the target, whatever the body is doing
      aimFor -= dt;
      kick *= exp(-13 * dt);
      if (aimFor > 0) {
        const arm = left ? bone.armL : bone.armR,
          fore = left ? bone.foreL : bone.foreR,
          part = min(1, aimFor / 0.15);
        let look = aimYaw - face;
        look -= Math.round(look / (2 * PI)) * 2 * PI;
        if (flip === 0) torso.rotation.y += max(-0.7, min(0.7, look * 0.45)) * part;
        head.rotation.y += max(-0.6, min(0.6, look * 0.3)) * part;
        held.copy(body.quaternion).multiply(torso.quaternion).invert();
        // only on walls and in the air it aims down
        around.set(PI / 2 - (p.y > 2 ? aimDown : 0) + kick * 0.45, look, 0);
        aim.setFromEuler(around).premultiply(held);
        arm.quaternion.slerp(aim, part);
        fore.rotation.x += (kick * 0.25 - fore.rotation.x) * part;
      }

      // the scarf hangs down, and flies back with speed. Every piece follows the one before it
      const back = atan2(speed + 0.5, max(1.5, 6 + p.vy * 0.7)),
        wave = 0.06 + min(0.3, speed * 0.016);
      for (let i = 0; i < 4; i++) {
        const want = i ? tail[i - 1] : back,
          sway = i ? side[i - 1] : max(-0.9, min(0.9, turn * 0.22)),
          q = 1 - exp(-(26 - i * 4) * dt);
        tail[i] += (want - tail[i]) * q;
        side[i] += (sway - side[i]) * q;
        const t = bones[BONE.tail0 + i].rotation,
          w = sin(time * (5 + speed * 0.6) - i * 1.15) * wave * (0.5 + i * 0.4);
        if (i) t.set(tail[i - 1] - tail[i] + w, 0, side[i] - side[i - 1] + w * 0.5);
        else t.set(-tail[0] + now[K.lean] + now[K.tlean] + w, 0, now[K.roll] + now[K.troll] + side[0]);
      }

      g.scale.set(1 - squash * 0.5 - dash * 0.12, 1 + squash - dash * 0.1, 1 - squash * 0.5 + dash * 0.4);
      // fast enough to knock zombies over: a brighter edge
      shine += ((speed >= 17 ? 1 : 0) - shine) * (1 - exp(-8 * dt));
      u.rim.value.lerpColors(slow, fast, shine * (0.85 + 0.15 * sin(time * 20)));
      u.blink.value = blink > 0 && sin(blink * 55) > 0 ? 0.75 : 0;
    },
  };
}

// ---------- horde ----------
// Numbers for the shader: which limb a corner belongs to
const TRUNK = 0,
  HEAD = 1,
  ARM_R = 2,
  ARM_L = 3,
  LEG_R = 4,
  LEG_L = 5,
  SHIN_R = 6,
  SHIN_L = 7;
// ... and which colour changes from zombie to zombie
const CLOTH = 1,
  SKIN = 2;

// simple: for the ones far away
function zombieBody(simple) {
  const all = [],
    skin = '#62e08c',
    steel = '#6a80c8',
    add = (limb, geo, colour, at, turn, size, tint = 0, glow = 0) =>
      all.push(piece(geo, colour, [limb, glow, tint], at, turn, size)),
    fine = (...a) => simple || add(...a),
    n = simple ? 5 : 7;
  // hunched trunk in a torn shirt
  add(TRUNK, tube(0.4, 0.27, 0.74, n), '#ffffff', [0, 1.16, -0.1], [-0.45, 0, 0], [1, 1, 0.75], CLOTH);
  add(TRUNK, box(0.42, 0.22, 0.32), '#24306e', [0, 0.82, 0.03]);
  add(TRUNK, box(0.42, 0.36, 0.18), steel, [0, 1.32, 0.2], [-0.45, 0, 0]);
  add(TRUNK, box(0.24, 0.24, 0.05), '#ff0a1e', [0, 1.35, 0.31], [-0.45, 0, 0], undefined, 0, 0.75);
  for (let i = 0; i < 4; i++)
    fine(TRUNK, spike(0.12, 0.26, 3), '#ffffff', [-0.24 + i * 0.16, 0.76, -0.1], [PI, i, 0], undefined, CLOTH);
  fine(TRUNK, box(0.2, 0.2, 0.05), skin, [-0.14, 1.12, -0.42], [-0.45, 0, 0.4], undefined, SKIN);
  // a big head with one large robot eye, a small eye and a steel jaw
  add(
    HEAD,
    new THREE.IcosahedronGeometry(0.38, simple ? 0 : 1),
    skin,
    [0, 1.8, -0.36],
    [0, 0, 0.1],
    [1, 1.04, 0.9],
    SKIN,
  );
  add(HEAD, box(0.42, 0.16, 0.36), steel, [0, 1.47, -0.5], [-0.25, 0, 0.1]);
  add(HEAD, box(0.36, 0.1, 0.1), '#1a0a28', [0, 1.59, -0.66], [0, 0, 0.1]);
  for (const x of [-0.12, 0.01, 0.13]) fine(HEAD, box(0.065, 0.08, 0.05), '#f0f6ff', [x, 1.57, -0.71], [0, 0, 0.1]);
  add(HEAD, box(0.26, 0.3, 0.44), '#5a70c4', [0.22, 1.9, -0.4], [0, 0, 0.1]);
  add(
    HEAD,
    simple ? box(0.28, 0.28, 0.12) : ball(0.165, 8, 6),
    '#ff0a1e',
    [0.16, 1.84, -0.66],
    undefined,
    undefined,
    0,
    0.7,
  );
  fine(HEAD, box(0.07, 0.07, 0.05), '#ffd0c8', [0.2, 1.91, -0.8], undefined, undefined, 0, 1);
  add(HEAD, box(0.15, 0.08, 0.08), '#ff0a1e', [-0.16, 1.82, -0.68], [0, 0, 0.35], undefined, 0, 0.7);
  for (let i = 0; i < 3; i++)
    fine(
      HEAD,
      spike(0.08, 0.28),
      '#ffffff',
      [-0.08, 2.18 - i * 0.07, -0.36 + i * 0.18],
      [i * 0.5, 0, 0.1],
      undefined,
      CLOTH,
    );
  fine(HEAD, tube(0.02, 0.02, 0.26, 4), '#a5b8f0', [0.3, 2.12, -0.3]);
  fine(HEAD, box(0.07, 0.07, 0.07), '#ff0a1e', [0.3, 2.27, -0.3], undefined, undefined, 0, 0.7);
  // arms reach forward: one of skin, one of steel
  for (const [limb, s, colour, tint] of [
    [ARM_R, 1, skin, SKIN],
    [ARM_L, -1, steel, 0],
  ]) {
    add(limb, tube(0.15, 0.13, 0.3, n), '#ffffff', [s * 0.42, 1.4, -0.3], [PI / 2, 0, 0], undefined, CLOTH);
    add(limb, tube(0.12, 0.09, 0.56, n), colour, [s * 0.42, 1.4, -0.62], [PI / 2, 0, 0], undefined, tint);
    add(limb, box(0.2, 0.1, 0.18), tint ? colour : '#a5b8f0', [s * 0.42, 1.4, -0.96], undefined, undefined, tint);
    for (const x of [-0.07, 0, 0.07])
      fine(
        limb,
        box(0.045, 0.05, 0.16),
        tint ? colour : '#a5b8f0',
        [s * 0.42 + x, 1.37, -1.1],
        [-0.4, 0, 0],
        undefined,
        tint,
      );
  }
  for (const [leg, shin, s] of [
    [LEG_R, SHIN_R, 1],
    [LEG_L, SHIN_L, -1],
  ]) {
    add(leg, tube(0.14, 0.12, 0.42, n), '#24306e', [s * 0.18, 0.6, 0]);
    add(
      shin,
      tube(0.1, 0.09, 0.34, n),
      s > 0 ? '#24306e' : skin,
      [s * 0.18, 0.27, 0],
      undefined,
      undefined,
      s > 0 ? 0 : SKIN,
    );
    add(shin, box(0.2, 0.13, 0.36), '#141b4a', [s * 0.18, 0.065, -0.06]);
  }
  return mergeGeometries(all);
}

// moves the limbs. aMove: step, climbing 0 to 1, flash, born 0 to 1. aLook: colour of the clothes, own number 0 to 1
const HORDE_HEAD = `
  attribute vec4 aMove;
  attribute vec4 aLook;
  varying vec2 vState;
  vec3 pitch(vec3 v, vec3 at, float a) {
    v -= at; float c = cos(a), s = sin(a);
    return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z) + at;
  }
  vec3 tilt(vec3 v, vec3 at, float a) {
    v -= at; float c = cos(a), s = sin(a);
    return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z) + at;
  }`,
  HORDE_BODY = `
  {
    vec3 q = transformed;
    float limb = kind.x, w = aMove.x, climb = aMove.y, own = aLook.w;
    float s = mod(limb, 2.0) < 0.5 ? 1.0 : -1.0, swing = sin(w) * s;
    if (limb > 3.5) {
      if (limb > 5.5) q = pitch(q, vec3(0.0, 0.42, 0.0), -0.2 - max(0.0, cos(w) * s) * 0.9 - climb * 0.7);
      q = pitch(q, vec3(0.0, 0.8, 0.0), 0.12 + swing * 0.62 + climb * (0.7 + swing * 0.3));
    } else {
      if (limb > 1.5) {
        // every zombie holds its arms a bit differently, and they go up and down in turns on a wall
        float up = mix(-0.15 + (s > 0.0 ? own : fract(own * 7.0)) * 0.75 + sin(w * 0.5 + own * 9.0) * 0.12, 1.15 - swing * 0.7, climb);
        q = pitch(q, vec3(0.0, 1.4, -0.12), up);
      } else if (limb > 0.5) {
        q = tilt(q, vec3(0.0, 1.5, -0.3), sin(w + 0.9) * 0.16 + (fract(own * 13.0) - 0.5) * 0.6);
        q = pitch(q, vec3(0.0, 1.5, -0.3), sin(w * 2.0) * 0.08 + climb * 0.4);
      }
      q = tilt(q, vec3(0.0, 0.8, 0.0), sin(w) * 0.13);
      q = pitch(q, vec3(0.0, 0.8, 0.0), climb * 0.4 + sin(w * 2.0) * 0.04);
    }
    q.y += abs(cos(w)) * 0.07 * (1.0 - climb);
    // comes out of the ground, and the picture of it jumps sideways until it is ready
    float fresh = 1.0 - aMove.w;
    q.x += fresh * 0.5 * sign(sin(floor(q.y * 9.0) * 12.9 + floor(aMove.w * 9.0) * 4.1)) * step(0.0, sin(floor(q.y * 9.0) * 78.2 + floor(aMove.w * 12.0)));
    q.y -= fresh * fresh * 2.1;
    transformed = q;
    vState = vec2(aMove.z, fresh);
  }`;

const CLOTHES = ['#3a4fd0', '#a82458', '#6a3ac0', '#c8502a', '#27758e', '#8a93c8', '#d02848'].map(
  (c) => new THREE.Color(c),
);

export function hordeLook(scene, most) {
  const u = { rim: { value: new THREE.Color('#5aa8ff').multiplyScalar(0.7) }, own: { value: 0.48 } },
    skin = material(u, {
      vertexHead: HORDE_HEAD,
      vertexBody: HORDE_BODY,
      colour: `if (kind.z > 1.5) vColor.rgb *= mix(vec3(1.25, 1.05, 0.6), vec3(0.65, 0.95, 1.25), fract(aLook.w * 5.0));
        else if (kind.z > 0.5) vColor.rgb *= aLook.rgb;`,
      lit: `glow = mix(glow, vec3(0.1, 0.75, 1.3) * (0.4 + edge), vState.y * 0.85);
        glow = mix(glow, vec3(1.15), vState.x * 0.85);`,
    }),
    // the shadow has to move like the zombie
    dark = new THREE.MeshDepthMaterial();
  dark.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 kind;\n${HORDE_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${HORDE_BODY}`);
  };
  // two lists: the ones close to the camera, and simpler ones far away
  const lists = [false, true].map((simple) => {
    const geo = zombieBody(simple),
      move = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage),
      look = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aMove', move);
    geo.setAttribute('aLook', look);
    const mesh = new THREE.InstancedMesh(geo, skin, most);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.customDepthMaterial = dark;
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return { mesh, move, look };
  });
  // round dark spots under the feet when there are no real shadows
  const spots = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.62, 9).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({ color: '#020414', transparent: true, opacity: 0.45, depthWrite: false }),
    most,
  );
  spots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  spots.frustumCulled = false;
  spots.count = 0;
  scene.add(spots);

  // where the camera was in the last picture: nothing is made for the ones behind it
  const eye = new THREE.Vector3(),
    ahead = new THREE.Vector3();
  let seen = false,
    close = 20;
  lists[0].mesh.onBeforeRender = (renderer, s, camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    camera.getWorldDirection(ahead);
    seen = true;
  };

  // what is remembered of each zombie: smooth turning, climbing and steps
  const known = new WeakMap(),
    at = new THREE.Vector3(),
    turned = new THREE.Quaternion(),
    angles = new THREE.Euler(0, 0, 0, 'YXZ'),
    size = new THREE.Vector3(),
    m = new THREE.Matrix4();

  return {
    quality(level) {
      close = level === 'low' ? 9 : level === 'medium' ? 18 : 26;
      for (const l of lists) l.mesh.castShadow = level === 'high';
      spots.visible = level !== 'high';
    },
    update(dt, time, zombies) {
      lists[0].mesh.count = lists[1].mesh.count = spots.count = 0;
      for (const e of zombies) {
        let o = known.get(e);
        if (!o) {
          const own = (e.id * 0.618034) % 1;
          o = { own, face: e.face, climb: 0, step: own * 40, spin: 0, cloth: CLOTHES[e.id % CLOTHES.length] };
          known.set(e, o);
        }
        let d = e.face - o.face;
        d -= Math.round(d / (2 * PI)) * 2 * PI;
        o.face += d * (1 - exp(-9 * dt));
        o.climb += ((e.climb ? 1 : 0) - o.climb) * (1 - exp(-12 * dt));
        o.step += dt * (3 + min(8, hypot(e.vx, e.vz)) * 1.5);
        // knocked into the air: heels over head until it is down again
        o.spin = e.rammed && !e.climb && e.vy !== 0 ? min(2 * PI, o.spin + dt * 14) : 0;

        const x = e.x - eye.x,
          y = e.y + 1 - eye.y,
          z = e.z - eye.z;
        if (seen && x * ahead.x + y * ahead.y + z * ahead.z < -4) continue;
        const l = lists[x * x + y * y + z * z < close * close ? 0 : 1],
          i = l.mesh.count;
        if (i >= most) continue;
        l.mesh.count++;
        const big = 0.92 + o.own * 0.2 + (e.id % 17 === 0 ? 0.22 : 0);
        at.set(e.x, e.y, e.z);
        size.set(big * (1 + ((e.id % 5) - 2) * 0.035), big, big);
        angles.set(o.spin, o.face, 0);
        turned.setFromEuler(angles);
        // it turns around its belly, not around its feet
        if (o.spin) {
          at.y += 1 - cos(o.spin);
          at.x += sin(o.face) * -sin(o.spin);
          at.z += cos(o.face) * -sin(o.spin);
        }
        l.mesh.setMatrixAt(i, m.compose(at, turned, size));
        const k = i * 4,
          a = l.move.array,
          b = l.look.array;
        a[k] = o.step;
        a[k + 1] = o.climb;
        a[k + 2] = e.flash;
        a[k + 3] = min(1, e.born / 0.6);
        b[k] = o.cloth.r;
        b[k + 1] = o.cloth.g;
        b[k + 2] = o.cloth.b;
        b[k + 3] = o.own;
        if (spots.visible && !e.climb && !o.spin) {
          m.makeTranslation(e.x, e.y + 0.04, e.z);
          spots.setMatrixAt(spots.count++, m);
        }
      }
      for (const l of lists) l.mesh.instanceMatrix.needsUpdate = l.move.needsUpdate = l.look.needsUpdate = true;
      spots.instanceMatrix.needsUpdate = true;
    },
  };
}
