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
export const sfx = {
  swing: () => {
    if (ok('swing', 60)) noise(900, 3200, 0.14, 0.35);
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
  won: () => {
    if (ok('won', 500)) [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.35, 0.25, 'triangle', i * 0.11));
  },
  lost: () => {
    if (ok('lost', 500)) [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.97, 0.4, 0.25, 'triangle', i * 0.17));
  },
};
