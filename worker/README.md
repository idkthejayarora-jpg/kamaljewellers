# The Cloudflare Worker (`kamal-api`)

Runs on Cloudflare, not with the site. **Pushing to GitHub does not update it:** paste `worker.js` into Cloudflare by hand, as in
`docs/DEPLOY.md`.

| File | What it does |
|---|---|
| `worker.js` | Login, saving, leads to Karamkaro, photos, stats, taste, and the words in the homepage's HTML |
| `schema.sql` | The database tables |
| `wrangler.jsonc` | Its routes and connections |

Check: `node --test "tests/{feed,karamkaro,leads,media,taste,home}.test.mjs"`.
