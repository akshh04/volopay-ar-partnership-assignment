"""Turn video/script.md into a print-friendly video/script.pdf (A4).
Spoken lines are large; on-screen cues are small and grey, so the page reads like a teleprompter sheet.
Run:  python3 -I video/build_script_pdf.py      (needs Node with Playwright)
"""
import html, pathlib, re, subprocess, sys

here = pathlib.Path(__file__).resolve().parent
md = (here / "script.md").read_text()
fonts = (here.parent / "prototype" / "_build" / "fonts-proto.css").read_text()

def inline(t):
    t = html.escape(t, quote=False)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    t = re.sub(r"`(.+?)`", r"<code>\1</code>", t)
    t = t.replace("[YOUR NAME]", '<mark>[YOUR NAME]</mark>')
    t = t.replace("(optional)", '<span class="opt">optional</span>')
    return t

out, i, lines = [], 0, md.splitlines()
while i < len(lines):
    l = lines[i]
    if l.startswith("# "):
        out.append(f"<h1>{inline(l[2:])}</h1>")
    elif l.startswith("## "):
        out.append(f"<h2>{inline(l[3:])}</h2>")
    elif l.startswith("### "):
        out.append(f'<h3>{inline(l[4:])}</h3>')
    elif l.strip() == "---":
        out.append("<hr>")
    elif l.startswith("> "):
        block = []
        while i < len(lines) and lines[i].startswith("> "):
            block.append(f"<p>{inline(lines[i][2:])}</p>"); i += 1
        out.append('<div class="say">' + "".join(block) + "</div>"); continue
    elif l.startswith("**On screen:**"):
        out.append(f'<p class="cue">{inline(l)}</p>')
    elif l.startswith("|"):
        rows = []
        while i < len(lines) and lines[i].startswith("|"):
            cells = [c.strip() for c in lines[i].strip("|").split("|")]
            if not all(re.fullmatch(r"-+", c) for c in cells): rows.append(cells)
            i += 1
        head, body = rows[0], rows[1:]
        out.append("<table><thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in head) + "</tr></thead><tbody>"
                   + "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in body) + "</tbody></table>")
        continue
    elif l.startswith("- "):
        items = []
        while i < len(lines) and lines[i].startswith("- "):
            items.append(f"<li>{inline(lines[i][2:])}</li>"); i += 1
        out.append("<ul>" + "".join(items) + "</ul>"); continue
    elif l.strip():
        out.append(f'<p class="note">{inline(l)}</p>')
    i += 1

page = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Video script</title><style>
{fonts}
@page{{size:A4;margin:16mm 17mm 16mm}}
body{{font:400 11pt/1.45 'Anek Latin',system-ui,sans-serif;color:#18262F;font-variant-numeric:tabular-nums}}
h1{{font-size:22pt;font-weight:800;font-stretch:120%;margin:0 0 4mm;letter-spacing:-.01em}}
h2{{font-size:15pt;font-weight:700;font-stretch:115%;margin:7mm 0 2mm;break-after:avoid}}
h3{{font-size:12.5pt;font-weight:700;font-stretch:110%;margin:6mm 0 1.5mm;padding-top:2mm;border-top:1.5px solid #18262F;break-after:avoid}}
hr{{border:0;border-top:1px solid #D8E1D4;margin:6mm 0}}
.note{{margin:0 0 2mm;font-size:10pt;color:#5A6763}}
.cue{{margin:0 0 3mm;font-size:9.6pt;color:#5A6763;background:#F5F8F2;border-left:3px solid #B5C4B0;padding:2mm 3mm;break-after:avoid}}
.cue b{{color:#18262F}}
.say{{margin:0 0 2mm}}
.say p{{margin:0 0 2.6mm;font-size:13.5pt;line-height:1.45;break-inside:avoid}}
mark{{background:#FFE45C;padding:0 1mm}}
.opt{{font-size:9pt;font-weight:600;color:#5A6763;border:1px solid #B5C4B0;border-radius:2px;padding:0 1.5mm;margin-right:1.5mm;vertical-align:2px}}
table{{border-collapse:collapse;width:100%;font-size:10.5pt;margin:2mm 0 4mm}}
th,td{{text-align:left;padding:1.6mm 2mm;border-bottom:1px solid #D8E1D4}}
th{{border-bottom:1.5px solid #18262F;font-weight:600}}
ul{{margin:0;padding-left:5mm;font-size:10.5pt}} li{{margin:0 0 1.5mm}}
code{{font-size:9.5pt;background:#F5F8F2;padding:0 1mm}}
</style></head><body>{''.join(out)}</body></html>"""
(here / "script.html").write_text(page)
js = f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch();const p=await b.newPage();
await p.goto('file://{here}/script.html');await p.evaluate(()=>document.fonts.ready);
await p.pdf({{path:'{here}/script.pdf',format:'A4',printBackground:true,preferCSSPageSize:true,displayHeaderFooter:true,
headerTemplate:'<span></span>',footerTemplate:'<div style="font-size:8px;width:100%;text-align:center;color:#5A6763">Volopay AR video script · page <span class=pageNumber></span> of <span class=totalPages></span></div>',
margin:{{top:'16mm',bottom:'16mm',left:'17mm',right:'17mm'}}}});await b.close();}})();"""
(here / "_pdf.js").write_text(js)
subprocess.run(["node", str(here / "_pdf.js")], check=True)
(here / "_pdf.js").unlink(); (here / "script.html").unlink()
from pypdf import PdfReader
print("script.pdf pages:", len(PdfReader(str(here / "script.pdf")).pages))
