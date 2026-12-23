# The online shop (`/shop`, `/product`)

Pages: `shop.html`, `product.html` at the top of the repo. `trade.html` only opens the wholesale side of the homepage; the page it was is in `old/`.

| File | What it does |
|---|---|
| `trade.css` | How they look (was `home.css`) |
| `store.js` | The bag, product cards and forms both share |
| `fx.js` | Movement, and loading the 3D medallion |
| `logo3d/scene.js` | The 3D medallion. **Edit this one** |
| `logo3d.js`, `logo-3d*.webp` | Built from `logo3d/`. Never edit by hand |

Uses from `site/shared`: `config`, `track`, `motion`. After changing `logo3d/scene.js`:
`cd site/trade/logo3d && npm install && npm run build && npm run poster`.
