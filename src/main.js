import * as THREE from 'three';
import { Sim, HOPPER, HALF, FINDS } from './sim.js';
import { World, Actors, merged, box, cyl, paint, matColor } from './world.js';
import { UI, fmt } from './ui.js';
import * as audio from './audio.js';
import { Binds, same } from './binds.js';
import { music, muteMusic, musicState } from './music.js';
import { graphics } from './graphics.js';

const KEY = 'move-the-mountain-2', VERSION = '0.07', START = { x: -4, z: 37 }, $ = id => document.getElementById(id), canvas = $('view'), { sfx } = audio;
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
let sim, saved = read(), pickT = 0; $('ver').textContent = 'Version ' + VERSION;
try { sim = saved ? Sim.load(saved) : new Sim(); } catch { saved = null; sim = new Sim(); }
const world = new World(canvas); let actors = new Actors(world.scene);

// ---------- player ----------
const P = { x: START.x, y: 0, z: START.z, vy: 0, yaw: 0, pitch: .05, bob: 0, swing: 1, cool: 0, moving: false };
const keys = new Set(), B = new Binds({ store: 'mountain-buttons', actions: ['Dig', 'Dynamite', 'Jump', 'Run'], def: ['Mouse0', 'Mouse2', 'Space', 'ShiftLeft'], keys, list: $('binds'), note: $('bnote'), reset: $('breset'), button: 'btn' }); let playing = false, locked = false, t = 0, saveT = 0;

// ---------- hand tools (one group per tool, plus the wheelbarrow) ----------
const hands = new THREE.Group(); world.cam.add(hands);
const viewMat = paint.clone(); viewMat.roughness = .7;
const vm = parts => { const m = new THREE.Mesh(merged(parts), viewMat); m.visible = false; m.receiveShadow = false; hands.add(m); return m; };
const WOOD = 0x8a623c, STEEL = 0x8d9499, GLOVE = 0x5b4632, SLEEVE = 0xd05a1c;
const grip = (x, y, z) => [[new THREE.SphereGeometry(.055, 10, 8), GLOVE, x, y, z], [cyl(.05, .065, .42), SLEEVE, x + .05, y - .14, z + .17, 1.05]];
const tools = [
  vm([[cyl(.02, .023, 1), WOOD, 0, 0, 0, Math.PI / 2], [box(.05, .62, .06), STEEL, 0, 0, -.5], [new THREE.ConeGeometry(.035, .2, 6), STEEL, 0, -.4, -.5, Math.PI], ...grip(0, 0, .2), ...grip(0, 0, -.15)]),
  vm([[cyl(.022, .025, 1), WOOD, 0, 0, 0, Math.PI / 2], [box(.17, .4, .17), STEEL, 0, 0, -.5], [box(.19, .06, .19), 0x23282b, 0, .15, -.5], ...grip(0, 0, .2), ...grip(0, 0, -.15)]),
  vm([[box(.16, .18, .5), 0xd9a326, 0, 0, -.1], [cyl(.03, .03, .45), STEEL, 0, 0, -.55, Math.PI / 2], [box(.5, .04, .04), 0x222222, 0, .02, .18], ...grip(.2, .02, .18), ...grip(-.2, .02, .18)]),
  vm([[cyl(.12, .14, .6, 14), 0xc9691e, 0, 0, -.1, Math.PI / 2], [cyl(.05, .05, .5), STEEL, 0, 0, -.6, Math.PI / 2], [new THREE.ConeGeometry(.11, .24, 8), 0x6d7377, 0, 0, -.92, -Math.PI / 2], [box(.5, .05, .05), 0x222222, 0, .02, .2], ...grip(.2, .02, .2), ...grip(-.2, .02, .2)]),
];
tools[0].scale.setScalar(.62); tools[1].scale.setScalar(.8); tools[3].scale.setScalar(.5); tools[2].scale.setScalar(.6);

// ---------- aiming: march the view ray against the height field ----------
const dir = new THREE.Vector3();
function aim(reach) {
  world.cam.getWorldDirection(dir); const o = world.cam.position;
  for (let d = .3; d < reach; d += .08) { const x = o.x + dir.x * d, y = o.y + dir.y * d, z = o.z + dir.z * d; if (Math.abs(x) < HALF && Math.abs(z) < HALF && y < sim.height(x, z)) return { x, z, y: sim.height(x, z) }; }
  return null;
}
// The chunk you are looking at, if any: hitting one pays double
function aimChunk(reach) { const o = world.cam.position; let b = null, bd = reach; for (const c of sim.chunks) { if (c.age < .25) continue; const x = c.x - o.x, y = c.y - o.y, z = c.z - o.z, d = x * dir.x + y * dir.y + z * dir.z; if (d < 0 || d - c.r > bd) continue; if (Math.hypot(x - dir.x * d, y - dir.y * d, z - dir.z * d) < c.r * 1.15 + .25) { b = c; bd = d - c.r; } } return b; }
const NAMES = ['gravel', 'stone', 'coal', 'iron', 'copper', 'gold'], topOf = m => { let b = 0; m.forEach((v, i) => { if (v > m[b]) b = i; }); return b; }, near = (x, z) => 1 / (1 + Math.hypot(x - P.x, z - P.z) * .06);
let shake = 0, floatV = 0, floatT = 0, floatK = 0;
function dig() {
  const T = sim.tool, a = aim(T.reach + 1), slow = T.every > .3; P.cool = sim.every; P.swing = 0; world.cam.getWorldDirection(dir);
  const c = aimChunk(T.reach + 2); if (c) { sim.smash(c); shake = Math.max(shake, .35); return; }
  if (!a || sim.height(a.x, a.z) < .03) { if (slow) sfx.dig(0); return; }
  const n = Math.hypot(dir.x, dir.z) || 1, r = sim.hit(a.x, a.z, dir.x / n, dir.z / n); if (slow) sfx.dig(1); else sfx.drill(); world.burst(a.x, a.y, a.z, r.got, slow ? 12 : 5, slow ? 1 : .9); shake = Math.max(shake, .16);
  floatV += r.v; floatK = topOf(r.got);
}
function throwStick() {
  world.cam.getWorldDirection(dir); const c = world.cam.position; if (!sim.throwStick(c.x + dir.x * .5, c.y + dir.y * .5, c.z + dir.z * .5, dir.x * 21, dir.y * 21 + 3.5, dir.z * 21)) { sfx.no(); return; } P.swing = 0;
}
function events() {
  for (const e of sim.events) {
    const y = e.y ?? (e.x == null ? 0 : sim.height(e.x, e.z)), k = e.r ? Math.min(1, e.r / 5) : 0;
    if (e.t === 'chip') world.burst(e.x, y, e.z, e.m, e.big ? 14 : 3, e.big ? 1.5 : .6);
    else if (e.t === 'news') ui.toast(e.text);
    else if (e.t === 'crack') { sfx.crack(k); world.burst(e.x, y, e.z, e.m, 34, 1 + e.r * .5); shake = Math.max(shake, .5 * near(e.x, e.z) + .1); }
    else if (e.t === 'thud') { sfx.thud(k); world.burst(e.x, y - e.r * .7, e.z, null, 6, .8 + e.r * .3); shake = Math.max(shake, near(e.x, e.z) * (.2 + k * .4)); }
    else if (e.t === 'burst') { world.burst(e.x, e.y, e.z, e.m, e.mul > 1 ? 40 : 18, .9 + e.r * .4); if (e.mul > 1) { sfx.smash(k); ui.float('+' + fmt(e.v) + (e.mul === 2 ? '  2x' : ''), '#ffc93c', true); } else if (e.v > 0) floatV += e.v; }
    else if (e.t === 'boom') { sfx.boom(!e.main); world.boom(e.x, y, e.z, Math.max(1.5, e.r * 1.4), e.main); world.burst(e.x, y, e.z, e.m, e.main ? 130 : 50, Math.min(5, 1.6 + e.r * .5)); const q = near(e.x, e.z); shake = Math.max(shake, Math.min(1, (e.main ? 1.5 : .8) * q)); floatV += e.v; if (e.main && Math.hypot(e.x - P.x, e.z - P.z) < 3 + e.r * 1.5) P.vy = Math.max(P.vy, 11); }
    else if (e.t === 'slip') { sfx.slip(); world.burst(e.x, y, e.z, null, 5, 1.2); shake = Math.max(shake, .3 * near(e.x, e.z)); }
    else if (e.t === 'find') { sfx.find(); world.burst(e.x, y + .5, e.z, [0, 0, 0, 0, 0, 1], 60, 1.6); ui.stamp(FINDS[e.id] + '!', { gold: 'Worth ' + fmt(e.v), bones: 'A museum pays ' + fmt(e.v), crate: 'Three extra sticks of dynamite', cave: 'It is caving in', chest: 'Free upgrade: ' + e.up, drive: 'The lost Bitcoin is yours' }[e.id], e.id !== 'cave'); }
    else if (e.t === 'cleared') { sfx.win(); save(); setTimeout(() => { if (!sim.s.cleared) return; playing = false; ui.closePanel(); document.exitPointerLock?.(); ui.showCleared(); }, 2200); }
  } sim.events.length = 0;
}

// ---------- game flow ----------
const freshLook = () => { Object.assign(P, { x: START.x, z: START.z, y: 0, vy: 0, yaw: 0, pitch: .05 }); };
function swap(s) { sim = s; sim.dirty.fill(1); sim.anyDirty = true; freshLook(); }
function save() { try { localStorage.setItem(KEY, sim.save()); } catch { /* storage may be blocked; the game still runs */ } }
let lockAt = 0;
function lock() { if (locked) return; lockAt = performance.now(); try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* falls back to look-without-lock */ } }
function begin() { pickT = 1; audio.start(); audio.pause(false); ui.hideOverlays(); playing = true; lock(); }
const ui = new UI({
  sim: () => sim, btn: i => B.name(i), hasSave: !!saved && !sim.s.cleared,
  play(fresh) { if (fresh) swap(new Sim()); begin(); }, resume: begin,
  closePanel() { ui.closePanel(); lock(); },
  next() { swap(sim.next()); save(); begin(); },
});
document.querySelectorAll('[data-all]').forEach(b => b.onclick = () => { location.href = 'index.html'; }); // pausing has already saved
function pause() { if (!playing) return; playing = false; keys.clear(); save(); audio.pause(true); ui.showPause(); }
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked && playing && !ui.panelOpen && !sim.s.cleared) pause(); });
const active = () => playing && !ui.panelOpen;
addEventListener('mousemove', e => { if (!active() || (!locked && !e.buttons && performance.now() - lockAt < 300)) return; const k = .0022; P.yaw -= Math.max(-200, Math.min(200, e.movementX)) * k; P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch - Math.max(-200, Math.min(200, e.movementY)) * k)); });
function press(c) { if (B.of(c) === 1 || c === 'KeyG' && B.of(c) < 0) throwStick(); keys.add(c); } // G keeps throwing dynamite until you give it another job
canvas.addEventListener('mousedown', e => { if (!active()) return; if (!locked) lock(); if (e.button === 1) e.preventDefault(); press('Mouse' + e.button); });
addEventListener('mouseup', e => keys.delete('Mouse' + e.button)); addEventListener('blur', () => { keys.clear(); });
addEventListener('contextmenu', e => e.preventDefault());
const settings = v => { $('set').hidden = !v; B.close(); if (v) $('sback').focus({ preventScroll: true }); }; document.querySelectorAll('[data-set]').forEach(b => b.onclick = () => settings(true)); $('sback').onclick = () => settings(false);
addEventListener('keydown', e => {
  if (!$('set').hidden) { if (e.code === 'Escape') settings(false); return; }
  if (!$('picker').hidden) { const b = $('cards').children['123'.indexOf(e.key)]; if (b && e.key && !e.repeat) b.click(); if (e.code === 'Tab') e.preventDefault(); return; }
  if (e.code === 'Tab') { e.preventDefault(); if (e.repeat || !playing || sim.s.cleared) return; if (ui.panelOpen) { ui.closePanel(); lock(); } else { keys.clear(); ui.openPanel(); document.exitPointerLock?.(); } return; }
  if (!playing || e.ctrlKey || e.metaKey) return;
  if (e.code === 'Escape') { if (ui.panelOpen) { ui.closePanel(); lock(); } else if (!locked) pause(); return; }
  if (e.repeat) return; if (e.code === 'KeyM') { const off = audio.toggle(); muteMusic(off); ui.toast(off ? 'Sound off' : 'Sound on'); }
  if (ui.panelOpen) return; if (e.code === 'Space') e.preventDefault(); press(same(e.code));
});
addEventListener('keyup', e => keys.delete(same(e.code)));
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) save(); }); addEventListener('pagehide', () => { if (playing) save(); });

function hint() {
  const s = sim.s; if (s.cleared) return ''; if (sim.left < sim.total * .03) return 'The rest is falling apart';
  if (s.earned === 0) return `Walk up to the hill and hold ${B.name(0)}`;
  if (sim.hill === 1 && s.time < 90) { if (sim.chunks.some(c => c.rest > .3)) return 'Hit the loose chunk before it crumbles: it pays double'; if (s.sticks >= sim.maxSticks && s.time > 12) return `Throw dynamite with ${B.name(1)}`; }
  if (sim.hill === 1 && Object.values(s.up).every(v => !v) && s.money >= 200) return 'Press Tab to buy your first upgrade'; return '';
}
function movePlayer(dt) {
  const k = c => keys.has(c) ? 1 : 0, w = B.noW, f = w ? Math.min(1, k('ArrowUp')) - Math.min(1, k('KeyS') + k('ArrowDown')) : k('KeyW') - k('KeyS'), r = w ? Math.min(1, k('KeyD') + k('ArrowRight')) - Math.min(1, k('KeyA') + k('ArrowLeft')) : k('KeyD') - k('KeyA'), n = Math.hypot(f, r) || 1; if (!w) P.yaw += (k('ArrowLeft') - k('ArrowRight')) * dt * 1.8; if (!w) P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch + (k('ArrowUp') - k('ArrowDown')) * dt * 1.3));
  const v = sim.speed * (B.on(3) ? 1.5 : 1), s = Math.sin(P.yaw), c = Math.cos(P.yaw); let dx = (-s * f + c * r) / n * v * dt, dz = (-c * f - s * r) / n * v * dt; P.moving = !!(f || r);
  const slope = (sim.height(P.x + dx * 4, P.z + dz * 4) - sim.height(P.x, P.z)) / (Math.hypot(dx, dz) * 4 || 1); if (slope > 0) { const q = 1 / (1 + slope * .8); dx *= q; dz *= q; }
  P.x = Math.max(-62, Math.min(62, P.x + dx)); P.z = Math.max(-62, Math.min(62, P.z + dz));
  for (const [ox, oz, or] of [[HOPPER.x, HOPPER.z, 2.2], [-17, 50, 3.4]]) { const ex = P.x - ox, ez = P.z - oz, d = Math.hypot(ex, ez); if (d < or && d > 0) { P.x = ox + ex / d * or; P.z = oz + ez / d * or; } }
  const g = sim.height(P.x, P.z), ground = P.y <= g + .02; P.vy -= 18 * dt; if (ground && B.on(2)) P.vy = 6.5; P.y += P.vy * dt; if (P.y <= g || (ground && P.vy <= 0 && P.y - g < .4)) { if (P.vy < -5) { shake = Math.max(shake, .25); sim.stomp(P.x, P.z); } P.y = P.y < g ? Math.min(g, P.y + Math.max(.12, (g - P.y) * dt * 18)) : g; P.vy = 0; }
  if (P.moving && ground) P.bob += dt * v * 1.7;
}
function view(dt) {
  shake = Math.max(0, shake - dt * 1.4); const q = shake * shake * .12, j = () => (Math.random() - .5) * q, c = world.cam; c.position.set(P.x, P.y + 1.7 + Math.sin(P.bob * 2) * .03, P.z); c.rotation.set(P.pitch + j(), P.yaw + j(), j(), 'YXZ');
  tools.forEach((m, i) => m.visible = i === sim.L('tool')); hands.visible = playing;
  const m = tools[sim.L('tool')], T = sim.tool; P.swing = Math.min(1, P.swing + dt / Math.max(.3, sim.every)); const s = Math.sin(P.swing * Math.PI), bob = Math.sin(P.bob) * .012;
  if (T.every > .3) { m.position.set(.3 - s * .1 + bob, -.32 + s * .06, -.55 - s * .3); m.rotation.set(.35 - s * .75, .25, 0); }
  else { const z = B.on(0) ? (Math.random() - .5) * .025 : 0; m.position.set(.26 + bob, -.34 + z, -.6 + z); m.rotation.set(.12, .12, B.on(0) && sim.L('tool') === 3 ? 0 : 0); }
}
let last = performance.now(), wasCleared = false, terr = 0;
function step(dt) {
  t += dt; P.cool -= dt;
  if (playing) {
    sim.tick(dt); if (active()) { movePlayer(dt); if (B.on(0) && P.cool <= 0 && !sim.s.cleared) dig(); } events();
    if ((floatT -= dt) <= 0 && floatV >= 1) { floatT = .33; ui.float('+' + fmt(floatV) + ' ' + NAMES[floatK], '#' + matColor[floatK].clone().lerp(new THREE.Color(1, 1, 1), .5).getHexString()); floatV = 0; }
    if (sim.owed > 0 && active() && (pickT -= dt) < 0) { playing = false; keys.clear(); document.exitPointerLock?.(); save(); ui.showPick(); }
    if ((saveT += dt) > 10) { saveT = 0; save(); }
    audio.engines(sim.excs.length);
  }
  if ((terr -= dt) <= 0 || B.on(0)) { terr = .07; world.updateTerrain(sim); }
  world.update(dt, sim, t); actors.update(sim, t, dt); view(dt); ui.setHint(hint()); ui.update(dt);
}
function frame(now) { const dt = Math.min(.1, Math.max(.001, (now - last) / 1000)); last = now; step(dt); world.r.render(world.scene, world.cam); requestAnimationFrame(frame); }
if (sim.s.cleared) { ui.showCleared(); } else ui.showStart();
requestAnimationFrame(frame);
graphics({ game: 'mountain', el: $('graphics'), button: 'btn', renderer: world.r, sun: world.sun, scene: world.scene, sky: world.sky, size: () => world.size() });
music({ game: 'mountain', track: 'lofi', el: $('music'), button: 'btn' });
window.__mtm = { musicState, get sim() { return sim; }, P, world, step, keys, press: v => v ? keys.add('Digit1') : keys.delete('Digit1'), B, throwStick, ui }; // console access for testing
