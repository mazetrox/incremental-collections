'use strict';
// ============================================================
//  THE CAVES: the screen. Draws the game and listens to the player.
//  The rules are in rules.js, which is loaded before this file
// ============================================================

// ---------- Event Systems State ----------
const combo = { count: 0, mult: 1, lastClick: 0 };
let nextBonusTime = Date.now() + nextBonus();
let nextRushTime = Date.now() + nextRush();
let rushActive = false;
let rushEnd = 0;
let activeBonusNode = null;

// ---------- Mineral Sprite Sheet ----------
const SPRITE_GRID = {
  coal:{c:0,r:0}, copper:{c:1,r:0}, iron:{c:2,r:0}, tin:{c:3,r:0},
  silver:{c:0,r:1}, gold:{c:1,r:1}, ruby:{c:2,r:1}, sapphire:{c:3,r:1},
  emerald:{c:0,r:2}, diamond:{c:1,r:2}, mythril:{c:2,r:2}, voidcrystal:{c:3,r:2},
};
const mineralSprites = {};

function loadSprites() {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const cols = 4, rows = 3;
        const titleH = Math.round(img.height * 0.132);
        const cellW = Math.floor(img.width / cols);
        const cellH = Math.floor((img.height - titleH) / rows);
        Object.entries(SPRITE_GRID).forEach(([id, pos]) => {
          const cv = document.createElement('canvas');
          cv.width = cellW; cv.height = cellH;
          const ctx = cv.getContext('2d');
          ctx.drawImage(img, pos.c * cellW, titleH + pos.r * cellH, cellW, cellH, 0, 0, cellW, cellH);
          mineralSprites[id] = cv.toDataURL();
        });
      } catch(e) { console.warn('Sprites: canvas tainted, using emoji fallback. Run via start.bat for full graphics.'); }
      resolve();
    };
    img.onerror = () => { console.warn('Sprites: image not found, using emoji fallback.'); resolve(); };
    img.src = window.ORES;
  });
}

// ---------- Mine Node System ----------
const MAX_NODES = 8;
let mineNodes = [];
let nodeIdCounter = 0;

function spawnNode() {
  const world = WORLDS.find(w => w.id === S.activeWorld);
  const mid = pickMineral(world);
  const mineral = MINERALS.find(m => m.id === mid);

  // Random position with collision avoidance
  let x, y, ok;
  for (let i = 0; i < 30; i++) {
    x = 12 + Math.random() * 76;
    y = 8 + Math.random() * 78;
    ok = !mineNodes.some(n => Math.hypot(n.x - x, n.y - y) < 14);
    if (ok) break;
  }

  const rSizes = {common:36, uncommon:38, rare:40, epic:42, legendary:44, mythic:46};
  const node = { id: nodeIdCounter++, mineral: mid, x, y, progress: 0, size: rSizes[mineral.rarity] || 38, el: null };
  mineNodes.push(node);
  renderNode(node);
}

function renderNode(node) {
  const mineral = MINERALS.find(m => m.id === node.mineral);
  const container = document.getElementById('mine-window');
  const el = document.createElement('div');
  el.className = 'mineral-node';
  el.style.left = node.x + '%';
  el.style.top = node.y + '%';
  el.style.setProperty('--size', node.size + 'px');

  const r = node.size / 2 - 2;
  const circ = 2 * Math.PI * r;

  el.innerHTML =
    '<svg class="node-ring" viewBox="0 0 ' + node.size + ' ' + node.size + '">' +
    '<circle class="ring-bg" cx="' + node.size/2 + '" cy="' + node.size/2 + '" r="' + r + '"/>' +
    '<circle class="ring-progress" cx="' + node.size/2 + '" cy="' + node.size/2 + '" r="' + r +
    '" stroke="' + mineral.color + '" stroke-dasharray="' + circ.toFixed(1) +
    '" stroke-dashoffset="' + circ.toFixed(1) +
    '" transform="rotate(-90 ' + node.size/2 + ' ' + node.size/2 + ')"/>' +
    '</svg>' +
    (mineralSprites[node.mineral]
      ? '<img class="node-sprite" src="' + mineralSprites[node.mineral] + '" style="--node-glow:' + mineral.color + '50" />'
      : '<div class="node-dot" style="background:' + mineral.color + ';--node-glow:' + mineral.color + '50"></div>');

  container.appendChild(el);
  node.el = el;
  node.circ = circ;
}

// n: how many pieces this one stands for, see getStack in rules.js
function extractNode(node, n) {
  const mineral = MINERALS.find(m => m.id === node.mineral);
  const world = WORLDS.find(w => w.id === S.activeWorld);
  const value = dig(world, node.mineral, n);

  // Float text
  showMineFloat(node.x, node.y, '+' + fmt(value));
  showMineFloat(node.x, node.y - 8, mineral.icon + ' ' + mineral.name + (n > 1 ? ' x' + fmtCount(n) : ''), 'mineral-name');

  // Extract animation
  if (node.el) {
    node.el.classList.add('extracted');
    setTimeout(() => { if (node.el?.parentNode) node.el.remove(); }, 500);
  }

  mineNodes = mineNodes.filter(n => n.id !== node.id);

  // Lucky drop roll
  rollLuckyDrop(node, n);
}

function updateRing(node) {
  const ring = node.el?.querySelector('.ring-progress');
  if (ring) ring.style.strokeDashoffset = (node.circ * (1 - Math.min(node.progress, 1))).toFixed(1);
}

function updateNodes(dt) {
  const speed = getWorldSpeed(S.activeWorld) * getRushMult();
  if (speed > 0 && mineNodes.length > 0) {
    const stack = getStack(speed);
    const perNode = speed / stack / mineNodes.length;
    mineNodes.forEach(node => {
      node.progress += perNode * dt;
      updateRing(node);
      if (node.progress >= 1) extractNode(node, stack);
    });
  }
  // Respawn
  while (mineNodes.length < MAX_NODES) spawnNode();
}

function clearNodes() {
  mineNodes.forEach(n => { if (n.el?.parentNode) n.el.remove(); });
  mineNodes = [];
}

function showMineFloat(x, y, text, cls) {
  const container = document.getElementById('mine-window');
  const el = document.createElement('div');
  el.className = 'mine-float' + (cls ? ' ' + cls : '');
  el.textContent = text;
  el.style.left = x + '%'; el.style.top = y + '%';
  container.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

function switchWorld(wid) {
  const found = goToWorld(wid);
  if (found === null) return;
  clearNodes();
  updateMineWindowBg();
  if (found > 0) {
    showNotification(
      'Welcome to ' + WORLDS.find(w => w.id === wid).name + '!',
      'The workers here kept ' + fmtCount(found) + ' minerals for you. The ore came to you already.'
    );
  }
}

function onMineClick(event) {
  if (mineNodes.length === 0) return;
  incrementCombo();

  const target = mineNodes.reduce((a,b) => a.progress > b.progress ? a : b);
  const isCrit = Math.random() < getCritChance();
  const rushMul = getRushMult();
  const luck = (isCrit ? getCritMult() : 1) * rushMul;
  const stack = getStack(getWorldSpeed(S.activeWorld) * rushMul);
  target.progress += getTapDmg() * luck / stack;

  if (target.progress >= 1) {
    extractNode(target, stack);
    while (mineNodes.length < MAX_NODES) spawnNode();
  } else updateRing(target);

  // Click ore with combo + rush multipliers
  const clickOre = getTapOre(WORLDS.find(w=>w.id===S.activeWorld)) * luck * combo.mult;
  earn(clickOre);
  S.clicks++; S.totalClicks++;

  const mw = document.getElementById('mine-window');
  mw.classList.remove('hit'); void mw.offsetWidth; mw.classList.add('hit');

  const rect = mw.getBoundingClientRect();
  const px = ((event.clientX - rect.left) / rect.width * 100);
  const py = ((event.clientY - rect.top) / rect.height * 100);
  const label = (isCrit ? 'CRIT! ' : '') + (combo.mult > 1 ? 'x' + combo.mult + ' ' : '') + '+' + fmt(clickOre);
  showMineFloat(px, py, label, isCrit ? 'crit' : '');
}

// ---------- Save / Load ----------
// after an import the page loads again, and the old game must not be saved over the new one
let imported = false;
function saveGame() {
  if (imported) return;
  try { localStorage.setItem(SAVE_KEY, saveText()); } catch(e) {}
}
// gives null, or the depth that a save from before version 3 was given
function loadGame() {
  let raw = null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const { state, measured } = openSave(JSON.parse(raw));
    S = state;
    return { measured };
  } catch(e) {
    // it cannot be read: keep a copy, because the new game is soon saved over it
    try { if (raw) localStorage.setItem(SAVE_KEY + '-broken', raw); } catch(e2) {}
    return null;
  }
}
function resetGame() { localStorage.removeItem(SAVE_KEY); S = defaultState(); clearNodes(); }
function exportSave() { saveGame(); return btoa(localStorage.getItem(SAVE_KEY)); }
function importSave(enc) { try { const r = atob(enc.trim()); openSave(JSON.parse(r)); localStorage.setItem(SAVE_KEY, r); imported = true; location.reload(); return true; } catch(e) { return false; } }

// ---------- UI ----------
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
let currentTab = 'stats';
let lastFullRender = 0;
const RENDER_MS = 600;
let adminUnlocked = false;
let buyMany = 1; // how many skill levels or workers one press buys: 1, 10 or all of them

function updateMineWindowBg() {
  const mw = $('#mine-window');
  const world = WORLDS.find(w=>w.id===S.activeWorld);
  WORLDS.forEach(w => mw.classList.remove(w.bg));
  mw.classList.add(world.bg);
  $('#world-label').textContent = world.name;
}

function updateResources() {
  $('#ore-count').textContent = fmt(S.ore);
  $('#ore-rate').textContent = fmt(getTotalOreRate()) + '/s';
  $('#rm-count').textContent = fmtCount(S.refinedMinerals);
  const b = getPrestigeMult();
  $('#rm-bonus').textContent = b > 1 ? 'mining x' + fmt(b) : '';
  $('#mine-workers').textContent = '\uD83D\uDC77 ' + fmtCount(getWorldWorkerCount(S.activeWorld));
  $('#mine-speed').textContent = '\u26A1 ' + fmt(getWorldOreRate(S.activeWorld)) + '/s';
  $('#click-display').textContent = (matchMedia('(pointer: coarse)').matches ? 'Tap: +' : 'Click: +') +
    fmt(getTapOre(WORLDS.find(w=>w.id===S.activeWorld))) + ' ore';
}

// ---------- Depth ----------
let shownLayer = -1;
function updateDepth() {
  const m = getDepth(), n = layerOf(m), at = n * LAYER, record = m >= S.bestDepth - 0.01;
  $('#depth-now').textContent = Math.floor(m).toLocaleString('en') + ' m';
  // how much of the layer is dug, in metres
  $('#depth-fill').style.width = ((m - at) / LAYER * 100).toFixed(1) + '%';
  $('#depth-next').textContent = record
    ? 'New layer in ' + Math.ceil(at + LAYER - m) + ' m'
    : 'Best ' + Math.floor(S.bestDepth).toLocaleString('en') + ' m';
  if (n === shownLayer) return;
  shownLayer = n;
  $('#depth-layer').textContent = layerInfo(n).name;
  // every layer has its own light, and it gets darker on the way down
  const tint = $('#depth-tint');
  tint.style.background = n ? 'hsl(' + (n * 47 + 20) % 360 + ' 60% 22%)' : 'transparent';
  tint.style.opacity = n ? Math.min(0.2 + n * 0.006, 0.5) : 0;
}
let signTimer = 0;
function showLayers(found) {
  if (!found.length) return;
  const last = found[found.length - 1], rm = found.reduce((a, l) => a + l.rm, 0), more = found.length - 1;
  $('#sign-at').textContent = last.at.toLocaleString('en') + ' m';
  $('#sign-name').textContent = last.name;
  $('#sign-text').textContent = last.text;
  $('#sign-gift').textContent = (more ? 'And ' + more + ' more layer' + (more > 1 ? 's' : '') + ' on the way. ' : '')
    + 'Skill limits go up. +' + rm + ' RM';
  const sign = $('#layer-sign');
  sign.classList.remove('show'); void sign.offsetWidth; sign.classList.add('show');
  clearTimeout(signTimer);
  signTimer = setTimeout(() => sign.classList.remove('show'), 5500);
}
function renderDepth() {
  const found = layersFound(), next = (found + 1) * LAYER;
  let h = '<div class="depth-card">'
    + '<div class="depth-big">' + Math.floor(getDepth()).toLocaleString('en') + ' m</div>'
    + '<div class="depth-best">Deepest ever: <span class="ore-highlight">' + Math.floor(S.bestDepth).toLocaleString('en') + ' m</span></div>'
    + '<p>All ore digs the shaft deeper. The rock gets twice as hard every ' + FLOOR + ' m, and it never ends.</p>'
    + '<div class="stats-grid">'
    + '<div>Down here all ore is worth</div><div>x' + fmt(getDepthMult()) + '</div>'
    + '<div>Layers found</div><div>' + found + '</div>'
    + '<div>Ore to the next new layer</div><div>' + fmt(Math.max(0, oreForDepth(next) - S.totalOre)) + '</div>'
    + '</div></div>'
    + '<div class="section-label">Found on the way down</div>'
    + '<div class="layer-row unknown"><span class="layer-at">' + next.toLocaleString('en') + ' m</span><div><b>???</b><span>Every new layer raises all skill limits.</span></div></div>';
  const shown = allLayers ? found : Math.min(found, 12);
  for (let n = found; n > found - shown; n--) h += layerRow(n);
  if (shown < found) h += '<button class="sell-all-btn" id="all-layers">Show all ' + found + ' layers</button>';
  else h += layerRow(0);
  const c = $('#panel-depth');
  c.innerHTML = h;
  $('#all-layers')?.addEventListener('click', () => { allLayers = true; renderDepth(); });
}
let allLayers = false;
function layerRow(n) {
  const l = layerInfo(n);
  return '<div class="layer-row" style="--tint:hsl(' + (n * 47 + 20) % 360 + ' 60% 45%)"><span class="layer-at">'
    + l.at.toLocaleString('en') + ' m</span><div><b>' + l.name + '</b><span>' + l.text + '</span></div></div>';
}

// ---------- Buying many at once ----------
function manyBar() {
  return '<div class="many-bar"><span>Buy</span>' + [1, 10, Infinity].map(n =>
    '<button class="many ' + (buyMany === n ? 'on' : '') + '" data-many="' + n + '" aria-pressed="' + (buyMany === n) + '">'
    + (n === Infinity ? 'Max' : 'x' + n) + '</button>').join('') + '</div>';
}
function listenMany(c, render) {
  c.querySelectorAll('[data-many]').forEach(b => b.addEventListener('click', () => { buyMany = +b.dataset.many; render(); }));
}

function renderStats() {
  const c = $('#panel-stats');
  let h = '<div class="panel-top"><p>Skills stay for good, also when you Go Deeper. Each new layer raises the limits.</p>' + manyBar() + '</div>';
  STAT_DEFS.forEach(sd => {
    const lv = S.stats[sd.id], max = getStatMax(sd);
    const full = lv >= max, end = full && max === sd.end;
    const plan = full ? { n: 0, cost: 0 } : planStat(sd.id, buyMany);
    const afford = !full && S.ore >= plan.cost;
    const to = lv + plan.n;
    h += '<div class="stat-card ' + (full ? 'maxed' : afford ? 'affordable' : '') + '">'
      + '<div class="stat-icon">' + sd.icon + '</div>'
      + '<div class="stat-info">'
      + '<div class="stat-name">' + sd.name + ' <span class="stat-level">Lv. ' + lv + '/' + max + '</span></div>'
      + '<div class="stat-effect">' + sd.desc + ': ' + sd.curFn(lv)
      + (end ? ' (MAX)' : full ? ' <span class="next">Higher after the next new layer</span>' : ' \u2192 <span class="next">' + sd.curFn(to) + '</span>') + '</div>'
      + '</div>'
      + '<button class="stat-buy ' + (afford ? '' : 'disabled') + '" data-stat="' + sd.id + '">'
      + (full ? 'MAX' : (plan.n > 1 ? '+' + plan.n + ' ' : '') + '<span class="cost">' + fmt(plan.cost) + '</span>') + '</button>'
      + '</div>';
  });
  c.innerHTML = h;
  listenMany(c, renderStats);
  c.querySelectorAll('.stat-buy').forEach(btn => {
    btn.addEventListener('click', () => { if (buyStat(btn.dataset.stat, buyMany)) renderStats(); });
  });
}

function renderWorkers() {
  const c = $('#panel-workers');
  let h = '<div class="worker-summary">'
    + '<div><span class="count">' + getTotalHired() + '</span> workers'
    + ' &middot; <span class="count">' + getTotalFree() + '</span> unassigned</div>' + manyBar() + '</div>';
  if (has('p13')) h += '<button class="foreman ' + (S.foreman ? 'on' : '') + '" id="foreman" aria-pressed="' + S.foreman + '">'
    + '<b>The Foreman is ' + (S.foreman ? 'working' : 'on a break') + '</b><span>' + (S.foreman
      ? 'He hires who he can and sends them to the world you are in. Tap here to give him a break.'
      : 'Tap here to put him back to work.') + '</span></button>';

  // Hire section
  h += '<div class="section-label">Hire Workers</div>';
  WORKER_TYPES.forEach(wt => {
    const owned = S.hiredWorkers[wt.id] || 0;
    const free = getFreeByType(wt.id);
    const plan = planHire(wt, buyMany);
    const afford = canAffordWorker(wt);
    let costHtml;
    if (wt.oreCost) {
      costHtml = '<span class="wt-ore-cost">' + fmt(plan.cost[0].n) + ' ore</span>';
    } else {
      costHtml = plan.cost.map(c => {
        const min = MINERALS.find(m=>m.id===c.id);
        const have = S.minerals[c.id] || 0;
        return '<span class="wt-mineral-cost ' + (have >= c.n ? '' : 'short') + '">'
          + min.icon + ' ' + fmtCount(have) + '/' + fmtCount(c.n) + '</span>';
      }).join(' ');
    }
    h += '<div class="worker-type-card" data-rarity="' + wt.rarity + '">'
      + '<div class="wt-header">'
      + '<span class="wt-name">' + wt.name + '</span>'
      + '<span class="wt-power">x' + wt.power + '</span>'
      + '</div>'
      + '<div class="wt-desc">' + wt.desc + '</div>'
      + '<div class="wt-footer">'
      + '<div class="wt-cost">' + costHtml + '</div>'
      + '<div class="wt-owned">Owned: ' + owned + (free > 0 ? ' (' + free + ' free)' : '') + '</div>'
      + '<button class="wt-hire ' + (afford ? '' : 'disabled') + '" data-hire="' + wt.id + '">Hire' + (plan.n > 1 ? ' ' + plan.n : '') + '</button>'
      + '</div></div>';
  });

  // Assign section
  h += '<div class="section-label">Assign to Worlds</div>';
  const worlds = WORLDS.filter(w => S.worlds[w.id]?.unlocked);
  worlds.forEach(w => {
    const ws = S.worlds[w.id];
    const isCur = w.id === S.activeWorld;
    const wc = getWorldWorkerCount(w.id);
    const wp = getWorldWorkerPower(w.id);
    const totalFree = getTotalFree();
    h += '<div class="world-worker-card ' + (isCur ? 'current' : '') + '">'
      + '<div class="ww-header"><span class="ww-name">' + w.name + (isCur ? ' \u2B50' : '') + '</span>'
      + '<span class="ww-power">' + wc + ' workers &middot; x' + fmtCount(wp) + ' power</span></div>';
    // Show each type that player owns
    WORKER_TYPES.forEach(t => {
      if ((S.hiredWorkers[t.id] || 0) <= 0) return;
      const assigned = ws.assigned[t.id] || 0;
      const free = getFreeByType(t.id);
      const rCost = getReassignCost(t.id);
      const canRemove = assigned > 0 && S.ore >= rCost;
      h += '<div class="ww-type-row">'
        + '<span class="ww-type-name">' + t.name + '</span>'
        + '<div class="ww-controls">'
        + '<button class="ww-btn ' + (!canRemove ? 'disabled' : '') + '" data-aw="' + w.id + '" data-at="' + t.id + '" data-ad="-1"'
        + ' title="Recall cost: ' + fmt(rCost) + ' ore" aria-label="Recall one ' + t.name + '">&minus;</button>'
        + '<span class="ww-count">' + assigned + '</span>'
        + '<button class="ww-btn ' + (free <= 0 ? 'disabled' : '') + '" data-aw="' + w.id + '" data-at="' + t.id + '" data-ad="1" aria-label="Send one ' + t.name + '">+</button>'
        + '</div></div>';
    });
    // Assign All button
    h += '<button class="assign-all-btn ' + (totalFree <= 0 ? 'disabled' : '') + '" data-assignall="' + w.id + '">Assign All Free (' + totalFree + ')</button>';
    if (worlds.length > 1) {
      const cost = getGatherCost(w.id);
      h += '<button class="assign-all-btn gather ' + (cost > 0 && S.ore >= cost ? '' : 'disabled') + '" data-gather="' + w.id + '">'
        + (cost > 0 ? 'Bring Everybody Here (' + fmt(cost) + ' ore)' : 'Everybody is here') + '</button>';
    }
    h += '</div>';
  });

  c.innerHTML = h;
  listenMany(c, renderWorkers);
  $('#foreman')?.addEventListener('click', () => { S.foreman = !S.foreman; renderWorkers(); });
  c.querySelectorAll('.wt-hire').forEach(btn => {
    btn.addEventListener('click', () => { if (hireWorkerType(btn.dataset.hire, buyMany)) renderWorkers(); });
  });
  c.querySelectorAll('.ww-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      assignWorker(btn.dataset.aw, btn.dataset.at, parseInt(btn.dataset.ad));
      renderWorkers();
    });
  });
  c.querySelectorAll('[data-assignall]').forEach(btn => {
    btn.addEventListener('click', () => { assignAllFree(btn.dataset.assignall); renderWorkers(); });
  });
  c.querySelectorAll('[data-gather]').forEach(btn => {
    btn.addEventListener('click', () => { gather(btn.dataset.gather); renderWorkers(); });
  });
}

function renderMinerals() {
  const c = $('#panel-minerals');
  let totalVal = 0;
  MINERALS.forEach(m => { totalVal += (S.minerals[m.id] || 0) * m.value; });

  let h = '<div class="mineral-grid">';
  MINERALS.forEach(m => {
    const cnt = S.minerals[m.id] || 0;
    h += '<div class="mineral-item" data-rarity="' + m.rarity + '">'
      + (mineralSprites[m.id]
        ? '<img class="mi-sprite" src="' + mineralSprites[m.id] + '" />'
        : '<span class="mi-icon">' + m.icon + '</span>')
      + '<div class="mi-info">'
      + '<div class="mi-name">' + m.name + '</div>'
      + '<div class="mi-count">' + fmtCount(cnt) + '</div>'
      + '<div class="mi-val">' + fmt(m.value) + ' ea</div>'
      + '</div></div>';
  });
  h += '</div>';
  h += '<button class="sell-all-btn ' + (totalVal > 0 ? '' : 'disabled') + '" id="sell-btn">'
    + 'Sell All Minerals (' + fmt(totalVal) + ' ore)</button>';

  c.innerHTML = h;
  $('#sell-btn')?.addEventListener('click', () => {
    const earned = sellMinerals();
    if (earned > 0) {
      showNotification('Minerals Sold!', 'You earned ' + fmt(earned) + ' ore from selling minerals.');
      renderMinerals();
    }
  });
}

function renderWorlds() {
  const c = $('#panel-worlds');
  let h = '';
  WORLDS.forEach(w => {
    const ws = S.worlds[w.id];
    const unlocked = ws?.unlocked;
    const isCurrent = w.id === S.activeWorld;
    const cost = getWorldCost(w.id);
    const canAfford = S.ore >= cost;
    const wc = getWorldWorkerCount(w.id);
    const rate = getWorldOreRate(w.id);
    const stash = Math.floor(ws?.stash || 0);

    h += '<div class="world-card ' + (isCurrent ? 'current' : !unlocked ? 'locked' : '') + '">'
      + '<div class="wc-thumb" style="background-image:url(\'' + w.img + '\')"></div>'
      + '<div class="wc-header"><span class="wc-name">' + w.name + '</span>'
      + '<span class="wc-badge ' + (isCurrent ? 'current' : unlocked ? 'idle' : 'locked-badge') + '">'
      + (isCurrent ? 'Current' : unlocked ? 'Idle' : 'Locked') + '</span></div>'
      + '<div class="wc-desc">' + w.desc + '</div>'
      + '<div class="wc-minerals">';
    w.minerals.forEach(m => {
      const min = MINERALS.find(x=>x.id===m.id);
      h += '<span class="wc-mineral-tag">' + min.icon + ' ' + min.name + '</span>';
    });
    h += '</div>';
    if (stash > 0 && !isCurrent) h += '<div class="wc-stash">' + fmtCount(stash) + ' minerals wait for you here</div>';
    if (!unlocked && S.known.includes(w.id) && w.again < w.cost) h += '<div class="wc-stash">You know the way, so it is cheaper now</div>';
    h += '<div class="wc-footer">'
      + '<span class="wc-stats">\uD83D\uDC77 ' + wc + ' &middot; ' + fmt(rate) + '/s'
      + (unlocked && !isCurrent ? ' (' + Math.round(getIdleShare() * 100) + '%)' : '') + '</span>';

    if (isCurrent) {
      h += '<button class="warp-btn current-btn">Current</button>';
    } else if (unlocked) {
      h += '<button class="warp-btn warp" data-warp="' + w.id + '">Warp</button>';
    } else if (cost > 0) {
      h += '<button class="warp-btn ' + (canAfford ? 'unlock' : 'disabled') + '" data-unlock="' + w.id + '">'
        + 'Unlock (' + fmt(cost) + ')</button>';
    }
    h += '</div></div>';
  });
  c.innerHTML = h;

  c.querySelectorAll('[data-warp]').forEach(btn => {
    btn.addEventListener('click', () => { switchWorld(btn.dataset.warp); renderCurrentTab(); });
  });
  c.querySelectorAll('[data-unlock]').forEach(btn => {
    btn.addEventListener('click', () => { if (unlockWorld(btn.dataset.unlock)) renderWorlds(); });
  });
}

const refined = n => fmtCount(n) + ' Refined Mineral' + (n === 1 ? '' : 's');
function renderPrestige() {
  const gain = getPrestigeGain();
  const mult = getPrestigeMult();
  const after = mult * (1 + (S.totalRMEarned + gain) * 0.25) / (1 + S.totalRMEarned * 0.25);
  $('#prestige-info').innerHTML = '<div class="prestige-section">'
    + '<h3>Go Deeper</h3>'
    + '<p>Start a new shaft, and it will go deeper than this one. You get Refined Minerals, and each of them makes all mining better for good.</p>'
    + '<div class="stays"><div><b>Stays</b>Skills, upgrades, Refined Minerals and your record depth</div>'
    + '<div><b>Starts over</b>Ore, minerals, workers and open worlds</div></div>'
    + '<div class="prestige-stats">'
    + '<div>Refined Minerals: <span class="rm-highlight">' + fmtCount(S.refinedMinerals) + '</span></div>'
    + '<div>This shaft: <span class="ore-highlight">' + Math.floor(getDepth()).toLocaleString('en') + ' m</span>, ' + fmt(S.totalOre) + ' ore</div>'
    + '<div>Mining bonus: <span class="rm-highlight">x' + fmt(mult) + '</span>'
    + (gain > 0 ? ' \u2192 <span class="rm-highlight">x' + fmt(after) + '</span>' : '') + '</div>'
    + '</div>'
    + '<button id="prestige-btn" class="' + (gain > 0 ? 'prestige-ready' : 'disabled') + '">'
    + 'GO DEEPER (+' + fmtCount(gain) + ' RM)</button></div>';

  $('#prestige-btn').addEventListener('click', () => {
    const g = getPrestigeGain();
    if (g <= 0) return;
    if (!confirm('Go Deeper?\n\nYou get ' + refined(g) + ' and a new shaft.\n\nYour skills, upgrades and record depth stay.\nOre, minerals, workers and open worlds start over.')) return;
    goDeeper();
    clearNodes(); updateMineWindowBg();
    switchTab('stats');
    saveGame();
    showNotification('A new shaft!', 'You got ' + refined(g) + '. Your skills came along, and the goblins forgot their lunch in the old shaft.');
  });

  const card = (cls, icon, name, desc, button) => '<div class="upg-card ' + cls + '">' + (icon ? '<div class="stat-icon">' + icon + '</div>' : '')
    + '<div class="upg-info"><div class="upg-name">' + name + '</div><div class="upg-desc">' + desc + '</div></div>' + button + '</div>';
  const price = (data, afford, cost) => '<button class="upg-buy ' + (afford ? '' : 'disabled') + '" ' + data + '><div class="buy-cost">' + fmtCount(cost) + ' RM</div></button>';

  const todo = PRESTIGE_UPGRADES.filter(pu => !has(pu.id)), done = PRESTIGE_UPGRADES.filter(pu => has(pu.id));
  let h = '';
  if (todo.length) h += '<h3>Prestige Upgrades</h3>';
  todo.forEach(pu => {
    const afford = S.refinedMinerals >= pu.cost;
    h += card(afford ? 'affordable' : '', '', pu.name, pu.desc, price('data-pres="' + pu.id + '"', afford, pu.cost));
  });
  h += '<h3>The Shop That Never Sells Out</h3>';
  ENDLESS.forEach(e => {
    const lv = level(e.id), full = lv >= (e.max || Infinity), cost = getEndlessCost(e.id), afford = !full && S.refinedMinerals >= cost;
    h += card(full ? 'owned' : afford ? 'affordable' : '', e.icon,
      e.name + ' <span class="stat-level">Lv. ' + lv + (e.max ? '/' + e.max : '') + '</span>',
      e.desc + '<br>Now ' + e.now(lv) + (full ? ' (MAX)' : ' \u2192 <span class="next">' + e.now(lv + 1) + '</span>'),
      full ? '' : price('data-endless="' + e.id + '"', afford, cost));
  });
  if (done.length) h += '<h3>Yours For Good</h3>';
  done.forEach(pu => { h += card('owned', '', pu.name, pu.desc, ''); });
  const list = $('#prestige-upgrades-list');
  list.innerHTML = h;
  list.querySelectorAll('[data-pres]').forEach(btn => {
    btn.addEventListener('click', () => { if (buyPrestigeUpg(btn.dataset.pres)) renderPrestige(); });
  });
  list.querySelectorAll('[data-endless]').forEach(btn => {
    btn.addEventListener('click', () => { if (buyEndless(btn.dataset.endless)) renderPrestige(); });
  });
}

function renderSettings() {
  const pt = (Date.now() - S.startTime) / 1000;
  let totalMin = 0; MINERALS.forEach(m => totalMin += S.minerals[m.id] || 0);
  $('#panel-settings').innerHTML = '<div class="settings-section"><h3>Statistics</h3>'
    + '<div class="stats-grid">'
    + '<div>Play Time:</div><div>' + fmtTime(pt) + '</div>'
    + '<div>Deepest Shaft:</div><div>' + Math.floor(S.bestDepth).toLocaleString('en') + ' m</div>'
    + '<div>Total Ore:</div><div>' + fmt(S.allTimeOre) + '</div>'
    + '<div>Ore/Second:</div><div>' + fmt(getTotalOreRate()) + '</div>'
    + '<div>Clicks:</div><div>' + S.totalClicks.toLocaleString() + '</div>'
    + '<div>Workers:</div><div>' + getTotalHired() + '</div>'
    + '<div>Minerals Held:</div><div>' + fmtCount(totalMin) + '</div>'
    + '<div>Worlds Unlocked:</div><div>' + WORLDS.filter(w=>S.worlds[w.id]?.unlocked).length + '/' + WORLDS.length + '</div>'
    + '<div>Prestiges:</div><div>' + S.totalPrestiges + '</div>'
    + '<div>Prestige Mult:</div><div>x' + fmt(getPrestigeMult()) + '</div>'
    + '<div>Version:</div><div>' + VERSION + '</div>'
    + '</div></div>'
    + '<div class="settings-section"><h3>Save &amp; Load</h3>'
    + '<div class="settings-buttons">'
    + '<button id="s-save">Save</button><button id="s-export">Export</button>'
    + '<button id="s-import">Import</button><button id="s-reset" class="danger">Hard Reset</button>'
    + '</div></div>'
    + '<div class="settings-section"><h3>Insert Code</h3>'
    + '<div class="code-input-row">'
    + '<input type="text" id="code-input" placeholder="Enter code..." autocomplete="off" spellcheck="false"/>'
    + '<button id="code-btn">Activate</button>'
    + '</div>'
    + '<div id="code-msg"></div>'
    + '</div>'
    + (adminUnlocked ? renderAdminPanel() : '');

  $('#s-save').addEventListener('click', () => { saveGame(); showNotification('Saved', 'Progress saved.'); });
  $('#s-export').addEventListener('click', () => {
    navigator.clipboard.writeText(exportSave()).then(() => showNotification('Exported', 'Copied to clipboard.')).catch(() => prompt('Copy:', exportSave()));
  });
  $('#s-import').addEventListener('click', () => {
    const e = prompt('Paste save data:');
    if (e && importSave(e)) showNotification('Imported', 'Reloading...');
    else if (e) showNotification('Failed', 'Invalid save data.');
  });
  $('#s-reset').addEventListener('click', () => {
    if (!confirm('Reset ALL progress forever?')) return;
    if (!confirm('Really? Cannot undo.')) return;
    resetGame(); updateMineWindowBg(); renderCurrentTab();
    showNotification('Reset', 'All progress erased.');
  });

  // Code input
  const codeInput = $('#code-input');
  const codeBtn = $('#code-btn');
  const codeMsg = $('#code-msg');
  function submitCode() {
    const code = codeInput.value.trim().toUpperCase();
    if (!code) return;
    if (code === 'MASTERADMIN') {
      adminUnlocked = true;
      codeMsg.textContent = 'Admin panel unlocked!';
      codeMsg.className = 'code-msg success';
      codeInput.value = '';
      renderSettings();
    } else {
      codeMsg.textContent = 'Invalid code.';
      codeMsg.className = 'code-msg error';
    }
  }
  codeBtn.addEventListener('click', submitCode);
  codeInput.addEventListener('keydown', e => { if (e.key === 'Enter') submitCode(); });

  // Admin button handlers
  if (adminUnlocked) {
    $('#adm-ore')?.addEventListener('click', () => { S.cheated = true; earn(10000); showNotification('Cheat', '+10,000 ore'); renderSettings(); });
    $('#adm-ore100k')?.addEventListener('click', () => { S.cheated = true; earn(100000); showNotification('Cheat', '+100,000 ore'); renderSettings(); });
    $('#adm-ore1m')?.addEventListener('click', () => { S.cheated = true; earn(1000000); showNotification('Cheat', '+1,000,000 ore'); renderSettings(); });
    $('#adm-rm')?.addEventListener('click', () => { S.cheated = true; S.refinedMinerals += 100; S.totalRMEarned += 100; showNotification('Cheat', '+100 Refined Minerals'); renderSettings(); });
    $('#adm-workers')?.addEventListener('click', () => { S.cheated = true; S.hiredWorkers.goblin = (S.hiredWorkers.goblin||0) + 10; showNotification('Cheat', '+10 Goblin Miners'); renderSettings(); });
    $('#adm-stats')?.addEventListener('click', () => { S.cheated = true; STAT_DEFS.forEach(sd => { S.stats[sd.id] = getStatMax(sd); }); showNotification('Cheat', 'All stats maxed!'); renderSettings(); });
    $('#adm-unlock')?.addEventListener('click', () => { S.cheated = true; WORLDS.forEach(w => { S.worlds[w.id].unlocked = true; if (!S.known.includes(w.id)) S.known.push(w.id); }); showNotification('Cheat', 'All worlds unlocked!'); renderSettings(); });
    $('#adm-minerals')?.addEventListener('click', () => { S.cheated = true; MINERALS.forEach(m => { S.minerals[m.id] += 50; }); showNotification('Cheat', '+50 of each mineral'); renderSettings(); });
    $('#adm-depth')?.addEventListener('click', () => { S.cheated = true; earn(oreForDepth(getDepth() + 100) - S.totalOre); showNotification('Cheat', '+100 m'); renderSettings(); });
    $('#sim-run')?.addEventListener('click', () => {
      const mins = parseInt($('#sim-duration')?.value || '30');
      const sim = simulateProgress(mins);
      renderSimChart(sim);
    });
  }
}

function renderAdminPanel() {
  return '<div class="settings-section admin-section"><h3>Admin Panel</h3>'
    + '<div class="admin-grid">'
    + '<button id="adm-ore" class="admin-btn">+10K Ore</button>'
    + '<button id="adm-ore100k" class="admin-btn">+100K Ore</button>'
    + '<button id="adm-ore1m" class="admin-btn">+1M Ore</button>'
    + '<button id="adm-depth" class="admin-btn">+100 m</button>'
    + '<button id="adm-rm" class="admin-btn">+100 RM</button>'
    + '<button id="adm-workers" class="admin-btn">+10 Workers</button>'
    + '<button id="adm-stats" class="admin-btn">Max All Stats</button>'
    + '<button id="adm-unlock" class="admin-btn">Unlock Worlds</button>'
    + '<button id="adm-minerals" class="admin-btn">+50 Minerals</button>'
    + '</div></div>'
    + '<div class="settings-section admin-section"><h3>Progress Simulator</h3>'
    + '<div class="sim-controls">'
    + '<label>Duration: <select id="sim-duration">'
    + '<option value="5">5 min</option><option value="10">10 min</option>'
    + '<option value="30" selected>30 min</option><option value="60">60 min</option>'
    + '<option value="120">2 hours</option><option value="480">8 hours</option>'
    + '</select></label>'
    + '<button id="sim-run" class="admin-btn">Run Simulation</button>'
    + '</div>'
    + '<canvas id="sim-canvas" width="500" height="260"></canvas>'
    + '<div id="sim-summary"></div>'
    + '</div>';
}

// ---------- Progress Simulator ----------
function simulateProgress(minutes) {
  const saved = JSON.parse(JSON.stringify(S));
  S = defaultState();

  const steps = 120;
  const stepSec = (minutes * 60) / steps;
  const results = [];
  const events = [];

  for (let i = 0; i <= steps; i++) {
    const t = i * stepSec;
    results.push({
      t, ore: S.ore, rate: getTotalOreRate(),
      workers: getTotalHired(), worlds: WORLDS.filter(w => S.worlds[w.id]?.unlocked).length,
      stats: STAT_DEFS.reduce((s, sd) => s + S.stats[sd.id], 0),
    });

    if (i === steps) break;

    // 1. Ore from auto-mining
    const rate = getTotalOreRate();
    const earned = rate * stepSec;
    earn(earned);

    // 2. Mineral generation from workers
    WORLDS.forEach(w => {
      if (!S.worlds[w.id]?.unlocked) return;
      const wp = getWorldWorkerPower(w.id);
      if (wp <= 0) return;
      const speed = getMiningSpeed() * wp;
      const world = w;
      const nodesCompleted = Math.floor(speed * stepSec);
      for (let n = 0; n < Math.min(nodesCompleted, 50); n++) {
        const mid = pickMineral(world);
        const min = MINERALS.find(m => m.id === mid);
        S.minerals[mid] = (S.minerals[mid] || 0) + 1;
        const val = min.value * getOreMult(world);
        earn(val);
      }
    });

    // 3. Simulate clicks (~1/sec)
    const clicks = Math.floor(stepSec * 1);
    for (let c = 0; c < Math.min(clicks, 20); c++) {
      const world = WORLDS.find(w => w.id === S.activeWorld);
      const clickOre = getTapOre(world);
      earn(clickOre);
      S.clicks++; S.totalClicks++;
    }

    // 4. Smart AI: buy stats (cheapest first)
    for (let attempt = 0; attempt < 5; attempt++) {
      let best = null, bestCost = Infinity;
      STAT_DEFS.forEach(sd => {
        if (S.stats[sd.id] >= sd.maxLv) return;
        const c = getStatCost(sd.id);
        if (c < bestCost && c <= S.ore) { bestCost = c; best = sd.id; }
      });
      if (best) buyStat(best); else break;
    }

    // 5. Smart AI: hire goblins
    while (S.ore >= getGoblinCost() && (S.hiredWorkers.goblin || 0) < 30) {
      hireWorkerType('goblin');
    }

    // 6. Smart AI: hire mineral workers (try each, best power first)
    const sortedTypes = [...WORKER_TYPES].filter(t => !t.oreCost).sort((a, b) => b.power - a.power);
    sortedTypes.forEach(wt => {
      while (canAffordWorker(wt)) hireWorkerType(wt.id);
    });

    // 7. Smart AI: unlock worlds
    WORLDS.forEach(w => {
      if (S.worlds[w.id]?.unlocked) return;
      if (w.cost > 0 && S.ore >= getWorldCost(w.id)) {
        const prevWorlds = WORLDS.filter(x => S.worlds[x.id]?.unlocked).length;
        unlockWorld(w.id);
        events.push({ t, label: w.name });
      }
    });

    // 8. Smart AI: assign all free workers to best world
    const bestWorld = WORLDS.filter(w => S.worlds[w.id]?.unlocked)
      .sort((a, b) => b.richness - a.richness)[0];
    if (bestWorld) {
      WORKER_TYPES.forEach(wt => {
        const free = getFreeByType(wt.id);
        if (free > 0) assignAllFree(bestWorld.id);
      });
      S.activeWorld = bestWorld.id;
    }
  }

  const result = { data: results, events };
  S = saved;
  return result;
}

function renderSimChart(sim) {
  const canvas = document.getElementById('sim-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const pad = { l: 55, r: 15, t: 15, b: 30 };
  const cw = W - pad.l - pad.r, ch = H - pad.t - pad.b;

  ctx.clearRect(0, 0, W, H);

  const data = sim.data;
  if (data.length < 2) return;

  // Use log scale for ore rate
  const rates = data.map(d => Math.max(d.rate, 0.001));
  const minR = Math.log10(Math.max(rates[0], 0.001));
  const maxR = Math.log10(Math.max(...rates) * 1.2);
  const rRange = Math.max(maxR - minR, 1);
  const maxT = data[data.length - 1].t;

  // Grid
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + (i / 4) * ch;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + cw, y); ctx.stroke();
  }

  // Y labels
  ctx.fillStyle = '#8892a4';
  ctx.font = '10px system-ui';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const logVal = maxR - (i / 4) * rRange;
    const val = Math.pow(10, logVal);
    ctx.fillText(fmt(val) + '/s', pad.l - 4, pad.t + (i / 4) * ch + 3);
  }

  // X labels
  ctx.textAlign = 'center';
  for (let i = 0; i <= 4; i++) {
    const t = (i / 4) * maxT;
    const x = pad.l + (i / 4) * cw;
    ctx.fillText(Math.round(t / 60) + 'm', x, H - 5);
  }

  // World unlock markers
  ctx.strokeStyle = 'rgba(0,212,255,0.3)';
  ctx.setLineDash([3, 3]);
  sim.events.forEach(ev => {
    const x = pad.l + (ev.t / maxT) * cw;
    ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ch); ctx.stroke();
    ctx.fillStyle = '#00d4ff';
    ctx.font = '8px system-ui';
    ctx.fillText(ev.label, x, pad.t + ch + 12);
  });
  ctx.setLineDash([]);

  // Ore rate line
  ctx.beginPath();
  ctx.strokeStyle = '#f5a623';
  ctx.lineWidth = 2;
  data.forEach((d, i) => {
    const x = pad.l + (d.t / maxT) * cw;
    const logR = Math.log10(Math.max(d.rate, 0.001));
    const y = pad.t + ch - ((logR - minR) / rRange) * ch;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Fill under curve
  const lastD = data[data.length - 1];
  const lastX = pad.l + cw;
  const bottomY = pad.t + ch;
  ctx.lineTo(lastX, bottomY);
  ctx.lineTo(pad.l, bottomY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(245,166,35,0.08)';
  ctx.fill();

  // Summary
  const endD = data[data.length - 1];
  const sumEl = document.getElementById('sim-summary');
  if (sumEl) {
    sumEl.innerHTML = '<strong>End state (' + Math.round(maxT / 60) + 'min):</strong> '
      + fmt(endD.rate) + '/s ore | '
      + fmt(endD.ore) + ' total ore | '
      + endD.workers + ' workers | '
      + endD.worlds + ' worlds | '
      + endD.stats + ' stat levels';
  }
}

function renderCurrentTab(force) {
  // Don't auto-refresh settings tab (has text input that loses focus)
  if (currentTab === 'settings' && !force) return;
  switch (currentTab) {
    case 'stats':    renderStats(); break;
    case 'workers':  renderWorkers(); break;
    case 'minerals': renderMinerals(); break;
    case 'worlds':   renderWorlds(); break;
    case 'depth':    renderDepth(); break;
    case 'prestige': renderPrestige(); break;
    case 'settings': renderSettings(); break;
  }
}
function switchTab(name) {
  if (currentTab !== name) $('#tab-panels').scrollTop = 0;
  currentTab = name;
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
  $$('.panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + name));
  renderCurrentTab(true);
}
function showNotification(title, msg) {
  $('#notif-title').textContent = title;
  $('#notif-message').textContent = msg;
  $('#notification-overlay').classList.remove('hidden');
}

// ---------- Bonus Node System ----------
function spawnBonusNode() {
  if (activeBonusNode) return; // only one at a time
  const bt = BONUS_TYPES[Math.floor(Math.random() * BONUS_TYPES.length)];
  let x, y;
  for (let i = 0; i < 30; i++) {
    x = 15 + Math.random() * 70; y = 12 + Math.random() * 70;
    if (!mineNodes.some(n => Math.hypot(n.x - x, n.y - y) < 18)) break;
  }
  const node = { id: nodeIdCounter++, x, y, type: bt, spawnTime: Date.now(), duration: 8000, el: null };
  const container = document.getElementById('mine-window');
  const el = document.createElement('div');
  el.className = 'mineral-node bonus-node';
  el.style.left = x + '%'; el.style.top = y + '%';
  el.style.setProperty('--size', '56px');
  el.style.cursor = 'pointer'; el.style.pointerEvents = 'auto';
  el.style.setProperty('--bonus-time', (node.duration / 1000) + 's');
  const r = 24; const circ = 2 * Math.PI * r;
  el.innerHTML =
    '<div class="bonus-label">' + bt.label + '</div>' +
    '<svg class="node-ring" viewBox="0 0 56 56">' +
    '<circle class="ring-bg" cx="28" cy="28" r="' + r + '"/>' +
    '<circle class="ring-progress" cx="28" cy="28" r="' + r + '" stroke="' + bt.color +
    '" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="0" transform="rotate(-90 28 28)"/>' +
    '</svg>' +
    (mineralSprites.diamond
      ? '<img class="node-sprite" src="' + mineralSprites.diamond + '" style="--node-glow:' + bt.color + '80;width:75%;height:75%" />'
      : '<div class="node-dot" style="background:' + bt.color + ';--node-glow:' + bt.color + '80;width:60%;height:60%"></div>') +
    '<div class="bonus-countdown"></div>';
  el.addEventListener('click', (e) => { e.stopPropagation(); collectBonusNode(); });
  container.appendChild(el);
  node.el = el;
  activeBonusNode = node;

  // Flash mine border
  const mw = document.getElementById('mine-window');
  mw.style.borderColor = bt.color;
  setTimeout(() => { if (!rushActive) mw.style.borderColor = ''; }, 1500);
}

function collectBonusNode() {
  if (!activeBonusNode) return;
  const { type, x, y, el } = activeBonusNode;
  activeBonusNode = null; // at once, so that a second press gives nothing
  const { ore, rm } = openBonus(type);
  showMineFloat(x, y, 'BONUS! +' + fmt(ore), 'lucky');
  if (rm > 0) showMineFloat(x, y - 10, '+' + fmtCount(rm) + ' RM!', 'jackpot');
  if (el) {
    el.style.pointerEvents = 'none';
    el.classList.add('extracted');
    setTimeout(() => el.remove(), 500);
  }
}

function updateBonusNode() {
  if (!activeBonusNode) return;
  const elapsed = Date.now() - activeBonusNode.spawnTime;
  if (elapsed >= activeBonusNode.duration) {
    // Expired — remove
    if (activeBonusNode.el?.parentNode) activeBonusNode.el.remove();
    activeBonusNode = null;
  }
}

// ---------- Combo System ----------
function updateCombo() {
  if (combo.count > 0 && Date.now() - combo.lastClick > 1500) {
    combo.count = 0; combo.mult = 1;
    const cd = document.getElementById('combo-display');
    if (cd) { cd.classList.remove('visible'); cd.textContent = ''; }
  }
}

function incrementCombo() {
  combo.count++;
  combo.lastClick = Date.now();
  combo.mult = comboMult(combo.count);
  const cd = document.getElementById('combo-display');
  if (cd && combo.mult > 1) {
    cd.textContent = 'x' + combo.mult + ' COMBO!';
    cd.classList.add('visible');
    cd.classList.remove('pop'); void cd.offsetWidth; cd.classList.add('pop');
  }
}

// ---------- Ore Rush System ----------
function startOreRush() {
  rushActive = true;
  rushEnd = Date.now() + getRushTime();
  const mw = document.getElementById('mine-window');
  mw.classList.add('ore-rush');
}

function endOreRush() {
  rushActive = false;
  const mw = document.getElementById('mine-window');
  mw.classList.remove('ore-rush');
  mw.style.borderColor = '';
  const rt = document.getElementById('rush-timer');
  if (rt) rt.style.width = '0';
}

function updateOreRush() {
  if (!rushActive) return;
  const remaining = rushEnd - Date.now();
  if (remaining <= 0) { endOreRush(); return; }
  const rt = document.getElementById('rush-timer');
  if (rt) rt.style.width = Math.min(100, (remaining / getRushTime()) * 100) + '%';
}

function getRushMult() { return rushActive ? 5 : 1; }

// ---------- Lucky Drops ----------
function rollLuckyDrop(node, n) {
  const roll = Math.random();
  if (roll > 0.08) return; // 8% chance
  const mineral = MINERALS.find(m => m.id === node.mineral);
  const world = WORLDS.find(w => w.id === S.activeWorld);
  const baseVal = mineral.value * getOreMult(world) * n;
  let mult, cls, label;
  if (roll < 0.01) { mult = 50; cls = 'jackpot'; label = 'JACKPOT!'; }
  else { mult = 3 + Math.floor(Math.random() * 8); cls = 'lucky'; label = 'LUCKY!'; }
  const bonus = baseVal * mult;
  earn(bonus);
  setTimeout(() => {
    showMineFloat(node.x, node.y + 5, label + ' +' + fmt(bonus), cls);
  }, 200);
}

function showMilestoneToast(label, reward) {
  const container = document.getElementById('milestone-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'milestone-toast';
  el.innerHTML = '<div class="mt-title">' + label + '</div><div class="mt-reward">+' + fmt(reward) + ' ore</div>';
  container.appendChild(el);
  el.addEventListener('animationend', (e) => { if (e.animationName === 'toast-out') el.remove(); });
}

// ---------- Game Loop ----------
let lastLoop = Date.now();
let lastForeman = 0;
let pressing = false; // a finger or the mouse is down on the tabs: drawing them again now would eat the press

// The page was hidden or closed for sec seconds, and the crew went on. Tells it only when it was a longer time
function welcomeBack(sec, more = '') {
  const did = workAlone(sec);
  showLayers(checkDepth());
  if (more || (sec > 60 && did?.ore > 0))
    showNotification(more ? 'The Caves ' + VERSION : 'Welcome Back!',
      (sec > 60 && did?.ore > 0 ? 'Away ' + fmtTime(sec) + ': your workers mined ' + fmt(did.ore) + ' ore'
        + (did.metres >= 1 ? ' and dug ' + Math.floor(did.metres).toLocaleString('en') + ' m deeper' : '') + '. ' : '') + more);
}

function gameLoop() {
  const now = Date.now();
  let dt = Math.max(0, (now - lastLoop) / 1000);
  lastLoop = now;
  // a browser stops a page that nobody sees. The time is not lost
  if (dt > 5) { welcomeBack(dt); dt = 0; }
  S.lastUpdate = now;

  // Active world: mine nodes. The other worlds: ore directly
  updateNodes(Math.min(dt, 1));
  digElsewhere(Math.min(dt, 1));

  // Event systems
  updateCombo();
  updateBonusNode();
  updateOreRush();

  // Spawn bonus node on timer
  if (now >= nextBonusTime) {
    spawnBonusNode();
    nextBonusTime = now + nextBonus();
  }

  // Trigger ore rush on timer
  if (!rushActive && now >= nextRushTime) {
    startOreRush();
    nextRushTime = now + nextRush();
  }

  if (now - lastForeman > 1000) { foremanWorks(); lastForeman = now; }

  updateResources();
  updateDepth();

  // not every frame
  if (now - lastFullRender > RENDER_MS) {
    checkMilestones().forEach(ms => showMilestoneToast(ms.label, ms.reward));
    showLayers(checkDepth());
    if (!pressing) renderCurrentTab();
    lastFullRender = now;
  }

  requestAnimationFrame(gameLoop);
}

// ---------- Init ----------
async function init() {
  await loadSprites();
  const loaded = loadGame();
  const away = loaded ? Math.max(0, (Date.now() - S.lastUpdate) / 1000) : 0;
  // an old player sees once what is new
  const news = loaded && loaded.measured > 0
    ? 'New: the shaft never ends! We measured yours: ' + Math.floor(loaded.measured).toLocaleString('en') + ' m. From now on your skills stay when you Go Deeper, and the shop never sells out.'
    : '';
  welcomeBack(away, news);

  S.lastUpdate = Date.now(); lastLoop = Date.now();

  // Tab events
  $$('.tab').forEach(t => t.addEventListener('click', () => switchTab(t.dataset.tab)));
  $('#depth-strip').addEventListener('click', () => {
    switchTab('depth');
    // on a phone the tabs are under the mine, so go there
    const tabs = $('.tab-bar').getBoundingClientRect().top, under = $('header').offsetHeight + 6;
    if (tabs > innerHeight / 2) window.scrollTo({ top: scrollY + tabs - under, behavior: 'smooth' });
  });
  $('#tab-panels').addEventListener('pointerdown', () => { pressing = true; });
  ['pointerup', 'pointercancel'].forEach(e => window.addEventListener(e, () => setTimeout(() => { pressing = false; }, 0)));

  // Mine click
  $('#mine-window').addEventListener('click', onMineClick);

  // Notification close
  $('#notif-close').addEventListener('click', () => $('#notification-overlay').classList.add('hidden'));

  // Init mine
  updateMineWindowBg();
  renderCurrentTab();
  updateResources();
  updateDepth();

  requestAnimationFrame(gameLoop);
  setInterval(saveGame, 30000);
  window.addEventListener('beforeunload', saveGame);
  // phones often close a page without beforeunload
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(); });
}

window.addEventListener('DOMContentLoaded', init);
