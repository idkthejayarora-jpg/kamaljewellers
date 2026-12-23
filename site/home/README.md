# Homepage (`/`)

Page: `index.html` at the top of the repo.

| File | What it does |
|---|---|
| `brand.css` | How it looks. Colours are at the top |
| `brand.js` | Scrolling, the words saved in Studio, the six varieties, sizing long headings |
| `look.js` | The photo templates: Heritage, Minimal, Designer |
| `film/scene.js` | The 3D lockers, lotus and jhumka. **Edit this one** |
| `film.js` | Built from `film/scene.js`. Never edit by hand |
| `film/*.webp`, `film/share.jpg` | Stills for phones without 3D, and the link picture |

Uses from `site/shared`: `config`, `track`, `motion`, `art`, `varieties`. Every line of text is a `data-t` slot in the page and has a field in
Studio → Homepage lines; the starting words are also in `site/shared/content-defaults.js`.

The order: lotus, real jewellery, why trust us, photo templates, for shops, visit. `docs/DEPLOY.md` says where each photo comes from.

Check: `node tests/home.test.mjs`. After changing `film/scene.js`:
`node site/home/film/build.mjs && node site/home/film/stills.mjs`.
