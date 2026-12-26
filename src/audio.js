let ac, out, nb, eng, engG;
export let muted = false;
let vol = 0.6;
export function setVolume(v) {
  vol = 0.75 * v; // 0.6 at the default volume
  if (out) out.gain.value = muted ? 0 : vol;
}
export function start() {
  if (ac) return ac.resume();
  ac = new AudioContext();
  out = ac.createGain();
  out.gain.value = muted ? 0 : vol;
  out.connect(ac.destination);
  nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const w = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  w.buffer = nb;
  w.loop = true;
  f.type = 'lowpass';
  f.frequency.value = 320;
  g.gain.value = 0.035;
  w.connect(f).connect(g).connect(out);
  w.start();
  eng = ac.createOscillator();
  eng.type = 'sawtooth';
  eng.frequency.value = 42;
  const ef = ac.createBiquadFilter();
  ef.type = 'lowpass';
  ef.frequency.value = 130;
  engG = ac.createGain();
  engG.gain.value = 0;
  eng.connect(ef).connect(engG).connect(out);
  eng.start();
}
export function toggle() {
  muted = !muted;
  if (out) out.gain.value = muted ? 0 : vol;
  return muted;
}
export function pause(p) {
  if (ac) p ? ac.suspend() : ac.resume();
}
export function engines(n) {
  if (ac) engG.gain.setTargetAtTime(Math.min(0.16, n * 0.015), ac.currentTime, 0.5);
}
function hit(freq, dur, v, type = 'lowpass') {
  if (!ac) return;
  const t = ac.currentTime,
    s = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  s.buffer = nb;
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.3), t + dur);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.loop = true;
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random());
  s.stop(t + dur);
}
function tone(f, at, dur, v) {
  if (!ac) return;
  const t = ac.currentTime + at,
    o = ac.createOscillator(),
    g = ac.createGain();
  o.type = 'triangle';
  o.frequency.value = f;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur);
}
const last = {},
  gate = (k, ms) => {
    const t = performance.now();
    if (t - (last[k] || 0) < ms) return false;
    last[k] = t;
    return true;
  };
// a sound that slides from one height to another
function slide(from, to, at, dur, v, type = 'sine', cut = 4000) {
  if (!ac) return;
  const t = ac.currentTime + at,
    o = ac.createOscillator(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  f.type = 'lowpass';
  f.frequency.value = cut;
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(v, t + dur * 0.55);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(f).connect(g).connect(out);
  o.start(t);
  o.stop(t + dur);
}
export const sfx = {
  // propellers that come, pass over and go
  planes: (at) => {
    for (const f of [86, 91, 129]) slide(f * 1.1, f * 0.85, 0, at * 1.9, 0.22, 'sawtooth', 520);
    for (let i = 0; i < 4; i++) slide(1500, 500, at - 1.7 + i * 0.3, 1.3, 0.035);
  },
  nukeCall: (at) => {
    for (let i = 0; i < 2; i++) {
      slide(330, 660, i * 1.5, 0.9, 0.12, 'triangle');
      slide(660, 330, i * 1.5 + 0.7, 0.9, 0.12, 'triangle');
    }
    slide(60, 52, 0, at, 0.25, 'sawtooth', 300);
    slide(1700, 240, 1.4, at - 1.4, 0.09);
  },
  nuke: () => {
    hit(5000, 0.35, 1.3);
    hit(420, 3.5, 2);
    hit(150, 7, 2.4);
    slide(70, 24, 0, 3.5, 0.9);
  },
  dig: (k) => {
    hit(900 + Math.random() * 500, 0.16, 0.5);
    if (k) hit(2600, 0.06, 0.25, 'bandpass');
  },
  drill: () => hit(1500 + Math.random() * 400, 0.09, 0.35),
  crack: (k) => {
    hit(3200, 0.09, 0.8, 'bandpass');
    hit(700 - 300 * k, 0.5 + k * 0.5, 1);
  },
  thud: (k) => {
    if (gate('t', 70)) hit(420 - 260 * k, 0.3 + k * 0.5, 0.35 + k * 0.7);
  },
  smash: (k) => {
    hit(2400, 0.2, 0.6);
    hit(800 - 400 * k, 0.5, 0.8);
    tone(660, 0.03, 0.12, 0.12);
    tone(990, 0.09, 0.2, 0.12);
  },
  slip: () => {
    if (gate('s', 160)) hit(500 + Math.random() * 300, 0.6, 0.22);
  },
  find: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.08, 0.45, 0.16)),
  offer: () => [587, 880].forEach((f, i) => tone(f, i * 0.09, 0.25, 0.08)),
  buy: () => {
    tone(330, 0, 0.1, 0.2);
    tone(495, 0.06, 0.2, 0.2);
  },
  no: () => tone(140, 0, 0.15, 0.2),
  boom: (small) => {
    if (!gate('b', 60)) return;
    if (small) return hit(500, 0.8, 0.8);
    hit(700, 1.8, 1.6);
    hit(160, 2.4, 2);
  },
  rise: () => {
    [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.11, 1.1, 0.17));
    [262, 392, 523].forEach((f) => tone(f, 0.8, 2.2, 0.14));
  },
  sold: () => {
    for (let i = 0; i < 7; i++) tone(1100 + ((i * 370) % 900), i * 0.055, 0.16, 0.11);
    tone(523, 0.1, 0.5, 0.14);
    tone(784, 0.2, 0.7, 0.14);
  },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.16, 0.7, 0.2)),
};
