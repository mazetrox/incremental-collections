// Starts a new game as a copy of src/starter. Run: npm run new-game -- <folder> "<Name>" "#colour"
import fs from 'node:fs';

const [id, name, colour = '#ffd24a'] = process.argv.slice(2);
const stop = (why) => {
  console.error(why);
  process.exit(1);
};
// names that pages, folders or shared settings already use
const TAKEN =
  'giant mountain kite axe caves virus tickets index music home shared starter general gameplay vol dist'.split(' ');

if (!id || !name) stop('Use: npm run new-game -- <folder> "<Name>" "#colour"');
if (!/^[a-z][a-z0-9-]{1,29}$/.test(id)) stop('The folder name can have only small letters, numbers and -.');
if (TAKEN.includes(id) || fs.existsSync('src/' + id)) stop(`"${id}" is already used. Pick another folder name.`);
if (!/^#[0-9a-f]{6}$/i.test(colour)) stop('Write the colour like #ffd24a.');
if (/["\\\n:#]/.test(name)) stop('The name cannot have quotes, colons, # or \\ in it.');

const LISTS = {
  '.github/ISSUE_TEMPLATE/bug.yml': `        - ${name}\n`,
  '.github/ISSUE_TEMPLATE/idea.yml': `        - ${name}\n`,
  'tickets.html': `        ${JSON.stringify(name)}: '${colour}',\n`,
};
// each list keeps "Start page or all games" as its last game
const lists = Object.entries(LISTS).map(([file, line]) => {
  const text = fs.readFileSync(file, 'utf8');
  const last = text.split('\n').find((l) => l.includes('Start page or all games'));
  if (!last) stop(`${file} has lost its "Start page or all games" line.`);
  return [file, text.replace(last, () => line + last)];
});

fs.cpSync('src/starter', 'src/' + id, { recursive: true });
const file = `src/${id}/game.json`;
const { hidden, ...game } = JSON.parse(fs.readFileSync(file, 'utf8'));
fs.writeFileSync(
  file,
  JSON.stringify({ ...game, id, name, colour, about: 'Write what the player does.', types: [], view: '' }, null, 2) +
    '\n',
);
for (const [f, text] of lists) fs.writeFileSync(f, text);
console.log(`Made src/${id}. Now edit its game.json, then core.js, main.js and checks.js.`);
