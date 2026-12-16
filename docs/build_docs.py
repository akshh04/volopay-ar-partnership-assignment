"""Build docs: inline fonts + base.css into each *.src.html, write *.html, export *.pdf with Playwright.
Run:  python3 -I docs/build_docs.py
"""
import pathlib, subprocess, sys
here = pathlib.Path(__file__).resolve().parent
fonts = (here.parent / "prototype" / "_build" / "fonts.css").read_text()
base = (here / "base.css").read_text()
names = sys.argv[1:] or ["plan", "brochure"]
for n in names:
    src = (here / f"{n}.src.html").read_text()
    out = src.replace("/*FONTS*/", fonts).replace("/*BASE*/", base)
    (here / f"{n}.html").write_text(out)
    print("built", n, len(out) // 1024, "KB")
js = f"""
const {{chromium}} = require('playwright');
(async()=>{{
  const b = await chromium.launch(); 
  for (const n of {names!r}) {{
    const p = await b.newPage();
    await p.goto('file://{here}/'+n+'.html'); await p.evaluate(()=>document.fonts.ready);
    await p.pdf({{path:'{here}/'+n+'.pdf', format:'A4', printBackground:true, preferCSSPageSize:true}});
    await p.close();
  }}
  await b.close();
}})();
"""
(here / "_export.js").write_text(js)
subprocess.run(["node", str(here / "_export.js")], check=True)
(here / "_export.js").unlink()
from pypdf import PdfReader
for n in names:
    print(n, "pages:", len(PdfReader(str(here / f"{n}.pdf")).pages))
