'use strict';
// ============================================================
//  THE CAVES: the rules. No drawing and no browser in here,
//  so tools/caves-checks.mjs and tools/caves-balance.mjs can play it.
//  game.js draws it and listens to the player
// ============================================================
const VERSION = '3.0';

// ---------- Number Formatting ----------
const SUFFIXES = ['','K','M','B','T','Qa','Qi','Sx','Sp','Oc','No','Dc','UDc','DDc','TDc'];
function fmt(n) {
  if (!isFinite(n)) return '0';
  if (n < 0) return '-' + fmt(-n);
  if (n < 1000) return n < 10 ? n.toFixed(1) : Math.floor(n).toString();
  const t = Math.floor(Math.log10(n) / 3);
  if (t >= SUFFIXES.length) return n.toExponential(2).replace('e+', 'e'); // the words end, the numbers do not
  const s = n / Math.pow(1000, t);
  return (s < 10 ? s.toFixed(2) : s < 100 ? s.toFixed(1) : Math.floor(s)) + ' ' + SUFFIXES[t];
}
function fmtCount(n) { return n < 1e5 ? Math.floor(n).toLocaleString('en') : fmt(n); }
function fmtTime(s) {
  if (s < 60) return Math.floor(s) + 's';
  if (s < 3600) return Math.floor(s/60) + 'm ' + Math.floor(s%60) + 's';
  if (s < 86400) return Math.floor(s/3600) + 'h ' + Math.floor((s%3600)/60) + 'm';
  return Math.floor(s/86400) + 'd ' + Math.floor((s%86400)/3600) + 'h';
}

// ---------- Game Data ----------
const MINERALS = [
  { id:'coal',     name:'Coal',          rarity:'common',    value:1,     color:'#5a5a5a', icon:'\u2B1B' },
  { id:'copper',   name:'Copper Ore',    rarity:'common',    value:3,     color:'#b87333', icon:'\uD83D\uDFE7' },
  { id:'iron',     name:'Iron Ore',      rarity:'common',    value:5,     color:'#9a9a9a', icon:'\u2B1C' },
  { id:'tin',      name:'Tin Ore',       rarity:'common',    value:8,     color:'#c8c8c8', icon:'\uD83D\uDD18' },
  { id:'silver',   name:'Silver Ore',    rarity:'uncommon',  value:25,    color:'#c0c0c0', icon:'\u26AA' },
  { id:'gold',     name:'Gold Ore',      rarity:'uncommon',  value:60,    color:'#ffd700', icon:'\uD83D\uDFE1' },
  { id:'ruby',     name:'Ruby',          rarity:'rare',      value:250,   color:'#e0115f', icon:'\uD83D\uDD34' },
  { id:'sapphire', name:'Sapphire',      rarity:'rare',      value:350,   color:'#0f52ba', icon:'\uD83D\uDD35' },
  { id:'emerald',  name:'Emerald',       rarity:'rare',      value:450,   color:'#50c878', icon:'\uD83D\uDFE2' },
  { id:'diamond',  name:'Diamond',       rarity:'epic',      value:1500,  color:'#b9f2ff', icon:'\uD83D\uDC8E' },
  { id:'mythril',  name:'Mythril',       rarity:'legendary', value:5000,  color:'#44aaff', icon:'\uD83D\uDD2E' },
  { id:'voidcrystal',name:'Void Crystal',rarity:'mythic',    value:20000, color:'#bb44ff', icon:'\uD83C\uDF11' },
];

// cost: to open it for the first time. again: in a new shaft the way is known, and it costs less
const WORLDS = [
  { id:'caves',    name:'The Caves',        desc:'Does it have a bottom? What lurks deeper?',
    minerals:[{id:'coal',w:50},{id:'copper',w:30},{id:'iron',w:15},{id:'tin',w:5}],
    richness:1, bg:'world-caves', img:'pictures/2.png', cost:0, again:0 },
  { id:'coalpits', name:'Coal Pits',        desc:'Coal-rich ground with a few secrets laying around.',
    minerals:[{id:'coal',w:35},{id:'iron',w:30},{id:'silver',w:25},{id:'gold',w:10}],
    richness:1.5, bg:'world-coalpits', img:'pictures/3.png', cost:800, again:800 },
  { id:'crystal',  name:'Crystal Caverns',  desc:'Crystalline formations hide precious gems within.',
    minerals:[{id:'silver',w:25},{id:'gold',w:30},{id:'ruby',w:25},{id:'sapphire',w:20}],
    richness:2, bg:'world-crystal', img:'pictures/4.png', cost:5000000, again:250000 },
  { id:'dragon',   name:'Dragon Mountains', desc:'The mythical place where dragons reside.',
    minerals:[{id:'gold',w:15},{id:'ruby',w:25},{id:'sapphire',w:20},{id:'emerald',w:25},{id:'diamond',w:15}],
    richness:3, bg:'world-dragon', img:'pictures/5.png', cost:5e12, again:25000000 },
  { id:'void',     name:'Void Mines',       desc:'Where reality bends and impossible minerals form.',
    minerals:[{id:'diamond',w:30},{id:'mythril',w:40},{id:'voidcrystal',w:30}],
    richness:5, bg:'world-void', img:'pictures/6.png', cost:5e20, again:5000000000 },
];

// maxLv: the limit at first. step: how much each new layer raises it. end: it never goes over this
const STAT_DEFS = [
  { id:'miningSpeed', name:'Mining Speed',       icon:'\u26A1',       maxLv:25, step:1, baseCost:100,  costMult:2.0,
    desc:'Increases auto-mining speed',
    curFn:l=>'+'+(l*8)+'%', nxtFn:l=>'+'+((l+1)*8)+'%' },
  { id:'miningPower', name:'Mining Power',       icon:'\uD83D\uDCAA', maxLv:50, step:2, baseCost:200,  costMult:1.6,
    desc:'Increases ore yield from minerals',
    curFn:l=>'x'+(1+l*0.2).toFixed(1), nxtFn:l=>'x'+(1+(l+1)*0.2).toFixed(1) },
  { id:'tapDamage',   name:'Tap Damage',         icon:'\uD83D\uDC46', maxLv:50, step:2, baseCost:150,  costMult:1.5,
    desc:'Increases mining power of a tap',
    curFn:l=>(0.25+l*0.08).toFixed(2), nxtFn:l=>(0.25+(l+1)*0.08).toFixed(2) },
  { id:'critChance',  name:'Tap Crit Chance',    icon:'\uD83C\uDFAF', maxLv:40, step:1, end:100, baseCost:300,  costMult:1.5,
    desc:'Chance for critical mining hit',
    curFn:l=>(l*1).toFixed(0)+'%', nxtFn:l=>((l+1)*1).toFixed(0)+'%' },
  { id:'critMult',    name:'Tap Crit Multiplier', icon:'\u2728',      maxLv:60, step:2, baseCost:250,  costMult:1.45,
    desc:'Bonus multiplier on critical hits',
    curFn:l=>'x'+(2+l*0.1).toFixed(1), nxtFn:l=>'x'+(2+(l+1)*0.1).toFixed(1) },
  { id:'resourceMult',name:'Resource Multiplier', icon:'\uD83C\uDFB0', maxLv:20, step:1, baseCost:500, costMult:2.0,
    desc:'Chance to duplicate mined minerals',
    curFn:l=>(l*3)+'%', nxtFn:l=>((l+1)*3)+'%' },
];

const WORKER_TYPES = [
  { id:'goblin',   name:'Goblin Miner',   rarity:'common',    power:1,   oreCost:true,
    cost:[], desc:'Cheap and cheerful. Gets the job done.' },
  { id:'dwarf',    name:'Dwarf Miner',    rarity:'common',    power:2,
    cost:[{id:'coal',n:30},{id:'iron',n:15},{id:'copper',n:10}], desc:'Sturdy and reliable. Born underground.' },
  { id:'engineer', name:'Engineer',        rarity:'uncommon',  power:5,
    cost:[{id:'silver',n:8},{id:'gold',n:3}], desc:'Smart tools, better yields.' },
  { id:'geologist', name:'Geologist',      rarity:'uncommon',  power:8,
    cost:[{id:'gold',n:10},{id:'silver',n:5}], desc:'Finds the richest veins.' },
  { id:'pyromancer',name:'Fire Mage',      rarity:'rare',      power:15,
    cost:[{id:'ruby',n:5},{id:'sapphire',n:3}], desc:'Burns through rock like butter.' },
  { id:'shaper',   name:'Crystal Shaper',  rarity:'rare',      power:25,
    cost:[{id:'emerald',n:5},{id:'sapphire',n:5}], desc:'Extracts crystals without breaking them.' },
  { id:'dragon',   name:'Dragon Tamer',    rarity:'epic',      power:50,
    cost:[{id:'diamond',n:3},{id:'ruby',n:8}], desc:'The dragon does the heavy lifting.' },
  { id:'voidwalker',name:'Void Walker',    rarity:'legendary', power:120,
    cost:[{id:'mythril',n:3},{id:'voidcrystal',n:1}], desc:'Mines across dimensions simultaneously.' },
];

// ---------- Depth ----------
// All the ore of this shaft digs it deeper. Each floor of 10 m needs twice as much as the one above it, so the
// shaft never ends and the numbers never run out: 150 m is about a million ore, and 9,900 m would be 1e300
const FLOOR = 10, ROCK = 50, HARDER = 2, LAYER = 50;
const DEPTH_VALUE = 1.04; // ore is worth so many times more on each floor
const MOST = 1e300;       // nothing goes over this, so a save never gets a broken number

function depthOf(ore) { return FLOOR * Math.log(1 + ore * (HARDER - 1) / ROCK) / Math.log(HARDER); }
function oreForDepth(m) { return ROCK * (Math.pow(HARDER, m / FLOOR) - 1) / (HARDER - 1); }
function getDepth() { return depthOf(S.totalOre); }
function layerOf(m) { return Math.floor(m / LAYER + 1e-9); }
function getDepthMult() { return Math.pow(DEPTH_VALUE, getDepth() / FLOOR); }

// The layers with a name of their own, each LAYER metres. The real depths are real: metro stations about 105 m,
// the sauna of the Pyhäsalmi mine 1,410 m, the deepest caves about 2,200 m, the deepest mine about 4 km
const LAYERS = {
  0: ['The Surface', 'Grass, a bucket and a lot of optimism.'],
  50: ['Wet Clay', 'It is in your boots now. It will always be in your boots.'],
  100: ['Metro Level', 'Real metro stations lie this deep. The trains here are late too.'],
  150: ['Somebody\'s Cellar', 'Potatoes, jam and one very surprised man.'],
  200: ['Lost Sock Layer', 'So this is where they go.'],
  250: ['The Old Mine', 'Closed in 1962. The coffee is still warm.'],
  300: ['Bone Layer', 'A big animal, or many small ones standing on each other.'],
  350: ['Cable Layer', 'Do not cut the blue one. Somebody has cut the blue one.'],
  400: ['Salt Layer', 'The goblins lick the walls. We have talked about it.'],
  450: ['Paperwork Layer', 'All the permits for this mine, pressed into stone.'],
  500: ['Underground Lake', 'No fishing. The fish asked for the sign.'],
  550: ['Echo Hall', 'It repeats what you say, but in a tired voice.'],
  600: ['Bat Disco', 'They hang upside down. So does the DJ.'],
  650: ['Very Old Coal', '300 million years old. Still younger than the lift.'],
  700: ['Crooked Tunnel', 'Dug on a Monday.'],
  750: ['Crystal Garden', 'Nobody waters it. It grows anyway.'],
  800: ['Hot Pipes', 'Nobody knows whose they are. Nobody pays the bill.'],
  850: ['Mushroom Canteen', 'Soup of the day: mushroom. Every day.'],
  900: ['Hard Granite', 'The pickaxe has asked for another job.'],
  950: ['Lost Property', 'Eleven helmets, one boot and a trombone.'],
  1000: ['One Kilometre', 'There is cake. It came down with the lift, so it is flat.'],
  1050: ['Thin Walls', 'You can hear the neighbour\'s TV. There should be no neighbour.'],
  1100: ['Fossil Queue', 'They have waited 400 million years. Number 37 is next.'],
  1150: ['Quiet Place', 'So quiet that you can hear the goblins think. It does not take long.'],
  1200: ['Goblin Holiday Village', 'Full until March.'],
  1250: ['Magnetic Iron', 'All the spoons are now here.'],
  1300: ['Worm Level', 'A real worm was found this deep in a gold mine. It had not ordered visitors.'],
  1350: ['Warm Rock', 'Shorts are now allowed at work.'],
  1400: ['The Deep Sauna', 'A mine in Finland really has a sauna this deep. Towels are not included.'],
  1450: ['Cold Shower', 'Very nice after the sauna. It is also a leak.'],
  1500: ['The Long Lift', 'The ride takes so long that the lunch break starts in it.'],
  1550: ['Locked Door', 'Somebody inside says that it is taken.'],
  1600: ['Black Marble', 'Too fine to dig. You dig it anyway.'],
  1650: ['Old Phone Layer', 'One of them still has two bars of battery.'],
  1700: ['Shaky Ground', 'It is nothing. It is probably nothing.'],
  1750: ['Union Office', 'Coffee at three. This is not a question.'],
  1800: ['Stalactite Forest', 'Or stalagmites. The geologist has stopped answering.'],
  1850: ['Glitter Dust', 'Everybody sparkles. Nobody talks about it.'],
  1900: ['Steam Vents', 'A free facial for the whole crew.'],
  1950: ['Night Shift of 1874', 'They ask if they can go home now.'],
  2000: ['Two Kilometres', 'The map ends here. Somebody drew a dragon on it and went home.'],
  2050: ['The Dragon', 'Small and polite. It says that the drawing is not fair.'],
  2100: ['Upside-Down Office', 'The chairs are on the ceiling. The meeting goes on.'],
  2150: ['Last Vending Machine', 'It takes only coins from 1980.'],
  2200: ['Deeper Than Any Cave', 'The deepest known caves end about here. From now on it is your fault.'],
  2250: ['Very Small Museum', 'One room, one stone. The guide talks for an hour.'],
  2300: ['Rubber Rock', 'The pickaxe comes back. Everybody wears a helmet now, also at dinner.'],
  2350: ['Lift Music Layer', 'The same song since 1987. The goblins know all the words.'],
  2400: ['Second Lost Sock Layer', 'These are the left ones.'],
  2450: ['Wet Paint', 'The sign has been here for 200 years. Somebody still touched it.'],
  2500: ['The Complaints Box', 'It is full. It is also the floor.'],
  2550: ['Spare Goblins', 'Still in the box. Batteries are not included.'],
  2600: ['Slow Internet', 'It is here. You found it. Please dig around the cable.'],
  2650: ['Ironing Room', 'The rock is hot and flat. Shirts have never looked better.'],
  2700: ['Quarry Karaoke', 'Rock classics only.'],
  2750: ['The Wrong Turn', 'The goblin with the map was holding a menu.'],
  2800: ['Tax Office', 'Even here.'],
  2850: ['Sleeping Troll', 'He booked a wake-up call for next century. Whisper.'],
  2900: ['Lunch From the Old Shaft', 'So this is where it fell. It is not good any more.'],
  2950: ['Almost Three', 'The crew has started to round it up.'],
  3000: ['Three Kilometres', 'The lift has its own postcode.'],
  3600: ['Old Water', 'Signs of tiny worms were found this deep in a real mine. They left no note.'],
  4000: ['The Deepest Mine', 'People have hardly mined deeper than this. The rock is 60 degrees. So is the coffee.'],
  5000: ['Five Kilometres', 'Your ears popped some time ago. Now they are popping back.'],
};
// deeper down the names are put together from two lists, and never run out
const KINDS = ['Grumpy', 'Warm', 'Forgotten', 'Squeaky', 'Polite', 'Ancient', 'Unpaid', 'Damp', 'Suspicious', 'Overtime', 'Stubborn'];
const ROCKS = ['Granite', 'Basalt', 'Gneiss', 'Quartz', 'Slate', 'Marble', 'Gabbro'];
const REMARKS = [
  'The geologist wrote only: "more of the same".', 'The goblins have given it a pet name.',
  'It was not on the plan. There is no plan.', 'It looks at you. Rock should not do that.',
  'The lift company has stopped answering.', 'Somebody has been here. They left a sandwich.',
  'It is warmer than yesterday. So is the soup.', 'The canary has asked for a helmet.',
  'This rock was here first, and it says so.',
];
function layerInfo(n) {
  const m = n * LAYER, known = LAYERS[m];
  if (known) return { at: m, name: known[0], text: known[1] };
  return { at: m, name: KINDS[n % KINDS.length] + ' ' + ROCKS[n % ROCKS.length], text: REMARKS[n % REMARKS.length] };
}

// ---------- Go Deeper: what refined minerals buy ----------
// the first twelve are from the first version. Never change an id: saves have them
const PRESTIGE_UPGRADES = [
  { id:'p1', name:'Head Start',        desc:'Start each shaft with 2,000 ore.',          cost:2  },
  { id:'p2', name:'Loyal Goblins',     desc:'Start with 5 free goblin miners.',         cost:3  },
  { id:'p3', name:'Quick Learner',     desc:'All skills cost 25% less.',                cost:5  },
  { id:'p4', name:'Power Strikes',     desc:'Tap power x5 permanently.',             cost:8  },
  { id:'p5', name:'World Memory',      desc:'Coal Pits is open in every new shaft.',    cost:10 },
  { id:'p6', name:'Deep Veins',        desc:'All mining x3 permanently.',              cost:15 },
  { id:'p7', name:'Bargain Hunter',    desc:'All skill & worker costs -30%.',          cost:40 },
  { id:'p13',name:'The Foreman',       desc:'Hires workers and sends them to the world you are in, by himself. You can switch him off.', cost:300 },
  { id:'p8', name:'Mineral Magnet',    desc:'Earn 3x Refined Minerals when you Go Deeper.', cost:20000 },
  { id:'p10',name:'Crystal Memory',    desc:'Crystal Caverns is open in every new shaft.',cost:50000},
  { id:'p9', name:'Core Mastery',      desc:'All mining x5 permanently.',              cost:1000000},
  { id:'p14',name:'Dragon Memory',     desc:'Dragon Mountains is open in every new shaft.',cost:100000000},
  { id:'p11',name:'Infinite Depth',    desc:'All mining x10 permanently.',             cost:1000000000},
  { id:'p12',name:'Omega Mine',        desc:'All mining x50 permanently.',             cost:1000000000000},
  { id:'p15',name:'Void Memory',       desc:'Void Mines is open in every new shaft.',   cost:5000000000000},
];
// these can be bought again and again. No max: they never sell out
const ENDLESS = [
  { id:'picks',  name:'Sharper Picks',    base:1000000000000,  grow:8,   icon:'\u26CF\uFE0F',
    desc:'All mining x2. The old picks are now spoons.',              now:l=>'x'+fmt(Math.pow(2, l)) },
  { id:'coffee', name:'Free Coffee',      base:2000000000000,  grow:6,   icon:'\u2615',
    desc:'Workers dig x1.5 faster. Nobody has slept since.',          now:l=>'x'+fmt(Math.pow(1.5, l)) },
  { id:'bucket', name:'Bigger Buckets',   base:10000000000, grow:12,  icon:'\uD83E\uDEA3',
    desc:'15% more Refined Minerals each time you Go Deeper.',        now:l=>'x'+Math.pow(1.15, l).toFixed(2) },
  { id:'books',  name:'Thick Handbook',   base:1000000, grow:12,  icon:'\uD83D\uDCD5',
    desc:'All skill limits go up as if you had found one more layer. Nobody reads it, but it is heavy.', now:l=>'+'+l },
  { id:'crew',   name:'Old Friends',      base:40,  grow:6,   icon:'\uD83E\uDD1D',
    desc:'One more of each worker you have ever hired waits in every new shaft.', now:l=>'+'+l },
  { id:'thumbs', name:'Strong Thumbs',    base:50,  grow:4, max:25, icon:'\uD83D\uDC4D',
    desc:'Each tap also digs 0.2% of what all workers dig in a second.', now:l=>(l*0.2).toFixed(1)+'%' },
  { id:'night',  name:'Night Shift',      base:30,  grow:3, max:10, icon:'\uD83C\uDF19',
    desc:'Workers in the other worlds are 5% less lazy.',             now:l=>(50+l*5)+'%' },
  { id:'canary', name:'Canary Club',      base:35,  grow:3, max:10, icon:'\uD83D\uDC26',
    desc:'Chests and the Ore Rush come 7% sooner. The canary sings when it smells gold.', now:l=>'-'+Math.round((1-Math.pow(0.93, l))*100)+'%' },
  { id:'rush',   name:'Long Rush',        base:45,  grow:3, max:15, icon:'\u23F1\uFE0F',
    desc:'The Ore Rush lasts 2 seconds longer.',                      now:l=>(15+l*2)+'s' },
];

// ---------- State ----------
function defaultState() {
  const w = {}; WORLDS.forEach(x => {
    const a = {}; WORKER_TYPES.forEach(t => a[t.id] = 0);
    w[x.id] = { unlocked: x.id==='caves', assigned: a, stash: 0 };
  });
  const m = {}; MINERALS.forEach(x => { m[x.id] = 0; });
  const s = {}; STAT_DEFS.forEach(x => { s[x.id] = 0; });
  const hw = {}; WORKER_TYPES.forEach(t => { hw[t.id] = 0; });
  const e = {}; ENDLESS.forEach(x => { e[x.id] = 0; });
  return {
    ore:0, totalOre:0, allTimeOre:0,
    minerals: m, activeWorld:'caves', worlds: w,
    hiredWorkers: hw, stats: s,
    clicks:0, totalClicks:0,
    refinedMinerals:0, totalRMEarned:0,
    purchasedPrestige:[], totalPrestiges:0,
    endless: e,        // how many of each endless upgrade
    bestDepth: 0,      // metres, the deepest shaft ever
    known: ['caves'],  // the worlds ever opened
    met: [],           // the kinds of workers ever hired, for Old Friends
    foreman: true,     // is he working, once he is bought
    achievedMilestones: [],
    cheated: false, // the cheat codes were used, so this save stays off the leaderboard
    lastUpdate: Date.now(), startTime: Date.now(),
  };
}
let S = defaultState();

// every bit of ore comes in here
function earn(n) {
  if (!(n > 0)) return;
  S.ore = Math.min(S.ore + n, MOST);
  S.totalOre = Math.min(S.totalOre + n, MOST);
  S.allTimeOre = Math.min(S.allTimeOre + n, MOST);
}
function has(pid) { return S.purchasedPrestige.includes(pid); }
function level(id) { return S.endless[id] || 0; }

const MILESTONES = [
  { id: 'click1',     check: () => S.totalClicks >= 1,       label: 'First Strike',      reward: 5 },
  { id: 'click10',    check: () => S.totalClicks >= 10,      label: '10 Clicks',          reward: 20 },
  { id: 'click100',   check: () => S.totalClicks >= 100,     label: '100 Clicks',         reward: 200 },
  { id: 'click1000',  check: () => S.totalClicks >= 1000,    label: '1,000 Clicks',       reward: 2000 },
  { id: 'click5000',  check: () => S.totalClicks >= 5000,    label: '5,000 Clicks',       reward: 15000 },
  { id: 'click10000', check: () => S.totalClicks >= 10000,   label: '10,000 Clicks!',     reward: 100000 },
  { id: 'worker1',    check: () => getTotalHired() >= 1,     label: 'First Hire',         reward: 100 },
  { id: 'worker10',   check: () => getTotalHired() >= 10,    label: '10 Workers',         reward: 5000 },
  { id: 'worker50',   check: () => getTotalHired() >= 50,    label: 'Mining Crew',        reward: 50000 },
  { id: 'ore1k',      check: () => S.allTimeOre >= 1000,     label: '1K Ore Mined',       reward: 500 },
  { id: 'ore10k',     check: () => S.allTimeOre >= 10000,    label: '10K Ore Mined',      reward: 2000 },
  { id: 'ore100k',    check: () => S.allTimeOre >= 100000,   label: '100K Ore Mined',     reward: 10000 },
  { id: 'ore1m',      check: () => S.allTimeOre >= 1000000,  label: '1M Ore Mined',       reward: 50000 },
  { id: 'ore10m',     check: () => S.allTimeOre >= 10000000, label: '10M Ore Mined',      reward: 200000 },
  { id: 'ore100m',    check: () => S.allTimeOre >= 100000000,label: '100M Ore Mined',     reward: 1000000 },
  { id: 'ore1b',      check: () => S.allTimeOre >= 1e9,      label: '1B Ore Mined',       reward: 10000000 },
  { id: 'prestige1',  check: () => S.totalPrestiges >= 1,    label: 'Gone Deeper',        reward: 5000 },
  { id: 'world2',     check: () => WORLDS.filter(w=>S.worlds[w.id]?.unlocked).length >= 2, label: 'Explorer', reward: 2000 },
  { id: 'world5',     check: () => WORLDS.filter(w=>S.worlds[w.id]?.unlocked).length >= 5, label: 'World Conqueror', reward: 500000 },
];

// ---------- Stat Calculations ----------
function getCostReduce() { return has('p7') ? 0.7 : 1; }

// a skill can go higher with each layer that was ever found
function layersFound() { return layerOf(S.bestDepth); }
function getStatMax(sd) { return Math.min(sd.end || Infinity, sd.maxLv + sd.step * (layersFound() + level('books'))); }

function getMiningSpeed() {
  const base = 0.15; // nodes progress per second per worker
  return base * (1 + S.stats.miningSpeed * 0.08);
}
function getMiningPower() { return 1 + S.stats.miningPower * 0.2; }
function getTapDmg() {
  let d = 0.25 + S.stats.tapDamage * 0.08;
  if (has('p4')) d *= 5;
  return d;
}
function getCritChance() { return Math.min(1, S.stats.critChance * 0.01); }
function getCritMult()   { return 2 + S.stats.critMult * 0.1; }
function getResMult()    { return S.stats.resourceMult * 0.03; } // over 1: one more for sure, and a chance for the next

function getPrestigeMult() {
  let m = 1 + S.totalRMEarned * 0.25;
  if (has('p6'))  m *= 3;
  if (has('p9'))  m *= 5;
  if (has('p11')) m *= 10;
  if (has('p12')) m *= 50;
  return m * Math.pow(2, level('picks'));
}
// how much one piece of ore is worth more in this world, by everything together
function getOreMult(world) { return getMiningPower() * getPrestigeMult() * getDepthMult() * world.richness; }

// Worker power = sum of (count * type.power) for a world
function getWorldWorkerPower(wid) {
  const wa = S.worlds[wid]?.assigned;
  if (!wa) return 0;
  let total = 0;
  WORKER_TYPES.forEach(t => { total += (wa[t.id] || 0) * t.power; });
  return total * Math.pow(1.5, level('coffee'));
}
function getWorldWorkerCount(wid) {
  const wa = S.worlds[wid]?.assigned;
  if (!wa) return 0;
  let c = 0; WORKER_TYPES.forEach(t => { c += (wa[t.id] || 0); }); return c;
}
function getTotalHired() {
  let c = 0; WORKER_TYPES.forEach(t => { c += (S.hiredWorkers[t.id] || 0); }); return c;
}
function getFreeByType(tid) {
  let assigned = 0;
  WORLDS.forEach(w => { assigned += (S.worlds[w.id]?.assigned?.[tid] || 0); });
  return (S.hiredWorkers[tid] || 0) - assigned;
}
function getTotalFree() {
  let f = 0; WORKER_TYPES.forEach(t => { f += getFreeByType(t.id); }); return f;
}

function getGoblinCost() {
  return Math.ceil(20 * Math.pow(1.5, S.hiredWorkers.goblin || 0) * getCostReduce());
}
function getWorkerMineralCost(wt) {
  // Each additional worker of the same type costs 50% more minerals
  const owned = S.hiredWorkers[wt.id] || 0;
  const mult = Math.pow(1.5, owned) * getCostReduce();
  return wt.cost.map(c => ({ id: c.id, n: Math.ceil(c.n * mult) }));
}
function canAffordWorker(wt) {
  if (wt.oreCost) return S.ore >= getGoblinCost();
  return getWorkerMineralCost(wt).every(c => (S.minerals[c.id] || 0) >= c.n);
}

function getStatCost(statId) {
  const sd = STAT_DEFS.find(s=>s.id===statId);
  return Math.ceil(sd.baseCost * Math.pow(sd.costMult, S.stats[statId]) * getCostReduce() * (has('p3') ? 0.75 : 1));
}

function getPrestigeGain() {
  let g = Math.sqrt(S.totalOre / 5e4);
  if (has('p8')) g *= 3;
  return Math.floor(g * Math.pow(1.15, level('bucket')));
}

function getIdleShare() { return 0.5 + level('night') * 0.05; }
// pieces of ore in a second
function getWorldSpeed(wid) { return getMiningSpeed() * getWorldWorkerPower(wid); }
function getWorldOreRate(wid) {
  const world = WORLDS.find(w=>w.id===wid);
  const speed = getWorldSpeed(wid);
  if (!speed || !world) return 0;
  return speed * worldAvgValue(world) * getOreMult(world) * (1 + getResMult()) * (wid === S.activeWorld ? 1 : getIdleShare());
}

function getTotalOreRate() {
  let total = 0;
  WORLDS.forEach(w => { if (S.worlds[w.id]?.unlocked) total += getWorldOreRate(w.id); });
  return total;
}

function worldAvgValue(world) {
  let totalW = 0, totalV = 0;
  world.minerals.forEach(m => {
    const min = MINERALS.find(x=>x.id===m.id);
    totalW += m.w; totalV += m.w * min.value;
  });
  return totalV / totalW;
}

function pickMineral(world) {
  const total = world.minerals.reduce((s,m) => s + m.w, 0);
  let r = Math.random() * total;
  for (const m of world.minerals) {
    r -= m.w; if (r <= 0) return m.id;
  }
  return world.minerals[world.minerals.length - 1].id;
}

// ---------- Digging ----------
// A fast crew would dig hundreds of pieces in a second. Nobody can see that, and a phone cannot draw it. So each
// piece on the screen then stands for many, and about POPS of them are ready in a second
const POPS = 8;
function getStack(speed) { return Math.max(1, Math.ceil(speed / POPS)); }

// n pieces of one mineral come out. Gives what they were worth
function dig(world, mid, n) {
  const c = n * getResMult(), extra = Math.floor(c) + (Math.random() < c % 1 ? 1 : 0);
  const value = MINERALS.find(m => m.id === mid).value * getOreMult(world) * (n + extra);
  S.minerals[mid] = Math.min((S.minerals[mid] || 0) + n + extra, MOST);
  earn(value);
  return value;
}
// what a tap gives at once, before the luck and the combo
function getTapOre(world) {
  return getTapDmg() * getOreMult(world) + level('thumbs') * 0.002 * getTotalOreRate();
}
// what the workers in the other worlds do in dt seconds: ore at once, and the minerals wait there
function digElsewhere(dt) {
  WORLDS.forEach(w => {
    const ws = S.worlds[w.id];
    if (w.id === S.activeWorld || !ws?.unlocked) return;
    const speed = getWorldSpeed(w.id);
    if (speed <= 0) return;
    earn(getWorldOreRate(w.id) * dt);
    ws.stash = Math.min((ws.stash || 0) + speed * getIdleShare() * dt, MOST);
  });
}
// the crew worked for sec seconds while nobody looked. Gives what they did, or null
function workAlone(sec) {
  if (!(sec > 0)) return null;
  const before = getDepth(), ore = getTotalOreRate() * sec;
  WORLDS.forEach(w => {
    const ws = S.worlds[w.id];
    if (w.id !== S.activeWorld && ws?.unlocked) ws.stash = Math.min((ws.stash || 0) + getWorldSpeed(w.id) * getIdleShare() * sec, MOST);
  });
  earn(ore);
  return { ore, metres: getDepth() - before };
}

// The deepest shaft ever. Each new layer raises the limits of all skills, and gives some refined minerals.
// Gives the new layers, or an empty list
function checkDepth() {
  const m = getDepth(), old = layersFound(), found = [];
  if (m <= S.bestDepth) return found;
  S.bestDepth = m;
  for (let n = old + 1; n <= layerOf(m); n++) {
    const rm = Math.ceil(n / 4);
    S.refinedMinerals += rm; S.totalRMEarned += rm;
    found.push({ ...layerInfo(n), rm });
  }
  return found;
}

// ---------- Actions ----------
function buyStat(statId, times = 1) {
  const sd = STAT_DEFS.find(s=>s.id===statId);
  let n = 0;
  while (n < times && S.stats[statId] < getStatMax(sd)) {
    const cost = getStatCost(statId);
    if (S.ore < cost) break;
    S.ore -= cost; S.stats[statId]++; n++;
  }
  return n;
}

// What one press buys: as many levels as the ore is enough for, at most times. Always at least one, to show its price
function planStat(statId, times) {
  const sd = STAT_DEFS.find(s=>s.id===statId), room = getStatMax(sd) - S.stats[statId];
  let n = 0, cost = 0, next = getStatCost(statId);
  while (n < Math.min(times, room) && (n === 0 || cost + next <= S.ore)) {
    cost += next; n++;
    next = Math.ceil(getStatCost(statId) * Math.pow(sd.costMult, n));
  }
  return { n, cost };
}
// the same for workers. cost: [{ id, n }], and for goblins the id is ore
function planHire(wt, times) {
  const one = wt.oreCost ? [{ id: 'ore', n: getGoblinCost() }] : getWorkerMineralCost(wt);
  const have = c => (c.id === 'ore' ? S.ore : S.minerals[c.id] || 0);
  let n = 0, cost = one.map(c => ({ id: c.id, n: 0 }));
  while (n < times) {
    const next = cost.map((c, i) => ({ id: c.id, n: c.n + Math.ceil(one[i].n * Math.pow(1.5, n)) }));
    if (n > 0 && next.some(c => have(c) < c.n)) break;
    cost = next; n++;
  }
  return { n, cost };
}

// limit: the most ore to spend
function hireWorkerType(tid, times = 1, limit = Infinity) {
  const wt = WORKER_TYPES.find(t=>t.id===tid);
  if (!wt) return 0;
  let n = 0;
  while (n < times && canAffordWorker(wt)) {
    if (wt.oreCost) {
      const cost = getGoblinCost();
      if (cost > limit) break;
      S.ore -= cost; limit -= cost;
    } else getWorkerMineralCost(wt).forEach(c => { S.minerals[c.id] -= c.n; });
    S.hiredWorkers[tid] = (S.hiredWorkers[tid] || 0) + 1; n++;
  }
  if (n && !S.met.includes(tid)) S.met.push(tid);
  return n;
}

function getReassignCost(tid) {
  const wt = WORKER_TYPES.find(t=>t.id===tid);
  // Cost scales with worker power: 50 * power^1.5
  return Math.ceil(50 * Math.pow(wt.power, 1.5));
}

function assignWorker(wid, tid, delta) {
  if (!S.worlds[wid]?.unlocked) return;
  if (delta > 0 && getFreeByType(tid) <= 0) return;
  if (delta < 0) {
    if ((S.worlds[wid].assigned[tid] || 0) <= 0) return;
    const cost = getReassignCost(tid);
    if (S.ore < cost) return;
    S.ore -= cost;
  }
  S.worlds[wid].assigned[tid] = (S.worlds[wid].assigned[tid] || 0) + delta;
}

function assignAllFree(wid) {
  if (!S.worlds[wid]?.unlocked) return;
  WORKER_TYPES.forEach(t => {
    const free = getFreeByType(t.id);
    if (free > 0) S.worlds[wid].assigned[t.id] = (S.worlds[wid].assigned[t.id] || 0) + free;
  });
}
// everybody from the other worlds comes to this one
function getGatherCost(wid) {
  let cost = 0;
  WORLDS.forEach(w => { if (w.id !== wid) WORKER_TYPES.forEach(t => { cost += (S.worlds[w.id]?.assigned?.[t.id] || 0) * getReassignCost(t.id); }); });
  return cost;
}
function gather(wid) {
  const cost = getGatherCost(wid);
  if (!S.worlds[wid]?.unlocked || S.ore < cost) return false;
  S.ore -= cost;
  WORLDS.forEach(w => { if (w.id !== wid) WORKER_TYPES.forEach(t => { S.worlds[w.id].assigned[t.id] = 0; }); });
  assignAllFree(wid);
  return true;
}
// The Foreman hires who he can, and sends the free ones to the world on the screen.
// For goblins he takes only a tenth of the ore, so that the player can still save for a world
function foremanWorks() {
  if (!has('p13') || !S.foreman) return;
  WORKER_TYPES.forEach(t => hireWorkerType(t.id, 100, S.ore * 0.1));
  if (getTotalFree() > 0) assignAllFree(S.activeWorld);
}

// Goes to another world and picks up the minerals that its workers have found. Gives how many, or null
function goToWorld(wid) {
  if (wid === S.activeWorld || !S.worlds[wid]?.unlocked) return null;
  const world = WORLDS.find(w => w.id === wid), ws = S.worlds[wid], n = Math.floor(ws.stash || 0);
  ws.stash = 0;
  S.activeWorld = wid;
  if (n <= 200) for (let i = 0; i < n; i++) S.minerals[pickMineral(world)]++;
  else {
    const total = world.minerals.reduce((s,m) => s + m.w, 0);
    world.minerals.forEach(m => { S.minerals[m.id] = Math.min(S.minerals[m.id] + Math.floor(n * m.w / total), MOST); });
  }
  return n;
}

function getWorldCost(wid) {
  const world = WORLDS.find(w=>w.id===wid);
  return S.known.includes(wid) ? world.again : world.cost;
}
function unlockWorld(wid) {
  if (!S.worlds[wid] || S.worlds[wid].unlocked) return false;
  const cost = getWorldCost(wid);
  if (S.ore < cost) return false;
  S.ore -= cost;
  S.worlds[wid].unlocked = true;
  if (!S.known.includes(wid)) S.known.push(wid);
  return true;
}

function sellMinerals() {
  let total = 0;
  MINERALS.forEach(m => {
    total += (S.minerals[m.id] || 0) * m.value;
    S.minerals[m.id] = 0;
  });
  earn(total);
  return total;
}

// A new shaft: ore, workers and worlds start over. The skills stay, like everything that the player has picked
function goDeeper() {
  const gain = getPrestigeGain();
  if (gain <= 0) return 0;
  const fresh = defaultState();
  S.refinedMinerals += gain; S.totalRMEarned += gain; S.totalPrestiges++;
  S.ore = 0; S.totalOre = 0; S.clicks = 0;
  S.hiredWorkers = fresh.hiredWorkers; S.worlds = fresh.worlds; S.minerals = fresh.minerals;
  S.activeWorld = 'caves';

  if (has('p1')) earn(2000);
  if (has('p2')) S.hiredWorkers.goblin = 5;
  S.met.forEach(tid => { S.hiredWorkers[tid] += level('crew'); });
  [['p5','coalpits'],['p10','crystal'],['p14','dragon'],['p15','void']].forEach(([p, w]) => { if (!has(p)) return; S.worlds[w].unlocked = true; if (!S.known.includes(w)) S.known.push(w); });
  return gain;
}

function buyPrestigeUpg(pid) {
  const pu = PRESTIGE_UPGRADES.find(p=>p.id===pid);
  if (!pu || has(pid)) return false;
  if (S.refinedMinerals < pu.cost) return false;
  S.refinedMinerals -= pu.cost;
  S.purchasedPrestige.push(pid);
  return true;
}
function getEndlessCost(id) {
  const e = ENDLESS.find(x => x.id === id);
  return Math.ceil(e.base * Math.pow(e.grow, level(id)));
}
function buyEndless(id) {
  const e = ENDLESS.find(x => x.id === id), cost = getEndlessCost(id);
  if (level(id) >= (e.max || Infinity) || S.refinedMinerals < cost) return false;
  S.refinedMinerals -= cost;
  S.endless[id] = level(id) + 1;
  return true;
}

// ---------- Combo, chests and the Ore Rush ----------
function comboMult(c) { return c >= 80 ? 10 : c >= 50 ? 8 : c >= 25 ? 5 : c >= 12 ? 3 : c >= 5 ? 2 : 1; }
const BONUS_TYPES = [
  { id: 'golden',  label: 'GOLDEN CHEST',  oreMult: 5,  rm: 0,  color: '#ffd700' },
  { id: 'diamond', label: 'DIAMOND VEIN',  oreMult: 10, rm: 0,  color: '#b9f2ff' },
  { id: 'mythril', label: 'MYTHRIL METEOR', oreMult: 20, rm: 1, color: '#44aaff' },
];
// at least what the whole crew digs in some seconds, so that a chest is always worth it
function openBonus(bt) {
  const world = WORLDS.find(w => w.id === S.activeWorld);
  const ore = Math.max(worldAvgValue(world) * getOreMult(world) * bt.oreMult * 10, getTotalOreRate() * bt.oreMult * 4);
  const rm = bt.rm && Math.max(bt.rm, Math.floor(getPrestigeGain() * 0.02));
  earn(ore);
  S.refinedMinerals += rm; S.totalRMEarned += rm;
  return { ore, rm };
}
function getWait() { return Math.pow(0.93, level('canary')); }
function nextBonus() { return (120 + Math.random() * 180) * 1000 * getWait(); } // 2-5 min
function nextRush()  { return (300 + Math.random() * 300) * 1000 * getWait(); } // 5-10 min
function getRushTime() { return (15 + level('rush') * 2) * 1000; }

function checkMilestones() {
  return MILESTONES.filter(ms => {
    if (S.achievedMilestones.includes(ms.id) || !ms.check()) return false;
    S.achievedMilestones.push(ms.id);
    earn(ms.reward);
    return true;
  });
}

// ---------- Save ----------
const SAVE_KEY = 'deepMine_v2'; // never rename
const SAVE_V = 3;
const number = (n, other = 0) => (typeof n === 'number' && isFinite(n) && n >= 0 ? Math.min(n, MOST) : other);

const OLD_PRICES = { p7:25, p8:50, p9:100, p10:200, p11:500, p12:2000 }; // before version 3
// Makes the state from a saved one of any version. Gives { state, measured }, where measured is the depth that an
// old player gets for the digging of before, or 0
function openSave(d) {
  const s = defaultState();
  Object.keys(s).forEach(k => { if (d[k] !== undefined && d[k] !== null) s[k] = d[k]; });
  ['ore','totalOre','allTimeOre','clicks','totalClicks','refinedMinerals','totalRMEarned','totalPrestiges','bestDepth']
    .forEach(k => { s[k] = number(s[k]); });
  const fresh = defaultState();
  WORLDS.forEach(w => {
    const ws = s.worlds[w.id] || (s.worlds[w.id] = fresh.worlds[w.id]);
    // Migrate old format: workers (number) → assigned.goblin
    if (typeof ws.workers === 'number') { ws.assigned = { goblin: ws.workers }; delete ws.workers; }
    if (!ws.assigned) ws.assigned = {};
    WORKER_TYPES.forEach(t => { ws.assigned[t.id] = number(ws.assigned[t.id]); });
    ws.stash = number(ws.stash);
  });
  if (!s.worlds[s.activeWorld]) s.activeWorld = 'caves';
  // Migrate old totalWorkers → hiredWorkers.goblin
  if (typeof d.totalWorkers === 'number' && !d.hiredWorkers) s.hiredWorkers = { goblin: d.totalWorkers };
  WORKER_TYPES.forEach(t => { s.hiredWorkers[t.id] = number(s.hiredWorkers[t.id]); });
  MINERALS.forEach(m => { s.minerals[m.id] = number(s.minerals[m.id]); });
  STAT_DEFS.forEach(sd => { s.stats[sd.id] = number(s.stats[sd.id]); });
  ENDLESS.forEach(e => { s.endless[e.id] = number(s.endless[e.id]); });
  ['purchasedPrestige','achievedMilestones','met','known'].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; });
  let measured = 0;
  if ((d.v || 2) < 3) {
    // Version 3 brought the depth. The refined minerals tell how big the best shaft before this one was at least:
    // all but the last few came from it
    const magnet = s.purchasedPrestige.includes('p8') ? 3 : 1;
    const before = s.totalPrestiges ? 5e4 * Math.pow(s.totalRMEarned / magnet / Math.min(s.totalPrestiges, 2), 2) : 0;
    const most = number(Math.max(s.totalOre, before));
    s.bestDepth = measured = depthOf(most);
    // worlds were cheaper then, and stay so for who has been there
    s.known = WORLDS.filter(w => s.worlds[w.id].unlocked || most >= w.again).map(w => w.id);
    // so were some upgrades. What the player could buy at the old price is bought at the old price
    Object.entries(OLD_PRICES).forEach(([id, cost]) => {
      if (s.purchasedPrestige.includes(id) || s.refinedMinerals < cost) return;
      s.refinedMinerals -= cost; s.purchasedPrestige.push(id);
    });
    s.met = WORKER_TYPES.filter(t => s.hiredWorkers[t.id] > 0).map(t => t.id);
    if (s.totalPrestiges && !s.met.includes('goblin')) s.met.push('goblin');
  }
  return { state: s, measured };
}
// lastUpdate is not the time of saving: it is until when the crew has been paid. A hidden page saves too, but digs only when it is back
function saveText() { return JSON.stringify({ ...S, v: SAVE_V }); }

// ---------- Leaderboard ----------
// The score server takes only numbers under 1e21, and a deep shaft gives far more. So over SCORE_TOP the score goes
// up one tiny step for each time that the ore gets ten times bigger. games/shared/ranks.js turns it back into ore.
// Only two digits are sent, so that a new record goes out now and then and not every minute
const SCORE_TOP = 9.9e20, SCORE_STEP = 3e16;
function scoreOf(ore) {
  const n = +(Math.floor(+(ore / Math.pow(10, Math.floor(Math.log10(ore)))).toFixed(9) * 10) / 10 + 'e' + Math.floor(Math.log10(ore)));
  return n < SCORE_TOP ? n : SCORE_TOP + SCORE_STEP * Math.log10(n / SCORE_TOP);
}
