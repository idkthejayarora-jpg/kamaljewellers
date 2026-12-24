# Catalogue (`/catalogue`)

Page: `catalogue/index.html`.

| File | What it does |
|---|---|
| `catalogue.css` | How it looks. Large targets, dark ink on white |
| `catalogue.js` | The list, the popup with a variety's photos, "Your list", and the WhatsApp message |

Uses from `site/shared`: `varieties` (what counts as one variety), `art` (the drawings), `track`, `config`. The Taste report it feeds is
counted in `worker/worker.js` and shown in Studio.

Check: `node tests/taste.test.mjs`, and axe on every screen.
