"""Build partner_list.xlsx and partner_list.csv from firms.py. Run: python3 -I build_sheet.py"""
import csv, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.table import Table, TableStyleInfo
import firms as D

here = pathlib.Path(__file__).parent
IND, INK = "4A47F0", "16153A"
FILL = {"High": ("E2F5EC", "0B7F57"), "Medium": ("FFF0DB", "B85F00"), "Low": ("EEF0F6", "5F6480")}
thin = Side(style="thin", color="E2E4F0")
wrap = Alignment(wrap_text=True, vertical="top")

heads = ["Rank", "Firm", "City", "Type of firm", "Why they're a good fit", "Contact", "Role", "LinkedIn",
         "How the contact was verified", "Confidence", "Value", "Score /20", "SME fit", "AR relevance", "Reach", "Reachability"]
rows = [[f["rank"], f["firm"], f["city"], f["kind"], f["why"], f["name"], f["role"], f["url"], f["source"], f["conf"],
         f["value"], f["total"], f["S"], f["A"], f["R"], f["C"]] for f in D.FIRMS]

# ---- CSV
with open(here / "partner_list.csv", "w", newline="", encoding="utf-8") as fh:
    w = csv.writer(fh); w.writerow(heads); w.writerows(rows)

# ---- XLSX
wb = Workbook()
ws = wb.active; ws.title = "Partner list"
ws.append(heads)
for r in rows: ws.append(r)
widths = [6, 26, 20, 28, 70, 24, 28, 44, 48, 34, 9, 10, 9, 12, 8, 12]
for i, wd in enumerate(widths, 1): ws.column_dimensions[chr(64 + i)].width = wd
for c in ws[1]:
    c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor=IND)
    c.alignment = Alignment(wrap_text=True, vertical="center")
ws.row_dimensions[1].height = 30
for row in ws.iter_rows(min_row=2):
    for c in row: c.alignment = wrap; c.border = Border(bottom=thin)
    link = row[7]; link.hyperlink = link.value; link.font = Font(color=IND, underline="single")
    v = row[10]; bg, fg = FILL[v.value]
    v.fill = PatternFill("solid", fgColor=bg); v.font = Font(bold=True, color=fg)
    v.alignment = Alignment(horizontal="center", vertical="top")
    row[0].alignment = Alignment(horizontal="center", vertical="top")
    row[1].font = Font(bold=True)
    if row[0].value == 1:
        for c in row[:2]: c.fill = PatternFill("solid", fgColor="ECEBFF")
ws.freeze_panes = "C2"
ws.auto_filter.ref = ws.dimensions
ws.sheet_view.zoomScale = 100

# ---- Top target
t = wb.create_sheet("Number one pick")
top = D.FIRMS[0]
lines = [
 ("Number one target", f"{top['firm']}  ({top['name']}, {top['role']})"),
 ("LinkedIn", top["url"]),
 ("Why them", "They run the finances of SMEs and startups as a shared CFO: about 550 client engagements since 2012 across India, the UAE and the USA (self-reported), so late payments and cash flow are their clients' daily problem and part of their own deliverable. One founder-led firm can put an AR tool in front of hundreds of B2B clients through its CFOs, and the Contetra combination (Nov 2026, confirmed on CFO Bridge's website) adds finance-transformation and technical-accounting staff to the same team. The timing also helps: they are rebuilding one service catalogue now."),
 ("Why not Patron Accounting (#2)", "Best pure bookkeeping fit and also founder-led, but a smaller and more Zoho-centred footprint. First backup."),
 ("Why not SuperCFO / PKC / BSMART / Zolvit", "All score High. SuperCFO is a close second on the CFO model, with a smaller network. PKC has the strongest MSME and manufacturing fit but a LinkedIn profile to confirm. BSMART is smaller and UK-leaning. Zolvit has the biggest reach but may build invoicing itself."),
 ("Why not the large firms", "BDO, RSM, Forvis Mazars and Grant Thornton have reach, but they are slow to onboard and their clients are mostly larger than the SMEs AR is built for."),
 ("Open check", "CFO Bridge's website and the founder's LinkedIn post confirm the Contetra combination (Nov 2026) and the site still uses the CFO Bridge name. No independent press coverage. Re-check Srinivasan V Swamy's title before sending anything."),
 ("What would change this", "If Volopay wants pure volume over depth, pick Zolvit. If it wants the cleanest bookkeeping hand-off, pick Patron."),
]
for k, v in lines: t.append([k, v])
t.column_dimensions["A"].width = 34; t.column_dimensions["B"].width = 120
for row in t.iter_rows():
    row[0].font = Font(bold=True, color=INK); row[0].alignment = wrap; row[1].alignment = wrap
t["B2"].hyperlink = t["B2"].value; t["B2"].font = Font(color=IND, underline="single")

# ---- Method
m = wb.create_sheet("How firms were scored")
m.append(["Criterion", "What it asks", "0 means", "5 means"])
for r in [
 ("SME fit", "Does the firm serve Indian B2B SMEs that sell on 30-60 day credit?", "Enterprise or individual clients only", "Core client base is SMEs with credit terms"),
 ("AR relevance", "Does the firm run or advise on clients' books, cash flow or collections?", "Audit or tax only", "Runs bookkeeping or acts as the client's CFO"),
 ("Reach", "Client count, offices or network that could carry a new product", "One person", "National network or thousands of clients"),
 ("Reachability", "Is the decision-maker identifiable and likely to engage?", "Very large, layered firm", "Founder-led, active on LinkedIn"),
]: m.append(list(r))
m.append([]); m.append(["Value tiers", "High: 16-20.  Medium: 12-15.  Low: 11 or below."])
m.append(["Caveat", "Scores are the author's judgement from public sources, not Volopay data. Client counts are self-reported by the firms."])
for c in m[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor=IND)
for col, wd in zip("ABCD", [20, 62, 36, 44]): m.column_dimensions[col].width = wd
for row in m.iter_rows(min_row=2):
    for c in row: c.alignment = wrap

# ---- Excluded
x = wb.create_sheet("Researched, not included")
x.append(["Firm", "City", "Why it is not on the list"])
for r in D.EXCLUDED: x.append(list(r))
for c in x[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor=IND)
for col, wd in zip("ABC", [30, 22, 110]): x.column_dimensions[col].width = wd
for row in x.iter_rows(min_row=2):
    for c in row: c.alignment = wrap

# ---- Notes
n = wb.create_sheet("Notes")
for r in [
 ["Method", "Contacts were found through public web search only. For each, I looked for the person and role on a firm page or press item, then for a LinkedIn profile URL that appeared in a LinkedIn search result. No one was contacted and no LinkedIn account was used."],
 ["Re-verified", "All 25 LinkedIn URLs were checked again on 16 Dec 2026: each exact URL appeared in a LinkedIn search result under the contact's name and firm. Five titles were corrected that day (Treelife, BDO India, Pipara & Co, Patron Accounting, AKM Global note)."],
 ["Please re-check", "Titles change. Open each LinkedIn link before the video and confirm the role. Rows marked Medium confidence have a specific flag in the Confidence column."],
 ["Client counts", "Figures such as '500+ clients' and '10,000+ businesses' come from the firms' own sites or interviews and are not independently audited."],
]: n.append(r)
n.column_dimensions["A"].width = 18; n.column_dimensions["B"].width = 120
for row in n.iter_rows():
    row[0].font = Font(bold=True); row[0].alignment = wrap; row[1].alignment = wrap

wb.save(here / "partner_list.xlsx")
from collections import Counter
print(len(rows), "firms", dict(Counter(f["value"] for f in D.FIRMS)))
for f in D.FIRMS[:8]: print(f["rank"], f["firm"], f["total"], f["value"])
