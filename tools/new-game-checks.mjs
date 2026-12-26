// Checks every game that has a game.json, and the shared parts they use. Run: node tools/new-game-checks.mjs
import fs from 'node:fs';
import { newGames, TYPES, VIEWS } from './games.mjs';
import { fill, Save } from '../src/shared/save.js';
import { Perks } from '../src/shared/perks.js';

let n = 0;
let bad = 0;
const ok = (what, v) => {
  n++;
  if (v) return;
  bad++;
  console.log('FAIL', what);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const memory = () => {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  };
};
const quiet = (f) => {
  const { warn } = console;
  console.warn = () => {};
  try {
    return f();
  } finally {
    console.warn = warn;
  }
};

// ---------- shared save ----------
{
  const storage = memory();
  const fresh = { money: 0, list: [], perks: {}, name: 'a', offer: null };
  const make = (more) => new Save({ id: 'test', fresh, storage, ...more });
  let s = make();
  ok('save: a new player gets a fresh start', same(s.load(), fresh) && !s.found);
  s.write({ ...fresh, money: 5, perks: { a: 2 } }, 'Level 1');
  s = make();
  ok('save: comes back the same', same(s.load(), { ...fresh, money: 5, perks: { a: 2 } }) && s.found);
  s = make({ fresh: { ...fresh, gems: 3 } });
  ok('save: an old save gets the new parts and keeps the rest', s.load().gems === 3 && s.load().money === 5);
  s = make({ version: 3, upgrade: { 2: (d) => ({ ...d, money: d.money * 10 }), 3: (d) => ({ ...d, name: 'c' }) } });
  ok('save: upgrades run in order', s.load().money === 50 && s.load().name === 'c');
  s.write(s.load());
  ok('save: an upgrade runs only once', s.load().money === 50);
  s = make();
  ok('save: a save from a newer version still opens', s.load().money === 50);
  s.write(s.load());
  ok('save: and keeps its newer version', JSON.parse(storage.getItem(s.key)).v === 3);
  const text = make({ version: 3 }).export();
  const other = memory();
  ok('save: export and import', make({ version: 3, storage: other }).import(text) === '');
  ok('save: the import has everything', make({ version: 3, storage: other }).load().money === 50);
  ok(
    'save: a save from another game is refused',
    new Save({ id: 'x', fresh, version: 3, storage: other }).import(text),
  );
  ok('save: half a text is refused', make({ version: 3 }).import(text.slice(0, -9)) !== '');
  s = make({ version: 3 });
  s.import(text);
  ok('save: the running game cannot write over an import', !s.write({ ...fresh }) && make().load().money === 50);
  storage.setItem(s.key, '{"half a sa');
  ok(
    'save: a broken save gives a fresh start',
    same(
      quiet(() => make().load()),
      fresh,
    ),
  );
  ok('save: and is kept', storage.getItem(s.key + '-broken') === '{"half a sa');
  ok('save: wrong kinds of values are replaced', same(fill({ a: 1, b: [] }, { a: 'x', b: {} }), { a: 1, b: [] }));
}

// ---------- shared perks ----------
{
  const list = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, max: 2, text: () => '' }));
  list[3].needs = { a: 1 };
  const p = new Perks(list);
  ok('perks: nothing to pick at first', !p.owed && !p.deal().length && !p.take('a'));
  p.give(2);
  const first = p.deal().map((q) => q.id);
  ok('perks: three different ones', new Set(first).size === 3 && !first.includes('d'));
  ok(
    'perks: the same three after loading',
    same(
      new Perks(list, p.save()).deal().map((q) => q.id),
      first,
    ),
  );
  ok('perks: one that was not offered cannot be taken', !p.take('d'));
  ok('perks: taking one uses one pick', p.take('a') && p.level('a') === 1 && p.owed === 1);
  p.give(20);
  for (let i = 0; i < 30 && p.owed; i++) p.take(p.deal()[0].id);
  ok('perks: all can be filled, and then none are owed', p.total === 8 && p.owed === 0);
  const later = new Perks(list, { levels: { a: 1, gone: 3 }, picks: 1 });
  ok('perks: a perk that no longer exists stays in the save', later.save().levels.gone === 3);
}

// ---------- the filter on the start page ----------
const goodTypes = (list) => list?.length > 0 && list.every((t) => TYPES.includes(t));
for (const [, id, rest] of fs.readFileSync('src/home/page.html', 'utf8').matchAll(/<a id="(\w+)"([^>]*)>/g)) {
  const types = rest.match(/data-types="([^"]*)"/)?.[1].split(',');
  ok(`start page: ${id} has types from the list in tools/games.mjs`, goodTypes(types));
  ok(`start page: ${id} has a view`, VIEWS.includes(rest.match(/data-view="([^"]*)"/)?.[1]));
}

// ---------- each game ----------
const PARTS = {
  audio: ['general', 'manual'],
  buttons: ['general', 'manual'],
  perks: ['general', 'manual', 'none'],
  graphics: ['general', 'manual', 'none'],
  saving: ['general', 'manual'],
  menus: ['general', 'manual'],
};
for (const game of newGames()) {
  const { id, folder, choices = {}, manual = {} } = game;
  const say = (what, v) => ok(`${folder} ${what}`, v);
  say('id in game.json is the name of the folder', folder === `src/${id}/`);
  say('has a name and a line about it', !!game.name && !!game.about && !game.about.startsWith('Write what'));
  say(`types: ask the person, and pick from ${TYPES.join(', ')}`, goodTypes(game.types));
  say(`view: ask the person, and pick from ${VIEWS.join(', ')}`, VIEWS.includes(game.view));
  say('has a version like 0.01', /^\d+\.\d\d$/.test(game.version));
  say('has a colour like #ffd24a', /^#[0-9a-f]{6}$/i.test(game.colour));
  for (const [part, words] of Object.entries(PARTS)) {
    say(`choice for ${part} is one of: ${words.join(', ')}`, words.includes(choices[part]));
    if (choices[part] === 'manual')
      say(`"manual" in game.json tells how ${part} works and why`, manual[part]?.length > 9);
  }
  if (!game.hidden)
    for (const file of ['tickets.html', '.github/ISSUE_TEMPLATE/bug.yml', '.github/ISSUE_TEMPLATE/idea.yml'])
      say(`is in the game list of ${file}`, fs.readFileSync(file, 'utf8').includes(game.name));

  const code = fs
    .readdirSync(folder, { recursive: true })
    .filter((f) => f.endsWith('.js'))
    .map((f) => fs.readFileSync(folder + f, 'utf8'))
    .join('\n');
  const uses = (file) => code.includes(`shared/${file}'`);
  if (choices.menus === 'general') say('uses the shared menus', uses('menus.js'));
  else say('has a page.html of its own', fs.existsSync(folder + 'page.html'));
  if (choices.perks === 'general') say('uses the shared perks', uses('perks.js'));
  if (choices.saving === 'general') {
    say('uses the shared save', uses('save.js'));
    say('does not use localStorage by itself', !/localStorage/.test(code));
  }
  if (choices.audio === 'general') say('makes sounds with shared/sound.js', !/new AudioContext/.test(code));
  if (choices.buttons === 'general') say('gets keys from the shared menus', !/['"]key(down|up)['"]/.test(code));

  // the rules must run without a browser
  let core = {};
  try {
    core = await import(`../${folder}core.js`);
  } catch (e) {
    say(`core.js runs without a browser (${e.message})`, false);
  }
  const { Game, FRESH } = core;
  say('core.js has Game and FRESH', typeof Game === 'function' && !!FRESH);
  if (Game && FRESH) {
    const make = (d) => new Game(structuredClone(d));
    const saved = make(FRESH).save();
    say('everything it saves is listed in FRESH', same(Object.keys(saved).sort(), Object.keys(FRESH).sort()));
    say('a save loads and saves again the same', same(make(saved).save(), saved));
    if (choices.perks === 'general') {
      const start = make(FRESH);
      const levels = Object.fromEntries(start.perks.list.map((q) => [q.id, 1]));
      const g = make({ ...saved, perks: { levels, picks: 2, offer: null } });
      say('skills come back from a save', same(g.perks.save().levels, levels) && g.perks.picks === 2);
      say('has nextRun()', typeof g.nextRun === 'function');
      for (let i = 0; i < 3; i++) g.nextRun?.();
      say('skills stay in the next run', same(g.save().perks.levels, levels) && g.perks.picks === 2);
      for (const q of start.perks.list)
        for (let l = 1; l <= q.max; l++) say(`skill ${q.id} has a text for level ${l}`, !!q.text(l));
      say('has at least three skills', start.perks.list.length >= 3);
    }
  }
  if (fs.existsSync(folder + 'checks.js')) await (await import(`../${folder}checks.js`)).default(say);
  else say('has a checks.js', false);
}
console.log(bad ? `${bad} of ${n} failed` : `all ${n} passed`);
process.exit(bad ? 1 : 0);
