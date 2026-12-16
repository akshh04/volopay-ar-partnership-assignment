"""Inline fonts-proto.css into index.src.html -> ../index.html and the repo-root index.html (single offline file)."""
import pathlib
here = pathlib.Path(__file__).parent
src = (here / "index.src.html").read_text()
fonts = (here / "fonts-proto.css").read_text()  # fonts.css stays for docs/build_docs.py
assert "/*FONTS*/" in src
out = src.replace("/*FONTS*/", fonts)
(here.parent / "index.html").write_text(out)
# GitHub Pages serves the repo root, so the site is the prototype alone.
(here.parent.parent / "index.html").write_text(out)
print("built", (here.parent / "index.html").stat().st_size // 1024, "KB")
