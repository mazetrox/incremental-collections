// The achievements, and which hero each of them unlocks. The Farmer is there from the start.
export const GOALS = {
  time: { hero: 'bow', name: 'Still standing', how: 'Last 3 minutes in one round.' },
  hold: {
    hero: 'daggers',
    name: 'Stand your ground',
    how: 'Stay in the golden circle for 10 seconds without getting hit.',
  },
  // a secret: the player only gets the hint until it is done
  pot: {
    hero: 'staff',
    name: 'Pot of gold',
    how: 'Find the pot of gold at the end of the rainbow.',
    hint: 'A secret. Keep an eye on the sky.',
  },
  // "secret": the menus show neither the achievement nor the hero before it is done
  grass: {
    hero: 'plant',
    name: 'Green thumb',
    how: 'Stand still on the strange grass at the edge of the farm.',
    secret: true,
  },
};
export const LONG = 180; // seconds for the first one
export const isOpen = (hero, done) => !Object.keys(GOALS).some((k) => GOALS[k].hero === hero && !done.includes(k));
// what a save has. Everybody began with only the Farmer in 0.10, so older saves without this number do not count
export const SINCE = 10;
export const readDone = (v, since) =>
  Object.keys(GOALS).filter((k) => since === SINCE && Array.isArray(v) && v.includes(k));
