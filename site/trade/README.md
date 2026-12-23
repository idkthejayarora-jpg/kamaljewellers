# Retired: the online shop and the trade page

Nothing a visitor sees uses this folder. The pages are in `old/` (`shop-old.html`, `product-old.html`, `trade-old.html`) and still load their look
and code from here, so they can be brought back: `trade.css`, `store.js` (the bag, launch board and forms), `fx.js`, `logo3d.js` and the medallion's stills.

**`logo3d/` is still needed:** three.js and esbuild live there, and `site/home/film/build.mjs` builds the homepage's lotus with them
(`cd site/trade/logo3d && npm install`).
