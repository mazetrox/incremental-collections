// What the game remembers about the player, and the achievements that come from it. No other game has these, see CLAUDE.md.
// No drawing here, so that tools/virus-checks.mjs can try it. An ordinary script, because this page is not built from parts

// g is `games` below. of: how many are needed, has: how many there are now
const GOALS = [
  { name: 'Patient Zero', how: 'Finish your first game', of: 1, has: (g) => g.played },
  { name: 'Flu Season', how: 'Finish 10 games', of: 10, has: (g) => g.played },
  { name: 'Working from Home', how: 'Finish 25 games', of: 25, has: (g) => g.played },
  { name: 'Pandemic', how: 'Finish 100 games', of: 100, has: (g) => g.played },
  { name: 'The New Normal', how: 'Finish 250 games', of: 250, has: (g) => g.played },
  { hard: true, name: 'First Vaccine', how: 'Beat Hard', of: 1, has: (g) => g.hard },
  { hard: true, name: 'Booster Dose', how: 'Beat Hard 5 times', of: 5, has: (g) => g.hard },
  { hard: true, name: 'Herd Immunity', how: 'Beat Hard 3 times in a row', of: 3, has: (g) => g.best },
  { hard: true, name: 'Travel Ban Lifted', how: 'Beat Hard on all 6 battlefields', of: 6, has: (g) => g.maps.length },
  { hard: true, name: 'A Call from Stockholm', how: 'Beat Hard 5 times in a row', of: 5, has: (g) => g.best },
];

const games = {
  played: 0, // to the end, in every mode. The leaderboard ranks this
  hard: 0, // wins against Hard
  maps: [], // the names of the battlefields where Hard was beaten
  run: 0, // wins in a row against Hard now
  best: 0, // and the most ever. Only `run` can go down, so an achievement is never lost
  held: null, // the row before this game, while it is not finished

  load() {
    try {
      const s = JSON.parse(localStorage.getItem('virus-wars'));
      if (!s || typeof s !== 'object') return;
      this.run = s.run || 0;
      this.best = s.best || 0;
      // older saves have only the wins in a row, so at least that many games were played and won
      this.played = s.played ?? this.best;
      this.hard = s.hard ?? this.best;
      this.maps = s.maps || [];
    } catch {
      /* a new player */
    }
  },
  save() {
    const { run, best, played, hard, maps } = this;
    try {
      localStorage.setItem('virus-wars', JSON.stringify({ run, best, played, hard, maps }));
    } catch {
      /* storage may be blocked */
    }
  },
  done() {
    return GOALS.filter((goal) => goal.has(this) >= goal.of);
  },

  // a new board: the game before it is over, finished or not
  fresh() {
    this.held = null;
  },
  // the first move against Hard: leaving the game unfinished counts as a loss
  start(mode) {
    if (mode !== 'ai-hard' || this.held !== null) return;
    this.load(); // it may be open in another tab too
    this.held = this.run;
    this.run = 0;
    this.save();
  },
  // a game was played to the end. Gives the new achievements
  end(mode, won, map) {
    this.load();
    const before = this.done();
    this.played++;
    if (mode === 'ai-hard') {
      this.run = won ? (this.held || 0) + 1 : 0;
      this.best = Math.max(this.best, this.run);
      if (won) {
        this.hard++;
        if (!this.maps.includes(map)) this.maps.push(map);
      }
    }
    this.held = null;
    this.save();
    return this.done().filter((goal) => !before.includes(goal));
  },
};
games.load();
