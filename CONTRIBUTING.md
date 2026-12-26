# How we work on the games together

## First time

1. Install [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 24 or newer.
2. Get the project:

   ```
   git clone https://github.com/mazetrox/incremental-collections.git
   cd incremental-collections
   npm install
   ```

3. Start it with `npm start` and open http://localhost:5178. It builds again each time you save a file, so just refresh the page.

## Every change, step by step

1. **Pick a ticket** from the [ticket list](https://mazetrox.github.io/incremental-collections/tickets.html). On GitHub, assign it to yourself and add the `in progress` label. If someone else has it, pick another one.
2. **Get the newest version and make your own branch:**

   ```
   git switch main
   git pull
   git switch -c lapio-new-tool
   ```

3. **Make the change** and try it in the browser.
4. **Tidy and check:**

   ```
   npm run format
   npm test
   ```

5. **Send it:**

   ```
   git add -A
   git commit -m "Lapio: add a new tool"
   git push -u origin HEAD
   ```

6. **Open a pull request** on GitHub. Write `Fixes #12` in the text and ticket 12 closes by itself when the change goes in.
7. When the check is green, press **Squash and merge**. The live site updates by itself in a minute or two.

Nobody can push straight to `main`.

## Make a new game

In Claude Code, open this folder and type `/new-game`. Claude asks what the game is and which parts use the general settings: audio, buttons, skills, graphics, saving and menus. Then it builds from the starter game.

Without Claude:

```
npm run new-game -- my-game "My Game" "#5fd0b5"
```

This copies `src/starter/` to `src/my-game/`. The game is then at http://localhost:5178/my-game.html and on the start page.

## Who edits what

Try to work on different games at the same time.

| Game                  | Files                                                                                     |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Nyrkki                | `src/giant/`                                                                              |
| Lapio                 | `src/main.js`, `src/sim.js`, `src/world.js`, `src/ui.js`, `src/audio.js`, `src/page.html` |
| Kite-kuningas         | `src/kite/`                                                                               |
| Kirves                | `src/axe/`                                                                                |
| Jone's Survivors      | `src/survivors/`                                                                          |
| Seinäliukuja          | `src/liuku/`                                                                              |
| The Caves             | `caves/`                                                                                  |
| Virus Wars            | `virus/index.html`                                                                        |
| Start page            | `src/home/`                                                                               |
| Visitors and scores   | `counter/`                                                                                |
| Ticket list           | `tickets.html`                                                                            |
| Starter for new games | `src/starter/`                                                                            |

**Shared files.** Tell the other person before you change these, and test every game that uses them:

- `src/binds.js`, `src/music.js`, `src/volume.js`, `src/graphics.js` and `src/touch.js` are used by several games.
- `src/shared/` is used by every game made with `/new-game`.
- `src/shared/leaderboard.js`, `ranks.js` and `names.js` are used by every game but Jone's Survivors, and by the start page and `counter/`.
- `src/world.js` and `src/sim.js` belong to Lapio, but Nyrkki uses a few parts of them.

## So we do not clash

- Two people can edit the same file. Git joins the changes, and only stops if both changed the same lines.
- Make small changes and send them often. A branch that lives for a week will clash.
- Run `npm run format` before you send. Then we both have the same style, and Git sees only real changes.
- `dist/` is built from the source. Never edit it, and never add it to Git.

## If Git says there is a conflict

Your work is not lost.

1. Get the newest `main` into your branch:

   ```
   git fetch
   git merge origin/main
   ```

2. Open the files it names. The part between `<<<<<<<` and `=======` is yours, and the part between `=======` and `>>>>>>>` came from `main`. Keep what is right, and delete the marks.
3. Run `npm test`, try the game, and then:

   ```
   git add -A
   git commit -m "Merge main"
   git push
   ```

Too messy? `git merge --abort` takes you back to where you were.

## Our rules

- Player skills stay between runs, maps and levels. Never reset them.
- Raise the game's version when you change it: `version` in `game.json`, or `VERSION` in the older games.
- Do not break old saves.
- Every game has its own achievements and its own leaderboard. Never copy them from another game.
- The big leaderboard on the start page shows every game and who is winning it.
- The project is public. Never add passwords or private things.
