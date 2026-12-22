# Kamal Jewellers

The website of Kamal Jewellers (Sadar Bazar, Delhi), with a self-serve admin panel
for editing text, managing photos and reading enquiries.

> **Deploying?** See **[DEPLOY.md](DEPLOY.md)**. The website updates automatically
> on push, but `worker.js` must be deployed by hand in the Cloudflare dashboard —
> everything under `/api/*` stays stale until you do.
> (`SETUP.md` is outdated; it describes an old Supabase backend.)
>
> **Leads → Karamkaro:** see **[ERP-INTEGRATION.md](ERP-INTEGRATION.md)**.

- **Homepage:** `index.html`, `brand.css`, `brand.js`, `film.js`. The brand site, "The bank has enough jewellery."
  It sells nothing: no prices, bag or lead forms. See "The brand site" in DEPLOY.md.
- **Trade page:** `trade.html`. The previous homepage, with the launch list, collections and wholesale form.
- **Admin panel:** `admin.html` — password login, content editor, photo upload with
  cropping, enquiry inbox.
- **Backend:** Supabase (free) — content + enquiries (Postgres) and photos (Storage),
  secured with Row-Level Security.
- **Hosting:** Cloudflare Pages (static, free), deployed from `main`.

## Quick start
See **[SETUP.md](SETUP.md)** for the full 15-minute, one-time setup.

Until you add Supabase keys to `config.js`, the site runs in **demo mode**:
default content shows and the enquiry form just pretends to send. Everything is
previewable that way.

```bash
python3 -m http.server 4321   # then open http://localhost:4321
```
