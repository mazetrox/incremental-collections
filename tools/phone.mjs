// Plays the games on a pretend phone with real touch events, in Chrome without a window. Saves pictures too.
// Run: node tools/phone.mjs [game] [up]     up: the phone is upright. The server must be running (npm start).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [only = 'all', turned] = process.argv.slice(2);
const upright = turned === 'up';
const SHOTS = process.env.SHOTS || path.join(os.tmpdir(), 'phone');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const exe = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => fs.existsSync(p));

// What to do in each game. p.tap(css), p.button(name), p.down/move/up(finger, x, y) with x and y from 0 to 1
const TESTS = {
  index: { url: '' },
  tickets: { url: 'tickets.html' },
  caves: {
    url: 'caves/',
    async play(p) {
      await p.shot('menu');
      for (let i = 0; i < 5; i++) await p.tap('#mine-window');
      return p.ev(`JSON.parse(localStorage.getItem('deepMine_v2')||'{}').totalClicks ?? 'not saved yet'`);
    },
  },
  virus: {
    url: 'virus/',
    async play(p) {
      await p.shot('menu');
      await p.tap('.mc-local');
      await wait(400);
      await p.tap('.map-card, #mapselect .screen > *, [onclick*="startGame"], [onclick*="selectMap"]');
      await wait(600);
    },
  },
  giant: {
    async play(p) {
      await p.tap('[data-map=city]');
      await p.ready();
      const a = await p.ev('[__giant.core.p.x,__giant.core.p.z]');
      await p.down(1, 0.2, 0.7);
      await p.move(1, 0.2, 0.3);
      await wait(1200);
      await p.shot('walk');
      await p.up(1);
      const b = await p.ev('[__giant.core.p.x,__giant.core.p.z]');
      await p.button('Punch', 1500);
      await p.button('Jump', 600);
      await wait(100);
      const air = await p.ev('__giant.core.p.air');
      await wait(700);
      await p.button('Skills');
      await wait(300);
      await p.shot('skills');
      return { moved: Math.hypot(a[0] - b[0], a[1] - b[1]) > 1, jumped: !!air };
    },
  },
  mountain: {
    async play(p) {
      await p.tap('#fresh');
      await p.ready();
      await p.ev('__mtm.sim.s.money=5000;__mtm.P.x=-4;__mtm.P.z=24;0');
      const yaw = await p.ev('__mtm.P.yaw');
      await p.down(2, 0.6, 0.3);
      await p.move(2, 0.63, 0.32);
      await p.up(2);
      const turned = (await p.ev('__mtm.P.yaw')) !== yaw;
      await p.button('Dig', 2500);
      await p.button('Dynamite');
      await wait(300);
      await p.shot('dig');
      const earned = await p.ev('__mtm.sim.s.earned');
      await p.button('Shop');
      await wait(300);
      await p.shot('shop');
      return { turned, dug: earned > 0 };
    },
  },
  kite: {
    async play(p) {
      await p.tap('#go');
      await p.ready();
      await p.down(1, 0.2, 0.7);
      await p.move(1, 0.35, 0.65);
      for (let i = 0; i < 5; i++) {
        await p.tap('.slot:nth-child(1)', 500);
        await p.tap('.slot:nth-child(2)');
        await wait(300);
      }
      await wait(2200);
      await p.shot('play');
      await p.up(1);
      return p.ev('({moved: Math.hypot(__kite.g.p.x,__kite.g.p.y) > 5, kills: __kite.g.kills})');
    },
  },
  axe: {
    async play(p) {
      await p.tap('#go');
      await p.ready();
      const a = await p.ev('[__axe.g.p.x,__axe.g.p.y]');
      await p.down(1, 0.15, 0.7);
      await p.move(1, 0.15, 0.9);
      await wait(900);
      await p.up(1);
      const b = await p.ev('[__axe.g.p.x,__axe.g.p.y]');
      await p.button('Chop', 5000);
      await p.shot('forest');
      const xp = await p.ev('__axe.g.felled');
      await p.ev('__axe.g.money=9000;0');
      await p.tap('#swap');
      await wait(1000);
      await p.tap('#builds button:last-child');
      await wait(200);
      const y = upright ? 0.42 : 0.5;
      await p.down(1, 0.4, y);
      await p.move(1, 0.55, y);
      await p.up(1);
      await wait(300);
      await p.shot('town');
      await p.tap('#stop');
      return { moved: a[0] !== b[0] || a[1] !== b[1], felled: xp, road: (await p.ev('__axe.g.money')) < 9000 };
    },
  },
  survivors: {
    async play(p) {
      await p.tap('[data-page=main] [data-go=start]');
      await wait(200);
      await p.shot('heroes');
      await p.tap('[data-page=start] [data-do=play]');
      await p.ready();
      const a = await p.ev('[__survivors.g.p.x,__survivors.g.p.y]');
      await p.down(1, 0.6, 0.6);
      await p.move(1, 0.75, 0.6);
      await wait(1200);
      await p.shot('play');
      const b = await p.ev('[__survivors.g.p.x,__survivors.g.p.y]');
      await p.button('Dodge');
      const dodged = await p.ev('__survivors.g.p.dodges === 0');
      await p.up(1);
      await p.tap('#power');
      await wait(100);
      const planted = await p.ev('__survivors.g.power > 0');
      await p.button('Zoom');
      await wait(1200);
      await p.shot('power');
      await p.button('Menu');
      await wait(200);
      return { moved: b[0] - a[0] > 5, dodged, planted, paused: (await p.ev('__survivors.mode')) === 'pause' };
    },
  },
  liuku: {
    async play(p) {
      await p.tap('#play');
      await p.ready();
      const a = await p.ev('[__game.g.p.x,__game.g.p.z]');
      const yaw = await p.ev('__game.eye.yaw');
      await p.down(1, 0.2, 0.7);
      await p.move(1, 0.2, 0.3);
      await wait(700);
      await p.button('Jump', 100);
      await wait(150);
      const jumped = (await p.ev('__game.g.p.y')) > 0.3;
      await p.shot('jump');
      await p.up(1);
      // an open street, so that no wall stops the dash
      await p.ev('Object.assign(__game.g.p,{x:23,y:0,z:80,wall:null});__game.eye.yaw=0');
      await p.button('Dash', 100);
      const fast = (await p.ev('__game.g.speed')) > 12;
      await p.down(2, 0.6, 0.3);
      await p.move(2, 0.7, 0.32);
      await p.up(2);
      const turned = (await p.ev('__game.eye.yaw')) !== yaw;
      // next to a tower, in the air
      await p.ev(
        `(()=>{const g=__game.g,b=g.city.boxes.find(b=>b.kind==='tower'&&b.d>25);Object.assign(g.p,{x:b.x+b.w/2+0.8,z:b.z+b.d/2-2,y:4,vx:-4,vz:-14,vy:3,ground:false});__game.eye.yaw=0})()`,
      );
      await wait(500);
      const slid = await p.ev('!!__game.g.p.wall||__game.g.longest>3');
      await p.shot('slide');
      const b = await p.ev('[__game.g.p.x,__game.g.p.z]');
      return { moved: Math.hypot(a[0] - b[0], a[1] - b[1]) > 2, jumped, fast, turned, slid };
    },
  },
  starter: {
    async play(p) {
      await p.tap('#play');
      await p.ready();
      const a = await p.ev('__game.g.p.x');
      await p.down(1, 0.2, 0.7);
      await p.move(1, 0.3, 0.7);
      await wait(700);
      await p.button('Hit', 1500);
      await p.shot('play');
      await p.up(1);
      return { moved: (await p.ev('__game.g.p.x')) !== a };
    },
  },
};

async function phone(name) {
  const test = TESTS[name],
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-')),
    port = 9300 + Math.floor(Math.random() * 5000),
    [W, H] = upright ? [390, 750] : [780, 350];
  const chrome = spawn(
    exe,
    ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--mute-audio', '--no-first-run'],
    { stdio: 'ignore' },
  );
  try {
    let page;
    for (let i = 0; i < 60 && !page; i++) {
      await wait(250);
      try {
        page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((q) => q.type === 'page');
      } catch {
        /* not up yet */
      }
    }
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    const jobs = {},
      errors = [];
    let id = 0;
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id) jobs[d.id]?.(d);
      else if (d.method === 'Runtime.exceptionThrown')
        errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    };
    const cmd = (method, params = {}) =>
      new Promise((r) => {
        jobs[++id] = r;
        ws.send(JSON.stringify({ id, method, params }));
      });
    const ev = async (expression) => {
      const { result } = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (result?.exceptionDetails) errors.push('test: ' + result.exceptionDetails.exception?.description);
      return result?.result?.value;
    };
    const fingers = new Map(),
      touch = async (type) => {
        const [w, h] = await ev('[innerWidth, innerHeight]');
        const touchPoints = [...fingers.values()].map((f) => ({ id: f.id, x: f.x * w, y: f.y * h }));
        await cmd('Input.dispatchTouchEvent', { type, touchPoints });
      };
    const p = {
      ev,
      async down(n, x, y) {
        fingers.set(n, { id: n, x, y });
        await touch('touchStart');
      },
      async move(n, x, y) {
        const f = fingers.get(n),
          from = { ...f };
        for (let i = 1; i <= 6; i++) {
          f.x = from.x + ((x - from.x) * i) / 6;
          f.y = from.y + ((y - from.y) * i) / 6;
          await touch('touchMove');
        }
      },
      async up(n) {
        fingers.delete(n);
        await touch(fingers.size ? 'touchMove' : 'touchEnd');
      },
      async at(find, ms) {
        const spot = await ev(
          `(()=>{const e=${find};if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);return {x:x/innerWidth,y:y/innerHeight,w:r.width/innerWidth*${W},h:r.height/innerHeight*${H},hit:!!t&&(e===t||e.contains(t)||t.contains(e))}})()`,
        );
        if (!spot) return errors.push('not on the page: ' + find);
        if (!spot.hit) errors.push('something covers it: ' + find);
        if (Math.min(spot.w, spot.h) < 24) errors.push(`only ${Math.round(spot.w)}x${Math.round(spot.h)}: ${find}`);
        await p.down(9, spot.x, spot.y);
        await wait(ms);
        await p.up(9);
      },
      tap: (css, ms = 60) => p.at(`document.querySelector(${JSON.stringify(css)})`, ms),
      button: (text, ms = 60) =>
        p.at(`[...document.querySelectorAll('#t-pads button')].find((b) => b.textContent === '${text}')`, ms),
      ready: () => wait(500),
      async shot(what) {
        const { result } = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
        if (result?.data) fs.writeFileSync(path.join(SHOTS, `${name}-${what}.jpg`), Buffer.from(result.data, 'base64'));
      },
    };
    await cmd('Runtime.enable');
    await cmd('Page.enable');
    await cmd('Emulation.setDeviceMetricsOverride', {
      width: W,
      height: H,
      screenWidth: upright ? 390 : 844,
      screenHeight: upright ? 844 : 390,
      deviceScaleFactor: 2,
      mobile: true,
      screenOrientation: upright ? { type: 'portraitPrimary', angle: 0 } : { type: 'landscapePrimary', angle: 90 },
    });
    // phones do not have the narrow font of Windows, so texts are wider there
    await cmd('Page.addScriptToEvaluateOnNewDocument', {
      source: `addEventListener('DOMContentLoaded', () => document.head.insertAdjacentHTML('beforeend', '<style>*{font-family:Arial,sans-serif!important}</style>'))`,
    });
    await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cmd('Emulation.setEmitTouchEventsForMouse', { enabled: false });
    await cmd('Page.navigate', { url: `http://127.0.0.1:5178/${test.url ?? name + '.html'}` });
    await wait(2500);
    await p.shot('start');
    if (upright && (await ev(`!!document.querySelector('#t-turn:not([hidden])')`))) {
      await p.tap('#t-turn button');
      await wait(300);
      await p.shot('menu');
    }
    const wide = await ev('document.documentElement.scrollWidth - innerWidth');
    if (wide > 1) errors.push(`the page is ${wide} pixels too wide`);
    const said = await test.play?.(p);
    if (!['giant', 'mountain', 'axe', 'survivors'].includes(name)) await p.shot('end');
    const no = said && typeof said === 'object' && Object.values(said).some((v) => !v);
    console.log(errors.length || no ? 'LOOK  ' : 'ok    ', name, JSON.stringify(said ?? ''), errors.join(' | '));
    cmd('Browser.close');
    await wait(300);
    return !errors.length && !no;
  } finally {
    chrome.kill();
    await wait(300);
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      /* still closing */
    }
  }
}

fs.mkdirSync(SHOTS, { recursive: true });
const names = only === 'all' ? Object.keys(TESTS) : only.split(',');
let good = true;
// three at a time, so the computer keeps up
await Promise.all(
  [0, 1, 2].map(async () => {
    while (names.length) good = (await phone(names.shift())) && good;
  }),
);
console.log('Pictures are in ' + SHOTS);
process.exit(good ? 0 : 1);
