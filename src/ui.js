import { touch } from './touch.js';
import { MATS, ORE, UPS, SKILLS, FINDS, ENDLESS, blastStep, STRIKES, PRESTIGE, nextStrike } from './sim.js';
import { sfx, start as startAudio } from './audio.js';
const $ = (id) => document.getElementById(id),
  set = (e, t) => {
    if (e.textContent !== t) e.textContent = t;
  };
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const short = (n) => (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : n.toFixed(0));
export function fmt(n) {
  if (n < 1000) return '$' + (n < 10 && n % 1 ? n.toFixed(1) : Math.floor(n));
  const U = ['', 'K', 'M', 'B', 'T', 'Qa'];
  let i = 0;
  while (n >= 999.5 && i < 5) {
    n /= 1000;
    i++;
  }
  return n >= 999.5 ? '$' + (n * 1e15).toExponential(2).replace('+', '') : '$' + short(n) + U[i];
}
export const fmtT = (t) =>
  t < 0.9995
    ? Math.round(t * 1000) + ' kg'
    : t < 100
      ? t.toFixed(1) + ' t'
      : Math.round(t).toLocaleString('en-US') + ' t';
export class UI {
  constructor(h) {
    this.h = h;
    this.panelOpen = false;
    this.acc = 1;
    this.hud = $('hud');
    const click = (id, f) => $(id).addEventListener('click', f);
    click('pclose', () => h.closePanel());
    click('onward', () => {
      startAudio();
      h.next();
    });
    click('resume', () => {
      startAudio();
      h.resume();
    });
    click('cont', () => {
      startAudio();
      h.play(false);
    });
    click('fresh', () => {
      if (h.hasSave && !this.sure) {
        this.sure = true;
        set($('fresh'), 'Erase save and start over?');
        return;
      }
      startAudio();
      h.play(true);
    });
    click('ptop', () => this.showRise(() => this.showPause()));
    click('ctop', () => this.showRise(() => this.showCleared()));
    click('rback', () => this.back());
    click('rgo', () => {
      if (performance.now() - this.riseAt < 500) return; // a double press must not start it
      startAudio();
      h.prestige();
    });
    this.rows = MATS.map((m) => {
      const tr = el('tr'),
        c = [0, 1, 2].map(() => el('td'));
      c[0].textContent = m.name;
      tr.append(...c);
      $('market').querySelector('tbody').append(tr);
      return c;
    });
    // the market: one line for each ore
    this.ores = MATS.slice(ORE).map((m, k) => {
      const tr = el('tr'),
        c = Array.from({ length: 5 }, () => el('td')),
        b = el('button', 'btn', 'Sell');
      c[0].textContent = m.name;
      c[0].style.borderLeftColor = `rgb(${m.color.map((v) => Math.round(v * 255)).join()})`;
      b.type = 'button';
      b.setAttribute('aria-label', 'Sell ' + m.name);
      b.onclick = () => this.sell([k + ORE]);
      c[4].append(b);
      tr.append(...c);
      $('ores').querySelector('tbody').append(tr);
      return { c, b };
    });
    click('mclose', () => h.closePanel());
    click('sellgood', () => this.sell(this.q.rows.filter((q) => q.good).map((q) => q.i)));
    click('sellall', () => this.sell());
    this.items = [];
    this.groups = [];
    for (const g of [...new Set(UPS.map((u) => u.g))]) {
      const head = el('h3', '', g),
        list = [];
      $('ups').append(head);
      for (const u of UPS.filter((u) => u.g === g)) {
        const b = el('button', 'item'),
          n = el('span', 'n', u.name),
          lv = el('em'),
          d = el('span', 'd'),
          c = el('span', 'c');
        n.append(lv);
        b.append(n, c, d);
        $('ups').append(b);
        b.addEventListener('click', () => {
          h.sim().buy(u.id) ? sfx.buy() : sfx.no();
          this.refresh();
        });
        const it = { u, b, lv, d, c };
        this.items.push(it);
        list.push(it);
      }
      this.groups.push({ head, list });
    }
  }
  hideOverlays() {
    for (const i of ['start', 'pause', 'cleared', 'picker', 'rise']) $(i).hidden = true;
    this.hud.hidden = false;
  }
  over(id) {
    this.closePanel();
    this.hideOverlays();
    this.hud.hidden = true;
    $(id).hidden = false;
    $(id).querySelector('button:not([hidden])')?.focus();
  }
  showStart() {
    this.sure = false;
    set($('fresh'), 'New game');
    $('cont').hidden = !this.h.hasSave;
    $('fresh').classList.toggle('main', !this.h.hasSave);
    this.over('start');
  }
  showPause() {
    this.over('pause');
    $('ptop').hidden = !this.h.sim().canPrestige;
  }
  showCleared() {
    const m = this.h.sim(),
      t = Math.round(m.s.time);
    const step = blastStep(m.hill + 1);
    const left = m.quote().value;
    set($('ct'), `Hill ${m.hill} is gone`);
    set(
      $('cstats'),
      `${fmtT(m.total)} moved in ${Math.floor(t / 60)} min ${t % 60} s. You earned ${fmt(m.s.earned)}.${m.s.drives ? ' Bitcoin hard drives found: ' + m.s.drives + '.' : ''}`,
    );
    set(
      $('cnext'),
      `Hill ${m.hill + 1} is heavier and full of new things to find. You keep your money, upgrades and skills${left >= 1 ? `, and unsold ore worth ${fmt(left)}` : ''}.${step > 1 ? ` Your dynamite gets ${step}x stronger there.` : ''}`,
    );
    this.advert(m);
    set($('onward'), 'Go to hill ' + (m.hill + 1));
    this.over('cleared');
    $('ctop').hidden = !m.canPrestige;
  }
  // Asks first: what starts over, what stays and what you get
  showRise(back) {
    const m = this.h.sim(),
      n = m.s.prestige + 1;
    set($('rh'), 'Prestige ' + n);
    set(
      $('rgain'),
      `From now on all rock pays ${PRESTIGE.money ** n}x as much, and your dynamite is ${+(PRESTIGE.blast ** n).toFixed(1)}x stronger.`,
    );
    set($('rgo'), `Start prestige ${n}`);
    this.back = back;
    this.over('rise');
    this.riseAt = performance.now();
  }
  // the next big thing, so that there is always a reason to dig on
  advert(m) {
    const id = nextStrike(m.high),
      box = $('ad');
    box.hidden = !id && m.hill >= PRESTIGE.hill;
    if (box.hidden) return;
    if (!id) {
      const n = PRESTIGE.hill - m.hill;
      box.className = 'star';
      set(box.children[1], n === 1 ? 'Next hill: prestige!' : `${n} more hills to prestige`);
      set(box.children[2], 'Start again with double money and stronger dynamite. Skills stay.');
      box.firstElementChild.innerHTML = $('rise').querySelector('svg').outerHTML;
      return;
    }
    const q = STRIKES[id],
      n = q.hill - m.hill;
    box.className = id;
    set(box.children[1], n === 1 ? `Next hill: ${q.name}!` : `${n} more hills to the ${q.name.toLowerCase()}`);
    set(box.children[2], q.does + '. It is yours for good.');
    box.firstElementChild.innerHTML = $(id).querySelector('svg').outerHTML;
  }
  // the two buttons with timers
  strikes(m) {
    for (const id in STRIKES) {
      const b = $(id),
        q = STRIKES[id],
        w = m.s.wait[id],
        on = m.has(id),
        ready = on && !w;
      b.classList.toggle('ready', ready);
      b.classList.toggle('shut', !on);
      b.style.setProperty('--p', on ? w / q.wait : 0);
      set(b.querySelector('b'), !on ? 'Hill ' + q.hill : ready ? 'Ready' : Math.ceil(w) + ' s');
      set(b.querySelector('kbd'), this.h.btn(id === 'air' ? 4 : 5));
      b.querySelector('kbd').hidden = !on;
      const say = q.name + (ready ? ', ready' : '');
      if (b.getAttribute('aria-label') !== say) b.setAttribute('aria-label', say);
    }
  }
  flash(v) {
    const f = $('flash');
    f.style.setProperty('--v', v);
    f.className = '';
    void f.offsetWidth;
    f.className = 'go';
  }
  showPick() {
    const m = this.h.sim(),
      ids = m.deal();
    this.over('picker');
    this.pickAt = performance.now();
    $('cards').replaceChildren(
      ...ids.map((id, i) => {
        const q = SKILLS.find((q) => q.id === id),
          n = m.K(id),
          k = SKILLS.filter((k) => k.req === id && !n),
          b = el('button');
        b.dataset.pick = id;
        b.append(el('b', '', q.name), el('i', '', n ? `Level ${n} to ${n + 1}` : 'New'), el('span', '', q.d(n + 1)));
        if (k.length) b.append(el('span', '', 'Opens ' + k.map((k) => k.name).join(' and ')));
        b.append(el('small', 'no-touch', 'Press ' + (i + 1)));
        b.onclick = () => this.pick(id);
        return b;
      }),
    );
  }
  pick(id) {
    if (performance.now() - this.pickAt < 350 || !this.h.sim().take(id)) return;
    sfx.find();
    this.h.resume();
  }
  stamp(a, b, gold) {
    const s = $('stamp');
    set(s.children[0], a);
    set(s.children[1], b || '');
    s.className = '';
    void s.offsetWidth;
    s.className = gold ? 'go gold' : 'go';
  }
  openPanel() {
    this.panelOpen = true;
    $('panel').hidden = false;
    this.refresh();
  }
  openMarket() {
    this.panelOpen = true;
    $('mkt').hidden = false;
    this.refresh();
  }
  sell(list) {
    this.h.sim().sell(list) || sfx.no();
    this.refresh();
  }
  // the arrow that shows the way to the market. a: 0 is straight ahead, in: the player is there
  point(a, d, here) {
    $('way').style.transform = `rotate(${a}rad)`;
    this.far = d;
    if ($('sellb').hidden === here) $('sellb').hidden = !here;
  }
  market(m) {
    const q = (this.q = m.quote()),
      box = $('ore');
    box.className = q.sell ? 'good' : '';
    const way = `Market ${Math.round(this.far || 0)} m`;
    set(box.children[1], q.value < 1 ? way : 'Ore ' + fmt(q.value));
    set(box.children[2], q.sell ? 'Sell now! ' + way : q.value < 1 ? 'Sell your ore here' : 'Wait for green. ' + way);
    $('sellb').classList.toggle('good', q.sell);
    if ($('mkt').hidden) return;
    set($('mmoney'), fmt(m.s.money));
    q.rows.forEach((r, k) => {
      const { c, b } = this.ores[k];
      set(c[1], fmtT(r.t));
      set(c[2], `${r.good ? '\u25b2' : '\u25bc'} ${r.pct}%${r.boom ? ` for ${Math.ceil(r.boom)} s` : ''}`);
      c[2].className = r.good ? 'up' : 'down';
      set(c[3], fmt(r.v));
      b.disabled = r.v < 1;
      b.classList.toggle('go', r.good && r.v >= 1);
    });
    set(
      $('msay'),
      q.value < 1
        ? 'You have no ore now. Dig deeper into the hill.'
        : q.sell
          ? 'Green is a good price. Sell it now!'
          : 'All prices are low. They move all the time, so wait for green.',
    );
    $('sellgood').disabled = !q.sell;
    set($('sellgood'), q.sell ? `Sell the green ones, ${fmt(q.green)}` : 'Nothing is green');
    $('sellall').disabled = q.value < 1;
    set($('sellall'), `Sell everything, ${fmt(q.value)}`);
  }
  closePanel() {
    this.panelOpen = false;
    $('panel').hidden = $('mkt').hidden = true;
    document.activeElement?.blur?.();
  }
  toast(text) {
    const d = el('div', '', text),
      b = $('toasts');
    b.append(d);
    while (b.children.length > 4) b.firstChild.remove();
    setTimeout(() => d.remove(), 5000);
  }
  float(text, color = '#fff', big) {
    const s = el('span', big ? 'big' : '', text),
      b = $('floats');
    s.style.color = color;
    s.style.marginLeft = Math.random() * 40 + 'px';
    s.style.marginTop = (this.fl = ((this.fl || 0) + 1) % 4) * 26 - 52 + 'px';
    b.append(s);
    while (b.children.length > 8) b.firstChild.remove();
    setTimeout(() => s.remove(), 1100);
  }
  setHint(t) {
    set($('hint'), t || '');
  }
  update(dt) {
    if ((this.acc += dt) < 0.12) return;
    this.acc = 0;
    this.refresh();
  }
  refresh() {
    const m = this.h.sim();
    if (!m) return;
    const s = m.s,
      [mb, ms] = $('money').children,
      [, tb, bar, tp] = $('mount').children,
      pct = m.left / m.total;
    set(mb, fmt(s.money));
    set(ms, fmt(m.income) + ' per second');
    set(tb, `Hill ${m.hill}: ${fmtT(m.left)} left`);
    $('badge').hidden = !s.prestige;
    set($('badge').lastElementChild, String(s.prestige));
    bar.firstChild.style.transform = `scaleX(${pct})`;
    const nx = Math.max(5, m.s.picks * 10 + 5);
    set(
      tp,
      (Math.max(0, Math.floor((1 - pct) * 1000)) / 10).toFixed(1) +
        '% moved' +
        (nx <= 95 && SKILLS.some((q) => m.open(q)) ? `, next skill at ${nx}%` : ''),
    );
    $('load').children[1].firstChild.style.width = Math.min(1, m.crack.v) * 100 + '%';
    const D = $('dyn');
    if (!D.firstChild) D.append(el('b'), el('div'));
    set(D.children[0], '\u25cf'.repeat(s.sticks) + '\u25cb'.repeat(Math.max(0, m.maxSticks - s.sticks)));
    set(
      D.children[1],
      s.sticks
        ? touch.on
          ? 'Dynamite'
          : this.h.btn(1) + ': dynamite'
        : `Dynamite in ${Math.ceil((1 - s.charge) * m.stickTime)} s`,
    );
    this.strikes(m);
    this.market(m);
    if (!this.panelOpen) return;
    set($('pmoney'), fmt(s.money));
    set($('pinc'), fmt(m.income) + ' per second');
    this.rows.forEach((c, i) => {
      const p = Math.round(m.mult(i) * 100);
      set(c[1], fmt(m.price(i)));
      set(c[2], p + '%');
      c[2].className = p > 104 ? 'up' : p < 96 ? 'down' : '';
    });
    const own = SKILLS.filter((q) => m.K(q.id)),
      key = JSON.stringify([m.hill, s.skills, s.found, s.drives]);
    if (key !== this.key) {
      this.key = key;
      const li = (a, b) => {
        const e = el('li');
        e.append(el('b', '', a), el('span', '', b));
        return e;
      };
      $('skills').replaceChildren(
        ...(own.length
          ? own.map((q) => li(`${q.name}, level ${m.K(q.id)}${q.max < ENDLESS ? ' of ' + q.max : ''}`, q.d(m.K(q.id))))
          : [li('None yet', 'You get one at 5% of the hill, then at every 10% more')]),
      );
      $('sky').replaceChildren(
        ...Object.values(STRIKES).map((q) =>
          li(
            m.high >= q.hill ? q.name : `${q.name}, opens at hill ${q.hill}`,
            `${q.does}. Ready every ${q.wait} seconds`,
          ),
        ),
      );
      const F = Object.keys(FINDS).filter((k) => s.found[k]);
      $('finds').replaceChildren(
        ...(F.length
          ? F.map((k) => li(FINDS[k], s.found[k] + ' found'))
          : [li('Nothing yet', 'Look for sparkles and dig there')]),
      );
    }
    for (const it of this.items) {
      const { u, b } = it,
        l = m.L(u.id),
        mx = l >= u.max,
        c = mx ? 0 : m.cost(u),
        can = !mx && s.money >= c;
      b.hidden = !(m.avail(u) && (l > 0 || s.earned + s.money >= 0.2 * c));
      b.classList.toggle('can', can);
      b.setAttribute('aria-disabled', String(!can));
      set(it.lv, u.max === 1 ? '' : u.max > 50 ? (l ? 'level ' + l : '') : `${l} of ${u.max}`);
      set(it.d, u.desc(s));
      set(it.c, mx ? 'Done' : fmt(c));
    }
    for (const g of this.groups) g.head.hidden = g.list.every((i) => i.b.hidden);
  }
}
