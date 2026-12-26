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
export const sfx = {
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
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.16, 0.7, 0.2)),
};
