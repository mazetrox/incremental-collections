// Opens the 3D games in a browser without a graphics card (everything drawn by the processor) and measures speed.
// Run: node tools/slow-pc.mjs [game] [low|medium|high|auto|drop|switch] [gpu]     The server must be running on port 5178.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const [only = 'all', level = 'auto', gpu] = process.argv.slice(2),
  exe = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find((p) => fs.existsSync(p));
const START = {
    giant: 'document.querySelector("[data-map=city]").click();__giant.press(1)',
    mountain: 'document.getElementById("fresh").click();__mtm.press(1)',
    kite: 'document.getElementById("go").click()',
  },
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const game of only === 'all' ? ['giant', 'mountain', 'kite'] : [only]) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slowpc-')),
    port = 9300 + Math.floor(Math.random() * 500);
  const p = spawn(
    exe,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${dir}`,
      '--window-size=1280,720',
      '--mute-audio',
      '--no-first-run',
      ...(gpu ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  try {
    let t;
    for (let i = 0; i < 40 && !t; i++) {
      await wait(250);
      try {
        t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((q) => q.type === 'page');
      } catch {
        /* not up yet */
      }
    }
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((r) => (ws.onopen = r));
    let id = 0;
    const jobs = {},
      errs = [];
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id) jobs[d.id]?.(d.result);
      else if (d.method === 'Runtime.exceptionThrown')
        errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
      else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error')
        errs.push(
          d.params.args
            .map((a) => a.value)
            .join(' ')
            .slice(0, 300),
        );
    };
    const cmd = (method, params = {}) =>
        new Promise((r) => {
          jobs[++id] = r;
          ws.send(JSON.stringify({ id, method, params }));
        }),
      ev = async (x) =>
        (await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result?.value;
    await cmd('Runtime.enable');
    await cmd('Page.enable');
    if (!['auto', 'drop', 'switch'].includes(level))
      await cmd('Page.addScriptToEvaluateOnNewDocument', {
        source: `localStorage.setItem('maze-graphics',JSON.stringify({${game}:'${level}'}))`,
      });
    await cmd('Page.navigate', { url: `http://127.0.0.1:5178/${game}.html` });
    await wait(2500);
    const fps = (s) =>
      ev(
        `new Promise(r=>{let n=0,a=performance.now();const f=()=>{n++;const t=performance.now()-a;t>${s * 1000}?r(+(n*1000/t).toFixed(1)):requestAnimationFrame(f)};requestAnimationFrame(f)})`,
      );
    const menu = await fps(3);
    await ev(START[game]);
    if (level === 'switch')
      for (const q of ['low', 'high', 'medium', 'low', 'high']) {
        await ev(`document.querySelector('[data-gfx=${q}]').click()`);
        await wait(700);
      }
    if (level === 'drop') {
      await ev(
        `(()=>{const f=()=>{if(window.__slow===false)return;const a=performance.now();while(performance.now()-a<90);requestAnimationFrame(f)};f()})()`,
      );
      await wait(8000);
      await ev('window.__slow=false');
    }
    await wait(level === 'auto' && !gpu ? 7000 : 2000);
    const play = await fps(4),
      info = await ev(`JSON.stringify({level:window.__gfx?.(),note:document.getElementById('gfxnote')?.textContent})`);
    const shot = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 80 }),
      set = await ev(`document.getElementById('set').hidden=false;document.getElementById('graphics').innerText`),
      shot2 = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 80 }),
      out = path.join(process.env.SHOTS || os.tmpdir(), `slow-${game}-${level}${gpu ? '-gpu' : ''}.jpg`);
    if (shot?.data) fs.writeFileSync(out, Buffer.from(shot.data, 'base64'));
    if (shot2?.data) fs.writeFileSync(out.replace('.jpg', '-set.jpg'), Buffer.from(shot2.data, 'base64'));
    console.log(
      game,
      level,
      gpu ? 'with card' : 'no card',
      `menu ${menu} fps, play ${play} fps`,
      info,
      errs.length ? 'ERRORS ' + errs.slice(0, 3).join(' | ') : 'no errors',
    );
    await cmd('Browser.close');
  } finally {
    await wait(500);
    p.kill();
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      /* still closing */
    }
  }
}
