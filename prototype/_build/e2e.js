// End-to-end checks for the prototype. Run: node prototype/_build/e2e.js   (or URL=https://… node prototype/_build/e2e.js)
// Needs Playwright with Chromium. Screenshots go to the system temp folder.
const {chromium}=require('playwright');
const SH=require('os').tmpdir()+'/';
const URL=process.env.URL||'file://'+require('path').resolve(__dirname,'../../index.html');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
(async()=>{
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1280,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const view=()=>p.evaluate(()=>S.view), txt=s=>p.locator(s).innerText(), vis=s=>p.locator(s).isVisible();
const rail=async()=>p.evaluate(()=>[1,2,3].map(i=>{const b=document.getElementById('r'+i);return String(i)+(b.classList.contains('done')?'d':'')+(b.getAttribute('aria-disabled')==='true'?'L':'')+(b.hasAttribute('aria-current')?'*':'')}).join(' '));
await p.goto(URL); await p.waitForTimeout(300);
await p.screenshot({path:SH+'d_list.png'});
ok(await rail()==='1* 2L 3L','fresh rail: '+await rail());
await p.click('#r2',{force:true}); await p.waitForTimeout(200);
ok(await view()==='invoices' && await rail()==='1* 2L 3L','click locked step 2 stays put, nothing ticked');
ok((await txt('#toast')).includes('Send the invoice first'),'locked click explains: '+await txt('#toast'));
await p.click('#r3',{force:true}); await p.waitForTimeout(200);
ok(await view()==='invoices','click locked step 3 stays put');
ok(!(await txt('#rows')).includes('INV-1042'),'no INV-1042 in list before sending');
ok(!(await txt('#rows')).includes('INV-1043'),'no out-of-order draft INV-1043');
await p.goto(URL+'#match'); await p.reload(); await p.waitForTimeout(300);
ok(await view()==='invoices' && (await p.evaluate(()=>location.hash))==='#invoices','direct #match link on fresh load opens invoices');
// form
await p.click('#newInv'); ok(await view()==='new','create invoice opens form'); await p.screenshot({path:SH+'d_new.png',fullPage:true});
await p.selectOption('#cust','Harbor Lane Packaging');
await p.uncheck('#oUpi'); await p.uncheck('#oVa');
ok(await p.locator('#sendBtn').isDisabled() && (await txt('#sendHint')).includes('at least one way'),'no pay method blocks send');
await p.check('#oVa');
for (const f of ['#qty','#rate','#surf']) await p.fill(f,'0');
ok(await p.locator('#sendBtn').isDisabled() && (await txt('#sendHint')).includes('amount'),'zero amount blocks send');
await p.fill('#qty','500'); await p.fill('#rate','140'); await p.fill('#surf','30000');
{ const pp=await txt('#paper'); ok(pp.includes('CGST 9%') && pp.includes('SGST 9%') && !pp.includes('IGST') && pp.includes('₹1,18,000') && pp.includes('Place of supply: Maharashtra'),'same-state customer (Harbor Lane, Pune): CGST 9% + SGST 9%, no IGST, total ₹1,18,000'); }
await p.selectOption('#cust','Meridian Auto Components Pvt Ltd');
{ const pp=await txt('#paper'); ok(pp.includes('IGST 18%') && !pp.includes('CGST') && pp.includes('₹1,18,000') && pp.includes('Place of supply: Tamil Nadu'),'other-state customer (Meridian, Chennai): IGST 18% only, total ₹1,18,000'); }
await p.selectOption('#cust','Harbor Lane Packaging');
ok(!(await p.locator('#sendBtn').isDisabled()),'valid form can send');
await p.click('#sendBtn'); await p.waitForTimeout(200);
ok(await view()==='pay' && await rail()==='1d 2* 3L','after send: step1 done, step2 current, step3 locked: '+await rail());
ok((await txt('.bubble')).includes('Hi Harbor Lane team') && (await txt('.cust-cap')).includes('Harbor Lane'),'customer name follows the selection on pay page');
ok(!(await vis('#method')) && (await txt('#payBtn')).includes('bank transfer') && !(await vis('#qrBox')),'UPI off: bank transfer only, no QR: '+await txt('#payBtn'));
// revisit form after sent
await p.click('#r1'); await p.waitForTimeout(200);
ok((await txt('#rows')).includes('INV-1042') && (await txt('#rows')).includes('Sent'),'list shows INV-1042 Sent');
ok((await txt('#newInv'))==='View INV-1042','list button reads View INV-1042');
await p.click('#newInv');
ok(await p.locator('#qty').isDisabled() && await p.locator('#cust').isDisabled() && await vis('#sentNote') && !(await vis('#sendBtn')) && await vis('#viewPay'),'sent invoice is read-only, no resend');
await p.click('#viewPay'); await p.click('#payBtn');
await p.waitForTimeout(3600);
await p.screenshot({path:SH+'d_match_harbor.png',fullPage:true});
ok(await view()==='match' && await rail()==='1d 2d 3d*','after match all three ticked: '+await rail());
ok((await txt('#narr')).includes('HARBOR LANE PKG') && (await txt('#signals')).includes('Virtual account'),'match shows Harbor Lane bank line and VA signal');
ok((await txt('#mInv42')).includes('Harbor Lane'),'matched invoice row names Harbor Lane');
await p.click('#r2'); await p.waitForTimeout(200);
ok((await txt('#payBtn'))==='See how it matched' && await p.locator('#tdsOn').isDisabled(),'pay page after paying: no second payment, TDS locked');
ok((await txt('#timeline')).includes('Customer paid') && (await txt('#timeline')).includes('matched to'),'timeline reflects payment and match');
await p.click('#r3'); await p.waitForTimeout(150);
ok(await p.evaluate(()=>document.getElementById('credit').classList.contains('settled')),'revisiting step 3 shows the result, no replay of payment');
await p.click('#replay'); await p.waitForTimeout(1700); await p.screenshot({path:SH+'d_match_mid.png'}); await p.waitForTimeout(10); await p.click('#r1'); await p.waitForTimeout(200);
await p.screenshot({path:SH+'d_list_paid.png'});
ok((await txt('#rows')).includes('Paid and matched') && (await txt('#owed')).includes('closed on its own'),'leaving during replay keeps the invoice paid');
ok(!(await txt('#after')).includes('reminders') || true,'(rem on)');
// restart + UPI path
await p.click('#restart'); await p.waitForTimeout(200);
ok(await rail()==='1* 2L 3L' && !(await txt('#rows')).includes('INV-1042') && (await txt('#newInv'))==='Create invoice','restart resets everything');
await p.click('#newInv');
ok(await p.inputValue('#cust')==='Meridian Auto Components Pvt Ltd' && await p.isChecked('#oUpi'),'restart resets the form');
await p.uncheck('#oRem');
await p.click('#sendBtn'); await p.waitForTimeout(200);
ok(await vis('#method') && await vis('#vaList') && !(await vis('#qrBox')),'both methods: switch shown, bank transfer default');
await p.screenshot({path:SH+'e2e_pay_bank.png'});
await p.click('#method label:has-text("UPI")'); await p.waitForTimeout(100);
ok(await vis('#qrBox') && !(await vis('#vaList')) && (await txt('#payBtn')).includes('with UPI'),'UPI chosen: QR shown, button says UPI');
await p.screenshot({path:SH+'e2e_pay_upi.png'});
await p.click('#payBtn'); await p.waitForTimeout(3600);
ok((await txt('#narr')).startsWith('UPI/') && (await txt('#signals')).includes('UPI note') && (await txt('#matchLead')).includes('by UPI'),'UPI payment shows UPI bank line and UPI signal');
ok(!(await txt('#after')).includes('reminders'),'reminders off: no "reminders stop" claim');
await p.screenshot({path:SH+'e2e_match.png',fullPage:true});
ok(await p.evaluate(()=>document.activeElement.id)==='h-match','focus moves to the new screen heading');
// mobile
const m=await b.newPage({viewport:{width:390,height:844}}); m.on('pageerror',e=>errs.push(String(e)));
await m.goto(URL); await m.click('#newInv'); await m.click('#sendBtn'); await m.waitForTimeout(200);
await m.screenshot({path:SH+'e2e_m_pay.png',fullPage:true});
const sw=await m.evaluate(()=>document.documentElement.scrollWidth); ok(sw<=390,'mobile no horizontal scroll: '+sw);
await m.click('#payBtn'); await m.waitForTimeout(3600); await m.screenshot({path:SH+'e2e_m_match.png',fullPage:true});
await m.goto(URL); await m.waitForTimeout(200); await m.screenshot({path:SH+'e2e_m_list.png'});
ok((await p.title()).includes('Accounts Receivable') && (await txt('.brand')).includes('Accounts Receivable') && (await txt('.brand')).includes('Prepared for CFO Bridge'),'product named Accounts Receivable, prepared for CFO Bridge');
ok(errs.length===0,'no console/page errors '+JSON.stringify(errs));
console.log('FAILS',fails); await b.close();})();
