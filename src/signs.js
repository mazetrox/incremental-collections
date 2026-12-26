// Adverts inside Lapio: two billboards beside the hill, and an old plane that tows a banner.
// They tell what the next hills give. The texts come from the rules in sim.js, so they stay true.
import * as THREE from 'three';
import { STRIKES, PRESTIGE, blastStep } from './sim.js';
import { merged, box, cyl, paint } from './world.js';

const W = 1024,
  H = 512,
  FONT = 'Impact, "Haettenschweiler", "Arial Black", Bahnschrift, sans-serif',
  TAU = Math.PI * 2;
const { air: AIR, nuke: NUKE } = STRIKES;
const AIR_SHARE = Math.round(AIR.share * 100) + '%';

// ---------- drawing helpers ----------
// One line of text that never gets wider than w. y is the middle of the line. line = colour of the outline
function text(c, s, x, y, size, color, { w = W - 60, align = 'center', line, thick = 0.16, tilt = 0 } = {}) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.font = `${size}px ${FONT}`;
  const wide = c.measureText(s).width;
  if (wide > w) c.font = `${(size * w) / wide}px ${FONT}`;
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  const m = c.measureText('H'),
    dy = m.actualBoundingBoxAscent / 2;
  if (line) {
    c.lineJoin = 'round';
    c.lineWidth = size * thick;
    c.strokeStyle = line;
    c.strokeText(s, 0, dy);
  }
  c.fillStyle = color;
  c.fillText(s, 0, dy);
  c.restore();
}
function fill(c, color, ...p) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fill();
}
function disc(c, color, x, y, r, ry = r) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, TAU);
  c.fill();
}
function rays(c, x, y, n, a, b) {
  c.fillStyle = a;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < n; i++) {
    const q = (i * TAU) / n,
      e = q + Math.PI / n;
    fill(c, b, x, y, x + Math.cos(q) * 1400, y + Math.sin(q) * 1400, x + Math.cos(e) * 1400, y + Math.sin(e) * 1400);
  }
}
function star(c, color, x, y, r, n, inner, turn = 0) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = turn + (i * Math.PI) / n,
      q = i % 2 ? r * inner : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.fill();
}
// A round price tag: how many hills are left
function toGo(c, n, x, y, r, back, front) {
  star(c, front, x + 5, y + 7, r * 1.05, 18, 0.86);
  star(c, back, x, y, r, 18, 0.86);
  if (n === 1) {
    text(c, 'NEXT', x, y - r * 0.27, r * 0.62, front, { w: r * 1.5, tilt: -0.1 });
    text(c, 'HILL!', x + r * 0.05, y + r * 0.33, r * 0.62, front, { w: r * 1.5, tilt: -0.1 });
  } else {
    text(c, `${n} HILLS`, x, y - r * 0.27, r * 0.62, front, { w: r * 1.6, tilt: -0.1 });
    text(c, 'TO GO', x + r * 0.05, y + r * 0.33, r * 0.62, front, { w: r * 1.5, tilt: -0.1 });
  }
}
// Heavy bomber from the side and a little below, nose to the left
function bomber(c, x, y, s, color) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.rotate(-0.08);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-100, 4);
  c.quadraticCurveTo(-96, -15, -62, -17);
  c.lineTo(-48, -27);
  c.lineTo(-22, -27);
  c.lineTo(-10, -17);
  c.lineTo(76, -10);
  c.lineTo(94, -46);
  c.lineTo(112, -46);
  c.lineTo(110, 2);
  c.quadraticCurveTo(20, 20, -70, 16);
  c.quadraticCurveTo(-96, 14, -100, 4);
  c.fill();
  fill(c, color, -34, 2, 22, 2, 74, 62, 48, 64); // near wing
  fill(c, color, -30, -12, 8, -12, 40, -50, 24, -50); // far wing
  fill(c, color, 78, -4, 104, -4, 126, 18, 110, 18);
  for (const [a, b] of [
    [-22, 24],
    [4, 46],
  ]) {
    disc(c, color, a, b, 22, 8);
    c.fillRect(a - 25, b - 19, 4, 38);
  }
  c.restore();
}
// A falling bomb. The nose points down when turn is 0
function bomb(c, x, y, s, turn, color, shine) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(s, s);
  fill(c, color, -8, -30, -22, -44, -22, -66, 22, -66, 22, -44, 8, -30);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-9, -42);
  c.bezierCurveTo(-34, -16, -28, 28, 0, 46);
  c.bezierCurveTo(28, 28, 34, -16, 9, -42);
  c.fill();
  if (shine) {
    c.fillStyle = shine;
    c.beginPath();
    c.moveTo(-9, -30);
    c.bezierCurveTo(-26, -10, -22, 16, -10, 28);
    c.bezierCurveTo(-15, 8, -14, -14, -9, -30);
    c.fill();
  }
  c.restore();
}
function boom(c, x, y, r) {
  star(c, '#b3211a', x, y, r, 11, 0.55, 0.2);
  star(c, '#f28a1c', x, y, r * 0.76, 11, 0.55, 0.4);
  star(c, '#fff0b8', x, y, r * 0.46, 9, 0.55, 0.1);
}

// ---------- the adverts ----------
// Hills 1 to 4: the airstrike
function airAd(c, hill) {
  rays(c, 380, 420, 18, '#f6b13c', '#f9cf6b');
  c.fillStyle = '#4a5a2b';
  c.beginPath();
  c.moveTo(0, 420);
  c.bezierCurveTo(230, 400, 300, 285, 470, 290);
  c.bezierCurveTo(640, 295, 740, 400, W, 415);
  c.lineTo(W, H);
  c.lineTo(0, H);
  c.fill();
  bomber(c, 170, 92, 1.3, '#26231f');
  bomber(c, 430, 66, 0.86, '#43382a');
  bomber(c, 625, 100, 0.72, '#5d4a2e');
  bomb(c, 330, 172, 0.7, 0.3, '#26231f');
  bomb(c, 520, 160, 0.55, 0.3, '#43382a');
  boom(c, 880, 372, 110);
  boom(c, 70, 372, 84);
  text(c, AIR.name.toUpperCase(), 494, 300, 220, '#c4231b', { w: 890, line: '#fff4d6', tilt: 0.02 });
  c.fillStyle = '#26231f';
  c.fillRect(0, 404, W, H - 404);
  text(c, `Opens at hill ${AIR.hill}`, W / 2, 460, 96, '#ffd34d');
  toGo(c, AIR.hill - hill, 902, 106, 108, '#fff4d6', '#c4231b');
}
// Hills 1 to 4: the atom bomb, which does not fit
function tooBig(c) {
  c.fillStyle = '#f4c81f';
  c.fillRect(0, 0, W, H);
  for (let i = -1; i < 17; i++) fill(c, '#1c1b19', i * 64, H, i * 64 + 32, H, i * 64 + 66, H - 34, i * 64 + 34, H - 34);
  bomb(c, 822, 226, 4.7, 0.42, '#23282b', '#5d686d');
  c.save();
  c.translate(818, 232);
  c.rotate(0.42);
  disc(c, '#f4c81f', 0, 0, 78);
  for (let i = 0; i < 3; i++) {
    c.fillStyle = '#23282b';
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 66, (i * TAU) / 3, (i * TAU) / 3 + TAU / 6);
    c.fill();
  }
  disc(c, '#f4c81f', 0, 0, 20);
  disc(c, '#23282b', 0, 0, 12);
  c.restore();
  text(c, 'TOO BIG', 38, 104, 196, '#1c1b19', { align: 'left', w: 560 });
  text(c, 'for this sign', 42, 232, 92, '#b3211a', { align: 'left', w: 540 });
  text(c, NUKE.name.toUpperCase(), 40, 334, 104, '#1c1b19', { align: 'left', w: 560 });
  text(c, `Opens at hill ${NUKE.hill}`, 42, 430, 80, '#1c1b19', { align: 'left', w: 560 });
}
// Hills 5 to 9: you have the airstrike now
function pilots(c) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2f86b8');
  g.addColorStop(1, '#a9dbe6');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  for (const [x, y, s] of [
    [420, 420, 1.3],
    [930, 330, 1],
    [70, 60, 0.9],
  ])
    for (const [a, b, r] of [
      [-60, 8, 34],
      [-15, -14, 48],
      [40, 0, 40],
      [80, 12, 26],
    ])
      disc(c, '#e9f6f6', x + a * s, y + b * s, r * s);
  // the pilot: jacket, scarf, head, leather hat, goggles, and a thumb up
  fill(c, '#6b4323', 10, H, 50, 410, 150, 370, 270, 370, 350, 410, 390, H);
  fill(c, '#f4efe0', 120, 380, 290, 372, 306, 424, 110, 428);
  fill(c, '#d9d0b8', 120, 420, 60, 470, 20, 430, 110, 396);
  disc(c, '#5a3519', 205, 222, 146, 152);
  disc(c, '#eeb489', 205, 258, 112, 126);
  c.fillStyle = '#5a3519';
  c.beginPath();
  c.ellipse(205, 214, 140, 134, 0, Math.PI, TAU);
  c.fill();
  c.fillStyle = '#2b1a0e';
  c.fillRect(62, 186, 286, 30);
  for (const x of [150, 260]) {
    disc(c, '#d9a326', x, 212, 58, 52);
    disc(c, '#173746', x, 212, 45, 40);
    fill(c, '#7fc4d8', x - 24, 232, x + 8, 178, x + 24, 182, x - 8, 240);
  }
  disc(c, '#d98e62', 205, 276, 20, 17);
  c.fillStyle = '#4a2a14';
  c.beginPath();
  c.moveTo(205, 300);
  c.bezierCurveTo(170, 282, 130, 300, 112, 288);
  c.bezierCurveTo(118, 334, 180, 338, 205, 316);
  c.bezierCurveTo(230, 338, 292, 334, 298, 288);
  c.bezierCurveTo(280, 300, 240, 282, 205, 300);
  c.fill();
  c.strokeStyle = '#7d3b22';
  c.lineWidth = 8;
  c.beginPath();
  c.arc(205, 326, 34, 0.35, Math.PI - 0.35);
  c.stroke();
  c.fillStyle = '#8a5a2e';
  c.beginPath();
  c.roundRect(334, 330, 110, 98, 26);
  c.fill();
  c.beginPath();
  c.roundRect(346, 246, 42, 116, 21);
  c.fill();
  c.strokeStyle = '#5a3519';
  c.lineWidth = 6;
  for (const y of [354, 378, 402]) {
    c.beginPath();
    c.moveTo(396, y);
    c.lineTo(440, y);
    c.stroke();
  }
  text(c, AIR.name.toUpperCase(), 704, 80, 152, '#fff4d6', { w: 580, line: '#a51f18' });
  text(c, 'IS YOURS!', 704, 210, 124, '#ffd93b', { w: 520, line: '#a51f18' });
  text(c, 'The pilots are bored.', 716, 322, 76, '#12303f', { w: 540 });
  c.fillStyle = '#a51f18';
  c.fillRect(0, 412, W, 100);
  text(c, `Call them every ${AIR.wait} seconds!`, W / 2, 463, 86, '#fff4d6');
}
// Hills 5 to 9: the atom bomb
function nukeAd(c, hill) {
  rays(c, 236, 200, 22, '#0f5257', '#136168');
  for (const [x, y, r] of [
    [480, 60, 24],
    [40, 60, 18],
    [985, 306, 20],
  ])
    star(c, '#ffe9a8', x, y, r, 4, 0.22, 0.4);
  // the cloud, from the darkest colour to the lightest
  for (const [color, q] of [
    ['#8f1d17', 1],
    ['#e2541d', 0.8],
    ['#f9a72b', 0.57],
    ['#fff0b8', 0.3],
  ]) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(236 - 56 * q, 180);
    c.bezierCurveTo(236 - 40 * q, 330, 236 - 60 * q, 380, 236 - 170 * q, 440);
    c.lineTo(236 + 170 * q, 440);
    c.bezierCurveTo(236 + 60 * q, 380, 236 + 40 * q, 330, 236 + 56 * q, 180);
    c.fill();
    for (const [x, y, r] of [
      [-138, 22, 66],
      [-84, -46, 82],
      [0, -76, 92],
      [84, -46, 82],
      [138, 22, 66],
      [-62, 30, 72],
      [62, 30, 72],
      [0, 20, 90],
    ])
      disc(c, color, 236 + x * q, 172 + y * q, r * q);
    disc(c, color, 236, 304, 112 * q, 24 * q);
    for (const [x, r] of [
      [-170, 50],
      [-90, 62],
      [0, 66],
      [90, 62],
      [170, 50],
    ])
      disc(c, color, 236 + x * q, 434, r * q);
  }
  const [a, b] = NUKE.name.toUpperCase().split(' ');
  text(c, a, 452, 92, 178, '#fff4d6', { align: 'left', w: 330, line: '#8f1d17' });
  text(c, b, 452, 246, 178, '#fff4d6', { align: 'left', w: 330, line: '#8f1d17' });
  text(c, 'One bomb. Half the hill.', 456, 364, 68, '#ffd34d', { align: 'left', w: 540 });
  c.fillStyle = '#fff4d6';
  c.fillRect(0, 412, W, 100);
  text(c, `Opens at hill ${NUKE.hill}`, W / 2, 463, 94, '#8f1d17');
  toGo(c, NUKE.hill - hill, 908, 148, 108, '#ffd34d', '#8f1d17');
}
// Hill 10 and up: what the next hill gives
function dynamite(c, hill) {
  c.fillStyle = '#fbeed0';
  c.fillRect(0, 0, W, H);
  star(c, '#f7cf5b', 210, 230, 420, 16, 0.6, 0.1);
  c.save();
  c.translate(214, 292);
  c.rotate(-0.24);
  for (const [x, col] of [
    [-86, '#a81e17'],
    [86, '#a81e17'],
    [0, '#d4342a'],
  ]) {
    c.fillStyle = col;
    c.beginPath();
    c.roundRect(x - 47, -150, 94, 330, 16);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.22)';
    c.fillRect(x - 32, -138, 14, 306);
    disc(c, '#e9c9a0', x, -146, 47, 14);
  }
  c.fillStyle = '#26231f';
  c.fillRect(-140, -62, 280, 30);
  c.fillRect(-140, 88, 280, 30);
  c.fillStyle = '#fbeed0';
  c.fillRect(-118, -20, 236, 96);
  text(c, 'BOOM', 0, 28, 84, '#26231f', { w: 210 });
  c.strokeStyle = '#26231f';
  c.lineWidth = 11;
  c.beginPath();
  c.moveTo(0, -146);
  c.bezierCurveTo(0, -210, 70, -170, 92, -226);
  c.stroke();
  c.restore();
  boom(c, 252, 58, 62);
  text(c, `${blastStep(hill + 1)}x`, 712, 124, 250, '#c4231b', { w: 520, line: '#26231f', thick: 0.07 });
  text(c, 'STRONGER DYNAMITE', 712, 312, 100, '#26231f', { w: 560 });
  c.fillStyle = '#c4231b';
  c.fillRect(0, 400, W, 112);
  text(c, `Waiting on hill ${hill + 1}`, W / 2, 457, 98, '#fff4d6');
}
// Hill 10 and up: the leaderboard
function leaders(c, hill, prestige) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#141b3f');
  g.addColorStop(1, '#43306b');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) disc(c, '#f3e9ff', 600 + ((i * 397) % 424), (i * 151) % 260, 2 + (i % 3));
  // three hills like the steps of a winners' stand
  const top = (x, y, w, color, snow, s) => {
    fill(c, color, x - w, H, x - w * 0.3, y + 60, x, y, x + w * 0.34, y + 70, x + w, H);
    fill(
      c,
      snow,
      x - w * 0.3,
      y + 60,
      x,
      y,
      x + w * 0.34,
      y + 70,
      x + w * 0.12,
      y + 52,
      x,
      y + 78,
      x - w * 0.14,
      y + 50,
    );
    c.fillStyle = '#fff4d6';
    c.fillRect(x - 4, y - 96, 8, 100);
    fill(c, s === '1' ? '#ffc928' : '#e4532c', x + 4, y - 96, x + 92, y - 66, x + 4, y - 34);
    text(c, s, x + 28, y - 65, 50, '#141b3f');
  };
  top(610, 250, 170, '#4f6b8c', '#dfe9f2', '2');
  top(922, 292, 150, '#6b5a7e', '#dfe9f2', '3');
  top(782, 142, 210, '#7d8fb0', '#ffffff', '1');
  text(c, 'HOW HIGH', 36, 82, 138, '#ffc928', { align: 'left', w: 560 });
  text(c, 'IS YOUR HILL?', 36, 214, 118, '#fff4d6', { align: 'left', w: 500 });
  text(c, `You: ${prestige ? `prestige ${prestige}, ` : ''}hill ${hill}`, 38, 334, 90, '#8fe0ff', {
    align: 'left',
    w: 450,
  });
  c.fillStyle = '#ffc928';
  c.fillRect(0, 404, W, 108);
  text(c, 'See the leaderboard', W / 2, 459, 94, '#141b3f');
}

// From hill 10: starting again, stronger
function again(c, hill, prestige) {
  rays(c, 760, 250, 20, '#4a1766', '#5c2180');
  star(c, '#ffc928', 800, 232, 236, 5, 0.46, -Math.PI / 2);
  star(c, '#fff0b8', 800, 232, 176, 5, 0.46, -Math.PI / 2);
  text(c, String(prestige + 1), 800, 240, 170, '#4a1766', { w: 130 });
  for (const [x, y, r] of [
    [600, 60, 26],
    [985, 80, 32],
    [590, 372, 22],
    [980, 372, 24],
  ])
    star(c, '#ffe9a8', x, y, r, 4, 0.22, 0.4);
  text(c, 'PRESTIGE', 36, 92, 150, '#ffc928', { align: 'left', w: 560, line: '#26093a' });
  text(c, `${PRESTIGE.money}x MONEY`, 38, 232, 128, '#fff4d6', { align: 'left', w: 520, line: '#26093a' });
  text(c, 'for good, and you keep your skills', 40, 340, 66, '#e9c9ff', { align: 'left', w: 540 });
  c.fillStyle = '#ffc928';
  c.fillRect(0, 404, W, 108);
  text(c, hill > PRESTIGE.hill ? 'Ready when you are' : `Opens after hill ${PRESTIGE.hill}`, W / 2, 459, 94, '#4a1766');
}

// Which advert is on the left and on the right, and what the banner says
const ads = (hill, high) =>
  high < AIR.hill
    ? [airAd, tooBig]
    : high < NUKE.hill
      ? [pilots, nukeAd]
      : [hill > PRESTIGE.hill && hill % 2 ? dynamite : again, leaders];
function slogan(hill, high) {
  const next = high < AIR.hill ? AIR : high < NUKE.hill ? NUKE : null;
  if (!next && hill > PRESTIGE.hill) return hill % 2 ? 'CLIMB THE LEADERBOARD!' : 'PRESTIGE IS READY!';
  if (!next) return hill % 2 ? `PRESTIGE AFTER HILL ${PRESTIGE.hill}!` : 'CLIMB THE LEADERBOARD!';
  const name = next.name.toUpperCase();
  return next.hill - hill === 1 ? `NEXT HILL: ${name}!` : `${name} AT HILL ${next.hill}!`;
}
function banner(c, hill, high, w, h) {
  c.fillStyle = '#fff6dc';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#c4231b';
  c.fillRect(0, 0, w, 20);
  c.fillRect(0, h - 20, w, 20);
  text(c, slogan(hill, high), w / 2, h / 2, 196, '#b81c15', { w: w - 330 });
}

// ---------- the things in the world ----------
const BW = 17,
  BH = 8.5,
  CLOTH = 62, // length of the banner
  TALL = 7.75,
  FIRST = 20,
  EVERY = 75,
  SPEED = 21,
  FAR = 235; // the plane comes and goes this far from the middle

// The cloth has a front and a back, and the text reads the right way on both. It hangs behind the plane, at x < 0
function clothShape() {
  const n = 40,
    pos = [],
    uv = [],
    ix = [];
  for (const back of [0, 1])
    for (let i = 0; i <= n; i++)
      for (let j = 0; j < 3; j++) {
        const u = i === 0 && j === 1 ? 0.05 : i / n; // the tail end has a notch
        pos.push((u - 1) * CLOTH, (j / 2 - 0.5) * TALL, 0);
        uv.push(back ? 1 - u : u, j / 2);
        if (i === n || j === 2) continue;
        const a = back * (n + 1) * 3 + i * 3 + j,
          b = a + 3;
        if (back) ix.push(a, a + 1, b, b, a + 1, b + 1);
        else ix.push(a, b, a + 1, b, b + 1, a + 1);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  return g;
}

export class Signs {
  constructor(world) {
    this.r = world.r;
    this.hill = 0;
    this.t = 0; // moves the cloth and the propeller
    this.wait = FIRST;
    this.x = null; // where the plane is, null = not flying
    this.dir = -1;
    // low: m from the ground to the picture. The hill rises more on the right, so that one has longer legs
    const frame = (low) =>
      merged([
        ...[-6, 6].flatMap((x) => [
          [cyl(0.24, 0.3, low + BH, 8), 0x4c4038, x, (low + BH) / 2, -0.55],
          [box(0.2, Math.hypot(low, 4), 0.2), 0x4c4038, x, low / 2, -2.6, Math.atan2(4, low)],
        ]),
        [box(BW + 0.7, BH + 0.7, 0.3), 0x2b2521, 0, low + BH / 2, -0.2],
        [box(BW, BH, 0.1), 0xb39a78, 0, low + BH / 2, -0.38],
        [box(BW + 0.9, 0.14, 1.3), 0x7b6a57, 0, low - 0.55, 0.45],
        ...[-6.3, -2.1, 2.1, 6.3].flatMap((x) => [
          [box(0.09, 0.09, 1.7), 0x2b2521, x, low + BH + 0.72, 0.6, -0.2],
          [cyl(0.16, 0.42, 0.45, 8), 0xb3261e, x, low + BH + 0.78, 1.45, 0.5],
          [cyl(0.3, 0.3, 0.08, 8), 0xfff0b0, x, low + BH + 0.56, 1.34, 0.5],
        ]),
      ]);
    this.boards = [
      [-42, -5, 7],
      [36, -5, 11.2],
    ].map(([x, z, low]) => {
      const g = new THREE.Group(),
        f = new THREE.Mesh(frame(low), paint);
      f.castShadow = f.receiveShadow = true;
      const p = this.picture(W, H);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ map: p.tex }));
      m.material.toneMapped = false; // the lamps keep the picture bright on both sides of the hill
      m.position.y = low + BH / 2;
      g.add(f, m);
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(-4 - x, 37 - z); // to the place where the player starts
      world.scene.add(g);
      return p;
    });
    this.makePlane(world.scene);
  }
  picture(w, h) {
    const e = document.createElement('canvas');
    e.width = w;
    e.height = h;
    const tex = new THREE.CanvasTexture(e);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return { c: e.getContext('2d'), tex };
  }
  makePlane(scene) {
    const R = 0xc4231b,
      Y = 0xf2c230,
      D = 0x2b2521;
    // a fat old biplane, nose to +x
    const body = new THREE.Mesh(
      merged([
        [cyl(1.05, 1.15, 3, 12), R, 1.6, 0, 0, 0, 0, -Math.PI / 2],
        [cyl(1.15, 0.35, 6.4, 12), R, -3.1, 0, 0, 0, 0, -Math.PI / 2],
        [cyl(0.95, 1.12, 0.7, 12), D, 3.4, 0, 0, 0, 0, -Math.PI / 2],
        [box(2.1, 0.18, 13.5), Y, 1.4, 2.15, 0],
        [box(1.9, 0.18, 12), Y, 1, -0.75, 0],
        ...[-4.6, 4.6].flatMap((z) => [
          [box(0.14, 2.9, 0.14), D, 1.9, 0.7, z],
          [box(0.14, 2.9, 0.14), D, 0.6, 0.7, z],
        ]),
        ...[-0.7, 0.7].map((z) => [box(0.12, 1.4, 0.12), D, 1.5, 1.45, z]),
        [box(1.3, 0.14, 4.8), Y, -5.8, 0.25, 0],
        [box(1.5, 2, 0.16), Y, -5.9, 1.2, 0],
        [new THREE.SphereGeometry(0.42, 8, 6), 0x6b4323, -0.9, 1.35, 0],
        [box(1.4, 0.16, 0.3), 0xfff4d6, -1.9, 1.3, 0.1],
        ...[-1.2, 1.2].flatMap((z) => [
          [box(0.14, 1.4, 0.14), D, 1.9, -1.5, z * 0.8],
          [cyl(0.55, 0.55, 0.3, 10), D, 1.9, -2.1, z, Math.PI / 2],
        ]),
        [box(6, 0.05, 0.05), D, -9.2, 0, 0], // the rope
        [box(0.18, TALL + 0.3, 0.18), D, -12.2, 0, 0],
      ]),
      paint,
    );
    this.prop = new THREE.Mesh(
      merged([
        [box(0.12, 4, 0.34), 0x7b5230],
        [new THREE.SphereGeometry(0.3, 8, 6), Y, 0.1],
      ]),
      paint,
    );
    this.prop.position.x = 3.9;
    this.cloth = this.picture(2048, 256);
    const m = new THREE.MeshBasicMaterial({ map: this.cloth.tex, toneMapped: false });
    this.wave = { value: 0 };
    m.onBeforeCompile = (s) => {
      s.uniforms.wave = this.wave;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float wave; varying float lit;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
float far=min(1.,-position.x*.06), q=position.x*.26+wave*5.+position.y*.08;
transformed.z+=sin(q)*far*1.1; transformed.y+=sin(position.x*.11+wave*2.3)*far*.7; lit=.9+.1*cos(q)*far;`,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float lit;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=lit;');
    };
    const cloth = new THREE.Mesh(clothShape(), m);
    cloth.position.x = -12.3;
    this.plane = new THREE.Group();
    this.plane.add(body, this.prop, cloth);
    this.plane.visible = false;
    scene.add(this.plane);
  }
  draw({ hill, high, s: { prestige } }) {
    this.hill = hill;
    this.prestige = prestige;
    ads(hill, high).forEach((ad, i) => ad(this.boards[i].c, hill, prestige));
    banner(this.cloth.c, hill, high, 2048, 256);
    for (const p of [...this.boards, this.cloth]) {
      p.tex.needsUpdate = true;
      this.r.initTexture(p.tex); // now, so the game does not stop for it when the plane comes
    }
  }
  update(dt, sim) {
    if (sim.hill !== this.hill || sim.s.prestige !== this.prestige) this.draw(sim);
    if (!dt) return;
    if ((this.wait -= dt) <= 0) {
      this.wait += EVERY;
      this.dir = -this.dir; // it comes from the other side every time
      this.x = -FAR;
      this.plane.rotation.y = this.dir > 0 ? 0 : Math.PI;
      this.plane.visible = true;
    }
    if (this.x === null) return;
    this.t += dt;
    this.x += SPEED * dt;
    if (this.x > FAR + CLOTH) {
      this.x = null;
      this.plane.visible = false;
      return;
    }
    const q = this.x / FAR;
    this.plane.position.set(this.x * this.dir, 47 + q * q * 8 + Math.sin(this.t * 0.9) * 0.8, -45);
    this.plane.rotation.x = Math.sin(this.t * 1.1) * 0.05;
    this.prop.rotation.x = this.t * 31;
    this.wave.value = this.t;
  }
}
