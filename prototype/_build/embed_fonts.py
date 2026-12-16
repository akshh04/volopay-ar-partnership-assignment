"""Fetch Google Fonts CSS, keep the latin + latin-ext subsets (latin-ext carries the rupee sign),
cut latin-ext down to the rupee sign, and write them as base64 @font-face rules so index.html stays a single offline file.

Usage: python3 -I embed_fonts.py <out_css> <css2 family spec> [<css2 family spec> ...]
Prototype:  python3 -I embed_fonts.py fonts-proto.css "Anek+Latin:wdth,wght@100..125,400..800" "IBM+Plex+Mono:wght@400"
(fonts.css, used by docs/build_docs.py, holds the older Bricolage + Plus Jakarta faces; leave it as is.)
"""
import re, sys, io, base64, urllib.request, pathlib
from fontTools.ttLib import TTFont
from fontTools import subset as ftsubset

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA)).read()
out, specs = pathlib.Path(sys.argv[1]), sys.argv[2:]
blocks, seen = [], set()
for spec in specs:
    css = get("https://fonts.googleapis.com/css2?display=swap&family=" + spec).decode()
    for m in re.finditer(r"/\* ([\w-]+) \*/\s*(@font-face \{.*?\})", css, re.S):
        subset, face = m.group(1), m.group(2)
        if subset not in ("latin", "latin-ext"):
            continue
        url = re.search(r"url\((https://[^)]+)\)", face).group(1)
        if url in seen:
            continue
        seen.add(url)
        data = get(url)
        if subset == "latin-ext":
            # Only the rupee sign is needed from latin-ext: cut the face down to that one glyph.
            if "Mono" in face:
                continue
            font = TTFont(io.BytesIO(data)); opts = ftsubset.Options(); opts.flavor = "woff2"; opts.layout_features = ["*"]
            sub = ftsubset.Subsetter(opts); sub.populate(unicodes=[0x20B9]); sub.subset(font)
            bio = io.BytesIO(); font.flavor = "woff2"; font.save(bio); data = bio.getvalue()
            face = re.sub(r"unicode-range: [^;]+;", "unicode-range: U+20B9;", face)
        b64 = base64.b64encode(data).decode()
        blocks.append(re.sub(r"url\([^)]+\)", f"url(data:font/woff2;base64,{b64})", face))
out.write_text("\n".join(blocks))
print(len(blocks), "faces,", out.stat().st_size // 1024, "KB")
