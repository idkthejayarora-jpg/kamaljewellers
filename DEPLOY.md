# Deploying

Two separate things live in this repo, and they deploy in **completely
different ways**. Most confusion comes from expecting one to carry the other.

| What | Where it runs | How it updates |
|---|---|---|
| `index.html`, `shop.html`, `product.html`, `catalogue/`, `studio.html`, `home.css`, `store.js`, `home.js`, `track.js` | GitHub Pages | **Automatic** on `git push` |
| `worker.js` | Cloudflare Worker | **Manual** — Pages does not serve it |

So pushing to GitHub updates the website but **never** the Worker. Anything
that talks to `/api/*` stays broken until the Worker is deployed by hand.

**When both change, deploy the Worker first.** The current Worker accepts the
older pages; the older Worker only half-understands the new ones (see
"What breaks without a Worker deploy").

---

## Updating the website

```bash
python3 stamp-css-version.py     # needed when any CSS or JS file changed (home.css, store.js, home.js, …)
git add -A && git commit -m "..." && git push
```

Live within a minute or two.

`stamp-css-version.py` matters more than it looks. It versions `home.css`,
`store.js`, `home.js`, `motion.js`, `content-defaults.js` and `site.css` the same
way, because they all sit behind the same edge cache. CSS and JS are served with
a 4-hour cache while the HTML is only cached 10 minutes, so without a fresh
`?v=` stamp visitors get new markup pinned to an old stylesheet. The script
also stamps the build time into Studio's top bar.

**If a change seems missing:** read the build stamp in Studio's top bar. If it
is older than your latest deploy you are looking at a cached or long-open
tab — reload it. That is far and away the most common cause.

---

## Updating the Worker (manual)

Needed after any edit to `worker.js`.

1. Cloudflare dashboard → **Workers & Pages** → your worker
2. **Edit code**
3. Select all, paste the full contents of `worker.js`, **Deploy**

Sanity check — this returns `401` on the old Worker and `200` on the new one,
because `/api/track` is public only in the current code:

```bash
curl -s -o /dev/null -w "%{http_code}\n" \
  -X POST https://kamaljewellers.shop/api/track \
  -H 'Content-Type: application/json' -d '{"type":"view"}'
```

### Database tables

Run once, before or just after the first deploy of the current Worker.
Cloudflare dashboard → **Storage & Databases → D1** → your database →
**Console** → paste the contents of `schema.sql` → run.

It creates:

- `site_content` — Studio's saved content. Lives in D1 rather than KV because
  KV is eventually consistent with a 60-second minimum read cache, which made
  saves take up to a minute to appear. Reads fall back to KV if the table is
  missing, so deploying before running this is safe.
- `events` — analytics behind Studio → Stats.
- `lead_details` — each lead's kind (reservation, wholesale…), reference, reserved
  pieces and whether Karamkaro received it. The Worker creates it on first use
  if you haven't run the file, so this one is optional.

### Karamkaro

How leads reach Karamkaro, what each delivery status in the leads inbox means,
and what Karamkaro needs to build next: **[ERP-INTEGRATION.md](ERP-INTEGRATION.md)**.

---

## What breaks without a Worker deploy

- **Reservations from the bag** — still saved, with the pieces written into the
  message, but not priced by the server, no `R-` reference, and Karamkaro gets
  them as plain text
- **Wholesale enquiries** — saved as text; Karamkaro gets no business/GSTIN fields
- **Leads inbox** — no kind, reference or Karamkaro status on new leads
- **Send older leads to Karamkaro** — 404
- **Launch list** — sign-ups are saved, but as plain enquiries without the `waitlist` kind, and
  the old Worker accepts reservations sent straight to the API while the shop is closed (the
  pages still hide the bag, so this only matters for someone calling the API directly)
- **Stats** — 404
- **Visit tracking** — silently discarded
- **Saves** — fall back to KV, so up to ~60s before the site reflects them

Leads and content saving keep working throughout; they existed in the
previous Worker.

---

## Note

`SETUP.md` describes a Supabase backend that is no longer used. The live
stack is Cloudflare Workers + D1 + KV + R2, all on free tiers.

---

## The site (black & gold, Dec 2026)

Pitch black, liquid gold and glass. Cormorant Garamond for display, Jost for everything
you read, Marcellus for the wordmark and the letters on the 3D sign. Colours, fonts and
radii are tokens at the top of `home.css`. Festivals tint the hero glow and the 3D shop's
fill light instead of recolouring the site.

| Page | Files |
|---|---|
| Homepage `/` | `index.html`, `home.js` |
| Sale listing `/shop.html` (filters, sort) | `shop.html` |
| Sale product page `/product.html?id=…` | `product.html` |
| Catalogue `/catalogue` (Instagram bio link) | `catalogue/index.html` |
| Studio / Admin | `studio.html`, `admin.html` (still use `site.css`) |

Every public page loads `home.css` (the design system), `fx.js` (the motion layer) and
`store.js` (bag, launch board, forms, header, footer).

**Homepage order:** hero (3D shopfront, trust row) → launch board → collections → latest
designs → ranges → wholesale → video → reviews → visit (the real shop photo, address,
hours) → closing call to action. There is no announcement bar: Studio's announcement
appears as the pill above the hero heading. The nav floats over the hero and turns to
glass once the page scrolls.

### Launch: the "launching soon" cover

Studio → Settings → **Online shop launch**. Until *Shop is open* is ticked, the sale,
product pages and bag sit behind a board with a countdown (if a date is set) and a
launch-list form; sign-ups arrive in Leads as *Launch list* (kind `waitlist`), with the
UTM source if they came from a tagged link. Retail enquiries, wholesale and the catalogue
stay live. To check the shop before launch, add `?preview=shop` to the address (it lasts
for the browser tab; `?preview=off` ends it). On launch day: tick the box and Save; no
deploy needed.

### The 3D shopfront

`store3d/scene.js` is a three.js model of the real shop on Main Road, built from photos:
the fluted cladding, lotus plaque, steel letters, LED screens and lit interior. It is
bundled into `/store3d.js` (~145 KB gzipped), which `fx.js` loads only after the page has
loaded, only on the full tier and only with a real GPU. Everyone else sees
`store-3d.webp`, a still of the same model.

- The pointer (or a finger on phones) moves the key light, and the gold satin behind the
  hero follows the same light. Idle, it drifts by itself.
- The shop's interior, downlights and screens follow the **real opening hours** in Studio
  → Contact; when the shop is shut the screens show when it opens. The screens otherwise
  show "ONLINE BOUTIQUE / OPENS 23 JANUARY" (from the launch date) or "NOW OPEN".
- Changing the model: edit `store3d/scene.js`, then

  ```
  cd store3d && npm install && npm run build && npm run poster
  cd .. && python3 stamp-css-version.py
  ```

  `npm run poster` needs Playwright with Chromium; it rewrites `store-3d.webp` so the
  poster and the live model stay the same picture.
- The sign letters use a subset of Marcellus (`store3d/marcellus-sign.json`, OFL; licence
  in `store3d/OFL-Marcellus.txt`). It holds only the letters of KAMAL JEWELLERS: changing
  the wording means regenerating it from the font.

**Rollback:** `git revert` the redesign commits and push (the new Worker serves the old
pages fine). `index-old.html` is the homepage from before October and still works.

## Performance (devices and smoothness)

- **Tiers.** A `<head>` script adds `html.lite` on phones with ≤4 GB memory or ≤4 cores,
  or with Save-Data on. `fx.js` also adds it when the browser has **no real GPU** (Chrome
  falls back to software WebGL on blocklisted GPUs, and then the blur and glass composite
  in software too), and when the hero renders slower than ~21 fps. Lite keeps the gold
  look but drops the WebGL satin, the 3D shop (the poster stays), backdrop blur and half
  the sparkles. Reduced motion, or Studio → Motion: Off, stops all movement.
- **Force a tier to test:** `?lite=1` / `?lite=0`; `?fx=gl` forces the WebGL satin and the
  3D shop and skips the speed checks; `?fx=css` forces the CSS hero and the poster.
- **Watchdogs:** after a warm-up, the satin and the 3D shop each take the median frame time
  over 48 frames, or over whatever ~4 s gave when frames are that slow, and step down to lite
  if it is too slow. Both render at ~30 fps and pause when off-screen or in a background tab.
- **Measured here** (Chromium, Pixel 5 profile, CPU throttled 6×): the lite homepage holds
  16.7 ms median frames idle and while scrolling. This container has no GPU, so the full
  tier's real-device frame rate is **not** measured: check it on one mid-range Android and
  one older iPhone before launch.
- **Off-screen sections get `.off`** (IntersectionObserver), which pauses their infinite animations.
- **Photos are the heaviest thing** (350–700 KB each; the reel is 7 MB). Studio saves JPEGs at
  quality 0.82. Cloudflare image resizing is not enabled on the zone.
