# Website ↔ Karamkaro integration

How leads get from the website into Karamkaro, what is built in this repo, and what
Karamkaro has to build to use it. Karamkaro's code is not in this repo; everything
said about its side below is a requirement or a question, not a description.

---

## 1. Where things stand

**Before this change**, the Worker sent Karamkaro one shape of lead (`lead.created`, nine
fields: `id, created_at, name, phone, email, interest, message, status, piece`). Every
lead was free text: a reservation, a wholesale buyer and someone asking about bangles all looked
the same, and the shop had to read the message to find out what was wanted. Leads that failed
to send waited in KV and were retried. Nothing came back from Karamkaro except the product feed.

**What was missing:**

| Gap | Consequence |
|---|---|
| No lead type | Karamkaro can't route a ₹7,000 reservation differently from a newsletter sign-up |
| No structured items or prices | Staff re-type orders from a WhatsApp message; prices aren't checked |
| No stable reference | The customer's WhatsApp message can't be matched to the website lead |
| Phone numbers as typed | `98765 43210`, `+91-98765-43210` and `098765 43210` become three customers |
| No source data | You can't tell which Instagram post or campaign brought a buyer |
| No delivery status | A lead Karamkaro refused looked identical to one it accepted |
| No history | Leads from before the connection was switched on never reached Karamkaro |

---

## 2. Target architecture

Karamkaro is the system of record for **customers, leads, orders and stock**. The website
captures leads and shows what Karamkaro publishes; it doesn't keep its own customer database.

```
 Visitor ──► website (GitHub Pages) ──► Worker /api/enquiries
                                          │  1. validate, price reservations from saved sale items
                                          │  2. store in D1 (enquiries + lead_details)   ◄── never lost
                                          │  3. POST lead.created v2 ──────────────────► Karamkaro
                                          │       signed, idempotent; retried for 7 days     │
                                          │                                                 │
                     Studio (leads inbox) ◄┘ shows kind, ref, items, delivery status         │
                                                                                            │
 Phase 3:  website ◄── feed (designs, sale pieces, stock) ◄─────────────────────────────────┤
           Worker  ◄── lead.updated / stock.updated / feed.updated (signed webhooks) ◄──────┘
```

---

## 3. Phase 1: built in this repo

### 3.1 Lead kinds

| `kind` | Comes from | Ref |
|---|---|---|
| `reservation` | The bag on the sale pages: pieces, quantities, collect or delivery | `R-XXXXXX` |
| `wholesale` | "Buying for your shop?" form: business, city, GSTIN, volume | `L-XXXXXX` |
| `piece` | "Ask about this design" on a latest-designs photo | `L-XXXXXX` |
| `popup` | The welcome popup | `L-XXXXXX` |
| `waitlist` | The "launching soon" board: name and WhatsApp number only, with the UTM source if the visitor came from a tagged link | `L-XXXXXX` |
| `enquiry` | Everything else | `L-XXXXXX` |

Old pages that send no `kind` still work: the Worker infers `piece` from a piece reference and
`popup` from the popup's interest text.

The ref is shown to the customer after they submit and is pre-filled into the "Also send on
WhatsApp" message, so a WhatsApp chat can be matched to its lead by searching for `R-4F2A9C`.

While the online shop is closed (Studio → Settings → Online shop launch, `launch.shopOpen`
false) the Worker refuses reservations with `403 {"closed": true}`; the pages don't offer the
bag then anyway. Launch-list sign-ups (`waitlist`) are how the pre-launch campaign is measured,
so Karamkaro should keep their `utm_*` context: it is the only record of which channel
(WhatsApp share, in-store QR, Instagram) brought each person.

### 3.2 Reservations are priced by the server

The browser sends only `{id, qty}` per piece. The Worker looks each piece up in the saved sale
items and:

- drops pieces that are hidden or out of stock (and tells the page, which removes them from the bag),
- caps each quantity at the stock figure (and at 50), merges duplicates, takes at most 20 lines,
- prices each line from the saved MRP and discount, ignoring any price in the request,
- answers `409` if nothing is left to reserve, and stores nothing.

So a reservation that reaches Karamkaro states what the shop is actually charging.

### 3.3 The request

```
POST <Karamkaro receiving URL>            (set in Studio → Settings)
Content-Type: application/json
Authorization: Bearer <connection token>
Idempotency-Key: <lead.id>
X-Kamal-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(token, "<t>.<raw body>")>
```

```json
{
  "source": "kamal-jewellers",
  "type": "lead.created",
  "version": 2,
  "lead": {
    "id": "6f1c…", "created_at": "2026-12-02T09:14:03.120Z",
    "name": "Asha", "phone": "98765 43210", "email": null,
    "interest": "Reservation · 1 piece",
    "message": "Reservation R-4F2A9C\n1 × Rani Haar Kundan Necklace Set [KJ-NK-114] @ ₹3,360 = ₹3,360\n…",
    "status": "new",

    "kind": "reservation", "ref": "R-4F2A9C", "phone_e164": "+919876543210",
    "items": [
      { "id": "s1", "sku": "KJ-NK-114", "name": "Rani Haar Kundan Necklace Set",
        "qty": 1, "unit_price": 3360, "mrp": 4800, "line_total": 3360 }
    ],
    "total": 3360, "currency": "INR", "preference": "collect",
    "context": { "page": "/product.html?id=s1", "landing": "/", "referrer": "l.instagram.com",
                 "utm_source": "instagram", "device": "mobile",
                 "city": "Delhi", "region": "Delhi", "country": "IN" }
  }
}
```

A wholesale lead carries `"business": { "name", "city", "gst", "volume" }` instead of `items`.
`gst` is uppercased and checked against the GSTIN format; anything that doesn't match is sent
as `null` rather than passed through. A `piece` lead carries `"piece": { "ref": "KJ-0A1B2C" }`.

| Field | Notes |
|---|---|
| The first nine fields | Exactly the version-1 fields, unchanged. A v1 receiver can read a v2 lead |
| `message` | Always human-readable. For reservations and wholesale it is composed by the Worker from the structured fields, with the customer's own words as `Note:` / `Message:` |
| `phone_e164` | `+91…` for Indian mobiles however they were typed; other numbers written with `+` or `00` keep their country code; anything else is `null`, for a person to read |
| `items[].unit_price`, `total` | Whole rupees, from saved sale items (§3.2) |
| `context` | Only on forms the visitor chose to send. Referrer is cut to its host; city/region/country are the ones Cloudflare attaches. No IP address is stored or sent |

### 3.4 Delivery: what each response means

| Karamkaro answers | Website does | Studio shows |
|---|---|---|
| `2xx` | Done | In Karamkaro |
| `400` or `422` to a **v2** lead | Sends the same lead again in the exact v1 shape. If that works, sends v1 for the next 24 hours | Status of the v1 attempt |
| `400`, `409`, `413` | Stops; sending it again can't help | Karamkaro refused (hover for the code) |
| `401`, `403`, `5xx`, a redirect, a timeout, no connection | Queues it; retried on every scheduled run for 7 days, same ID | Waiting to send |
| Connection switched off in Studio | Keeps the lead in the inbox only | Not sent (connection off) |

The lead is in D1 before any of this happens, so nothing a visitor submits is lost when
Karamkaro is down, misconfigured or refusing.

The `401`/`403` row is deliberate: a wrong token is fixable, and once it is fixed in Studio
the queued leads go through on the next run.

### 3.5 Sending older leads

Studio → Settings → Karamkaro → **Send older leads to Karamkaro** sends every lead from the
last 90 days that isn't marked as sent, newest first, 15 per request (under the Worker's
subrequest limit), until none are left. Leads that were already handled in Studio carry
`"website_status": "done"`. Running it twice is safe: Karamkaro already de-duplicates by
lead ID, and leads marked sent are skipped.

### 3.6 Files

| File | What changed |
|---|---|
| `worker/worker.js` | Kinds, refs, server pricing, v2 payload with v1 fallback, signature and idempotency headers, delivery status, backfill (`POST /api/notify/backfill`) |
| `worker/schema.sql` | `lead_details` table (also created automatically on first use) |
| `site/trade/store.js` | Bag, reservation form, wholesale form, attribution capture |
| `studio.html` | Lead cards show kind, ref, items, business, delivery status; backfill button; sale item category |
| `leads.test.mjs` | `node leads.test.mjs` covers pricing, tampering, v1 fallback, retries, signature, backfill |

---

## 4. Phase 2: what Karamkaro needs to build

In order of value. None of it is required for Phase 1 to work; until it's done, Karamkaro
either ignores the new fields (nothing breaks) or rejects them (the v1 fallback takes over).

1. **Accept the v2 fields.** Store at least `kind`, `ref`, `phone_e164`, `items`, `total`,
   `business`. If the endpoint validates strictly, allow unknown fields first. That alone
   stops the v1 fallback.
2. **One customer per `phone_e164`.** Match an incoming lead to an existing customer before
   creating one. This is the change that makes "repeat buyer" and "customer value" mean anything.
3. **Reservation → held order.** Create a draft order with the lines (by `sku`), mark the
   pieces held for a fixed time (48 hours is a reasonable start), and show `ref` to staff.
   An unconfirmed hold should expire and release the stock.
4. **Wholesale → B2B pipeline**, with business name, city and GSTIN on the account.
5. **Verify the signature** and refuse anything older than 5 minutes:
   ```js
   const m = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(req.headers['x-kamal-signature'] || '');
   if (!m || Math.abs(Date.now() / 1000 - Number(m[1])) > 300) return res.status(401).end();
   const want = crypto.createHmac('sha256', TOKEN).update(m[1] + '.' + rawBody).digest();
   if (!crypto.timingSafeEqual(Buffer.from(m[2], 'hex'), want)) return res.status(401).end();
   ```
   Sign over the **raw** body bytes, before any JSON parsing. The signature uses the same
   token as the bearer header, so it adds no new secret. What it adds is protection against
   a replayed or altered request. Do this before Phase 3, which reuses the scheme in the other direction.
6. **Answer with Karamkaro's own ID**, `{"ok": true, "karamkaro_id": "…"}`. The website
   doesn't store it yet; storing it in `lead_details` is a small Worker change once it exists.

---

## 5. Phase 3: two-way

Not built. Each item needs Karamkaro to send, and the Worker to receive, signed events at a
new endpoint, `POST /api/erp/events` (same `X-Kamal-Signature` scheme, its own secret).

| Event | Website does with it |
|---|---|
| `lead.updated {lead_id, status: contacted / reserved / sold / no_show / lost}` | Studio shows the real outcome; the site can measure conversion from visit to sale |
| `stock.updated {sku, stock}` | Sale pieces sell out on the site the moment they sell in the shop |
| `feed.updated {}` | Refreshes the latest-designs feed now, not on the next scheduled run |

**Sale pieces from Karamkaro.** Today the sale items (name, SKU, price, stock, photos) are
typed into Studio, so stock exists in two places and will drift. A reservation for a piece
that sold in the shop yesterday is the predictable failure. The fix is for Karamkaro's
existing feed to publish a `sale` section in the shape `site/trade/store.js` already reads, with the
Worker pricing reservations from that instead of Studio. Studio's sale editor then becomes
read-only or goes away. Do this only if Karamkaro tracks stock per SKU (see §6).

**Online payment** belongs after stock sync, not before. Taking money for a piece the shop
can't guarantee turns a missed reservation into a refund. The counter-argument is that
reservations with no deposit get no-shows; the hold expiry in Phase 2 handles that more
cheaply than a payment gateway does.

---

## 6. Open questions that change the plan

1. **Does Karamkaro's lead endpoint reject unknown fields?** Watch the first reservation in
   Studio. "In Karamkaro" with no fallback means v2 was accepted. Check that Karamkaro
   stored the new fields rather than silently dropping them.
2. **Does Karamkaro track stock per SKU?** If yes, Phase 3's sale-from-ERP is cheap and worth
   doing first. If no, keep Studio as the stock source and skip stock sync.
3. **Is Karamkaro on the WhatsApp Business API** (or anything that can send template
   messages)? If yes, it can confirm a reservation to the customer automatically, quoting the ref.
4. **Do you deliver?** The bag offers "Ask about delivery". If the answer is always no,
   remove the option rather than collect leads you'll turn down.
5. **Do wholesale buyers get different prices?** If so, that price list has to live in
   Karamkaro before the site can show trade prices to anyone.

---

## 7. Privacy

What's collected is what the visitor types plus the page, landing page, referrer host, UTM
tags, device type and the city Cloudflare attaches, and only when they send a form. Each form
says what happens next (a WhatsApp reply). If these numbers will also be used for broadcast
marketing, add an explicit opt-in to the forms first. India's DPDP Act ties consent to a
stated purpose, and "reply to my enquiry" is not "send me offers".

---

## 8. Deploy checklist

1. **Deploy `worker/worker.js` first** (Cloudflare dashboard → paste → Deploy; see DEPLOY.md).
   The new Worker accepts the old pages, so this order is always safe. The new pages also
   cope with the old Worker. A reservation sent to it is stored with its pieces written into
   the message, without server pricing or a ref.
2. Optional: run `worker/schema.sql` in the D1 console. `lead_details` is created on first use otherwise.
3. Merge and push the site.
4. Studio → Settings → Karamkaro → **Send test**.
5. Make a real test reservation from a phone and check its badge in the Studio leads inbox.
6. **Send older leads to Karamkaro** once.
7. In Studio's sale section, give each piece a category so the sale page's filters appear.
