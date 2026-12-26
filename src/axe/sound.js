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
  const c = ac.createDynamicsCompressor();
  out = ac.createGain();
  out.gain.value = 0.5 * vol;
  out.connect(c).connect(ac.destination);
  nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
const ok = (k, ms) => {
  const t = performance.now();
  if (!ac || t - (last[k] || 0) < ms) return false;
  last[k] = t;
  return true;
};
function noise(f, dur, v, type = 'lowpass', end = 0.25, at = 0) {
  const t = ac.currentTime + at,
    s = ac.createBufferSource(),
    q = ac.createBiquadFilter(),
    g = ac.createGain();
  s.buffer = nb;
  q.type = type;
  q.frequency.setValueAtTime(f, t);
  q.frequency.exponentialRampToValueAtTime(Math.max(30, f * end), t + dur);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(q).connect(g).connect(out);
  s.start(t, Math.random() * 0.3);
  s.stop(t + dur);
}
function tone(f, f2, dur, v, type = 'sine', at = 0) {
  const t = ac.currentTime + at,
    o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur);
}
let pop = 0;
export const sfx = {
  chop: () => {
    if (!ok('chop', 40)) return;
    const k = 0.9 + Math.random() * 0.25;
    noise(2600 * k, 0.07, 0.5, 'bandpass');
    tone(330 * k, 120 * k, 0.09, 0.4, 'triangle');
  },
  far: () => {
    if (ok('far', 90)) tone(300 + Math.random() * 60, 130, 0.06, 0.06, 'triangle');
  },
  miss: () => {
    if (ok('miss', 80)) noise(900, 0.12, 0.08, 'bandpass', 2);
  },
  fall: () => {
    if (!ok('fall', 70)) return;
    for (let i = 0; i < 4; i++)
      noise(1500 + Math.random() * 1500, 0.04, 0.22, 'bandpass', 0.5, i * 0.07 + Math.random() * 0.03);
    noise(500, 0.5, 0.16, 'bandpass', 3);
  },
  land: () => {
    if (!ok('land', 60)) return;
    noise(420, 0.3, 0.7);
    tone(95, 40, 0.22, 0.6);
  },
  wave: () => {
    if (!ok('wave', 90)) return;
    noise(1400, 0.3, 0.5);
    tone(180, 50, 0.3, 0.5);
  },
  pick: () => {
    if (!ok('pick', 30)) return;
    const t = performance.now();
    pop = t - (last.pop || 0) < 400 ? Math.min(12, pop + 1) : 0;
    last.pop = t;
    const f = 420 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28][pop] / 12);
    tone(f, f * 1.02, 0.09, 0.16, 'triangle');
  },
  drop: () => {
    if (!ok('drop', 80)) return;
    for (let i = 0; i < 4; i++) {
      noise(900, 0.06, 0.3, 'bandpass', 0.5, i * 0.05);
      tone(240 - i * 20, 130, 0.07, 0.25, 'triangle', i * 0.05);
    }
  },
  cash: () => {
    if (!ok('cash', 70)) return;
    tone(1320, 1330, 0.08, 0.13, 'square');
    tone(1760, 1770, 0.18, 0.13, 'square', 0.07);
  },
  buy: () => {
    if (!ok('buy', 50)) return;
    tone(520, 780, 0.1, 0.2, 'triangle');
    tone(780, 1040, 0.12, 0.18, 'triangle', 0.07);
  },
  no: () => {
    if (ok('no', 90)) tone(170, 120, 0.14, 0.2, 'square');
  },
  build: () => {
    if (!ok('build', 60)) return;
    for (let i = 0; i < 3; i++) {
      noise(1800, 0.05, 0.4, 'bandpass', 0.5, i * 0.11);
      tone(210, 110, 0.08, 0.4, 'triangle', i * 0.11);
    }
  },
  whistle: () => {
    if (!ok('whistle', 900)) return;
    for (const f of [587, 740, 880]) {
      tone(f, f * 1.01, 0.34, 0.07, 'square');
      tone(f, f * 0.97, 0.6, 0.07, 'square', 0.42);
    }
  },
  level: () => {
    if (ok('level', 200)) [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.25, 0.2, 'triangle', i * 0.08));
  },
  prestige: () => {
    if (!ok('prestige', 900)) return;
    tone(70, 32, 1.4, 0.7);
    [196, 262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => {
      tone(f, f, 0.5, 0.2, 'triangle', 0.5 + i * 0.11);
      tone(f / 2, f / 2, 0.5, 0.14, 'sine', 0.5 + i * 0.11);
    });
    for (const f of [523, 659, 784, 1047]) tone(f, f, 1.8, 0.11, 'triangle', 1.45);
  },
  order: () => {
    if (ok('order', 200))
      [392, 523, 659, 784, 1047].forEach((f, i) => {
        tone(f, f, 0.4, 0.2, 'triangle', i * 0.1);
        tone(f / 2, f / 2, 0.3, 0.15, 'sine', i * 0.1);
      });
  },
};
