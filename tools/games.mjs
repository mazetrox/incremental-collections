// Finds the games made from src/starter. Each has a game.json in its folder.
import fs from 'node:fs';

// What a game can be, for the filter on the start page. game.json has "types" (one or more) and "view" (one).
// Add a word here if none of these fits.
export const TYPES = ['Incremental', 'Idle', 'Roguelike', 'Action', 'Builder', 'Strategy'];
export const VIEWS = ['2D', '2.5D', '3D'];

export function newGames() {
  return fs
    .readdirSync('src', { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(`src/${d.name}/game.json`))
    .map((d) => ({ ...JSON.parse(fs.readFileSync(`src/${d.name}/game.json`, 'utf8')), folder: `src/${d.name}/` }));
}
