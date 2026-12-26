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
  heal: () => {
    if (ok('heal', 100)) [659, 880].forEach((f, i) => tone(f, f * 1.02, 0.2, 0.22, 'sine', i * 0.09));
  },
  lost: () => {
    if (ok('lost', 500)) [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.97, 0.4, 0.25, 'triangle', i * 0.17));
  },
};
