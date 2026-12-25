let ac, out, nb, vol = 1; const last = {};
export function setVolume(v) { vol = v; if (out) out.gain.value = .5 * vol; }
export function start() { if (ac) return ac.resume(); ac = new AudioContext(); const c = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = .5 * vol; out.connect(c).connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
const ok = (k, ms) => { const t = performance.now(); if (!ac || t - (last[k] || 0) < ms) return false; last[k] = t; return true; };
function noise(f, dur, v, type = 'lowpass', end = .25, at = 0) { const t = ac.currentTime + at, s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; q.type = type; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(Math.max(30, f * end), t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(q).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur); }
function tone(f, f2, dur, v, type = 'sine', at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur); }
const P = [0, 2, 4, 7, 9];
export const sfx = {
  bolt: () => { if (!ok('bolt', 60)) return; tone(1500, 300, .09, .07, 'sawtooth'); noise(4000, .05, .06, 'highpass'); },
  zap: () => { if (!ok('zap', 50)) return; noise(2600, .1, .16, 'bandpass'); tone(420, 90, .1, .12, 'square'); },
  charge: d => { if (!ac) return; tone(70, 480, d, .16, 'sawtooth'); noise(300, d, .12, 'bandpass', 8); },
  throw: () => { if (!ok('throw', 80)) return; noise(700, .35, .22, 'bandpass', 4); tone(260, 760, .3, .1, 'triangle'); },
  nova: () => { if (!ok('nova', 80)) return; noise(3000, .5, .6); tone(220, 38, .45, .7); tone(900, 120, .25, .12, 'triangle'); },
  meteor: () => { if (!ok('met', 80)) return; noise(1500, 1.1, 1); noise(240, 1.6, .9); tone(95, 22, 1.1, 1.2); noise(6000, .09, .5, 'highpass'); },
  mini: () => { if (!ok('mini', 45)) return; noise(1700, .3, .3); tone(170, 45, .25, .3); },
  pop: () => { if (!ok('pop', 45)) return; noise(1100, .16, .22); tone(240, 70, .12, .16); },
  root: () => { if (!ok('root', 80)) return; for (let i = 0; i < 6; i++) tone(2100 + i * 370, 1500 + i * 300, .3, .05, 'triangle', i * .03); noise(6500, .4, .22, 'highpass', .6); },
  hole: d => { if (!ac) return; tone(300, 28, d, .4); noise(200, d, .4, 'bandpass', 9); tone(55, 41, d, .4, 'triangle'); },
  arc: () => { if (!ok('arc', 90)) return; noise(5200, .16, .22, 'bandpass', .5); tone(2300, 200, .13, .08, 'square'); },
  pay: k => { if (!ok('pay', 70)) return; const n = Math.min(7, 1 + Math.log2(k) | 0); for (let i = 0; i < n; i++) { const f = 392 * 2 ** ((P[i % 5] + 12 * (i / 5 | 0)) / 12); tone(f, f, .35, .07, 'triangle', i * .045); } },
  hurt: () => { if (!ok('hurt', 110)) return; noise(1400, .15, .4); tone(170, 60, .2, .35, 'square'); },
  spit: () => { if (!ok('spit', 90)) return; tone(320, 120, .18, .1, 'triangle'); }, splat: () => { if (!ok('splat', 70)) return; noise(800, .2, .25); },
  slam: () => { if (!ok('slam', 80)) return; noise(500, .8, .9); tone(70, 24, .8, 1); }, orb: () => { if (ac) { tone(520, 1040, .25, .14); tone(780, 1560, .3, .09, 'sine', .07); } },
  level: () => { if (ac) [0, 4, 7, 12].forEach((s, i) => tone(330 * 2 ** (s / 12), 330 * 2 ** (s / 12), .6, .12, 'triangle', i * .06)); }, no: () => { if (ok('no', 160)) tone(150, 110, .12, .14, 'square'); },
  boss: () => { if (ac) { tone(62, 34, 2, .8, 'sawtooth'); noise(300, 1.8, .7, 'lowpass', .4); tone(93, 48, 1.6, .4, 'square', .12); } }, dead: () => { if (ac) { tone(300, 32, 1.4, .4, 'sawtooth'); noise(900, 1.2, .5); } }, win: () => { if (ac) [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(196 * 2 ** (s / 12), 196 * 2 ** (s / 12), 1.4, .13, 'sawtooth', i * .09)); },
};
