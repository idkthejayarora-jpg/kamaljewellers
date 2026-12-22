# Studio (`/studio`)

Page: `studio.html` at the top of the repo. For now its own styles and code are inside that one file.

| File | What it does |
|---|---|
| `site.css` | Base styles, from the first version of the site |
| `tile-style.js` | The tile settings and their preview |

Uses from `site/shared`: `content-defaults` (the starting words), `varieties`, `motion`, `config`. It saves through `worker/worker.js`.

Check: `node tests/home.test.mjs` fails if a homepage line has no field here.
