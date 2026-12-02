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

## The site (redesigned Dec 2026)

"Velvet and ivory": products sit on a light ground so the jewellery is what
you see; the brand lives in deep velvet bands (hero, wholesale, footer).
Bodoni Moda for display, Manrope for everything you read, arch-shaped frames.
Festivals tint the hero with a soft glow instead of recolouring the site.

| Page | Files |
|---|---|
| Homepage `/` | `index.html`, `home.js` |
| Sale listing `/shop.html` (filters, sort) | `shop.html` |
| Sale product page `/product.html?id=…` | `product.html` |
| Catalogue `/catalogue` (Instagram bio link) | `catalogue/index.html` |
| Studio / Admin | `studio.html`, `admin.html` (still use `site.css`) |

Every public page loads `home.css` (the design system) and `store.js` (bag,
reservation and enquiry forms, header, footer). Colours, fonts, radius and the
arch shape are tokens at the top of `home.css`, so a palette or type change is
an edit there rather than a rebuild.

The bag is a reservation, not a checkout: nothing is charged online. The shop
confirms on WhatsApp. Sale pieces, prices, stock and categories come from
Studio's sale section.

**Rollback:** `git revert` the redesign commit and push (deploy the matching
Worker too, or keep the new one: it serves the old pages fine). `index-old.html`
is the homepage from before October and still works.

## Performance (devices and smoothness)

- **Two tiers.** A `<head>` script adds `html.lite` on weak phones (`deviceMemory <= 4`, `hardwareConcurrency <= 4`)
  or Save-Data. Lite keeps the gold look but drops the endless shimmer, film grain, nav blur and half the sparks.
  Test or force it with `?lite=1` (or `?lite=0` to force the full tier). Studio → Motion still controls Calm/Off.
- **Scroll loop reads no layout.** `home.js` measures section positions once (`measure()`, re-run by a
  ResizeObserver) and each frame only reads `scrollY` and writes custom properties. Keep it that way: a
  `getBoundingClientRect()` / `offsetHeight` inside `frame()` costs a forced style recalc per frame.
- **Write a scroll variable on the element that reads it** (`--lp` on the scene, `--lk` on `#cineLeak`, `--sy` on the
  hero img), not on a big ancestor — a custom-property write restyles the whole subtree.
- **Off-screen sections get `.off`** (IntersectionObserver), which pauses their infinite animations.
- **Photos are the heaviest thing** (350–700 KB each; the reel is 7 MB). Studio now saves JPEGs at quality 0.82
  instead of 0.9 (~35% smaller); existing photos are unchanged. Cloudflare image resizing is not enabled on the zone.
