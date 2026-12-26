# Visitor counter and leaderboards

GitHub Pages only serves files, so it cannot see or count visitors. This small program on Cloudflare (free) does it.

It counts each IP address once, and once for each game it opens. The start page shows the visitors. The players of each game are only counted, not shown. It saves a scrambled form of the address, never the address itself.

While `url` in `address.json` is empty, the site asks nobody and shows no counter.

## Leaderboards

It also keeps the best score of every player in each game, except in Jone's Survivors, which has its own list. With a score it saves the nickname, a scrambled form of a random secret from the player's browser, and a scrambled form of the address that cannot be matched with the visitors. One home can have 10 players in a game, and each game keeps its 500 best.

Scores come from the player's own browser, so somebody can fake a believable one. To take away a fake score or a rude name, run this in this folder with the right name and game (`giant`, `mountain`, `kite`, `axe`, `caves` or `virus`):

```
npx wrangler d1 execute incremental-visitors --remote --command "DELETE FROM scores WHERE game = 'kite' AND name = 'the name'"
```

It knows nothing about the games. What a game ranks and which scores are possible is in `src/shared/ranks.js`, and the pages leave out scores that the game cannot give. A new game needs no change here: the first time a score comes for it, the program looks if the live site has a page with that name.

To save a copy of everything on your own computer, run `npm run save-scores` in the main folder. The copies go to `counter/backups/`, and git leaves them out.

A score that the game cannot give is not shown, but it stays in the list. To clear such ones, delete by the number: `... "DELETE FROM scores WHERE game = 'mountain' AND main > 1000000"`.

## Set it up once

Make a free account at https://dash.cloudflare.com, then run these in this folder:

1. `npx wrangler login`
2. `npx wrangler d1 create incremental-visitors` and copy the `database_id` it shows into `wrangler.toml`
3. `npx wrangler d1 execute incremental-visitors --remote --file schema.sql`
4. `npx wrangler secret put SALT` and give it a long random text. Never change it later, or everybody is counted again
5. `npx wrangler deploy` and copy the address it shows into `url` in `address.json`

Then send the change like any other.

## After a change here, or in `src/shared/names.js`

Save a copy first (`npm run save-scores`), then run steps 3 and 5 again, in that order. `schema.sql` can be run as many times as you like: it only adds what is missing.
