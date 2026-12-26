---
name: new-game
description: Start a new game in this collection. Use when someone wants to make, add or plan a new game here. Asks which parts use the shared code (audio, buttons, perks, graphics, saving, menus) and which are made by hand, then builds from the starter game.
---

# Make a new game

Ask first, build after. Write no game code before step 3 is done.

## 1. The idea

Find out these things. Skip what the person has already told you, and ask the rest in one short message:

- What does the player do, and what grows?
- The name of the game
- What its leaderboard ranks. It is only for this game, so suggest two or three things that fit it, such as the longest time or the highest level

Then these two **must** be asked with the question tool, both in one go. Skip one only if the person has already said it. Never guess them:

1. **"What type of game is it?"** (more than one can be picked): Incremental, Idle, Roguelike, Action. Say in the question that Builder, Strategy or something else can be written under Other.
2. **"2D, 2.5D or 3D?"**
   - 2D: flat, like Kirves
   - 2.5D: 3D graphics seen from above or the side, like Kite-kuningas
   - 3D: the player moves and looks around in a 3D world, like Nyrkki

Achievements are unique too. Suggest five to ten that only make sense in this game, and never copy them from another one.

Let the type steer the rest of the plan. Idle: it keeps earning while the player is away. Roguelike: every run is different, but picked skills still stay for good. A type that is not in `TYPES` in `tools/games.mjs` is added there.

If the idea is thin, suggest two or three different directions and let them pick.

## 2. General or manual

Use the question tool (AskUserQuestion). First ask one question:

**"Use the general settings for everything?"**

- **General for everything (Recommended)**: same volume, buttons, skills, saving and menus as the starter game
- **Choose part by part**

If they choose part by part, ask about each part below, with General first and marked as recommended. The tool takes at most four questions at a time, so ask in two rounds. Leave out graphics for a game without three.js and set it to `none`.

| Part       | General                                                              | Manual                                                        |
| ---------- | -------------------------------------------------------------------- | ------------------------------------------------------------- |
| `audio`    | General, Gameplay and Background music sliders, and the shared music | Its own sound settings                                        |
| `buttons`  | Button settings where 1, 2, 3 always work                            | Its own controls                                              |
| `perks`    | Pick one of three, with levels                                       | Its own system, such as a skill tree. `none` is also possible |
| `graphics` | Low, Medium, High, and it drops to Low by itself when slow           | Its own settings                                              |
| `saving`   | Saves by itself, with export and import                              | Its own save                                                  |
| `menus`    | The shared start, pause and settings screens                         | Its own screens and `page.html`                               |

For each part they want manual, ask how it should work. Their answer goes into `game.json`.

These hold for manual parts too, so do not ask about them: skills are never reset, old saves keep working, there is a way to turn the sound down, and the game works on a phone.

## 3. Show the plan

In a few lines: the idea, what the first version has, the choices, the achievements, and what the leaderboard ranks. Keep the first version small enough to try soon. Wait for a yes.

## 4. Make it

1. `git switch main`, `git pull`, `git switch -c <folder>`
2. `npm run new-game -- <folder> "<Name>" "#colour"` copies the starter and adds the game to the ticket lists. Pick a colour that no other game uses. The folder name can never change after release, because saves use it.
3. In `src/<folder>/game.json` write `about`, `types`, `view`, `choices`, and under `manual` one line for each manual part: how it works and why. Example: `"manual": { "perks": "A skill tree, because the order of skills is the whole game" }`
4. Add the game to `src/shared/ranks.js`: what its leaderboard ranks, and what is possible. `best` in `main.js` gives the record. `npm test` fails until the line is there. The score server needs no update for a new game
5. Write the rules in `core.js`, then `main.js`, then `checks.js`. Replace the crystals of the starter completely. The new game should have its own look, sounds and skills, not a recoloured starter.

What the checks need from `core.js`:

- `FRESH`: everything that is saved, with its starting value
- `Game`: `new Game(saved)`, `save()`, and `nextRun()` for the next run, map or level
- With general perks: `game.perks`, a `Perks` from `src/shared/perks.js`

For a 3D game use three.js in `main.js`, and give `menus()` a `graphics: { renderer, sun, scene, size }`. `src/graphics.js` tells what they are.

If a part is manual, leave its shared code out of the game. `menus()` hides the settings of a manual part by itself, and `extra(el)` is the place for the game's own settings.

Skill cards stop the game. In a fast game `livePicks: true` in the options of `menus()` keeps it going: the cards come to the bottom of the screen, and 1, 2 and 3 choose.

## 5. Try it

1. `npm run format` and `npm test`. Fix what fails. Never change a check just to make it pass.
2. `npm start`, and play it in the browser: start, pause, settings, pick a skill, reload the page and see that everything is still there.
3. Try it on a pretend phone: add the game to `TESTS` in `tools/phone.mjs`, run `node tools/phone.mjs <folder>` and then with `up` at the end, and look at the pictures. With `walks: true` the shared menus bring a stick and a button for each action. A game with its own menus uses `src/touch.js` itself.
4. Save a picture of the game as `src/<folder>/picture.jpg`, about 1000 x 560 and under 200 KB, for the start page.
5. Add the game to the "Who edits what" table in `CONTRIBUTING.md`.
6. Tell the person it is ready to try, and what is not in it yet. Push only when they ask.
