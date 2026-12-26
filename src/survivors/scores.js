// The player's own best rounds, longest first.
export const MOST = 10;
const FIELDS = ['time', 'kills', 'lv', 'beaten'];
const good = (q) => FIELDS.every((k) => Number.isFinite(q?.[k]) && q[k] >= 0);
const order = (a, b) => b.time - a.time || b.kills - a.kills;
export const readRounds = (v) => (Array.isArray(v) ? v.filter(good).sort(order).slice(0, MOST) : []);
// puts a round into the list and says its place, or 0 when it is not good enough
export function addRound(list, round) {
  list.push(round);
  list.sort(order);
  list.length = Math.min(list.length, MOST);
  return list.indexOf(round) + 1;
}
