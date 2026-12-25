let ac,
  out,
  nb,
  off = false,
  vol = 1,
  theme = 'rock';
export function setVolume(v) {
  vol = v;
  if (out) out.gain.value = off ? 0 : 0.55 * vol;
}
export const setTheme = (t) => {
  if (PUNCH[t]) theme = t;
};
export function start() {
  if (ac) return ac.resume();
  ac = new AudioContext();
  const c = ac.createDynamicsCompressor();
  out = ac.createGain();
  out.gain.value = off ? 0 : 0.55 * vol;
  out.connect(c).connect(ac.destination);
  nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export const hush = (p) => {
  if (ac) p ? ac.suspend() : ac.resume();
};
export function toggle() {
  off = !off;
  if (out) out.gain.value = off ? 0 : 0.55 * vol;
  return off;
}
function noise(f, dur, v, type = 'lowpass', end = 0.25) {
  if (!ac) return;
  const t = ac.currentTime,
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
  s.start(t, Math.random());
  s.stop(t + dur);
}
function tone(f, f2, dur, v, type = 'sine', at = 0) {
  if (!ac) return;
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
const P = [0, 2, 4, 7, 9];
let lastPop = 0,
  lastBoom = 0;
// big = 0 (knee-high) .. 1 (giant): the bigger you are, the lower everything sounds
// Punch themes. b = 0 (tiny) .. 1 (giant), so every theme gets deeper as you grow.
export const PUNCH = {
  rock: {
    name: 'Rock',
    about: 'Heavy stone thud',
    swing: (b) => noise(1400 - 900 * b, 0.14, 0.12, 'bandpass'),
    hit: (b) => {
      noise(1800 - 1300 * b, 0.2 + b * 0.3, 0.7);
      tone(150 - 90 * b, 40, 0.2 + b * 0.2, 0.7);
    },
  },
  cartoon: {
    name: 'Cartoon',
    about: 'Slide whistle and boing',
    swing: (b) => tone(380 - 160 * b, 1000 - 400 * b, 0.13, 0.13),
    hit: (b) => {
      const k = 1 - 0.5 * b;
      noise(3400, 0.05, 0.5, 'bandpass');
      tone(820 * k, 170 * k, 0.11, 0.4, 'triangle');
      for (let i = 0; i < 5; i++)
        tone(
          (i % 2 ? 210 : 330) * k * (1 - i * 0.06),
          (i % 2 ? 330 : 210) * k * (1 - i * 0.06),
          0.085,
          0.34 * (1 - i * 0.17),
          'triangle',
          0.07 + i * 0.07,
        );
    },
  },
  kungfu: {
    name: 'Kung fu',
    about: 'Movie slap and whoosh',
    swing: (b) => noise(900 - 300 * b, 0.2, 0.3, 'bandpass', 4),
    hit: (b) => {
      noise(4200 - 1800 * b, 0.07, 1.1, 'bandpass', 0.5);
      noise(1500 - 700 * b, 0.16, 0.8);
      tone(210 - 100 * b, 55, 0.16, 0.8);
    },
  },
  arcade: {
    name: 'Arcade',
    about: '8-bit game',
    swing: (b) => tone(520 - 200 * b, 780 - 300 * b, 0.06, 0.07, 'square'),
    hit: (b) => {
      const k = 1 - 0.5 * b;
      tone(880 * k, 110 * k, 0.16, 0.24, 'square');
      tone(440 * k, 60 * k, 0.22, 0.2, 'square', 0.03);
      noise(5000, 0.08, 0.25, 'highpass');
    },
  },
  metal: {
    name: 'Metal',
    about: 'Giant anvil',
    swing: (b) => noise(2600 - 1200 * b, 0.16, 0.1, 'bandpass'),
    hit: (b) => {
      const k = 330 - 190 * b;
      [1, 2.76, 5.4, 8.93].forEach((m, i) => tone(k * m, k * m * 0.995, 0.9 / (i + 1) + 0.1, 0.26 / (i + 1)));
      noise(3000, 0.05, 0.6, 'bandpass');
      tone(120, 45, 0.18, 0.5);
    },
  },
  laser: {
    name: 'Laser',
    about: 'Space blaster',
    swing: (b) => tone(300, 1200 - 500 * b, 0.1, 0.05, 'sawtooth'),
    hit: (b) => {
      const k = 1 - 0.45 * b;
      tone(2400 * k, 90, 0.24, 0.22, 'sawtooth');
      tone(1500 * k, 60, 0.32, 0.24, 'square', 0.02);
      tone(110 * k, 35, 0.4, 0.7);
    },
  },
};
export const sfx = {
  swing: (b) => PUNCH[theme].swing(b),
  hit: (b) => PUNCH[theme].hit(b),
  boom: (b) => {
    const t = performance.now();
    if (t - lastBoom < 60) return;
    lastBoom = t;
    noise(1100 - 600 * b, 0.5, 0.6);
    tone(130 - 60 * b, 30, 0.4, 0.5);
  },
  smash: (b, q) => {
    noise(3200 - 2200 * b, 0.25 + q * 0.5, 0.35 + q * 0.3);
    noise(500, 0.3 + q * 0.7, 0.3 + q * 0.4);
  },
  pop: (n) => {
    const t = performance.now();
    if (t - lastPop < 28) return;
    lastPop = t;
    const k = Math.min(24, n),
      f = 392 * 2 ** ((P[k % 5] + 12 * ((k / 5) | 0)) / 12) * 0.75;
    tone(f, f * 1.03, 0.11, 0.07, 'triangle');
  },
  jump: (b, c) => {
    tone(90 - 40 * b, 260 - 150 * b, 0.3, 0.3 * c + 0.1);
    noise(700, 0.4, 0.25 * c + 0.1, 'bandpass', 2.5);
  },
  dive: () => noise(500, 0.5, 0.3, 'bandpass', 4),
  slam: (b, c) => {
    const v = 0.5 + c * 0.6;
    noise(900 - 500 * b, 0.7 + b, v);
    noise(140, 1 + b, v);
    tone(75 - 30 * b, 24, 0.6 + b * 0.6, v * 1.3);
  },
  step: (b) => {
    tone(60, 28, 0.25, 0.25 * b);
    noise(200, 0.2, 0.2 * b);
  },
  shot: (v) => {
    noise(900, 0.35, v);
    tone(110, 35, 0.2, v);
  },
  ouch: () => {
    noise(2400, 0.15, 0.4, 'bandpass');
    tone(190, 60, 0.25, 0.4, 'square');
  },
  clank: () => tone(520, 480, 0.12, 0.12, 'square'),
  drop: () =>
    [0, 7, 12, 19].forEach((s, i) => tone(523 * 2 ** (s / 12), 523 * 2 ** (s / 12), 0.8, 0.12, 'triangle', i * 0.11)),
  found: () =>
    [0, 4, 7, 12, 16, 19, 24, 28].forEach((s, i) => {
      tone(392 * 2 ** (s / 12), 392 * 2 ** (s / 12), 1.4, 0.13, 'triangle', i * 0.09);
      tone(196 * 2 ** (s / 12), 196 * 2 ** (s / 12), 1.2, 0.06, 'sawtooth', i * 0.09);
    }),
  stage: () => {
    [0, 4, 7, 12, 16].forEach((s, i) =>
      tone(196 * 2 ** (s / 12), 196 * 2 ** (s / 12), 0.9, 0.13, 'sawtooth', i * 0.06),
    );
    tone(60, 26, 1.2, 0.9);
  },
};
