// Music for the games without a settings screen of their own: a small button in the corner that opens the same controls.
import { music, musicState, render, TRACKS } from './music.js';
import { volume } from './volume.js';
const me = document.currentScript,
  css = document.createElement('style');
css.textContent = `#mcorner{position:fixed;left:14px;bottom:14px;z-index:900;font:15px/1.3 'Segoe UI',system-ui,sans-serif;color:#e6edf3}#mcorner button{font:inherit;color:inherit;cursor:pointer;background:#1a2235;border:1px solid #3a4a6a;border-radius:6px;padding:8px 13px}#mcorner button:hover{background:#26324d}#mcorner button:focus-visible{outline:2px solid #fff;outline-offset:2px}#mcorner #mbox{margin-bottom:8px;padding:14px;width:min(340px,calc(100vw - 28px));background:#111827;border:1px solid #3a4a6a;border-radius:8px}#mcorner [hidden]{display:none}#mcorner .mus{display:grid;gap:8px;margin-bottom:12px}#mcorner .mus button{text-align:left}#mcorner b{display:block}#mcorner small{font-size:13px;color:#b4c0d0}#mcorner .mus [aria-pressed=true]{background:#1d6b46;border-color:#46c98a}#mcorner .mus [aria-pressed=true] small{color:#e6edf3}#mcorner label{display:grid;grid-template-columns:130px 1fr 44px;gap:10px;margin-top:8px;align-items:center}#mcorner input{width:100%;accent-color:#46c98a}`;
document.head.append(css);
const d = document.createElement('div');
d.id = 'mcorner';
d.innerHTML =
  '<div id="mbox" hidden></div><button type="button" id="mopen" aria-expanded="false" aria-controls="mbox"></button>';
document.body.append(d);
const box = d.firstChild,
  tracks = document.createElement('div'),
  sliders = document.createElement('div'),
  open = d.lastChild,
  show = (v) => {
    box.hidden = !v;
    open.setAttribute('aria-expanded', v);
  };
open.onclick = () => show(box.hidden);
box.append(tracks, sliders);
volume({ el: sliders });
music({
  game: me.dataset.game,
  track: me.dataset.track,
  el: tracks,
  changed: (n) => {
    open.textContent = 'Music: ' + n;
  },
});
addEventListener('pointerdown', (e) => {
  if (!d.contains(e.target)) show(false);
});
addEventListener('keydown', (e) => {
  if (e.code === 'Escape') show(false);
});
window.__music = { state: musicState, render, TRACKS };
