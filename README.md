# Kamal Jewellers

The website of Kamal Jewellers (Sadar Bazar, Delhi): a homepage with a white side for retail and a brown side for wholesale,
a catalogue that learns people's taste, shop pages, and a Studio where the owner edits all of it.

`main` is the live site. Changes are made on short branches named after an area and merged when they are ready.
**[docs/DEPLOY.md](docs/DEPLOY.md)** says how, and how everything works.

## Where things are

| Page | Address | Its code | Notes |
|---|---|---|---|
| `index.html` | `/` | `site/home` | [Homepage](site/home/README.md): one site with a retail and a wholesale side, and the 3D lotus |
| `catalogue/index.html` | `/catalogue` | `site/catalogue` | [Catalogue](site/catalogue/README.md): samples, three questions, WhatsApp or Instagram |
| `trade.html` | `/trade`, `/wholesale` | | Opens the wholesale side of the homepage |
| `shop.html`, `product.html` | `/shop`, `/product` | `site/trade` | [Online shop](site/trade/README.md) |
| `studio.html` | `/studio` | `site/studio` | [Studio](site/studio/README.md): the owner's editor, one file per section |

| Folder | What's inside |
|---|---|
| `site/shared` | [Code more than one page uses](site/shared/README.md). A change here can touch every page |
| `site/images` | The logo in its forms, and the shop photo |
| `worker` | [The Cloudflare Worker](worker/README.md): saving, leads, photos, stats, taste. **Deployed by hand** |
| `functions` | Lets a branch's preview show the saved words and photos, read-only. Does nothing on the live site |
| `tests` | `node --test "tests/*.test.*"` runs them all |
| `tools` | `python3 tools/stamp.py`, after any change under `site/` |
| `docs` | How to deploy, and how leads reach Karamkaro |
| `old` | [Retired pages](old/README.md), kept for reference |

To look at it on your own computer: `python3 -m http.server 4321`, then http://localhost:4321.
