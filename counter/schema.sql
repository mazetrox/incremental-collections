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
