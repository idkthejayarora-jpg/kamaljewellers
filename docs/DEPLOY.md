# Deploying

Two separate things live in this repo, and they deploy in **completely
different ways**. Most confusion comes from expecting one to carry the other.

| What | Where it runs | How it updates |
|---|---|---|
| The pages at the top of the repo, `catalogue/`, everything in `site/`, and `_redirects` | Cloudflare Pages | **Automatic** when `main` changes |
| `functions/` | Cloudflare Pages, on preview addresses only | **Automatic** |
| `worker/worker.js` | Cloudflare Worker | **Manual** — Pages does not serve it |

So pushing to GitHub updates the website but **never** the Worker. Anything
that talks to `/api/*` stays broken until the Worker is deployed by hand.

**When both change, deploy the Worker first.** The current Worker accepts the
older pages; the older Worker only half-understands the new ones (see
"What breaks without a Worker deploy").

---

## Updating the website

`main` is the live site. Nothing is changed on it directly:

1. Make a short branch named after the area: `home/…`, `catalogue/…`, `trade/…`, `studio/…`, `worker/…`.
2. After changing anything under `site/`, run `python3 tools/stamp.py`, then `node --test "tests/*.test.*"`.
3. Push the branch. Cloudflare gives it its own preview address (in the pull request's checks), with the words and photos
   saved in Studio. See **Previews** below.
4. Merge the pull request into `main`. It is live within a minute or two. Delete the branch.

`tools/stamp.py` matters more than it looks. CSS, scripts and pictures are cached for hours, pages only for minutes, so
without a fresh `?v=` visitors get the new page with the old styles. It stops with an error if a page names a file that
isn't there, and writes the time into Studio's top bar.

**Previews** only read. The Worker doesn't run on a preview address, so `functions/` stands in for it: it passes on what the
live site shows everyone (saved content, the piece feed, photos) and refuses the rest. Nothing is saved, no lead is sent and no
visit is counted. Studio opens there with any password, and without leads or stats. A change to `worker/worker.js`
doesn't show in a preview, because previews read from the Worker that is live. WhatsApp and Instagram buttons are the real ones.

**Pages never move,** because people and Google hold their addresses. If a file that was public moves, add its old address
to `_redirects`.

**If a change seems missing:** read the build stamp in Studio's top bar. If it
is older than your latest deploy you are looking at a cached or long-open
tab — reload it. That is far and away the most common cause.

---

## Updating the Worker (manual)

Needed after any edit to `worker/worker.js`.

1. Cloudflare dashboard → **Workers & Pages** → your worker
2. **Edit code**
3. Select all, paste the full contents of `worker/worker.js`, **Deploy**
4. Once only, for the homepage lines: **Settings → Domains & Routes → Add → Route**, zone `kamaljewellers.shop`,
   route `kamaljewellers.shop/` (with the slash, no star), failure mode **Fail open**. Do this after step 3.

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
**Console** → paste the contents of `worker/schema.sql` → run.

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

## The brand site (homepage)

One website with two sides. **Retail** is white and gold: the lotus, real jewellery, why trust us, the photo templates, visit. It
says plainly that retail is sold only at the shop. **Wholesale** is brown and gold, lotus included: a list where shop owners
tick what they stock (written into the WhatsApp message), how it works, videos, visit. No prices, bag or form on either.

**Which side:** a small window asks once (`#ask`), the answer is kept on that phone, and the switch in the header changes it. The
colours are in `site/shared/tone.css`, the behaviour in `site/shared/tone.js`, for the homepage and the catalogue alike. In a page,
`data-only="retail"` or `data-only="wholesale"` shows something on one side only. A link can choose:
`kamaljewellers.shop/wholesale` (or `/trade`, or `/?for=wholesale`) opens the brown side without asking. Stats shows how many
chose each. Somebody who has JavaScript off sees the retail side.

The copy is English only, in lines a person would actually say. What people tap here shows in Stats as "… (homepage)".

| File | What it is |
|---|---|
| `index.html`, `site/home/brand.css`, `site/home/brand.js` | the page, its look, its behaviour (words, scroll) |
| `site/home/look.js` | the photo templates: Heritage, Minimal, Designer (all drawn on the visitor's own device, nothing is uploaded) |
| `site/home/film/scene.js` → `site/home/film.js` | the 3D locker wall and lotus (three.js), and the jhumka the stills are made from |
| `site/home/film/*.webp`, `site/home/film/share*.jpg` | stills (`-shop` are the brown ones): first paint, no-GPU fallback, poster art, link preview |

**Colours:** pearl white, porcelain, champagne and gold, as tokens at the top of `site/home/brand.css` (`--foil` is the gold
used on large type). 
**The logo** is `site/images/logo.png`. Its vector copies are traced from it (99% match), never redrawn: `site/images/logo.svg` in the original
colours, `site/images/emblem.svg` in warm gold for light backgrounds (footer), `site/images/icon.svg` for the browser tab, the `#logo` symbol in
`index.html` (menu and poster), and the outlines in `site/trade/logo3d/scene.js` (the medallion). If the logo changes, retrace all five.

**Changing the words:** Studio → **Homepage lines** edits every line, with a preview beside it on a wide screen.
**Google preview** holds the title and description for Google, and the ones for WhatsApp and Instagram. All of it is
saved in `content.brand`. Each line is a `data-t` slot in `index.html`; `site/shared/content-defaults.js` carries the same
wording for Studio, and `node tests/home.test.mjs` fails if the two differ. Type gets smaller by itself when a line is
long. The number 132 and the brand name are fixed (132 is part of the 3D).

**The Worker writes those lines into the homepage** (`handleHome` in `worker/worker.js`, route `kamaljewellers.shop/`), because
WhatsApp and Instagram do not run scripts. Until the Worker is updated and that route exists, the page and Google
still get the saved lines from `site/home/brand.js`, but WhatsApp shows the wording in `index.html`. If the Worker fails, the
page goes out as it is. Links with something after the address, such as `/?utm_source=x`, do not
match the route and work the same as before.

**What the page takes from elsewhere in Studio:**

| On the page | Comes from |
|---|---|
| Six varieties and their photos | The first six in Catalogue that have photos (Karamkaro's newest first, when connected). Drawings until they load |
| The photo in the example template | A bridal photo from the catalogue, or the first one at least 900 px wide |
| Photo beside the words, and on the wholesale side | The second and the last photo in Storefront. The first is the shopfront in Visit |
| Reviews | Reviews. The three samples the site came with are **not** shown (`SAMPLE` in `brand.js`), even with a name added |
| Address, hours, phones, WhatsApp, Instagram, map | Settings and Storefront |

The videos on the wholesale side come from Videos, or from Karamkaro's newest posts. The names of
jewellery types are edited with the homepage lines but shown in the catalogue.

**Rebuilding the 3D:** `cd site/trade/logo3d && npm install && cd ../../../..`, then `node site/home/film/build.mjs && node site/home/film/stills.mjs`
(Playwright with Chromium), then `python3 tools/stamp.py`.

**The end of the film:** the last screen of `#film` lies under the next section. While that section scrolls in, the
flower flips up to face the visitor and the ground turns white, so there is no edge between the two (`q` in
`progress()` in `site/home/brand.js` and in `locker()` in `site/home/film/scene.js`).

**Phones** get a lighter build of the same 3D (`lite`): about 150,000 triangles a frame instead of about a million,
smaller textures, half rate when nobody is scrolling. Any device that falls behind draws fewer pixels until it keeps up.

**The photo templates:** each one in `site/home/look.js` says where the photo's window, the close-up and the words start out, and draws
its frame. The visitor's own words are the headline; our name is one small line (`credit()`). Colours are in `THEMES`, metals
in `METALS`. Sizes are 1080 × 1350 (post) and 1080 × 1920 (story). To add a fourth template, add it to `KINDS` and give it a
radio button in `index.html`.

**Who gets the 3D:** devices with a real GPU, without Save-Data or reduced motion. Everyone else gets the
stills and the same words. Test with `?fx=gl` or `?fx=off`. Slow devices drop to a lower resolution.
Frame rate has not been measured on a real phone.

---

## The catalogue (`/catalogue`, the Instagram bio link)

`catalogue/index.html`, `site/catalogue/catalogue.css`, `site/catalogue/catalogue.js`, `site/shared/varieties.js` (what counts as one variety, shared with Studio) and `site/shared/art.js`
(the drawings, shared with the homepage). One list, no steps: tap a variety and its photos open in a popup over that row, tap photos to pick
them, or tap the circle to pick the whole variety. "Send" is one tap away in the popup, in the bar at the bottom and in "Your list", and opens
WhatsApp with the message written.

- **Where the varieties come from:** Studio → Catalogue, Studio → Collections and Karamkaro's designs, joined when the names mean
  the same ("Bridal Collection", "Bridal Elegance" and "Bridal" are one).
- **Photos:** the popup shows all of a variety's photos, in a different order for every visit, so no design wins only by being first. A
  variety without photos stays in the list and says to ask for them.
- **Instagram pages:** Studio → Catalogue has a box per variety (`content.linkTree.insta`). An empty box uses the main Instagram link.
- **Your list** (the "3 selected" button) shows what they picked, with two optional questions for retail (occasion, when), directions or a call,
  Instagram, and a form to leave a number (`Taste · …` in Leads). None of it stands between them and sending.
- **Taste:** `site/shared/track.js` notes what was shown, liked and answered, and where people went, with no name or number:
  `shown:<variety>:<ids>`, `like:`/`unlike:<variety>:<id>`, `want:<name>` (a whole variety, in Stats), `taste:<question>=<answer>`, `exit:<where>:<variety>`. Studio → Taste reads
  `/api/taste`, which **needs the Worker deployed**. The notes themselves are kept from the day the page goes live. A design is only
  ranked once 20 people have been shown it. `node tests/taste.test.mjs` checks the counting.
- **Addresses:** `/catalogue/#bridal` opens a variety, `/catalogue/#bridal/KJ-ABC123` one design. Both can be shared.
- **The sign-up form** at the bottom shows on both sides, unless its words mention wholesale: then only shop owners see it.
- **Two sides:** a retail message says they'd like to come and see the pieces at the shop; a wholesale one asks for rates and skips the questions.
- **The Back button** closes the photo, then the popup. Each step keeps its depth in `history.state`, so somebody who arrives on a shared link stays on the page.
- **Accessibility:** every target is at least 44 px, every button has words, it works with a keyboard and with text at 200%.
  Keep it that way: check changes with axe.

---

## Retired: the online shop and the trade page (black & gold, Dec 2026)

**The online shop is retired:** retail is sold only at the shop. `/shop` and `/product` lead to the homepage (302 in `_redirects`), the pages are
`old/shop-old.html` and `old/product-old.html`, and the Studio's sale editor is `old/studio-sale.js`. Saved sale items, launch settings and
launch-list leads are untouched, and the Worker still refuses reservations while `launch.shopOpen` is false. To bring it back, undo the
pull request "Retire the online shop".

**The trade page is gone** (it is `old/trade-old.html`). Wholesale is the brown side of the homepage, and `trade.html` only sends people
there, with its own title and picture for WhatsApp. What follows describes these pages as they were.

Pitch black, liquid gold and glass. The gold is a light champagne gold (`--g1`…`--g5`,
`--liquid`, `--satin` in `site/trade/trade.css`; the medallion's own golds are at the top of
`site/trade/logo3d/scene.js`). **Bodoni Moda** for display and the wordmark (a high-contrast Didone; its
optical-size axis thickens the hairlines at small sizes), **Manrope** for everything you read
and tap, and **Pinyon Script** (a copperplate) for one word only: the occasion in the hero title.
Colours, fonts and
radii are tokens at the top of `site/trade/trade.css`. Festivals tint the hero glow and the emblem's
fill light instead of recolouring the site.

| Page | Files |
|---|---|
| `/trade.html` | sends to the wholesale side of the homepage; the old page is in `old/` |
| Sale listing `/shop.html` (filters, sort) | `shop.html` |
| Sale product page `/product.html?id=…` | `product.html` |
| Studio / Admin | `studio.html`, `old/admin.html` (still use `site/studio/site.css`) |

Every public page loads `site/trade/trade.css` (the design system), `site/trade/fx.js` (the motion layer) and
`site/trade/store.js` (bag, launch board, forms, header, footer).

**The hero:** Studio's announcement (a pill, only when one is switched on) → a kicker line
(the festival and its date, or the address) → the title in two voices, JEWELLERY FOR in spaced
Bodoni capitals and the occasion in gold script → a small ornament → the line about the
pieces → buttons. Festivals fill the kicker, the occasion and the line from `old/festivals.js`; a
long occasion (Guru Nanak Jayanti) shrinks to fit its column rather than wrapping. Beneath it,
the trust row: the shop, online, today's hours, the address, each with a label.

**Trade page order:** hero (3D emblem, trust row) → launch board → collections → latest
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
the same light. The pill under it shows whether the shop is open (Studio → Contact hours).

It comes in three layers, so everyone gets something that turns:

1. **The still** (`site/trade/logo-3d.webp`, 600 px version for phones) is the first paint for everyone.
2. **The CSS coin.** `site/trade/fx.js` turns the still into a 3D-transformed coin: the front and back
   stills (`logo-3d-back.webp`), a stack of gold discs for the rim and a sweeping sheen. No
   WebGL, a few KB of script. Phones without a real GPU, Save-Data and reduced motion use it.
3. **The WebGL medallion** (`/logo3d.js`, ~145 KB gzipped: three.js plus `site/trade/logo3d/scene.js`).
   Loaded only after the page has loaded and the browser is idle, only with a real GPU and no
   Save-Data. It copies the coin's angle and speed until it has drawn, then takes over with a
   short cross-fade, so the turn carries on without a jump. If its median frame is slower than
   40 ms it hands back to the coin at the same angle. Capped at 60 fps; it pauses off-screen.

- **Reduced motion** (or Studio → Motion: Off): it never turns by itself, only when you turn
  it, and it comes to rest facing you. A tap does not flick it.
- **Changing the emblem:** edit `site/trade/logo3d/scene.js` (the lotus outlines are traced from
  `site/images/logo.png` in its pixel coordinates; materials and lights are at the top), then

  ```
  cd logo3d && npm install && npm run build && npm run poster
  cd .. && python3 tools/stamp.py
  ```

  `npm run poster` needs Playwright with Chromium; it rewrites the four `logo-3d*.webp`
  stills so the first paint, the CSS coin and the live medallion stay the same picture.
- **The letters** (the KJ and the back's text) are a subset of Bodoni Moda in
  `logo3d/bodoni-glyphs.json` (SIL OFL 1.1, licence in `logo3d/OFL-BodoniModa.txt`). Changing
  the wording means regenerating it: `npm i --no-save opentype.js @expo-google-fonts/bodoni-moda`
  then `npm run glyphs`.

**Rollback:** `git revert` the redesign commits and push (the new Worker serves the old
pages fine). `old/index-old.html` is the homepage from before October and still works.

## Performance (devices and smoothness)

- **Tiers.** A `<head>` script adds `html.lite` on phones with ≤4 GB memory or ≤4 cores,
  or with Save-Data on. `site/trade/fx.js` also adds it when the browser has **no real GPU** (Chrome
  falls back to software WebGL on blocklisted GPUs, and then the blur and glass composite
  in software too), and when the hero renders slower than ~21 fps. Lite keeps the gold
  look but drops the WebGL satin, backdrop blur and half the sparkles. The emblem stays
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
