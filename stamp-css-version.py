#!/usr/bin/env python3
"""
Stamp site.css's content hash onto every <link> that loads it (and the same for
motion.js and content-defaults.js on their <script> tags).

Why this exists
---------------
The live site serves HTML with `Cache-Control: max-age=600` (and Cloudflare
leaves it DYNAMIC), but site.css comes back with `max-age=14400` and
`cf-cache-status: HIT` — four hours, cached at the edge AND in the browser.

So after a deploy visitors get the NEW html paired with the OLD stylesheet,
and the site looks unchanged or subtly broken for hours. Bumping a version
in the URL sidesteps it: the HTML is fresh within minutes, and a changed
`?v=` makes both Cloudflare and the browser treat the CSS as a new file.

Usage: run it after changing site.css, before committing.
    python3 stamp-css-version.py
"""
import hashlib
import pathlib
import re
import sys

root = pathlib.Path(__file__).parent
# site.css was the original problem; motion.js and content-defaults.js have the
# same 4-hour edge cache and are just as capable of pairing new HTML with old code.
# (file, attribute, name as written in the HTML)
ASSETS = [("site.css", "href", "site.css"), ("motion.js", "src", "motion.js"),
          ("content-defaults.js", "src", "content-defaults.js"),
          ("home.css", "href", "home.css"),
          ("brand.css", "href", "brand.css"), ("brand.js", "src", "brand.js"), ("film.js", "*", "film.js"), ("look.js", "src", "look.js"), ("art.js", "src", "art.js"), ("catalogue.css", "href", "catalogue.css"), ("catalogue.js", "src", "catalogue.js"), ("varieties.js", "src", "varieties.js"), ("home.js", "src", "home.js"),
          ("store.js", "src", "store.js"), ("track.js", "src", "track.js"), ("logo.png", "src", "logo.png"), ("emblem.svg", "src", "emblem.svg"), ("icon.svg", "href", "icon.svg"),
          # the motion layer and the 3D emblem (fx.js loads it from data-logo3d) with its stills;
          # "*" stamps the name wherever it stands in an attribute, srcset lists included
          ("fx.js", "src", "fx.js"), ("logo3d.js", "*", "logo3d.js"),
          ("logo-3d.webp", "*", "logo-3d.webp"), ("logo-3d-600.webp", "*", "logo-3d-600.webp"),
          ("logo-3d-back.webp", "*", "logo-3d-back.webp"), ("logo-3d-back-600.webp", "*", "logo-3d-back-600.webp")]
PAGES = [root / "index.html", root / "trade.html", root / "shop.html", root / "studio.html",
         root / "product.html", root / "catalogue" / "index.html", root / "index-old.html", root / "admin.html"]

for name, _, _ in ASSETS:
    if not (root / name).exists():
        sys.exit(f"{name} not found next to this script")

for name, attr, ref in ASSETS:
    digest = hashlib.sha256((root / name).read_bytes()).hexdigest()[:10]
    if attr == "*":
        # the name anywhere in an attribute value: after a quote, a space or a comma, before the same
        pattern = re.compile(rf'([",\s])((?:\.\./)?{re.escape(ref)})(?:\?v=[0-9a-f]*)?(?=[",\s])')
    else:
        # Matches href="site.css", "../site.css", and any existing ?v=... stamp
        pattern = re.compile(rf'({attr}=")((?:\.\./)?{re.escape(ref)})(?:\?v=[^"]*)?(")')
    changed = []
    for page in PAGES:
        if not page.exists():
            continue
        text = page.read_text()
        if attr == "*":
            # only inside tags (never comments or text): <img ... srcset="a.webp 600w, b.webp 1000w">
            n = 0
            def in_tag(m):
                global n
                out, k = pattern.subn(rf'\1\2?v={digest}', m.group(0)); n += k
                return out
            stamped = re.sub(r'<[a-zA-Z][^>]*>', in_tag, text)
        else:
            stamped, n = pattern.subn(rf'\1\2?v={digest}\3', text)
        if n and stamped != text:
            page.write_text(stamped)
            changed.append(f"{page.relative_to(root)} ({n} ref{'s' if n > 1 else ''})")
    print(f"{name} hash: {digest}")
    print("  updated: " + (", ".join(changed) if changed else "nothing (already current)"))

# Stamp a visible build marker into Studio's top bar.
#
# Cached pages have repeatedly looked like "the deploy didn't work". A stamp
# you can read off the screen settles it in seconds: if the number on screen
# is older than the newest build, it's a stale page, not a failed deploy.
import datetime
studio = root / "studio.html"
if studio.exists():
    build = datetime.datetime.now().strftime("%d %b %H:%M")
    text = studio.read_text()
    stamped, n = re.subn(
        r'(<span class="build" id="buildStamp"[^>]*>)[^<]*(</span>)',
        rf'\g<1>build {build}\g<2>',
        text,
    )
    if n:
        studio.write_text(stamped)
        print(f"build stamp: {build}")
    else:
        print("build stamp: marker not found in studio.html — skipped")
