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

Pitch black, liquid gold and glass. The gold is a light champagne gold (`--g1`…`--g5`,
`--liquid`, `--satin` in `home.css`; the medallion's own golds are at the top of
`logo3d/scene.js`). **Bodoni Moda** for display and the wordmark (a high-contrast Didone; its
optical-size axis thickens the hairlines at small sizes), **Manrope** for everything you read
and tap, and **Pinyon Script** (a copperplate) for one word only: the occasion in the hero title.
Colours, fonts and
radii are tokens at the top of `home.css`. Festivals tint the hero glow and the emblem's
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

**The hero:** Studio's announcement (a pill, only when one is switched on) → a kicker line
(the festival and its date, or the address) → the title in two voices, JEWELLERY FOR in spaced
Bodoni capitals and the occasion in gold script → a small ornament → the line about the
pieces → buttons. Festivals fill the kicker, the occasion and the line from `festivals.js`; a
long occasion (Guru Nanak Jayanti) shrinks to fit its column rather than wrapping. Beneath it,
the trust row: the shop, online, today's hours, the address, each with a label.

**Homepage order:** hero (3D emblem, trust row) → launch board → collections → latest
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

### The 3D emblem

The hero's right side is the KJ lotus as a gold medallion you can turn: drag it (or swipe
sideways on a phone), let go to fling it, tap to flick it round. Left alone it turns slowly,
lingering when a face looks at you. The back reads KAMAL JEWELLERS · SADAR BAZAR · DELHI.
The pointer (or a finger) moves its key light, and the gold satin behind the hero follows
the same light. Nothing sits under it: the shop's hours are in the strip below the hero.

It comes in three layers, so everyone gets something that turns:

1. **The still** (`logo-3d.webp`, 600 px version for phones) is the first paint for everyone.
2. **The CSS coin.** `fx.js` turns the still into a 3D-transformed coin: the front and back
   stills (`logo-3d-back.webp`), a stack of gold discs for the rim and a sweeping sheen. No
   WebGL, a few KB of script. Phones without a real GPU, Save-Data and reduced motion use it.
3. **The WebGL medallion** (`/logo3d.js`, ~145 KB gzipped: three.js plus `logo3d/scene.js`).
   Loaded only after the page has loaded and the browser is idle, only with a real GPU and no
   Save-Data. It copies the coin's angle and speed until it has drawn, then takes over with a
   short cross-fade, so the turn carries on without a jump. If its median frame is slower than
   40 ms it hands back to the coin at the same angle. Capped at 60 fps; it pauses off-screen.

- **Reduced motion** (or Studio → Motion: Off): it never turns by itself, only when you turn
  it, and it comes to rest facing you. A tap does not flick it.
- **Changing the emblem:** edit `logo3d/scene.js` (the lotus outlines are traced from
  `logo.png` in its pixel coordinates; materials and lights are at the top), then

  ```
  cd logo3d && npm install && npm run build && npm run poster
  cd .. && python3 stamp-css-version.py
  ```

  `npm run poster` needs Playwright with Chromium; it rewrites the four `logo-3d*.webp`
  stills so the first paint, the CSS coin and the live medallion stay the same picture.
- **The letters** (the KJ and the back's text) are a subset of Bodoni Moda in
  `logo3d/bodoni-glyphs.json` (SIL OFL 1.1, licence in `logo3d/OFL-BodoniModa.txt`). Changing
  the wording means regenerating it: `npm i --no-save opentype.js @expo-google-fonts/bodoni-moda`
  then `npm run glyphs`.

### Sunlight over the hero

A beam of sunlight comes in from the top right and crosses the emblem, with dust drifting through it.
The dust shows only where the light catches it, each speck fades in and out, and now and then one turns
and glints; the nearest specks are soft out-of-focus discs. The emblem's rim flares where it faces the
light as the coin turns (or toward the pointer while it is about). The satin also has a sheen that slides
along it every ~22 seconds. This replaced the ✦ twinkles that used to sit over the hero.

- **It reacts.** Moving the cursor or a finger through it stirs the dust like a hand through sunlight
  and leans the beam a little toward it; a tap scatters the dust in a sparkle; scrolling pushes it;
  tilting an Android phone leans the beam (iPhones would need a permission prompt for that, so they skip it).
- **One Canvas 2D layer** (`.hero-light`, made by `sunlight()` in `fx.js` for `<section class="hero" data-sun>`),
  over the satin and the emblem, under the words, and nothing is drawn behind the floating nav's words.
  Remove `data-sun` from the hero to turn it off.
- **Cost.** It runs only with a real GPU: ~240 specks at 60 fps on the full tier, ~110 at 30 fps on
  lite. Its script is ~11 ms a second on a Pixel 5 profile (43 ms at 4× CPU throttle). It has its
  own speed check and steps down: fewer specks first, then a still frame.
- **A still frame** (the beam and the dust, no movement) with reduced motion, without a real GPU,
  with Studio → Motion: Calm or Off, or if the emblem finds the device slow. It sleeps off-screen,
  in a background tab, and while the game is open.

### The hidden game

Tap the emblem (or the logo in the nav) seven times, quickly, and a small game opens: *String a
necklace*. Stones fall; you catch them in a jewellery box and each one flies up onto a necklace
hanging from the top. The gold lotus is worth 5, tarnish costs a life; 40 seconds, 3 lives, and a
streak of catches doubles then triples the points. At the end the necklace comes down to the
middle with a name for it (A simple chain, Party wear, Festive haar, Kundan set, Bridal set).

- From the third quick tap a whisper under the emblem counts down ("4 more…"). A drag, or a
  pause of a second between taps, starts the count again, so turning the emblem never opens it.
- `game.js` (~9 KB gzipped) is loaded only then; nobody else downloads it. Canvas 2D, every
  stone drawn in code. While it is open the hero's WebGL and CSS loops are held (fx.js listens
  for the `kj:game` event), so the game gets the whole GPU and the speed checks never see its frames.
- Close with ×, Escape or the phone's back button (it doesn't leave the site). Only the best
  score is kept, in the visitor's own browser.
- **Studio → Stats** shows it as taps: `game:open` when it opens, and `game:<necklace name>` when a
  round ends, so you can see how many people find it and how far they get.

**Rollback:** `git revert` the redesign commits and push (the new Worker serves the old
pages fine). `index-old.html` is the homepage from before October and still works.

## Performance (devices and smoothness)

- **Tiers.** A `<head>` script adds `html.lite` on phones with ≤4 GB memory or ≤4 cores,
  or with Save-Data on. `fx.js` also adds it when the browser has **no real GPU** (Chrome
  falls back to software WebGL on blocklisted GPUs, and then the blur and glass composite
  in software too), and when the hero renders slower than ~21 fps. Lite keeps the gold
  look but drops the WebGL satin, backdrop blur and half the sparkles, and the hero's sunlight
  draws fewer specks at 30 fps. The emblem stays
  WebGL on lite if the GPU is real (at most 1.5× pixel density); without one it is the CSS coin. Reduced motion, or Studio → Motion: Off, stops all movement.
- **Force a tier to test:** `?lite=1` / `?lite=0`; `?fx=gl` forces the WebGL satin and the
  WebGL emblem and skips the speed checks; `?fx=css` forces the CSS hero and the CSS coin.
- **Watchdogs:** after a warm-up, the satin and the emblem each take the median frame time
  over 48 frames (the emblem 60), or over whatever ~4 s gave when frames are that slow, and step down to lite
  if it is too slow. The satin renders at ~30 fps, the emblem at up to 60; both pause when
  off-screen or in a background tab.
- **Measured here** (Chromium, Pixel 5 profile, CPU throttled 6×): the lite homepage holds
  16.7 ms median frames idle and while scrolling. This container has no GPU, so the full
  tier's real-device frame rate is **not** measured: check it on one mid-range Android and
  one older iPhone before launch.
- **Off-screen sections get `.off`** (IntersectionObserver), which pauses their infinite animations.
- **Photos are the heaviest thing** (350–700 KB each; the reel is 7 MB). Studio saves JPEGs at
  quality 0.82. Cloudflare image resizing is not enabled on the zone.
