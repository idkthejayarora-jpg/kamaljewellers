# Trade and shop (`/trade`, `/shop`, `/product`)

Pages: `trade.html`, `shop.html`, `product.html` at the top of the repo.

| File | What it does |
|---|---|
| `trade.css` | How all three look (was `home.css`) |
| `trade.js` | The trade page (was `home.js`) |
| `store.js` | The bag, product cards and forms all three share |
| `fx.js` | Movement, and loading the 3D medallion |
| `festivals.js` | Festival dates and colours |
| `logo3d/scene.js` | The 3D medallion. **Edit this one** |
| `logo3d.js`, `logo-3d*.webp` | Built from `logo3d/`. Never edit by hand |

Uses from `site/shared`: `config`, `track`, `motion`. Check: `node tests/festivals.test.js`. After changing `logo3d/scene.js`:
`cd site/trade/logo3d && npm install && npm run build && npm run poster`.
