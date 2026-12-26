// Runs every check at the same time, for at most three minutes each. Run: npm test
import { spawn } from 'node:child_process';

const CHECKS = [
  'mountain-checks',
  'giant-powers',
  'kite-checks',
  'axe-checks',
  'survivors-checks',
  'new-game-checks',
  'counter-checks',
];
const results = await Promise.all(
  CHECKS.map(
    (name) =>
      new Promise((done) => {
        let text = '';
        const child = spawn(process.execPath, [`tools/${name}.mjs`]);
        child.stdout.on('data', (part) => (text += part));
        child.stderr.on('data', (part) => (text += part));
        const late = setTimeout(() => {
          text += '\nStuck: stopped after three minutes.';
          child.kill('SIGKILL');
        }, 180000);
        child.on('exit', (code, signal) => {
          clearTimeout(late);
          done({ name, code: signal ? 1 : code, text });
        });
      }),
  ),
);
for (const { name, code, text } of results) {
  console.log(code ? 'FAILED ' : 'ok     ', name);
  if (code) console.log(text);
}
process.exit(results.some((r) => r.code) ? 1 : 0);
