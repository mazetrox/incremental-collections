// Saves a copy of the scores and the visitor count to counter/backups/ on this computer. Run: npm run save-scores
// It only reads. You must be logged in to Cloudflare: npx wrangler login
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const file = `backups/${new Date().toISOString().slice(0, 19).replace(/:/g, '.')}.sql`;
fs.mkdirSync('counter/backups', { recursive: true });
const { status } = spawnSync(`npx wrangler d1 export incremental-visitors --remote --output ${file}`, {
  cwd: 'counter',
  shell: true,
  stdio: ['inherit', 'ignore', 'inherit'],
});
const there = !status && fs.existsSync('counter/' + file);
console.log(there ? `Saved counter/${file}` : 'It did not work. Try: npx wrangler login');
process.exit(there ? 0 : 1);
