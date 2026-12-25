// Two looping soundtracks shared by every game. Nothing is recorded: each track is written below as notes, rendered once bar by bar into a buffer and looped.
const SR = 32000,
  KEY = 'maze-music',
  hz = (m) => 440 * 2 ** ((m - 69) / 12);
const seeded = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};

// ---------- instruments ----------
const room = (r) => {
  // noise for the drums, and the echo of a big room
  const nb = new AudioBuffer({ length: SR * 2, numberOfChannels: 1, sampleRate: SR }),
    d = nb.getChannelData(0),
    hall = new AudioBuffer({ length: (SR * 2.4) | 0, numberOfChannels: 2, sampleRate: SR });
  for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
  for (let k = 0; k < 2; k++) {
    const q = hall.getChannelData(k);
    let l = 0;
    for (let i = 0; i < q.length; i++) {
      l += (r() * 2 - 1 - l) * 0.35;
      q[i] = l * Math.exp((-i / SR) * 2.6);
    }
  }
  return { r, nb, hall };
};
class Band {
  constructor(c, room) {
    this.c = c;
    this.r = room.r;
    this.nb = room.nb;
    this.out = c.createGain();
    const lo = c.createBiquadFilter(),
      hi = c.createBiquadFilter();
    lo.type = 'lowshelf';
    lo.frequency.value = 170;
    lo.gain.value = -4;
    hi.type = 'highshelf';
    hi.frequency.value = 1600;
    hi.gain.value = 7;
    this.out.connect(lo).connect(hi).connect(c.destination);
    const conv = c.createConvolver();
    conv.buffer = room.hall;
    this.wet = c.createGain();
    this.wet.connect(conv).connect(this.out);
  }
  // every note ends in its own volume, place (left to right) and echo
  bus(v, pan, wet) {
    const g = this.c.createGain(),
      p = this.c.createStereoPanner();
    g.gain.value = v;
    p.pan.value = pan;
    g.connect(p).connect(this.out);
    if (wet) {
      const w = this.c.createGain();
      w.gain.value = wet;
      p.connect(w).connect(this.wet);
    }
    return g;
  }
  env(t, a, d, peak = 1) {
    const g = this.c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0008, t + a + d);
    return g;
  }
  osc(type, f, t, d, to) {
    const o = this.c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(to);
    o.start(t);
    o.stop(t + d + 0.05);
    return o;
  }
  hiss(t, d, type, f, q, v, pan = 0, wet = 0, a = 0.001) {
    const s = this.c.createBufferSource(),
      k = this.c.createBiquadFilter(),
      e = this.env(t, a, d);
    s.buffer = this.nb;
    k.type = type;
    k.frequency.value = f;
    k.Q.value = q;
    s.connect(k)
      .connect(e)
      .connect(this.bus(v, pan, wet));
    s.start(t, this.r() * 1.5, d + a + 0.05);
  }
  drum(t, from, to, d, v, pan = 0, wet = 0) {
    const e = this.env(t, 0.003, d),
      o = this.osc('sine', from, t, d, e);
    o.frequency.exponentialRampToValueAtTime(to, t + d * 0.35);
    e.connect(this.bus(v, pan, wet));
  }
  piano(t, m, d, v, pan = 0) {
    const b = this.bus(v, pan, 0.22),
      f = hz(m);
    for (const [k, g, l] of [
      [1, 1, 1],
      [1.003, 0.5, 1],
      [2, 0.22, 0.5],
      [4, 0.06, 0.18],
    ]) {
      const e = this.env(t, 0.012, d * l, g);
      this.osc('sine', f * k, t, d * l, e);
      e.connect(b);
    }
  }
  bass(t, m, d, v) {
    const e = this.env(t, 0.02, d),
      k = this.c.createBiquadFilter();
    k.type = 'lowpass';
    k.frequency.value = 420;
    this.osc('triangle', hz(m), t, d, e);
    e.connect(k).connect(this.bus(v, 0, 0));
  }
  bell(t, m, d, v, pan = 0, wet = 0.5) {
    const b = this.bus(v, pan, wet),
      f = hz(m);
    for (const [k, g, l] of [
      [1, 1, 1],
      [3.01, 0.16, 0.25],
      [5.4, 0.05, 0.1],
    ]) {
      const e = this.env(t, 0.004, d * l, g);
      this.osc('sine', f * k, t, d * l, e);
      e.connect(b);
    }
  }
  pad(t, ms, d, v) {
    ms.forEach((m, i) => {
      const g = this.c.createGain(),
        k = this.c.createBiquadFilter();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + d * 0.35);
      g.gain.setValueAtTime(1, t + d * 0.75);
      g.gain.linearRampToValueAtTime(0, t + d * 1.2);
      k.type = 'lowpass';
      k.frequency.setValueAtTime(380, t);
      k.frequency.linearRampToValueAtTime(900, t + d * 0.6);
      k.frequency.linearRampToValueAtTime(380, t + d * 1.2);
      for (const q of [-5, 5]) this.osc('sawtooth', hz(m), t, d * 1.2, k).detune.value = q;
      k.connect(g).connect(this.bus(v, (i - 1.5) * 0.3, 0.5));
    });
  }
}

// ---------- the two tracks ----------
export const TRACKS = {
  lofi: {
    name: 'Late Shift',
    about: 'Slow and chill',
    bpm: 74,
    bars: 24,
    seed: 11,
    play(b, at, n) {
      const C = {
        dm: [38, 53, 57, 60, 64],
        g: [31, 53, 57, 59, 64],
        c: [36, 52, 55, 59, 62],
        am: [33, 55, 59, 60, 64],
        f: [29, 52, 55, 57, 60],
        em: [28, 50, 55, 59, 62],
        gs: [31, 53, 57, 60, 62],
      };
      const song = 'dm g c am dm g c am f em dm gs f em dm gs dm g c am f em dm g'.split(' ');
      // [bar, sixteenth, note, sixteenths long]
      const tune = [
        [4, 0, 76, 6],
        [4, 6, 74, 3],
        [4, 10, 72, 6],
        [5, 4, 71, 4],
        [5, 8, 69, 8],
        [6, 2, 67, 4],
        [6, 6, 71, 4],
        [6, 10, 74, 6],
        [7, 4, 72, 10],
        [8, 0, 69, 4],
        [8, 4, 72, 4],
        [8, 10, 76, 8],
        [9, 6, 74, 4],
        [9, 10, 71, 6],
        [10, 0, 72, 4],
        [10, 6, 69, 6],
        [10, 12, 65, 4],
        [11, 4, 67, 10],
        [12, 0, 69, 4],
        [12, 4, 72, 4],
        [12, 8, 79, 8],
        [13, 6, 76, 4],
        [13, 10, 74, 6],
        [14, 2, 72, 4],
        [14, 8, 74, 4],
        [14, 12, 72, 4],
        [15, 2, 69, 12],
        [18, 6, 79, 3],
        [18, 10, 76, 6],
        [19, 8, 72, 6],
        [20, 4, 76, 4],
        [20, 10, 72, 6],
        [21, 6, 71, 8],
        [22, 4, 69, 4],
        [22, 8, 65, 6],
        [23, 4, 64, 10],
      ];
      {
        const [root, ...ch] = C[song[n]],
          quiet = n < 2 || n === 16 || n === 17;
        b.hiss(at(n, 0), 3.2, 'bandpass', 900, 0.4, 0.012, 0, 0, 0.3); // tape
        ch.forEach((m, i) => {
          b.piano(at(n, 0) + i * 0.014, m, 2.6, 0.105, (i - 1.5) * 0.22);
          b.piano(at(n, n % 2 ? 10 : 7) + i * 0.01, m, 1.3, 0.06, (i - 1.5) * 0.22);
        });
        b.bass(at(n, 0), root + 12, 1.1, 0.34);
        b.bass(at(n, 7), root + 12, 0.5, 0.24);
        b.bass(at(n, 10), root + (n % 4 === 3 ? 19 : 24), 0.5, 0.2);
        if (!quiet) {
          for (const s of n % 4 === 3 ? [0, 7, 10, 15] : [0, 7, 10]) b.drum(at(n, s), 118, 44, 0.3, s ? 0.4 : 0.56);
          for (const s of [4, 12]) {
            b.hiss(at(n, s) + 0.012, 0.17, 'bandpass', 1700, 0.7, 0.26, 0.05, 0.2);
            b.drum(at(n, s) + 0.012, 210, 160, 0.09, 0.13, 0.05);
          }
          if (n % 8 === 7) b.hiss(at(n, 14), 0.1, 'bandpass', 1500, 0.8, 0.13, 0.1, 0.3);
        }
        for (let s = 0; s < 16; s += 2)
          b.hiss(
            at(n, s),
            s % 8 === 6 ? 0.11 : 0.035,
            'highpass',
            7200,
            0.5,
            (quiet ? 0.03 : 0.06) * (s % 4 ? 1 : 0.6) * (0.8 + b.r() * 0.4),
            0.3,
          );
        if (!quiet) for (const s of [3, 11]) b.hiss(at(n, s), 0.025, 'highpass', 7600, 0.5, 0.025, 0.3);
      }
      for (const [bar, s, m, d] of tune) if (bar === n) b.bell(at(n, s), m, d * 0.2 + 0.7, 0.17, n % 2 ? 0.28 : -0.28);
    },
  },
  drums: {
    name: 'Stone Drums',
    about: 'Deep drums and echo',
    bpm: 100,
    bars: 32,
    seed: 23,
    play(b, at, n) {
      const pads = [
          [45, 57, 60, 64],
          [45, 57, 60, 67],
          [41, 57, 60, 65],
          [43, 55, 59, 62],
        ],
        low = [33, 33, 29, 31],
        arp = [
          [69, 72, 76, 79],
          [69, 74, 76, 81],
          [65, 69, 72, 76],
          [67, 71, 74, 79],
        ],
        walk = [0, 2, 1, 3, 2, 0, 3, 1];
      {
        const part = n >> 3,
          k = (n >> 1) % 4,
          calm = part === 3 && n < 28,
          fill = n % 8 === 7;
        if (n % 2 === 0) b.pad(at(n, 0), pads[k], 4.8, 0.028);
        // deep drums carry the beat
        for (const [s, v] of [
          [0, 1],
          [3, 0.45],
          [6, 0.7],
          [10, 0.85],
          ...(n % 2
            ? [
                [13, 0.5],
                [14, 0.6],
              ]
            : []),
        ])
          if (!calm || s === 0 || s === 10) b.drum(at(n, s), 105, 48, 0.55, 0.5 * v, 0, 0.16);
        if (part && !calm)
          for (const [s, v] of [
            [4, 1],
            [12, 1],
            [15, 0.4],
          ]) {
            b.drum(at(n, s), 250, 172, 0.16, 0.2 * v, 0.2, 0.3);
            b.hiss(at(n, s), 0.07, 'bandpass', 2300, 1, 0.1 * v, 0.2, 0.3);
          }
        for (const [s, f, v] of [
          [2, 330, 0.6],
          [5, 260, 0.5],
          [7, 330, 1],
          [9, 260, 0.6],
          [11, 330, 0.5],
          [14, 260, 0.9],
        ])
          if (part !== 0 || n % 2 || s > 8)
            b.drum(at(n, s), f * 1.15, f, 0.15, 0.11 * v * (calm ? 0.6 : 1), s % 2 ? -0.45 : 0.45, 0.25);
        for (let s = 0; s < 16; s++)
          b.hiss(
            at(n, s),
            0.04,
            'highpass',
            5600,
            0.6,
            (s % 4 === 2 ? 0.062 : 0.026) * (calm ? 0.6 : 1) * (0.8 + b.r() * 0.4),
            -0.25,
            0,
            0.006,
          );
        if (fill)
          [8, 10, 11, 12, 13, 14, 15].forEach((s, i) =>
            b.drum(at(n, s), 230 - i * 20, 120 - i * 9, 0.3, 0.24 + i * 0.025, (i - 3) * 0.2, 0.3),
          );
        if (part)
          (b.bass(at(n, 0), low[k] + 12, 1.2, 0.25),
            b.bass(at(n, 6), low[k] + 12, 0.4, 0.17),
            b.bass(at(n, 10), low[k] + 12, 0.7, 0.2));
        if (part === 1 || part === 3 ? n % 2 === 0 || part === 3 : part === 2)
          for (let i = 0; i < 8; i++)
            if ((n * 3 + i * 5) % 7 > 1)
              b.bell(at(n, i * 2), arp[k][walk[(i + n) % 8]], 0.9, 0.125 * (i % 4 ? 0.75 : 1), i % 2 ? 0.5 : -0.5, 0.6);
        if (n % 8 === 0) b.hiss(at(n, 0), 2.2, 'highpass', 4200, 0.4, 0.045, 0, 0.4);
      }
    },
  },
};
// Renders one loop. What still rings after the end is laid over the beginning, so the loop has no gap and no click.
export async function render(id) {
  const q = TRACKS[id],
    six = 15 / q.bpm,
    len = Math.round(q.bars * 16 * six * SR),
    size = Math.ceil((16 * six + 7) * SR),
    rm = room(seeded(q.seed)),
    swing = id === 'lofi' ? 0.22 : 0.06,
    out = [new Float32Array(len), new Float32Array(len)];
  let sum = 0,
    peak = 0;
  const bar = async (n) => {
    const c = new OfflineAudioContext(2, size, SR);
    q.play(new Band(c, rm), (m, s) => (s + (s % 2 ? swing : 0)) * six, n);
    const r = await c.startRendering(),
      from = Math.round(n * 16 * six * SR);
    for (let k = 0; k < 2; k++) {
      const d = r.getChannelData(k),
        o = out[k];
      for (let i = 0; i < size; i++) o[(from + i) % len] += d[i];
    }
  };
  for (let n = 0; n < q.bars; n += 4) await Promise.all([0, 1, 2, 3].map((i) => bar(n + i)));
  for (const o of out)
    for (let i = 0; i < len; i++) {
      sum += o[i] * o[i];
      peak = Math.max(peak, Math.abs(o[i]));
    }
  const g = Math.min(0.11 / Math.sqrt(sum / len / 2), 0.92 / peak);
  for (const o of out) for (let i = 0; i < len; i++) o[i] *= g;
  return out; // both tracks end up equally loud
}

// ---------- player ----------
let game = '',
  def = 'lofi',
  opt = { vol: 50 },
  ac,
  gain,
  src,
  now = 'off',
  job = 0,
  muted = false;
const made = {};
const read = () => {
  try {
    opt = { vol: 50, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    /* defaults */
  }
  if (!(opt.vol >= 0 && opt.vol <= 100)) opt.vol = 50;
};
const choice = () => (opt[game] === 'off' || opt[game] in TRACKS ? opt[game] : def),
  level = () => (muted ? 0 : (opt.vol / 100) ** 1.6);
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(opt));
  } catch {
    /* fine */
  }
};
async function play() {
  const id = choice();
  if (!ac || id === now) return;
  const mine = ++job;
  now = id;
  if (src) {
    const [s, g] = src;
    src = null;
    g.gain.setTargetAtTime(0, ac.currentTime, 0.15);
    s.stop(ac.currentTime + 1);
  }
  if (id === 'off') return;
  const d = await (made[id] ||= render(id));
  if (mine !== job) return; // changed again while it was being made
  const buf = ac.createBuffer(2, d[0].length, SR);
  d.forEach((o, i) => buf.copyToChannel(o, i));
  const s = ac.createBufferSource(),
    g = ac.createGain();
  s.buffer = buf;
  s.loop = true;
  g.gain.setValueAtTime(0, ac.currentTime);
  g.gain.linearRampToValueAtTime(1, ac.currentTime + 1.5);
  s.connect(g).connect(gain);
  s.start();
  src = [s, g];
}
function wake() {
  if (!ac) {
    ac = new AudioContext();
    gain = ac.createGain();
    gain.gain.value = level();
    gain.connect(ac.destination);
  }
  if (ac.state === 'suspended' && !document.hidden) ac.resume();
  play();
}
export function muteMusic(v) {
  muted = v;
  if (ac) gain.gain.setTargetAtTime(level(), ac.currentTime, 0.05);
}
export const musicState = () => ({ now, vol: opt.vol, state: ac?.state, level: gain?.gain.value, playing: !!src });
// Puts the choice of track and the volume into a settings screen. Browsers allow sound only after the first click or key.
export function music(o) {
  game = o.game;
  def = o.track;
  read();
  addEventListener('pointerdown', wake, true);
  addEventListener('keydown', wake, true);
  document.addEventListener('visibilitychange', () => {
    if (ac) document.hidden ? ac.suspend() : ac.resume();
  });
  const draw = () => {
    o.el.querySelectorAll('[data-mus]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mus === choice()));
    o.el.querySelector('output').textContent = opt.vol + '%';
    o.changed?.(choice() === 'off' ? 'Off' : TRACKS[choice()].name);
  };
  o.el.innerHTML = `<div class="mus">${[...Object.entries(TRACKS), ['off', { name: 'Off', about: 'No music' }]].map(([id, q]) => `<button type="button" class="${o.button || ''}" data-mus="${id}"><b>${q.name}</b><small>${q.about}</small></button>`).join('')}</div><label>Music volume<input type="range" min="0" max="100" step="5" value="${opt.vol}"><output></output></label>`;
  o.el.querySelectorAll('[data-mus]').forEach(
    (b) =>
      (b.onclick = () => {
        opt[game] = b.dataset.mus;
        save();
        draw();
        wake();
      }),
  );
  o.el.querySelector('input').oninput = (e) => {
    opt.vol = +e.target.value;
    save();
    draw();
    muteMusic(muted);
  };
  draw();
}
