// Runs every check at the same time. Run: npm test
import { spawn } from 'node:child_process';

const CHECKS = ['mountain-checks', 'giant-powers', 'kite-checks', 'axe-checks', 'survivors-checks'];
const results = await Promise.all(
  CHECKS.map(
    (name) =>
      new Promise((done) => {
        let text = '';
        const child = spawn(process.execPath, [`tools/${name}.mjs`]);
        child.stdout.on('data', (part) => (text += part));
        child.stderr.on('data', (part) => (text += part));
        child.on('exit', (code) => done({ name, code, text }));
      }),
  ),
);
for (const { name, code, text } of results) {
  console.log(code ? 'FAILED ' : 'ok     ', name);
  if (code) console.log(text);
}
process.exit(results.some((r) => r.code) ? 1 : 0);
