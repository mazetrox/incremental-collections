// The map: streets, alleys and buildings. Every building is a straight box that stands on the ground,
// and every side of it can be used for sliding. Drawing is in look-city.js.
export const BLOCK = 30,
  STREET = 16,
  ALLEY = 7,
  BLOCKS = 5,
  PITCH = BLOCK + STREET,
  EDGE = (BLOCKS * PITCH + STREET) / 2, // from the middle to the wall around the city
  CELL = 2;

// { size, boxes, near(x, z), free, n }
// a box: { x, z, w, d, h, kind, seed }. x, z: the middle. w: size along x, d: along z. seed: 0 to 1, for the looks
// kind: tower, low (a roof one can reach), sign (a big billboard standing in a square), edge (around the city)
// or block (stands out from the wall around the city, so a slide there needs a jump). Blocks cannot be used for sliding
export function buildCity(rand) {
  const boxes = [],
    put = (kind, x, z, w, d, h) => boxes.push({ kind, x, z, w, d, h, seed: rand() }),
    between = (a, b) => a + rand() * (b - a),
    house = (x, z, w, d) =>
      rand() < 0.4 ? put('low', x, z, w, d, between(7, 13)) : put('tower', x, z, w, d, between(26, 80));
  const mid = (BLOCKS - 1) / 2;
  // two more squares besides the one in the middle where the player starts
  const squares = new Set([mid * BLOCKS + mid]);
  for (let c = Math.floor(rand() * BLOCKS * BLOCKS); squares.size < 3; c = (c + 7) % BLOCKS ** 2) squares.add(c);
  for (let j = 0; j < BLOCKS; j++)
    for (let i = 0; i < BLOCKS; i++) {
      const x = (i - mid) * PITCH,
        z = (j - mid) * PITCH,
        half = (BLOCK - ALLEY) / 2,
        off = (half + ALLEY) / 2;
      if (squares.has(j * BLOCKS + i)) {
        // billboards along the sides of the square, with room to run between them
        put('sign', x - 11, z - 4, 1.4, 16, 11);
        put('sign', x + 11, z + 4, 1.4, 16, 11);
        put('sign', x, z - 13, 14, 1.4, 13);
        continue;
      }
      const r = rand();
      if (r < 0.2) put('tower', x, z, BLOCK, BLOCK, between(40, 90));
      else if (r < 0.45) for (const s of [-1, 1]) house(x + s * off, z, half, BLOCK);
      else if (r < 0.7) for (const s of [-1, 1]) house(x, z + s * off, BLOCK, half);
      else for (const s of [-1, 1]) for (const t of [-1, 1]) house(x + s * off, z + t * off, half, half);
    }
  // the towers around the city
  for (let i = 0; i < 6; i++) {
    const w = (2 * EDGE) / 6,
      at = -EDGE + w * (i + 0.5);
    for (const s of [-1, 1]) {
      put('edge', at, s * (EDGE + 10), w, 20, between(45, 100));
      put('edge', s * (EDGE + 10), at, 20, w, between(45, 100));
    }
  }
  // the blocks on them: each one too high for one jump, and two jumps get over the low ones
  for (const s of [-1, 1])
    for (const side of [0, 1])
      for (let at = -EDGE + between(18, 34); at < EDGE - 14; at += between(26, 44)) {
        const h = rand() < 0.4 ? between(4.2, 4.7) : between(6, 16);
        if (side) put('block', s * (EDGE - 1.3), at, 2.6, 3, h);
        else put('block', at, s * (EDGE - 1.3), 3, 2.6, h);
      }

  // which cells one can walk on, and which buildings are close to each cell
  const n = Math.ceil((2 * EDGE) / CELL),
    free = new Uint8Array(n * n).fill(1),
    lists = Array.from({ length: n * n }, () => []);
  const cell = (v) => Math.min(n - 1, Math.max(0, Math.floor((v + EDGE) / CELL)));
  for (const b of boxes) {
    for (let j = cell(b.z - b.d / 2 - 2); j <= cell(b.z + b.d / 2 + 2); j++)
      for (let i = cell(b.x - b.w / 2 - 2); i <= cell(b.x + b.w / 2 + 2); i++) {
        lists[j * n + i].push(b);
        const x = -EDGE + (i + 0.5) * CELL,
          z = -EDGE + (j + 0.5) * CELL;
        if (Math.abs(x - b.x) < b.w / 2 + 0.6 && Math.abs(z - b.z) < b.d / 2 + 0.6) free[j * n + i] = 0;
      }
  }
  return { size: 2 * EDGE, boxes, free, n, near: (x, z) => lists[cell(z) * n + cell(x)] };
}

// is this place inside a building? r: how much room to leave. y: how high, or the ground
export function inside(city, x, z, r = 0, y = 0) {
  for (const b of city.near(x, z))
    if (y < b.h && Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r) return true;
  return false;
}
// the highest thing under this place that is not above `under`
export function floorAt(city, x, z, under, r = 0) {
  let top = 0;
  for (const b of city.near(x, z))
    if (b.h > top && b.h <= under && Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r) top = b.h;
  return top;
}
// can one see from a to b, with no building between?
export function sees(city, ax, ay, az, bx, by, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / 0.6);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (inside(city, ax + (bx - ax) * t, az + (bz - az) * t, 0, ay + (by - ay) * t)) return false;
  }
  return true;
}
