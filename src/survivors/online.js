// The leaderboard for everybody. The scores are in a Firebase database; firestore.rules says what it accepts.
// These settings are not secret: every browser that plays the game needs them.
const PROJECT = 'survivors-7574e',
  WEB = 'AIzaSyA-8V0kPZZhk5BCVMmplSTIrluEII4TrH8',
  DOCS = `projects/${PROJECT}/databases/(default)/documents`,
  // every version of the game has its own list, so the leaderboard starts empty after an update
  board = (version) => `${DOCS}/boards/${version}`;
export { WEB, DOCS };
export const PLACES = 100,
  LIMIT = 150, // a player can be in the database more than once, so ask for some more
  SHORT = 10; // rounds shorter than this are not sent
// a name as it is shown: no odd characters, at most 16 letters
export const clean = (name) =>
  [
    ...String(name ?? '')
      .replace(/[<>&\p{C}]/gu, '')
      .replace(/\s+/g, ' ')
      .trim(),
  ]
    .slice(0, 16)
    .join('')
    .slice(0, 16)
    .trim();
// the same sums as in firestore.rules
export const possible = ({ time, kills, lv, beaten }) =>
  time >= SHORT &&
  time <= 7200 &&
  kills <= 40 + 1.4 * time + 0.13 * time * time &&
  beaten <= kills &&
  beaten * 7200 <= time * (time + 60) &&
  // the last part is for the free levels from the golden circle, at most one every 70 seconds
  (lv - 1) * (6 + 5 * lv) <= 2 * (kills + 12 * beaten + 0.4 * time) + (time / 35) * (3 + 5 * lv);
export async function ask(what, body) {
  const r = await fetch(`https://firestore.googleapis.com/v1/${what}?key=${WEB}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
  });
  if (!r.ok) throw new Error('leaderboard ' + r.status);
  return r.json();
}
const WHOLE = ['kills', 'lv', 'beaten'],
  TEXT = ['name', 'who', 'player'];
export function send(round, version) {
  const fields = { time: { doubleValue: round.time } };
  for (const k of WHOLE) fields[k] = { integerValue: String(round[k]) };
  for (const k of TEXT) fields[k] = { stringValue: round[k] };
  return ask(`${DOCS}:commit`, {
    writes: [
      {
        update: { name: `${board(version)}/scores/${crypto.randomUUID()}`, fields },
        currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
      },
    ],
  });
}
// the best round of every player, longest first
export function best(rows) {
  const seen = new Set();
  return rows
    .filter((q) => q.name && [q.time, q.kills, q.lv, q.beaten].every(Number.isFinite))
    .sort((a, b) => b.time - a.time || b.kills - a.kills)
    .filter((q) => !seen.has(q.player) && seen.add(q.player))
    .slice(0, PLACES);
}
export async function top(version) {
  const list = await ask(`${board(version)}:runQuery`, {
    structuredQuery: {
      from: [{ collectionId: 'scores' }],
      orderBy: [{ field: { fieldPath: 'time' }, direction: 'DESCENDING' }],
      limit: LIMIT,
    },
  });
  return best(
    list
      .filter((q) => q.document)
      .map(({ document: { fields: f = {} } }) => {
        const row = { time: Number(f.time?.doubleValue ?? f.time?.integerValue) };
        for (const k of WHOLE) row[k] = Number(f[k]?.integerValue);
        for (const k of TEXT) row[k] = f[k]?.stringValue ?? '';
        row.name = clean(row.name);
        return row;
      }),
  );
}
