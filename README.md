# Volopay AR: India partnership assignment

Market: **India**. Customers: **B2B SMEs that sell on credit terms**. Channel: **accounting and shared-CFO firms**.
Number one partner: **CFO Bridge** (Srinivasan V Swamy, Founder).

| # | Deliverable | File | Share as |
|---|---|---|---|
| 1 | Video script (record this) | [`video/script.md`](video/script.md) | Your recording link (Loom, Drive or YouTube unlisted) |
| 2 | Partner plan, one page | [`docs/plan.pdf`](docs/plan.pdf) (source: `docs/plan.src.html`) | Upload the PDF to Drive, link sharing on |
| 3 | Partner list, 25 firms | [`partner-list/partner_list.xlsx`](partner-list/partner_list.xlsx) and `.csv` | Google Sheet: https://docs.google.com/spreadsheets/d/1qVnkoK81C5ofwaJHYPZQjDQdWL8uTtGyfCeJ-RV39_o/edit?usp=sharing |
| 4 | Brochure for CFO Bridge, 2 pages | [`docs/brochure.pdf`](docs/brochure.pdf) (source: `docs/brochure.src.html`) | Upload the PDF to Drive, link sharing on |
| 5 | Clickable prototype | [`index.html`](index.html) at the repo root (same file as `prototype/index.html`), one offline file | GitHub Pages link: https://akshh04.github.io/volopay-ar-partnership-assignment/ |

A private repository cannot be one of the submission links. Each link above has to open for a reviewer without a login.

## How the partner list was built

- Public sources only. Nobody was contacted.
- Each firm has a named person, a role and a LinkedIn profile URL that appeared in a search result for that person.
- Scores are 0 to 5 on SME fit, AR relevance, reach and reachability, out of 20. High is 16 or more, Medium 12 to 15, Low 11 or less. These are my judgement and are documented in `partner-list/firms.py` and the sheet's scoring tab.
- Firms I could not verify were dropped, not padded. They are listed with reasons on the "Researched, not included" tab.
- Titles change. Re-check each LinkedIn link before anyone relies on it. Rows with a confidence note (PKC, Moore Singhi, TaxBuddy and a few others) say what to confirm.

## Sources for market claims

- Section 43B(h), effective 1 April 2024: [Tally Solutions](https://tallysolutions.com/accounting/section-43b-h-msme-payment-rules-compliance/), [Business Standard](https://www.business-standard.com/finance/personal-finance/45-day-msme-payment-rule-impact-and-details-of-section-43b-h-explained-124032600333_1.html)
- Delayed payments to MSMEs, GAME report: [Free Press Journal](https://www.freepressjournal.in/business/quantum-of-delayed-payments-to-msmes-steadily-declines-to-734-lakh-crore-roars-positive-impact-of-policy-measures)
- 73-day average payment cycle, Recordent study: [MediaBrief](https://mediabrief.com/recordent-report-highlights-working-capital-stress-for-indian-smes-as-average-overdue-receivables-cross-%E2%82%B93-83-crore/)
- Volopay India products and accounting integrations: [accounts payable](https://volopay.com/in/accounts-payable), [accounting automation](https://volopay.com/in/accounting-automation)
- CFO Bridge: [YourStory](https://yourstory.com/smbstory/shared-cfo-bridge-services-financil-governance-smes), [LinkedIn company page](https://in.linkedin.com/company/cfo-bridge)

## Caveats to read before submitting

- **CFO Bridge and Contetra.** The founder's LinkedIn posts say the two firms combined in November 2026. No press release or new brand name was found. Confirm the name before the video.
- **Deal terms are illustrative.** The referral and revenue-share structure is my proposal. No percentages are stated, and nothing is approved by Volopay.
- **The prototype is a concept.** Sample data, a "concept prototype" banner, a text wordmark, and no real payment fields. Nothing in it is connected to a bank.
- **Brochure contact.** Set `CONTACT` at the bottom of `docs/brochure.src.html`, then rebuild.

## Rebuild

Needs Python 3 with `pypdf`, plus Node with Playwright.

```bash
python3 -I docs/build_docs.py            # docs/plan.html, brochure.html and both PDFs
python3 -I prototype/_build/build.py     # prototype/index.html from the source and fonts
python3 -I partner-list/build_sheet.py   # partner_list.xlsx and .csv
node prototype/_build/e2e.js             # 71 end-to-end checks on the prototype (needs Playwright)
```
