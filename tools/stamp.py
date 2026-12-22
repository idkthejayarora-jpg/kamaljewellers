#!/usr/bin/env python3
"""
Stamp every file a page loads with a hash of its contents: site/home/brand.css?v=1a2b3c4d5e

Why: the live site keeps CSS, scripts and pictures in its cache for hours but pages only for minutes. Without a
fresh ?v= a visitor gets the new page with the old styles, and the site looks unchanged or broken after a change.

Run it after changing anything under site/, before committing:   python3 tools/stamp.py

It also stops with an error if a page names a file that isn't there, and writes the time into Studio's top bar, so
a page that looks old can be told apart from a deploy that failed.
"""
import datetime
import hashlib
import pathlib
import re
import sys

root = pathlib.Path(__file__).resolve().parent.parent
pages = sorted(root.glob("*.html")) + [root / "catalogue" / "index.html"] + sorted((root / "old").glob("*.html"))
FILE = re.compile(r'(?<=["\s,])((?:\.\./)?site/[\w./-]+\.(?:css|js|webp|png|jpg|svg))(?:\?v=[0-9a-f]*)?(?=["\s,])')
hashes, missing = {}, []


def stamp(ref, page):
    file = (page.parent / ref).resolve()
    if file not in hashes:
        if not file.exists():
            missing.append(f"{page.relative_to(root)} names {ref}, which isn't there")
            return ref
        hashes[file] = hashlib.sha256(file.read_bytes()).hexdigest()[:10]
    return f"{ref}?v={hashes[file]}"


for page in pages:
    text = page.read_text()
    # only inside tags, never in comments or text; srcset lists included
    new = re.sub(r"<[a-zA-Z][^>]*>", lambda tag: FILE.sub(lambda m: stamp(m[1], page), tag[0]), text)
    if page.name == "studio.html" and new != text:
        now = datetime.datetime.now().strftime("%d %b %H:%M")
        new = re.sub(r'(<span class="build" id="buildStamp"[^>]*>)[^<]*(</span>)', rf"\g<1>build {now}\g<2>", new)
    if new != text and not missing:
        page.write_text(new)
        print("updated", page.relative_to(root))
if missing:
    sys.exit("\n".join(missing))
print(f"{len(hashes)} files stamped in {len(pages)} pages")
