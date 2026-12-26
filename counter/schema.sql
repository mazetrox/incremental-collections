CREATE TABLE IF NOT EXISTS visitors (n INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE);

-- who has opened which game, once each
CREATE TABLE IF NOT EXISTS plays (game TEXT NOT NULL, id TEXT NOT NULL, PRIMARY KEY (game, id)) WITHOUT ROWID;

-- how many that makes for each game, so that nobody has to count all the rows for every visit
CREATE TABLE IF NOT EXISTS players (game TEXT PRIMARY KEY, n INTEGER NOT NULL);

CREATE TRIGGER IF NOT EXISTS count_player AFTER INSERT ON plays
BEGIN
  INSERT OR IGNORE INTO players (game, n) VALUES (NEW.game, 0);
  UPDATE players SET n = n + 1 WHERE game = NEW.game;
END;

-- the best score of every player in every game. player and home are scrambled, extra is saved so that bigger is always better
CREATE TABLE IF NOT EXISTS scores (
  game TEXT NOT NULL,
  player TEXT NOT NULL,
  home TEXT NOT NULL,
  name TEXT NOT NULL,
  main REAL NOT NULL,
  extra REAL NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (game, player)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS best_scores ON scores (game, main DESC, extra DESC, at);
CREATE INDEX IF NOT EXISTS scores_of_player ON scores (player);
CREATE INDEX IF NOT EXISTS scores_of_home ON scores (game, home);
