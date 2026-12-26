// Finds the games made from src/starter. Each has a game.json in its folder.
import fs from 'node:fs';

export function newGames() {
  return fs
    .readdirSync('src', { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(`src/${d.name}/game.json`))
    .map((d) => ({ ...JSON.parse(fs.readFileSync(`src/${d.name}/game.json`, 'utf8')), folder: `src/${d.name}/` }));
}
