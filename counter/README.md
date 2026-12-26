# Visitor counter

GitHub Pages only serves files, so it cannot see or count visitors. This small program on Cloudflare (free) does it.

It counts each IP address once, and once for each game it opens. The start page shows both. It saves a scrambled form of the address, never the address itself.

While `url` in `address.json` is empty, the site asks nobody and shows no counter.

## Set it up once

Make a free account at https://dash.cloudflare.com, then run these in this folder:

1. `npx wrangler login`
2. `npx wrangler d1 create incremental-visitors` and copy the `database_id` it shows into `wrangler.toml`
3. `npx wrangler d1 execute incremental-visitors --remote --file schema.sql`
4. `npx wrangler secret put SALT` and give it a long random text. Never change it later, or everybody is counted again
5. `npx wrangler deploy` and copy the address it shows into `url` in `address.json`

Then send the change like any other.

## After a change here

Run steps 3 and 5 again, in that order. `schema.sql` can be run as many times as you like: it only adds what is missing.
