// End-to-end checks for the prototype. Run: node prototype/_build/e2e.js   (or URL=https://… node prototype/_build/e2e.js)
// Needs Playwright with Chromium. Screenshots go to the system temp folder.
const { chromium } = require('playwright');
const SH = require('os').tmpdir() + '/';
const URL = process.env.URL || 'file://' + require('path').resolve(__dirname, '../../index.html');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const view = () => p.evaluate(() => view), txt = s => p.locator(s).innerText(), vis = s => p.locator(s).isVisible();
  const rail = () => p.evaluate(() => [1, 2, 3].map(i => { const b = document.getElementById('r' + i); return String(i) + (b.classList.contains('done') ? 'd' : '') + (b.getAttribute('aria-disabled') === 'true' ? 'L' : '') + (b.hasAttribute('aria-current') ? '*' : ''); }).join(' '));
  const row = no => p.locator('#rows tr', { hasText: 'INV-' + no });

  await p.goto(URL); await p.waitForTimeout(300);
  await p.screenshot({ path: SH + 'p_list.png' });
  ok(await rail() === '1* 2L 3L', 'fresh rail: ' + await rail());
  ok(await p.locator('#restart').count() === 0, 'no Restart demo button');
  { const ab = await txt('.about'); ok(ab.includes("Volopay's brief") && ab.includes('proposed, not a confirmed Volopay feature') && ab.includes('TDS handling'), 'footer separates the brief from proposed features'); }
  await p.click('#r2', { force: true }); await p.waitForTimeout(150);
  ok(await view() === 'invoices' && (await txt('#toast')).includes('Send an invoice first'), 'locked step 2 stays put and explains');
  await p.click('#r3', { force: true }); await p.waitForTimeout(150);
  ok(await view() === 'invoices', 'locked step 3 stays put');
  ok(!(await txt('#rows')).includes('INV-1042'), 'no INV-1042 before sending');
  await p.goto(URL + '#match'); await p.reload(); await p.waitForTimeout(300);
  ok(await view() === 'invoices', 'direct #match link on fresh load opens invoices');

  // ----- round 1: seller types the amount; customer pays part -----
  await p.click('#newInv');
  ok((await txt('#h-new')) === 'New invoice INV-1042' && await p.inputValue('#amt') === '100000', 'form opens INV-1042 with amount ₹1,00,000 prefilled');
  await p.selectOption('#cust', 'Harbor Lane Packaging');
  { const pp = await txt('#paper'); ok(pp.includes('CGST 9%') && pp.includes('SGST 9%') && !pp.includes('IGST') && pp.includes('₹1,18,000') && pp.includes('Place of supply: Maharashtra'), 'same-state customer: CGST + SGST, total ₹1,18,000'); }
  await p.selectOption('#cust', 'Meridian Auto Components Pvt Ltd');
  { const pp = await txt('#paper'); ok(pp.includes('IGST 18%') && !pp.includes('CGST') && pp.includes('Place of supply: Tamil Nadu'), 'other-state customer: IGST only'); }
  await p.fill('#amt', '250000'); await p.fill('#desc', 'Tooling <b>set</b>');
  { const pp = await txt('#paper'); ok(pp.includes('₹2,50,000') && pp.includes('₹45,000') && pp.includes('₹2,95,000'), 'typed amount drives the invoice: ₹2,50,000 + ₹45,000 GST = ₹2,95,000'); }
  ok((await p.locator('#paper').innerHTML()).includes('&lt;b&gt;'), 'description is escaped, not rendered as HTML');
  await p.fill('#amt', '0');
  ok(await p.locator('#sendBtn').isDisabled() && (await txt('#sendHint')).includes('amount'), 'zero amount blocks send');
  await p.fill('#amt', '100000'); await p.fill('#desc', 'CNC machining, 500 pcs, with surface treatment');
  await p.uncheck('#oUpi'); await p.uncheck('#oVa');
  ok(await p.locator('#sendBtn').isDisabled() && (await txt('#sendHint')).includes('at least one way'), 'no payment method blocks send');
  await p.check('#oUpi'); await p.check('#oVa');
  await p.screenshot({ path: SH + 'p_new.png', fullPage: true });
  await p.click('#sendBtn'); await p.waitForTimeout(200);
  ok(await view() === 'pay' && await rail() === '1d 2* 3L', 'after send: step 1 done, step 2 current: ' + await rail());
  ok((await txt('#payDue')) === '₹1,18,000' && await p.inputValue('#payIn') === '116000', 'customer sees ₹1,18,000 due, ₹1,16,000 prefilled after TDS');
  ok((await txt('#payBtn')) === 'Pay ₹1,16,000 by bank transfer', 'pay button: ' + await txt('#payBtn'));
  await p.fill('#payIn', '200000');
  ok(await p.locator('#payBtn').isDisabled() && (await txt('#payHint')).includes('more than'), 'overpaying is refused');
  await p.fill('#payIn', '0');
  ok(await p.locator('#payBtn').isDisabled(), 'zero payment is refused');
  await p.fill('#payIn', '50000');
  { const br = (await txt('#payBreak')).replace(/\s+/g, ' '); ok((await txt('#payBtn')) === 'Pay ₹50,000 by bank transfer' && br.includes('− ₹862') && br.includes('You pay now ₹50,000') && br.includes('Still due after this ₹67,138'), 'part payment ₹50,000 + ₹862 TDS settles ₹50,862, leaving ₹67,138: ' + br); }
  await p.screenshot({ path: SH + 'p_pay.png' });
  await p.click('#payBtn'); await p.waitForTimeout(3300);
  ok(await view() === 'match' && await rail() === '1d 2d 3d*', 'after match: all three ticked');
  ok((await txt('#mTarget')).includes('Part paid, ₹67,138 due') && (await txt('#mTarget .stamp')).includes('PART PAID'), 'invoice shows part paid with ₹67,138 still due');
  ok((await txt('#signals')).includes('Part payment') && (await txt('#after')).includes('Reminders continue'), 'signals and next steps describe a part payment');
  ok(await vis('#autoBox') && (await txt('#autoText')).includes('Back to invoices in'), 'countdown back to invoices is shown');
  await p.screenshot({ path: SH + 'p_match_part.png', fullPage: true });
  await p.waitForTimeout(6600);
  ok(await view() === 'invoices' && await rail() === '1* 2L 3L', 'returns to the invoice list on its own, rail back to step 1');
  ok((await row(1042).innerText()).includes('Part paid, ₹67,138 due') && (await txt('#owed')).includes('part paid'), 'INV-1042 stays in the list as part paid');

  // ----- round 2: pay the balance from the list; stay on the match screen -----
  await row(1042).locator('[data-open]').click(); await p.waitForTimeout(200);
  ok(await view() === 'pay' && (await txt('#payDue')) === '₹67,138' && await p.inputValue('#payIn') === '66000', 'Open pay link: ₹67,138 still due, ₹66,000 prefilled after TDS');
  ok((await txt('#timeline')).includes('Received ₹50,000'), 'timeline shows the earlier part payment');
  await p.click('#payBtn'); await p.waitForTimeout(3300);
  ok((await txt('#mTarget')).includes('Paid') && (await txt('#mTarget .stamp')).includes('PAID') && !(await txt('#mTarget .stamp')).includes('PART'), 'balance paid: PAID stamp');
  ok((await txt('#stmt')).includes('Matched to INV-1042 on 16 Dec'), 'earlier credit appears in the bank statement');
  await p.click('#stay'); await p.waitForTimeout(7000);
  ok(await view() === 'match' && (await txt('#autoText')).includes('Staying'), 'Stay on this screen stops the automatic return');
  await p.click('#toList'); await p.waitForTimeout(300);
  ok((await row(1042).innerText()).includes('Paid and matched') && (await row(1042).locator('[data-open]').count()) === 0 && (await txt('#owed')).includes('closed on its own'), 'INV-1042 paid and closed, no pay link');
  await p.screenshot({ path: SH + 'p_list_after.png' });

  // ----- round 3: next invoice number, fresh fields, UPI, no TDS, full payment -----
  await p.click('#newInv');
  ok((await txt('#h-new')) === 'New invoice INV-1043' && await p.inputValue('#amt') === '100000' && await p.inputValue('#cust') === 'Meridian Auto Components Pvt Ltd', 'next invoice is INV-1043 with fresh default fields');
  await p.selectOption('#cust', 'Harbor Lane Packaging'); await p.fill('#amt', '40000'); await p.uncheck('#oRem');
  await p.click('#sendBtn'); await p.waitForTimeout(200);
  ok((await txt('.bubble')).includes('Hi Harbor Lane team') && (await txt('.bubble')).includes('INV-1043') && (await txt('.bubble')).includes('pay.volopay.example/inv-1043'), 'message names Harbor Lane and INV-1043');
  await p.click('#method label:has-text("UPI")'); await p.uncheck('#tdsOn'); await p.waitForTimeout(100);
  ok(await vis('#qrBox') && await p.inputValue('#payIn') === '47200' && (await txt('#payBtn')) === 'Pay ₹47,200 with UPI', 'UPI, no TDS: full ₹47,200 prefilled');
  await p.click('#payBtn'); await p.waitForTimeout(3300);
  ok((await txt('#stmt')).startsWith('UPI/') && (await txt('#signals')).includes('UPI note') && (await txt('#signals')).includes('Amount is exact') && !(await txt('#after')).includes('reminders'), 'UPI match, exact amount, no reminders claim');
  ok(await p.evaluate(() => document.activeElement.id) === 'h-match', 'focus moves to the new screen heading');
  await p.screenshot({ path: SH + 'p_match_upi.png', fullPage: true });
  await p.waitForTimeout(6600);
  ok(await view() === 'invoices' && (await row(1043).innerText()).includes('Paid and matched') && (await row(1042).innerText()).includes('Paid and matched'), 'back to the list: both invoices kept as paid');
  // ----- round 4: add a new customer -----
  await p.click('#newInv');
  await p.selectOption('#cust', '__new'); await p.waitForTimeout(100);
  ok(await vis('#newCust') && await p.evaluate(() => document.activeElement.id) === 'ncName', 'choosing + Add a new customer opens the panel with focus on the name');
  ok(await p.locator('#sendBtn').isDisabled() && (await txt('#sendHint')).includes('Add the new customer'), 'cannot send while the new-customer panel is open');
  await p.click('#ncAdd'); ok((await txt('#ncHint')).includes('business name'), 'empty name refused');
  await p.fill('#ncName', 'meridian auto components pvt ltd'); await p.fill('#ncCity', 'Chennai'); await p.selectOption('#ncState', 'Tamil Nadu'); await p.click('#ncAdd');
  ok((await txt('#ncHint')).includes('already in your customer list'), 'duplicate customer refused');
  await p.fill('#ncName', 'Shah & Sons Forgings Pvt Ltd'); await p.fill('#ncCity', 'Nashik'); await p.selectOption('#ncState', '');
  await p.press('#ncCity', 'Enter');
  ok((await txt('#ncHint')).includes('state') && await view() === 'new', 'missing state refused; Enter adds instead of sending the invoice');
  await p.selectOption('#ncState', 'Maharashtra'); await p.click('#ncAdd'); await p.waitForTimeout(100);
  ok(!(await vis('#newCust')) && await p.inputValue('#cust') === 'Shah & Sons Forgings Pvt Ltd' && !(await p.locator('#sendBtn').isDisabled()), 'new customer added and selected');
  { const pp = await txt('#paper'); ok(pp.includes('Shah & Sons Forgings Pvt Ltd') && pp.includes('Nashik, Maharashtra') && pp.includes('CGST 9%') && !pp.includes('IGST'), 'Maharashtra customer: CGST + SGST, address on the invoice'); }
  await p.screenshot({ path: SH + 'p_newcust.png', fullPage: true });
  await p.click('#sendBtn'); await p.waitForTimeout(200);
  ok((await txt('.bubble')).includes('Hi Shah team') && (await txt('.cust-cap')).includes('Shah'), 'pay page greets the new customer');
  await p.click('#payBtn'); await p.waitForTimeout(3300);
  ok((await txt('#stmt')).includes('SHAH AND SONS FORGIN') && (await txt('#matchLead')).includes('from Shah') && (await txt('#mTarget')).includes('Shah & Sons Forgings'), 'match screen: bank line, lead and invoice row use the new customer');
  ok((await txt('#signals')).includes('“SHAH AND SONS FORGIN” on the bank line is Shah & Sons Forgings Pvt Ltd'), 'payer-name signal explains the bank spelling');
  await p.click('#toList'); await p.waitForTimeout(200);
  ok((await row(1044).innerText()).includes('Shah & Sons Forgings Pvt Ltd'), 'list shows INV-1044 for the new customer');
  await p.click('#newInv');
  ok(await p.inputValue('#cust') === 'Meridian Auto Components Pvt Ltd' && (await p.locator('#cust option', { hasText: 'Shah & Sons' }).count()) === 1, 'next invoice defaults to Meridian; the new customer stays in the list');
  await p.selectOption('#cust', '__new'); await p.press('#ncName', 'Escape'); await p.waitForTimeout(100);
  ok(!(await vis('#newCust')) && await p.inputValue('#cust') === 'Meridian Auto Components Pvt Ltd', 'Escape cancels and restores the previous customer');
  await p.selectOption('#cust', '__new');
  await p.fill('#ncName', '<img src=x onerror="window.__x=1"> Traders'); await p.fill('#ncCity', 'Indore'); await p.selectOption('#ncState', 'Madhya Pradesh'); await p.click('#ncAdd'); await p.waitForTimeout(200);
  ok((await txt('#paper')).includes('<img src=x') && (await txt('#paper')).includes('IGST 18%') && await p.evaluate(() => window.__x === undefined), 'a name with markup is shown as text, never run; other state gets IGST');
  await p.click('#cancelNew'); await p.waitForTimeout(150);
  ok((await p.title()).includes('Accounts Receivable') && (await txt('.brand')).includes('Prepared for CFO Bridge'), 'product named Accounts Receivable, prepared for CFO Bridge');

  // ----- calculation matrix: every figure checked against an independent calculation -----
  const ind = n => '₹' + new Intl.NumberFormat('en-IN').format(n);
  const CASES = [[20000, 'Meridian Auto Components Pvt Ltd'], [20000, 'Harbor Lane Packaging'], [102000, 'Meridian Auto Components Pvt Ltd'],
    [100000, 'Harbor Lane Packaging'], [1, 'Meridian Auto Components Pvt Ltd'], [333, 'Harbor Lane Packaging'], [99999, 'Greenfield Textiles LLP'],
    [1234567, 'Meridian Auto Components Pvt Ltd'], [250000, 'Harbor Lane Packaging'], [75050, 'Greenfield Textiles LLP']];
  for (const [base, cust] of CASES) {
    const local = cust === 'Harbor Lane Packaging';
    const gst = local ? 2 * Math.round(base * 0.09) : Math.round(base * 0.18), total = base + gst, tds = Math.round(base * 0.02), net = total - tds;
    const q = await b.newPage(); await q.goto(URL); await q.click('#newInv');
    await q.selectOption('#cust', cust);
    await q.click('#amt'); await q.keyboard.type(String(base));            // typing after a click replaces the prefilled amount
    const pp = await q.locator('#paper').innerText(), echo = await q.locator('#amtEcho').innerText();
    const taxOk = local ? (pp.includes('CGST 9%') && pp.includes('SGST 9%') && pp.includes(ind(gst / 2))) : (pp.includes('IGST 18%') && pp.includes(ind(gst)));
    const previewOk = await q.inputValue('#amt') === String(base) && pp.includes('Taxable value\t' + ind(base)) && taxOk && pp.includes('Amount due\t' + ind(total)) && echo.includes(ind(base)) && echo.includes(ind(total));
    await q.click('#sendBtn'); await q.waitForTimeout(100);
    const br = (await q.locator('#payBreak').innerText()).replace(/\s+/g, ' ');
    const payOk = (await q.locator('#payDue').innerText()) === ind(total) && await q.inputValue('#payIn') === String(net)
      && br.includes('Taxable value ' + ind(base)) && br.includes('GST 18% ' + ind(gst)) && br.includes('Invoice total ' + ind(total)) && (tds ? br.includes('− ' + ind(tds)) : true) && br.includes('You pay now ' + ind(net))
      && (await q.locator('#payBtn').innerText()).includes(ind(net));
    await q.uncheck('#tdsOn'); await q.waitForTimeout(50);
    const noTdsOk = await q.inputValue('#payIn') === String(total) && !(await q.locator('#payBreak').innerText()).includes('TDS');
    ok(previewOk && payOk && noTdsOk, `${ind(base)} ${local ? 'CGST+SGST' : 'IGST'}: GST ${ind(gst)}, total ${ind(total)}, TDS ${ind(tds)}, customer pays ${ind(net)}` + (previewOk ? '' : ' [preview wrong: ' + pp.replace(/\s+/g, ' ').slice(0, 300) + ']') + (payOk ? '' : ' [pay screen wrong: ' + br.replace(/\s+/g, ' ') + ']') + (noTdsOk ? '' : ' [no-TDS wrong]'));
    await q.close();
  }
  { // the reported case, paid in full, through to the match screen and back to the list
    const q = await b.newPage(); await q.goto(URL); await q.click('#newInv'); await q.click('#amt'); await q.keyboard.type('20000');
    await q.click('#sendBtn'); await q.click('#payBtn'); await q.waitForTimeout(3300);
    const sig = await q.locator('#signals').innerText(), lead = await q.locator('#matchLead').innerText();
    ok(lead.includes('₹23,200') && sig.includes('₹23,600 due, less TDS of ₹400 (2% of the ₹20,000 taxable value), is ₹23,200'), 'reported case: ₹20,000 invoice, ₹23,600 total, ₹400 TDS, ₹23,200 received and matched');
    await q.click('#toList'); await q.waitForTimeout(200);
    ok((await q.locator('#rows tr', { hasText: 'INV-1042' }).innerText()).includes('₹23,600') && (await q.locator('#rows tr', { hasText: 'INV-1042' }).innerText()).includes('Paid and matched'), 'list shows INV-1042 at ₹23,600, paid');
    await q.close();
  }
  { // a one-digit slip is visible before sending
    const q = await b.newPage(); await q.goto(URL); await q.click('#newInv'); await q.fill('#amt', '200000');
    ok((await q.locator('#amtEcho').innerText()).includes('two lakh rupees') && (await q.locator('#amtEcho').innerText()).includes('₹2,36,000'), '200000 is spelled out as two lakh, with ₹2,36,000 incl. GST');
    await q.fill('#amt', '20000');
    ok((await q.locator('#amtEcho').innerText()).includes('twenty thousand rupees'), '20000 is spelled out as twenty thousand');
    await q.close();
  }
  { // part payments: TDS shares add up to exactly 2% of the taxable value
    const q = await b.newPage(); await q.goto(URL); await q.click('#newInv'); await q.fill('#amt', '20000'); await q.click('#sendBtn');
    await q.fill('#payIn', '10000'); await q.click('#payBtn'); await q.waitForTimeout(300);
    const p1 = await q.evaluate(() => cycle.pay); await q.click('#toList');
    await q.locator('#rows tr', { hasText: 'INV-1042' }).locator('[data-open]').click(); await q.waitForTimeout(100);
    const due2 = await q.inputValue('#payIn'); await q.click('#payBtn'); await q.waitForTimeout(300);
    const p2 = await q.evaluate(() => cycle.pay);
    ok(p1.cash + p2.cash === 23200 && p1.tds + p2.tds === 400 && p1.settled + p2.settled === 23600 && p2.full,
      `two payments on ₹23,600: cash ${p1.cash} + ${p2.cash} = 23,200, TDS ${p1.tds} + ${p2.tds} = 400, settled ${p1.settled} + ${p2.settled} = 23,600 (second prefilled ${due2})`);
    await q.close();
  }

  // ----- mobile -----
  const m = await b.newPage({ viewport: { width: 390, height: 844 } }); m.on('pageerror', e => errs.push(String(e)));
  await m.goto(URL); await m.click('#newInv');
  { const amts = await m.locator('#paper td.num').evaluateAll(els => els.filter(e => e.offsetParent !== null).map(e => e.textContent)); ok(amts.includes('₹1,18,000') && amts.includes('₹18,000') && amts.length >= 4, 'mobile invoice preview keeps its amount column: ' + amts.join(' ')); }
  await m.click('#sendBtn'); await m.waitForTimeout(200);
  await m.screenshot({ path: SH + 'p_m_pay.png', fullPage: true });
  const sw1 = await m.evaluate(() => document.documentElement.scrollWidth);
  await m.click('#payBtn'); await m.waitForTimeout(3300); await m.screenshot({ path: SH + 'p_m_match.png', fullPage: true });
  const sw2 = await m.evaluate(() => document.documentElement.scrollWidth);
  await m.waitForTimeout(6600); await m.screenshot({ path: SH + 'p_m_list.png' });
  const sw3 = await m.evaluate(() => document.documentElement.scrollWidth);
  ok(Math.max(sw1, sw2, sw3) <= 390, 'mobile has no horizontal scroll: ' + [sw1, sw2, sw3]);
  ok(errs.length === 0, 'no console/page errors ' + JSON.stringify(errs));
  console.log('FAILS', fails); await b.close(); process.exit(fails ? 1 : 0);
})();
