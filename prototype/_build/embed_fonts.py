"""Download latin + latin-ext subsets of the two Google Fonts used by the prototype
and write them as base64 @font-face rules to fonts.css (so index.html is a single offline file).
Usage: python3 -I embed_fonts.py <css_dir> <out_css>"""
import re, sys, base64, urllib.request, pathlib

css_dir, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
blocks = []
seen = set()
RANGE = {"Plus Jakarta Sans": "400 700", "Bricolage Grotesque": "600 800"}  # variable fonts: one file serves all weights
for css in sorted(css_dir.glob("css_*.css")):
    text = css.read_text()
    for m in re.finditer(r"/\* ([\w-]+) \*/\s*(@font-face \{.*?\})", text, re.S):
        subset, face = m.group(1), m.group(2)
        if subset not in ("latin", "latin-ext"):
            continue
        url = re.search(r"url\((https://[^)]+)\)", face).group(1)
        if url in seen:
            continue
        seen.add(url)
        fam = re.search(r"font-family: '([^']+)'", face).group(1)
        face = re.sub(r"font-weight: \d+", f"font-weight: {RANGE[fam]}", face)
        data = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})).read()
        b64 = base64.b64encode(data).decode()
        face = re.sub(r"url\([^)]+\)", f"url(data:font/woff2;base64,{b64})", face)
        blocks.append(face)
out.write_text("\n".join(blocks))
print(len(blocks), "faces,", out.stat().st_size // 1024, "KB")
