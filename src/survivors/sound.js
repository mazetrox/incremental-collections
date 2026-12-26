let ac,
  out,
  nb,
  vol = 1;
const last = {};
export function setVolume(v) {
  vol = v;
  if (out) out.gain.value = 0.5 * vol;
}
export function start() {
  if (ac) return ac.resume();
  ac = new AudioContext();
  out = ac.createGain();
  out.gain.value = 0.5 * vol;
  out.connect(ac.createDynamicsCompressor()).connect(ac.destination);
  nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
const ok = (k, ms) => {
  const t = performance.now();
  if (!ac || t - (last[k] ?? -1e9) < ms) return false;
  last[k] = t;
  return true;
};
function play(node, param, from, to, dur, v, at, filter) {
  const t = ac.currentTime + at,
    g = ac.createGain();
  param.setValueAtTime(from, t);
  param.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  (filter ? node.connect(filter) : node).connect(g).connect(out);
  node.start(t);
  node.stop(t + dur);
}
function noise(from, to, dur, v, at = 0) {
  const s = ac.createBufferSource(),
    q = ac.createBiquadFilter();
  s.buffer = nb;
  q.type = 'bandpass';
  play(s, q.frequency, from, to, dur, v, at, q);
}
function tone(from, to, dur, v, type = 'triangle', at = 0) {
  const o = ac.createOscillator();
  o.type = type;
  play(o, o.frequency, from, to, dur, v, at);
}
let climb = 0;
export const sfx = {
  swing: () => {
    if (ok('swing', 60)) noise(900, 3200, 0.14, 0.35);
  },
  shoot: () => {
    if (!ok('shoot', 60)) return;
    tone(340, 150, 0.09, 0.22);
    noise(2600, 1100, 0.12, 0.2);
  },
  cast: () => {
    if (!ok('cast', 60)) return;
    noise(500, 1500, 0.35, 0.3);
    tone(260, 390, 0.25, 0.12, 'sine');
  },
  burst: () => {
    if (!ok('burst', 60)) return;
    noise(2400, 400, 0.3, 0.55);
    noise(5000, 2500, 0.18, 0.2, 0.03);
    tone(200, 80, 0.2, 0.25);
  },
  stab: () => {
    if (!ok('stab', 60)) return;
    noise(2200, 5200, 0.07, 0.22);
  },
  plant: () => {
    if (!ok('plant', 100)) return;
    noise(300, 120, 0.15, 0.4);
    [262, 330, 392, 523].forEach((f, i) => tone(f, f * 1.05, 0.14, 0.18, 'triangle', 0.1 + i * 0.09));
  },
  seed: () => {
    if (ok('seed', 80)) tone(700, 300, 0.07, 0.1, 'square');
  },
  rain: () => {
    if (!ok('rain', 200)) return;
    tone(300, 900, 0.3, 0.2);
    for (let i = 0; i < 12; i++) noise(3200, 900, 0.12, 0.22, 0.25 + i * 0.19);
  },
  whirl: () => {
    if (!ok('whirl', 200)) return;
    for (let i = 0; i < 6; i++) noise(500, 1700, 0.5, 0.3, i * 0.48);
  },
  fan: () => {
    if (!ok('fan', 80)) return;
    noise(1800, 5200, 0.12, 0.4);
    tone(900, 1500, 0.08, 0.08);
  },
  again: () => {
    if (ok('again', 200)) [784, 1175].forEach((f, i) => tone(f, f, 0.14, 0.14, 'triangle', i * 0.08));
  },
  spit: () => {
    if (!ok('spit', 60)) return;
    tone(190, 90, 0.16, 0.3, 'sawtooth');
    noise(700, 250, 0.2, 0.35);
  },
  puddle: () => {
    if (!ok('puddle', 80)) return;
    noise(1100, 200, 0.18, 0.4);
    [300, 420, 360].forEach((f, i) => tone(f, f * 1.5, 0.07, 0.1, 'sine', 0.08 + i * 0.07));
  },
  sprout: () => {
    if (ok('sprout', 200)) [330, 440, 660].forEach((f, i) => tone(f, f * 1.2, 0.12, 0.2, 'triangle', i * 0.08));
  },
  bite: () => {
    if (ok('bite', 100)) noise(2600, 700, 0.06, 0.25);
  },
  sproutdown: () => {
    if (ok('sproutdown', 200)) [440, 330, 220].forEach((f, i) => tone(f, f * 0.9, 0.16, 0.2, 'triangle', i * 0.1));
  },
  hold: () => {
    if (ok('hold', 300)) [440, 554, 659].forEach((f, i) => tone(f, f, 0.3, 0.2, 'sine', i * 0.12));
  },
  count: (n) => {
    if (ok('count', 200)) tone(440 + n * 45, 450 + n * 45, 0.09, 0.16, 'triangle');
  },
  restart: () => {
    if (ok('restart', 200)) tone(330, 160, 0.25, 0.2, 'triangle');
  },
  rainbow: () => {
    if (ok('rainbow', 300))
      [523, 587, 659, 784, 880, 1047, 1175].forEach((f, i) => tone(f, f, 0.5, 0.12, 'sine', i * 0.1));
  },
  pot: () => {
    if (!ok('pot', 300)) return;
    for (let i = 0; i < 9; i++) tone(1300 + (i % 3) * 260, 1320 + (i % 3) * 260, 0.12, 0.12, 'square', i * 0.06);
  },
  prize: () => {
    if (ok('prize', 300))
      [523, 523, 659, 784, 1047].forEach((f, i) => tone(f, f, i === 4 ? 0.7 : 0.2, 0.26, 'triangle', 0.3 + i * 0.13));
  },
  toss: () => {
    if (ok('toss', 80)) tone(300, 620, 0.14, 0.14, 'sine');
  },
  splat: () => {
    if (ok('splat', 80)) noise(900, 200, 0.16, 0.5);
  },
  kill: () => {
    if (!ok('kill', 45)) return;
    const k = 0.9 + Math.random() * 0.3;
    tone(520 * k, 130 * k, 0.12, 0.22, 'square');
    noise(1600, 300, 0.1, 0.35);
  },
  spawn: () => {
    if (ok('spawn', 160)) noise(300, 160, 0.16, 0.18);
  },
  hug: () => {
    if (!ok('hug', 100)) return;
    tone(260, 70, 0.3, 0.5, 'square');
    noise(700, 120, 0.25, 0.5);
  },
  gem: () => {
    if (!ok('gem', 35)) return;
    // gems right after each other climb a little tune
    const t = performance.now();
    climb = t - (last.climb ?? -1e9) < 500 ? Math.min(12, climb + 1) : 0;
    last.climb = t;
    const f = 620 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][climb] / 12);
    tone(f, f * 1.02, 0.1, 0.12);
  },
  level: () => {
    if (ok('level', 200)) [523, 784, 1047].forEach((f, i) => tone(f, f, 0.28, 0.22, 'triangle', i * 0.08));
  },
  pick: () => {
    if (ok('pick', 60)) tone(520, 1040, 0.16, 0.25);
  },
  boss: () => {
    if (!ok('boss', 500)) return;
    tone(150, 48, 0.9, 0.5, 'sawtooth');
    tone(110, 40, 1.1, 0.5, 'square', 0.15);
    noise(300, 90, 1, 0.5);
  },
  rustle: () => {
    if (!ok('rustle', 90)) return;
    noise(5200, 1800, 0.3, 0.35);
    noise(3000, 6000, 0.16, 0.25, 0.1);
    tone(420, 760, 0.12, 0.12, 'square', 0.12);
  },
  poke: () => {
    if (!ok('poke', 60)) return;
    noise(2600, 700, 0.09, 0.4);
    tone(300, 160, 0.08, 0.15, 'square');
  },
  breath: () => {
    if (!ok('breath', 300)) return;
    noise(240, 900, 0.9, 0.35);
  },
  growl: () => {
    if (!ok('growl', 300)) return;
    tone(130, 52, 1.1, 0.5, 'sawtooth');
    tone(97, 44, 1.2, 0.45, 'square', 0.03);
    noise(700, 120, 1, 0.6);
  },
  smash: () => {
    if (!ok('smash', 120)) return;
    tone(110, 32, 0.35, 0.8, 'sine');
    noise(500, 90, 0.3, 0.7);
  },
  throw: () => {
    if (!ok('throw', 80)) return;
    for (let i = 0; i < 3; i++) noise(500, 1300, 0.12, 0.3, i * 0.12);
  },
  clang: () => {
    if (!ok('clang', 60)) return;
    tone(880, 640, 0.08, 0.14, 'square');
    noise(3000, 1500, 0.05, 0.25);
  },
  down: () => {
    if (!ok('down', 300)) return;
    noise(500, 60, 0.7, 0.7);
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.35, 0.22, 'triangle', 0.15 + i * 0.1));
  },
  magnet: () => {
    if (ok('magnet', 300))
      [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.5, 0.22, 0.2, 'triangle', i * 0.06));
  },
  dodge: () => {
    if (!ok('dodge', 100)) return;
    noise(500, 2600, 0.16, 0.6);
    noise(2400, 500, 0.3, 0.35, 0.1);
  },
  ready: () => {
    if (ok('ready', 200)) tone(620, 930, 0.09, 0.1, 'sine');
  },
  heal: () => {
    if (ok('heal', 100)) [659, 880].forEach((f, i) => tone(f, f * 1.02, 0.2, 0.22, 'sine', i * 0.09));
  },
  lost: () => {
    if (ok('lost', 500)) [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.97, 0.4, 0.25, 'triangle', i * 0.17));
  },
};
