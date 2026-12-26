// The sounds of the game. Things that come often are quiet, and big moments are loud.
import { FAST } from './core.js';

export function sounds(sound) {
  let time = 0,
    row = 0, // crystals picked quickly one after another
    lastGem = -9,
    quick = false,
    beep = 0; // seconds to the next beep of the radar
  const { ready, tone, noise } = sound,
    vary = (f, by = 0.06) => f * (1 + (Math.random() * 2 - 1) * by),
    SCALE = [0, 3, 5, 7, 10];

  const make = {
    jump(e) {
      if (!ready('jump', 60)) return;
      const f = vary(e.air ? 330 : 210);
      tone({ from: f, to: f * 2.1, time: 0.13, volume: 0.16, type: 'triangle' });
      noise({ from: 1400, to: 3200, time: 0.1, volume: 0.07, type: 'bandpass' });
    },
    walljump() {
      if (!ready('walljump', 80)) return;
      const f = vary(170);
      tone({ from: f * 1.6, to: 55, time: 0.16, volume: 0.42 });
      tone({ from: f * 2, to: f * 5.5, time: 0.2, volume: 0.12, type: 'sawtooth' });
      noise({ from: 5000, to: 700, time: 0.16, volume: 0.2, type: 'bandpass' });
    },
    wall() {
      if (!ready('wall', 120)) return;
      tone({ from: vary(140), to: 60, time: 0.1, volume: 0.3 });
      noise({ from: vary(4200), to: 1500, time: 0.18, volume: 0.22, type: 'bandpass' });
    },
    leave(e) {
      // only a long slide is worth a sound
      if (e.far < 12 || !ready('leave', 200)) return;
      noise({ from: 2600, to: 500, time: 0.22, volume: 0.1, type: 'bandpass' });
    },
    land(e) {
      if (e.hard < 4 || !ready('land', 90)) return;
      const k = Math.min(1, e.hard / 24);
      tone({ from: vary(120), to: 42, time: 0.1 + 0.1 * k, volume: 0.12 + 0.3 * k });
      noise({ from: 500 + 900 * k, time: 0.12, volume: 0.08 + 0.14 * k });
    },
    // against a block that stands out from the wall. hard: about 15 to 35 m/s
    bump(e) {
      if (!ready('bump', 150)) return;
      const k = Math.min(1, Math.max(0, (e.hard - 9) / 24));
      tone({ from: vary(130), to: 34, time: 0.24 + 0.16 * k, volume: 0.26 + 0.26 * k });
      noise({ from: 1100 + 900 * k, to: 90, time: 0.16 + 0.1 * k, volume: 0.16 + 0.16 * k });
      // the metal rings after it, a little out of tune
      [1, 1.52, 2.34].forEach((f, i) =>
        tone({
          from: vary(196, 0.03) * f,
          time: (0.5 - 0.1 * i) * (0.6 + 0.6 * k),
          volume: (0.09 - 0.02 * i) * (0.5 + 0.7 * k),
          type: 'triangle',
        }),
      );
    },
    exposed() {
      if (!ready('exposed', 2000)) return;
      // three slow calls of a siren
      for (let i = 0; i < 3; i++) {
        tone({ from: 370, to: 587, time: 0.5, volume: 0.17, type: 'triangle', wait: i * 0.56 });
        tone({ from: 372, to: 591, time: 0.42, volume: 0.045, type: 'sawtooth', wait: i * 0.56 });
      }
      tone({ from: 98, to: 49, time: 0.9, volume: 0.3 });
      beep = 3.2;
    },
    hidden() {
      if (!ready('hidden', 400)) return;
      tone({ from: 587, to: 392, time: 0.22, volume: 0.12, type: 'triangle' });
      tone({ from: 294, time: 0.4, volume: 0.13, type: 'triangle', wait: 0.18 });
      noise({ from: 2400, to: 300, time: 0.4, volume: 0.06, type: 'bandpass' });
    },
    dash() {
      if (!ready('dash', 100)) return;
      noise({ from: 700, to: 5200, time: 0.22, volume: 0.26, type: 'bandpass' });
      tone({ from: vary(620), to: 110, time: 0.2, volume: 0.12, type: 'sawtooth' });
    },
    shot() {
      if (!ready('shot', 55)) return;
      tone({ from: vary(900, 0.1), to: 150, time: 0.07, volume: 0.07, type: 'square' });
      noise({ from: vary(3000), time: 0.05, volume: 0.07 });
    },
    miss() {
      if (ready('miss', 110)) noise({ from: vary(3600, 0.2), time: 0.05, volume: 0.035, type: 'bandpass' });
    },
    hit(e) {
      if (e.how === 'ram') {
        if (!ready('ram', 55)) return;
        tone({ from: vary(190, 0.12), to: 48, time: 0.15, volume: 0.36 });
        noise({ from: vary(2200), time: 0.09, volume: 0.2 });
      } else if (e.how === 'spark') {
        if (ready('spark', 90)) noise({ from: vary(6500, 0.2), to: 3000, time: 0.04, volume: 0.05, type: 'highpass' });
      } else if (ready('hit', 45)) tone({ from: vary(420, 0.12), to: 130, time: 0.05, volume: 0.09, type: 'triangle' });
    },
    kill(e) {
      if (!ready('kill', 50)) return;
      // a crunch of metal, and a small falling digital chirp
      const f = vary(760, 0.2);
      noise({ from: vary(1700, 0.2), to: 220, time: 0.13, volume: e.how === 'ram' ? 0.22 : 0.15 });
      tone({ from: f, to: f * 0.3, time: 0.12, volume: 0.06, type: 'square', wait: 0.02 });
    },
    hurt() {
      if (!ready('hurt', 160)) return;
      tone({ from: vary(240), to: 70, time: 0.2, volume: 0.28, type: 'sawtooth' });
      noise({ from: 900, time: 0.14, volume: 0.22 });
    },
    gem() {
      if (!ready('gem', 38)) return;
      row = time - lastGem < 0.5 ? Math.min(row + 1, 19) : 0;
      lastGem = time;
      const f = 620 * 2 ** ((SCALE[row % 5] + 12 * Math.floor(row / 5)) / 24);
      tone({ from: f, to: f * 1.02, time: 0.09, volume: 0.07, type: 'triangle' });
      tone({ from: f * 2, time: 0.06, volume: 0.03, wait: 0.03 });
    },
    level() {
      if (!ready('level', 250)) return;
      [330, 494, 659, 988].forEach((f, i) => {
        tone({ from: f, time: 0.28, volume: 0.13, type: 'sawtooth', wait: i * 0.07 });
        tone({ from: f * 2, time: 0.34, volume: 0.1, type: 'triangle', wait: i * 0.07 });
      });
      tone({ from: 82, to: 165, time: 0.45, volume: 0.3 });
      noise({ from: 900, to: 9000, time: 0.5, volume: 0.09, type: 'bandpass' });
    },
    pick() {
      if (!ready('pick', 100)) return;
      tone({ from: 494, time: 0.12, volume: 0.16, type: 'triangle' });
      tone({ from: 988, to: 1480, time: 0.24, volume: 0.16, type: 'triangle', wait: 0.07 });
      noise({ from: 1200, to: 6000, time: 0.18, volume: 0.12, type: 'bandpass' });
    },
    dead() {
      if (!ready('dead', 500)) return;
      tone({ from: 330, to: 36, time: 1.1, volume: 0.32, type: 'sawtooth' });
      tone({ from: 165, to: 28, time: 1.3, volume: 0.35 });
      noise({ from: 3500, to: 60, time: 1, volume: 0.28 });
      [440, 330, 220].forEach((f, i) =>
        tone({ from: f, time: 0.16, volume: 0.09, type: 'square', wait: 0.1 + i * 0.15 }),
      );
    },
  };

  return {
    play(e) {
      make[e.type]?.(e);
    },
    update(dt, game) {
      time += dt;
      const { p } = game,
        speed = Math.hypot(p.vx, p.vz);
      if (dt > 0 && p.wall && ready('scrape', 45)) {
        // short noises over each other make one long scrape, higher when faster
        const f = vary(500 + speed * 75, 0.12);
        noise({ from: f, to: f * 0.85, time: 0.15, volume: 0.05 + Math.min(0.06, speed * 0.0022), type: 'bandpass' });
        noise({ from: f * 3.2, to: f * 2.6, time: 0.09, volume: 0.035, type: 'bandpass' });
      }
      if (!p.exposed) beep = 3.2;
      else if ((beep -= dt) <= 0) {
        beep = 2.4;
        if (ready('beep', 500)) tone({ from: 880, to: 860, time: 0.3, volume: 0.05 });
      }
      if (speed >= FAST && !quick) {
        quick = true;
        if (ready('whoosh', 700)) {
          noise({ from: 350, to: 2800, time: 0.4, volume: 0.22, type: 'bandpass' });
          tone({ from: 90, to: 260, time: 0.3, volume: 0.13, type: 'triangle' });
        }
      } else if (speed < FAST - 2) quick = false;
    },
  };
}
