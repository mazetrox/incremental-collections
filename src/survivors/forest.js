// The big map: farm fields in the west, a forest in the east. Everything here is in tiles, except in the list of solids
export const forest = (TILE, gap, rng) => {
  const w = 170 * TILE,
    h = 120 * TILE,
    area = { l: 26, r: w - 26, t: 84, b: h - 34 },
    start = { x: 80.5 * TILE, y: 57.5 * TILE },
    // the farm house: everybody can walk in through the door in the south. The walls are one tile thick
    box = (l, t, r, b, more) => ({
      x: ((l + r) / 2) * TILE,
      y: ((t + b) / 2) * TILE,
      w: (r - l) * TILE,
      h: (b - t) * TILE,
      ...more,
    }),
    house = box(74, 45, 87, 54),
    garden = box(68.5, 41.5, 96.5, 67.5),
    pond = { kind: 'pond', x: 72.6 * TILE, y: 63 * TILE, r: 29 },
    // the river comes from the north. It is straight for a moment where the bridges are
    turns = [
      [0, 124],
      [28, 121],
      [58.5, 137],
      [93, 120],
      [120, 128],
    ],
    mid = (y) => {
      const i =
          Math.max(
            1,
            turns.findIndex(([q]) => y / TILE < q),
          ) - 1,
        [a, from] = turns[i],
        [b, to] = turns[i + 1],
        k = Math.max(0, Math.min(1, (y / TILE - a) / (b - a)));
      return (from + (to - from) * k * k * (3 - 2 * k)) * TILE;
    },
    river = {
      mid,
      half: 32,
      bridges: turns.slice(1, 4).map(([y, x]) => ({ x: x * TILE, y: y * TILE, h: 4 * TILE })),
    },
    fields = [
      { x: 6, y: 10, w: 15, h: 9, crop: 'corn' },
      { x: 29, y: 9, w: 14, h: 8, crop: 'cabbage' },
      { x: 52, y: 11, w: 15, h: 8, crop: 'tomato' },
      { x: 9, y: 28, w: 14, h: 9, crop: 'tomato' },
      { x: 33, y: 27, w: 16, h: 9, crop: 'corn' },
      { x: 58, y: 30, w: 13, h: 8, crop: 'cabbage' },
      { x: 5, y: 48, w: 15, h: 10, crop: 'cabbage' },
      { x: 29, y: 47, w: 14, h: 9, crop: 'tomato' },
      { x: 52, y: 50, w: 14, h: 8, crop: 'corn' },
      { x: 10, y: 69, w: 14, h: 9, crop: 'corn' },
      { x: 34, y: 67, w: 15, h: 9, crop: 'cabbage' },
      { x: 58, y: 70, w: 14, h: 8, crop: 'tomato' },
      { x: 6, y: 89, w: 15, h: 10, crop: 'tomato' },
      { x: 31, y: 87, w: 14, h: 9, crop: 'corn' },
      { x: 55, y: 90, w: 15, h: 9, crop: 'cabbage' },
      { x: 20, y: 105, w: 14, h: 8, crop: 'cabbage' },
      { x: 44, y: 105, w: 14, h: 8, crop: 'tomato' },
    ],
    // open places between the trees
    glades = [
      [104, 26, 9],
      [140, 22, 10],
      [120, 52, 10],
      [153, 56, 9],
      [106, 84, 9],
      [136, 90, 11],
      [156, 104, 8],
    ].map(([x, y, r]) => ({ x: x * TILE, y: y * TILE, r: r * TILE })),
    put = (kind, r, all) => all.map(([x, y]) => ({ kind, x: x * TILE, y: y * TILE, r })),
    // where the forest begins: a wavy line
    edge = (y) =>
      (90 + Math.sin(y / 130) * 5 + Math.sin(y / 47) * 2 + 8 * Math.exp(-(((y / TILE - 55) / 14) ** 2))) * TILE,
    solids = [
      ...put('scarecrow', 6, [
        [13.5, 14],
        [41, 31],
        [59, 54],
        [12.5, 53],
        [65, 74],
        [38, 91],
      ]),
      ...put('torch', 4, [
        [76.3, 55.2],
        [84.7, 55.2],
        [77.5, 66.5],
        [83.5, 66.5],
        ...river.bridges.flatMap((b) => [
          [b.x / TILE - 4, b.y / TILE - 2.8],
          [b.x / TILE + 4, b.y / TILE - 2.8],
        ]),
        ...glades.flatMap((g) => [
          [g.x / TILE - 3, g.y / TILE],
          [g.x / TILE + 3, g.y / TILE],
        ]),
      ]),
      ...[
        [25.5, 23],
        [50, 42],
        [24, 63],
        [49, 82],
        [76, 101],
        [112, 40],
      ].map(([x, y]) => ({ kind: 'shed', x: x * TILE, y: y * TILE, w: 66, h: 28, stops: true })),
    ],
    // the house and what is in it, and the garden
    home = [
      box(74, 45, 87, 46, { kind: 'wall', stops: true }),
      box(74, 46, 75, 54, { kind: 'wall', stops: true }),
      box(86, 46, 87, 54, { kind: 'wall', stops: true }),
      box(75, 53, 79, 54, { kind: 'wall', stops: true }),
      box(82, 53, 86, 54, { kind: 'wall', stops: true }),
      box(75, 46, 76.6, 48.1, { kind: 'bed' }),
      box(79.2, 46, 81.8, 46.7, { kind: 'fire' }),
      box(83.6, 46, 86, 46.6, { kind: 'shelf' }),
      box(83.4, 49.4, 85.1, 50.6, { kind: 'table' }),
      box(69.8, 48.8, 72.2, 50.1, { kind: 'mill', stops: true }),
      box(88.2, 61, 90.8, 61.5, { kind: 'swing' }),
      pond,
      ...put('apple', 8, [
        [89.6, 46.5],
        [93.6, 47.8],
        [90.4, 51.6],
        [94.2, 53.2],
      ]).map((s) => ({ ...s, stops: true })),
      ...put('berry', 9, [
        [87.4, 65],
        [90, 65],
        [92.6, 65],
        [71.5, 56.5],
        [74, 56.5],
      ]).map((s, i) => ({ ...s, look: i % 2, stops: true })),
      // the fence has wide openings on every side
      ...[
        [68.5, 41.5, 74.5, 41.9],
        [89.5, 41.5, 96.5, 41.9],
        [68.5, 67.1, 75.5, 67.5],
        [85.5, 67.1, 96.5, 67.5],
        [68.5, 41.9, 68.9, 47],
        [68.5, 60, 68.9, 67.1],
        [96.1, 41.9, 96.5, 47],
        [96.1, 61, 96.5, 67.1],
      ].map((q) => box(...q, { kind: 'picket' })),
    ],
    r = rng(11),
    left = { farmtree: 34, tree: 420, bush: 110 };
  for (let i = 0; i < 40000 && left.farmtree + left.tree + left.bush; i++) {
    const x = Math.round(area.l + 45 + r() * (area.r - area.l - 90)),
      y = Math.round(area.t + 50 + r() * (area.b - area.t - 95)),
      deep = x > edge(y),
      what = r() < 0.3 ? 'bush' : deep ? 'tree' : 'farmtree',
      size = what === 'bush' ? 10 : 8;
    if (!left[what]) continue;
    if (gap(garden, x, y) < 26 || Math.abs(x - mid(y)) < river.half + 40) continue;
    if (what !== 'bush' && glades.some((g) => Math.hypot(x - g.x, y - g.y) < g.r)) continue;
    if (
      fields.some(
        (q) => gap({ x: (q.x + q.w / 2) * TILE, y: (q.y + q.h / 2) * TILE, w: q.w * TILE, h: q.h * TILE }, x, y) < 14,
      )
    )
      continue;
    // everybody has to fit through, bosses too
    if (solids.some((s) => gap(s, x, y) < size + (s.w ? 50 : 36))) continue;
    solids.push({
      kind: what === 'bush' ? 'bush' : 'tree',
      x,
      y,
      r: size,
      look: Math.floor(r() * 3),
      stops: true,
    });
    left[what]--;
  }
  solids.push(...home);
  // the water, in thin slices. "end": here a bridge begins, and that side is dry
  for (let y = 4 * TILE; y < h - TILE; y += 8) {
    const at = (q) => river.bridges.some((b) => Math.abs(q + 4 - b.y) < b.h / 2);
    if (at(y)) continue;
    solids.push({
      kind: 'river',
      x: Math.round(mid(y + 4)),
      y: y + 4,
      w: river.half * 2,
      h: 8,
      end: at(y + 8) ? 1 : at(y - 8) ? -1 : 0,
    });
  }
  return {
    name: 'Big forest',
    about: 'A farm house, a garden and a river. Not every bush is a bush, and trolls live here.',
    w,
    h,
    area,
    start,
    fields,
    glades,
    edge,
    house,
    garden,
    pond,
    river,
    // these have no walls of their own
    decor: [
      { kind: 'house', x: house.x, y: house.y + house.h / 2 },
      ...river.bridges.flatMap((b) => [
        { kind: 'rail', x: b.x, y: b.y - b.h / 2 + 2 },
        { kind: 'rail', x: b.x, y: b.y + b.h / 2 + 1 },
      ]),
    ],
    paths: true, // the goblins need to look for a way
    solids,
    bushes: 60, // so many of the bushes are not bushes
    wave: (n) => ({ red: Math.floor(n / 2), purple: Math.floor((n - 1) / 4), troll: 1 + Math.floor((n - 1) / 3) }),
  };
};
