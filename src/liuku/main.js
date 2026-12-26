// Drawing, camera, sound and input. The rules are in core.js.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import game from './game.json';
import { FAST, FRESH, Game, MOST } from './core.js';
import { floorAt, inside } from './city.js';
import { cityLook } from './look-city.js';
import { heroLook, hordeLook } from './look-people.js';
import { effects } from './look-fx.js';
import { hud } from './hud.js';
import { sounds } from './sfx.js';
import { menus } from '../shared/menus.js';
import { Save } from '../shared/save.js';
import { makeSound } from '../shared/sound.js';
import { touch } from '../touch.js';

const save = new Save({ id: game.id, fresh: FRESH, version: 1 });
const g = new Game(save.load());

// ---------- the picture ----------
const canvas = document.getElementById('view'),
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }),
  scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(66, 1, 0.1, 700),
  sun = new THREE.DirectionalLight('#8ab8ff', 2.4);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
scene.fog = new THREE.FogExp2('#0c2a80', 0.0055);
scene.background = new THREE.Color('#081a55');
scene.add(new THREE.HemisphereLight('#7fa8ff', '#2a1c6a', 1.2), sun, sun.target);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.05;

const composer = new EffectComposer(renderer),
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.45, 0.9);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(bloom);
composer.addPass(new OutputPass());

const city = cityLook(scene),
  hero = heroLook(scene),
  horde = hordeLook(scene, MOST),
  fx = effects(scene),
  top = hud(document.getElementById('hud')),
  sound = makeSound(),
  sfx = sounds(sound);
let level = 'high',
  run = 0;
// shows where the hero comes down, also when there are no shadows
const spot = new THREE.Mesh(
  new THREE.RingGeometry(0.45, 0.62, 28).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: '#9fd4ff', transparent: true, depthWrite: false, fog: false }),
);
// points at the hero through a crowd
const mark = new THREE.Mesh(
  new THREE.ConeGeometry(0.28, 0.5, 4).rotateX(Math.PI),
  new THREE.MeshBasicMaterial({ color: '#ff2d4d', transparent: true, depthTest: false, fog: false, opacity: 0 }),
);
mark.renderOrder = 50;
scene.add(spot, mark);

function size() {
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', size);

// ---------- the camera ----------
const eye = { yaw: 0, pitch: 0.3, x: 0, y: 3, z: 8, far: 8, lean: 0, shake: 0, wide: 0, still: 9, crowd: 0, low: 0 };
function look(dx, dy, speed) {
  eye.yaw -= dx * speed;
  eye.pitch = Math.min(1.2, Math.max(-0.5, eye.pitch + dy * speed));
  eye.still = 0;
}
const near = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
function film(dt, playing) {
  const { p } = g,
    w = p.wall,
    soft = (k) => 1 - Math.exp(-k * dt);
  eye.still += dt;
  if (!playing && ui?.at === 'start') {
    eye.yaw += dt * 0.08;
    eye.pitch = 0.12;
  }
  // on a phone and after a while without looking around, the camera turns to where the hero goes
  if (playing && g.speed > 5 && (touch.on ? eye.still > 0.5 : w && eye.still > 0.25)) {
    const to = w ? Math.atan2(-w.tx, -w.tz) : p.face;
    // not when running towards the camera
    const turn = near(to, eye.yaw);
    if (w || Math.abs(turn) < 2) eye.yaw += turn * soft(w ? 3 : 1.3);
  }
  // follows the hero a little late, up and down later than sideways
  eye.x += (p.x + (w ? w.nx * 1.6 : 0) - eye.x) * soft(16);
  eye.z += (p.z + (w ? w.nz * 1.6 : 0) - eye.z) * soft(16);
  eye.y += (p.y + 2.1 - eye.y) * soft(p.ground ? 10 : 8);
  // higher up when zombies stand around the hero
  let close = 0;
  for (const e of g.zombies) if (Math.abs(e.x - p.x) < 4 && Math.abs(e.z - p.z) < 4) close++;
  eye.crowd += (Math.min(1, close / 8) - eye.crowd) * soft(2.5);
  const pitch = Math.min(1.25, eye.pitch + 0.3 * eye.crowd),
    cp = Math.cos(pitch),
    dx = Math.sin(eye.yaw) * cp,
    dy = Math.sin(pitch),
    dz = Math.cos(eye.yaw) * cp;
  // closer when a building is behind the camera
  let far = 0.8;
  const want = 6.2 + Math.min(1.6, g.speed * 0.05);
  while (far < want && !inside(g.city, eye.x + dx * far, eye.z + dz * far, 0.45, eye.y + dy * far)) far += 0.25;
  eye.far = far < eye.far ? far : eye.far + (far - eye.far) * soft(5);
  eye.shake = Math.max(0, eye.shake - dt * 2.5);
  const s = eye.shake * eye.shake * 0.35,
    r = () => (Math.random() - 0.5) * s;
  camera.position.set(
    eye.x + dx * eye.far + r(),
    Math.max(0.35, eye.y + dy * eye.far + r()),
    eye.z + dz * eye.far + r(),
  );
  // looks a little lower while the skill cards are up, so that they do not cover the feet
  eye.low += ((ui?.picking ? 0.95 : 0) - eye.low) * soft(5);
  camera.lookAt(eye.x, eye.y + 0.35 - eye.low, eye.z);
  // leans with the wall, and sees wider when fast
  const side = w ? Math.sign(w.nx * Math.cos(eye.yaw) - w.nz * Math.sin(eye.yaw)) : 0;
  eye.lean += (side * 0.09 - eye.lean) * soft(6);
  camera.rotateZ(eye.lean);
  eye.wide += (Math.max(0, Math.min(1, (g.speed - 11) / 18)) - eye.wide) * soft(4);
  const fov = (camera.aspect < 1 ? 78 : 66) + 14 * eye.wide;
  if (Math.abs(fov - camera.fov) > 0.05) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  // the shadow moves in whole steps, so its edges do not crawl
  const step = (v) => Math.round(v / 2) * 2;
  sun.target.position.set(step(p.x), 0, step(p.z));
  sun.position.set(sun.target.position.x + 40, 110, sun.target.position.z - 60);
}

// ---------- what happened ----------
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let told = 0,
  warned = false, // about the blocks on the wall around the city
  stop = 0; // a very short stop when something heavy is hit
function show(e) {
  fx.event(e, g.p);
  sfx.play(e);
  top.event(e);
  if (e.type === 'shot') hero.shot(e.dx, e.dz);
  if (e.type === 'hurt') eye.shake = Math.max(eye.shake, 0.8);
  if (e.type === 'land' && e.hard > 18) eye.shake = Math.max(eye.shake, 0.6);
  if (e.type === 'bump') {
    const k = Math.min(1, Math.max(0, (e.hard - 9) / 24));
    eye.shake = Math.max(eye.shake, calm.matches ? 0.35 : 0.6 + 0.65 * k);
    stop = 0.03 + 0.04 * k;
    overBlock();
  }
  if (e.type === 'hit' && e.how === 'ram') {
    eye.shake = Math.max(eye.shake, 0.55);
    stop = 0.025;
  }
  if (e.type === 'wall' && told < 2) {
    told = 2;
    top.say('Jump off the wall to keep the speed');
  }
}
function overBlock() {
  if (warned) return;
  warned = true;
  top.say('Jump off the wall and over the block');
}
// is a block in the way of this slide, less than a second or two away
function blockAhead() {
  const { p } = g,
    w = p.wall;
  if (w?.box.kind !== 'edge') return false;
  return g.city.boxes.some((b) => {
    if (b.kind !== 'block' || b.h < p.y + 0.3) return false;
    const dx = b.x - p.x,
      dz = b.z - p.z,
      far = dx * w.tx + dz * w.tz;
    return far > 0 && far < 26 && Math.abs(dx * w.nx + dz * w.nz) < 3;
  });
}
const hints = () => {
  if (told || g.longest > 40) return;
  told = 1;
  top.say('Jump at a wall and slide along it');
};

// ---------- everything together ----------
const held = [false, false];
let ui, // the menus call frame() a moment later, when this is ready
  time = 0;
const pressed = (i) => {
  const now = ui.on(i),
    first = now && !held[i];
  held[i] = now;
  return first;
};
// the mouse turns the camera while the game is on, so it must not leave the window
function lock() {
  if (touch.on || document.pointerLockElement === canvas) return;
  try {
    canvas.requestPointerLock()?.catch?.(() => {});
  } catch {
    /* fine: then the camera turns while a mouse button is down */
  }
}
ui = menus({
  game,
  save,
  data: () => g.save(),
  note: () => `Level ${g.lv}, longest slide ${g.longest} m`,
  best: () => ({ main: g.best }),
  walks: true,
  look: (dx, dy) => look(dx, dy, 0.0062),
  actions: [
    { name: 'Jump', button: 'Space', help: 'Jump. At a wall: slide along it. On a wall: jump off' },
    { name: 'Dash', button: 'ShiftLeft', help: 'A quick burst of speed' },
  ],
  help: [
    ['Mouse', 'Look around'],
    ['Gun', 'Shoots by itself, and hits harder when you are fast'],
  ],
  graphics: {
    renderer,
    sun,
    scene,
    size,
    apply(v) {
      level = v;
      for (const q of [city, horde, fx]) q.quality(v);
    },
  },
  sound,
  test: () => sfx.play({ type: 'walljump' }),
  perks: () => g.perks,
  livePicks: () => !top.ended,
  picked: () => show({ type: 'pick' }),
  started() {
    lock();
    hints();
  },
  frame(dt, playing) {
    if (playing) {
      stop -= dt;
      // small steps, so that nothing is run through on a slow computer
      const input = { walk: ui.walk(), yaw: eye.yaw, jump: pressed(0), dash: pressed(1) },
        slow = stop > 0 ? 0.1 : 1,
        n = Math.ceil(dt / 0.0175);
      for (let i = 0; i < n; i++) g.step((dt / n) * slow, i ? { ...input, jump: false, dash: false } : input);
    }
    time += dt;
    if (run !== g.run) {
      run = g.run;
      city.build(g.city);
      fx.reset();
      Object.assign(eye, { yaw: 0, pitch: 0.3, x: g.p.x, y: 2.1, z: g.p.z });
    }
    g.events.splice(0).forEach(show);
    if (playing && !warned && g.p.wall && blockAhead()) overBlock();
    const live = playing ? dt : 0;
    film(dt, playing);
    hero.update(playing ? dt : ui?.at === 'start' ? dt : 0, g.p, g.speed);
    const { p } = g,
      floor = floorAt(g.city, p.x, p.z, p.y + 0.1, 0.3);
    spot.position.set(p.x, floor + 0.06, p.z);
    spot.material.opacity = Math.min(0.75, (p.y - floor) / 4);
    spot.visible = p.y > floor + 0.3 && !p.wall;
    mark.position.set(p.x, p.y + 2.95 + Math.sin(time * 5) * 0.08, p.z);
    mark.rotation.y = time * 2;
    mark.material.opacity = Math.min(1, eye.crowd * 1.6);
    mark.visible = eye.crowd > 0.05;
    horde.update(live, time, g.zombies);
    city.update(dt, time, g.p);
    fx.update(live, time, g, camera);
    if (playing) sfx.update(dt, g);
    top.update(live, g);
    if (level === 'high') composer.render();
    else renderer.render(scene, camera);
  },
});
let wasLocked = false;
document.addEventListener('pointerlockchange', () => {
  const now = document.pointerLockElement === canvas;
  // Esc gives the mouse back to the player, and that means pause
  if (wasLocked && !now && ui.at === 'play') ui.pause();
  wasLocked = now;
});
document.addEventListener('mousemove', (e) => {
  if (ui.at !== 'play' || touch.on) return;
  // some browsers send one huge jump when the mouse is caught
  if (wasLocked || e.buttons) look(Math.max(-200, Math.min(200, e.movementX)), e.movementY, 0.0023);
});
canvas.addEventListener('pointerdown', () => ui.at === 'play' && lock());
window.__game = { g, ui, save, eye, renderer, scene, camera, FAST }; // for trying things in the browser console
