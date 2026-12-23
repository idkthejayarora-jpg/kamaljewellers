# Studio (`/studio`)

`studio.html` at the top of the repo holds only the page's layout. Everything else is here, one file per section. The files share one
space: a function in one can be called from another, and `C` (in `core.js`) is all the content being edited.

| In the Studio | Code | Styles in `css/` |
|---|---|---|
| Logging in, loading, **saving**, shared helpers | `core.js`, loads first | `frame.css`, `windows.css` |
| Homepage lines, Google preview | `homepage.js` | `homepage.css` |
| Trade page top, visit, footer | `trade-top.js` | `frame.css` |
| Collections | `collections.js` | `collections.css` |
| Flash sale | `sale.js` | `sale.css` |
| Videos, catalogue box | `videos.js` | `homepage.css` |
| Catalogue: varieties, Instagram pages | `catalogue.js` | `insights.css`, `homepage.css` |
| Reviews | `reviews.js` | `collections.css` |
| Storefront photos | `storefront.js` | `sale.css` |
| Motion, opening hours | `motion.js` | `shell.css` |
| Stats | `stats.js` | `insights.css` |
| Taste | `taste.js` | `insights.css` |
| Leads | `leads.js` | `insights.css` |
| Settings | `settings.js` | `windows.css` |
| Choosing, cropping, uploading any photo | `photos.js` | `windows.css` |
| The menu, drawing every section, starting up | `start.js`, loads last | `shell.css`, loads last |

`site.css` is the base look, from the first version of the site. `tile-style.js` is the tile settings and their preview.

**Adding a section:** make its file here, add it to `studio.html` before `start.js`, and call its render function in `renderAll()` in `start.js`.

From `site/shared` it uses `content-defaults` (the starting words), `varieties`, `motion` and `config`. It saves through `worker/worker.js`.

Check: `node --test "tests/*.test.*"`. They fail if a homepage line has no field, or a file here isn't loaded.
