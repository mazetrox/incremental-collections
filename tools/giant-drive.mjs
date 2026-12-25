// Checks the hard drive odds: per smash, and per run of about 700 smashes.
import { Core } from '../src/giant/core.js';
const m = process.argv[2],
  c = new Core(m);
let hits = 0,
  runs = 0;
const N = 400000;
for (let i = 0; i < N; i++) {
  c.drive = null;
  c.kill({ st: 0, s: 0.3, x: 0, z: 0 });
  hits += !!c.drive;
  c.pay.length = c.ev.length = 0;
}
for (let r = 0; r < 4000; r++) {
  c.drive = null;
  for (let i = 0; i < 700; i++) {
    c.kill({ st: 0, s: 0.3, x: 0, z: 0 });
    c.pay.length = c.ev.length = 0;
  }
  runs += !!c.drive;
}
console.log(
  m,
  'per smash',
  ((hits / N) * 100).toFixed(3) + '%',
  'found in',
  (runs / 40).toFixed(1) + '% of 700-smash runs',
);
