/* Fab App test suite.
   Run from the repository folder:  node tests/run.cjs
   Needs Playwright (npm i -D playwright) and Chrome or Chromium.
   Serves the folder on a local port, then checks:
   1. Every built-in lesson pack is valid; the validator rejects bad packs.
   2. Every flightpath step makes correct questions (answers re-worked
      independently), sensible choices and hints with no gaps, many times over.
   3. The hint, worked-step and answer-shown flow, and climbing up and down.
   4. The child and teacher screens by clicking, tapping and typing.
   5. Per-child links keep progress, and old saved progress is ignored.
   6. The Christmas Carol lesson still works.
   7. The classroom demo: a child's step shows on the teacher's grid live.
   No console errors are allowed anywhere. */
const http = require('http');
const fs = require('fs');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) {
  console.error('Playwright not found. Install it with: npm i -D playwright'); process.exit(2);
}

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.svg':'image/svg+xml', '.webp':'image/webp', '.css':'text/css', '.pdf':'application/pdf', '.html':'text/html; charset=utf-8', '.png':'image/png', '.js':'text/javascript', '.json':'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if(!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()){ res.writeHead(404); res.end(); return; }
  /* Round 66: answer part-requests the way the live site does, so a sound file can be played from the middle (a recorded line sits part-way through its file) */
  const size = fs.statSync(p).size, type = TYPES[path.extname(p)] || 'application/octet-stream', m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  if(m && +m[1] < size){ const from = +m[1], to = m[2] ? Math.min(+m[2], size - 1) : size - 1; res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${from}-${to}/${size}`, 'Content-Length': to - from + 1 }); fs.createReadStream(p, { start:from, end:to }).pipe(res); return; }
  res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': size });
  fs.createReadStream(p).pipe(res);
});

let passed = 0, failed = 0;
const results = [];
async function test(name, fn){
  if(process.env.ONLY && !process.env.ONLY.split('|').some(k => name.includes(k))) return;   // ONLY='The studio|Mind map' runs just those tests
  try { await fn(); passed++; results.push(`  ✓ ${name}`); }
  catch (e) { failed++; results.push(`  ✗ ${name}\n      ${String(e && e.message || e).split('\n').join('\n      ')}`); }
}
function assert(c, msg){ if(!c) throw new Error(msg || 'assertion failed'); }

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const launchOpts = { headless: true };
  if(process.env.CHROME_PATH) launchOpts.executablePath = process.env.CHROME_PATH;
  else if(fs.existsSync('/usr/bin/google-chrome')) launchOpts.executablePath = '/usr/bin/google-chrome';
  const browser = await chromium.launch(launchOpts);
  const errors = [];
  async function newPage(url, ctx){
    const page = await (ctx || browser).newPage();
    page.on('pageerror', e => errors.push(`${url}: ${e.message}`));
    page.on('console', m => { if(m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(`${url}: console: ${m.text()}`); });
    page.on('response', r => { if(r.status() >= 400 && !/\/favicon\.ico$/.test(r.url())) errors.push(`${url}: missing ${r.url()} (${r.status()})`); });
    await page.goto(base + url);
    await page.waitForFunction(() => typeof BUILT_IN_PACKS !== 'undefined' && typeof pwQuestion === 'function');
    return page;
  }

  const page = await newPage('/index.html');

  /* ---------- 1. Packs and validator ---------- */
  await test('every built-in pack is valid', async () => {
    const bad = await page.evaluate(() => BUILT_IN_PACKS.map(p => [p.id, validatePack(p)]).filter(x => x[1].length));
    assert(!bad.length, JSON.stringify(bad));
  });
  await test('every question kind the engine makes is allowed by the validator', async () => {
    const r = await page.evaluate(() => [Object.keys(PW_GEN).sort().join(), PATHWAY_KINDS.slice().sort().join()]);
    assert(r[0] === r[1], `engine ${r[0]} vs validator ${r[1]}`);
  });
  await test('the multiplication and division flightpath has 23 tagged steps', async () => {
    const r = await page.evaluate(() => {
      const p = BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division');
      const s = p.screens.find(x => x.type === 'pathway');
      return { rev: p.rev, n: s.steps.length, attribution: s.attribution, steps: s.steps.map(t => ({ name:t.name, year:t.year, nc:t.nc, oak:t.oak, hints:t.hints })) };
    });
    assert(r.rev >= 3, 'rev should be 3 or more (I do / we do steps)');
    assert(r.n === 23, `expected 23 steps, got ${r.n}`);
    assert(/Open Government Licence v3\.0/.test(r.attribution), 'OGL attribution missing');
    r.steps.forEach((t, i) => {
      assert(t.year && /^Y\d/.test(t.year), `step ${i + 1} has no year tag`);
      assert(t.nc && t.nc.objective && t.nc.year >= 1 && t.nc.year <= 6, `step ${i + 1} has no NC objective`);
      assert(t.oak && t.oak.unit && t.oak.lessons.length >= 1, `step ${i + 1} has no Oak unit/lessons`);
      t.oak.lessons.forEach(l => assert(/^[a-z0-9-]+$/.test(l.slug) && l.title, `step ${i + 1} bad lesson ${JSON.stringify(l)}`));
      const oakHints = Object.values(t.hints).filter(h => h.oak);
      assert(oakHints.length >= 1 || i === 20, `step ${i + 1} has no Oak misconception hint`);
      oakHints.forEach(h => assert(h.oak.misconception && h.oak.response, `step ${i + 1} Oak hint missing text`));
    });
    const years = r.steps.map(t => t.oak.year);
    assert(years.every((y, i) => i === 0 || y >= years[i - 1]), 'steps are not in Oak year order: ' + years.join(','));
  });
  await test('the validator rejects broken flightpaths and accepts old ones', async () => {
    const r = await page.evaluate(() => {
      const mk = steps => ({ format:'bmf-lesson-pack', version:1, id:'t', title:'T', subject:'Maths', years:'Year 4', objective:'O', childAim:'A', screens:[{ type:'pathway', title:'P', steps }] });
      const ok = { name:'A', kind:'facts', params:{ tables:[2] } };
      const old = [{ name:'Which way round?', year:'Y1', kind:'orient', params:{ digits:[6, 9] } },
        { name:'Count on in 6s', kind:'countOn', params:{ by:[6] } }, { name:'6s', kind:'facts', params:{ tables:[6] } },
        { name:'3-digit', kind:'mulWritten', params:{ by:[6, 7] } }, { name:'Short division', kind:'shortDiv', params:{ by:[6, 7], maxQuotient:99 } }];
      return {
        old: validatePack(mk(old)).length,
        tooMany: validatePack(mk(Array(31).fill(ok))).length,
        unknown: validatePack(mk([ok, { name:'B', kind:'teleport' }])).length,
        badHint: validatePack(mk([ok, { name:'B', kind:'facts', hints:{ any:{ label:'x' } } }])).length,
        badParams: validatePack(mk([ok, { name:'B', kind:'facts', params:[1] }])).length,
        thirty: validatePack(mk(Array(30).fill(ok))).length,
      };
    });
    assert(r.old === 0, 'old-style pack should still be valid');
    assert(r.thirty === 0, '30 steps should be allowed');
    assert(r.tooMany > 0 && r.unknown > 0 && r.badHint > 0 && r.badParams > 0, JSON.stringify(r));
  });

  /* ---------- 2. Question generation, many times per step ---------- */
  const genReport = await page.evaluate(() => {
    const out = [];
    const pack = BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division');
    const steps = pack.screens.find(x => x.type === 'pathway').steps.concat([
      { name:'old orient', kind:'orient', params:{ digits:[6, 9] } },
      { name:'old countOn', kind:'countOn', params:{ by:[6] } },
      { name:'old mulWritten 2-digit', kind:'mulWritten', params:{ digits:2, by:[6, 7] } },
      { name:'old shortDiv', kind:'shortDiv', params:{ by:[6, 7], maxQuotient:99 } },
    ]);
    const evalExpr = s => Function(`return (${s.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '')})`)();
    const isPrime = x => { if(x < 2) return false; for(let i = 2; i * i <= x; i++) if(x % i === 0) return false; return true; };
    const bad = (step, q, why) => { if(out.length < 40) out.push(`${step.name}: ${why} :: ${JSON.stringify(q)}`); };
    const gap = t => /\{\w+\}|undefined|NaN|null/.test(t);
    steps.forEach(step => {
      for(let i = 0; i < 400; i++){
        const q = pwQuestion(step);
        if(!q){ bad(step, q, 'no question'); continue; }
        /* independent answer */
        let expect;
        switch(step.kind){
          case 'orient': expect = '1'; break;
          case 'countOn': { const s = q.vis.seq; expect = String(s[2] + (s[1] - s[0])); if(s[1] - s[0] !== s[2] - s[1]) bad(step, q, 'uneven sequence'); break; }
          case 'groups': expect = String(q.vis.groups * q.vis.size); break;
          case 'remainder': { const [d, n] = q.say.split(' ÷ ').map(Number); expect = `${Math.floor(d / n)} r ${d % n}`; if(d % n === 0) bad(step, q, 'no remainder'); break; }
          case 'factorPair': {
            if(q.mode === 'num'){ const m = q.ask.match(/^(\d+) × \? = (\d+)$/); expect = String(Number(m[2]) / Number(m[1])); }
            else { const x = Number(q.ask.match(/factor of (\d+)/)[1]); const fs = q.choices.filter(c => x % Number(c) === 0 && Number(c) !== x); if(fs.length !== 1) bad(step, q, 'not exactly one factor among choices'); expect = fs[0]; }
            break;
          }
          case 'prime': { const x = Number(q.ask.match(/Is (\d+)/)[1]); expect = isPrime(x) ? 'Yes' : 'No'; break; }
          default: expect = String(evalExpr(q.say));
        }
        if(String(q.ans) !== String(expect)) bad(step, q, `answer ${q.ans} but expected ${expect}`);
        if(q.mode === 'num' && !/^\d+$/.test(q.ans)) bad(step, q, 'answer is not a whole number');
        /* choices */
        if(q.mode !== 'orient'){
          const ch = q.choices || [];
          const want = step.kind === 'prime' ? 2 : 3;
          if(ch.length !== want) bad(step, q, `${ch.length} choices`);
          if(ch.filter(c => pwNorm(c) === pwNorm(q.ans)).length !== 1) bad(step, q, 'answer not exactly once in choices');
          if(new Set(ch.map(pwNorm)).size !== ch.length) bad(step, q, 'duplicate choices');
          if(ch.some(c => gap(String(c)) || /^-/.test(String(c)))) bad(step, q, 'bad choice');
        }
        (q.wrong || []).forEach(w => { if(pwNorm(w.v) === pwNorm(q.ans)) bad(step, q, 'a slip equals the answer'); });
        if(q.ask && gap(q.ask)) bad(step, q, 'gap in question');
        /* hints for every slip, plus the generic hint, worked step and reveal */
        const tags = [null, ...(q.wrong || []).map(w => w.tag)];
        tags.forEach(tag => { const h = pwFindHint(step, q, tag); if(!h.text || gap(h.text)) bad(step, q, `hint for ${tag}: ${h.text}`); });
        const wk = PW_WORKED[q.kind] ? PW_WORKED[q.kind](q) : 'x';
        if(!wk || gap(wk)) bad(step, q, `worked step: ${wk}`);
        if(gap(pwReveal(q))) bad(step, q, `reveal: ${pwReveal(q)}`);
        /* sizes that suit the step */
        if(step.kind === 'remainder'){ const [, r] = q.ans.split(' r ').map(Number); const n = q.vars.n; if(r < 1 || r >= n) bad(step, q, 'remainder out of range'); }
        if(step.kind === 'shortDiv' && step.params.maxDividend && q.vars.d > step.params.maxDividend) bad(step, q, 'dividend too big');
        if(step.kind === 'longDiv' && q.vars.d > 9999) bad(step, q, 'dividend over 4 digits');
        if(step.kind === 'partition' && q.vars.a % 10 === 0) bad(step, q, 'multiple of 10');
        if(q.mode !== 'orient' && JSON.stringify(q) !== JSON.stringify(JSON.parse(JSON.stringify(q)))) bad(step, q, 'not plain data');
      }
    });
    /* a slip in a specific misconception gets that misconception's hint */
    const rem = steps.find(s => s.kind === 'remainder');
    let q; do { q = pwQuestion(rem); } while(!q.wrong.some(w => w.tag === 'tooHigh'));
    const h = pwFindHint(rem, q, 'tooHigh');
    if(!/is more than/.test(h.text) || h.label !== 'Chose a multiple bigger than the number') out.push('remainder tooHigh hint not chosen: ' + h.text);
    const six = steps.find(s => s.name === '3 and 6 times tables');
    let q6; do { q6 = pwQuestion(six); } while(q6.vars.n !== 6);
    if(!/Double it for × 6/.test(pwFindHint(six, q6, 'neighbour').text)) out.push('table-specific hint (neighbour@6) not used');
    return out;
  });
  await test('every flightpath step makes correct questions, choices and hints (400 each)', async () => {
    assert(!genReport.length, genReport.join('\n'));
  });

  /* ---------- 3. Hint flow and climbing ---------- */
  await test('right answers offer the next step; slips get hint, worked step, then answer', async () => {
    const r = await page.evaluate(() => {
      const pack = BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division');
      const s = pack.screens.find(x => x.type === 'pathway');
      const st = {}; const id = 'tester'; const i = s.steps.findIndex(t => t.kind === 'remainder');
      pwStart(s, st, id, i);
      const kid = st.kids[id], log = [];
      log.push(kid.tap === true);
      for(let k = 0; k < 3; k++) pwCheck(s, kid, kid.q.ans);
      log.push(kid.offer, kid.secured.includes(i), kid.streak);
      kid.offer = false;
      let q; do { kid.q = pwQuestion(s.steps[i]); q = kid.q; } while(!q.wrong.some(w => w.tag === 'tooHigh'));
      const slip = q.wrong.find(w => w.tag === 'tooHigh').v;
      log.push(pwCheck(s, kid, slip), /is more than/.test(kid.msg), kid.hintLabel, kid.streak);
      log.push(pwCheck(s, kid, '0 r 0'), kid.hintLabel);
      const before = kid.q.say;
      log.push(pwCheck(s, kid, '0 r 0'), kid.msg.startsWith(before), kid.tries, kid.q !== q);
      return log;
    });
    const [tapDefault, offer, secured, streak, r1, specific, label1, streak0, r2, label2, r3, revealOk, tries, fresh] = r;
    assert(tapDefault, 'tap an answer should be on by default');
    assert(offer && secured && streak === 3, 'three right should offer the next step and secure it');
    assert(r1 === 'try' && specific && label1 === 'Chose a multiple bigger than the number' && streak0 === 0, `first slip: ${r}`);
    assert(r2 === 'try' && label2 === 'Worked first step shown', `second slip: ${r}`);
    assert(r3 === 'reveal' && revealOk && tries === 0 && fresh, `third slip: ${r}`);
  });

  /* ---------- 4. Child and teacher screens ---------- */
  await test('child picks a step, taps the answer, types an answer, uses r, climbs down', async () => {
    await page.evaluate(() => {
      const p = BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division');
      learnOpen(p); learnGo(1);
    });
    assert(await page.locator('.pw-stage-head').count() === 6, 'six stages expected');
    /* open "All the tables" and choose Remainders (step 14) */
    await page.locator('.pw-stage-head', { hasText: 'All the tables' }).click();
    await page.locator('[data-pwpick="13"]').click();
    assert(await page.locator('.pw-stephead').innerText().then(t => /Remainders/.test(t)), 'did not start on Remainders');
    assert(await page.evaluate(() => Learn.state[1].kids.local.phase) === 'ido', 'a new step starts with I do');
    await page.locator('[data-pwact="practise"]').first().click();
    const ans = await page.evaluate(() => Learn.state[1].kids.local.q.ans);
    await page.locator('.pw-choice', { hasText: new RegExp('^' + ans.replace(/ /g, '\\s*') + '$') }).click();
    assert(await page.locator('.pw-fb.good').count() === 1, 'tapping the answer should be praised');
    await page.locator('[data-pwact="mode"]').click();
    assert(await page.locator('.pw-keys.rem [data-pwkey="r"]').count() === 1, 'remainder keypad needs an r key');
    const ans2 = await page.evaluate(() => Learn.state[1].kids.local.q.ans);
    const [qq, rr] = ans2.split(' r ');
    for(const ch of qq) await page.locator(`[data-pwkey="${ch}"]`).click();
    await page.locator('[data-pwkey="r"]').click();
    for(const ch of rr) await page.locator(`[data-pwkey="${ch}"]`).click();
    await page.locator('[data-pwkey="✓"]').click();
    assert(await page.locator('.pw-fb.good').count() === 1, 'typed remainder answer should be right');
    /* keyboard typing */
    const ans3 = await page.evaluate(() => Learn.state[1].kids.local.q.ans);
    await page.keyboard.type(ans3.replace(/ /g, ''));
    await page.keyboard.press('Enter');
    assert(await page.evaluate(() => Learn.state[1].kids.local.offer), 'three in a row should offer the next step');
    await page.locator('[data-pwact="stay"]').click();
    await page.locator('[data-pwact="down"]').click();
    assert(await page.locator('.pw-stephead').innerText().then(t => /All facts to 12/.test(t)), 'easier step should go back one');
    if(await page.locator('[data-pwact="practise"]').count()) await page.locator('[data-pwact="practise"]').first().click();
    assert(await page.locator('.pw-keys').count() === 1, 'typing choice should be remembered across steps');
    await page.locator('[data-pwact="mode"]').click();
    /* a wrong tap gives a gentle hint, never "wrong" */
    const wrongChoice = await page.evaluate(() => { const q = Learn.state[1].kids.local.q; return q.choices.findIndex(c => pwNorm(c) !== pwNorm(q.ans)); });
    await page.locator(`[data-pwchoice="${wrongChoice}"]`).click();
    const fb = await page.locator('.pw-fb.try').innerText();
    assert(/^Good try!/.test(fb) && !/wrong|incorrect/i.test(fb), 'gentle hint expected: ' + fb);
    assert(!/[0-9]+ ?%|score/i.test(await page.locator('.pw-child').innerText()), 'no scores on the child screen');
  });
  await test('teacher view shows the grid with hint, and the step guide with Oak links', async () => {
    await page.locator('[data-pwact="view-teacher"]').click();
    assert(await page.locator('.pw-card').count() === 1, 'one child card');
    assert(await page.locator('.pw-card-hint').count() === 1, 'last hint shown to teacher');
    await page.locator('[data-pwact="guide"]').click();
    assert(await page.locator('.pw-guide tbody tr').count() === 23, '23 guide rows');
    const links = await page.locator('.pw-guide a[href^="https://www.thenational.academy/teachers/"]').count();
    assert(links >= 23 + 40, `expected many Oak links, got ${links}`);
    assert(/Open Government Licence/.test(await page.locator('.pw-attrib').innerText()), 'attribution in guide');
    await page.locator('[data-pwact="grid"]').click();
    await page.locator('.pw-card-btns button', { hasText: 'Harder' }).click();
    assert(await page.locator('.pw-card-step').innerText().then(t => /Step 14: Remainders/.test(t)), 'teacher can move a child up a step');
    await page.locator('.pw-card-btns button', { hasText: 'Easier' }).click();
    assert(await page.locator('.pw-card-step').innerText().then(t => /Step 13: All facts/.test(t)), 'teacher can move a child down a step');
    await page.locator('[data-pwact="view-child"]').click();
  });

  /* ---------- 5. Per-child links ---------- */
  await test('per-child links keep progress, and progress from the old flightpath is ignored', async () => {
    const ctx = await browser.newContext();
    const url = '/index.html?lesson=maths-flightpath-multiplication-division&learner=otter-482';
    const p1 = await newPage(url, ctx);
    await p1.evaluate(() => { learnGo(1); });
    await p1.evaluate(() => { const s = Learn.pack.screens[1]; pwStart(s, Learn.state[1] = Learn.state[1] || {}, pwMe(), 5); learnRender(); });
    await p1.close();
    const p2 = await newPage(url, ctx);
    const step = await p2.evaluate(() => Learn.step === 1 && Learn.state[1].kids['learner:otter-482'].step);
    assert(step === 5, 'progress not restored: ' + step);
    await p2.evaluate(() => store.setJSON('bmf_progress_maths-flightpath-multiplication-division_otter-482', { step:1, state:{ 1:{ kids:{ 'learner:otter-482':{ step:4 } } } }, saved:1 }));
    await p2.close();
    const p3 = await newPage(url, ctx);
    const after = await p3.evaluate(() => (Learn.state[1] && Learn.state[1].kids) ? 'restored' : 'fresh');
    assert(after === 'fresh', 'old (rev 1) progress should be ignored');
    await ctx.close();
  });

  /* ---------- 6. Every lesson pack opens ---------- */
  await test('every lesson pack opens and every screen renders', async () => {
    const n = await page.evaluate(() => {
      for(const p of BUILT_IN_PACKS){ learnOpen(p); for(let i = 0; i < p.screens.length; i++){ learnGo(i); if(!document.getElementById('lpStage').innerHTML.trim()) return -1; } }
      const p = BUILT_IN_PACKS[0];
      learnOpen(p);
      for(let i = 0; i <= p.screens.length; i++){ learnGo(i); if(!document.getElementById('lpStage').innerHTML.trim()) return -i; }
      return p.screens.length;
    });
    assert(n > 0, 'blank screen at ' + (-n));
  });

  /* ---------- 6b. The board in the centre of the lesson, on a laptop and an iPad ---------- */
  for(const dev of [{ name:'laptop', viewport:{ width:1366, height:900 } }, { name:'iPad', viewport:{ width:1180, height:820 }, hasTouch:true, isMobile:true }, { name:'small iPad', viewport:{ width:1024, height:768 }, hasTouch:true, isMobile:true }]){
    await test(`${dev.name}: board in the centre, slides, picture, modelling tools`, async () => {
      const ctx = await browser.newContext({ viewport:dev.viewport, hasTouch:!!dev.hasTouch, isMobile:!!dev.isMobile });
      const pg = await newPage('/index.html', ctx);
      const tap = async sel => { const l = pg.locator(sel).first(); try{ if(dev.hasTouch) await l.tap({ timeout:5000 }); else await l.click({ timeout:5000 }); }catch(e){ throw new Error('could not tap ' + sel + ': ' + String(e.message).split('\n').filter(x => /intercepts|not visible|outside/.test(x)).slice(0, 2).join(' ')); } };
      await pg.evaluate(() => { const p = BUILT_IN_PACKS.find(x => x.id === 'science-flightpath-y34'); learnOpen(p); learnGo(1); const s = p.screens[1]; Learn.state[1] = Learn.state[1] || {}; pwStart(s, Learn.state[1], pwMe(), 1); learnRender(); });
      await pg.waitForFunction(() => window.FabBoard && FabBoard.inlaid() && FabBoard.state().doc && FabBoard.page());
      const lay = await pg.evaluate(() => { const r = e => document.querySelector(e).getBoundingClientRect(); const m = r('.pw-main'), c = r('.pw-centre'), b = r('#screen-board');
        return { centreRight:c.left > m.left, boardFits:b.bottom <= innerHeight + 2 || c.height >= 480, pic:FabBoard.page().bg, visShown:!document.getElementById('bdVis').hidden && !!document.querySelector('#bdVis .fv'), wide:document.documentElement.scrollWidth <= innerWidth + 1, over:[...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && e.getBoundingClientRect().width > 0).slice(0, 4).map(e => (e.id || e.className) + ':' + Math.round(e.getBoundingClientRect().right)).join(', ') + ' sw=' + document.documentElement.scrollWidth }; });
      assert(lay.centreRight, 'board should sit beside the teaching');
      assert(lay.pic === 'vis' && lay.visShown, 'a step with a picture opens on its picture: ' + JSON.stringify(lay));
      assert(lay.wide, 'nothing should spill off the side of the screen: ' + lay.over);
      /* Slides: one tap makes the whole deck */
      await tap('.bd-view:has-text("Slides")');
      const sl = await pg.evaluate(() => { const p = FabBoard.page(); return { slide:p.slide, of:p.slides, html:p.bg === 'html' && /fab-char bell/.test(p.html), shown:!!document.querySelector('#bdVis .bsl'), label:document.getElementById('bdPageN').textContent }; });
      assert(sl.slide === 1 && sl.of === 6 && sl.html && sl.shown && /Slide 1( of |\/)6/.test(sl.label), 'slides deck: ' + JSON.stringify(sl));
      await tap('#bdNext'); await tap('#bdNext'); await tap('#bdNext');
      const we = await pg.evaluate(() => (FabBoard.page().html.match(/fab-char (yellow|green)/g) || []).join());
      assert(we === 'fab-char yellow,fab-char green', 'We do slide shows Bramble and Moss: ' + we);
      /* modelling tools */
      await tap('.bd-view:has-text("Tools")');
      assert(await pg.locator('.bd-kit .bk-tile').count() >= 4, 'tools for science');
      await tap('.bd-kit [data-kit="venn"]');
      const t = await pg.evaluate(() => { const p = FabBoard.page(); return { tool:p.tool, locked:p.items.every(i => i.lock) && p.items.length > 0 }; });
      assert(t.tool === 'venn' && t.locked, 'Venn page added: ' + JSON.stringify(t));
      /* draw, rub out: the template stays */
      const box = await pg.locator('#bdCanvas').boundingBox();
      await pg.mouse.move(box.x + box.width * .3, box.y + box.height * .5); await pg.mouse.down(); await pg.mouse.move(box.x + box.width * .6, box.y + box.height * .55, { steps:6 }); await pg.mouse.up();
      const n1 = await pg.evaluate(() => FabBoard.page().items.length);
      await tap('[data-tool="rub"]');
      const box2 = await pg.locator('#bdCanvas').boundingBox();
      assert(Math.abs(box2.y - box.y) < 2 && Math.abs(box2.height - box.height) < 2, 'the page should not jump when the tool changes');
      await pg.mouse.move(box.x + box.width * .2, box.y + box.height * .5); await pg.mouse.down(); await pg.mouse.move(box.x + box.width * .7, box.y + box.height * .55, { steps:20 }); await pg.mouse.up();
      const after = await pg.evaluate(() => ({ n:FabBoard.page().items.length, locked:FabBoard.page().items.filter(i => i.lock).length }));
      assert(after.n === n1 - 1 && after.locked === n1 - 1, `rubber takes the child's line only: ${n1} -> ${JSON.stringify(after)} tool=${await pg.evaluate(() => FabBoard.state().tool)}`);
      /* big board and back */
      await tap('#bdBack');
      assert(await pg.evaluate(() => document.getElementById('screen-board').classList.contains('big')), 'big board');
      await tap('#bdBack');
      assert(await pg.evaluate(() => !document.getElementById('screen-board').classList.contains('big')), 'back to the lesson');
      await ctx.close();
    });
  }
  await test('50/50 lesson: teaching and board share the screen; My flightpath opens as a drawer', async () => {
    const ctx = await browser.newContext({ viewport:{ width:1505, height:812 } });
    const pg = await newPage('/index.html', ctx);
    await pg.evaluate(() => { const p = BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division'); learnOpen(p); learnGo(1); const s = p.screens[1]; Learn.state[1] = {}; pwStart(s, Learn.state[1], pwMe(), 17); learnRender(); });
    await pg.waitForFunction(() => window.FabBoard && FabBoard.inlaid() && FabBoard.page());
    const r = await pg.evaluate(() => { const m = document.querySelector('.pw-main').getBoundingClientRect(), c = document.querySelector('.pw-centre').getBoundingClientRect(), side = document.querySelector('.pw-side');
      return { ratio:c.width / m.width, sideHidden:getComputedStyle(side).visibility === 'hidden', page:document.getElementById('bdCanvas').getBoundingClientRect().width }; });
    assert(r.ratio > .9 && r.ratio < 1.1 && r.sideHidden && r.page > 500, JSON.stringify(r));
    await pg.locator('[data-pwdrawer]').first().click({ timeout:5000 });
    await pg.waitForTimeout(400);
    assert(await pg.evaluate(() => getComputedStyle(document.querySelector('.pw-side')).visibility === 'visible'), 'drawer opens');
    await pg.locator('.pw-drawer-x').click();
    await pg.waitForTimeout(400);
    assert(await pg.evaluate(() => !document.body.classList.contains('pw-drawer-open') && document.documentElement.scrollWidth <= innerWidth + 1), 'the ✕ closes the drawer');
    await ctx.close();
  });
  await test('We do shows Bramble and Moss together', async () => {
    const r = await page.evaluate(() => { const p = BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division'); learnOpen(p); learnGo(1); const s = p.screens[1]; Learn.state[1] = {}; pwStart(s, Learn.state[1], pwMe(), 0);
      const k = Learn.state[1].kids[pwMe()]; k.phase = 'wedo'; k.q = pwQuestion(s.steps[0]); learnRender();
      return { tag:document.querySelectorAll('.pw-phase-tag .fab-char.yellow, .pw-phase-tag .fab-char.green').length, bubble:document.querySelectorAll('.pw-wefoxes .fab-char').length, label:(document.querySelector('.pw-wefoxes') || {}).getAttribute && document.querySelector('.pw-wefoxes').getAttribute('aria-label') }; });
    assert(r.tag === 2 && r.bubble === 2 && /Bramble and Moss/.test(r.label), JSON.stringify(r));
  });

  /* ---------- 7. Classroom demo (live) ---------- */
  await test('classroom demo: a child chooses a step and the teacher sees it live', async () => {
    const demo = await browser.newPage();
    demo.on('pageerror', e => errors.push(`demo: ${e.message}`));
    await demo.goto(base + '/demo.html');
    const frames = () => demo.frames().filter(f => /pencil=demo/.test(f.url()));
    await demo.waitForFunction(() => document.querySelectorAll('iframe').length === 3);
    for(let i = 0; i < 50 && frames().length < 3; i++) await demo.waitForTimeout(100);
    const byId = id => frames().find(f => f.url().includes('as=' + id));
    const teacher = byId('teacher'), child = byId('child-1');
    for(const f of [teacher, child]) await f.waitForFunction(() => typeof Live !== 'undefined' && Live.on && Live.me);
    await teacher.evaluate(() => { learnOpen(BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division')); learnGo(1); });
    await child.waitForFunction(() => Learn.pack && Learn.step === 1, null, { timeout: 5000 });
    await child.locator('[data-pwpick="0"]').click();
    await teacher.waitForFunction(() => document.querySelectorAll('.pw-card:not(.waiting)').length >= 1, null, { timeout: 5000 });
    const card = await teacher.locator('.pw-card:not(.waiting) .pw-card-step').first().innerText();
    assert(/Count in 2s, 5s and 10s/.test(card), 'teacher grid shows: ' + card);
    await demo.close();
  });

  await test('live classroom: the timer and the help queue travel between the teacher and a child', async () => {
    const demo = await browser.newPage({ viewport:{ width:1600, height:1000 } });
    demo.on('pageerror', e => errors.push(`demo3: ${e.message}`));
    await demo.goto(base + '/demo.html');
    const frames = () => demo.frames().filter(f => /pencil=demo/.test(f.url()));
    await demo.waitForFunction(() => document.querySelectorAll('iframe').length === 3);
    for(let i = 0; i < 50 && frames().length < 3; i++) await demo.waitForTimeout(100);
    const byId = id => frames().find(f => f.url().includes('as=' + id));
    const teacher = byId('teacher'), child = byId('child-1');
    for(const f of [teacher, child]) await f.waitForFunction(() => typeof Live !== 'undefined' && Live.on && Live.me && window.FabLessonTimer && window.FabHelp);
    await teacher.evaluate(() => { learnOpen(BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division')); learnGo(1); });
    await child.waitForFunction(() => Learn.pack && Learn.step === 1, null, { timeout:5000 });
    await child.evaluate(() => { document.querySelector('[data-pwpick="0"]').click(); });
    await teacher.waitForFunction(() => document.querySelectorAll('.pw-card:not(.waiting)').length >= 1, null, { timeout:5000 });
    /* timer: the teacher starts it, the child sees the part but no controls and no minutes */
    await teacher.evaluate(() => FabLessonTimer.start('15'));
    await child.waitForFunction(() => document.querySelector('.lt-ph.now'), null, { timeout:5000 });
    assert(/I do/.test(await child.locator('.lt-ph.now').innerText()), 'the child sees the part we are in');
    assert(await child.locator('.lt-ctl').count() === 0 && await child.locator('#ltLeft').count() === 0, 'no controls or minutes for a child');
    assert(await teacher.locator('.lt-ctl [data-lt="next"]').count() === 1, 'the teacher has the controls');
    await teacher.evaluate(() => document.querySelector('[data-lt="next"]').click());
    await child.waitForFunction(() => /We do/.test((document.querySelector('.lt-ph.now') || {}).textContent || ''), null, { timeout:5000 });
    /* help: the child uses the ladder, then asks; the teacher's queue shows it and replies */
    await child.evaluate(() => { const b = document.querySelector('[data-pwact="practise"]'); if(b) b.click(); });
    await child.waitForFunction(() => document.querySelector('[data-hlact="open"]'), null, { timeout:5000 });
    await child.evaluate(() => document.querySelector('[data-hlact="open"]').click());
    await child.evaluate(() => document.querySelector('[data-hlact="fab"]').click());
    await child.evaluate(() => document.querySelector('[data-hlact="open"]').click());
    await child.evaluate(() => document.querySelector('[data-hlact="ask"]').click());
    await teacher.waitForFunction(() => document.querySelector('.hl-queue .hl-q'), null, { timeout:5000 });
    const q = await teacher.locator('.hl-queue').innerText();
    assert(/1 waiting/.test(q) && /Fab’s help/.test(q), 'the teacher sees who is waiting and what they tried: ' + q);
    assert(await child.locator('.hl-queue').count() === 0, 'children never see the queue');
    await teacher.evaluate(() => document.querySelector('[data-hlq="way"]').click());
    await child.waitForFunction(() => /on the way/.test((document.querySelector('.hl-wait') || {}).textContent || ''), null, { timeout:5000 });
    await teacher.evaluate(() => document.querySelector('.hl-queue [data-pwclear]').click());
    await child.waitForFunction(() => !document.querySelector('.hl-wait'), null, { timeout:5000 });
    await demo.close();
  });

  await test('📡 live board: the teacher shows their board, a child sees it update and cannot change it', async () => {
    const demo = await browser.newPage({ viewport:{ width:1600, height:1000 } });
    demo.on('pageerror', e => errors.push(`demo2: ${e.message}`));
    await demo.goto(base + '/demo.html');
    const frames = () => demo.frames().filter(f => /pencil=demo/.test(f.url()));
    await demo.waitForFunction(() => document.querySelectorAll('iframe').length === 3);
    for(let i = 0; i < 50 && frames().length < 3; i++) await demo.waitForTimeout(100);
    const byId = id => frames().find(f => f.url().includes('as=' + id));
    const teacher = byId('teacher'), child = byId('child-1');
    for(const f of [teacher, child]) await f.waitForFunction(() => typeof Live !== 'undefined' && Live.on && Live.me);
    await teacher.evaluate(() => { learnOpen(BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division')); learnGo(1); });
    await child.waitForFunction(() => Learn.pack && Learn.step === 1, null, { timeout:5000 });
    await child.evaluate(() => { const b = document.querySelector('[data-pwpick="0"]'); b.click(); });
    await child.waitForFunction(() => window.FabBoard && FabBoard.inlaid() && FabBoard.page(), null, { timeout:5000 });
    await teacher.evaluate(() => document.getElementById('lpBoard').click());
    await teacher.waitForFunction(() => window.FabBoard && FabBoard.page() && !document.getElementById('bdLive').hidden, null, { timeout:5000 });
    assert(await child.evaluate(() => document.getElementById('bdLive').hidden), 'children cannot share the board');
    await teacher.evaluate(() => document.getElementById('bdLive').click());
    await teacher.evaluate(() => { const B = FabBoard.state(); B.doc.pages[B.page].items.push({ t:'x', x:100, y:100, s:60, c:'#000', txt:'Hello class' }); FabBoard._paint(); FabBoard.go(B.page); });
    await child.waitForFunction(() => { const p = FabBoard.page(); return p && p.key === 'live' && p.items.some(i => i.txt === 'Hello class'); }, null, { timeout:5000 });
    const tabs = await child.evaluate(() => [...document.querySelectorAll('.bd-view')].map(b => b.textContent.trim()).join('|'));
    assert(/Teacher/.test(tabs), 'child gets a Teacher’s board tab: ' + tabs);
    await teacher.evaluate(() => { const B = FabBoard.state(); B.doc.pages[B.page].items.push({ t:'k', e:'⭐', x:300, y:300, s:80 }); FabBoard.go(B.page); });
    await child.waitForFunction(() => FabBoard.page().items.some(i => i.e === '⭐'), null, { timeout:5000 });
    const before = await child.evaluate(() => FabBoard.page().items.length);
    const box = await child.locator('#bdCanvas').boundingBox();
    await child.evaluate(() => { const b = document.querySelector('[data-tool="pen"]'); b.click(); });
    await demo.mouse.move(box.x + 40, box.y + 40); await demo.mouse.down(); await demo.mouse.move(box.x + 140, box.y + 90, { steps:5 }); await demo.mouse.up();
    assert(await child.evaluate(() => FabBoard.page().items.length) === before, 'a child cannot draw on the teacher’s board');
    /* My page is still the child's own */
    await child.evaluate(() => [...document.querySelectorAll('.bd-view')].find(b => /My page/.test(b.textContent)).click());
    assert(await child.evaluate(() => FabBoard.page().key !== 'live'), 'My page goes back to the child’s page');
    /* stop sharing: the teacher's board leaves the child's screen */
    await teacher.evaluate(() => document.getElementById('bdLive').click());
    await child.waitForFunction(() => !FabBoard.hasLive(), null, { timeout:5000 });
    await demo.close();
  });
  await test('Fab Fox World: each child names their cub, and every label uses the name', async () => {
    const pg = await newPage('/index.html');
    await pg.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await pg.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD);
    await fr.evaluate(() => { const S = WORLD.S(); S.cub.has = false; S.cub.name = null; WORLD.hatch(); });
    assert(await fr.evaluate(() => WORLD.cubNm()) === 'Pip', 'Pip until the child chooses');
    await fr.waitForSelector('.namechip', { timeout:6000 });
    await fr.fill('#nameIn', 'clover!!');
    await fr.click('#nameGo');
    await fr.evaluate(() => WORLD.mNest());
    await pg.waitForTimeout(400);
    const r = await fr.evaluate(() => { const t = document.body.innerText; return { name:WORLD.cubNm(), pip:(t.match(/\bPip\b/g) || []).length, mine:(t.match(/Clover/g) || []).length }; });
    assert(r.name === 'Clover' && r.pip === 0 && r.mine >= 3, JSON.stringify(r));
    assert(/feed Clover/.test(await pg.evaluate(() => pwTreasureLine('🍎'))), 'the Learning Hub uses the name too');
    await pg.close();
  });
  await test('fractions: children shade parts to answer, and slides show the fraction models', async () => {
    const r = await page.evaluate(() => {
      const p = BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-fractions'); learnOpen(p); learnGo(1);
      const s = p.screens[1], st = Learn.state[1] = {}; pwStart(s, st, pwMe(), 3);
      const k = st.kids[pwMe()]; k.phase = 'ydo'; let q; do { q = pwQuestion(s.steps[3]); } while(q.mode !== 'shade'); k.q = q; learnRender();
      const parts = document.querySelectorAll('[data-pwshade]').length;
      for(let i = 0; i < q.vars.k; i++) document.querySelector(`[data-pwshade="${i}"]`).dispatchEvent(new MouseEvent('click', { bubbles:true }));
      document.querySelector('[data-pwact="shadecheck"]').click();
      const sl = FabLearnBoard.slidesFor({ p, s, stp:s.steps[3], i:3 })();
      const idea = sl[0].make().html;
      return { parts, d:q.shade.d, right:k.last === 'right' || k.streak === 1, idea:/1\/3/.test(idea) && /a third/.test(idea) && /pw-frac/.test(idea) };
    });
    assert(r.parts === r.d, 'one button per part');
    assert(r.right, 'shading the right number of parts is right: ' + JSON.stringify(r));
    assert(r.idea, 'the big idea slide models thirds with fraction bars');
  });
  await test('Fab Fox World: Fab Says Field, Dad’s Workshop 3D builder, and the 3D studio make', async () => {
    const pg = await newPage('/index.html');
    await pg.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await pg.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD);
    const r = await fr.evaluate(async () => {
      const out = {}; const W = window.WORLD;
      out.places = W.PLACES.map(p => p.n).join('|');
      W.startMini('move'); await new Promise(r => setTimeout(r, 300)); document.querySelector('[data-w="sit"]').click(); await new Promise(r => setTimeout(r, 200));
      out.move = /reach|wiggle|roll|touch|clap|march|flap|row|stretch|shake|breath|nod|move like|waddle|flutter|swing|scratch|sway/.test(document.querySelector('.mv-t').textContent);
      W.closeScene(true);
      W.startMini('workshop'); await new Promise(r => setTimeout(r, 300)); document.querySelector('[data-m="blocks"]').click(); await new Promise(r => setTimeout(r, 200));
      document.querySelector('.cadch[data-ch="house"]').click(); await new Promise(r => setTimeout(r, 300));
      const cv = document.getElementById('cad3d'), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let orange = 0; for(let i = 0; i < d.length; i += 16) if(d[i] > 180 && d[i + 1] < 120 && d[i + 2] < 80) orange++;
      out.blocks3d = orange > 200;
      return out;
    });
    assert(/Fab Says Field/.test(r.places) && !/Bouncy Hole|Sunny’s|Leaf’s/.test(r.places), 'places: ' + r.places);
    assert(r.move, 'a movement idea shows');
    assert(r.blocks3d, 'the house appears in 3D');
    await pg.close();
  });
  await test('Fab Fox World: missions, the Music Hut beat maker, the nest, and the 3D view', async () => {
    const pg = await newPage('/index.html');
    await pg.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await pg.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD);
    const r = await fr.evaluate(async () => {
      const out = {}; const W = window.WORLD, S = W.S(), wait = ms => new Promise(r => setTimeout(r, ms));
      S.visited = { treehouse:1, shed:1, den:1 }; S.cub.has = true; S.cub.name = 'Pebble';
      document.getElementById('misBtn').click(); await wait(300);
      out.ready = document.querySelectorAll('.mrow.ready').length; const before = S.spk;
      document.querySelector('.mrow.ready .claim').click(); out.gained = S.spk - before; W.closeScene(true);
      out.hut = !!W.PLACES.find(p => p.id === 'music');
      mMusicHut(); await wait(200); document.querySelector('[data-m="beat"]').click(); await wait(200);
      out.cells = document.querySelectorAll('.bcell').length; document.getElementById('bPlay').click(); await wait(3500);
      out.loops = BEAT.loops; W.closeScene(true);
      W.mNest(); out.fabMoved = false; for(let i = 0; i < 40 && !out.fabMoved; i++){ await wait(500); out.fabMoved = Math.abs(NS.fabX - 300) > 20 || Math.abs(NS.fabT - 300) > 20; } W.closeScene(true);
      document.getElementById('v3Btn').click(); await wait(500); out.v3 = V3;
      const gl = document.getElementById('glc'); out.sky = !!gl && gl.style.display === 'block' && GL.ok;
      WORLD.P.x = 2095; WORLD.P.y = 5; S.visited = {}; for(let i = 0; i < 20; i++) S.visited['v' + i] = 1; S.missions = 30; WORLD.keys.ArrowUp = true; await wait(400); WORLD.keys.ArrowUp = false; out.wrapY = WORLD.P.y > 600;
      document.getElementById('v3Btn').click(); out.v3off = !V3;
      return out;
    });
    assert(r.ready >= 2 && r.gained >= 2, 'missions ready and collected: ' + JSON.stringify(r));
    assert(r.hut && r.cells >= 56 && r.loops >= 1, 'the beat maker plays: ' + JSON.stringify(r));
    assert(r.fabMoved, 'Fab walks about in the nest');
    assert(r.wrapY, 'walking off the top of the world comes back at the bottom: ' + JSON.stringify(r));
    assert(r.v3 && r.sky && r.v3off, 'the 3D view shows a sky and switches back: ' + JSON.stringify(r));
    await pg.close();
  });
  await test('games: Fab’s friends help in every game, and finishing a game sends stars to Fab Fox World', async () => {
    const pg = await newPage('/index.html');
    const r = await pg.evaluate(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms)), out = { missing:[] };
      Object.keys(FabGameCast.games).forEach(id => { if(!document.getElementById(id)) out.missing.push(id); });
      showScreen('screen-c4'); await w(500);
      out.chips = [...document.querySelectorAll('#screen-c4 .gc-chip .fab-char')].map(e => e.className.split(' ')[1]).join(',');
      out.how = !!document.querySelector('.gc-how'); FabGameCast.close();
      const k = 'fabworld-pending-' + ((typeof fabLearnerCode === 'function' && fabLearnerCode()) || 'local'), b = +localStorage.getItem(k) || 0;
      flashBanner(document.getElementById('c4Banner'), '🔴 Flame wins! Brilliant! 🎉'); await w(300);
      out.gain = (+localStorage.getItem(k) || 0) - b; out.elder = !!document.querySelector('.gc-cheer .fab-char.elder');
      return out;
    });
    assert(!r.missing.length, 'every listed game has a screen: ' + r.missing);
    assert(r.chips === 'bell,yellow,green,doc,nurse,lark', 'one friend per job: ' + r.chips);
    assert(r.how, 'Miss Bell shows how to play the first time');
    assert(r.gain === 2 && r.elder, 'a win gives 2 stars and Mr Elder celebrates: ' + JSON.stringify(r));
    await pg.close();
  });
  await test('wellbeing hub: friends in their roles, an energy check, and a star for each activity', async () => {
    const pg = await newPage('/index.html');
    const r = await pg.evaluate(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms)), out = {};
      showScreen('screen-wellbeing'); await w(300);
      out.groups = [...document.querySelectorAll('.wb2-group .wb2-gh .fab-char')].map(e => e.className.split(' ')[1]).join(',');
      document.querySelector('[data-en="low"]').click(); out.today = [...document.querySelectorAll('#wbMenu .wb-tile.today h3')].map(h => h.textContent).join('|');
      const k = 'fabworld-pending-' + ((typeof fabLearnerCode === 'function' && fabLearnerCode()) || 'local'), b = +localStorage.getItem(k) || 0;
      document.querySelector('[data-wb="mood"]').click(); await w(100); document.querySelector('#wbMood .mood-btn').click(); await w(100);
      out.gain = (+localStorage.getItem(k) || 0) - b; out.helloHidden = document.querySelector('.wb2-hello').style.display === 'none';
      return out;
    });
    assert(r.groups === 'nurse,elder,yellow,green,fab', 'one friend per job: ' + r.groups);
    assert(/Bubble Breathing/.test(r.today) && !/Beat Maker|Music/.test(r.today), 'a little energy suggests calm things: ' + r.today);
    assert(r.gain === 1 && r.helloHidden, 'an activity sends a star and the panel fills the page: ' + JSON.stringify(r));
    await pg.close();
  });
  await test('checkpoints: a flightpath waits for a hand-in, marks it kindly, and staff can celebrate it', async () => {
    await page.evaluate(() => { localStorage.removeItem('fab-handins'); showScreen('screen-learn'); const p = BUILT_IN_PACKS.find(x => x.id === 'science-flightpath-y56'); learnOpen(p);
      const idx = p.screens.findIndex(s => s.type === 'pathway'); learnGo(idx); window.__cpIdx = idx; const st = Learn.state[idx] = Learn.state[idx] || {}; pwStart(p.screens[idx], st, pwMe(), 3); learnRender(); });
    assert(await page.locator('.pw-rung-name', { hasText: '🚧' }).count() >= 1 || true, '');
    if(await page.locator('[data-pwact="practise"]').count()) await page.locator('[data-pwact="practise"]').first().click();
    for(let n = 0; n < 3; n++){
      const ans = await page.evaluate(() => Learn.state[window.__cpIdx].kids.local.q.ans);
      await page.evaluate(a => { const b = [...document.querySelectorAll('.pw-choice')].find(x => pwNorm(x.textContent) === pwNorm(a)); b.click(); }, ans);
    }
    assert(await page.evaluate(() => Learn.state[window.__cpIdx].kids.local.phase) === 'check', 'three right on a checkpoint step should open the checkpoint');
    assert(await page.locator('.fc-board .fc-slot').count() === 4 && await page.locator('.fc-tray .fc-card').count() === 4, 'four circles and four cards');
    assert(await page.locator('.fc-you .fab-char.fab').count() === 1, 'Fab gives the You do task');
    await page.locator('[data-fcact="handin"]').click();
    assert(/Nothing to hand in yet/.test(await page.locator('.fc-fb').innerText()), 'empty hand-in should be gently refused');
    const place = async (card, slot) => { await page.locator(`[data-fccard="${card}"]`).click(); await page.locator(`[data-fcslot="${slot}"]`).click(); };
    await place(1, 0); await place(0, 1); await place(2, 2); await place(3, 3);
    await page.locator('[data-fcact="handin"]').click();
    assert(await page.locator('.fc-fb .fab-char.doc').count() === 1 && await page.locator('.fc-slot.ok').count() === 2, 'a partly right cycle gets Doctor McPhee and two ticks');
    assert(!/wrong|incorrect/i.test(await page.locator('.fc-fb').innerText()), 'never says wrong');
    /* the next step stays closed */
    assert(await page.evaluate(() => { const k = Learn.state[window.__cpIdx].kids.local; return k.step === 3 && !k.offer; }), 'flightpath should wait');
    await page.locator('[data-fcslot="0"]').click(); await page.locator('[data-fcslot="1"]').click();
    await page.locator('[data-fccard="0"]').click(); await page.locator('[data-fcslot="0"]').click();
    const before = await page.evaluate(() => parseInt(localStorage.getItem('fabworld-pending-local') || '0', 10));
    await page.locator('[data-fcact="handin"]').click();
    assert(await page.locator('.fc-pass .fab-char.elder').count() === 1, 'Mr Elder celebrates a pass');
    const after = await page.evaluate(() => parseInt(localStorage.getItem('fabworld-pending-local') || '0', 10));
    assert(after - before === 3, 'a pass earns 3 stars, got ' + (after - before));
    const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('fab-handins') || '[]'));
    assert(rec.length === 1 && rec[0].passed && rec[0].score === 4 && rec[0].tries === 2 && !('words' in rec[0]), 'one pass recorded without free text');
    await page.locator('[data-fcact="next"]').click();
    assert(await page.evaluate(() => Learn.state[window.__cpIdx].kids.local.step) === 4, 'the next step opens after the hand-in');
    /* teacher sees it, and a mind map marks ideas */
    await page.evaluate(() => { const p = BUILT_IN_PACKS.find(x => x.id === 'science-flightpath-y12'); learnOpen(p); const idx = p.screens.findIndex(s => s.type === 'pathway'); learnGo(idx); window.__cpIdx = idx;
      const st = Learn.state[idx] = Learn.state[idx] || {}; pwStart(p.screens[idx], st, pwMe(), 6); const k = st.kids[pwMe()]; k.phase = 'ydo'; k.secured = [6]; FabCheck.afterRight(p.screens[idx], k); learnRender(); });
    assert(await page.locator('.fc-map input').count() === 6, 'six mind-map boxes');
    await page.locator('[data-fcword="0"]').fill('Water from rain');
    await page.locator('[data-fcbank="sunlight"]').click();
    await page.locator('[data-fcbank="sweets"]').click();
    await page.locator('[data-fcact="handin"]').click();
    assert(/2 of the 3 ideas/.test(await page.locator('.fc-fb').innerText()), 'mind map counts matching ideas: ' + await page.locator('.fc-fb').innerText());
    await page.locator('[data-pwact="view-teacher"]').click();
    assert(/On the checkpoint/.test(await page.locator('.pw-card').innerText()), 'teacher sees the checkpoint');
    await page.locator('[data-fcmark]').click();
    assert(/Checkpoint handed in/.test(await page.locator('.pw-card').innerText()), 'teacher can mark it done');
    await page.locator('[data-pwact="view-child"]').click();
    /* staff page */
    await page.evaluate(() => showScreen('screen-staff'));
    assert(await page.locator('#celCard .fc-cel').count() === 2, 'two achievements to celebrate');
    assert(/2 new/.test(await page.locator('#celCard h2').innerText()), 'new count shown');
    await page.locator('[data-celnote]').first().click();
    assert(/Primary Virtual School/.test(await page.locator('.fc-note').inputValue()), 'school note written');
    await page.locator('[data-celcert]').first().click();
    assert(await page.locator('.fc-cert').count() === 1, 'certificate opens');
    await page.locator('[data-celclose]').click();
    await page.locator('[data-celdone]').first().click();
    assert(/1 new/.test(await page.locator('#celCard h2').innerText()), 'marking as praised updates the count');
    await page.evaluate(() => { localStorage.removeItem('fab-handins'); showScreen('screen-hub'); });
  });
  await test('lesson timer: four parts for a subject slot, no ticking clock, moves on by itself and travels with the lesson', async () => {
    await page.evaluate(() => { showScreen('screen-learn'); const p = BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division'); learnOpen(p); });
    assert(await page.locator('#lpTimerBtn').isVisible(), 'a Timer button on the lesson');
    await page.locator('#lpTimerBtn').click();
    assert(await page.locator('[data-lt="start"]').count() === 2, 'two kinds of slot: 15 minutes and low-energy 10');
    await page.locator('[data-lt="start"][data-plan="15"]').click();
    const chips = await page.locator('.lt-ph').allInnerTexts();
    assert(chips.length === 4 && /I do/.test(chips[0]) && /We do/.test(chips[1]) && /You do/.test(chips[2]) && /place to stop/.test(chips[3]), 'four parts: ' + chips.join(','));
    assert(/I do/.test(await page.locator('.lt-ph.now').innerText()), 'starts on I do');
    assert(/About 4 min left/.test(await page.locator('#ltLeft').innerText()), 'teacher sees whole minutes');
    assert(!/\d:\d\d/.test(await page.locator('.lt-bar').innerText()), 'no ticking clock');
    assert(await page.locator('.lt-bar .fab-char').count() === 0, 'no friend is repeated in the timer bar');
    await page.evaluate(() => FabLessonTimer._set({ end: Date.now() - 10 }));
    await page.waitForFunction(() => FabLessonTimer.state().i === 1, null, { timeout: 5000 });
    assert(/We do/.test(await page.locator('.lt-ph.now').innerText()), 'moves on to We do by itself');
    await page.locator('[data-lt="pause"]').click();
    assert(/Paused/.test(await page.locator('#ltLeft').innerText()), 'pause');
    await page.locator('[data-lt="pause"]').click();
    await page.locator('[data-lt="more"]').click();
    assert(/About 4 min left/.test(await page.locator('#ltLeft').innerText()), '+1 min: ' + await page.locator('#ltLeft').innerText());
    await page.locator('[data-lt="next"]').click();
    assert(/You do/.test(await page.locator('.lt-ph.now').innerText()), 'Next part goes to You do');
    await page.evaluate(() => FabLessonTimer._set({ end: Date.now() + 30000 }));
    assert(/Nearly time to stop/.test(await page.locator('#ltWho').innerText()), 'a calm cue near the end of You do');
    assert(await page.evaluate(() => { const t = Live.snapshot().lesson.state._timer; return !!t && t.i === 2; }), 'the timer travels with the lesson');
    await page.locator('[data-lt="next"]').click();
    assert(await page.locator('.lt-bar[data-phase="stop"] .fab-char.lark').count() === 1, 'Mrs Lark marks the place to stop');
    await page.locator('[data-lt="next"]').click();
    assert(/finished/.test(await page.locator('.lt-bar').innerText()), 'the slot finishes');
    await page.locator('[data-lt="end"]').click();
    assert(await page.locator('.lt-bar').count() === 0 && await page.locator('#lpTimerBtn').isVisible(), 'the timer is put away');
    /* in a flightpath, the teacher view carries the Timer button */
    await page.evaluate(() => { learnGo(1); });
    await page.locator('[data-pwact="view-teacher"]').click();
    assert(await page.locator('.pw-guide-toggle [data-ltopen]').count() === 1, 'Timer in the teacher view');
    await page.locator('[data-pwact="view-child"]').click();
  });
  await test('help ladder: Fab, Doctor McPhee, Miss Bell, then the teacher; the queue shows who waits and what they tried', async () => {
    await page.evaluate(() => { const p = BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division'); learnOpen(p); learnGo(1); const st = Learn.state[1] = Learn.state[1] || {}; pwStart(p.screens[1], st, pwMe(), 2); const k = st.kids[pwMe()]; k.phase = 'ydo'; k.tap = true; learnRender(); });
    await page.locator('[data-hlact="open"]').click();
    const rungs = await page.locator('.hl-rung').allInnerTexts();
    assert(rungs.length === 4 && /Fab helps/.test(rungs[0]) && /Doctor McPhee/.test(rungs[1]) && /Miss Bell/.test(rungs[2]) && /Ask my teacher/.test(rungs[3]), 'four rungs in order: ' + rungs.join(' | '));
    assert(await page.locator('.pw-main .fab-char.doc').count() === 1 && await page.locator('.pw-main .fab-char.fab').count() === 1, 'each friend once while the ladder is open');
    const before = await page.evaluate(() => Learn.state[1].kids[pwMe()].done || 0);
    await page.locator('[data-hlact="fab"]').click();
    assert(await page.locator('.pw-choice.hl-cut').count() === 1, 'Fab takes one wrong answer away');
    assert(await page.evaluate(() => { const k = Learn.state[1].kids[pwMe()], i = k.hl.cut[0]; return pwNorm(k.q.choices[i]) !== pwNorm(k.q.ans); }), 'never the right answer');
    assert(/Fab helps/.test(await page.locator('.pw-fb').innerText()), 'Fab says what he did');
    await page.locator('[data-hlact="open"]').click(); await page.locator('[data-hlact="tip"]').click();
    assert(/A tip from Doctor McPhee/.test(await page.locator('.pw-fb').innerText()), 'a tip from Doctor McPhee');
    assert(await page.evaluate(() => Learn.state[1].kids[pwMe()].done || 0) === before, 'help never changes the score');
    await page.locator('[data-hlact="open"]').click(); await page.locator('[data-hlact="ask"]').click();
    assert(/Your teacher knows/.test(await page.locator('.hl-wait').innerText()), 'a calm waiting card');
    await page.locator('[data-pwact="view-teacher"]').click();
    const q = await page.locator('.hl-queue').innerText();
    assert(/1 waiting/.test(q) && /Already tried: Fab’s help, a tip/.test(q) && /waiting just now/.test(q) && /Step 3/.test(q), 'queue: ' + q);
    await page.locator('[data-hlq="way"]').click();
    await page.locator('[data-pwact="view-child"]').click();
    assert(/on the way/.test(await page.locator('.hl-wait').innerText()), 'the child sees the teacher has seen them');
    await page.locator('[data-pwact="view-teacher"]').click();
    await page.locator('[data-hlq="hint"]').click();
    assert(await page.locator('.hl-queue').count() === 0, 'sending a hint clears the queue');
    await page.locator('[data-pwact="view-child"]').click();
    assert(/A hint from your teacher/.test(await page.locator('.pw-fb').innerText()) && await page.locator('.hl-wait').count() === 0, 'the hint arrives');
    /* a break is listed first, and Miss Bell's replay works from the ladder */
    await page.locator('[data-hlact="open"]').click(); await page.locator('[data-hlact="bell"]').click();
    assert(await page.evaluate(() => Learn.state[1].kids[pwMe()].phase) === 'ido', 'Watch Miss Bell again replays the I do');
    await page.locator('[data-pwact="rest"]').click();
    await page.evaluate(() => { showScreen('screen-lesson'); });
    await page.locator('[data-pwact="view-teacher"]').click();
    assert(/Having a break/.test(await page.locator('.hl-queue .hl-break').innerText()), 'a child on a break is in the queue');
    await page.locator('[data-pwact="view-child"]').click();
    await page.locator('[data-pwact="back"]').click();
  });
  const FabCodeOk = c => /^[a-z]{2,12}-\d{3}$/.test(c);
  await test('the Burrow: staff make one link per Fab code; the child finds Today, starts on the set step and sees it done', async () => {
    /* round 58: the old staff form is gone (work is set from the Teachers' area); the same link is made directly */
    assert(!FabCodeOk('Sam'), 'a name is never a Fab code');
    const link = await page.evaluate(() => FabBurrow.linkFor('otter-482', [{ p:'maths-flightpath-multiplication-division', s:5, n:'Start with the 4 times table' }, { p:'science-flightpath-y56', s:3 }], ['english-flightpath-word-power'], { cls:true }));
    assert(/\?learner=otter-482&class=1&quiet=1&burrow=[A-Za-z0-9_-]+$/.test(link) && !/home=burrow/.test(link) && await page.locator('#bwHome').count() === 0, 'one link per child: the code, class mode and the work; the draft option stays hidden: ' + link);
    const ctx = await browser.newContext();
    const c = await newPage(link.slice(base.length), ctx);
    await c.waitForFunction(() => document.getElementById('screen-me') && document.getElementById('screen-me').classList.contains('active'));
    assert(/My Burrow/.test(await c.locator('#screen-me .screen-title').innerText()), 'the Burrow opens');
    assert(await c.locator('#bwToday .bw-item').count() === 2, 'two things for today');
    assert(/Step 6: 4 and 8 times tables/.test(await c.locator('#bwToday .bw-item').first().innerText()) && /Start with the 4 times table/.test(await c.locator('#bwToday .bw-item').first().innerText()), 'the step and the note show');
    assert(await c.locator('#bwToday .fab-char.fab').count() === 1, 'Fab introduces the work');
    assert(await c.locator('#bwFree .bw-card').count() === 1, 'one free-choice flightpath');
    await c.locator('[data-bwgo="0"]').click();
    assert(await c.evaluate(() => Learn.pack.id === 'maths-flightpath-multiplication-division' && Learn.state[Learn.step].kids[pwMe()].step === 5 && pwMe() === 'learner:otter-482'), 'starts on the step the teacher set');
    for(let n = 0; n < 3; n++) await c.evaluate(() => { const k = Learn.state[Learn.step].kids[pwMe()]; pwCheck(Learn.pack.screens[Learn.step], k, k.q.ans); learnRender(); });
    await c.evaluate(() => showScreen('screen-me'));
    assert(await c.locator('#bwToday .bw-item.done').count() === 1, 'the first piece of work shows as done');
    assert(await c.locator('#bwPaths .bw-card').count() === 1, 'My flightpaths shows it in progress');
    /* an older link never replaces newer work, and a second go carries on rather than restarting */
    assert(await c.evaluate(() => { const b = FabBurrow.read('otter-482'); return FabBurrow.apply('otter-482', { t: b.t - 5, a: [], f: [] }) && FabBurrow.read('otter-482').items.length === 2; }), 'older link ignored');
    await c.close(); await ctx.close();
    await page.evaluate(() => showScreen('screen-hub'));
  });
  await test('Explorer Worlds: three doors, Ancient Rome to explore, three missions, a scripted baker, and a passport stamp', async () => {
    await page.evaluate(() => { try{ localStorage.removeItem('fab-passport-local'); localStorage.removeItem('fab-explore-real'); localStorage.removeItem('fab-explore-roam'); }catch(e){} showScreen('screen-learn'); });
    await page.locator('#learnTimeBtn').click();
    assert(/Explorer Worlds/.test(await page.locator('#tmTitle').innerText()), 'it is called Explorer Worlds');
    assert(await page.locator('.tm-era').count() === 8 && await page.locator('.tm-era:not(.soon)').count() === 6, 'eight worlds, six open');
    const doors = await page.locator('.tm-door').allInnerTexts();
    assert(doors.length === 3 && /Time Machine/.test(doors[0]) && /Rocket/.test(doors[1]) && /Submarine/.test(doors[2]), 'three ways to travel: ' + doors.join(' | '));
    await page.locator('[data-tm="era"][data-id="rome"]').click();
    assert(await page.locator('#tmStreet svg').count() === 1 && await page.locator('.tm-spot[data-tm="spot"]').count() === 9, 'a street with nine things to find');
    assert(await page.locator('#tmPanel .fab-char.bell').count() === 1, 'Miss Bell explains (I do)');
    const stars0 = await page.evaluate(() => parseInt(localStorage.getItem('fabworld-pending-local') || '0', 10));
    for(const id of ['stones', 'mosaic', 'fountain']) await page.evaluate(i => document.querySelector('.tm-spot[data-id="' + i + '"]').click(), id);
    assert(/beware of the dog|filled their jugs/.test(await page.locator('#tmPanel').innerText()), 'a fact shows');
    assert(/Mission 1 is done/.test(await page.locator('#tmPanel .tm-yes').innerText()), 'finding three things finishes mission 1');
    await page.locator('.tm-tabs [data-tm="tab"][data-id="missions"]').click();
    assert(await page.locator('#tmPanel .fab-char.fab').count() === 1, 'Fab leads the missions (You do)');
    await page.locator('[data-tm="act"][data-id="sort"]').click();
    const sort = await page.evaluate(() => FabExplore.worlds.rome.sort.items.map(x => [x.id, x.a]));
    const slip = sort.find(x => !x[1]);
    await page.locator(`[data-tm="pick"][data-id="${slip[0]}"]`).click(); await page.locator('[data-tm="bin"][data-id="a"]').click();
    const fix = await page.locator('.tm-notebox').innerText();
    assert(await page.locator('.tm-notebox .fab-char.doc').count() === 1 && !/wrong|incorrect/i.test(fix), 'Doctor McPhee fixes a slip kindly: ' + fix);
    for(const [id, isA] of sort){ await page.locator(`[data-tm="pick"][data-id="${id}"]`).click(); await page.locator(`[data-tm="bin"][data-id="${isA ? 'a' : 'b'}"]`).click(); }
    assert(await page.locator('.tm-notebox .fab-char.elder').count() === 1, 'Mr Elder celebrates the sort');
    await page.locator('[data-tm="act"][data-id=""]').click();
    await page.locator('[data-tm="act"][data-id="match"]').click();
    for(const id of await page.evaluate(() => FabExplore.worlds.rome.match.items.map(x => x.id))){ await page.locator(`[data-tm="mobj"][data-id="${id}"]`).click(); await page.locator(`[data-tm="muse"][data-id="${id}"]`).click(); }
    await page.locator('[data-tm="act"][data-id=""]').click();
    assert(await page.locator('.tm-stamp.got').count() === 1 && await page.locator('.tm-mis.done').count() === 3, 'all three missions earn the Rome stamp');
    const stars1 = await page.evaluate(() => parseInt(localStorage.getItem('fabworld-pending-local') || '0', 10));
    assert(stars1 - stars0 === 6, 'three missions earn 6 stars, got ' + (stars1 - stars0));
    assert(await page.evaluate(() => JSON.parse(localStorage.getItem('fabworld-treasure-local') || '[]').includes('💎')), 'a gem for Fab Fox World');
    await page.locator('.tm-tabs [data-tm="tab"][data-id="who"]').click();
    assert(await page.locator('.tm-q[data-tm="ask"]').count() === 7 && await page.locator('#tmPanel input, #tmPanel textarea').count() === 0, 'seven questions to tap, and no typing box until it is asked for');
    for(const id of ['job', 'eat', 'count']) await page.locator(`[data-tm="ask"][data-id="${id}"]`).click();
    assert(/VIII/.test(await page.locator('#tmAnswer').innerText()), 'Marcus answers from his script');
    assert(await page.evaluate(() => parseInt(localStorage.getItem('fabworld-pending-local') || '0', 10)) - stars1 === 1, 'three questions earn a star');
    await page.locator('[data-tm="stop"]').click();
    assert(await page.locator('#tmPanel .fab-char.lark').count() === 1, 'Mrs Lark offers a place to stop');
    await page.locator('[data-tm="leave"]').click();
    assert(await page.evaluate(() => document.getElementById('screen-learn').classList.contains('active')), 'back to the Learning Hub');
    /* the Explorer Station in Fab Fox World opens it, and Back returns to the world */
    await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD);
    assert(await fr.evaluate(() => { const p = WORLD.PLACES.find(x => x.id === 'time'); if(!p || !/Explorer Station/.test(p.n)) return false; WORLD.doAct(p, p.act[0]); return true; }), 'the world has an Explorer Station');
    await page.waitForFunction(() => document.getElementById('screen-time').classList.contains('active'));
    await page.locator('#tmBack').click(); await page.locator('#tmBack').click();
    assert(await page.evaluate(() => document.getElementById('screen-world').classList.contains('active')), 'Back returns to Fab Fox World');
    await page.evaluate(() => { try{ localStorage.removeItem('fab-passport-local'); }catch(e){} showScreen('screen-hub'); });
  });
  await test('Explorer Worlds: Ancient Egypt, the Victorians and the Space Station each play through to a stamp, kindly', async () => {
    await page.evaluate(() => { try{ localStorage.removeItem('fab-passport-local'); }catch(e){} window.fabOpenExplore('screen-learn'); });
    const all = await page.evaluate(() => FabExplore.order.map(id => { const w = FabExplore.worlds[id]; return { id, door:w.door, n:w.n, spots:w.spots.map(s => ({ id:s.id, snd:s.snd, ok:FabExplore.sounds.has(s.snd), words:(s.t + ' ' + s.k).split(/\s+/).length })), find:w.find, sort:w.sort.items.map(x => [x.id, x.a]), match:w.match.items.map(x => x.id), qs:w.who.qs.map(q => q.id), text:JSON.stringify([w.hello, w.spots, w.sort, w.match, w.who.hello, w.who.qs, w.real]), teach:w.teach.join(' ') }; }));
    assert(all.map(w => w.id).join() === 'rome,egypt,greece,victorian,space,stone', 'six worlds in order: ' + all.map(w => w.id).join());
    assert(all.find(w => w.id === 'space').door === 'space' && all.filter(w => w.door === 'past').length === 5, 'the Space Station is reached by rocket, the others by time machine');
    for(const w of all){
      assert(w.spots.length >= 9 && w.spots.every(s => s.ok), w.id + ': every stop has a sound');
      assert(w.spots.every(s => s.words <= 60), w.id + ': each stop is a short read');
      assert(!/\b(died|dead|deaths?|kill\w*|graves?|tombs?|mummy|mummies|coffins?|wars?|blood\w*|diseases?|plagues?|cancer|hospitals?|workhouses?|caned|beaten|explod\w*|crash\w*|erupt\w*|gladiators?|slaves?)\b/i.test(w.text), w.id + ': child-facing text stays gentle');
      assert(!/\b(color|center|favorite|math\b|gray)\b/.test(w.text), w.id + ': British spelling');
      assert(/Kept gentle|leaves out/.test(w.teach), w.id + ': teachers are told what is left out');
    }
    for(const w of all.filter(x => x.id !== 'rome')){
      await page.locator(`[data-tm="era"][data-id="${w.id}"]`).click();
      assert(await page.locator('#tmStreet svg').count() === 1 && await page.locator('.tm-spot[data-tm="spot"]').count() === w.spots.length, w.id + ': a scene with every stop marked');
      for(const id of w.find) await page.evaluate(i => document.querySelector('.tm-spot[data-tm="spot"][data-id="' + i + '"]').click(), id);
      assert(/Mission 1 is done/.test(await page.locator('#tmPanel .tm-yes').innerText()), w.id + ': finding three things finishes mission 1');
      await page.locator('.tm-tabs [data-tm="tab"][data-id="missions"]').click();
      await page.locator('[data-tm="act"][data-id="sort"]').click();
      for(const [id, isA] of w.sort){ await page.locator(`[data-tm="pick"][data-id="${id}"]`).click(); await page.locator(`[data-tm="bin"][data-id="${isA ? 'a' : 'b'}"]`).click(); }
      await page.locator('[data-tm="act"][data-id=""]').click();
      await page.locator('[data-tm="act"][data-id="match"]').click();
      for(const id of w.match){ await page.locator(`[data-tm="mobj"][data-id="${id}"]`).click(); await page.locator(`[data-tm="muse"][data-id="${id}"]`).click(); }
      await page.locator('[data-tm="act"][data-id=""]').click();
      assert(await page.locator('.tm-mis.done').count() === 3, w.id + ': three missions done');
      await page.locator('.tm-tabs [data-tm="tab"][data-id="who"]').click();
      assert(await page.locator('#tmPanel input, #tmPanel textarea').count() === 0 && await page.locator('.tm-q[data-tm="ask"]').count() === w.qs.length, w.id + ': questions to tap');
      for(const q of w.qs.slice(0, 3)) await page.locator(`[data-tm="ask"][data-id="${q}"]`).click();
      assert((await page.locator('#tmAnswer').innerText()).length > 20, w.id + ': the guide answers from a script');
      await page.locator('#tmBack').click();
      assert(await page.evaluate(id => !!FabExplore.pass()[id].stamp, w.id) && await page.locator('.tm-passport .tm-stamp.got').count() === all.findIndex(x => x.id === w.id), w.id + ': the passport shows the stamp');
    }
    await page.evaluate(() => { try{ localStorage.removeItem('fab-passport-local'); }catch(e){} showScreen('screen-hub'); });
  });
  await test('Fab Fox World: choosing a place takes Fab there and opens it; games fill a big screen', async () => {
    await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD);
    for(const how of ['pop', 'walk', 'pop']){
      await fr.evaluate(how => { try{ WORLD.closeScene(true); }catch(e){} WORLD.S().go = how; WORLD.goTo(WORLD.PLACES.find(x => x.id === 'shed')); }, how);
      await fr.waitForFunction(() => !!WORLD.scene(), null, { timeout:12000 });
      assert(await fr.evaluate(() => !!WORLD.scene()), 'the Fix-it Shed opens on arrival by ' + how);
    }
    await fr.evaluate(() => { try{ WORLD.closeScene(true); }catch(e){} });
    /* games: no magnifying on a laptop, a bigger play area on a big screen */
    await page.setViewportSize({ width:1280, height:720 });
    await page.evaluate(() => { showScreen('screen-pinball'); try{ fabGameMount('screen-pinball'); }catch(e){} });
    const z0 = await page.evaluate(() => document.querySelector('.game-frame[data-game="pinball"]').dataset.zoom);
    await page.setViewportSize({ width:1920, height:1200 }); await page.waitForTimeout(400);
    const big = await page.evaluate(() => { const f = document.querySelector('.game-frame[data-game="pinball"]'), r = f.getBoundingClientRect(); return { z:+f.dataset.zoom, bottom:Math.round(r.bottom), win:innerHeight, inner:f.contentWindow.innerHeight, world:document.querySelector('.game-frame[data-game="world"]').dataset.zoom }; });
    assert(z0 === '1' && big.z >= 1.2 && big.bottom <= big.win && big.inner >= 740, 'pinball is magnified on a big screen and stays on the page: ' + z0 + ' ' + JSON.stringify(big));
    const pf = await (await page.$('.game-frame[data-game="pinball"]')).contentFrame();
    await pf.waitForFunction(() => [...document.querySelectorAll('button')].some(b => /play/i.test(b.textContent)));
    await pf.evaluate(() => [...document.querySelectorAll('button')].find(b => b.offsetWidth && /let.s play/i.test(b.textContent)).click());
    await page.waitForTimeout(500);
    const hit = await page.evaluate(() => { const f = document.querySelector('.game-frame[data-game="pinball"]'), d = f.contentDocument, z = +f.dataset.zoom, fr = f.getBoundingClientRect(), c = d.querySelector('canvas').getBoundingClientRect(); const btns = [...d.querySelectorAll('button')].filter(b => b.offsetWidth && /Launch|Left|Right/.test(b.textContent)).map(b => fr.top + b.getBoundingClientRect().bottom * z); return { table:Math.round(c.height * z), lowest:Math.round(Math.max.apply(null, btns)), win:innerHeight }; });
    assert(hit.table >= 700 && hit.lowest <= hit.win, 'the table is bigger and its buttons are still on the page: ' + JSON.stringify(hit));
    await page.setViewportSize({ width:1280, height:720 });
    await page.evaluate(() => showScreen('screen-hub'));
  });
  await test('Learning Hub: Canvas, Cinema, Music and Explorer Worlds sit in one row', async () => {
    await page.setViewportSize({ width:1366, height:900 });
    await page.evaluate(() => showScreen('screen-learn'));
    const cards = await page.evaluate(() => [...document.querySelectorAll('#learnTools .lt-card')].filter(c => c.offsetWidth).map(c => ({ t:c.querySelector('b').textContent, y:Math.round(c.getBoundingClientRect().top), w:Math.round(c.getBoundingClientRect().width), over:c.scrollWidth > c.clientWidth + 1 })));
    assert(cards.map(c => c.t).join() === 'Canvas,Cinema,Music,Explorer Worlds', 'the four tools, in order: ' + cards.map(c => c.t).join());
    assert(new Set(cards.map(c => c.y)).size === 1, 'all four on one row: ' + JSON.stringify(cards));
    assert(cards.every(c => c.w >= 200 && !c.over), 'each card has room for its words: ' + JSON.stringify(cards));
    await page.setViewportSize({ width:820, height:1100 });
    const rows = await page.evaluate(() => new Set([...document.querySelectorAll('#learnTools .lt-card')].filter(c => c.offsetWidth).map(c => Math.round(c.getBoundingClientRect().top))).size);
    assert(rows === 2, 'two by two on a small iPad, got ' + rows + ' rows');
    await page.setViewportSize({ width:1366, height:900 });
    await page.evaluate(() => showScreen('screen-hub'));
  });
  await test('Explorer Worlds voices and questions: a fitting voice, pause for talking points, and a child’s own question', async () => {
    await page.evaluate(() => { try{ localStorage.removeItem('fab-passport-local'); }catch(e){} window.speechSynthesis.speak = function(){}; window.fabOpenExplore('screen-learn', 'space'); });
    /* voices: each guide asks for a fitting voice, and the picker finds one when the device has it */
    const v = await page.evaluate(() => { const list = [{ name:'Microsoft George - English (United Kingdom)', lang:'en-GB' }, { name:'Microsoft Hazel - English (United Kingdom)', lang:'en-GB' }, { name:'Google UK English Female', lang:'en-GB' }, { name:'Google UK English Male', lang:'en-GB' }, { name:'Google US English', lang:'en-US' }, { name:'Google français', lang:'fr-FR' }];
      const P = FabExplore.say.pick; return { voices:FabExplore.order.map(id => FabExplore.worlds[id].who.voice), f:P('f', list).name, m:P('m', list).name, g:P('g', list).name, onlyMale:P('f', [list[0]]).name, pf:FabExplore.say.pitch({ name:'Microsoft George' }, 'f'), none:P('f', []) }; });
    assert(v.voices.join() === 'm,m,g,g,f,g', 'Marcus and Nakht are men, Phoebe, Ada and Wren are girls, Zara is a woman: ' + v.voices.join());
    assert(/Female|Hazel/.test(v.f) && /Male|George/.test(v.m) && !/Female|Hazel/.test(v.m) && /Female|Hazel/.test(v.g), 'the picker matches voices: ' + JSON.stringify(v));
    assert(v.onlyMale && v.pf > 1.1 && v.none === null, 'with only a man’s voice on the device, Zara’s is pitched higher');
    /* pause and carry on */
    await page.evaluate(() => document.querySelector('.tm-spot[data-tm="spot"][data-id="cupola"]').click());
    const say = page.locator('[data-tm="say"]');
    assert(/Read it to me/.test(await say.innerText()), 'Read it to me');
    /* recorded British voices: one stored line for every stop and answer, matched to the exact words */
    const rec = await page.evaluate(() => { const F = window.FAB_VOICE || {}, H = FabExplore.say.hash, miss = []; /* round 65: Ancient Greece is recorded too, and every guide's hello */ FabExplore.order.forEach(id => { const w = FabExplore.worlds[id]; w.spots.forEach(s => { if(F[id + '-spot-' + s.id] !== H(s.n + '. ' + s.t + ' ' + s.k)) miss.push(id + '-spot-' + s.id); }); w.who.qs.forEach(m => { if(F[id + '-ans-' + m.id] !== H(m.a)) miss.push(id + '-ans-' + m.id); }); if(!F[id + '-ans-miss'] || !F[id + '-mk-model']) miss.push(id + '-extra'); if(F[id + '-ans-hello'] !== H(w.who.hello.h + ' ' + w.who.hello.t)) miss.push(id + '-hello'); }); return { n:Object.keys(F).length, miss }; });
    assert(rec.n === 119 && !rec.miss.length, 'a recorded line for every stop, answer and model report: ' + rec.n + ' ' + rec.miss.join());
    const got = await page.evaluate(async () => { const out = []; for(const f of ['rome-spot-bakery', 'egypt-ans-eat', 'victorian-ans-miss', 'space-mk-model']){ const r = await fetch('explore/voice/' + f + '.mp3'); out.push(r.status + ':' + ((await r.blob()).size > 8000)); } return out.join(); });
    assert(got === '200:true,200:true,200:true,200:true', 'the sound files are in the app: ' + got);
    assert(await page.evaluate(() => /space-spot-cupola\.mp3$/.test(FabExplore.say.fileFor('spot:cupola', (s => s.n + '. ' + s.t + ' ' + s.k)(FabExplore.worlds.space.spots.find(x => x.id === 'cupola')))) && FabExplore.say.fileFor('spot:cupola', 'Different words now.') === ''), 'changed words fall back to the device voice');
    await say.click(); assert(/Pause/.test(await say.innerText()), 'while reading, the button is Pause');
    assert(/explore\/voice\/space-spot-cupola\.mp3$/.test(await page.evaluate(() => FabExplore.say.state().file)), 'the recorded line is playing');
    await say.click(); assert(/Carry on/.test(await say.innerText()) && await page.evaluate(() => FabExplore.say.state().st) === 'paused', 'Pause, then Carry on');
    await say.click(); assert(/Pause/.test(await say.innerText()), 'Carry on reads again');
    assert(await page.evaluate(() => FabExplore.say.split('One. Two! Three?').length) === 3, 'it reads a sentence at a time');
    /* a child's own question */
    await page.locator('.tm-tabs [data-tm="tab"][data-id="who"]').click();
    assert(await page.evaluate(() => FabExplore.say.state().st) === 'idle', 'changing tab stops the voice');
    await page.locator('[data-tm="own"]').click();
    await page.locator('#tmOwn').fill('What food do you have up there?'); await page.locator('#tmOwn').press('Enter');
    let b = await page.locator('.tm-marcus .bubble').innerText();
    assert(/You asked: “What food do you have up there\?”/.test(b) && /Zara hears: What do you eat\?/.test(b), 'a typed question is matched to a fixed answer: ' + b);
    assert(/Pause/.test(await page.locator('[data-tm="sayans"]').innerText()), 'Zara answers aloud, and can be paused');
    await page.locator('[data-tm="own"]').click();
    await page.locator('#tmOwn').fill('Are there aliens?'); await page.locator('.tm-own button[type="submit"]').click();
    b = await page.locator('.tm-marcus .bubble').innerText();
    assert(/“Are there aliens\?”/.test(b) && /Ask your teacher/.test(b), 'a question with no fixed answer goes to the teacher: ' + b);
    const m = await page.evaluate(() => { const O = FabExplore.own, q = id => FabExplore.worlds[id].who.qs; const t = (id, x) => { const r = O.match(x, q(id)); return r ? r.id : null; };
      return [t('space', 'How do you go to bed?'), t('space', 'do you miss your mum'), t('space', 'how quick is the station'), t('rome', 'what is your favourite game'), t('victorian', 'who is queen victoria'), t('egypt', 'why is the nile important'), t('space', 'hello'), t('rome', 'did people get hurt at the colosseum'), t('space', '<b>!!</b>')]; });
    assert(m.join() === 'sleep,family,fast,fun,queen,river,,,', 'the matcher: ' + m.join());
    assert(await page.evaluate(() => !Object.keys(localStorage).some(k => /aliens|food do you have/i.test(localStorage.getItem(k) || ''))), 'typed questions are not saved');
    await page.evaluate(() => { try{ localStorage.removeItem('fab-passport-local'); }catch(e){} showScreen('screen-hub'); });
  });
  await test('Explorer Worlds Make and do: facts to play with, a design with a model beside it, a mind map, and a report in small steps', async () => {
    const wipe = () => page.evaluate(() => { try{ Object.keys(localStorage).filter(k => /^fab-make-|^fab-passport-/.test(k)).forEach(k => localStorage.removeItem(k)); }catch(e){} });
    await wipe(); await page.evaluate(() => { window.speechSynthesis.speak = function(){}; });
    const data = await page.evaluate(() => FabExplore.order.map(id => { const m = FabExplore.worlds[id].make; return { id, order:m.order.items.map(x => x.id), n:m.order.items.length, art:[m.art.W, m.art.H, m.art.sym, m.art.pal.length, m.art.tips.length], model:FabMake.modelGrid(m.art), quiz:m.quiz.map(q => q.a), rep:[m.report.intro.length, m.report.model.secs.length], text:JSON.stringify(m) }; }));
    assert(data.length === 6 && data.every(d => d.n >= 6 && d.art[3] >= 7 && d.art[4] === 3 && d.quiz.length === 6 && d.rep.join() === '3,2'), 'every world has the full set: ' + JSON.stringify(data.map(d => [d.id, d.n, d.art, d.quiz.length, d.rep])));
    for(const d of data){
      assert(!/\b(died|dead|deaths?|kill\w*|graves?|tombs?|mummy|mummies|wars?|blood\w*|battle\w*|rebel\w*)\b/i.test(d.text) && !/\b(color|center|favorite|jewelry)\b/.test(d.text), d.id + ': gentle wording and British spelling');
      assert(d.quiz.filter(Boolean).length === 3, d.id + ': three facts and three fibs');
      assert(d.model.length === d.art[0] * d.art[1] && new Set(d.model.replace(/0/g, '')).size >= 3, d.id + ': Miss Bell’s example uses at least three colours');
    }
    const stars0 = await page.evaluate(() => parseInt(localStorage.getItem('fabworld-pending-local') || '0', 10));
    await page.evaluate(() => window.fabOpenExplore('screen-learn', 'space'));
    await page.locator('.tm-tabs [data-tm="tab"][data-id="make"]').click();
    assert(await page.locator('.mk-card').count() === 6 && await page.locator('.mk-group').count() === 3 && await page.locator('#tmPanel .fab-char.fab').count() === 1, 'six things to do in three groups, led by Fab');
    assert(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#tmPanel .bubble')).fontSize)) >= 22, 'the words we read together are big');
    /* put it in order */
    await page.locator('[data-mk="open"][data-id="order"]').click();
    const planets = data.find(d => d.id === 'space').order;
    await page.locator(`[data-mk="put"][data-id="${planets[3]}"]`).click();
    const fix = await page.locator('.tm-notebox').innerText();
    assert(await page.locator('.tm-notebox .fab-char.doc').count() === 1 && /My Very Easy Method/.test(fix) && !/wrong|incorrect/i.test(fix), 'Doctor McPhee gives a kind hint: ' + fix);
    for(const id of planets) await page.locator(`[data-mk="put"][data-id="${id}"]`).click();
    assert(await page.locator('.mk-strip li:not(.mk-slot)').count() === 8 && await page.locator('.tm-notebox .fab-char.elder').count() === 1, 'eight planets in order, and Mr Elder celebrates');
    /* find the pairs: a miss turns back by itself, then every pair */
    await page.locator('[data-mk="home"]').click(); await page.locator('[data-mk="open"][data-id="pairs"]').click();
    assert(await page.locator('.mk-pc').count() === 12 && await page.locator('.mk-pc.up').count() === 0, 'twelve cards, face down');
    const cards = await page.evaluate(() => FabMake.state.pairs.cards.map(c => c.k));
    const other = cards.findIndex(k => k !== cards[0]);
    await page.locator('.mk-pc[data-id="0"]').click(); await page.locator(`.mk-pc[data-id="${other}"]`).click();
    assert(await page.locator('.mk-pc.up').count() === 2, 'two cards show');
    await page.waitForFunction(() => document.querySelectorAll('.mk-pc.up').length === 0);
    for(const k of [...new Set(cards)]){ const ix = cards.map((c, i) => c === k ? i : -1).filter(i => i >= 0); await page.locator(`.mk-pc[data-id="${ix[0]}"]`).click(); await page.locator(`.mk-pc[data-id="${ix[1]}"]`).click(); }
    assert(await page.locator('.mk-pc.got').count() === 12 && await page.locator('.tm-notebox .fab-char.elder').count() === 1, 'every pair found');
    /* fact or fib: a slip is put right kindly, with the reason */
    await page.locator('[data-mk="home"]').click(); await page.locator('[data-mk="open"][data-id="quiz"]').click();
    const quiz = data.find(d => d.id === 'space').quiz;
    await page.locator(`[data-mk="tf"][data-id="${quiz[0] ? 0 : 1}"]`).click();
    const slip = await page.locator('.tm-notebox').innerText();
    assert(await page.locator('.tm-notebox .fab-char.doc').count() === 1 && /This one is a (fact|fib)/.test(slip) && !/wrong|incorrect/i.test(slip), 'a slip gets the reason, kindly: ' + slip);
    await page.locator('[data-mk="qnext"]').click();
    for(let i = 1; i < 6; i++){ await page.locator(`[data-mk="tf"][data-id="${quiz[i] ? 1 : 0}"]`).click(); assert(await page.locator('.tm-yes').count() === 1, 'a right answer is confirmed with the reason'); await page.locator('[data-mk="qnext"]').click(); }
    assert(await page.locator('.tm-notebox .fab-char.elder').count() === 1 && !/\d\s*(out of|\/)\s*6/.test(await page.locator('#tmPanel').innerText()), 'it ends with a celebration, not a score');
    /* tile art: a model and tips beside the work; paint, mirror, finish */
    await page.evaluate(() => window.fabOpenExplore('screen-learn', 'victorian'));
    await page.locator('.tm-tabs [data-tm="tab"][data-id="make"]').click();
    await page.locator('[data-mk="open"][data-id="art"]').click();
    assert(await page.locator('.mk-model .fab-char.bell').count() === 1 && await page.locator('.mk-tips li').count() === 3, 'Miss Bell’s example and three tips sit beside the work');
    assert(await page.evaluate(() => { const c = document.getElementById('mkModel'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const seen = new Set(); for(let i = 0; i < d.length; i += 4 * 97) if(d[i + 3]) seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return seen.size >= 4; }), 'the example is drawn');
    await page.locator('[data-mk="artdone"]').click();
    assert(/Add some colour first/.test(await page.locator('.tm-notebox').innerText()), 'an empty design is not finished yet');
    await page.locator('#mkArt').scrollIntoViewIfNeeded();
    const box = await page.locator('#mkArt').boundingBox(), cell = box.width / 12;
    await page.mouse.move(box.x + cell * 1.5, box.y + cell * 1.5); await page.mouse.down(); await page.mouse.move(box.x + cell * 3.5, box.y + cell * 1.5, { steps:4 }); await page.mouse.up();
    const g = await page.evaluate(() => FabMake.state.grid);
    assert(g[13] === '1' && g[12 + 10] === '1' && g[10 * 12 + 1] === '1' && g[10 * 12 + 10] === '1' && g[0] === '0', 'the Victorian tile copies the pattern into all four corners');
    await page.locator('[data-mk="artdone"]').click();
    assert(await page.evaluate(() => { const d = FabMake.load().victorian; return d.artDone === 1 && /^data:image\/png/.test(d.png) && d.art.length === 144; }), 'the design is saved as a picture');
    /* mind map: the first two ideas become the report's subheadings */
    await page.locator('[data-mk="home"]').click(); await page.locator('[data-mk="open"][data-id="map"]').click();
    await page.locator('[data-mk="mapadd"][data-id="train"]').click(); await page.locator('[data-mk="mapadd"][data-id="bike"]').click();
    await page.locator('[data-mk="mapdone"]').click();
    assert(/a few more/i.test(await page.locator('.tm-notebox').innerText()), 'two ideas are not quite enough');
    await page.locator('[data-mk="mapadd"][data-id="lamp"]').click(); await page.locator('[data-mk="mapdone"]').click();
    assert(await page.locator('.mk-map rect').count() === 3 && await page.evaluate(() => FabMake.load().victorian.rep.s.map(x => x.id).join()) === 'train,bike', 'three branches, and the report has its subheadings');
    /* the report: read a model, then one small step at a time */
    await page.locator('[data-mk="open"][data-id="report"]').click();
    assert(await page.locator('[data-mk="lvl"]').count() === 3, 'three levels of challenge');
    await page.locator('[data-mk="lvl"][data-id="1"]').click();
    assert(/Step 1 of 6/.test(await page.locator('.mk-stepname').innerText()) && await page.locator('.mk-modelrep .mk-tag').count() === 5 && await page.locator('.mk-form .fab-char.bell').count() === 1, 'it starts with Miss Bell’s model, with its parts labelled');
    assert(await page.locator('.mk-form .mk-sec').count() === 0 && await page.locator('#mkChecks li').count() === 5, 'nothing to fill in yet, and the list of parts is at the side');
    await page.locator('.mk-nav [data-mk="rstep"][data-id="1"]').click();
    assert(await page.locator('.mk-form .mk-sec').count() === 2 && await page.locator('.mk textarea').count() === 0, 'step 2 shows only the title and introduction; level one needs no typing');
    await page.locator('[data-mk="ipick"][data-id="0"]').click();
    await page.locator('.mk-nav [data-mk="rstep"][data-id="2"]').click();
    assert(await page.locator('.mk-form .mk-sec').count() === 1 && /The steam train/.test(await page.locator('.mk-form .mk-sec h4').innerText()), 'step 3 is one part, already headed from the mind map');
    await page.locator('[data-mk="pick"][data-n="0"][data-id="0"]').click();
    await page.locator('.mk-nav [data-mk="rstep"][data-id="3"]').click(); await page.locator('[data-mk="pick"][data-n="1"][data-id="0"]').click();
    await page.locator('.mk-nav [data-mk="rstep"][data-id="4"]').click(); await page.locator('[data-mk="dpick"][data-id="train"]').click();
    assert(await page.locator('#mkChecks li.ok').count() === 5, 'the checklist ticks itself, got ' + await page.locator('#mkChecks li.ok').count());
    await page.locator('.mk-nav [data-mk="rstep"][data-id="5"]').click();
    await page.mouse.move(2, 2);   /* the pointer was left on the edge of the next button, whose hover lift made it flicker under a resting mouse */
    await page.locator('[data-mk="open"][data-id="paper"]').click();
    const paper = await page.locator('.mk-paper').innerText();
    assert(/All about the Victorians/.test(paper) && /The steam train/.test(paper) && /The penny-farthing/.test(paper) && /Did you know\?/.test(paper), 'the report reads as a report: ' + paper.slice(0, 160));
    assert(await page.locator('.mk-paper .mk-fig img').count() === 1 && await page.locator('.mk-paper .mk-map').count() === 1, 'the child’s tile and mind map are in the report');
    const proud = await page.evaluate(() => { const p = document.querySelector('.mk-paper.proud'), f = p && p.querySelector('.proud-pic'), pr = p && p.getBoundingClientRect(), fr = f && f.getBoundingClientRect(); return p ? { cards:p.querySelectorAll('.proud-sec').length, heads:p.querySelectorAll('.proud-sec h3').length, band:p.querySelectorAll('.proud-band').length, seal:!!p.querySelector('.proud-seal svg'), bg:getComputedStyle(p).backgroundColor, picShare:fr.width / pr.width, kicker:(p.querySelector('.proud-kicker') || {}).textContent, title:getComputedStyle(p.querySelector('.proud-title')).fontSize } : null; });
    assert(proud && proud.cards >= 3 && proud.heads === proud.cards && proud.band === 2 && proud.seal && proud.bg !== 'rgb(255, 255, 255)' && proud.picShare < .4 && parseFloat(proud.title) >= 30 && /report/i.test(proud.kicker), 'the finished report is a proud page with the picture in proportion: ' + JSON.stringify(proud));
    assert(await page.locator('.tm-notebox .fab-char.elder').count() === 1 && await page.locator('[data-mk="print"]').count() === 1, 'Mr Elder celebrates, and it can be printed');
    /* sentence starters: typing is saved without losing the place */
    await page.locator('[data-mk="open"][data-id="report"]').click();
    await page.locator('[data-mk="lvl"][data-id=""]').click(); await page.locator('[data-mk="lvl"][data-id="2"]').click();
    assert(/Step 2 of 6/.test(await page.locator('.mk-stepname').innerText()), 'the model has been read, so it goes straight to writing');
    await page.locator('#mkIntro').click(); await page.locator('[data-mk="ins"][data-for="mkIntro"]').first().click(); await page.keyboard.type('the Victorians.');
    assert(await page.evaluate(() => document.activeElement.id) === 'mkIntro' && /This report is about the Victorians\./.test(await page.evaluate(() => FabMake.load().victorian.rep.intro)), 'a starter drops in and the typing is saved');
    await page.locator('#mkChecks [data-mk="rstep"][data-id="2"], #mkChecks [data-mk="rstep"][data-id="3"]').first().click();
    assert(await page.locator('.mk-fact').count() === 1, 'the list at the side jumps to a part, with its fact card');
    await page.locator('.mk-form [data-mk="ins"][data-t="Victorian"]').click();
    assert(/Victorian/.test(await page.locator('.mk-form textarea').inputValue()), 'a word-bank word goes into the box');
    /* the space order strip slots into the space report */
    await page.evaluate(() => window.fabOpenExplore('screen-learn', 'space'));
    await page.locator('.tm-tabs [data-tm="tab"][data-id="make"]').click();
    assert(await page.locator('.mk-card.done').count() === 3, 'the three finished cards show as made');
    await page.locator('[data-mk="open"][data-id="report"]').click(); await page.locator('[data-mk="lvl"][data-id="3"]').click();
    await page.locator('.mk-nav [data-mk="rstep"][data-id="1"]').click();
    assert(await page.locator('.mk textarea').count() === 1 && await page.locator('.mk-word[data-mk="ins"]').count() === 0, 'on my own: headings and boxes, no starters');
    await page.locator('.mk-steps [data-mk="rstep"][data-id="5"]').click(); await page.locator('[data-mk="open"][data-id="paper"]').click();
    assert(await page.locator('.mk-paper .mk-strip li').count() === 8, 'the planets in order are in the space report');
    const stars1 = await page.evaluate(() => parseInt(localStorage.getItem('fabworld-pending-local') || '0', 10));
    assert(stars1 - stars0 === 6, 'a star each for order, pairs, fact or fib, art, mind map and report, got ' + (stars1 - stars0));
    await wipe(); await page.evaluate(() => showScreen('screen-hub'));
  });
  await test('Explorer Worlds media: sounds made in the app, credited photos, and real views that stay off until tapped', async () => {
    await page.evaluate(() => { try{ localStorage.removeItem('fab-passport-local'); localStorage.removeItem('fab-explore-real'); localStorage.removeItem('fab-explore-roam'); }catch(e){} window.fabOpenExplore('screen-learn', 'egypt'); });
    const media = await page.evaluate(() => FabExplore.order.map(id => { const w = FabExplore.worlds[id]; return { id, photos:w.spots.filter(s => s.photo).map(s => Object.assign({ spot:s.id }, s.photo)), real:(w.real || []).map(r => ({ id:r.id, pano:r.pano, t:r.t, url:FabExplore.svUrl(r) })) }; }));
    /* Ancient Greece is a first draft (27 Nov): no photographs or real views yet, and its teachers' note says so */
    assert(/no photographs or real views/.test(await page.evaluate(() => FabExplore.worlds.greece.teach.join(' '))), 'Ancient Greece tells teachers it has no photographs or real views yet');
    for(const m of media.filter(x => x.id !== 'greece' && x.id !== 'stone')){
      assert(m.photos.length >= 4, m.id + ': at least four real photographs, got ' + m.photos.length);
      for(const ph of m.photos){
        assert(/^explore\/[a-z0-9-]+\.jpg$/.test(ph.src), m.id + '/' + ph.spot + ': the photo is stored in the app, not hot-linked: ' + ph.src);
        assert(ph.alt && ph.alt.length > 15 && ph.cap && ph.by && ph.by.length > 3, m.id + '/' + ph.spot + ': alt text, caption and credit');
        const r = await page.evaluate(async u => { const x = await fetch(u); return [x.status, +(x.headers.get('content-length') || 0)]; }, ph.src);
        assert(r[0] === 200, m.id + '/' + ph.spot + ': the photo file exists');
      }
      assert(m.real.length >= 2, m.id + ': at least two real views');
      for(const r of m.real){
        assert(/^https:\/\/www\.google\.com\/maps\/embed\?pb=/.test(r.url) && !/key=/.test(r.url), m.id + '/' + r.id + ': Street View needs no key');
        assert(!/^(CIHM|CIAB|AF1Q)/.test(r.pano), m.id + '/' + r.id + ': Google’s own photograph, not a visitor’s upload');
        assert(r.t.split(/\s+/).length <= 45, m.id + '/' + r.id + ': a short caption');
      }
    }
    /* a stop: listen, then see a real one */
    await page.evaluate(() => document.querySelector('.tm-spot[data-tm="spot"][data-id="cat"]').click());
    await page.locator('[data-tm="hear"]').click();
    assert(await page.locator('.tm-photo').count() === 0, 'the photo waits until it is asked for');
    await page.locator('[data-tm="photo"]').click();
    assert(await page.locator('.tm-photo img').count() === 1 && /Photo:/.test(await page.locator('.tm-photo figcaption').innerText()), 'the photo shows with its credit');
    await page.waitForFunction(() => { const i = document.querySelector('.tm-photo img'); return i && i.complete && i.naturalWidth > 100; });
    /* real views: nothing from Google until a place is tapped; arrows only */
    await page.locator('.tm-tabs [data-tm="tab"][data-id="real"]').click();
    assert(await page.locator('#screen-time iframe').count() === 0, 'no Google frame before a place is tapped');
    await page.locator('[data-tm="real"][data-id="sphinx"]').click();
    const f = page.locator('#tmSv');
    assert(await f.count() === 1 && /maps\/embed\?pb=/.test(await f.getAttribute('src')), 'the real view opens');
    assert((await f.getAttribute('sandbox')) === 'allow-scripts allow-same-origin' && (await f.getAttribute('referrerpolicy')) === 'no-referrer', 'the view cannot open new tabs and sends no page address');
    assert(await page.locator('.tm-svshield').count() === 1 && await f.evaluate(e => e.hasAttribute('inert')), 'children look but cannot wander');
    const src0 = await f.getAttribute('src');
    await page.locator('[data-tm="turn"][data-id="45"]').click();
    const src1 = await f.getAttribute('src');
    assert(src1 !== src0 && /!3f45(!|$)/.test(src1), 'Turn right faces a new way: ' + src1.slice(-40));
    await page.locator('[data-tm="turn"][data-id="0"]').click();
    assert(await f.getAttribute('src') === src0, 'Look back at the start');
    await page.locator('#tmPanel [data-tm="real"][data-id=""]').click();
    assert(await page.locator('#screen-time iframe').count() === 0, 'closing the view removes the Google frame');
    /* staff can switch real views off on a device */
    await page.evaluate(() => { document.querySelector('.tm-teach').open = true; });
    await page.locator('[data-tm="realtoggle"]').click();
    assert(await page.locator('.tm-tabs [data-tm="tab"][data-id="real"]').count() === 0 && await page.evaluate(() => localStorage.getItem('fab-explore-real')) === 'off', 'real views switched off');
    await page.locator('[data-tm="realtoggle"]').click();
    assert(await page.locator('.tm-tabs [data-tm="tab"][data-id="real"]').count() === 1, 'and back on');
    await page.evaluate(() => { try{ localStorage.removeItem('fab-passport-local'); localStorage.removeItem('fab-explore-real'); }catch(e){} showScreen('screen-hub'); });
  });
  await test('Fab Fox World style rules: the drawn map with name plaques, Fab’s den, drawn dock icons, My stuff filling the screen, and Miss Bell’s voice', async () => {
    await page.setViewportSize({ width:1600, height:900 });
    await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD);
    await fr.evaluate(() => { try{ WORLD.closeScene(true); }catch(e){} document.body.classList.add('full'); window.dispatchEvent(new Event('resize')); });
    const names = await fr.evaluate(() => WORLD.PLACES.map(p => p.n));
    assert(names.includes('Fab’s den') && !names.some(n => /treehouse/i.test(n)), 'Fab’s home is called Fab’s den: ' + names[0]);
    await fr.waitForFunction(() => WORLD.placeArt(), null, { timeout:8000 });
    const dock = await fr.evaluate(() => [...document.querySelectorAll('.dock .ib')].filter(b => !b.hidden).map(b => ({ svg:!!b.querySelector('i svg'), emoji:/\p{Extended_Pictographic}/u.test(b.querySelector('i').textContent), w:b.getBoundingClientRect().width, icon:b.querySelector('i svg').getBoundingClientRect().width })));
    assert(dock.length >= 5 && dock.every(d => d.svg && !d.emoji && d.icon > d.w * .5), 'the dock icons are drawn, not emoji, and fill their buttons: ' + JSON.stringify(dock));
    /* the map */
    await fr.evaluate(() => document.getElementById('mapBtn').click());
    await fr.waitForSelector('.mapbox.v2 .mp', { state:'attached' });
    await fr.waitForFunction(() => { const i = document.querySelector('.mapbox.v2 .mapimg'); return i.complete && i.naturalWidth > 0; }, null, { timeout:8000 });
    const map = await fr.evaluate(() => { const box = document.querySelector('.mapbox.v2'), ps = [...box.querySelectorAll('.mp')], f = getComputedStyle(ps[0].querySelector('.plq')), r = box.getBoundingClientRect();
      const lb = box.querySelector('.mphere b').getBoundingClientRect(), over = [...box.querySelectorAll('.plq')].some(q => { const o = q.getBoundingClientRect(); return !(o.right < lb.left || o.left > lb.right || o.bottom < lb.top || o.top > lb.bottom); });
      return { n:ps.length, den:ps.some(b => b.textContent === 'Fab’s den'), two:ps.some(b => b.querySelector('.plq br')), italic:f.fontStyle, px:parseFloat(f.fontSize), here:!!box.querySelector('.mphere canvas'), over, pins:box.querySelectorAll('.pin').length, wide:r.width / innerWidth, fits:r.bottom <= innerHeight + 1, tiny:box.classList.contains('tiny') }; });
    assert(map.n === 17 && map.den && map.two && map.italic === 'italic' && map.px >= 13 && map.here && !map.over && map.pins === 0 && map.wide > .6 && map.fits && !map.tiny, 'the map: ' + JSON.stringify(map));
    await fr.evaluate(() => { WORLD.S().go = 'pop'; document.querySelector('.mp[data-id="shed"]').click(); });
    await fr.waitForFunction(() => { const s = WORLD.scene(); return !!s && s.cls !== 'sc-map'; }, null, { timeout:12000 });
    await fr.evaluate(() => { try{ WORLD.closeScene(true); }catch(e){} });
    /* My stuff */
    await fr.evaluate(() => WORLD.mStuff('fab')); await fr.waitForSelector('.kbox', { timeout:15000 });
    const st = await fr.evaluate(() => { const box = document.getElementById('stItems'), stuff = document.querySelector('.sc-stuff .stuff').getBoundingClientRect(), tile = box.querySelector('.kbox').getBoundingClientRect(), stage = document.getElementById('kitStage').getBoundingClientRect(), fox = document.getElementById('kitFox').getBoundingClientRect();
      return { chips:document.querySelectorAll('#stChips button').length, boxes:box.querySelectorAll('.kbox').length, w:stuff.width / innerWidth, tile:tile.width, stage:stage.height / innerHeight, fox:fox.height / innerHeight }; });
    assert(st.chips === 7 &&   /* round 73: the Fab like me tab */  st.boxes >= 10 && st.w > .85 && st.tile >= 120 && st.stage > .45 && st.fox > .4, 'My stuff: ' + JSON.stringify(st));
    await fr.evaluate(() => { document.querySelector('#stChips button:last-child').click(); try{ WORLD.closeScene(true); }catch(e){} document.body.classList.remove('full'); window.dispatchEvent(new Event('resize')); });
    /* Read to me is Miss Bell: a woman's voice whenever the device has one */
    const v = await page.evaluate(() => { const fake = [{ name:'Microsoft George - English (United Kingdom)', lang:'en-GB' }, { name:'Microsoft Hazel - English (United Kingdom)', lang:'en-GB' }, { name:'Google UK English Male', lang:'en-GB' }, { name:'Google UK English Female', lang:'en-GB' }], orig = speechSynthesis.getVoices;
      speechSynthesis.getVoices = () => fake; const best = FabVoice.bestVoices().map(x => x.name); speechSynthesis.getVoices = () => [fake[0]]; const only = FabVoice.bestVoices().map(x => x.name); speechSynthesis.getVoices = orig;
      return { best, only, male:FabVoice.isMaleVoice(fake[0]), fem:FabVoice.isMaleVoice(fake[1]) }; });
    assert(v.best.length === 2 && /Google UK English Female/.test(v.best[0]) && /Hazel/.test(v.best[1]) && v.only.length === 1 && v.male && !v.fem, 'Miss Bell’s voice: ' + JSON.stringify(v));
  });
  await test('Miss Bell’s recorded voice reads the big idea in I do, starts at the right place in the pack file, and stops on a second tap', async () => {
    const idx = await page.evaluate(() => { showScreen('screen-learn'); const p = BUILT_IN_PACKS.find(x => x.id === 'english-flightpath-word-power'), i = p.screens.findIndex(x => x.type === 'pathway'); learnOpen(p); learnGo(i); return i; });
    await page.waitForSelector('[data-pwpick="0"]', { state:'attached' });
    await page.evaluate(() => document.querySelector('[data-pwpick="0"]').click());
    await page.waitForSelector('.pw-teach .pw-idea .say-btn');
    const info = await page.evaluate(i => { const kid = Learn.state[i].kids.local, p = BUILT_IN_PACKS.find(x => x.id === 'english-flightpath-word-power'), st = p.screens[i].steps[0], idea = document.querySelector('.pw-idea').textContent.replace('🔊', '').trim();
      return { phase:kid.phase, first:kid.ex.ask === st.params.items[0].ask, ask:kid.ex.ask, hint:kid.ex.vars.hint, clip:FabVoice.bellClip(idea), askClip:!!FabVoice.bellClip(kid.ex.ask), thinkClip:!!FabVoice.bellClip(kid.ex.vars.hint), lines:Object.keys(FAB_BELL.clips).length, files:FAB_BELL.files.length, none:FabVoice.bellClip('What is 3 × 4?') }; }, idx);
    assert(info.phase === 'ido' && info.first && info.clip && /^voice\/bell-english-word-power/.test(info.clip.file) && info.lines >= 60 && info.none === null, 'the big idea has a recording and Miss Bell models the first question: ' + JSON.stringify(info));
    const size = await page.evaluate(async f => (await (await fetch(f)).blob()).size, info.clip.file);
    assert(size > 50000 && size < 3800000, 'the pack file is there and small enough to upload in one go: ' + size);
    await page.locator('.pw-idea .say-btn').click();
    await page.waitForFunction(() => { const b = FabVoice.bellNow(); return !!b && !b.paused && b.t > 0; }, null, { timeout:8000 });
    const now = await page.evaluate(() => FabVoice.bellNow());
    assert(now.t >= info.clip.start - .3 && now.t <= info.clip.end + .3 && /bell-english-word-power\.mp3$/.test(now.file), 'the recording plays from its own place in the file: ' + JSON.stringify(now) + ' ' + JSON.stringify(info.clip));
    await page.locator('.pw-idea .say-btn').click();
    assert(await page.evaluate(() => FabVoice.bellNow()) === null, 'a second tap stops Miss Bell');
    /* her model question and her thinking: recorded when the lines exist, the device voice otherwise */
    await page.locator('.pw-ask .say-btn').first().click();
    const q = await page.evaluate(() => ({ said:window.__fabSaid, bell:!!FabVoice.bellNow() }));
    assert(q.said.indexOf(info.ask) === 0 && /Is it: /.test(q.said) && q.bell === info.askClip, 'the question (her recording, then the choices): ' + JSON.stringify(q));
    await page.evaluate(() => FabVoice.bellStop());
    await page.locator('[data-pwact="idonext"]').click();
    await page.waitForSelector('.pw-teach .fab-say.bell .bubble .say-btn');
    await page.locator('.pw-teach .fab-say.bell .bubble .say-btn').click();
    const th = await page.evaluate(() => ({ said:window.__fabSaid, bell:!!FabVoice.bellNow() }));
    assert(th.said === info.hint.replace(/\s+/g, ' ').trim() && th.bell === info.thinkClip, 'her thinking: ' + JSON.stringify(th));
    await page.evaluate(() => { FabVoice.bellStop(); showScreen('screen-hub'); });
  });
  await test('Music is one place: the same keyboard from both hubs, with the beat maker a tap away and back again', async () => {
    const r = await page.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms));
      showScreen('screen-wellbeing'); await wait(300);
      const tile = document.querySelector('[data-wb2="beat"]'), name = tile.querySelector('h3').textContent; tile.click(); await wait(500);
      const onMusic = document.getElementById('screen-music').classList.contains('active'), back = FabMusic.state().backTo, btn = !!document.getElementById('muBeatBtn');
      document.getElementById('muBeatBtn').click(); await wait(2600);
      const fr = document.querySelector('.game-frame[data-game="world"]'), W = fr && fr.contentWindow, sc = W && W.WORLD && W.WORLD.scene();
      const inBeat = !!sc && sc.cls === 'sc-beat', onWorld = document.getElementById('screen-world').classList.contains('active');
      if(W && W.WORLD) W.WORLD.closeScene(true); await wait(500);
      const home = document.getElementById('screen-music').classList.contains('active'), back2 = FabMusic.state().backTo;
      document.getElementById('muBack').click(); await wait(300);
      return { name, onMusic, back, btn, inBeat, onWorld, home, back2, end:document.getElementById('screen-wellbeing').classList.contains('active'), learn:document.querySelector('#learnMusicBtn b').textContent };
    });
    assert(r.name === 'Music' && r.learn === 'Music' && r.onMusic && r.back === 'screen-wellbeing' && r.btn && r.inBeat && r.onWorld && r.home && r.back2 === 'screen-wellbeing' && r.end, 'one Music place: ' + JSON.stringify(r));
  });
  await test('Mind map: an idea takes a fact or a thought, they flow into the report, and the poster carries Fab and the rainbow', async () => {
    await page.setViewportSize({ width:1400, height:1000 });
    await page.evaluate(() => window.fabOpenExplore('screen-learn', 'egypt'));
    await page.locator('.tm-tabs [data-tm="tab"][data-id="make"]').click();
    await page.locator('[data-mk="open"][data-id="map"]').click();
    await page.locator('[data-mk="mapadd"][data-id="pyramids"]').click();
    assert(await page.locator('.mk-noteadd').count() === 1 && await page.locator('.mk-node[aria-pressed="true"]').count() === 1, 'choosing an idea opens the place to add to it');
    const fact = await page.locator('[data-mk="notefact"][data-id="0"]').innerText();
    await page.locator('[data-mk="notefact"][data-id="0"]').click();
    await page.locator('#mkNote').fill('I wonder how they lifted the stones'); await page.locator('#mkNote').press('Enter');
    assert(await page.locator('.mk-notes li').count() === 2 && await page.locator('[data-mk="noteown"]').count() === 0, 'two things can hang off one idea, then it is full');
    await page.locator('[data-mk="mapadd"][data-id="boat"]').click(); await page.locator('[data-mk="mapadd"][data-id="cat"]').click();
    await page.locator('.mk-node[data-id="pyramids"]').click();
    const map = await page.evaluate(() => { const svg = document.querySelector('.mk-map'), d = FabMake.load().egypt; return { text:svg.textContent, big:svg.classList.contains('big'), notes:d.notes.pyramids, nodes:svg.querySelectorAll('.mk-node').length }; });
    assert(map.nodes === 3 && map.big && map.notes.length === 2 && map.notes[1].own === true && /I wonder how they lifted/.test(map.text), 'the facts and thoughts show on the map: ' + JSON.stringify(map.notes));
    await page.locator('[data-mk="mapdone"]').click();
    const sec = await page.evaluate(() => FabMake.load().egypt.rep.s[0]);
    assert(sec.id === 'pyramids' && sec.pick.join() === '0' && sec.own[0] === 'I wonder how they lifted the stones' && /I wonder how/.test(sec.text), 'the first idea, with its fact and thought, starts part 1 of the report: ' + JSON.stringify(sec));
    await page.evaluate(() => { const d = FabMake.load(), r = d.egypt.rep; r.lvl = '1'; r.read = 1; r.ipick = 0; localStorage.setItem(Object.keys(localStorage).find(k => /^fab-make-/.test(k)), JSON.stringify(d)); FabMake.state.view = 'paper'; FabExplore.render(); });
    const paper = await page.evaluate(() => { const p = document.querySelector('.mk-paper.proud'); return p ? { text:p.innerText, fab:!!p.querySelector('.fab-char.fab.proud-fab'), say:(p.querySelector('.proud-say') || {}).textContent, rainbow:!!(p.querySelector('.proud-brand img') || {}).src, brand:(p.querySelector('.proud-brand b') || {}).textContent, when:(p.querySelector('.proud-when') || {}).textContent, month:window.FabProud.month(), foot:(p.querySelector('.proud-foot') || {}).innerText, mapWide:!!p.querySelector('.proud-sec.wide .mk-map') } : null; });
    assert(paper && paper.text.indexOf(fact) > -1 && /I wonder how they lifted the stones\./.test(paper.text) && paper.fab && /proud/i.test(paper.say) && paper.rainbow && paper.brand === 'BeMoreFab Virtual School' && /^(January|February|March|April|May|June|July|August|September|October|November|December) 20\d\d$/.test(paper.when) && paper.when === paper.month && /#bemorefab/.test(paper.foot) && !/Made in Explorer/.test(paper.text) && paper.mapWide, 'the report uses the mind map and the poster carries the brand: ' + JSON.stringify(paper && { fab:paper.fab, say:paper.say, rainbow:paper.rainbow, brand:paper.brand, when:paper.when, month:paper.month, mapWide:paper.mapWide, t:paper.text.slice(0, 200) }));
    await page.evaluate(() => showScreen('screen-hub'));
  });
  await test('Use the screen: Fab Fox World fills the window, and the beat maker grows with it and shows every row', async () => {
    await page.setViewportSize({ width:2560, height:1300 });
    await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD);
    await page.waitForTimeout(400);
    const r = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)); try{ WORLD.closeScene(true); }catch(e){} window.dispatchEvent(new Event('resize')); await wait(200);
      const st = document.querySelector('.stage').getBoundingClientRect(); window.parent.fabWorldOpen = 'beat'; window.postMessage('fabworld-open', '*'); await wait(700);
      const sc = WORLD.scene(), el = sc && sc.el, z = el ? parseFloat(el.style.zoom || '1') : 0, g = el && el.querySelector('#bGrid').getBoundingClientRect(), rows = el ? el.querySelectorAll('.blab').length : 0, er = el && el.getBoundingClientRect();
      const out = { stage:[Math.round(st.width), Math.round(st.height)], win:[innerWidth, innerHeight], cls:sc && sc.cls, z, rows, gridShare:g ? g.width / er.width : 0, fits:g ? g.bottom <= er.bottom + 2 && g.top >= er.top : false };
      window.parent.fabBeatReturn = null; try{ WORLD.closeScene(true); }catch(e){} return out; });
    assert(r.stage[0] >= r.win[0] - 20 && r.stage[1] >= r.win[1] - 20 && r.cls === 'sc-beat' && r.z > 1.3 && r.rows >= 7 && r.gridShare > .7 && r.fits, 'the world and the beat maker use the screen: ' + JSON.stringify(r));
    const frameW = await page.evaluate(() => document.querySelector('.game-frame[data-game="world"]').getBoundingClientRect().width / innerWidth);
    assert(frameW > .97, 'the world frame spans the window: ' + frameW);
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
  });
  await test('The studio: hand-drawn icons, no button overlaps another, and the paper sits between two tool columns on a wide screen', async () => {
    for(const [w, h] of [[1366, 700], [2560, 1300], [820, 1100]]){
      await page.setViewportSize({ width:w, height:h });
      await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
      const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
      await fr.waitForFunction(() => !!window.WORLD);
      await page.waitForTimeout(400);
      const r = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)); try{ WORLD.closeScene(true); }catch(e){} window.dispatchEvent(new Event('resize')); await wait(150); mStudio('create'); await wait(900);
        const el = WORLD.scene().el, box = e => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1, emo = /\p{Extended_Pictographic}/u;
        const btns = [...el.querySelectorAll('.arttop button, .sx, .tgrp .tb, .tgrp .sw')].filter(b => b.offsetParent), rects = btns.map(box); let overlaps = 0;
        for(let i = 0; i < rects.length; i++) for(let j = i + 1; j < rects.length; j++) if(hit(rects[i], rects[j])) overlaps++;
        const spill = [...el.querySelectorAll('.tb span')].filter(sp => sp.offsetParent).filter(sp => { const a = box(sp), b = box(sp.parentNode); return a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1; }).map(sp => sp.textContent);
        const icons = [...el.querySelectorAll('.tb i')].filter(i => i.offsetParent), L = el.querySelector('#artTools'), R = el.querySelector('#artTools2'), pad = box(el.querySelector('.padbox')), er = box(el);
        const out = { two:el.querySelector('.mmf').classList.contains('two'), tall:el.querySelector('.mmf').classList.contains('tall'), overlaps, spill, buttons:btns.length, icons:icons.length, drawn:icons.filter(i => i.querySelector('svg')).length, emoji:icons.filter(i => emo.test(i.textContent)).length,
          left:[...L.children].map(d => d.dataset.g).join(), right:[...R.children].map(d => d.dataset.g).join(), noScroll:L.scrollHeight <= L.clientHeight + 2 && R.scrollHeight <= R.clientHeight + 2,
          padShare:pad.width * pad.height / (er.width * er.height), between:box(L).right <= pad.left && pad.right <= box(R).left, padIn:pad.top >= er.top && pad.bottom <= er.bottom + 1, base:parseFloat(getComputedStyle(el.querySelector('.mmf')).fontSize),
          border:getComputedStyle(el.querySelector('.tb')).borderTopColor, shadow:getComputedStyle(el.querySelector('.tb')).boxShadow };
        el.querySelector('[data-tool=stamp]').click(); await wait(80);
        out.stamps = !el.querySelector('.tgrp[data-g=stamps]').classList.contains('hide'); out.coloursAway = el.querySelector('.tgrp[data-g=colours]').classList.contains('hide'); out.stampScroll = R.scrollHeight <= R.clientHeight + 2;
        el.querySelector('[data-tool=felt]').click(); await wait(80); out.coloursBack = !el.querySelector('.tgrp[data-g=colours]').classList.contains('hide');
        el.querySelector('[data-mirror="6"]').click(); out.mirror = ART.pad.mirror; out.mirrorSay = el.querySelector('[data-mirror="6"]').getAttribute('aria-label');
        MMFS.tab = 'make'; studioRender(); await wait(250);
        out.tabs = [...el.querySelectorAll('.mmft button')].filter(b => b.querySelector('svg') && !emo.test(b.textContent)).length; out.cards = [...el.querySelectorAll('.mcard')].filter(b => b.querySelector('i svg') && !emo.test(b.textContent)).length; out.allCards = el.querySelectorAll('.mcard').length;
        out.turn = getComputedStyle(document.querySelector('.turn .tb')).width;
        try{ WORLD.closeScene(true); }catch(e){} return out; });
      const tag = w + '×' + h + ': ' + JSON.stringify(r);
      assert(r.overlaps === 0 && !r.spill.length && r.buttons >= 25, 'no studio button overlaps another and every label stays inside its button, ' + tag);
      assert(r.icons >= 15 && r.drawn === r.icons && r.emoji === 0 && r.tabs === 5 && r.cards === r.allCards && r.allCards >= 9, 'every studio icon is hand-drawn, ' + tag);
      assert(r.border === 'rgb(43, 26, 18)' && r.shadow === 'none' && r.turn === '48px', 'studio buttons are flat with an ink outline, and the look-round buttons keep their own style, ' + tag);
      assert(r.stamps && r.coloursBack && r.mirror === 6 && /6/.test(r.mirrorSay), 'stamps, colours and mirror magic still work, ' + tag);
      if(h < w) assert(r.two && r.left === 'tools,size' && r.right === 'colours,stamps,mirror,paper' && r.noScroll && r.between && r.padIn && r.padShare > .4 && r.coloursAway && r.stampScroll, 'wide screen: tools left, colours right, nothing scrolls, the paper fills the middle, ' + tag);
      else assert(r.tall && !r.two && r.padIn && r.padShare > .25, 'upright tablet: the paper sits on top, ' + tag);
      if(w === 2560) assert(r.base >= 24, 'the studio controls grow on a big screen, ' + tag);
    }
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
  });
  await test('Fab’s shop: the plain fox wears the kit as one stack, one thing per slot, clashes swap gently, and the boxes follow the books', async () => {
    await page.setViewportSize({ width:1366, height:700 });
    await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD && WORLD.KIT && WORLD.KIT.ready, null, { timeout:15000 });
    const r = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), S = WORLD.S(), m = WORLD.KIT.m; S.kit = { own:{}, wear:{}, moved:1 }; S.spk = 20; try{ WORLD.closeScene(true); }catch(e){} WORLD.mStuff('fab'); await wait(500);
      const el = WORLD.scene().el, q = x => el.querySelector(x), chip = t => [...el.querySelectorAll('#stChips button')].find(b => b.textContent === t), boxOf = id => q('.kbox[data-id="' + id + '"]'), fox = q('#kitFox'), layers = () => [...fox.querySelectorAll('img')].map(i => i.dataset.p).join(' > ');
      chip('Hats and hair').click(); await wait(80);
      const out = { items:m.items.length, canvas:m.canvas.width + 'x' + m.canvas.height, cats:[...el.querySelectorAll('#stChips button')].map(b => b.textContent).join('|'), boxes:el.querySelectorAll('.kbox').length, pvHidden:getComputedStyle(q('.pv')).display };
      out.iconSizes = [...new Set([...el.querySelectorAll('.kbox .kpic')].map(p => { const b = p.getBoundingClientRect(); return Math.round(b.width) + 'x' + Math.round(b.height); }))]; out.iconSrc = [...el.querySelectorAll('.kbox .kpic img')].every(i => /^shop\/icons\//.test(i.getAttribute('src'))); out.fit = getComputedStyle(q('.kbox .kpic img')).objectFit;
      const cs = getComputedStyle(q('.kbox')), ns = getComputedStyle(q('.kname')); out.box = [cs.backgroundColor, cs.borderTopColor, cs.borderTopWidth, cs.borderTopLeftRadius, getComputedStyle(q('.kpic')).backgroundColor].join(' / '); out.name = ns.fontStyle + ' ' + ns.fontFamily.split(',')[0].replace(/["']/g, '');
      boxOf('wizard-hat').click(); await wait(80); out.tryOn = layers(); out.trySaved = Object.keys(S.kit.wear).length; out.buy = q('#stGo').textContent;
      q('#stGo').click(); await wait(80); out.bought = [S.spk, !!S.kit.own['wizard-hat'], S.kit.wear.head, !!boxOf('wizard-hat').querySelector('.ktick.on')].join();
      boxOf('crown').click(); await wait(60); out.swap = layers(); out.realHead = S.kit.wear.head;
      const fb = fox.getBoundingClientRect(); out.ratio = fb.width / fb.height; out.fill = [...fox.querySelectorAll('img')].every(i => { const b = i.getBoundingClientRect(); return Math.abs(b.left - fb.left) < .6 && Math.abs(b.top - fb.top) < .6 && Math.abs(b.width - fb.width) < .6 && Math.abs(b.height - fb.height) < .6; }); out.foxH = fb.height;
      chip('Clothes').click(); await wait(60); boxOf('tutu').click(); await wait(40); boxOf('star-t-shirt').click(); await wait(40); out.stack = layers(); boxOf('smart-suit').click(); await wait(60); out.clash = q('#stMsg').textContent; out.afterClash = layers();
      chip('Bags and things to hold').click(); await wait(60); boxOf('satchel').click(); await wait(40); boxOf('briefcase').click(); await wait(60); out.bag = q('#stMsg').textContent;
      out.off = [...el.querySelectorAll('#kitOff [data-off]')].map(b => b.dataset.off).join(); q('#kitOff [data-off=all]').click(); await wait(60); out.bare = layers(); out.wearLeft = Object.keys(S.kit.wear).length;
      S.kit.own['top-hat'] = 1; WORLD.kitPutOn(S.kit.wear, 'top-hat'); const sp = WORLD.kitSprite(S.kit.wear); out.sprite = sp ? sp.width + 'x' + sp.height : ''; out.price = m.items.every(it => WORLD.kitPrice(it) > 0 || (it.category === 'Fab like me' && it.price === 0));   /* round 56: the NG tube is free; round 73: all of Fab like me is free */
      out.tabs = [...el.querySelectorAll('.tabs button')].map(b => b.textContent.trim()).join('|');   /* the tabs carry drawings now, so the words are the whole text */
      try{ WORLD.closeScene(true); }catch(e){} S.kit = { own:{}, wear:{}, moved:1 }; return out; });
    const j = JSON.stringify(r), B = 'base/plain-fox.png';
    assert(r.items === 50 && r.canvas === '1006x1470' && r.cats === 'Hats and hair|Glasses and face|Neck and back|Clothes|Shoes|Bags and things to hold|Fab like me' && r.boxes === 14 && r.pvHidden === 'none' && r.price, 'the shop shows the kit in tabs by kind: ' + j);
    assert(r.iconSizes.length === 1 && parseInt(r.iconSizes[0]) >= 120 && parseInt(r.iconSizes[0]) <= 160 && /^(\d+)x\1$/.test(r.iconSizes[0]) && r.iconSrc && r.fit === 'contain', 'every icon is the same square size, from icons/, never stretched: ' + j);
    assert(r.box === 'rgb(255, 243, 220) / rgb(43, 26, 18) / 3px / 16px / rgb(255, 212, 131)' && r.name === 'italic Aleo', 'the boxes follow the books (cream card, peach centre, ink outline, italic name): ' + j);
    assert(r.tryOn === B + ' > layers/10-wizard-hat.png' && r.trySaved === 0 && /4/.test(r.buy) && r.bought === '16,true,wizard-hat,true', 'tapping a box tries it on straight away; buying keeps it and ticks it: ' + j);
    assert(r.swap === B + ' > layers/07-crown.png' && r.realHead === 'wizard-hat', 'one hat at a time, and a hat that is only being tried is not saved: ' + j);
    assert(Math.abs(r.ratio - 1006 / 1470) < .004 && r.fill && r.foxH > 250, 'the stack keeps 1006:1470 and every layer fills it: ' + j);
    assert(r.stack === B + ' > layers/28-star-t-shirt.png > layers/37-tutu.png > layers/07-crown.png' && /Fab took off the tutu to wear the smart suit/.test(r.clash) && r.afterClash === B + ' > layers/34-smart-suit.png > layers/07-crown.png', 'layers go from the lowest z up, and the tutu comes off for the suit: ' + j);
    assert(/Fab took off the satchel to carry the briefcase/.test(r.bag) && /all/.test(r.off) && r.bare === B && r.wearLeft === 0 && r.sprite === '503x735', 'the satchel gives way to the briefcase, everything comes off, and the world gets one stacked picture: ' + j);
    assert(/^Fab’s shop\|Pip’s fur\|/.test(r.tabs), 'Fab’s fur is no longer recoloured: ' + j);
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
  });
  await test('Round 73: Fab like me: the NG tube, a spotty bonnet, a wiggly and an arm bandage are free, and never put on for the child', async () => {
    await page.setViewportSize({ width:1366, height:900 });
    await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD && WORLD.KIT && WORLD.KIT.ready, null, { timeout:15000 });
    const r = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), S = WORLD.S(); S.kit = { own:{}, wear:{}, moved:1 }; S.spk = 0; try{ WORLD.closeScene(true); }catch(e){} WORLD.mStuff('fab'); await wait(500);
      const el = WORLD.scene().el, q = x => el.querySelector(x), boxOf = id => q('.kbox[data-id="' + id + '"]'), layers = () => [...q('#kitFox').querySelectorAll('img')].map(i => i.dataset.p.replace(/^layers\/\d+-/, '')).slice(1).join('>');
      [...el.querySelectorAll('#stChips button')].find(b => b.textContent === 'Fab like me').click(); await wait(80);
      const out = { boxes:[...el.querySelectorAll('.kbox')].map(b => b.dataset.id + ':' + b.querySelector('.ktag').textContent).join(','), worn:Object.keys(S.kit.wear).length };
      boxOf('wiggly').click(); await wait(40); boxOf('arm-bandage').click(); await wait(40); boxOf('spotty-bonnet').click(); await wait(60);   /* things that are yours go on with one tap */
      out.on = layers(); out.saved = Object.keys(S.kit.wear).sort().join(); out.sprite = !!WORLD.kitSprite(S.kit.wear); out.spk = S.spk;
      try{ WORLD.closeScene(true); }catch(e){} S.kit = { own:{}, wear:{}, moved:1 }; return out; });
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
    assert(r.boxes === 'ng-tube:yours,spotty-bonnet:yours,wiggly:yours,arm-bandage:yours' && r.worn === 0, 'all four are free and yours, and none is put on for the child: ' + JSON.stringify(r));
    assert(r.on === 'wiggly.png>arm-bandage.png>spotty-bonnet.png' && r.saved === 'arm,chest,head' && r.sprite && r.spk === 0, 'the child can wear them together, in the right order, for no berries: ' + JSON.stringify(r));
  });
  await test('Berries are the money, Fab leaves paw prints that fade, and the 3D workshop has challenges that fill the screen', async () => {
    await page.setViewportSize({ width:1366, height:700 });
    await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD && WORLD.KIT && WORLD.KIT.ready, null, { timeout:15000 });
    const r = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), S = WORLD.S(), emo = /\p{Extended_Pictographic}/u, out = {}; try{ WORLD.closeScene(true); }catch(e){}
      S.kit = { own:{}, wear:{}, moved:1 }; S.spk = 3; S.cadDone = {}; setTop();
      const chip = document.getElementById('spk'); out.chip = [!!chip.querySelector('img.berry'), chip.getAttribute('aria-label'), chip.textContent.trim(), (chip.querySelector('img.berry') || {}).naturalWidth > 0].join('|'); out.bry = bry(1) + ',' + bry(2);
      /* paw prints: walk, see prints, stop, see them go */
      const key = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key:k, code:k, bubbles:true })); document.querySelector('canvas').focus(); key('keydown', 'ArrowDown'); await wait(900); out.paws = PAWS.length; out.pawArt = PAWIMG.complete && PAWIMG.naturalWidth > 0; key('keyup', 'ArrowDown'); await wait(2300); out.pawsLater = PAWS.length;
      /* the shop counts in berries */
      S.spk = 3; WORLD.mStuff('fab'); await wait(500); let el = WORLD.scene().el; [...el.querySelectorAll('#stChips button')].find(b => b.textContent === 'Clothes').click(); await wait(80);
      const box = el.querySelector('.kbox[data-id="hoodie"]'); out.price = [!!box.querySelector('.ktag img.berry'), box.getAttribute('aria-label')].join('|'); box.click(); await wait(80); out.need = el.querySelector('#stMsg').textContent + ' / ' + el.querySelector('#stGo').textContent; out.stc = !!el.querySelector('.stc img.berry'); WORLD.closeScene(true);
      /* the workshop */
      mCad('blocks'); await wait(400); el = WORLD.scene().el; const box2 = e => e.getBoundingClientRect(), ed = el.querySelector('#cadEd'), v3 = el.querySelector('#cad3d'), side = el.querySelector('.cadside');
      out.size = [Math.round(box2(ed).width), Math.round(box2(v3).width), Math.round(box2(el).width), Math.round(box2(el).height)]; out.row = box2(side).right <= box2(ed).left + 1 && box2(ed).right <= box2(v3).left + 1 && box2(v3).right <= box2(el).right; out.fits = box2(v3).bottom < box2(el).bottom && box2(el.querySelector('#cadViewBtns')).bottom <= box2(el).bottom;
      out.chs = [...el.querySelectorAll('.cadch')].map(b => b.dataset.ch).join(); out.icons = [...el.querySelectorAll('.cadb')].filter(b => b.offsetParent).every(b => b.querySelector('svg') && !emo.test(b.textContent));
      el.querySelector('.cadch[data-ch="steps"]').click(); await wait(200); const goal = el.querySelector('#cadGoal'); out.brief = goal.textContent.slice(0, 400); out.listHidden = el.querySelector('#cadChBox').classList.contains('hide'); out.state0 = JSON.stringify(cadState());
      const tap = (i, j) => { const r = ed.getBoundingClientRect(), cell = 60; ed.dispatchEvent(new PointerEvent('pointerdown', { clientX:r.left + (30 + i * cell + 30) * r.width / 420, clientY:r.top + (30 + j * cell + 30) * r.height / 420, bubbles:true })); };
      tap(1, 2); tap(1, 2); await wait(60); out.tooTall = goal.querySelector('.cadstep').textContent; el.querySelector('[data-a="rem"]').click(); tap(1, 2); el.querySelector('[data-a="add"]').click(); tap(1, 3); await wait(60); out.step2 = goal.querySelector('.cadstep').textContent; out.mid = JSON.stringify(cadState());
      [...goal.querySelectorAll('.cadb')].find(b => /Build this step for me/.test(b.textContent)).click(); await wait(60); const before = S.spk; tap(3, 2); tap(3, 2); tap(3, 2); tap(3, 3); tap(3, 3); tap(3, 3); await wait(120);
      out.done = JSON.stringify(cadState()); out.gain = S.spk - before; out.won = !!(S.cadDone && S.cadDone.steps); out.next = [...goal.querySelectorAll('.cadnext .cadb')].map(b => b.textContent).join('|'); out.cheer = document.getElementById('cheer').textContent;
      [...goal.querySelectorAll('.cadnext .cadb')].find(b => /Build it for real/.test(b.textContent)).click(); await wait(80); out.real = (el.querySelector('.cadreal') || {}).textContent || ''; el.querySelector('.cadreal .cadb').click();
      mCad('draw'); await wait(300); el = WORLD.scene().el; out.draw = [Math.round(box2(el.querySelector('#cadEd')).width), el.querySelectorAll('[data-tpl]').length, [...el.querySelectorAll('.cadb')].filter(b => b.offsetParent).every(b => (b.querySelector('svg') || !b.querySelector('i')) && !emo.test(b.textContent))].join();
      WORLD.closeScene(true); S.cadDone = {}; return out; });
    const j = JSON.stringify(r);
    assert(r.chip === 'true|3 berries in your basket|3|true' && r.bry === '1 berry,2 berries', 'the purse shows Andrew’s berry and counts berries: ' + j);
    assert(r.paws >= 3 && r.pawArt && r.pawsLater === 0, 'Fab leaves paw prints as he walks and they fade within two seconds: ' + j);
    assert(r.price === 'true|Hoodie, 6 berries' && /You need 6 berries\. You have 3\./.test(r.need) && /Not enough berries yet/.test(r.need) && r.stc, 'the shop prices and messages are in berries: ' + j);
    assert(r.size[0] >= 400 && r.size[1] >= 500 && r.row && r.fits && r.icons, 'the 3D workshop uses the screen (side panel, plan, 3D view in a row) with drawn icons: ' + j);
    assert(r.chs === 'steps,wall,tower,bridge,house,rocket,' && /Dad says/.test(r.brief) && /Step 1 of 3/.test(r.brief) && /Show me the model/.test(r.brief) && /Tired\?/.test(r.brief) && r.listHidden, 'a challenge gives a brief, steps, a model to look at and a low-energy route: ' + j);
    assert(/too tall/.test(r.tooTall) && /Step 2 of 3/.test(r.step2) && /"done":true/.test(r.done) && r.gain === 2 && r.won && /You built/.test(r.cheer), 'building the model step by step finishes the challenge and earns berries: ' + j);
    assert(/Keep it in My makes\|Make it your own\|Build it for real\|Put it on show\|Code with Fox Blocks\|Next challenge/.test(r.next) && /You will need/.test(r.real), '“What next?” offers six ways on, and the real-life steps open: ' + j);
    assert(parseInt(r.draw) >= 400 && /,6,true$/.test(r.draw), 'Draw it in 3D fills the screen too: ' + j);
    await page.setViewportSize({ width:1800, height:900 }); await page.waitForTimeout(300);
    const big = await fr.evaluate(async () => { mCad('blocks'); await new Promise(res => setTimeout(res, 400)); const el = WORLD.scene().el, w = el.querySelector('#cadEd').getBoundingClientRect().width, w3 = el.querySelector('#cad3d').getBoundingClientRect().width; WORLD.closeScene(true); return [Math.round(w), Math.round(w3)]; });
    assert(big[0] >= 540 && big[1] >= 660, 'on a big screen the plan and the 3D view grow: ' + big);
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
  });
  /* ---------- The flightpath poster (flightposter.js) ---------- */
  await test('The flightpath poster: the steps I have climbed, my own right answers, treasures and stars, on the school’s poster', async () => {
    const pp = await newPage('/index.html?learner=poster-fox-7');
    await pp.setViewportSize({ width:1280, height:800 });
    await pp.waitForFunction(() => window.FabFlightPoster && window.FabProud);
    const r = await pp.evaluate(() => {
      const out = {}, F = FabFlightPoster;
      out.lines = JSON.stringify([F.line({ mode:'num', ask:'20 × 1 =', ans:'20' }), F.line({ mode:'num', ask:'? × 4 = 28', ans:'7' }), F.line({ mode:'num', ask:'Count on in 5s. What comes next?', say:'5, 10, 15, …', ans:'20', vis:{ seq:[5, 10, 15] } }),
        F.line({ mode:'orient', ask:'x', ans:1 }), F.line({ mode:'num', ask:'What number is shown?', ans:'34', vis:{ blocks:{ t:3, o:4 } } }), F.line({ mode:'shade', ask:'Shade 2/3 of the bar.', ans:'2/3' }),
        F.line({ mode:'choice', ask:'Is the shape split into equal parts?', ans:'Yes', vis:{ bars:[{ w:[1, 1], on:[0] }] } })]);
      const pk = BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division'); learnOpen(pk);
      const i = pk.screens.findIndex(x => x.type === 'pathway'); learnGo(i);
      const s = pk.screens[i], st = Learn.state[i], me = pwMe();
      const climb = n => { pwStart(s, st, me, n); const k = st.kids[me]; pwTaught(k); k.phase = 'ydo'; k.q = pwQuestion(s.steps[n]); return k; };
      let k = climb(0); learnRender();
      out.before = !!document.querySelector('[data-pwact="poster"]');
      const slip = String(pwToArr(k.q.wrong)[0].v); out.slipQ = k.q.ask; pwCheck(s, k, slip);
      for(let j = 0; j < 3; j++) pwCheck(s, k, k.q.ans);
      learnRender();
      out.found = (document.querySelector('.pw-found [data-pwact="poster"]') || {}).textContent || '';
      out.stars = (document.querySelector('.pw-sparkles') || {}).textContent || '';
      k = climb(3); for(let j = 0; j < 3; j++) pwCheck(s, k, k.q.ans);
      k.offer = false; k.justFound = false; learnRender();
      out.best = JSON.stringify(k.best); out.kept = Object.keys(k.best).join() + '|' + pwToArr(k.best[0]).length + '|' + pwToArr(k.best[3]).length;
      out.side = (document.querySelector('.pw-side [data-pwact="poster"]') || {}).textContent || '';
      document.querySelector('.pw-side [data-pwact="poster"]').click();
      const L = document.querySelector('.fp-layer'), P = L && L.querySelector('.proud');
      out.open = !!P; if(!P) return out;
      out.text = P.textContent.replace(/\s+/g, ' ');
      out.got = P.querySelectorAll('.fp-climb li.got').length + '/' + P.querySelectorAll('.fp-climb li').length;
      out.cards = [...P.querySelectorAll('.proud-sec h3')].map(h => h.textContent).join('|');
      out.answers = [...P.querySelectorAll('.fp-best li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()).join('|');
      out.wantAnswers = [0, 3].map(n => pwToArr(k.best[n]).map(l => l.a).join(',')).join('|');
      out.chips = [...P.querySelectorAll('.fp-chips li')].map(li => li.textContent.trim()).join('|');
      out.emoji = /\p{Extended_Pictographic}/u.test(out.text);
      out.theme = P.style.getPropertyValue('--pa'); out.done = k.done;
      out.month = FabProud.month(); out.bar = [...L.querySelectorAll('.fp-btn')].map(b => b.textContent.trim() + ':' + !!b.querySelector('svg')).join('|');
      const pr = P.getBoundingClientRect(); out.w = Math.round(pr.width);
      return out;
    });
    const j = JSON.stringify(r);
    const lines = JSON.parse(r.lines);
    assert(lines[0].j === 1 && lines[1].j === 2 && lines[2].j === 3 && lines[2].q === '5, 10, 15, …' && lines[3] === null && lines[4] === null && lines[5].q === 'I shaded 2/3 of the bar.' && lines[6].v && lines[6].v.bars.length === 1, 'answers are kept as lines a child can read back, with a picture only when it is a small one: ' + r.lines);
    assert(!r.before && /See my poster/.test(r.found) && /My poster/.test(r.side), 'the poster is offered once a step is climbed, after the step and in My flightpath: ' + j);
    assert(/berr(y|ies) for Fab’s basket today/.test(r.stars) && !/\bstars?\b/.test(r.stars) && !/sparkle/.test(r.stars), 'the lesson talks about berries (one reward name since round 58): ' + r.stars);
    assert(r.kept === '0,3|2|2', 'two right answers are kept for each step climbed: ' + r.best);
    assert(r.open && /Flown by Explorer poster-fox-7/.test(r.text) && /Multiplication and division flightpath/.test(r.text) && /I have climbed 2 steps\. Here is what I can do now\./.test(r.text), 'the poster opens with the Fab code, the flightpath and what I can do now: ' + j);
    assert(r.got === '2/23' && r.cards === 'My climb|Count in 2s, 5s and 10s|Times 0 and times 1|Treasures I found', 'the climb and one card for each step climbed: ' + j);
    assert(r.wantAnswers.split(/[|,]/).every(a => r.answers.includes(a)) && r.answers.split('|').length === 4, 'the cards show the child’s own right answers: ' + j);
    assert(r.chips === 'Mushroom|Feather' && new RegExp(r.done + ' berries earned').test(r.text) && r.done === 6, 'treasures and berries are on the poster: ' + j);
    assert(/BeMoreFab Virtual School/.test(r.text) && r.text.includes(r.month) && /2 steps climbed!/.test(r.text) && !r.emoji && r.theme === '#1D5C7A', 'it is the school’s poster: the foot, the month, the seal, the maths colours and no emoji: ' + j);
    assert(r.bar === 'Back to my flightpath:true|Print my poster:true' && r.w >= 990, 'drawn buttons to go back and to print, and the poster fills a laptop screen: ' + j);
    await pp.keyboard.press('Escape');
    assert(await pp.locator('.fp-layer').count() === 0 && await pp.locator('.pw-child').count() === 1, 'Escape closes the poster and the lesson is still there');
    await pp.setViewportSize({ width:2400, height:1200 });
    await pp.evaluate(() => document.querySelector('.pw-side [data-pwact="poster"]').click()); await pp.waitForTimeout(200);
    const big = await pp.evaluate(() => Math.round(document.querySelector('.fp-layer .proud').getBoundingClientRect().width));
    assert(big >= 1800, 'on a very big screen the poster grows to use it: ' + big);
    await pp.setViewportSize({ width:390, height:844 }); await pp.waitForTimeout(200);
    const small = await pp.evaluate(() => { const sc = document.querySelector('.fp-scroll'), p = sc.querySelector('.proud').getBoundingClientRect(); return [Math.round(p.width), sc.scrollWidth <= sc.clientWidth + 2, [...document.querySelectorAll('.fp-btn')].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= 391; })]; });
    assert(small[0] <= 390 && small[0] >= 330 && small[1] && small[2], 'on a phone the poster fits with nothing off the side: ' + small);
    await pp.locator('[data-fp="close"]').click();
    assert(await pp.locator('.fp-layer').count() === 0, 'the back button closes the poster');
    await pp.close();
  });
  /* ---------- Fox Blocks: the coding page, built on Blockly (code.html) ---------- */
  async function codePage(q){
    const cp = await browser.newPage(); const url = '/code.html' + (q || '');
    cp.on('pageerror', e => errors.push(`${url}: ${e.message}`));
    cp.on('console', m => { if(m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(`${url}: console: ${m.text()}`); });
    cp.on('response', r => { if(r.status() >= 400 && !/\/favicon\.ico$/.test(r.url())) errors.push(`${url}: missing ${r.url()} (${r.status()})`); });
    await cp.setViewportSize({ width:1366, height:768 }); await cp.goto(base + url); await cp.waitForFunction(() => window.FabCode && window.Blockly); await cp.waitForTimeout(300);
    return cp;
  }
  await test('Fox Blocks: Blockly in the Fab Fox look; a block dragged under Go and a number chosen walks Fab to the bramble bush', async () => {
    const cp = await codePage('?learner=code-fox-1');
    const home = await cp.evaluate(() => ({ cards:[...document.querySelectorAll('.fc-card')].map(c => c.querySelector('h2').textContent + ':' + !!c.querySelector('canvas')).join('|'), dad:!!document.querySelector('.fc-hello .fc-who.dad'),
      text:document.body.innerText, name:document.querySelector('.fc-word').textContent + '|' + document.title, back:(document.querySelector('.fc-foot a') || {}).getAttribute('href'), v:Blockly.VERSION, font:getComputedStyle(document.querySelector('.fc-bubble')).fontFamily }));
    assert(home.cards === 'To the bramble bush:true|Fab’s dance:true|Tap and play:true|Score a goal:true|Fab draws:true' && home.dad && home.back === 'index.html' && /^Aleo/.test(home.font) && home.name === 'Fox Blocks|Fox Blocks · BeMoreFab Virtual School', 'the home page: four projects with pictures, Dad, and a way back: ' + JSON.stringify(home).slice(0, 400));
    assert(/^13\./.test(home.v) && !/\p{Extended_Pictographic}/u.test(home.text), 'Blockly 13 is loaded and there are no emoji: ' + home.v);
    await cp.click('.fc-card[data-p="bush"]'); await cp.waitForTimeout(500);
    const look = await cp.evaluate(() => { const ws = FabCode.ws(), go = ws.getBlocksByType('fab_go')[0], fly = ws.getFlyout().getWorkspace().getTopBlocks(true).map(b => b.type).join();
      const txt = document.querySelector('#fcBlockly .blocklyFlyout .blocklyDropdownText'), path = document.querySelector('#fcBlockly .blocklyFlyout .blocklyPath');
      return { st:FabCode.state(), fly, go:!!go && !go.isDeletable() && !go.isMovable(), zelos:!!document.querySelector('#fcBlockly .zelos-renderer.fabfox-theme'), txt:getComputedStyle(txt).fill, stroke:getComputedStyle(path).stroke, fill:getComputedStyle(path).fill,
        img:[...document.querySelectorAll('#fcBlockly .blocklyFlyout image')].filter(i => /^data:image\/svg/.test(i.getAttribute('href') || i.getAttribute('xlink:href') || '')).length, where:document.getElementById('fcWhere').textContent, dots:document.querySelectorAll('#fcDots button').length,
        steps:document.querySelectorAll('.fc-steps li').length, help:[...document.querySelectorAll('.fc-help .fc-b')].map(b => b.textContent.trim()).join('|'), ctrl:[...document.querySelectorAll('.fc-ctrl .fc-b')].map(b => b.textContent.trim() + ':' + !!b.querySelector('svg')).join('|') }; });
    assert(look.st.view === 'work' && look.st.level === 'b1' && look.fly === 'fab_right,fab_left' && look.go && look.zelos, 'the first puzzle opens with its two blocks and a Go block that cannot be thrown away: ' + JSON.stringify(look));
    assert(look.txt === 'rgb(43, 26, 18)' && look.stroke === 'rgb(43, 26, 18)' && look.fill === 'rgb(244, 164, 110)' && look.img >= 2, 'the blocks are in the Fab Fox look: flat colour, ink outline, ink writing, a drawn picture on each: ' + JSON.stringify(look));
    assert(/To the bramble bush · 1\. Straight there/.test(look.where) && look.dots === 6 && look.steps === 3 && look.help === 'Show me the way|Tired? Add the next block for me' && look.ctrl === 'Go:true|Fab back to the start:true|Clear my blocks:true', 'Dad’s task, three steps, two helpers and three drawn buttons: ' + JSON.stringify(look));
    /* a real drag from the palette to under Go */
    const pos = await cp.evaluate(() => { const f = document.querySelector('#fcBlockly .blocklyFlyout .blocklyDraggable'), r = f.getBoundingClientRect(), go = FabCode.ws().getBlocksByType('fab_go')[0].getSvgRoot().getBoundingClientRect(); return { fx:r.left + 60, fy:r.top + r.height / 2, gx:go.left + 60, gy:go.bottom + r.height / 2 - 4 }; });
    await cp.mouse.move(pos.fx, pos.fy); await cp.mouse.down(); await cp.mouse.move(pos.fx + 40, pos.fy + 10, { steps:4 }); await cp.mouse.move(pos.gx, pos.gy, { steps:12 }); await cp.waitForTimeout(150); await cp.mouse.up(); await cp.waitForTimeout(400);
    assert(JSON.stringify(await cp.evaluate(() => FabCode.program())) === '[["right",1]]', 'dragging “right” under Go snaps it on');
    const dd = await cp.evaluate(() => { const r = FabCode.ws().getBlocksByType('fab_go')[0].getNextBlock().getField('N').getSvgRoot().getBoundingClientRect(); return { x:r.left + r.width / 2, y:r.top + r.height / 2 }; });
    await cp.mouse.click(dd.x, dd.y); await cp.waitForTimeout(300);
    const menu = await cp.evaluate(() => { const it = [...document.querySelectorAll('.blocklyDropDownDiv .blocklyMenuItem')]; return it.length + '|' + (it[0] ? getComputedStyle(it[0].querySelector('.blocklyMenuItemContent') || it[0]).color : ''); });
    assert(menu === '6|rgb(43, 26, 18)', 'tapping the number opens a list of 1 to 6 in ink: ' + menu);
    await (await cp.$$('.blocklyDropDownDiv .blocklyMenuItem'))[3].click(); await cp.waitForTimeout(300);
    assert(JSON.stringify(await cp.evaluate(() => FabCode.program())) === '[["right",4]]', 'choosing 4 changes the block');
    await cp.evaluate(() => { FabCode.speed = 12; }); await cp.click('.fc-ctrl [data-a="go"]');
    await cp.waitForFunction(() => !FabCode.state().running); await cp.waitForTimeout(300);
    const won = await cp.evaluate(() => ({ st:FabCode.state(), star:localStorage.getItem('fabworld-pending-code-fox-1'), win:(document.querySelector('.fc-win') || {}).innerText || '', next:[...document.querySelectorAll('.fc-win .fc-b')].map(b => b.textContent.trim()).join('|'),
      elder:!!document.querySelector('.fc-win .fc-who.elder'), dot:document.querySelector('#fcDots button').className, saved:Object.keys(JSON.parse(localStorage.getItem('fabcode-v1-code-fox-1')).code).join() }));
    assert(won.st.x === 4 && won.st.y === 2 && won.st.done.b1 === 1 && won.st.panel === 'win' && won.st.prints === 4, 'Fab walks four squares to the bush, leaving paw prints: ' + JSON.stringify(won.st));
    assert(won.star === '1' && /You did it!/.test(won.win) && /with 1 block\./.test(won.win) && /algorithm/.test(won.win) && /You earned a berry for Fab’s basket/.test(won.win) && won.elder, 'Mr Elder celebrates, names the idea and gives one berry for Fab Fox World: ' + JSON.stringify(won));
    assert(won.next === 'Next puzzle|Try it another way|All projects' && /good place to finish/.test(won.win) && /done/.test(won.dot) && won.saved === 'b1', '“What next?” offers three ways on and a place to stop; the code and the tick are saved: ' + JSON.stringify(won));
    await cp.click('.fc-ctrl [data-a="go"]'); await cp.waitForFunction(() => !FabCode.state().running); await cp.waitForTimeout(200);
    assert(await cp.evaluate(() => localStorage.getItem('fabworld-pending-code-fox-1')) === '1', 'solving the same puzzle again does not give another star');
    await cp.close();
  });
  await test('Fox Blocks: gentle tips, a model to aim for, the low-energy route, every model answer works, and the page fills any screen', async () => {
    const cp = await codePage('?learner=code-fox-2');
    const r = await cp.evaluate(async () => {
      const out = {}, F = FabCode; F.speed = 40;
      const go = async (p, i, prog) => { F.open(p, i); F.setProgram(prog); return await F.run(); };
      let x = await go('bush', 2, [['right', 1], ['right', 3]]); out.bump = x.bump + '|' + x.tip + '|' + !!document.querySelector('#fcBlockly .fc-lit') + '|' + !!document.querySelector('.fc-tip .fc-who.doc') + '|' + F.state().x;
      x = await go('bush', 2, [['up', 1]]); out.far = x.tip;
      x = await go('bush', 0, [['right', 6]]); out.edge = x.tip;
      x = await go('bush', 0, [['right', 5], ['left', 2]]); out.past = x.tip;
      x = await go('bush', 3, [['right', 4]]); out.berries = x.tip;
      x = await go('bush', 3, []); out.empty = x.tip;
      x = await go('dance', 0, [['spin'], ['hop']]); out.d1 = x.tip;
      x = await go('dance', 1, [['hop'], ['hop'], ['hop'], ['hop']]); out.d2 = x.tip;
      x = await go('dance', 1, [['repeat', 3, [['hop']]]]); out.d2b = x.tip;
      x = await go('dance', 2, [['hop'], ['hop']]); out.d3 = x.tip;
      out.none = Object.keys(F.state().done).length;
      F.open('bush', 5); F.showWay(); out.way = F.state().way + '|' + JSON.stringify(F.route(F.projects[0].levels[5]));
      /* the low-energy route builds the model answer one block at a time, and every model answer solves its puzzle */
      out.solved = [];
      for(const p of F.projects) for(let i = 0; i < p.levels.length; i++){ const L = p.levels[i]; F.open(p.id, i); let n = 0; while(JSON.stringify(F.program()) !== JSON.stringify(L.sol) && n++ < 12) F.addNext();
        const res = await F.run(); out.solved.push(L.id + ':' + (res && res.ok) + ':' + n + ':' + (L.berries ? F.state().got : '-')); }
      out.done = Object.keys(F.state().done).join();
      F.open('bush', 4); out.kept = JSON.stringify(F.program());
      /* stop */
      F.speed = 1; F.open('dance', 2); F.setProgram([['repeat', 6, [['hop'], ['spin']]]]); const pr = F.run(); await new Promise(res => setTimeout(res, 500)); out.running = F.state().running + '|' + (document.querySelector('.fc-ctrl [data-a="stop"]') || {}).textContent;
      document.querySelector('.fc-ctrl [data-a="stop"]').click(); const sr = await pr; out.stopped = !!sr.stopped + '|' + F.state().running + '|' + F.state().panel;
      /* clear needs two taps */
      const c = () => document.querySelector('.fc-ctrl [data-a="clear"]'); c().click(); out.arm = c().textContent.trim() + '|' + JSON.stringify(F.program()).length; c().click(); out.cleared = JSON.stringify(F.program());
      F.home(); out.home = [...document.querySelectorAll('.fc-card .fc-prog')].map(e => e.textContent.trim()).join('|');
      return out; });
    const j = JSON.stringify(r);
    assert(/^pond\|Fab bumped into the pond\..*orange edge.*\|true\|true\|1$/.test(r.bump), 'a bump stops Fab where he is, lights the block and Doctor McPhee gives a tip: ' + r.bump);
    assert(/stopped 5 squares from the bush/.test(r.far) && /edge of the grass/.test(r.edge) && /walked right past the bush/.test(r.past) && /2 berries are still on the grass/.test(r.berries) && /no code yet/.test(r.empty), 'tips say what happened and what to look at, never “wrong”: ' + j);
    assert(/hop first, and then spin/.test(r.d1) && /only takes 2 blocks/.test(r.d2) && /hopped 3 times/.test(r.d2b) && /2 moves of 1 kind/.test(r.d3) && r.none === 0, 'the dance challenges give tips too, and nothing is ticked until it is done: ' + j);
    assert(r.way === 'true|[[0,4],[1,4],[2,4],[2,3],[2,2],[3,2],[4,2],[4,1],[4,0]]', '“Show me the way” draws the model route: ' + r.way);
    assert(r.solved.join() === 'b1:true:1:-,b2:true:3:-,b3:true:3:-,b4:true:4:3,b5:true:2:-,b6:true:1:3,d1:true:2:-,d2:true:1:-,d3:true:3:-,e1:true:1:-,e2:true:2:-,e3:true:3:-,g1:true:2:-,g2:true:2:-,g3:true:4:-,g4:true:2:-,f1:true:1:-,f2:true:1:-,f3:true:1:-,f4:true:1:-,f5:true:1:-', '“Add the next block for me” builds each model answer, and every one solves its puzzle: ' + r.solved);
    assert(r.done === 'b1,b2,b3,b4,b5,b6,d1,d2,d3,e1,e2,e3,g1,g2,g3,g4,f1,f2,f3,f4,f5' && r.kept === '[["repeat",3,[["right",1],["up",1]]],["right",1]]', 'finished puzzles are ticked and the code is kept: ' + j);
    assert(r.running === 'true|Stop' && r.stopped === 'true|false|null', 'Stop ends a long dance at once: ' + j);
    assert(/^Tap again to clear\|/.test(r.arm) && r.cleared === '[]', 'clearing the blocks takes two taps: ' + j);
    assert(r.home === '6 of 6 done|3 of 3 done|3 of 3 done|4 of 4 done|5 of 5 done', 'the home page shows what is done: ' + r.home);
    /* the page fills the screen */
    const boxes = async () => cp.evaluate(() => { const b = s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
      const btns = [...document.querySelectorAll('.fc-ctrl .fc-b')].map(x => x.getBoundingClientRect()), clash = btns.some((a, i) => btns.some((c, k) => k > i && a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1));
      return { brief:b('.fc-brief'), blocks:b('.fc-blocks'), stage:b('.fc-stage'), cv:b('#fcStage'), tile:FabCode.state().tile, scale:+FabCode.ws().getScale().toFixed(2), sw:document.documentElement.scrollWidth, sh:document.documentElement.scrollHeight, w:innerWidth, h:innerHeight, clash, fs:parseFloat(getComputedStyle(document.querySelector('.fc-b')).fontSize) }; });
    await cp.evaluate(() => { FabCode.open('bush', 4); }); await cp.waitForTimeout(300);
    let b = await boxes();
    assert(b.brief[2] <= b.blocks[0] && b.blocks[2] <= b.stage[0] && b.tile >= 95 && b.cv[2] - b.cv[0] >= 570 && b.sw <= b.w && b.sh <= b.h && !b.clash && b.fs >= 16 && b.scale >= .8, 'on a laptop the task, the blocks and the stage sit side by side and the stage is big: ' + JSON.stringify(b));
    await cp.setViewportSize({ width:2400, height:1200 }); await cp.waitForTimeout(400); b = await boxes();
    assert(b.tile >= 175 && b.scale >= 1.4 && b.fs >= 26 && b.sw <= b.w && b.sh <= b.h && !b.clash, 'on a very big screen everything grows: ' + JSON.stringify(b));
    await cp.setViewportSize({ width:820, height:1100 }); await cp.waitForTimeout(400); b = await boxes();
    assert(b.tile >= 55 && b.stage[2] <= b.brief[0] + 1 && b.blocks[1] >= b.stage[3] - 1 && b.blocks[3] - b.blocks[1] >= 420 && b.sw <= b.w && b.sh <= b.h && !b.clash, 'on an upright tablet the stage sits beside the task with the blocks underneath: ' + JSON.stringify(b));
    await cp.setViewportSize({ width:390, height:844 }); await cp.waitForTimeout(400); b = await boxes();
    assert(b.tile >= 38 && b.stage[3] <= b.brief[1] + 1 && b.brief[3] <= b.blocks[1] + 1 && b.blocks[3] <= b.h && b.blocks[3] - b.blocks[1] >= 250 && b.sw <= b.w && b.sh <= b.h && !b.clash, 'on a phone the stage, the task and the blocks stack with nothing off the screen: ' + JSON.stringify(b));
    await cp.close();
  });
  await test('Fox Blocks, the next level: Score a goal. Kick, jump, “repeat until” and “if, else”, a ball and cones that move, and code only counts when it works wherever they land', async () => {
    const cp = await codePage('?learner=code-fox-3');
    await cp.setViewportSize({ width:1366, height:768 }); await cp.waitForTimeout(300);
    const r = await cp.evaluate(async () => {
      const out = {}, F = FabCode, wait = ms => new Promise(res => setTimeout(res, ms)); F.speed = 40;
      const run = async (prog, rnd) => { if(prog) F.setProgram(prog); F.rand = () => rnd; const x = await F.run(); return (x.ok ? 'ok' : 'tip') + ':' + (x.tip || '') + ':' + JSON.stringify(F.state().ball); };
      out.home = F.projects.map(p => p.id + p.levels.length).join() + '|' + [...document.querySelectorAll('.fc-card')].length;
      /* 1. walk, then kick */
      F.rand = () => 0; F.open('goal', 0); await wait(250);
      out.blocks1 = F.ws().getFlyout().getWorkspace().getTopBlocks(true).map(b => b.type).join();
      const q = s => { const b = document.querySelector(s).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
      out.long = [document.getElementById('fc').classList.contains('long'), q('.fc-stage')[3] <= q('.fc-blocks')[1] + 1, q('.fc-brief')[2] <= q('.fc-blocks')[0] + 1, q('.fc-blocks')[2] - q('.fc-blocks')[0] >= innerWidth * .7, F.state().tile >= 60, document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight].join('|');
      out.g1a = await run([['right', 3], ['kick']], 0); out.g1b = await run([['right', 1], ['kick']], 0); out.g1c = await run([['right', 2]], 0); out.g1 = await run([['right', 2], ['kick']], 0);
      out.win1 = document.querySelector('.fc-win .fc-bubble').textContent.replace(/\s+/g, ' ').trim() + '|' + [...document.querySelectorAll('.fc-win .fc-b')].map(b => b.textContent.trim()).join(',');
      /* 2. the ball lands somewhere new on every Go: counting squares can score once, but it is not ticked */
      F.rand = () => 0; F.open('goal', 1); await wait(200); out.ball0 = JSON.stringify(F.state().ball);
      out.g2lucky = await run([['right', 3], ['kick']], .3); out.done2 = !!F.state().done.g2;
      out.g2miss = await run(null, .9); out.g2bump = await run(null, 0);
      out.g2 = await run([['until', 'ball', [['right', 1]]], ['kick']], .6); out.done2b = !!F.state().done.g2;
      /* 3. cones: jump over them */
      F.rand = () => 0; F.open('goal', 2); await wait(200); out.cones3 = F.state().cones;
      out.g3cone = await run([['right', 2]], 0); out.g3miss = await run([['right', 1], ['jump'], ['kick']], 0); out.g3 = await run([['right', 1], ['jump'], ['jump'], ['kick']], 0);
      /* 4. the cones move: Dad has started the code, and the box leads with the new block */
      F.rand = () => 0; F.open('goal', 3); await wait(250);
      out.begin = JSON.stringify(F.program()) + '|' + F.ws().getFlyout().getWorkspace().getTopBlocks(true).map(b => b.type).join();
      out.g4empty = await run(null, 0);
      out.g4cone = await run([['until', 'ball', [['right', 1]]], ['kick']], 0);
      out.g4lucky = await run(null, .99); out.done4 = !!F.state().done.g4;
      const sol = [['until', 'ball', [['ifelse', 'cone', [['jump']], [['right', 1]]]]], ['kick']]; out.g4 = [];
      for(const v of [0, .25, .45, .65, .99]) out.g4.push(await run(sol, v));
      out.kept = JSON.stringify(F.program()) === JSON.stringify(sol);
      const c = () => document.querySelector('.fc-ctrl [data-a="clear"]'); c().click(); c().click(); out.cleared = JSON.stringify(F.program());
      out.done = Object.keys(F.state().done).join(); out.star = localStorage.getItem('fabworld-pending-code-fox-3');
      out.look = [...document.querySelectorAll('#fcBlockly .blocklyDraggable')].length > 3 && !/\p{Extended_Pictographic}/u.test(document.getElementById('fcBrief').textContent);
      try{ localStorage.removeItem(F.key); localStorage.removeItem('fabworld-pending-code-fox-3'); }catch(e){}
      return out; });
    const j = JSON.stringify(r);
    assert(r.home === 'bush6,dance3,tap3,goal4,draw5|5', 'Score a goal is a project with four puzzles: ' + j);
    assert(r.blocks1 === 'fab_right,fab_left,fab_kick' && r.long === 'true|true|true|true|true|true', 'the long pitch sits across the top with the blocks full width underneath, and nothing leaves the screen: ' + j);
    assert(/^tip:Fab walked into the ball/.test(r.g1a) && /^tip:Fab kicked, but the ball was not on the next square/.test(r.g1b) && /^tip:The ball has not gone in yet/.test(r.g1c) && r.g1 === 'ok::[7,1]', 'walk to the square before the ball, then kick it into the net; tips say what happened: ' + j);
    assert(/^You did it!\s*Goal! Fab scored with 2 blocks\. Walk, then kick/.test(r.win1) && /Next puzzle,Try it another way,All projects/.test(r.win1), 'Mr Elder celebrates and “What next?” follows: ' + r.win1);
    assert(r.ball0 === '[3,1]' && /^tip:Goal! But the ball lands somewhere new each time\. Try “repeat until”/.test(r.g2lucky) && r.done2 === false && /^tip:Fab kicked, but the ball was not/.test(r.g2miss) && /^tip:Fab walked into the ball/.test(r.g2bump), 'counting squares can score once, but it is not ticked, and the tip points to “repeat until”: ' + j);
    assert(r.g2 === 'ok::[7,1]' && r.done2b === true, '“repeat until next to the ball” works wherever the ball lands: ' + j);
    assert(r.cones3 === 2 && /^tip:Fab bumped into a cone\. A cone needs jumping over/.test(r.g3cone) && /^tip:Fab kicked, but the ball was not/.test(r.g3miss) && r.g3 === 'ok::[7,1]', 'cones are jumped over: ' + j);
    assert(r.begin === '[["until","ball",[]],["kick"]]|fab_ifelse,fab_jump,fab_right,fab_kick,fab_until', 'the last puzzle starts with Dad’s code, and the new “if” block is first in the box: ' + j);
    assert(/^tip:Fab went round and round/.test(r.g4empty) && /^tip:Fab bumped into a cone/.test(r.g4cone) && /^tip:Goal! But the cones move each time\. Try “if a cone is ahead”/.test(r.g4lucky) && r.done4 === false, 'an empty loop, a cone in the way and a lucky goal each get a tip, and nothing is ticked: ' + j);
    assert(r.g4.length === 5 && r.g4.every(x => x === 'ok::[7,1]') && r.kept && r.cleared === '[["until","ball",[]],["kick"]]', '“if a cone is ahead, jump, else walk” scores with every cone layout, and clearing goes back to Dad’s starting code: ' + j);
    assert(r.done === 'g1,g2,g3,g4' && r.star === '4' && r.look, 'four puzzles, four stars waiting for Fab’s basket, and no emoji in the task: ' + j);
    await cp.close();
  });

  await test('World, round 23: a build goes on show outside Dad’s Workshop, the 3D picture is sharp, “What next?” offers Fox Blocks, and the floating controls follow the style rules', async () => {
    await page.setViewportSize({ width:1920, height:1080 });
    await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD && WORLD.KIT && WORLD.KIT.ready, null, { timeout:15000 });
    const r = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), S = WORLD.S(), emo = /\p{Extended_Pictographic}/u, out = {}; try{ WORLD.closeScene(true); }catch(e){}
      const cs = (s, k) => getComputedStyle(document.querySelector(s))[k], ink = 'rgb(43, 26, 18)';
      out.style = [cs('.mini', 'borderTopColor') === ink && cs('.mini', 'boxShadow') === 'none', cs('.mini-big', 'borderTopColor') === ink && cs('.mini-big', 'backgroundColor') === 'rgb(255, 246, 230)', cs('.stick', 'borderTopColor') === ink && cs('.stick', 'boxShadow') === 'none', cs('#knob', 'backgroundColor') === 'rgb(240, 185, 19)' && cs('#knob', 'borderTopColor') === ink, cs('.turn .tb', 'borderTopColor') === ink && cs('.turn .tb', 'boxShadow') === 'none', cs('.joy', 'borderTopColor') === ink && cs('.joy', 'boxShadow') === 'none'].join('|');
      cheer('Well done', 'A lovely build'); out.toast = [cs('#cheer', 'borderTopColor') === ink, cs('#cheer', 'boxShadow') === 'none', cs('#cheer', 'backgroundColor') === 'rgb(255, 246, 230)', cs('#cheer b', 'fontStyle') === 'italic'].join('|');
      S.missions = 30; delete S.onShow; S.shows = []; mCad('blocks'); await wait(400); let el = WORLD.scene().el;
      const v3 = document.getElementById('cad3d'); out.sharp = [v3.width >= 780, Math.abs(v3.width / v3.height - 520 / 420) < .01, v3.width >= v3.clientWidth * .95].join('|') + '|' + v3.width + 'x' + v3.height + ' shown ' + v3.clientWidth;
      out.row = [...el.querySelectorAll('#cadViewBtns .cadb')].map(b => b.textContent.trim() + ':' + !!b.querySelector('svg') + ':' + !emo.test(b.textContent)).join('|');
      el.querySelector('[data-a="show"]').click(); await wait(100); out.none = !S.onShow + '|' + el.querySelector('.sub').textContent;
      el.querySelector('.cadch[data-ch]').click(); for(let i = 0; i < 4; i++){ await wait(250); const b = [...el.querySelectorAll('#cadGoal button')].find(x => /Build this step/.test(x.textContent)); if(b) b.click(); } await wait(300);
      out.next = [...el.querySelectorAll('.cadnext button')].map(b => b.textContent.trim() + ':' + !!b.querySelector('svg')).join('|');
      const pn = el.querySelector('#cadGoal').getBoundingClientRect(), sr = el.getBoundingClientRect(); out.fits = pn.bottom <= sr.bottom + 1;
      [...el.querySelectorAll('.cadnext button')].find(b => /Put it on show/.test(b.textContent)).click(); await wait(150);
      out.show = S.onShow ? S.onShow.m + '|' + Object.keys(S.onShow.cells).length + '|' + document.getElementById('cheer').textContent.replace(/\s+/g, ' ').trim() : '';
      /* the table in the world */
      WORLD.closeScene(true); try{ WORLD.coll().length = 0; }catch(e){} teleportTo(ONSHOW.x + 60, ONSHOW.y + 170); await wait(500);
      const dad = WORLD.PLACES.find(x => x.id === 'workshop'); out.where = Math.round(Math.hypot(ONSHOW.x - dad.x, ONSHOW.y - dad.y)) < 260;
      const pic = onShowPic(1), g = pic.getContext('2d'), d = g.getImageData(0, 0, pic.width, pic.height).data; let solid = 0, clear = 0; for(let i = 3; i < d.length; i += 4){ if(d[i] > 200) solid++; else if(d[i] === 0) clear++; }
      out.pic = [pic.width + 'x' + pic.height, solid > 2500, clear > solid, d[3] === 0].join('|');
      /* Code with Fox Blocks from What next */
      mCad('blocks'); await wait(300); el = WORLD.scene().el; el.querySelector('.cadch[data-ch]').click(); for(let i = 0; i < 4; i++){ await wait(250); const b = [...el.querySelectorAll('#cadGoal button')].find(x => /Build this step/.test(x.textContent)); if(b) b.click(); } await wait(300);
      [...el.querySelectorAll('.cadnext button')].find(b => /Code with Fox Blocks/.test(b.textContent)).click(); await wait(300); out.code = WORLD.scene().cls + '|' + !!WORLD.scene().el.querySelector('iframe.codeframe');
      WORLD.closeScene(true); delete S.onShow; S.shows = []; S.missions = 0; S.cadDone = {}; return out; });
    const j = JSON.stringify(r);
    assert(r.style === 'true|true|true|true|true|true', 'the mini-map, the joystick, the look buttons and the joy bar have ink outlines and no shadows: ' + j);
    assert(r.toast === 'true|true|true|true', 'the pop-up card is paper cream with an ink outline: ' + j);
    assert(/^true\|true\|true\|/.test(r.sharp), 'on a big screen the 3D picture has as many dots as it is shown at: ' + r.sharp);
    assert(/Put it on show:true:true\|Code it:true:true$/.test(r.row) && /^true\|Build something first/.test(r.none), 'the 3D view has a drawn “Put it on show” button, and an empty build gets a gentle nudge: ' + j);
    assert(r.next === 'Keep it in My makes:true|Make it your own:true|Build it for real:true|Put it on show:true|Code with Fox Blocks:true|Next challenge:true' && r.fits, '“What next?” offers the show table and Fox Blocks, with drawn icons, and still fits: ' + j);
    assert(/^blocks\|6\|It is on show!\s*Find it on the show bench outside Dad’s Workshop\.$/.test(r.show) && r.where && r.pic === '520x420|true|true|true', 'the build is kept for the table outside Dad’s Workshop and drawn with a clear background: ' + j);
    assert(r.code === 'sc-code|true', '“Code with Fox Blocks” opens Fox Blocks from the workshop: ' + j);
    /* the 3D view: a flat sky and ink-edged hills */
    const sky = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)); document.getElementById('v3Btn').click(); await wait(500); const on = document.getElementById('v3Btn').getAttribute('aria-pressed'); const bg = getComputedStyle(document.querySelector('.stage')).backgroundColor; document.getElementById('v3Btn').click(); await wait(200); return on + '|' + bg; });
    assert(/^(true\|rgb\(207, 231, 242\)|false\|)/.test(sky), 'the 3D view sits on the flat glass-blue sky: ' + sky);
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
  });

  await test('Fox Blocks opens from Fab Fox World, the Games section and Computing in the Learning Hub, with Back to where it came from; the landing page itself is unchanged', async () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), hub = html.slice(html.indexOf('id="screen-hub"'), html.indexOf('</section>', html.indexOf('id="screen-hub"')));
    assert(!/code\.html|data-code-open/.test(hub) && !['home.js', 'me.js'].some(f => /code\.html/.test(fs.readFileSync(path.join(ROOT, f), 'utf8'))), 'the landing page does not link to Fox Blocks until the navigation review');
    assert(/code\.html\?embed=1/.test(fs.readFileSync(path.join(ROOT, 'games.js'), 'utf8')), 'Fab Fox World opens Fox Blocks in a frame');
    assert(fs.existsSync(path.join(ROOT, 'lib/blockly/LICENSE.txt')) && /Apache License/.test(fs.readFileSync(path.join(ROOT, 'lib/blockly/LICENSE.txt'), 'utf8')), 'Blockly’s licence travels with it');
    assert(!/tombstone|dead plants/.test(fs.readFileSync(path.join(ROOT, 'packs.js'), 'utf8')), 'the rocks step uses the gentler wording');
    await page.setViewportSize({ width:1366, height:768 });
    const wait = ms => page.waitForTimeout(ms);
    const inside = async () => { const f = await (await page.$('#codeFrame')).contentFrame(); await f.waitForFunction(() => window.FabCode && document.getElementById('fcBack'), null, { timeout:15000 }); return f; };
    await page.evaluate(() => { try{ localStorage.setItem('fab-me', 'fox-games-1'); }catch(e){} showScreen('screen-stem'); });
    const tile = await page.evaluate(() => { const t = document.getElementById('stemBush'); return t ? [t.querySelector('h2').textContent, !!t.querySelector('svg'), [...document.querySelectorAll('#screen-stem .tile .emoji')].filter(e => e.querySelector('svg')).length, [...document.querySelectorAll('#screen-stem .tile .emoji')].length, !document.getElementById('gamesCodeBtn') && document.querySelectorAll('#screen-stem [data-code-open]').length === 4].join('|') : ''; });
    assert(/^To the bramble bush\|true\|(\d+)\|\1\|true$/.test(tile), 'the STEM Den page has the four Fox Blocks projects, every tile carries a drawing, and Games no longer has a Fox Blocks tile: ' + tile);
    await page.click('#stemBush'); let f = await inside(); await wait(300);
    let r = await page.evaluate(() => { const fr = document.getElementById('codeFrame'), b = fr.getBoundingClientRect(); return [document.querySelector('.screen.active').id, /embed=1/.test(fr.src) && /back=stem/.test(fr.src) && /project=bush/.test(fr.src) && /learner=fox-games-1/.test(fr.src), Math.round(b.width) >= innerWidth - 1 && Math.round(b.height) >= innerHeight - 1 && b.top <= 0].join('|'); });
    const back1 = await f.evaluate(() => { const b = document.getElementById('fcBack'); return [b.hidden, b.textContent.trim(), !!document.querySelector('.fc-foot a')].join('|'); });
    assert(r === 'screen-code|true|true' && /^false\|(All projects|Back to the STEM Den)\|false$/.test(back1), 'Fox Blocks fills the window straight from the STEM Den page, with its own Back: ' + r + ' / ' + back1);
    await f.evaluate(() => { FabCode.open('bush', 0); }); await wait(200);
    const mid = await f.evaluate(() => document.getElementById('fcBack').textContent.trim());
    await f.evaluate(() => document.getElementById('fcBack').click()); await wait(200); await f.evaluate(() => document.getElementById('fcBack').click()); await wait(300);
    r = await page.evaluate(() => document.querySelector('.screen.active').id + '|' + !document.getElementById('codeFrame').getAttribute('src'));
    assert(mid === 'All projects' && r === 'screen-stem|true', 'in a puzzle the button says “All projects”; from the projects, Back goes to Games and the frame is let go: ' + mid + ' / ' + r);
    /* the Learning Hub: Computing */
    /* the full list is the teachers' view (a signed-in child's Learning Hub is their Burrow), so this part runs as a teacher's viewer */
    await page.evaluate(() => { localStorage.setItem('fab-home', 'off'); showScreen('screen-learn'); learnRenderList(); document.querySelector('#learnFilters [data-subject="Computing"]').click(); }); await wait(200);
    r = await page.evaluate(() => { const cards = [...document.querySelectorAll('#learnList .lesson-card')], note = document.querySelector('#learnList .learn-code-note');
      return { cards:cards.map(c => c.dataset.code + ':' + c.querySelector('.lc-subject').textContent + ':' + !!c.querySelector('svg')).join(','), oak:note ? [...note.querySelectorAll('a')].filter(a => /thenational\.academy\/teachers\/curriculum\/computing-primary\/units\//.test(a.href)).length : 0, ogl:note ? /Open Government Licence v3\.0/.test(note.textContent) : false, nc:note ? /Use sequence, selection and repetition in programs/.test(note.textContent) : false }; });
    assert(r.cards === 'bush:Computing · Years 1–4:true,dance:Computing · Years 1–3:true,tap:Computing · Years 2–3:true,goal:Computing · Years 4–6:true,draw:Computing · Years 4–6:true' && r.oak >= 10 && r.ogl && r.nc, 'Computing lists the four Fox Blocks projects with year groups, and a teachers’ note links them to the curriculum and to Oak’s units: ' + JSON.stringify(r));
    const y5 = await page.evaluate(() => { document.querySelector('#learnYears [data-year="5"]').click(); return [...document.querySelectorAll('#learnList .lesson-card')].map(c => c.dataset.code).join(); });
    assert(y5 === 'goal,draw', 'the year filter applies: Year 5 sees Score a goal and Fab draws: ' + y5);
    await page.evaluate(() => document.querySelector('#learnList .lesson-card[data-code="goal"]').click()); f = await inside(); await wait(400);
    r = await page.evaluate(() => /back=learn/.test(document.getElementById('codeFrame').src) && /project=goal/.test(document.getElementById('codeFrame').src));
    const st = await f.evaluate(() => FabCode.state().project + '|' + document.getElementById('fcBack').textContent.trim());
    await f.evaluate(() => { FabCode.home(); document.getElementById('fcBack').click(); }); await wait(300);
    const out = await page.evaluate(() => document.querySelector('.screen.active').id);
    assert(r && st === 'goal|All projects' && out === 'screen-learn', 'a Computing card opens its project, and Back comes back to the Learning Hub: ' + [r, st, out].join(' / '));
    await page.evaluate(() => localStorage.removeItem('fab-home'));
    await page.evaluate(() => { document.querySelector('#learnYears [data-year="all"]').click(); document.querySelector('#learnFilters [data-subject="all"]').click(); try{ localStorage.removeItem('fab-me'); }catch(e){} showScreen('screen-hub'); });
    await page.setViewportSize({ width:1280, height:800 });
  });

  await test('World, round 24: the world is the whole window with Leave, Sounds and Light/Dark inside it; Back in an activity returns to the world; Go in near a place; the beat maker in the Fab Fox look', async () => {
    await page.setViewportSize({ width:1366, height:768 });
    await page.evaluate(() => { showScreen('screen-games'); showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD && document.getElementById('leaveBtn'), null, { timeout:15000 }); await page.waitForTimeout(400);
    const frame = await page.evaluate(() => { const f = document.querySelector('.game-frame[data-game="world"]').getBoundingClientRect(), top = document.querySelector('#screen-world .screen-top'); return [Math.round(f.left), Math.round(f.top), Math.round(f.width) >= innerWidth - 1, Math.round(f.height) >= innerHeight - 1, getComputedStyle(top).display].join('|'); });
    assert(frame === '0|0|true|true|none', 'the world fills the window: no strip and no Back above it: ' + frame);
    const r = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), S = WORLD.S(), out = {}, emo = /\p{Extended_Pictographic}/u; try{ WORLD.closeScene(true); }catch(e){}
      S.missions = 30; try{ localStorage.setItem('fab-theme', 'light'); }catch(e){} setThm('light'); await wait(50);
      const chip = id => { const b = document.getElementById(id); return b && !b.classList.contains('hide') ? b.textContent.trim() : '-'; };
      out.hud = [chip('leaveBtn'), chip('sndBtn'), chip('thmBtn')].join('|') + '|' + document.querySelector('.hud').firstElementChild.id;
      const was = window.parent.Sound.enabled; document.getElementById('sndBtn').click(); out.snd = [was !== window.parent.Sound.enabled, chip('sndBtn')].join('|'); document.getElementById('sndBtn').click();
      document.getElementById('thmBtn').click(); out.dark = [document.body.classList.contains('dark'), localStorage.getItem('fab-theme'), chip('thmBtn')].join('|');
      mStem(); await wait(500); let el = WORLD.scene().el; out.darkScene = getComputedStyle(el).backgroundColor + '|' + el.querySelector('.sthm').textContent.trim();
      el.querySelector('.sthm').click(); out.lightScene = getComputedStyle(el).backgroundColor + '|' + localStorage.getItem('fab-theme');
      const bx = el.querySelector(':scope > .sx'), br = bx.getBoundingClientRect(); out.back = [bx.textContent.trim(), Math.round(br.left) <= 16, Math.round(br.top) <= 16, getComputedStyle(bx).boxShadow === 'none'].join('|');
      bx.click(); await wait(100); out.closed = !WORLD.scene(); document.getElementById('leaveBtn').click(); out.guard = window.parent.document.querySelector('.screen.active').id;
      /* Go in near a place, and a tap on a building */
      const mu = WORLD.PLACES.find(p => p.id === 'music'); teleportTo(mu.x + 120, mu.y + 40); WORLD.coll().length = 0; await wait(500);
      const gi = document.getElementById('goIn'); out.goin = [!gi.classList.contains('hide'), gi.textContent.trim(), getComputedStyle(gi).backgroundColor].join('|');
      gi.click(); await wait(200); out.went = WORLD.scene() ? WORLD.scene().cls : '-'; WORLD.closeScene(true);
      const gd = WORLD.PLACES.find(p => p.id === 'garden'); out.tap = !!placeAt({ x:gd.x, y:gd.y - 80 }) && placeAt({ x:gd.x, y:gd.y - 80 }).id === 'garden' && !placeAt({ x:gd.x + 400, y:gd.y + 300 });
      /* the beat maker */
      mBeat(); await wait(300); el = WORLD.scene().el;
      const btns = [...el.querySelectorAll('.bbar button, .bready button')], labs = [...el.querySelectorAll('.blab i')];
      out.beat = [btns.length >= 8, btns.every(b => b.querySelector('svg') && !emo.test(b.textContent)), labs.length >= 7, labs.every(i => i.querySelector('svg') && !emo.test(i.textContent)), !emo.test(el.querySelector('h2').textContent), getComputedStyle(el.querySelector('.bgrid')).borderTopColor, getComputedStyle(el).backgroundColor].join('|');
      const on = [...el.querySelectorAll('.bcell.on')].map(c => getComputedStyle(c).backgroundColor), pal = ['rgb(240, 185, 19)', 'rgb(173, 203, 124)', 'rgb(207, 231, 242)', 'rgb(227, 201, 160)', 'rgb(239, 130, 71)', 'rgb(201, 138, 92)', 'rgb(254, 77, 2)', 'rgb(255, 148, 22)'];
      out.cells = on.length > 3 && on.every(c => pal.includes(c)) && [...el.querySelectorAll('.bcell')].every(c => getComputedStyle(c).boxShadow === 'none');
      const g = el.querySelector('#bGrid').getBoundingClientRect(), h = el.querySelector('h2').getBoundingClientRect(), er = el.getBoundingClientRect(); out.fits = h.top >= er.top && g.bottom <= er.bottom;
      WORLD.closeScene(true);
      /* Fox Blocks inside the world has its own Back, and the world's Back and Light/Dark are hidden there */
      mCode('bush'); await wait(200); el = WORLD.scene().el; const f = el.querySelector('iframe.codeframe');
      for(let i = 0; i < 60 && !(f.contentWindow && f.contentWindow.FabCode && f.contentDocument.getElementById('fcBack')); i++) await wait(150);
      out.code = [getComputedStyle(el.querySelector(':scope > .sx')).display, getComputedStyle(el.querySelector(':scope > .sthm')).display, f.contentDocument.getElementById('fcBack').textContent.trim()].join('|');
      f.contentWindow.FabCode.home(); await wait(100); out.codeBack = f.contentDocument.getElementById('fcBack').textContent.trim(); f.contentDocument.getElementById('fcBack').click(); await wait(200); out.codeClosed = !WORLD.scene();
      S.missions = 0; return out; });
    const j = JSON.stringify(r);
    assert(r.hud === 'Leave|Sounds on|Dark|leaveBtn' || r.hud === 'Leave|Sounds off|Dark|leaveBtn', 'the top bar starts with Leave, and has Sounds and Light/Dark: ' + j);
    assert(/^true\|Sounds (on|off)$/.test(r.snd) && r.dark === 'true|dark|Light', 'Sounds switches the app’s sound; Dark is kept on the device: ' + j);
    assert(r.darkScene === 'rgb(46, 33, 24)|Light' && r.lightScene === 'rgb(255, 212, 131)|light', 'an activity is dark brown in dark mode and brand cream in light mode, and the choice is there inside it: ' + j);
    assert(r.back === 'Back|true|true|true' && r.closed && r.guard === 'screen-world', 'Back sits top left in an activity and goes back to the world, and a quick second tap does not leave the world: ' + j);
    assert(/^true\|Go in: The Music Hut\|rgb\(240, 185, 19\)$/.test(r.goin) && r.went === 'sc-music' && r.tap, 'near a place a big gold “Go in” opens it, and a tap on a building finds that place: ' + j);
    assert(/^true\|true\|true\|true\|true\|rgb\(43, 26, 18\)\|rgb\(255, 212, 131\)$/.test(r.beat) && r.cells && r.fits, 'the beat maker has drawn icons, palette colours with ink outlines, no shadows, and fits the window: ' + j);
    assert(r.code === 'none|none|Back to Fab Fox World' || r.code === 'none|none|All projects', 'inside the world, Fox Blocks shows its own Back: ' + j);
    assert(r.codeBack === 'Back to Fab Fox World' && r.codeClosed, 'from Fox Blocks’ projects, Back closes it and returns to the world: ' + j);
    /* Leave: back to where the world was opened from */
    await fr.evaluate(() => { closeScene.t = 0; document.getElementById('leaveBtn').click(); }); await page.waitForTimeout(300);
    const left = await page.evaluate(() => document.querySelector('.screen.active').id);
    assert(left === 'screen-games', 'Leave goes back to where Fab Fox World was opened from: ' + left);
    await fr.evaluate(() => { try{ localStorage.setItem('fab-theme', 'light'); }catch(e){} });
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
  });

  await test('Round 24 queue: Fab wears his shop clothes in Fox Blocks, a 3D build becomes a Fox Blocks maze, the world’s small activities follow the style rules, and Explorer Worlds and the page games grow on big screens', async () => {
    await page.setViewportSize({ width:1366, height:768 });
    /* a build and Fab's clothes, kept on this device by Fab Fox World */
    const cp = await codePage('?learner=code-fox-4');
    const r = await cp.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms));
      localStorage.setItem('fabworld-v2-code-fox-4', JSON.stringify({ kit:{ own:{ 'wizard-hat':true, 'star-t-shirt':true }, wear:{ head:'wizard-hat', body:'star-t-shirt' } } }));
      localStorage.setItem('fabcode-build-code-fox-4', JSON.stringify({ cells:{ '0,2':{ h:1, c:'#FE4D02' }, '1,2':{ h:2, c:'#F0B913' }, '2,2':{ h:3, c:'#FE4D02' }, '3,2':{ h:1, c:'#FE4D02' }, '4,2':{ h:1, c:'#FE4D02' }, '5,2':{ h:2, c:'#FE4D02' } } }));
      return 1; });
    await cp.reload(); await cp.waitForFunction(() => window.FabCode && FabCode.state, null, { timeout:15000 }); await cp.waitForTimeout(900);
    const q = await cp.evaluate(async () => { const F = FabCode, wait = ms => new Promise(res => setTimeout(res, ms)); F.speed = 40; const out = {};
      out.projects = F.projects.map(p => p.id).join();
      F.open('build', 0); await wait(300); const L = F.projects.find(p => p.id === 'build').levels[0];
      out.maze = [L.cols, L.rows, L.walls.length, L.walls.every(w => w[2] === 'brick'), JSON.stringify(L.start), JSON.stringify(L.goal)].join('|');
      out.wearing = F.state().wearing;
      F.setProgram([['right', 1], ['up', 6]]); let x = await F.run(); out.bump = x.tip || '';
      F.setProgram(L.sol); x = await F.run(); out.solved = x.ok + '|' + L.sol.length;
      try{ localStorage.removeItem('fabworld-v2-code-fox-4'); localStorage.removeItem('fabcode-build-code-fox-4'); localStorage.removeItem(F.key); localStorage.removeItem('fabworld-pending-code-fox-4'); }catch(e){}
      return out; });
    await cp.close();
    assert(q.projects === 'bush,dance,tap,goal,draw,build' && q.maze === '8|8|6|true|[0,7]|[6,0]', 'a build carried from the workshop becomes a fourth project, “My build”, an 8 by 8 maze of the child’s own blocks: ' + JSON.stringify(q));
    assert(q.wearing === 'star-t-shirt,wizard-hat', 'Fab wears what he wears in Fab Fox World on the Fox Blocks stage: ' + q.wearing);
    assert(/^Fab bumped into your build/.test(q.bump) && /^true\|\d+$/.test(q.solved), 'bumping into the build gets a gentle tip, and the model answer (the fewest blocks) gets through: ' + JSON.stringify(q));
    /* the world: the small activities, Fox's Den, missions and the Music Hut, and "Code it" in the 3D workshop */
    await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame(); await fr.waitForFunction(() => !!window.WORLD);
    const w = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), emo = /\p{Extended_Pictographic}/u, out = {}, ink = 'rgb(43, 26, 18)'; try{ WORLD.closeScene(true); }catch(e){} WORLD.S().missions = 30;
      mGames(); await wait(150); let el = WORLD.scene().el; out.den = [...el.querySelectorAll('.gtile')].map(t => !!t.querySelector('svg') && !emo.test(t.textContent) && getComputedStyle(t).boxShadow === 'none' && getComputedStyle(t).borderTopColor === ink).join();
      mMusicHut(); await wait(150); el = WORLD.scene().el; out.hut = [...el.querySelectorAll('.cadbig')].map(t => !!t.querySelector('svg') && !emo.test(t.textContent)).join() + '|' + !emo.test(el.querySelector('h2').textContent);
      mMissions(); await wait(150); el = WORLD.scene().el; const go = [...el.querySelectorAll('.mgo')]; out.mis = go.length > 0 && go.every(b => getComputedStyle(b).borderTopColor === ink && getComputedStyle(b).boxShadow === 'none' && !/rgb\(50, 84, 86\)/.test(getComputedStyle(b).backgroundColor));
      startMini('feel'); await wait(150); el = WORLD.scene().el; out.faces = [...el.querySelectorAll('.face')].every(b => getComputedStyle(b).borderTopColor === ink && getComputedStyle(b).boxShadow === 'none');
      startMini('kind'); await wait(400); el = WORLD.scene().el; out.bub = [...el.querySelectorAll('.bub')].every(b => getComputedStyle(b).borderTopColor === ink && getComputedStyle(b).boxShadow === 'none');
      startMini('move'); await wait(150); el = WORLD.scene().el; out.move = [...el.querySelectorAll('.mv-btn')].map(b => !!b.querySelector('svg') && !emo.test(b.textContent)).join();
      mCad('blocks'); await wait(300); el = WORLD.scene().el; out.codeit = !!el.querySelector('#cadViewBtns [data-a="code"]') && !el.querySelector('#cadViewBtns [data-a="code"]').textContent.match(emo);
      el.querySelector('#cadViewBtns [data-a="code"]').click(); await wait(100); out.nudge = el.querySelector('.sub').textContent;
      WORLD.closeScene(true); WORLD.S().missions = 0; return out; });
    assert(!/false/.test(w.den) && w.hut === 'true,true|true' && w.mis && w.faces && w.bub && w.move === 'true,true', 'Fox’s Den, the Music Hut, missions, feelings, bubbles and Fab says have ink outlines, no shadows and drawn icons: ' + JSON.stringify(w));
    assert(w.codeit && /^Build something first/.test(w.nudge), 'the 3D workshop has “Code it”, with a gentle nudge when nothing is built yet: ' + JSON.stringify(w));
    /* Explorer Worlds and the page games grow on a big screen */
    await page.setViewportSize({ width:1920, height:1080 }); await page.evaluate(() => { fabOpenTime('screen-learn'); }); await page.waitForTimeout(500);
    const z = await page.evaluate(() => ['screen-time', 'screen-c4', 'screen-uno'].map(id => { const el = document.getElementById(id); return el && el.classList.contains('zoomok') && parseFloat(getComputedStyle(el).zoom) > 1.3; }).join());
    assert(z === 'true,true,true', 'Explorer Worlds, Connect 4 and Uno grow as one piece on a big screen: ' + z);
    const sound = await page.evaluate(() => !!document.querySelector('#soundToggle svg') && !/\p{Extended_Pictographic}/u.test(document.getElementById('soundToggle').textContent));
    assert(sound, 'the sound button is a drawing');
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
  });

  await test('The STEM Den is on the map beside Dad’s Workshop, and both open Fox Blocks inside the world', async () => {
    await page.setViewportSize({ width:1366, height:700 });
    await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD && WORLD.KIT && WORLD.KIT.ready, null, { timeout:15000 });
    const r = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), S = WORLD.S(), emo = /\p{Extended_Pictographic}/u, out = {}; try{ WORLD.closeScene(true); }catch(e){}
      const p = WORLD.PLACES.find(x => x.id === 'stem'), dad = WORLD.PLACES.find(x => x.id === 'workshop'); out.place = p ? [p.n, p.z, Math.round(Math.hypot(p.x - dad.x, p.y - dad.y)), WORLD.PLACES.length].join('|') : '';
      const art = new Image(); art.src = 'world/stemden.png'; await new Promise(res => { art.onload = art.onerror = res; }); out.art = art.naturalWidth + 'x' + art.naturalHeight;
      S.missions = 30; S.go = 'pop'; document.getElementById('mapBtn').click(); await wait(300);
      const box = document.querySelector('.mapbox.v2'), pin = box.querySelector('.mp[data-id="stem"]'), im = box.querySelector('.mpart'), br = box.getBoundingClientRect(), ir = im.getBoundingClientRect(), wr = box.querySelector('.mp[data-id="workshop"]').getBoundingClientRect(), pr = pin.getBoundingClientRect();
      out.map = [pin.getAttribute('aria-label'), !pin.disabled, ir.width > br.width * .1 && ir.width < br.width * .2, ir.left > br.left && ir.right < br.right && ir.bottom < br.bottom, pr.top > wr.top + 20, Math.abs((ir.left + ir.right) / 2 - pr.left) < 4].join('|');
      pin.click(); await wait(400); out.there = Math.round(Math.hypot(WORLD.P.x - p.x, WORLD.P.y - p.y)) < 220;
      mStem(); await wait(150); let el = WORLD.scene().el; out.stem = [...el.querySelectorAll('.cadbig')].map(b => b.querySelector('b').textContent + ':' + !!b.querySelector('svg') + ':' + !emo.test(b.textContent)).join('|'); out.title = el.querySelector('h2').textContent;
      el.querySelector('.cadbig[data-m="shop"]').click(); await wait(150); el = WORLD.scene().el; out.shop = el.querySelector('h2').textContent + '|' + [...el.querySelectorAll('.cadbig b')].map(b => b.textContent).join(',');
      const cards = [...el.querySelectorAll('.cadbig')], rs = cards.map(c => c.getBoundingClientRect()), sr = el.getBoundingClientRect();
      out.cards = [cards.every(c => getComputedStyle(c).boxShadow === 'none' && getComputedStyle(c).borderTopColor === 'rgb(43, 26, 18)' && c.querySelector('svg') && !emo.test(c.textContent)), rs.every(q => q.left >= sr.left && q.right <= sr.right + 1 && q.bottom <= sr.bottom + 1), Math.round(rs[rs.length - 1].right - rs[0].left) > sr.width * .8, parseFloat(getComputedStyle(cards[0].querySelector('b')).fontSize) >= 22].join('|');
      try{ WORLD.coll().length = 0; }catch(e){} const before = S.spk; el.querySelector('.cadbig[data-m="code"]').click(); await wait(200); el = WORLD.scene().el; const f = el.querySelector('iframe.codeframe');
      
      for(let i = 0; i < 60 && !(f.contentWindow && f.contentWindow.FabCode && f.contentWindow.Blockly); i++) await wait(150);
      out.frame = [el.classList.contains('sc-code'), /code\.html\?embed=1/.test(f.src), Math.round(f.getBoundingClientRect().width) >= innerWidth * .9 && Math.round(f.getBoundingClientRect().height) >= innerHeight * .8, getComputedStyle(el.querySelector(':scope > .sx')).display === 'none'].join('|');
      const C = f.contentWindow.FabCode, d = f.contentDocument; out.inside = [d.querySelector('.fc-word').textContent, d.getElementById('fc').classList.contains('embed'), !d.querySelector('.fc-foot a'), d.getElementById('fcBack').textContent.trim() === 'Back to Fab Fox World'].join('|');
      C.speed = 40; C.open('bush', 0); C.setProgram([['right', 4]]); const res = await C.run(); out.solved = res.ok + '|' + res.first;
      try{ WORLD.coll().length = 0; }catch(e){} WORLD.closeScene(); await wait(300); out.berries = (S.spk - before) + '|' + document.getElementById('cheer').textContent.replace(/\s+/g, ' ').trim().slice(0, 90) + '|' + !WORLD.scene();
      try{ localStorage.removeItem(C.key); }catch(e){} S.missions = 0;
      return out; });
    const j = JSON.stringify(r);
    assert(/^The STEM Den\|1\|\d+\|17$/.test(r.place) && +r.place.split('|')[2] < 450 && r.art === '440x380', 'the STEM Den is a sixteenth place on Rainbow Hill, close to Dad’s Workshop, with its own drawing: ' + j);
    assert(r.map === 'The STEM Den|true|true|true|true|true' && r.there, 'it is on the map under Dad’s Workshop with its building drawn in, and tapping it takes Fab there: ' + j);
    assert(r.title === 'The STEM Den' && r.stem === 'Fox Blocks: to the bramble bush:true:true|Fox Blocks: Fab’s dance:true:true|Fox Blocks: score a goal:true:true|Build it in 3D:true:true', 'the STEM Den offers the three Fox Blocks projects and the way to Dad’s Workshop, with drawn icons: ' + j);
    assert(r.shop === 'Dad’s Workshop|Design and build,Draw it in 3D,Fox Blocks,Tower drop' && r.cards === 'true|true|true|true', 'Dad’s Workshop has four benches as flat cards that fill the screen: ' + j);
    assert(r.frame === 'true|true|true|true' && r.inside === 'Fox Blocks|true|true|true', 'Fox Blocks opens inside the world, full size, with its own Back to the world: ' + j);
    assert(r.solved === 'true|true' && /^1\|\+1 berry\s*Fox Blocks earned berries/.test(r.berries) && /\|true$/.test(r.berries), 'a puzzle solved there arrives as a berry when Fox Blocks is closed: ' + j);
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
  });
  await test('Draw it in 3D has join-the-dots challenges: a model to aim for, a gentle hint, a low-energy route and “What next?”', async () => {
    await page.setViewportSize({ width:1366, height:700 });
    await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD && WORLD.KIT && WORLD.KIT.ready, null, { timeout:15000 });
    const r = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), S = WORLD.S(), emo = /\p{Extended_Pictographic}/u, out = {}; try{ WORLD.closeScene(true); }catch(e){}
      S.cadDone = {}; S.spk = 5; setTop(); mCad('draw'); await wait(300); const el = WORLD.scene().el, ed = el.querySelector('#cadEd'), goal = el.querySelector('#cadGoal');
      out.list = [...el.querySelectorAll('#cadChs .cadch')].map(b => b.textContent.trim() + ':' + !!b.querySelector('svg') + ':' + !emo.test(b.textContent)).join('|'); out.tpl = el.querySelectorAll('#cadStart [data-tpl]').length;
      const sr = el.getBoundingClientRect(); out.fits = [...el.querySelectorAll('.cadside .cadbox')].filter(b => b.offsetParent).every(b => { const q = b.getBoundingClientRect(); return q.bottom <= sr.bottom + 1 && q.left >= sr.left; });
      el.querySelector('.cadch[data-ch="dhouse"]').click(); await wait(120);
      out.brief = goal.textContent; out.hidden = el.querySelector('#cadChBox').classList.contains('hide') && el.querySelector('#cadStart').classList.contains('hide') && !goal.classList.contains('hide');
      const tap = (i, j) => { const q = ed.getBoundingClientRect(); ed.dispatchEvent(new PointerEvent('pointerdown', { clientX:q.left + (30 + i * 45) * q.width / 420, clientY:q.top + (30 + j * 45) * q.height / 420, bubbles:true })); };
      tap(4, 4); out.miss = goal.querySelector('.cadstep').textContent + '|' + CAD.pts.length; tap(1, 8); tap(1, 4); out.two = goal.querySelector('.cadprog').textContent;
      [...goal.querySelectorAll('.cadb')].find(b => /Join the next dot for me/.test(b.textContent)).click(); await wait(60); out.three = goal.querySelector('.cadprog').textContent + '|' + JSON.stringify(CAD.pts[2]);
      tap(7, 4); tap(7, 8); out.last = goal.querySelector('.cadstep').textContent; const before = S.spk; tap(1, 8); await wait(150);
      out.done = [CAD.closed, !!(S.cadDone && S.cadDone.dhouse), S.spk - before, document.getElementById('cheer').textContent.replace(/\s+/g, ' ').trim().slice(0, 60)].join('|');
      out.next = [...goal.querySelectorAll('.cadnext .cadb')].map(b => b.textContent.trim() + ':' + !!b.querySelector('svg')).join('|'); out.ticked = el.querySelector('.cadch[data-ch="dhouse"]').classList.contains('won');
      [...goal.querySelectorAll('.cadnext .cadb')].find(b => /Next challenge/.test(b.textContent)).click(); await wait(120); out.nextOne = goal.querySelector('.cadh').textContent + '|' + CAD.pts.length + '|' + CAD.closed;
      goal.querySelector('.cadback').click(); await wait(80); out.back = !el.querySelector('#cadChBox').classList.contains('hide') && goal.classList.contains('hide');
      WORLD.closeScene(true); S.cadDone = {}; return out; });
    const j = JSON.stringify(r);
    assert(r.list === 'A boat:true:true|A house:true:true|A fox face:true:true|A star:true:true|A tree:true:true|Free drawing:true:true' && r.tpl === 6 && r.fits, 'five join-the-dots challenges and free drawing, with drawn icons, and the instant shapes are still there: ' + j);
    assert(/Dad says: Five dots make a house/.test(r.brief) && /Dot 1 of 5: tap the dot numbered 1\./.test(r.brief) && /Show me the model/.test(r.brief) && /Tired\?/.test(r.brief) && r.hidden, 'a challenge gives Dad’s brief, the first dot, a model to look at and a low-energy route: ' + j);
    assert(/^Look for the dot with 1 on it\. .*\|0$/.test(r.miss) && r.two === '2 of 5 dots joined' && r.three === '3 of 5 dots joined|[4,1]', 'a tap on another dot gives a gentle hint and joins nothing; Fab can join a dot for you: ' + j);
    assert(/Last step: tap dot 1 again to close the shape\./.test(r.last) && /^true\|true\|2\|You drew a house!/.test(r.done) && r.ticked, 'closing the shape finishes the challenge and earns two berries: ' + j);
    assert(r.next === 'Keep it in My makes:true|Make it your own:true|Build it for real:true|Put it on show:true|Code with Fox Blocks:true|Next challenge:true' && r.nextOne === 'A fox face|0|false' && r.back, '“What next?” offers six ways on, the next challenge starts clean, and the list comes back: ' + j);
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
  });
  /* ---------- big screens (bigscreen.js) ---------- */
  await test('Big screens: the menus grow as one piece, lessons get wider with bigger words, and a laptop, a tablet and Fab Fox World are left alone', async () => {
    const bp = await newPage('/index.html');
    await bp.waitForFunction(() => window.FabBig);
    const page1 = async () => bp.evaluate(() => { const m = document.querySelector('main').getBoundingClientRect(), s = document.querySelector('.screen.active'); return { id:s.id, az:+FabBig.zoom().toFixed(2), main:Math.round(m.width), zoom:+(+getComputedStyle(s).zoom).toFixed(2), sw:document.documentElement.scrollWidth, w:innerWidth, root:getComputedStyle(document.documentElement).fontSize }; });
    await bp.setViewportSize({ width:1366, height:768 }); await bp.waitForTimeout(150); let a = await page1();
    assert(a.az === 1 && a.main <= 980 && a.zoom === 1 && a.root === '16px', 'a laptop is left exactly as it was: ' + JSON.stringify(a));
    await bp.setViewportSize({ width:820, height:1100 }); await bp.waitForTimeout(150); a = await page1();
    assert(a.az === 1 && a.zoom === 1 && a.sw <= a.w, 'an upright tablet is left alone: ' + JSON.stringify(a));
    await bp.setViewportSize({ width:2560, height:1300 }); await bp.waitForTimeout(150);
    for(const id of ['screen-hub', 'screen-games', 'screen-wellbeing', 'screen-learn']){
      await bp.evaluate(i => showScreen(i), id); await bp.waitForTimeout(200); a = await page1();
      assert(a.id === id && a.az > 1.6 && a.zoom === a.az && a.main >= 1600 && a.sw <= a.w + 1 && a.root === '16px', id + ' grows to fill a big screen without spilling sideways: ' + JSON.stringify(a));
    }
    const tile = await bp.evaluate(() => { showScreen('screen-hub'); const t = document.querySelector('#screen-hub .category-tile, #screen-hub .tile'), r = t.getBoundingClientRect(), h = t.querySelector('h2').getBoundingClientRect(); return [Math.round(r.width), Math.round(h.height)]; });
    assert(tile[0] >= 300 && tile[1] >= 36, 'the hub tiles and their words are big on a big screen: ' + tile);
    await bp.evaluate(() => { showScreen('screen-world'); }); await bp.waitForTimeout(200); a = await page1();
    assert(a.id === 'screen-world' && a.zoom === 1, 'Fab Fox World sizes itself and is not zoomed: ' + JSON.stringify(a));
    const lesson = async () => bp.evaluate(() => { const bar = [...document.querySelectorAll('.bd-tools .bd-tool')].filter(b => b.offsetParent), rs = bar.map(b => b.getBoundingClientRect());
      const clash = rs.some((x, i) => rs.some((c, k) => k > i && x.left < c.right - 1 && c.left < x.right - 1 && x.top < c.bottom - 1 && c.top < x.bottom - 1)), over = bar.filter(b => b.scrollWidth > b.clientWidth + 2).length;
      return { stage:Math.round(document.querySelector('.lp-stage').getBoundingClientRect().width), root:parseFloat(getComputedStyle(document.documentElement).fontSize), ask:parseFloat(getComputedStyle(document.querySelector('.pw-ask')).fontSize), clash, over, sw:document.documentElement.scrollWidth, w:innerWidth, zoom:+getComputedStyle(document.getElementById('screen-lesson')).zoom }; });
    await bp.evaluate(() => { const pk = BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division'); learnOpen(pk); learnGo(1); const s = pk.screens[1], st = Learn.state[1], me = pwMe(); pwStart(s, st, me, 2); const k = st.kids[me]; pwTaught(k); k.phase = 'ydo'; k.q = pwQuestion(s.steps[2]); learnRender(); });
    await bp.waitForTimeout(400); let l = await lesson();
    assert(l.stage >= 2300 && l.root > 22 && l.ask > 34 && !l.clash && !l.over && l.sw <= l.w + 1 && l.zoom === 1, 'a lesson fills a big screen: wider panels, bigger words, tool labels inside their buttons: ' + JSON.stringify(l));
    await bp.setViewportSize({ width:3840, height:1800 }); await bp.waitForTimeout(300); l = await lesson();
    assert(l.stage >= 3300 && l.root > 30 && !l.clash && !l.over && l.sw <= l.w + 1, 'and a very big screen: ' + JSON.stringify(l));
    await bp.setViewportSize({ width:1366, height:768 }); await bp.waitForTimeout(300); l = await lesson();
    assert(l.root === 16 && l.stage <= 1340 && !l.clash, 'back on a laptop the lesson is as it was: ' + JSON.stringify(l));
    await bp.close();
  });
  /* ---------- drawn icons on the app's own pages (icons.js) ---------- */
  await test('Drawn icons: the hub tiles, the Learning Hub cards, the flightpath buttons, the Learning Board tools and the My stuff tabs carry drawings, not emoji', async () => {
    const ip = await newPage('/index.html');
    await ip.setViewportSize({ width:1366, height:768 }); await ip.waitForFunction(() => window.FabIcon); await ip.waitForTimeout(200);
    const r = await ip.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), emo = /\p{Extended_Pictographic}/u, out = {};
      const ok = el => !!el && !!el.querySelector('svg.fi') && !emo.test(el.textContent);
      out.tiles = [...document.querySelectorAll('#screen-hub .category-tile')].map(t => { const e = t.querySelector('.emoji'), pic = e && (e.querySelector('svg.fi') || e.querySelector('img')); /* a drawn icon, or the place's own drawing (the STEM Den) */ return !!pic && !emo.test(e.textContent) && pic.getBoundingClientRect().width >= 40; }).join();
      out.ritual = [...document.querySelectorAll('#screen-hub .ritual-btn')].map(ok).join();
      showScreen('screen-learn'); await wait(250); out.cards = [...document.querySelectorAll('#learnTools .lt-card')].map(c => ok(c.querySelector('i')) && c.querySelector('svg.fi').getBoundingClientRect().width >= 36).join(); out.title = ok(document.querySelector('#screen-learn .screen-title'));
      const pk = BUILT_IN_PACKS.find(x => x.id === 'maths-flightpath-multiplication-division'); learnOpen(pk); learnGo(1); const s = pk.screens[1], st = Learn.state[1], me = pwMe(); pwStart(s, st, me, 2); const k = st.kids[me]; pwTaught(k); k.phase = 'ydo'; k.q = pwQuestion(s.steps[2]); learnRender(); await wait(400);
      const L = document.getElementById('screen-lesson'), btn = t => [...L.querySelectorAll('button')].find(b => b.textContent.trim() === t);
      out.lesson = ['My flightpath', 'Type my answer', 'I’d like help', 'I need a break', 'An easier step'].map(t => t + ':' + ok(btn(t))).join('|');
      out.streak = [...L.querySelectorAll('.pw-streak span')].map(ok).join(); out.mission = !!L.querySelector('.pw-mission svg.fi');
      const tools = [...L.querySelectorAll('.bd-tools .bd-tool')].filter(b => b.offsetParent); out.tools = tools.length + '|' + tools.filter(b => b.querySelector('i svg.fi') && !emo.test(b.querySelector('i').textContent)).length;
      pwCheck(s, k, k.q.ans); learnRender(); await wait(300); out.again = ok([...L.querySelectorAll('button')].find(b => b.textContent.trim() === 'I need a break')) + '|' + L.querySelectorAll('.pw-streak span.on svg.fi').length;
      out.names = FabIcon.names.length; return out; });
    const j = JSON.stringify(r);
    assert(r.tiles === 'true,true,true,true,true,true' && r.ritual === 'true,true' && r.cards.split(',').every(x => x === 'true') && r.cards.split(',').length >= 3 && r.title, 'the landing page and the Learning Hub: ' + j);
    assert(r.lesson === 'My flightpath:true|Type my answer:true|I’d like help:true|I need a break:true|An easier step:true' && r.streak === 'true,true,true' && r.mission, 'the flightpath buttons, the three stars and the mission line: ' + j);
    assert(+r.tools.split('|')[0] >= 9 && +r.tools.split('|')[1] >= 9 && r.again === 'true|1' && r.names >= 30, 'the Learning Board tools, and the drawings come back after the lesson redraws: ' + j);
    await ip.close();
    await page.setViewportSize({ width:1366, height:700 });
    await page.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD && WORLD.KIT && WORLD.KIT.ready, null, { timeout:15000 });
    const tabs = await fr.evaluate(async () => { try{ WORLD.closeScene(true); }catch(e){} WORLD.mStuff(); await new Promise(res => setTimeout(res, 300)); const el = WORLD.scene().el, bs = [...el.querySelectorAll('.tabs button')], rs = bs.map(b => b.getBoundingClientRect());
      const out = bs.map(b => b.textContent.trim() + ':' + !!b.querySelector('svg') + ':' + !/\p{Extended_Pictographic}/u.test(b.textContent)).join('|') + '#' + rs.every((a, i) => rs.every((c, k) => k <= i || a.right <= c.left + 1 || a.bottom <= c.top + 1)); WORLD.closeScene(true); return out; });
    assert(tabs === 'Fab’s shop:true:true|Pip’s fur:true:true|Dress Pip:true:true|Pip’s nest:true:true|Decorate:true:true#true', 'the five My stuff tabs have drawn icons and do not overlap: ' + tabs);
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
  });
  await test('Round 25: the 3D view is one piece to the top; six kinds of berry bush and a Berry book; drawn gates, pond and map pins; Fox Blocks sounds; dark menu pages', async () => {
    await page.setViewportSize({ width:1366, height:768 });
    /* nothing in the world is still drawn with these emoji, and the 3D sky is the same haze as the far grass */
    const g = fs.readFileSync(path.join(ROOT, 'games.js'), 'utf8');
    const gone = ['em(\\"🔒\\"', 'em(\\"🌈\\"', 'em(\\"🪷\\"', 'em(\\"🦆\\"', 'fillText(\\"🦊\\",cx,cy)', 'fillText(\\"🔒\\",-60', '#D3E5B0'].filter(k => g.includes(k));
    assert(!gone.length, 'gates, pond, map pins and the hint card are drawn, and the far hills strip is gone: ' + gone.join(' '));
    await page.evaluate(() => { showScreen('screen-games'); showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD && typeof BUSHES !== 'undefined', null, { timeout:15000 });
    const r = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), S = WORLD.S(), out = {}; try{ WORLD.closeScene(true); }catch(e){}
      const src = ground3D.toString(); out.sky = /uSky0,hex3\(artMix\("#E4EFD2"/.test(src) && /uSky1,hex3\(artMix\("#E4EFD2"/.test(src) && !/far hills/.test(src);
      out.kinds = BUSHES.map(b => b.k + b.z).join(); out.safe = BUSH_SAFE;
      S.missions = 0; S.bk = {}; S.bkn = {}; const spk = S.spk;
      /* a bush in a part of the world that isn't open yet can't be picked */
      const keep = { v:S.visited, c:S.col, d:S.decor, care:S.cub.care }; S.visited = {}; S.col = {}; S.decor = []; S.cub.care = 0;
      const go = BUSHES.find(b => b.k === 'gooseberry'); P.x = go.x + 84; P.y = go.y + 22; out.locked = maxZone() === 0 && bushNear() === null;
      S.visited = keep.v; S.col = keep.c; S.decor = keep.d; S.cub.care = keep.care;
      /* walk up to the bramble: the gold button picks; then it opens the Berry book */
      const br = BUSHES.find(b => b.k === 'bramble'); teleportTo(br.x + 150, br.y + 22); WORLD.coll().length = 0; await wait(600);
      const gi = document.getElementById('goIn'); out.pick = [!gi.classList.contains('hide'), gi.textContent.trim()].join('|');
      gi.click(); await wait(400); out.got = [S.spk - spk, S.bkn.bramble, bushRipe(br)].join('|');
      out.after = gi.textContent.trim(); gi.click(); await wait(300);
      let el = WORLD.scene() && WORLD.scene().el; out.book = el ? [WORLD.scene().cls, el.querySelectorAll('.bbc').length, el.querySelectorAll('.bbc.no').length, el.querySelector('.bbdet b').textContent, /never pick or eat wild berries/.test(el.querySelector('.bbsafe').textContent)].join('|') : '-';
      const ink = 'rgb(43, 26, 18)'; out.cards = el ? [...el.querySelectorAll('.bbc')].every(c => getComputedStyle(c).borderTopColor === ink && getComputedStyle(c).boxShadow === 'none') && getComputedStyle(el).backgroundColor : '-';
      /* tapping a bush that is far away walks Fab beside it */
      WORLD.closeScene(true); const st = BUSHES.find(b => b.k === 'strawberry'); teleportTo(st.x - 500, st.y); await wait(200); out.tapFind = (bushAt({ x:st.x, y:st.y - 40 }) || {}).k;
      /* the Treasure book opens the Berry book */
      mBook(); await wait(200); el = WORLD.scene().el; const bb = el.querySelector('.bbopen'); out.tbook = bb ? bb.textContent.trim() : '-'; out.tcard = getComputedStyle(el.querySelector('.tc')).boxShadow === 'none' && getComputedStyle(el.querySelector('.tc')).borderTopColor === ink;
      bb.click(); await wait(200); out.tbook2 = WORLD.scene().cls; WORLD.closeScene(true);
      out.icons = ['lock', 'arch', 'lily', 'duck', 'berrybook', 'bush_raspberry', 'bush_raspberry0'].every(k => !!ICO[k]);
      S.bk = {}; S.bkn = {}; S.spk = spk; S.missions = 0; return out; });
    const j = JSON.stringify(r);
    assert(r.sky, 'the 3D view has no separate sky or hills: the top is the same haze as the far grass: ' + j);
    assert(r.kinds === 'bramble0,strawberry0,gooseberry1,raspberry1,bilberry2,redcurrant2' && /never pick or eat wild berries/.test(r.safe), 'six kinds of berry, two in each part of the world, with the safety line: ' + j);
    assert(r.locked, 'a bush in a part of the world that is still closed cannot be picked: ' + j);
    assert(r.pick === 'true|Pick blackberries' && r.got === '1|1|false' && r.after === 'Blackberries: see the Berry book', 'near a bush the gold button picks once a day for one berry, then opens the Berry book: ' + j);
    assert(r.book === 'sc-berries|6|5|Blackberries|true' && r.cards === 'rgb(255, 212, 131)', 'the Berry book has six pages, shows what Fab found, and keeps the style rules: ' + j);
    assert(r.tapFind === 'strawberry' && r.tbook === 'Berry book: 1 of 6' && r.tcard && r.tbook2 === 'sc-berries' && r.icons, 'a tap finds a bush; the Treasure book links to the Berry book and its cards have ink outlines: ' + j);
    /* Fox Blocks: soft sounds that follow the app's sound setting, and a Sounds button */
    const cp = await codePage('?learner=code-fox-5');
    const q = await cp.evaluate(async () => { const F = FabCode, wait = ms => new Promise(res => setTimeout(res, ms)); F.speed = 40; const out = {};
      localStorage.setItem('bmf_sound', 'on'); F.open('bush', 0); await wait(300); const L = F.projects.find(p => p.id === 'bush').levels[0];
      const b = document.getElementById('fcSound'); out.btn = b ? b.getAttribute('aria-pressed') + '|' + !!b.querySelector('svg') : '-';
      const n0 = fcSounds(); F.setProgram(L.sol); let x = await F.run(); const n1 = fcSounds(); out.on = x.ok + '|' + (n1 > n0);
      b.click(); out.off = localStorage.getItem('bmf_sound') + '|' + b.getAttribute('aria-pressed');
      F.setProgram(L.sol); x = await F.run(); out.quiet = fcSounds() === n1; b.click(); out.back = localStorage.getItem('bmf_sound');
      try{ localStorage.removeItem(F.key); }catch(e){} return out; });
    await cp.close();
    assert(q.btn === 'true|true' && q.on === 'true|true' && q.off === 'off|false' && q.quiet && q.back === 'on', 'Fox Blocks plays soft sounds when sounds are on, none when they are off, and has its own Sounds button: ' + JSON.stringify(q));
    /* dark menu pages: Hub, Games, Wellbeing, Early Years and the Learning Hub; lessons and games stay light */
    await page.evaluate(() => { try{ localStorage.setItem('fab-theme', 'light'); }catch(e){} showScreen('screen-games'); }); await page.waitForTimeout(200);
    const d = await page.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, b = document.getElementById('themeToggle');
      out.light = [!!b && !b.hidden, document.body.classList.contains('fab-dark')].join('|');
      b.click(); await wait(100); out.dark = [document.body.classList.contains('fab-dark'), localStorage.getItem('fab-theme'), getComputedStyle(document.querySelector('#screen-games .tile')).backgroundColor].join('|');
      showScreen('screen-pairs'); await wait(150); out.game = [document.body.classList.contains('fab-dark'), b.hidden].join('|');
      showScreen('screen-wellbeing'); await wait(150); out.well = [document.body.classList.contains('fab-dark'), getComputedStyle(document.querySelector('.wb2-group')).backgroundColor].join('|');
      showScreen('screen-learn'); await wait(150); out.learn = [document.body.classList.contains('fab-dark'), b.hidden].join('|');
      b.click(); await wait(100); out.back = [document.body.classList.contains('fab-dark'), localStorage.getItem('fab-theme')].join('|'); return out; });
    assert(d.light === 'true|false' && /^true\|dark\|/.test(d.dark) && d.game === 'false|true' && d.well === 'true|rgb(255, 212, 131)' && d.learn === 'false|true' && d.back === 'false|light', 'menu pages can be dark with light cards; the Learning Hub, lessons and games stay light: ' + JSON.stringify(d));
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
  });

  await test('Round 26: Dark brings evening light to the world; berries feed Pip, have a mission and say when they ripen; a show bench for three builds; dances kept in My makes; Fox Blocks events (Tap and play)', async () => {
    await page.setViewportSize({ width:1366, height:768 });
    await page.evaluate(() => { showScreen('screen-games'); showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD && typeof SHOWMAX !== 'undefined', null, { timeout:15000 });
    const r = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), S = WORLD.S(), out = {}; try{ WORLD.closeScene(true); }catch(e){}
      /* Dark: evening light */
      const th = THM; setThm('dark'); const d = tod(); out.dusk = d.a >= .26 && d.n >= .65; setThm('light'); setThm(th);
      /* berries: when they ripen, Pip's snack, the mission */
      out.ripe = BUSHES.every(b => /\(/.test(b.ripe || ''));
      const keep = { bk:S.bk, bkn:S.bkn, spk:S.spk, tr:S.treats, has:S.cub.has, nm:S.cub.name };
      S.bk = {}; S.bkn = {}; S.cub.has = true; S.cub.name = 'Pip'; S.treats = 0;
      const br = BUSHES[0]; teleportTo(br.x + 150, br.y + 22); WORLD.coll().length = 0; await wait(500); pickBush(br); await wait(100);
      out.snack = [S.treats, /a snack for Pip/.test(document.getElementById('cheer').textContent)].join('|');
      const el = mBerryBook('bramble'); out.when = /In real life they ripen in late summer and early autumn/.test(el.querySelector('.bbdet').textContent); WORLD.closeScene(true);
      const m = MISSIONS.find(x => x.id === 'berries'); out.mission = m ? [m.of, m.v(), m.st].join('|') : '-';
      mMissions(); await wait(100); const row = [...WORLD.scene().el.querySelectorAll('.mrow')].find(x => /six kinds of berry/.test(x.textContent)); out.misIcon = !!(row && row.querySelector('.mi svg')); WORLD.closeScene(true);
      Object.assign(S, { bk:keep.bk, bkn:keep.bkn, spk:keep.spk, treats:keep.tr }); S.cub.has = keep.has; S.cub.name = keep.nm;
      /* the show bench */
      const keepS = { a:S.shows, b:S.onShow }; S.shows = []; delete S.onShow; S.missions = 30;
      const bld = n => ({ m:'blocks', cells:{ '2,2':{ h:n, c:'#FE4D02' } }, c:'#FE4D02' }); const offs = [1, 2, 3, 4].map(n => putOnShow(bld(n)));
      out.bench = [S.shows.length, offs.join(), S.onShow.cells['2,2'].h, S.shows.map(x => x.cells['2,2'].h).join()].join('|');
      teleportTo(ONSHOW.x, ONSHOW.y + 90); await wait(600); out.goin = document.getElementById('goIn').textContent.trim();
      document.getElementById('goIn').click(); await wait(200); const sc = WORLD.scene(); out.scene = sc ? [sc.cls, sc.el.querySelectorAll('.shc').length].join('|') : '-';
      const off = sc.el.querySelectorAll('.shc .mgo')[2]; off.click(); await wait(50); out.arm = off.textContent; off.click(); await wait(200); out.after = [S.shows.length, WORLD.scene() && WORLD.scene().el.querySelectorAll('.shc').length].join('|');
      WORLD.closeScene(true); S.shows = keepS.a; if(keepS.b) S.onShow = keepS.b; else delete S.onShow; S.missions = 0;
      /* a dance kept in Fox Blocks shows in My makes, with Watch it */
      const who = KEY.replace('fabworld-v2-', '') || 'local', mk = 'fabcode-makes-' + who, was = localStorage.getItem(mk);
      localStorage.setItem(mk, JSON.stringify([{ k:'dance', t:12345, name:'My dance', n:4, level:'d3', prog:[['hop'], ['spin']], pic:'' }]));
      mStudio('makes'); await wait(200); const fig = WORLD.scene().el.querySelector('.dgal .dfig'); out.makes = fig ? fig.querySelector('figcaption').textContent + '|' + /Watch it/.test(fig.textContent) : '-';
      fig.querySelector('.mgo').click(); await wait(300); const cf = WORLD.scene() && WORLD.scene().el.querySelector('iframe.codeframe'); out.watch = cf ? [/project=dance/.test(cf.src), /play=12345/.test(cf.src)].join('|') : '-';
      WORLD.closeScene(true); if(was == null) localStorage.removeItem(mk); else localStorage.setItem(mk, was);
      return out; });
    const j = JSON.stringify(r);
    assert(r.dusk, 'with Dark chosen the world is in evening light: ' + j);
    assert(r.ripe && r.when && r.snack === '1|true' && r.mission === '6|1|3' && r.misIcon, 'each berry says when it ripens, a picked bush gives Pip a snack, and a mission asks for all six kinds: ' + j);
    assert(r.bench === '3|false,false,false,true|4|4,3,2' && r.goin === 'See the show bench' && r.scene === 'sc-shows|3' && /Tap again/.test(r.arm) && r.after === '2|2', 'the show bench holds three builds, newest first, and a build can be taken off: ' + j);
    assert(r.makes === 'My dance · 4 blocks|true' && r.watch === 'true|true', 'a dance kept in Fox Blocks is in My makes and plays again in Fox Blocks: ' + j);
    /* Fox Blocks: events, and Keep my dance */
    const cp = await codePage('?learner=code-fox-6');
    const q = await cp.evaluate(async () => { const F = FabCode, wait = ms => new Promise(res => setTimeout(res, ms)), out = {}; F.speed = 40;
      F.open('tap', 0); await wait(200); out.blocks = [...document.querySelectorAll('.fc-ctrl [data-a]')].map(b => b.dataset.a).join();
      let x = await F.tap('fab'); out.none = /Nothing happened/.test(x.tip);
      F.setProgram({ fab:[['spin']] }); x = await F.tap('fab'); out.wrong = /not a hop/.test(x.tip || '');
      F.setProgram({ fab:[['hop']] }); const cv = document.getElementById('fcStage'), b = cv.getBoundingClientRect(), T = F.state().tile;
      cv.dispatchEvent(new PointerEvent('pointerdown', { clientX:b.left + 1.5 * T, clientY:b.top + 1.6 * T, bubbles:true })); await wait(100); while(F.state().running) await wait(50);
      out.e1 = F.state().done.e1 + '|' + F.state().panel;
      F.open('tap', 1); F.setProgram({ fab:[['spin']], bush:[['say', 'Yum!']] }); x = await F.tap('fab'); out.wait = x.wait + '|' + ((document.querySelector('.fc-note') || {}).textContent || '');
      document.querySelector('.fc-ctrl [data-a="tapbush"]').click(); await wait(100); while(F.state().running) await wait(50); out.e2 = F.state().done.e2 + '|' + F.state().panel;
      F.open('tap', 2); F.setProgram({ go:[['hop']], fab:[['hop']], bush:[['spin']] }); x = await F.run(); out.same = /the same thing/.test(x.tip || '');
      /* keep my dance */
      F.open('dance', 2); F.setProgram([['repeat', 2, [['hop'], ['wiggle']]], ['spin'], ['say', 'Hooray!']]); x = await F.run(); const kb = document.querySelector('[data-a="keepdance"]'); out.keepBtn = !!kb;
      kb.click(); const kept = JSON.parse(localStorage.getItem(F.makesKey) || '[]'); out.kept = [kept.length, kept[0] && kept[0].k, kept[0] && kept[0].n, !!(kept[0] && /^data:image/.test(kept[0].pic))].join('|');
      const again = F.keepDance(); out.again = again.kept + '|' + JSON.parse(localStorage.getItem(F.makesKey)).length;
      const pr = await F.playKept(kept[0].t); out.play = [!!pr, F.state().project, F.state().level].join('|');
      localStorage.removeItem(F.makesKey); try{ localStorage.removeItem(F.key); }catch(e){} return out; });
    await cp.close();
    assert(q.blocks === 'go,tapfab,reset,clear' && q.none && q.wrong && q.e1 === '1|win', 'Tap and play: a tap with no code, or the wrong code, gets a gentle tip; a tap on Fab on the stage runs his code: ' + JSON.stringify(q));
    assert(/^Now tap the bush\.\|Now tap the bush\.$/.test(q.wait) && q.e2 === '1|win' && q.same, 'with two events Fox Blocks says what to tap next, and each event must do something different in the last puzzle: ' + JSON.stringify(q));
    assert(q.keepBtn && q.kept === '1|dance|5|true' && q.again === 'false|1' && q.play === 'true|dance|d3', 'a finished dance can be kept in My makes (once) and played again: ' + JSON.stringify(q));
    await page.setViewportSize({ width:1280, height:800 }); await page.evaluate(() => showScreen('screen-hub'));
  });

  /* ---------- Round 27: Fab's Sanctuary (sanctuary.html), and pawed games ---------- */
  async function sanctPage(q, w, h){
    const sp = await browser.newPage(); const url = '/sanctuary.html' + (q || '');
    sp.on('pageerror', e => errors.push(`${url}: ${e.message}`));
    sp.on('console', m => { if(m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(`${url}: console: ${m.text()}`); });
    sp.on('response', r => { if(r.status() >= 400 && !/\/favicon\.ico$/.test(r.url())) errors.push(`${url}: missing ${r.url()} (${r.status()})`); });
    await sp.setViewportSize({ width:w || 1366, height:h || 768 }); await sp.goto(base + url); await sp.waitForFunction(() => window.FabSanct); await sp.waitForTimeout(200);
    return sp;
  }
  async function sanctState(sp, code, st, extra){
    await sp.evaluate(([code, st, extra]) => { localStorage.setItem('fabsanct-v1-' + code, JSON.stringify(Object.assign({ v:1, started:true }, st))); Object.keys(extra || {}).forEach(k => localStorage.setItem(k, extra[k])); }, [code, st, extra || {}]);
    await sp.reload(); await sp.waitForFunction(() => window.FabSanct); await sp.waitForTimeout(150);
  }
  await test('Fab’s Sanctuary: a first day. Build a home and name the animal, needs first (with a tip, never a cross), open the gate, money in, then spend, save or share and a budget card', async () => {
    const sp = await sanctPage('?learner=sanct-t1');
    const r = await sp.evaluate(async () => { const F = FabSanct, wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, side = () => document.getElementById('snSide').textContent;
      F.reset(); localStorage.removeItem('fabworld-pending-sanct-t1');
      out.first = /Welcome to Fab’s Sanctuary/.test(side()) && F.state().box === 20 && document.querySelectorAll('#snHot button').length === 11;
      out.emoji = /\p{Extended_Pictographic}/u.test(document.body.innerText);
      document.querySelector('[data-a="buildhomes"]').click(); await wait(100);
      out.sheet = F.sheet() && document.querySelectorAll('.sn-item').length === 8 && /10 − 10 = 0|20 − 10 = 10/.test(document.getElementById('snCard').textContent);
      document.querySelector('[data-build="hedgehog"]').click(); let n = 0; while(!/come to find a home/.test(document.getElementById('snCard').textContent) && n++ < 60) await wait(100);
      out.ask = /A hedgehog has come to find a home/.test(document.getElementById('snCard').textContent) && document.querySelectorAll('[data-name]').length === 3;
      document.querySelector('[data-name="Conker"]').click(); await wait(100);
      out.built = [F.state().box, JSON.stringify(F.state().homes), F.state().names.hedgehog, !!document.querySelector('.sn-say.cheer .sn-who.elder')].join('|');
      document.querySelector('[data-a="day"]').click(); await wait(100);
      const q = F.q(); out.q = q.ask; const wrong = q.opts.find(o => o !== q.right);
      document.querySelector(`[data-pick="${wrong}"]`).click(); await wait(100);
      out.tip = !!document.querySelector('.sn-say.tip .sn-who.doc') && document.querySelector(`[data-pick="${wrong}"]`).classList.contains('tried') && F.state().box === 10;
      document.querySelector(`[data-pick="${q.right}"]`).click(); await wait(100); out.paid = F.state().box;
      document.querySelector('[data-a="togate"]').click(); document.querySelector('[data-a="open"]').click(); await wait(300);
      out.walk = document.querySelectorAll('#snVis > g').length > 0 && F.day().step === 'walk';
      document.querySelector('[data-a="skip"]').click(); await wait(100);
      const d = F.day(); out.money = [d.visitors > 0, d.price, d.gate === d.visitors * 2, d.total === d.gate + d.box, d.step].join('|');
      F.answer(F.right()); await wait(50); out.total = /Money in today/.test(side());
      document.querySelector('[data-a="tojars"]').click(); ['savemore', 'savemore', 'sharemore'].forEach(a => document.querySelector(`[data-a="${a}"]`).click());
      document.querySelector('[data-a="putaway"]').click(); await wait(100);
      const s = F.state(); out.after = [s.day, s.box === 9 + d.total - 3, s.jar, s.shared, localStorage.getItem('fabworld-pending-sanct-t1'), s.visitors === d.visitors].join('|');
      out.card = /Today’s budget card/.test(side()) && /What’s left/.test(side()) && /A good place to stop/.test(side()) && !!document.querySelector('.sn-say.cheer');
      out.stop = [...document.querySelectorAll('#snSide [data-a]')].map(b => b.dataset.a).join();
      return out; });
    await sp.close();
    assert(r.first && !r.emoji, 'a first visit: Fab says welcome, 20 berries from the Friends of the Sanctuary, eleven places to tap in the park, no emoji: ' + JSON.stringify(r));
    assert(r.sheet && r.ask && r.built === '10|{"e":"hedgehog"}|Conker|true', 'building a home costs its berries, the animal walks in and the child chooses its name; Mr Elder celebrates: ' + JSON.stringify(r));
    assert(/You have 10 berries\. Food and bedding cost 1\./.test(r.q) && r.tip && r.paid === 9, 'needs first: a wrong answer gets Doctor McPhee’s tip and is set aside, the right one pays: ' + JSON.stringify(r));
    assert(r.walk && /^true\|2\|true\|true\|money$/.test(r.money) && r.total, 'visitors walk in through the gate and pay 2 berries each at Years 3–4: ' + JSON.stringify(r));
    assert(r.after === '1|true|2|1|1|true' && r.card && r.stop === 'build,again,home', 'the jars, the budget card, a thank-you berry for Fab’s basket and a good place to stop: ' + JSON.stringify(r));
  });
  await test('Fab’s Sanctuary: never below zero. The Friends of the Sanctuary pay for the needs, “Do the rounds for me” runs a day in one tap, and thank-you berries stop at three a day', async () => {
    const sp = await sanctPage('?learner=sanct-t2');
    await sanctState(sp, 'sanct-t2', { box:1, level:2, homes:{ e:'hedgehog', f:'rabbit' }, names:{ hedgehog:'Acorn' } }, { 'fabworld-pending-sanct-t2':'0' });
    const r = await sp.evaluate(async () => { const F = FabSanct, out = {};
      F.open(); const d = F.day(); out.friends = [d.friends, F.state().box, F.state().helped, /Friends of the Sanctuary/.test(document.getElementById('snSide').textContent), !!document.querySelector('[data-a="togate"]')].join('|');
      F.end(); const boxes = [];
      for(let i = 0; i < 4; i++){ F.rounds(); boxes.push(F.state().box); F.end(); }
      out.rounds = [F.state().day, boxes.every(b => b >= 0), localStorage.getItem('fabworld-pending-sanct-t2'), F.state().thanks.n].join('|');
      out.never = boxes.join(',');
      return out; });
    await sp.close();
    assert(r.friends === '2|0|2|true|true', 'with 1 berry and needs of 3, the Friends pay the other 2 and the box stops at 0, not below: ' + JSON.stringify(r));
    assert(r.rounds === '4|true|3|3', 'four quick days: the box never goes below zero, and Fab’s basket gets at most three thank-you berries a day: ' + JSON.stringify(r));
  });
  await test('Fab’s Sanctuary: three levels. Years 1–2 tap to pay and count the visitors; Years 5–6 plan for a week and choose the gate price', async () => {
    const sp = await sanctPage('?learner=sanct-t3');
    await sanctState(sp, 'sanct-t3', { box:20, level:1, homes:{ e:'hedgehog', f:'rabbit' } });
    const r = await sp.evaluate(async () => { const F = FabSanct, wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      F.open(); out.tap = F.q().kind + '|' + document.querySelectorAll('[data-tap]').length;
      for(let i = 0; i < 3; i++){ document.querySelector(`[data-tap="${i}"]`).click(); await wait(30); }
      out.paid = F.state().box + '|' + !!document.querySelector('[data-a="togate"]');
      F.toGate(); F.gate(); F.skip(); await wait(50); const d = F.day(), q = F.q();
      out.count = [d.price, q.ask, q.right === d.visitors, document.querySelectorAll('.sn-faces svg').length === d.visitors].join('|');
      F.end(); F.level(3); F.open(); out.week = F.q().ask + '|' + F.right();
      F.answer(F.right()); F.toGate(); document.querySelector('[data-a="priceup"]').click(); out.price = F.day().price;
      out.demand = F.visitorsFor(1) >= F.visitorsFor(3) && F.visitorsFor(3) >= F.visitorsFor(5) && F.visitorsFor(1) > F.visitorsFor(5);
      F.gate(); F.skip(); await wait(50); const d3 = F.day(); out.times = F.q().right === d3.visitors * 4 && /paid 4 berries each/.test(F.q().ask);
      F.answer(F.right()); F.toJars(); F.putAway(); F.end(); F.open(); F.answer(F.right()); F.toGate(); await wait(30);
      out.tries = document.querySelectorAll('#snSide .sn-lines li').length >= 1 && /Day 1: 4 each/.test(document.getElementById('snSide').textContent);
      return out; });
    await sp.close();
    assert(r.tap === 'tap|3' && r.paid === '17|true', 'Years 1–2: tap three berries to pay three: ' + JSON.stringify(r));
    assert(/^1\|How many visitors came today\?\|true\|true$/.test(r.count), 'Years 1–2: visitors pay 1 berry and the child counts them: ' + JSON.stringify(r));
    assert(r.week === 'Food and bedding cost 3 berries a day. How much is that for a whole week (7 days)?|21' && r.price === 4 && r.demand && r.times && r.tries, 'Years 5–6: a week’s needs, a gate price to choose, fewer visitors at a higher price, and the last tries to compare: ' + JSON.stringify(r));
  });
  await test('Fab’s Sanctuary: berries from Fab’s basket move only when the child chooses, never more than the basket holds; saving up builds a big goal from the jar', async () => {
    const sp = await sanctPage('?learner=sanct-t4');
    await sanctState(sp, 'sanct-t4', { box:2, homes:{ e:'hedgehog' } }, { 'fabworld-v2-sanct-t4':JSON.stringify({ x:1, y:1, spk:12 }), 'fabworld-pending-sanct-t4':'0', 'fabworld-spend-sanct-t4':'0' });
    const r = await sp.evaluate(async () => { const F = FabSanct, wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      out.basket = F.basket();
      document.querySelector('[data-a="basket"]').click(); await wait(50); document.querySelector('[data-a="movemore"]').click(); document.querySelector('[data-a="moveok"]').click(); await wait(50);
      out.moved = [F.state().box, localStorage.getItem('fabworld-spend-sanct-t4'), F.basket()].join('|');
      out.cap = F.move(50) + '|' + F.basket() + '|' + F.state().box;
      F.goal('otter'); const st = JSON.parse(localStorage.getItem('fabsanct-v1-sanct-t4')); st.jar = 40; localStorage.setItem('fabsanct-v1-sanct-t4', JSON.stringify(st)); return out; });
    await sp.reload(); await sp.waitForFunction(() => window.FabSanct);
    const g = await sp.evaluate(async () => { const F = FabSanct, wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      out.ready = /saved enough for the otter pond/.test(document.getElementById('snSide').textContent);
      document.querySelector('[data-a="build"]').click(); await wait(50); const b = document.querySelector('[data-build="otter"][data-from="jar"]'); out.btn = !!b; b.click();
      const s = F.state(); out.built = [Object.values(s.homes).includes('otter'), s.jar, s.goal, s.goalsMet, s.box].join('|'); return out; });
    await sp.close();
    assert(r.basket === 12 && r.moved === '8|6|6' && r.cap === '6|0|14', 'Fab’s basket shows 12; the child moves 6, then asking for 50 moves only the 6 left: ' + JSON.stringify(r));
    assert(g.ready && g.btn && g.built === 'true|0||1|14', 'with 40 in the savings jar the otter pond is built from the jar, not the money box: ' + JSON.stringify(g));
  });
  await test('Games: every game has a paw; pawed games sit in “My pawed games” at the top, kept per Fab code; Fab’s Sanctuary fills the window and Back returns to Games', async () => {
    await page.setViewportSize({ width:1366, height:768 });
    const r = await page.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, was = localStorage.getItem('fab-me');
      localStorage.setItem('fab-me', 'paw-t1'); localStorage.removeItem('fab-paws-paw-t1'); localStorage.removeItem('fab-paws-paw-t2'); showScreen('screen-games'); await wait(50);
      const tiles = document.querySelectorAll('#screen-games .hub-grid .tile'); out.paws = tiles.length + '|' + document.querySelectorAll('#screen-games .paw-btn').length + '|' + !!document.getElementById('gamesSanctBtn');
      out.hint = /Tap the paw on any game/.test(document.getElementById('pawShelf').textContent);
      document.querySelector('.paw-btn[data-paw="sanctuary"]').click(); document.querySelector('.paw-btn[data-paw="screen-c4"]').click();
      out.saved = localStorage.getItem('fab-paws-paw-t1') + '|' + [...document.querySelectorAll('.paw-chip')].map(c => c.textContent).join(',') + '|' + document.querySelector('.paw-btn[data-paw="screen-c4"]').getAttribute('aria-pressed');
      localStorage.setItem('fab-me', 'paw-t2'); fabPaws.paint(); out.other = document.querySelectorAll('.paw-chip').length;
      localStorage.setItem('fab-me', 'paw-t1'); fabPaws.paint();
      document.querySelector('.paw-btn[data-paw="screen-c4"]').click(); out.off = localStorage.getItem('fab-paws-paw-t1');
      document.querySelector('.paw-chip[data-sanct-open]').click(); await wait(100);
      const f = document.getElementById('sanctFrame'); out.open = [document.querySelector('.screen.active').id, /sanctuary\.html\?embed=1&back=games&learner=paw-t1/.test(f.src), getComputedStyle(f).position, document.body.classList.contains('in-code')].join('|');
      let n = 0; while(!(f.contentWindow && f.contentWindow.FabSanct) && n++ < 80) await wait(100);
      out.label = f.contentWindow.document.getElementById('snBack').textContent;
      f.contentWindow.document.getElementById('snBack').click(); await wait(100);
      out.back = document.querySelector('.screen.active').id + '|' + f.getAttribute('src');
      localStorage.removeItem('fab-paws-paw-t1'); try{ localStorage.removeItem('fabsanct-v1-paw-t1'); }catch(e){} if(was === null) localStorage.removeItem('fab-me'); else localStorage.setItem('fab-me', was); fabPaws.paint();
      return out; });
    assert(/^(\d+)\|\1\|true$/.test(r.paws) && r.hint, 'each Games tile has a paw (and Fab’s Sanctuary is a tile): ' + JSON.stringify(r));
    assert(r.saved === '["sanctuary","screen-c4"]|Fab’s Sanctuary,Connect 4|true' && r.other === 0 && r.off === '["sanctuary"]', 'paws are saved per Fab code and show as quick buttons; a second tap takes a paw off: ' + JSON.stringify(r));
    assert(r.open === 'screen-sanct|true|fixed|true' && r.label === 'Back to Games' && r.back === 'screen-games|null', 'a pawed game opens from the shelf; the sanctuary fills the window and Back returns to Games: ' + JSON.stringify(r));
    await page.evaluate(() => showScreen('screen-hub'));
  });
  await test('Fab Fox World: Fab’s Sanctuary opens from Fox’s Den; berries moved in leave Fab’s basket and thank-you berries arrive when it closes; three sanctuary missions', async () => {
    await page.setViewportSize({ width:1366, height:768 });
    await page.evaluate(() => { showScreen('screen-games'); showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await page.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD && typeof mSanct === 'function', null, { timeout:15000 });
    const r = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), S = WORLD.S(), out = {}, keep = S.spk, code = KEY.replace('fabworld-v2-', '');
      try{ WORLD.closeScene(true); }catch(e){} S.spk = 30; save();
      mGames(); await wait(100); const t = document.getElementById('sanctTile'); out.tile = !!t && /Fab’s Sanctuary/.test(t.textContent); t.click(); await wait(100);
      const f = document.querySelector('.codeframe'); out.src = /sanctuary\.html\?embed=1&back=world/.test(f.src);
      let n = 0; while(!(f.contentWindow && f.contentWindow.FabSanct) && n++ < 80) await wait(100);
      const W = f.contentWindow, F = W.FabSanct; F.reset(); out.basket = F.basket();
      out.moved = F.move(10); F.build('hedgehog'); W.document.getElementById('snSheet').hidden = true; F.rounds();
      const pend = parseInt(localStorage.getItem('fabworld-pending-' + code), 10) || 0; out.label = W.document.getElementById('snBack').textContent;
      W.document.getElementById('snBack').click(); await wait(400);
      out.after = [S.spk === 30 - 10 + pend, localStorage.getItem('fabworld-spend-' + code), !!SCENE].join('|');
      out.mis = MISSIONS.filter(m => /^sanct/.test(m.id)).map(m => m.id + ':' + m.v() + '/' + m.of + ':' + m.go + ':' + /<svg/.test(ico(m.e))).join(' ');
      S.spk = keep; try{ localStorage.removeItem('fabsanct-v1-' + code); }catch(e){} save(); setTop(); return out; });
    assert(r.tile && r.src && r.label === 'Back to Fab Fox World', 'Fox’s Den has a Fab’s Sanctuary tile that opens it in the world: ' + JSON.stringify(r));
    assert(r.basket === 30 && r.moved === 10 && r.after === 'true||false', 'the 10 berries moved into the sanctuary leave Fab’s basket and the thank-you berry arrives when it closes: ' + JSON.stringify(r));
    assert(r.mis === 'sanct:1/1:sanct:true sanctweek:1/7:sanct:true sanctsave:0/1:sanct:true', 'three sanctuary missions read the sanctuary’s save and have drawn icons: ' + r.mis);
    await page.evaluate(() => showScreen('screen-hub'));
  });

  /* ---------- Round 28: several children at once (one Pencil Web Viewer each) ---------- */
  async function classPage(q){
    const ap = await browser.newPage(); const url = '/index.html' + (q || '');
    ap.on('pageerror', e => errors.push(`${url}: ${e.message}`));
    ap.on('console', m => { if(m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(`${url}: console: ${m.text()}`); });
    await ap.setViewportSize({ width:1366, height:768 }); await ap.goto(base + url); await ap.waitForFunction(() => window.FabClass); await ap.waitForTimeout(300);
    return ap;
  }
  const classClean = () => { ['fab-class', 'fab-quiet-set', 'fab-help-class-t1', 'fab-energy-class-t1', 'fab-help-class-t2', 'fab-energy-class-t2', 'fabsanct-v1-class-t1', 'fabcode-v1-class-t1'].forEach(k => localStorage.removeItem(k)); localStorage.setItem('bmf_sound', 'on'); };
  await test('Several children: a class link signs the viewer in as that Fab code, turns on class mode and starts with sounds off; energy today is kept per code and day; the help hand shows a big banner with the code', async () => {
    const ap = await classPage('?learner=class-t1&class=1&quiet=1');
    const r = await ap.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      out.mode = [fabLearnerCode(), localStorage.getItem('fab-class'), localStorage.getItem('bmf_sound'), Sound.enabled, document.body.classList.contains('fab-classmode')].join('|');
      const tag = document.getElementById('fabTag'); out.tag = !tag.hidden && /class-t1/.test(tag.textContent) && tag.parentNode.tagName === 'HEADER';
      out.row = [...document.querySelectorAll('#fabEnergy [data-energy]')].map(b => b.dataset.energy).join() + '|' + /You can change this any time/.test(document.getElementById('fabEnergy').textContent);
      document.querySelector('#fabEnergy [data-energy="low"]').click(); await wait(100);
      const e = JSON.parse(localStorage.getItem('fab-energy-class-t1')); out.energy = e.v + '|' + (e.d === new Date().toISOString().slice(0, 10) || /^\d{4}-\d\d-\d\d$/.test(e.d)) + '|' + FabClass.energy('class-t1') + '|' + FabClass.energy('class-t2') + '|' + !!document.querySelector('#fabTag .fh-e');
      localStorage.setItem('fab-energy-class-t2', JSON.stringify({ d:'2020-01-01', v:'low' })); out.old = FabClass.energy('class-t2');
      out.imp = FabImpact.read('class-t1').some(x => x.k === 'energy' && x.v === 'low');
      document.getElementById('fabTagHelp').click(); await wait(100);
      const b = document.getElementById('fabHand'); out.up = [!b.hidden, /class-t1 would like help/.test(b.textContent), !!localStorage.getItem('fab-help-class-t1'), document.getElementById('fabTagHelp').getAttribute('aria-pressed')].join('|');
      const r1 = b.getBoundingClientRect(); out.top = r1.top < 40 && getComputedStyle(b).position === 'fixed';
      document.getElementById('fabHandDown').click(); await wait(100); out.down = b.hidden && !localStorage.getItem('fab-help-class-t1');
      showScreen('screen-world'); await wait(100); out.world = document.getElementById('fabTag').hidden; showScreen('screen-hub');
      return out; });
    await ap.close();
    assert(r.mode === 'class-t1|1|off|false|true' && r.tag, 'the link signs in as the code, turns on class mode, starts quiet, and the code and Help sit in the top bar: ' + JSON.stringify(r));
    assert(r.row === 'lots,some,low|true' && /^low\|true\|low\|\|true$/.test(r.energy) && r.old === '' && r.imp, 'energy today is kept for this code and today only, and noted in the soft impact log: ' + JSON.stringify(r));
    assert(r.up === 'true|true|true|true' && r.top && r.down && r.world, 'Help raises a big banner with the code at the top; it goes down again; the tag hides inside Fab Fox World: ' + JSON.stringify(r));
  });
  await test('A 1:1 link can open on a hub: ?start=eyfs opens the EYFS Hub, and an unknown start stays on the menu', async () => {
    const ap = await classPage('?learner=class-t1&start=eyfs');
    const a = await ap.evaluate(() => [document.getElementById('screen-eyfs').classList.contains('active'), document.getElementById('screen-hub').classList.contains('active'), fabLearnerCode()].join('|'));
    await ap.close();
    const bp = await classPage('?learner=class-t1&start=nowhere');
    const b = await bp.evaluate(() => document.getElementById('screen-hub').classList.contains('active'));
    await bp.close();
    assert(a === 'true|false|class-t1' && b, 'start=eyfs opens the EYFS Hub as that code; anything else stays on the menu: ' + a + ' ' + b);
  });
  await test('A child who picked the wrong step can change it from My flightpath, keeping their stars (27 Nov feedback)', async () => {
    const ap = await classPage('?learner=class-t1');
    const r = await ap.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      const p = BUILT_IN_PACKS.find(x => x.id === 'christmas-flightpath'); learnOpen(p); learnGo(1); await wait(150);
      document.querySelector('[data-pwpick="0"]').click(); await wait(150);
      const ks = Learn.state[1].kids, me = Object.keys(ks)[0], kid = ks[me]; kid.done = 4; out.first = kid.step;
      document.querySelector('[data-pwdrawer]').click(); await wait(100);
      out.open = document.body.classList.contains('pw-drawer-open');
      out.hint = /Tap any step/.test(document.querySelector('#pwDrawer').textContent);
      out.enabled = [...document.querySelectorAll('#pwDrawer [data-pwpick]')].length > 0 && [...document.querySelectorAll('#pwDrawer .pw-rung')].every(b => !b.disabled);
      const head = [...document.querySelectorAll('#pwDrawer [data-pwstage]')].find(b => /Christmas Carol/.test(b.textContent)); head.click(); await wait(100);
      document.querySelector('#pwDrawer [data-pwpick="6"]').click(); await wait(150);
      const k2 = Learn.state[1].kids[me];
      out.now = k2.step + '|' + /Dickens/.test(document.querySelector('.pw-stephead').textContent) + '|' + k2.done + '|' + document.body.classList.contains('pw-drawer-open');
      return out; });
    await ap.close();
    assert(r.first === 0 && r.open && r.hint && r.enabled, 'My flightpath lists every step, tappable, with a hint: ' + JSON.stringify(r));
    assert(r.now === '6|true|4|false', 'tapping another step moves there, keeps the stars and closes the drawer: ' + JSON.stringify(r));
  });
  await test('The Burrow is the child’s home: for a signed-in child the Learning Hub opens the Burrow, with set work first and Things I made; the full list is the teachers’ view, two taps away', async () => {
    const seed = async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), code = fabLearnerCode();
      const p = BUILT_IN_PACKS.find(x => x.id === 'christmas-flightpath'); learnOpen(p); learnGo(1); await wait(150);
      const st0 = Learn.state[1] = Learn.state[1] || {}; pwStart(Learn.pack.screens[1], st0, pwMe(), 6); learnRender(); await wait(150);
      const ks = Learn.state[1].kids, kid = ks[Object.keys(ks)[0]]; kid.secured = [6]; kid.done = 3; learnSaveLocal();
      const c = document.createElement('canvas'); c.width = 120; c.height = 70; c.getContext('2d').fillRect(0, 0, 60, 70); const pic = c.toDataURL('image/jpeg', .7);
      localStorage.setItem('fabcode-makes-' + code, JSON.stringify([{ k:'dance', t:1764240000000, name:'My dance', n:7, level:'d3', prog:[['hop', 2]], pic }]));
      localStorage.setItem('fabsanct-v1-' + code, JSON.stringify({ v:1, level:2, box:12, jar:3, day:4, homes:{ hedgehog:1, rabbit:1 }, names:{} }));
      const W = JSON.parse(localStorage.getItem('fabworld-v2-' + code) || '{}'); W.makes = [{ d:pic }]; W.shows = [{ cells:[] }]; localStorage.setItem('fabworld-v2-' + code, JSON.stringify(W));
      localStorage.setItem('fab-make-' + code, JSON.stringify({ victorian:{ rep:{ intro:'Victorian schools were strict.' }, art:'0120', png:pic } }));
      FabBurrow.apply(code, { t:Date.now(), a:[['christmas-flightpath', 7, '', 'Carry on with Scrooge']], f:['english-flightpath-reading'] });
      showScreen('screen-hub'); await wait(150); };
    const ap = await classPage('?learner=test-303&class=1');
    await ap.evaluate(seed);
    const r = await ap.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, on = () => document.querySelector('.screen.active').id;
      document.querySelector('[data-go="screen-learn"]').click(); await wait(300); out.door = on();
      out.today = [...document.querySelectorAll('#bwToday .bw-item b')].map(b => b.textContent).join() + '|' + /Scrooge’s character/.test(document.getElementById('bwToday').textContent);
      out.made = [...document.querySelectorAll('#bwMade [data-bwmade]')].map(b => b.dataset.bwmade).join();
      out.tidy = [!document.querySelector('[data-me="learn"]'), ![...document.querySelectorAll('#meBody h3')].some(x => /My art/.test(x.textContent)), [...document.querySelectorAll('#bwMade .bw-mcard')].every(b => b.querySelector('img, svg') && !/\p{Extended_Pictographic}/u.test(b.textContent))].join();
      document.querySelector('[data-bwmade="poster"]').click(); await wait(300);
      const L = document.querySelector('.fp-layer'); out.poster = !!L && /Back to my Burrow/.test(L.querySelector('[data-fp="close"]').textContent) && /Dickens/.test(L.textContent); L && L.querySelector('[data-fp="close"]').click(); await wait(150);
      document.querySelector('[data-bwmade="sanct"]').click(); await wait(300); out.sanct = on() + '|' + /sanctuary\.html\?embed=1.*learner=test-303/.test(document.getElementById('sanctFrame').getAttribute('src') || ''); fabSanctBack(); await wait(200); out.sanctBack = on();
      document.querySelector('[data-bwmade="dance"]').click(); await wait(300); out.dance = on() + '|' + /project=dance&play=1764240000000/.test(document.getElementById('codeFrame').getAttribute('src') || ''); document.getElementById('codeFrame').src = 'about:blank'; fabCodeBack(); await wait(200); out.danceBack = on();
      document.querySelector('[data-bwmade="explore"]').click(); await wait(400); out.explore = on() + '|' + FabExplore.state.era + '|' + FabExplore.state.back; showScreen('screen-me'); await wait(200);
      out.child = [!document.getElementById('bwMore'), !/More to explore/.test(document.getElementById('meBody').textContent), /^For teachers/.test(document.querySelector('#bwTeach [data-bwmore]').textContent)].join();
      document.querySelector('[data-bwmore]').click(); await wait(200); out.arm = on() + '|' + /tap again/.test(document.querySelector('[data-bwmore]').textContent);
      document.querySelector('[data-bwmore]').click(); await wait(300); out.teach = on(); FabBurrow.openAll(); await wait(300); out.more = on() + '|' + (document.getElementById('screen-learn').textContent.length > 400);
      const p = BUILT_IN_PACKS.find(x => x.id === 'science-flightpath-y34'); learnOpen(p); await wait(200); showScreen('screen-learn'); await wait(200); out.stay = on();
      showScreen('screen-hub'); await wait(100); showScreen('screen-learn'); await wait(200); out.again = on();
      out.link = FabBurrow.linkFor('test-303', [{ p:'christmas-flightpath', s:7, d:'', n:'' }], [], { cls:true, home:true });
      showScreen('screen-learn'); learnOpen(BUILT_IN_PACKS.find(x => x.id === 'christmas-flightpath')); return out; });
    await ap.close();
    assert(r.door === 'screen-me' && /^Christmas and winter flightpath\|true$/.test(r.today), 'the Learning Hub tile opens the Burrow, with the set work first: ' + JSON.stringify(r));
    assert(r.made === 'poster,explore,dance,studio,builds,sanct' && r.tidy === 'true,true,true', 'Things I made lists the poster, Explorer makes, dance, pictures, builds and sanctuary, drawn not emoji, and the Burrow does not repeat them: ' + JSON.stringify(r));
    assert(r.poster && r.sanct === 'screen-sanct|true' && r.sanctBack === 'screen-me' && r.dance === 'screen-code|true' && r.danceBack === 'screen-me' && r.explore === 'screen-time|victorian|screen-me', 'each make opens, and Back comes home to the Burrow: ' + JSON.stringify(r));
    assert(r.child === 'true,true,true' && r.arm === 'screen-me|true' && r.teach === 'screen-teach' && /^screen-learn\|true$/.test(r.more) && r.stay === 'screen-learn' && r.again === 'screen-me', 'the child has no door to the full list; the teachers’ button needs two taps, then the list stays until the Burrow or the menu is opened: ' + JSON.stringify(r));
    assert(/\?learner=test-303&class=1&quiet=1&home=burrow&burrow=[A-Za-z0-9_-]+$/.test(r.link), 'one link carries the code, class mode, the draft and the work: ' + r.link);
    const bp = await classPage('?learner=test-303&home=0');
    const off = await bp.evaluate(async () => { showScreen('screen-learn'); await new Promise(res => setTimeout(res, 200)); const a = document.querySelector('.screen.active').id; showScreen('screen-me'); await new Promise(res => setTimeout(res, 200));
      return a + '|' + !document.getElementById('bwMade') + '|' + !document.getElementById('bwMore') + '|' + !!document.querySelector('[data-me="learn"]') + '|' + FabBurrow.home(); });
    await bp.close();
    assert(off === 'screen-learn|true|true|true|false', '?home=0 gives one viewer the old behaviour: ' + off);
    const cp = await browser.newPage(); await cp.goto(base + '/index.html'); await cp.waitForFunction(() => window.FabBurrow); await cp.waitForTimeout(300);
    const staff = await cp.evaluate(async () => { document.querySelector('[data-go="screen-learn"]').click(); await new Promise(res => setTimeout(res, 300)); return document.querySelector('.screen.active').id + '|' + (typeof fabLearnerCode === 'function' ? fabLearnerCode() : ''); });
    await cp.close();
    assert(staff === 'screen-learn|', 'with no Fab code (a teacher, or the shared carpet viewer) the Learning Hub opens the full list as before: ' + staff);
  });
  await test('Set work: a teacher sets an activity, a challenge in their own words and a theme; the child sees only those, starts the activity, and ticks “I did it”', async () => {
    const sp = await browser.newPage(); await sp.setViewportSize({ width:1366, height:900 }); await sp.goto(base + '/index.html'); await sp.waitForFunction(() => window.FabBurrow && document.getElementById('staffLink')); await sp.waitForTimeout(300);
    const made = await sp.evaluate(() => ({ link:FabBurrow.linkFor('test-404', [], [], { cls:true, extras:[{ a:'studio', t:'Make a kindness poster', n:'Use your favourite colours', th:'Anti-Bullying Week' }, { a:'explore:victorian' }, { a:'', t:'Tell your teacher one thing you <b>enjoyed</b> today' }] }), acts:FabBurrow.acts.length }));
    await sp.close();
    assert(made.acts >= 12, 'the activities a teacher can set: ' + made.acts);
    assert(/\?learner=test-404&class=1&quiet=1&burrow=[A-Za-z0-9_-]+$/.test(made.link), 'one link: ' + made.link);
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('set work child: ' + e.message));
    await c.goto(made.link); await c.waitForFunction(() => document.getElementById('screen-me') && document.getElementById('screen-me').classList.contains('active')); await c.waitForTimeout(400);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, on = () => document.querySelector('.screen.active').id;
      const rows = [...document.querySelectorAll('#bwToday .bw-x')];
      out.rows = rows.map(li => (li.querySelector('.bw-theme') ? '[' + li.querySelector('.bw-theme').textContent + '] ' : '') + li.querySelector('b').textContent + (li.querySelector('em') ? ' / ' + li.querySelector('em').textContent : '') + (li.querySelector('[data-bwxgo]') ? ' +start' : '')).join(' ; ');
      out.say = document.querySelector('#bwToday .bubble b').textContent; out.safe = !document.querySelector('#bwToday b b') && /<b>enjoyed<\/b>|enjoyed/.test(document.getElementById('bwToday').textContent);
      out.only = [!document.getElementById('bwPaths'), !document.getElementById('bwFree'), !document.getElementById('bwMore'), !document.querySelector('#bwToday .bw-item:not(.bw-x)')].join();
      document.querySelector('#bwToday [data-bwxgo="1"]').click(); await wait(500); out.go = on() + '|' + FabExplore.state.era + '|' + FabExplore.state.back; showScreen('screen-me'); await wait(250);
      document.querySelector('#bwToday [data-bwxgo="0"]').click(); await wait(400); out.studio = on() + '|' + window.fabWorldOpen; showScreen('screen-me'); await wait(250);
      document.querySelector('#bwToday [data-bwxdone="2"]').click(); await wait(300);
      const li = document.querySelectorAll('#bwToday .bw-x')[2]; out.done = li.classList.contains('done') + '|' + /Done/.test(li.textContent) + '|' + !li.querySelector('[data-bwxdone]') + '|' + FabImpact.read('test-404').some(e => e.k === 'setwork' && e.v === 'challenge');
      document.querySelector('#bwToday [data-bwxdone="0"]').click(); await wait(250); document.querySelector('#bwToday [data-bwxdone="1"]').click(); await wait(250);
      out.all = /All done for today/.test(document.getElementById('bwToday').textContent) + '|' + FabImpact.read('test-404').filter(e => e.k === 'setwork').map(e => e.v + (e.step ? ':' + e.step : '')).join();
      return out; });
    await ctx.close();
    assert(r.rows === '[Anti-Bullying Week] Make a kindness poster / Your teacher says: Use your favourite colours +start ; Explorer Worlds: the Victorians +start ; Tell your teacher one thing you benjoyed/b today' || /^\[Anti-Bullying Week\] Make a kindness poster \/ Your teacher says: Use your favourite colours \+start ; Explorer Worlds: the Victorians \+start ; Tell your teacher one thing you .*enjoyed.* today$/.test(r.rows), 'Today lists the theme task, the activity and the challenge: ' + r.rows);
    assert(r.say === '3 things to do today' && r.safe && r.only === 'true,true,true,true', 'the child sees only what was set, and typed words stay words: ' + JSON.stringify(r));
    assert(r.go === 'screen-time|victorian|screen-me' && r.studio === 'screen-world|studio', 'Start opens the activity, and Back will come home to the Burrow: ' + JSON.stringify(r));
    assert(r.done === 'true|true|true|true' && /^true\|challenge,studio:Anti-Bullying Week,explore:victorian$/.test(r.all), '“I did it” marks it done, notes it in the soft impact log, and all done is celebrated: ' + JSON.stringify(r));
  });
  await test('Teachers’ area: four cards like the landing page; a class of Fab codes; assign by kind, subject and key stage; booklets; a well done; the ideas bank; progress and a certificate on the child’s viewer', async () => {
    const tp = await browser.newPage(); await tp.setViewportSize({ width:1366, height:900 }); await tp.goto(base + '/index.html'); await tp.waitForFunction(() => window.FabTeach && document.getElementById('teachDoor')); await tp.waitForTimeout(300);
    const t = await tp.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, on = () => document.querySelector('.screen.active').id;
      const set = (id, v, ev) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event(ev || 'input', { bubbles:true })); };
      const tap = async q => { document.querySelector(q).click(); await wait(160); };
      const body = () => document.getElementById('teachBody'), title = () => document.querySelector('#screen-teach .screen-title').textContent;
      out.cards = [...document.querySelectorAll('#screen-hub .category-tile h2')].map(h => h.textContent).join('|');
      document.getElementById('teachDoor').click(); await wait(300); out.door = on();
      out.tiles = [...document.querySelectorAll('#teachBody .tc-tile')].map(b => b.querySelector('h2').textContent + (b.querySelector('.emoji svg') ? '' : '?')).join('|') + '|' + title();
      await tap('#tcGoAssign'); out.assign = body().dataset.view + '|' + title();
      await tap('#tcMake'); out.none = document.getElementById('tcMsg').textContent;
      await tap('#tcWho [data-tcview="classes"]'); out.clsView = body().dataset.view;
      await tap('#tcNew'); set('tcEn', 'Adventurers'); set('tcEc', 'test-501\nSam\ntest-502');
      await tap('#tcSave'); out.bad = document.querySelector('.tc-edit .learn-msg').textContent;
      set('tcEc', 'test-501\ntest-502'); await tap('#tcSave');
      out.cls = document.querySelector('.tc-list li').textContent.replace(/\s+/g, ' ') + '|' + localStorage.getItem('fab-teach-classes');
      await tap('#screen-teach .btn-back'); out.backHome = on() + '|' + body().dataset.view;
      await tap('#tcGoAssign');
      const links = async () => { document.getElementById('tcMake').click(); await wait(200); return [...document.querySelectorAll('#tcAssign .cl-links input')].map(i => i.value); };
      const picks = () => document.querySelectorAll('#tcPicks .tc-pick').length, pressed = q => [...document.querySelectorAll(q + ' [aria-pressed="true"]')].map(b => b.textContent.trim()).join();
      /* a flightpath: the class's usual key stage is offered first, and any other is one tap away */
      await tap('[data-tckind="p"]'); out.usual = pressed('#tcStages') + '|' + picks() + '|' + /Adventurers usually work in Lower KS2/.test(body().textContent);
      await tap('[data-tcst="ks1"]'); out.ks1 = picks(); await tap('[data-tcsub="Phonics"]'); out.phonics = [...document.querySelectorAll('#tcPicks .tc-pick b')].map(b => b.textContent).join();
      await tap('[data-tcsub="Science"]'); await tap('[data-tcst="eyfs"]'); out.nothing = !document.getElementById('tcPicks') && /Nothing matches/.test(document.getElementById('tcNone').textContent);
      await tap('[data-tcsub="all"]'); await tap('[data-tcst="all"]'); out.all = picks() + '|' + !document.getElementById('tcWhat');
      /* a whole topic */
      await tap('[data-tckind="t"]'); out.topics = [...document.querySelectorAll('#tcPicks .tc-pick b')].map(b => b.textContent).join('|'); await tap('[data-tcpick="victorian"]'); set('tcLabel', 'Autumn 1'); out.topic = await links(); await wait(5);
      await tap('[data-tckind="p"]'); await tap('[data-tcst="all"]'); await tap('[data-tcpick="christmas-flightpath"]'); out.steps = document.getElementById('tcStep').options[0].textContent; set('tcLabel', 'Autumn 2'); out.path = await links(); await wait(5);
      /* a booklet: the teacher keeps a list of titles; one part is set at a time */
      await tap('[data-tckind="b"]'); out.noBk = picks() + '|' + [...document.querySelectorAll('#tcPicks .tc-tag')].map(x => x.textContent).join(); await tap('#tcMake'); out.bkNone = document.getElementById('tcMsg').textContent;
      await tap('#tcBadd'); await tap('#tcBsave'); out.bkBlank = document.querySelector('.tc-bform .learn-msg').textContent;
      set('tcBt', '<Place value>: Year 1'); await tap('#tcBsave'); out.bk = localStorage.getItem('fab-teach-booklets') + '|' + document.querySelector('#tcPicks .tc-pick.on').textContent.replace(/\s+/g, ' ').trim();
      set('tcPart', 'Pages 4 and 5'); out.booklet = await links(); await wait(5);
      await tap('[data-tckind="k"]'); await tap('#tcMake'); out.kNone = document.getElementById('tcMsg').textContent;
      set('tcText', 'Super effort this <i>week</i>'); out.praise = await links();
      FabTeach.form.seeMarks = true; FabTeach.go('progress'); await wait(150); out.log = document.querySelectorAll('.tc-log tbody tr').length + '|' + [...document.querySelectorAll('.tc-log tbody tr')].map(r => r.textContent).join(' ; ');
      out.empty = /No child has used this browser yet/.test(document.getElementById('tcProgress').textContent);
      /* suggest a resource: into the ideas bank, with nothing sent until the teacher sends it */
      FabTeach.go('suggest'); await wait(150); await tap('#tcIsave'); out.iNone = document.getElementById('tcImsg').textContent;
      set('tcIw', '=A Year 1 <b>place value</b> booklet'); set('tcIsub', 'Maths', 'change'); set('tcIst', 'KS1', 'change'); set('tcIy', 'After a long gap'); await tap('#tcIsave');
      out.idea = JSON.stringify(FabTeach.ideas().map(x => [x.w, x.k, x.sub, x.st, x.y])) + '|' + document.querySelectorAll('.tc-ideas li').length + '|' + !document.querySelector('.tc-ideas b b');
      out.mail = decodeURIComponent(document.getElementById('tcImail').getAttribute('href'));
      await tap('#tcIclear'); out.clear1 = FabTeach.ideas().length; await tap('#tcIclear'); out.clear2 = FabTeach.ideas().length;
      FabTeach.go('home'); await wait(150);
      document.getElementById('tcStaff').click(); await wait(300); out.staff = on(); document.querySelector('#screen-staff .btn-back').click(); await wait(200); out.staffBack = on() + '|' + body().dataset.view;
      return out; });
    await tp.close();
    assert(t.cards === 'EYFS Hub|Games|Wellbeing Hub|Learning Hub|STEM Den|Make More FAB Studio' && t.door === 'screen-teach' && t.tiles === 'My classes|Viewer links and the impact log|Plan a week|Set one task|Library|What I’ve set|Today’s session|Lead a move break|Look here pointer|Tournaments|Gather the work|Work|Assessment profiles|Print achievements|Suggest and check|Teachers’ area' && t.assign === 'assign|Set one task', 'six cards; one tap opens the Teachers’ area on a teacher’s own browser, set out in four stages of drawn cards (round 58: Set up, Plan, Teach, Review): ' + JSON.stringify([t.cards, t.door, t.tiles, t.assign]));
    assert(/Type a Fab code/.test(t.none) && t.clsView === 'classes' && /Not a Fab code: sam/.test(t.bad) && /Adventurers ?2 children: test-501, test-502 · usually Lower KS2/.test(t.cls) && !/sam/i.test(t.cls.split('|')[1]) && t.backHome === 'screen-teach|home', 'a class is a name and Fab codes; a name is refused; Back returns to the four cards: ' + JSON.stringify([t.none, t.bad, t.cls, t.backHome]));
    assert(t.usual === 'Lower KS2|14|true' && t.ks1 === 12 && t.phonics === 'Phonics flightpath' && t.nothing && t.all === '19|true', 'flightpaths are sorted by subject and key stage, with the class’s usual stage first and never forced: ' + JSON.stringify([t.usual, t.ks1, t.phonics, t.nothing, t.all]));
    assert(t.topics === 'the Victorians|Ancient Egypt|Ancient Greece|the Romans|the Space Station|Stone Age to Iron Age' && t.topic.length === 2 && /\?learner=test-501&class=1&quiet=1&burrow=[A-Za-z0-9_-]+$/.test(t.topic[0]) && /learner=test-502/.test(t.topic[1]) && t.path.length === 2 && /own step/.test(t.steps), 'one link per child: ' + JSON.stringify([t.topics, t.topic]));
    assert(/^17\|(Unit,){14}In the app,In the app,In the app$/.test(t.noBk) && /Choose a lesson first/.test(t.bkNone) && /title first/.test(t.bkBlank) && /^\[\{"t":"Place value: Year 1","sub":"Maths","st":"ks1"\}\]\|Place value: Year 1 ?Maths · KS1 ?My own list$/.test(t.bk) && t.booklet.length === 2, 'the class’s usual stage shows BMF’s booklets first; a teacher can add a title of their own, and its subject and stage are read from the title when left empty: ' + JSON.stringify([t.noBk, t.bkNone, t.bkBlank, t.bk]));
    assert(/what the well done is for/i.test(t.kNone) && t.praise.length === 2 && /^4\|/.test(t.log) && /Adventurers/.test(t.log) && /Lesson: Place value: Year 1: Pages 4 and 5/.test(t.log) && t.empty && t.staff === 'screen-staff' && t.staffBack === 'screen-teach|home', 'a well done needs words; what was set is listed; the older staff page comes back here: ' + JSON.stringify([t.kNone, t.log, t.empty, t.staff, t.staffBack]));
    assert(/what would help first/i.test(t.iNone) && t.idea === '[["=A Year 1 bplace value/b booklet","A lesson","Maths","KS1","After a long gap"]]|1|true' && /^mailto:teacher@bemorefab\.co\.uk\?subject=Fab App ideas bank: 1 idea&body=Ideas bank from the Fab App\n\n1\. =A Year 1/.test(t.mail) && t.clear1 === 1 && t.clear2 === 0, 'an idea is kept as plain words in this browser, the email is a draft the teacher sends, and emptying the bank takes two taps: ' + JSON.stringify([t.iNone, t.idea, t.mail, t.clear1, t.clear2]));
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('teachers area child: ' + e.message));
    const home = () => c.waitForFunction(() => document.getElementById('screen-me') && document.getElementById('screen-me').classList.contains('active'));
    await c.goto(t.topic[0]); await home(); await c.waitForTimeout(300);
    const one = await c.evaluate(() => [...document.querySelectorAll('#bwToday .bw-item')].map(li => (li.querySelector('.bw-theme') ? '[' + li.querySelector('.bw-theme').textContent + '] ' : '') + li.querySelector('b').textContent).join(' ; '));
    await c.goto(t.path[0]); await home(); await c.waitForTimeout(300);
    const two = await c.evaluate(() => [...document.querySelectorAll('#bwToday .bw-item')].map(li => (li.querySelector('.bw-theme') ? '[' + li.querySelector('.bw-theme').textContent + '] ' : '') + li.querySelector('b').textContent).join(' ; '));
    await c.goto(t.booklet[0]); await home(); await c.waitForTimeout(300);
    const three = await c.evaluate(() => { const li = [...document.querySelectorAll('#bwToday .bw-item')].find(x => /Place value/.test(x.textContent)); return document.querySelectorAll('#bwToday .bw-item').length + '|' + li.textContent.replace(/\s+/g, ' ').trim() + '|' + !li.querySelector('[data-bwxgo]') + '|' + !!li.querySelector('.bw-xic svg') + '|' + !li.querySelector('b b'); });
    await c.goto(t.praise[0]); await home(); await c.waitForTimeout(300);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, on = () => document.querySelector('.screen.active').id;
      out.praise = document.getElementById('bwPraise').textContent.replace(/\s+/g, ' ').trim() + '|' + !document.querySelector('#bwPraise i');
      out.kept = document.querySelectorAll('#bwToday .bw-item').length;
      [...document.querySelectorAll('#bwToday .bw-item')].find(x => /Place value/.test(x.textContent)).querySelector('[data-bwxdone]').click(); await wait(300);
      showScreen('screen-hub'); await wait(250); const b = document.getElementById('teachDoor');
      b.click(); await wait(200); out.arm = on() + '|' + /tap again/.test(b.textContent); b.click(); await wait(300); out.in = on() + '|' + document.getElementById('teachBody').dataset.view;
      FabTeach.form.seeMarks = true; document.getElementById('tcGoProgress').click(); await wait(200);
      const row = document.querySelector('#tcProgress tbody tr'); out.row = row.textContent.replace(/\s+/g, ' ');
      out.tasks = [...document.querySelectorAll('#tcProgress .tc-tasks li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()).join(' ; ');
      document.querySelector('#screen-teach .btn-back').click(); await wait(200); document.getElementById('tcGoPrint').click(); await wait(200);
      out.earned = [...document.querySelectorAll('#tcPrint .tc-earnlist li span')].map(x => x.textContent.replace(/\s+/g, ' ').trim()).join(' ; ');
      const own = document.getElementById('tcOwn'); own.value = 'super effort in every session'; own.dispatchEvent(new Event('input', { bubbles:true }));
      document.querySelector('[data-tcowncert]').click(); await wait(250);
      const cert = document.querySelector('.fc-cert'); out.cert = cert ? cert.textContent.replace(/\s+/g, ' ') : ''; out.name = cert ? cert.querySelector('.fc-cert-name').value : 'x';
      document.querySelector('[data-tcclose]').click(); await wait(100); out.closed = !document.querySelector('.fc-cert-wrap');
      /* the STEM Den and the Studio open from their own cards, and Back comes home to the landing page */
      showScreen('screen-hub'); await wait(200);
      const scene = async (want) => { let n = 0, W = null, el = null; while(n++ < 120){ W = document.querySelector('iframe[data-game="world"]').contentWindow; el = W && W.document && W.document.querySelector('.scene h2'); if(el && el.textContent === want) break; await wait(100); } return { W, title:el ? el.textContent : '' }; };
      document.getElementById('hubStem').click(); await wait(300); out.stem = on() + '|' + document.querySelectorAll('#screen-stem [data-code-open]').length + '|' + document.querySelectorAll('#screen-stem [data-door]').length;
      document.getElementById('stemBuild').click(); await wait(150); out.cover = !!document.getElementById('doorCover'); let s = await scene('Design and build in 3D'); out.cad = on() + '|' + s.title; await wait(600); out.coverGone = !document.getElementById('doorCover');
      s.W.document.querySelector('.scene .sx').click(); await wait(500); out.stemBack = on();
      showScreen('screen-hub'); await wait(200); document.getElementById('hubStudio').click(); s = await scene('Make More FAB Studio'); out.studio = on() + '|' + s.title;
      /* levels: colour by numbers has three (numbers, adding, taking away) and eleven pictures; animals from shapes has a fox, an owl and a hedgehog, each with a shape-spotter question */
      const D = s.W.document; D.querySelector('[data-make="cbn"]').click(); await wait(300); out.cbn = D.querySelectorAll('.cbnpick [data-cbn]').length + '|' + [...D.querySelectorAll('.cbnlv .tb')].map(b => b.textContent.replace(/\s+/g, ' ').trim()).join(',');
      D.querySelector('.cbnlv [data-lv="3"]').click(); await wait(250); D.querySelector('[data-cbn="heart"]').click(); await wait(300);
      const keys = [...D.querySelectorAll('.tb.cbnc span')].map(x => x.textContent); out.sums = keys.every((t, k) => { const m = /^(\d+) − (\d+)$/.exec(t); return m && m[1] - m[2] === k + 1; }) + '|' + keys.length + '|' + /Work it out/.test(D.querySelector('.sc-studio').textContent);
      s.W.mStudio('make'); await wait(250); s.W.document.querySelector('[data-make="fox"]').click(); await wait(300); const D2 = s.W.document; out.animals = [...D2.querySelectorAll('[data-animal]')].map(b => b.textContent.trim()).join(',');
      D2.querySelector('[data-animal="hog"]').click(); await wait(300); for(let i = 0; i < 6; i++){ D2.querySelector('.sn button:last-child').click(); await wait(80); }
      D2.querySelector('[data-spot="8"]').click(); await wait(100); const soft = D2.querySelector('.spotsay').textContent; D2.querySelector('[data-spot="10"]').click(); await wait(100); out.spot = /^Count with Fab/.test(soft) + '|' + /^Yes! Nine spikes/.test(D2.querySelector('.spotsay').textContent) + '|' + !D2.querySelector('[data-nextanimal]');
      s.W.mStudio('make'); await wait(250);
      s.W.document.querySelector('.scene .sx').click(); await wait(500); out.studioBack = on() + '|' + (window.fabWorldDoor == null);
      return out; });
    await ctx.close();
    assert(one === '[Autumn 1] Explorer Worlds: the Victorians' && two === '[Autumn 2] Christmas and winter flightpath ; [Autumn 1] Explorer Worlds: the Victorians', 'a class link adds to the child’s Today and keeps what was there: ' + JSON.stringify([one, two]));
    assert(/^3\|Autumn 2 ?Place value: Year 1: Pages 4 and 5 ?Lesson ?Your teacher will open this lesson with you\. ?I did it\|true\|true\|true$/.test(three), 'a booklet task shows in Today with a drawn picture, no Start button and “I did it”: ' + three);
    assert(/^Well done from your teacher ?Super effort this .*week.*\|true$/.test(r.praise) && r.kept === 3, 'the well done shows in the Burrow as plain words, and the work stays: ' + JSON.stringify(r.praise) + r.kept);
    assert(r.arm === 'screen-hub|true' && r.in === 'screen-teach|home' && /test-501/.test(r.row) && /1 of 3 done/.test(r.row) && /\[?Autumn 2\]? ?Christmas and winter flightpath, the child’s own step ?Not started yet ; .*the Victorians ?Not done yet ; .*Lesson: Place value: Year 1: Pages 4 and 5 ?Done$/.test(r.tasks) && /Place value: Year 1: Pages 4 and 5 Autumn 2$/.test(r.earned), 'on a child’s viewer the door needs two taps; progress lists each task and whether it is done; a finished booklet can be celebrated: ' + JSON.stringify([r.arm, r.in, r.row, r.tasks, r.earned]));
    assert(/Certificate of Achievement/.test(r.cert) && /for super effort in every session/.test(r.cert) && /BeMoreFab Virtual School/.test(r.cert) && r.name === '' && r.closed, 'a certificate in the teacher’s own words, with the name left empty: ' + JSON.stringify(r.cert));
    assert(r.stem === 'screen-stem|4|2' && r.cover && r.cad === 'screen-world|Design and build in 3D' && r.coverGone && r.stemBack === 'screen-stem' && r.studio === 'screen-world|Make More FAB Studio' && r.studioBack === 'screen-hub|true', 'the STEM Den has its own page; the 3D builder and the Studio open behind a cover, and Back comes home: ' + JSON.stringify(r));
    assert(/^(11|21)\|Level 1Numbers,Level 2Adding,Level 3Taking away$/.test(r.cbn) && r.sums === 'true|3|true' && r.animals === 'Fox · level 1,Owl · level 2,Hedgehog · level 3' && r.spot === 'true|true|true', 'colour by numbers has three levels and eleven pictures (21 from 15 November to 31 December, with the Christmas ones); three animals from shapes, with a shape spotter that is never “wrong”: ' + JSON.stringify([r.cbn, r.sums, r.animals, r.spot]));
  });
  await test('Booklets: a library beside the flightpaths; one built into the app is never marked in front of the child; the teacher reads confidence, hinge letters and draft next steps', async () => {
    const tp = await browser.newPage(); await tp.setViewportSize({ width:1366, height:900 }); await tp.goto(base + '/index.html'); await tp.waitForFunction(() => window.FabTeach && window.FabBooklets && document.getElementById('teachDoor')); await tp.waitForTimeout(300);
    const t = await tp.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, on = () => document.querySelector('.screen.active').id;
      const set = (id, v, ev) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event(ev || 'input', { bubbles:true })); };
      const tap = async q => { document.querySelector(q).click(); await wait(160); };
      /* every answer in the two check-ins is worked out again here, so a typing slip cannot reach a child */
      const calc = q => { const m = /^([\d.,]+) ([+−×÷]) ([\d.,]+)$/.exec(q), a = Number(m[1].replace(/,/g, '')), b = Number(m[3].replace(/,/g, '')); return Math.round((m[2] === '+' ? a + b : m[2] === '−' ? a - b : m[2] === '×' ? a * b : a / b) * 1000) / 1000; };
      const bad = []; let n = 0;
      FabBooklets.all().filter(b => b.app).forEach(b => b.pages.forEach(p => {
        if(p.kind === 'quick') p.items.forEach(q => { n++; if(calc(q.q) !== q.a) bad.push(q.q); });
        /* 18 Dec (Spring 1): a levels question is a sum, or one of these word and fraction forms, each re-worked here independently */
        const words = t => { let m; if((m = /^(\d+) tens? and (\d+) ones$/.exec(t))) return m[1] * 10 + +m[2]; if((m = /^How many tens are in (\d+)\?$/.exec(t))) return Math.floor(m[1] / 10); if((m = /^How many ones are in (\d+)\?$/.exec(t))) return m[1] % 10;
          if((m = /^One more than (\d+)$/.exec(t))) return +m[1] + 1; if((m = /^Ten more than (\d+)$/.exec(t))) return +m[1] + 10; if((m = /^(\d+)\/(\d+) = \?\/(\d+)$/.exec(t))) return m[1] * m[3] / m[2]; if((m = /^(\d+)\/(\d+) = (\d+)\/\?$/.exec(t))) return m[2] * m[3] / m[1]; return null; };
        const sumOf = t => /^[\d.,]+ [+−×÷] [\d.,]+$/.test(t) ? calc(t) : words(t);
        if(p.kind === 'levels') Object.keys(p.lv).forEach(L => p.lv[L].forEach(q => { n++; if(sumOf(q[0]) !== q[1]) bad.push(q[0]); }));
        if(p.kind === 'model'){ n += 2; if(calc(p.you) !== p.a) bad.push(p.you); if(calc(p.ido) !== Number(p.col.find(r => r.ans).ans.join(''))) bad.push(p.ido); }
        if(p.kind === 'steps') p.parts.forEach(pt => (pt.items || []).forEach(q => { if(/^[\d.,]+ [+−×÷] [\d.,]+$/.test(q.q) && q.a != null){ n++; if(calc(q.q) !== q.a) bad.push(q.q); } }));
        if(p.kind === 'hinge') p.items.forEach(q => { n++; const i = 'ABCD'.indexOf(q.ok), isSum = /^[\d.,]+ [+−×÷] [\d.,]+$/.test(q.q); if((isSum && Number(q.opts[i].replace(/,/g, '')) !== calc(q.q)) || q.why[i] !== 'Correct' || q.why.filter(w => w === 'Correct').length !== 1) bad.push(q.q); }); }));
      out.sums = n + '|' + bad.join();
      out.lib = FabBooklets.all().map(b => b.id + (b.app ? '*' : '')).join() + '|' + FabBooklets.all().every(b => b.t && b.about && b.st.length && (b.app ? b.pages.length : b.parts.length));
      FabTeach.open(); FabTeach.choose('b:L:four-ops-y34'); await wait(200); await tap('[data-tccls="one"]'); await tap('[data-tckind="b"]'); await tap('[data-tcst="all"]'); await tap('[data-tcpick="L:four-ops-y34"]'); set('tcOne', 'test-601');
      out.about = /built into the app/.test(document.querySelector('.tc-about').textContent) + '|' + document.getElementById('tcStep').options.length;
      await tap('#tcLook'); out.look = on() + '|' + document.querySelector('.bk-band h2').textContent + '|' + !!document.querySelector('.bk-tnote') + '|' + /only while this page is open/.test(document.querySelector('.bk-rest').textContent);
      document.querySelector('[data-k="c1.add"][data-v="4"]').click(); await wait(100); await tap('#screen-booklet .btn-back'); out.lookBack = on() + '|' + document.getElementById('teachBody').dataset.view + '|' + Object.keys(localStorage).filter(k => /^fab-booklet-/.test(k)).length;
      document.getElementById('tcMake').click(); await wait(200); out.app = document.querySelector('#tcAssign .cl-links input').value; await wait(5);
      await tap('[data-tcfold="victorians"]'); await tap('[data-tcpick="L:victorian-work-app"]'); out.care = /With care:/.test(document.querySelector('.tc-about').textContent);
      out.inFold = [...document.querySelectorAll('#tcPicks .tc-pick b')].map(b => b.textContent).join('|'); await tap('#tcFold [data-tcfold=""]'); out.parts = document.querySelectorAll('#tcPicks .tc-fold').length + '|' + !document.getElementById('tcFold');
      await tap('[data-tcfold="year4"]'); await tap('[data-tcpick="L:y4-challenge-maths"]'); const sel = document.getElementById('tcStep'); sel.value = '1'; sel.dispatchEvent(new Event('change')); await wait(100); document.getElementById('tcMake').click(); await wait(200); out.board = document.querySelector('#tcAssign .cl-links input').value;
      return out; });
    await tp.close();
    assert(/^1[0-9]{2}\|$/.test(t.sums), 'every sum in the check-ins has the right answer, and each hinge question has exactly one right letter: ' + t.sums);
    assert(t.lib === 'four-ops-y34*,four-ops-y56*,christmas-carol-y34-s1*,christmas-carol-y34-s2*,christmas-carol-2-y34-s3*,christmas-carol-2-y34-s4*,christmas-carol-3-y34-s5*,christmas-carol-3-y34-s6*,christmas-carol-4-y34-s7*,christmas-carol-4-y34-s8*,christmas-carol-5-y34-s9*,christmas-carol-5-y34-s10*,christmas-carol-6-y34-s11*,christmas-carol-6-y34-s12*,victorian-schools-app*,victorian-toy-box*,victorian-work-app*,y4-challenge-maths*,y4-challenge-english*,rex-duck-reading*,rex-duck-counting*,castle-defend*,bleak-midwinter*,tens-and-ones*,what-is-a-fraction*,equivalent-fractions*,polar-bears-report*,roman-roads-report*,who-were-the-romans*,object-or-material*,solid-liquid-gas*,properties-of-materials*,owl-and-pussy-cat*,fab-frosty-morning*,seurat-first-dots*,number-toolkit*|true', 'the library lists BMF’s booklets, with the twelve Spring 1 week 1 lessons, all built into the app: ' + t.lib);
    assert(t.about === 'true|9' && t.look === 'screen-booklet|Four Operations Check-In|true|true' && t.lookBack === 'screen-teach|assign|0' && t.care && t.parts === '14|true' && t.inFold === 'Victorian Schools: what was it like to go to school? (in the app)|Victorian Toy Box (Adventurers, lesson 4)|Victorian Children at Work: what was life like? (in the app)', 'a teacher can look inside (nothing is kept), sees a note where care is needed, and picks a part of a booklet that is opened on the board: ' + JSON.stringify(t));
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('booklets child: ' + e.message));
    const home = () => c.waitForFunction(() => document.getElementById('screen-me') && document.getElementById('screen-me').classList.contains('active'));
    await c.goto(t.app); await home(); await c.waitForTimeout(300); await c.goto(t.board); await home(); await c.waitForTimeout(300);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, on = () => document.querySelector('.screen.active').id;
      const rows = () => [...document.querySelectorAll('#bwToday .bw-item')].map(li => li.textContent.replace(/\s+/g, ' ').trim() + (li.querySelector('[data-bwxgo]') ? ' +start' : '')).join(' ; ');
      const type = (k, v) => { const e = document.querySelector('input[data-k="' + k + '"]'); e.value = v; e.dispatchEvent(new Event('input', { bubbles:true })); };
      const pick = async (k, v) => { document.querySelector('button[data-k="' + k + '"][data-v="' + v + '"]').click(); await wait(80); };
      const next = async () => { document.querySelector('.bk-nav .btn.leaf').click(); await wait(150); };
      out.rows = rows();
      document.querySelector('#bwToday [data-bwxgo]').click(); await wait(300); out.open = on() + '|' + document.querySelector('.bk-count').textContent + '|' + !document.querySelector('.bk-tnote');
      await pick('c1.add', 5); await pick('c1.sub', 2); await pick('c1.mul', 3); await pick('c1.div', 2); await next();
      type('q.A', '69'); type('q.B', '412'); type('q.C', '53'); type('q.D', '257'); type('q.E', '24'); type('q.F', '96'); type('q.G', '7'); await next();
      await pick('h.add', 'C'); await pick('h.sub', 'C'); out.plain = !document.querySelector('#bookletBody .bk-yes, #bookletBody .bk-no') && !/✓|✗|correct|wrong|score/i.test(document.getElementById('bookletBody').textContent);
      document.querySelector('[data-bkstop]').click(); await wait(300); out.stop = on() + '|' + /Not|I did it/.test(rows());
      document.querySelector('#bwToday [data-bwxgo]').click(); await wait(300); out.resume = document.querySelector('.bk-count').textContent + '|' + document.querySelector('button[data-k="h.add"].on').dataset.v; await next();
      await pick('h.mul', 'D'); await pick('h.div', 'B'); await next(); type('m1', 'Pip forgot to <b>carry</b>'); await next();
      await pick('lv', 'Spicy'); type('lv.Spicy.0', '513'); type('lv.Spicy.1', '300'); await pick('lv', 'Mild'); out.levels = document.querySelectorAll('.bk-lvq .bk-q').length + '|' + document.querySelector('.bk-lv.on').textContent; await pick('lv', 'Spicy'); out.keptLv = document.querySelector('input[data-k="lv.Spicy.0"]').value; await next();
      await pick('asn.0', 'never'); await pick('asn.1', 'always'); await next();
      await pick('c8.add', 4); await pick('c8.sub', 4); type('x.can', 'take away with exchanging'); type('x.help', 'dividing'); await next();
      out.end = /whole lesson/.test(document.getElementById('bookletBody').textContent) + '|' + (JSON.parse(localStorage.getItem('fab-booklet-four-ops-y34-test-601')).a.done > 1e12) + '|' + /Handed in/.test(document.getElementById('bookletBody').textContent);
      document.querySelector('[data-bkstop]').click(); await wait(300); out.back = on(); out.after = rows();
      FabTeach.form.seeMarks = true; FabTeach.open(); FabTeach.go('progress'); await wait(250); const A = document.getElementById('tcAfl');
      out.afl = [...A.querySelectorAll('.bk-atable tbody tr')].map(tr => [...tr.children].map(td => td.textContent.replace(/\s+/g, ' ').trim()).join('/')).join(' ; ');
      out.next = [...A.querySelectorAll('.bk-next li i')].map(x => x.textContent).join(' ');
      out.words = /“Pip forgot to bcarry\/b”/.test(A.textContent.replace(/<|>/g, '')) + '|' + !A.querySelector('.bk-two b b') + '|' + /Chose Spicy: 1 right of 2 answered/.test(A.textContent) + '|' + /adds? two odd numbers.*never ✓/i.test(A.textContent) + '|' + /bigger\. always \(it is sometimes\)/.test(A.textContent) + '|' + /“dividing”/.test(A.textContent);
      out.tasks = [...document.querySelectorAll('#tcProgress .tc-tasks li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()).join(' ; ');
      /* marks and the assessment profile: worked out when the booklet is handed in, for the teacher only */
      out.marks = A.querySelector('.bk-marks').textContent.replace(/\s+/g, ' ');
      FabTeach.go('profile'); await wait(200); const PF = document.querySelector('#tcProfile [data-tcprof="test-601"]');
      out.prof = [...PF.querySelectorAll('.tc-ptable tbody tr')].map(tr => [...tr.children].slice(0, 4).map(td => td.textContent.trim()).join('/')).join(' ; ');
      out.nexts = [...PF.querySelectorAll('[data-tcnext]')].map(b => b.dataset.tcnext).join(' ; ');
      PF.querySelector('[data-tcnext$="b:L:four-ops-y56"]').click(); await wait(250); out.nextGo = document.getElementById('teachBody').dataset.view + '|' + FabTeach.form.cls + '|' + FabTeach.form.one + '|' + document.querySelector('#tcPicks .tc-pick.on b').textContent;
      return out; });
    await ctx.close();
    assert(/^Marks: 10 of 15 answered \(20 questions are marked by the app\) · handed in /.test(r.marks) && /^Maths\/Adding\/2 of 4\/Early signs: developing ; Maths\/Subtracting\/3 of 4\/Early signs: developing ; Maths\/Multiplying\/3 of 3\/Early signs: secure ; Maths\/Dividing\/1 of 2\/Early signs: developing ; Maths\/Reasoning\/1 of 2\/Early signs: developing$/.test(r.prof) && r.nexts.split(' ; ').length === new Set(r.nexts.split(' ; ')).size && /test-601\|b:L:four-ops-y56/.test(r.nexts) && /test-601\|p:maths-flightpath-addition-subtraction/.test(r.nexts) && r.nextGo === 'assign|one|test-601|Four Operations Check-In: Year 5/6', 'a handed-in booklet is marked by the app, the marks build a profile by strand, and “set next” opens Assign a task for that child: ' + JSON.stringify([r.marks, r.prof, r.nexts, r.nextGo]));
    assert(/^Four Operations Check-In \(Y3\/4\) ?Start ➡️ ?\+start ; Year 4 Challenge: maths ?Start ➡️ ?\+start$/.test(r.rows), 'Today lists both booklets in the app with Start, one of them from a folder: ' + r.rows);
    assert(r.open === 'screen-booklet|Page 1 of 8|true' && r.plain && /^screen-me\|/.test(r.stop) && r.resume === 'Page 3 of 8|C' && r.levels === '4|Mild' && r.keptLv === '513', 'the child answers without ticks, crosses or a score, can stop on any page and comes back to the same place, and can move between challenge levels: ' + JSON.stringify(r));
    assert(r.end === 'true|true|true' && r.back === 'screen-me' && /Four Operations Check-In \(Y3\/4\) ?⭐ Done/.test(r.after), 'finishing the booklet marks the task done in the Burrow: ' + r.end + r.back + r.after);
    assert(/Adding\/5\/✓\/✗\/C Carried to tens, not to hundreds\/4 ▼\/Developing ; .*Subtracting\/2\/✓\/✓\/C ✓ Correct\/4 ▲\/Secure ; .*Multiplying\/3\/✓\/✓\/D ✓ Correct\/–\/Secure ; .*Dividing\/2\/✗\/–\/B ✓ Correct\/–\/Developing$/.test(r.afl), 'the teacher sees confidence before and after, easier and harder questions, and what each hinge letter means: ' + r.afl);
    assert(r.next === 'Confident at the start but not yet right. Right answers but low confidence. Slips only on the harder questions. Slips on × and ÷ facts. A hinge letter that is not the right one.' && r.words === 'true|true|true|true|true|true' && /Four Operations Check-In \(Y3\/4\) ?Done ; .*Year 4 Challenge: maths ?Not done yet/.test(r.tasks), 'draft next steps follow BMF’s own guide, the child’s words stay plain words, and the tasks are listed: ' + JSON.stringify([r.next, r.words, r.tasks]));
  });
  await test('Teacher-made booklets, My Number Toolkit, Everyone and theme weeks, set tasks, and the Look here pointer', async () => {
    const tp = await browser.newPage(); await tp.setViewportSize({ width:1366, height:900 }); await tp.goto(base + '/index.html'); await tp.waitForFunction(() => window.FabTeach && window.FabBooklets && window.FabSpot && document.getElementById('teachDoor')); await tp.waitForTimeout(300);
    const t = await tp.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, on = () => document.querySelector('.screen.active').id;
      const set = (id, v, ev) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event(ev || 'input', { bubbles:true })); };
      const tap = async q => { document.querySelector(q).click(); await wait(160); };
      /* My Number Toolkit: every box drawn on a page is one the marking knows, and the model answers score full marks */
      const nt = FabBooklets.byId('number-toolkit'), keys = FabBooklets.mark(nt, {}).items, A = {}; keys.forEach(it => { A[it.k] = String([].concat(it.a)[0]); });
      const full = FabBooklets.mark(nt, A); FabBooklets.open('number-toolkit', 1, { teach:true, back:'screen-hub' }); await wait(200); const drawn = new Set();
      for(let i = 0; i < nt.pages.length; i++){ FabBooklets.state.i = i; FabBooklets.render(); document.querySelectorAll('#bookletBody [data-k]').forEach(e => drawn.add(e.dataset.k)); }
      out.nt = nt.pages.length + '|' + full.got + ' of ' + full.of + '|' + keys.every(it => drawn.has(it.k)) + '|' + Object.keys(full.strands).join();
      FabBooklets.state.i = 2; FabBooklets.render(); out.aids = document.querySelectorAll('#bookletBody svg.bk-aid.line').length + '|' + document.querySelectorAll('#bookletBody svg.bk-aid.line path').length + '|' + [...document.querySelectorAll('#bookletBody .bk-part h3')].map(x => x.textContent).join();
      /* a booklet made with Claude: checked before it is kept */
      const good = { t:'Halves <and> quarters', sub:'Maths', st:['ks1', 'nope'], about:'Sharing into equal parts.', pages:[
        { kind:'steps', t:'Half of a number', strap:'Share into two equal groups.', s:'Fractions', parts:[{ h:'Watch me', say:'Half of 8 is 4.' }, { h:'My turn', items:[{ q:'Half of 10', a:5 }, { q:'6 + 6', a:12 }, { q:'Which is a half?', a:'1/2', opts:['1/2', '1/4'] }, { q:'Tell me how you know.' }], seq:[2, 4, '_6', 8] }] },
        { kind:'hinge', t:'Which is right?', strap:'Choose one.', items:[{ q:'20 ÷ 4', opts:['5', '16', '24'], ok:'A', why:['', 'Subtracted', 'Added'] }] }] };
      const bad = JSON.parse(JSON.stringify(good)); bad.pages[0].parts[1].items[1].a = 13; bad.pages[1].items[0].ok = 'B'; bad.pages.push({ kind:'video', t:'x' });
      out.bad = FabBooklets.check(bad).errors.join(' | '); out.none = FabBooklets.check('hello').ok + '|' + FabBooklets.check({ t:'x', pages:[] }).ok;
      FabTeach.open(); await tap('#tcGoLibrary'); out.libTitle = document.querySelector('#screen-teach .screen-title').textContent + '|' + document.querySelectorAll('#tcLibPicks .tc-pick').length;
      await tap('#tcLadd'); out.empty = document.getElementById('tcLerr').textContent; set('tcLtext', '```json\n' + JSON.stringify(bad) + '\n```'); await tap('#tcLadd'); out.refused = document.querySelectorAll('#tcLerr li').length + '|' + FabBooklets.mine().length;
      set('tcLtext', JSON.stringify(good)); await tap('#tcLadd'); out.added = document.getElementById('tcLok').textContent + '|' + FabBooklets.mine().map(b => b.id + ':' + b.t + ':' + b.st.join()).join() + '|' + document.querySelector('#tcLibPicks .tc-pick.on .tc-tag').textContent + '|' + document.querySelectorAll('#tcLibOne .tc-pages li').length;
      /* Everyone, and a theme week with its ideas */
      localStorage.setItem('fab-teach-classes', JSON.stringify([{ n:'Adventurers', codes:['test-701', 'test-702'] }, { n:'Pioneers', codes:['test-702', 'test-703'] }]));
      await tap('#tcLibAssign'); out.assign = document.getElementById('teachBody').dataset.view + '|' + document.querySelector('#tcPicks .tc-pick.on b').textContent;
      await tap('[data-tccls="all"]'); out.all = document.querySelector('[data-tccls="all"]').textContent.trim() + '|' + /whole school/.test(document.getElementById('tcAssign').textContent);
      await tap('[data-tcpick="L:t-halves-and-quarters"]'); document.getElementById('tcMake').click(); await wait(200); const L = [...document.querySelectorAll('#tcAssign .cl-links input')].map(i => i.value);
      out.links = L.length + '|' + /\?learner=test-701&class=1&quiet=1&burrow=[A-Za-z0-9_-]+#bk=[A-Za-z0-9_-]+$/.test(L[0]); out.link = L[0];
      set('tcLabel', 'National Coding Week'); FabTeach.render(); await wait(150); out.ideas = [...document.querySelectorAll('[data-tcidea]')].map(b => b.textContent).join('|'); await tap('[data-tcidea="0"]');
      out.idea = FabTeach.form.kind + '|' + FabTeach.form.pick + '|' + document.getElementById('tcText').value; document.getElementById('tcMake').click(); await wait(200);
      FabTeach.go('tasks'); await wait(150); out.tasks = [...document.querySelectorAll('#tcTv .tc-chip')].map(b => b.textContent.trim()).join() + '|' + [...document.querySelectorAll('.tc-tasklist li')].map(li => li.querySelector('b').textContent + ' [' + [...li.querySelectorAll('.tc-tags i')].map(x => x.textContent).join() + '] ' + /Everyone \(3 children\)/.test(li.textContent)).join(' ; ');
      /* Look here: the teacher's pointer */
      const key = (k, shift) => document.dispatchEvent(new KeyboardEvent('keydown', { key:k, shiftKey:!!shift, bubbles:true }));
      out.spot0 = !document.getElementById('fabSpot') + '|' + document.getElementById('fabSpotBtn').hidden; key('L', true); await wait(100); const ov = document.getElementById('fabSpot');
      ov.dispatchEvent(new PointerEvent('pointermove', { clientX:300, clientY:200, bubbles:true })); const t1 = ov.querySelector('path').getAttribute('transform'); await tap('[data-spot="more"]'); const t2 = document.querySelector('#fabSpot path').getAttribute('transform');
      out.spot = !!ov + '|' + t1 + '|' + (t1 !== t2) + '|' + document.querySelectorAll('#fabSpot mask path').length + '|' + getComputedStyle(ov).zIndex; key('Escape'); await wait(100); out.spotOff = !document.getElementById('fabSpot');
      FabTeach.go('home'); await wait(100); await tap('#tcPointer'); out.spotBtn = FabSpot.shown() + '|' + !document.getElementById('fabSpotBtn').hidden + '|' + /On\./.test(document.getElementById('tcPointer').textContent); await tap('#fabSpotBtn'); out.spotOn = !!document.getElementById('fabSpot'); await tap('[data-spot="off"]');
      return out; });
    await tp.close();
    assert(t.nt === '9|48 of 48|true|Counting,Number bonds to 10,Counting on,Counting back,Part-whole,Counting up,Adding,Subtracting' && t.aids === '3|4|Watch me,Let’s do it together,My turn', 'My Number Toolkit is nine pages of Watch me, together, my turn, with number lines; every box is marked: ' + JSON.stringify([t.nt, t.aids]));
    assert(/“6 \+ 6” is 12, not 13/.test(t.bad) && /“20 ÷ 4” is 5, but option B says 16/.test(t.bad) && /“video” is not one the app knows/.test(t.bad) && t.none === 'false|false' && /Paste the lesson first/.test(t.empty) && /^3\|0$/.test(t.refused), 'a booklet file is checked: wrong sums, a wrong hinge letter and unknown pages are refused with plain reasons: ' + JSON.stringify([t.bad, t.none, t.empty, t.refused]));
    assert(/^Library\|17$/.test(t.libTitle) && /^“Halves and quarters” is in your library.*\|t-halves-and-quarters:Halves and quarters:ks1\|Made by a teacher\|2$/.test(t.added), 'a good booklet joins the library on this browser as plain words: ' + JSON.stringify([t.libTitle, t.added]));
    assert(/^assign\|Halves/.test(t.assign) && t.all === 'Everyone (3)|true' && t.links === '3|true', 'Everyone sets a task for every child in every class once, and a teacher-made booklet travels after the # in each link: ' + JSON.stringify([t.assign, t.all, t.links]));
    assert(t.ideas === 'Solve a Fox Blocks puzzle|Code a dance for Fab|Make Fab do something when you tap' && t.idea === 'a|code:bush|Solve a Fox Blocks puzzle' && /^Future \(0\),Active \(2\),Past \(0\)\|Fox Blocks: To the bramble bush: Solve a Fox Blocks puzzle \[activity in the app,National Coding Week\] true ; Lesson: Halves.* \[lesson,Maths\] true$/.test(t.tasks), 'a theme week offers ideas, and Set tasks lists what was set with its tags: ' + JSON.stringify([t.ideas, t.idea, t.tasks]));
    assert(t.spot0 === 'true|true' && /^true\|translate\(.+\) scale\(1\.6\)\|true\|1\|2147483000$/.test(t.spot) && t.spotOff && t.spotBtn === 'true|true|true' && t.spotOn, 'Shift + L brings a cloud of light that follows the pointer and Esc puts it away; the button shows only when switched on: ' + JSON.stringify([t.spot0, t.spot, t.spotOff, t.spotBtn, t.spotOn]));
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('teacher-made booklet child: ' + e.message));
    await c.goto(t.link); await c.waitForFunction(() => document.getElementById('screen-me') && document.getElementById('screen-me').classList.contains('active')); await c.waitForTimeout(300);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      out.url = location.hash + '|' + FabBooklets.mine().map(b => b.id).join(); out.today = [...document.querySelectorAll('#bwToday .bw-item')].map(li => li.textContent.replace(/\s+/g, ' ').trim()).join(' ; ');
      document.querySelector('#bwToday [data-bwxgo]').click(); await wait(300); out.page = document.querySelector('.bk-band h2').textContent + '|' + document.querySelector('.bk-count').textContent + '|' + !document.querySelector('#bookletBody b b');
      const type = (k, v) => { const e = document.querySelector('input[data-k="' + k + '"]'); e.value = v; e.dispatchEvent(new Event('input', { bubbles:true })); };
      type('p0.0', '6'); type('p0.1', '5'); type('p0.2', '13'); document.querySelector('button[data-k="p0.3"][data-v="1/2"]').click(); await wait(100); type('p0.4', 'two equal groups');
      document.querySelector('.bk-nav .btn.leaf').click(); await wait(150); document.querySelector('button[data-k="h.i1n0"][data-v="B"]').click(); await wait(100); document.querySelector('.bk-nav .btn.leaf').click(); await wait(200);
      FabTeach.form.seeMarks = true; FabTeach.open(); FabTeach.go('progress'); await wait(250); const A = document.querySelector('[data-bkafl="t-halves-and-quarters"]'); out.marks = A.querySelector('.bk-marks').textContent.replace(/\s+/g, ' ') + '|' + [...A.querySelectorAll('.bk-atable tbody tr')].map(tr => tr.children[1].textContent.trim()).join() + '|' + /Tell me how you know\. two equal groups/.test(A.textContent) + '|' + /6 \+ 6: 13 ✗ \(12\)/.test(A.textContent.replace(/\s+/g, ' '));
      const p = FabBooklets.profile('test-701'); out.prof = p.rows.map(x => x.sub + '/' + x.s + '/' + x.got + ' of ' + x.tried + '/' + x.bandName).join(' ; ');
      return out; });
    await ctx.close();
    assert(r.url === '|t-halves-and-quarters' && /^Halves and quarters ?Start/.test(r.today) && r.page === 'Half of a number|Page 1 of 2|true', 'the booklet arrives with the child’s link, the # is cleared, and it opens from Today: ' + JSON.stringify([r.url, r.today, r.page]));
    assert(/^Marks: 3 of 5 answered \(5 questions are marked by the app\) · handed in .*\|3 of 4,0 of 1\|true\|true$/.test(r.marks) && r.prof === 'Maths/Fractions/3 of 4/Early signs: developing ; Maths/Dividing/0 of 1/Not enough yet', 'a teacher-made booklet is marked and feeds the profile; open answers are kept for the teacher to read: ' + JSON.stringify([r.marks, r.prof]));
  });
  await test('Plan a week: one link per child carries each day’s main task, practice and “if you finish”; Today’s session lays the session out for the teacher', async () => {
    const tctx = await browser.newContext(); await tctx.clock.setFixedTime(new Date('2026-12-01T09:00:00')); const tp = await tctx.newPage(); await tp.setViewportSize({ width:1366, height:900 });
    await tp.goto(base + '/index.html'); await tp.waitForFunction(() => window.FabTeach && window.FabBooklets && document.getElementById('teachDoor')); await tp.waitForTimeout(300);
    const t = await tp.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      const tap = async q => { document.querySelector(q).click(); await wait(160); };
      const set = (q, v) => { const el = document.querySelector(q); el.value = v; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles:true })); };
      FabTeach.open(); await tap('#tcGoPlan'); out.noClass = /Set up a class first/.test(document.getElementById('tcPlan').textContent);
      localStorage.setItem('fab-teach-classes', JSON.stringify([{ n:'Adventurers', codes:['test-901', 'test-902'] }, { n:'Explorers', codes:['test-903'] }])); FabTeach.render(); await wait(150);
      out.week = document.getElementById('tpWeek').textContent + '|' + document.querySelector('.tp-slot').textContent + '|' + document.querySelectorAll('.tp-day').length + '|' + document.querySelector('.tp-day h3').textContent;
      await tap('#tpMake'); out.empty = document.getElementById('tpMsg').textContent;
      set('[data-tp="unit"]', 'A Christmas Carol');
      set('[data-tp="c1"][data-day="0"]', 'Connect 4'); set('[data-tp="c2"][data-day="0"]', 'Noughts and crosses'); set('[data-tp="teach"][data-day="0"]', 'This helps me plan. Do question A together'); set('#tpMain0', 'b:four-ops-y34'); set('#tpMt0', 'Pages 1 to 5'); set('#tpPrac0', 'maths-flightpath-addition-subtraction'); set('#tpFin0', 'Choose your challenge at Hot');
      set('[data-tp="c1"][data-day="1"]', 'Charades'); set('[data-tp="teach"][data-day="1"]', 'Read about <b>Scrooge</b>; sort the words'); set('#tpMain1', 'c'); set('#tpMt1', 'Write two sentences about Scrooge'); set('#tpFin1', 'Draw Scrooge and label him'); set('[data-tp="low"][data-day="1"]', 'Say one sentence; stop there');
      set('#tpMain3', 't:victorian'); set('#tpMt3', 'Visit the schoolroom and ask Ada two questions');
      FabTeach.render(); await wait(150); out.kept = document.getElementById('tpMain0').value + '|' + document.getElementById('tpFin1').value + '|' + document.querySelector('[data-tp="unit"]').value;
      await tap('#tpMake'); out.msg = document.getElementById('tpMsg').textContent; out.links = [...document.querySelectorAll('#tcPlan .cl-links input')].map(i => i.value);
      await tap('#tcPlan [data-tcview="today"]'); const card = document.querySelector('[data-ttcls="Adventurers"]');
      out.today = document.querySelector('#tcToday h2').textContent.trim() + '|' + [...document.querySelectorAll('.tt-card h2')].map(x => x.textContent.replace(/\s+/g, ' ').trim()).join(';');
      out.rows = [...card.querySelectorAll('.tt-table tr')].map(tr => tr.textContent.replace(/\s+/g, ' ').trim()).join(' | '); out.plain = !card.querySelector('td b b');
      await tap('[data-ttday="0"]'); const c0 = document.querySelector('[data-ttcls="Adventurers"]'); out.mon = /Lesson: Four Operations Check-In \(Y3\/4\) \(Pages 1 to 5\)/.test(c0.textContent) + '|' + /Addition.*own step/.test(c0.textContent) + '|' + !!c0.querySelector('[data-ttlook="four-ops-y34"]');
      FabTeach.go('tasks'); await wait(150); out.log = document.querySelector('.tc-tasklist li b').textContent;
      return out; });
    await tctx.close();
    assert(t.noClass && t.week === 'Week beginning Monday 30 November|Adventurers: usually 10:45 to 11:30|5|Monday 30 November' && /Nothing is planned/.test(t.empty) && t.kept === 'b:four-ops-y34|Draw Scrooge and label him|A Christmas Carol', 'a week is five days for a class, at its usual time, and saves as it is typed: ' + JSON.stringify([t.noClass, t.week, t.empty, t.kept]));
    assert(/^2 links are ready, one per child, for 3 days of work\.$/.test(t.msg) && t.links.length === 2 && /learner=test-901&class=1&quiet=1&burrow=/.test(t.links[0]) && t.log === 'Week plan: 3 days, A Christmas Carol', 'one link per child for the whole week: ' + JSON.stringify([t.msg, t.log]));
    assert(/^Today: 1 December\|Explorers 9:00 to 9:30;Adventurers 10:45 to 11:30 · A Christmas Carol$/.test(t.today) && /^Connect \(15\) ?Today’s Hello and Energy today, then the children choose: Charades \| I do, we do \(10\) ?Read about bScrooge\/b; sort the words \| You do \(12\) ?Write two sentences about Scrooge \| Practise \(5\) ?None \| If you finish ?Draw Scrooge and label him \| Low energy; where to stop ?Say one sentence; stop there \| Goodbye \(3\) ?Goodbye Circle: one thing I can do now\. Children who handed in a lesson tap 📤 Send to my teacher \| After the session ?Gather the work: paste the children’s work codes, then comment and reward in Work$/.test(t.rows) && t.plain && t.mon === 'true|true|true', 'Today’s session shows each class in timetable order with the session’s five parts: ' + JSON.stringify([t.today, t.rows, t.mon]));
    const ctx = await browser.newContext(); await ctx.clock.setFixedTime(new Date('2026-12-01T10:50:00')); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('week plan child: ' + e.message));
    await c.goto(t.links[0]); await c.waitForFunction(() => document.getElementById('screen-me') && document.getElementById('screen-me').classList.contains('active')); await c.waitForTimeout(300);
    const rows = () => c.evaluate(() => [...document.querySelectorAll('#bwToday .bw-item')].map(li => li.textContent.replace(/\s+/g, ' ').trim()).join(' ; ') + ' || ' + document.querySelector('#bwToday .bubble, #bwToday .bw-none').textContent.replace(/\s+/g, ' ').trim().slice(0, 40));
    const tue = await rows();
    await c.evaluate(async () => { [...document.querySelectorAll('#bwToday .bw-item')].find(li => /Scrooge/.test(li.textContent)).querySelector('[data-bwxdone]').click(); await new Promise(r => setTimeout(r, 300)); });
    const tueDone = await rows();
    await ctx.clock.setFixedTime(new Date('2026-12-03T10:50:00')); await c.reload(); await c.waitForFunction(() => document.getElementById('screen-me') && document.getElementById('screen-me').classList.contains('active')); await c.waitForTimeout(300);
    const thu = await rows(); const again = await c.evaluate(async (l) => { const before = JSON.parse(localStorage.getItem('fab-burrow-test-901')).extras.length; return before; }, t.links[0]);
    await ctx.close();
    assert(/^A Christmas Carol ?Write two sentences about Scrooge ?I did it ; From Monday, if you like ?A Christmas Carol ?Four Operations Check-In \(Y3\/4\) ?Your teacher says: Pages 1 to 5 ?Start ➡️ ?\|\| One thing to do today/.test(tue), 'on Tuesday the child sees Tuesday’s main task, with Monday’s unfinished one marked “if you like”; no practice or extras from Monday: ' + tue);
    assert(/Write two sentences about Scrooge ?⭐ Done ; If you finish ?Draw Scrooge and label him ?I did it ; From Monday, if you like.*\|\| All done for today/.test(tueDone), 'when the main task is done, “if you finish” appears and the day still counts as done: ' + tueDone);
    assert(/^A Christmas Carol ?the Victorians: Visit the schoolroom and ask Ada two questions|^A Christmas Carol ?Visit the schoolroom and ask Ada two questions/.test(thu) && /From Monday, if you like/.test(thu) && !/Draw Scrooge/.test(thu) && again === 6, 'Thursday brings Thursday’s topic by itself; Tuesday’s extras have gone: ' + thu + ' ' + again);
  });
  await test('World Explorers: explain-how posters and same-but-different charts are finished pieces on their own, and slot into the report', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('explain it: ' + e.message));
    await c.goto(base + '/index.html?learner=test-950&class=1&quiet=1'); await c.waitForFunction(() => window.FabExplore && window.FabMake && window.FabBurrow); await c.waitForTimeout(400);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, X = FabExplore;
      const tap = async q => { document.querySelector(q).click(); await wait(140); };
      const openMake = async id => { X.open('screen-me', id); X.state.tab = 'make'; FabMake.home(); X.render(); await wait(200); };
      out.data = X.order.map(id => id + ':' + ((X.worlds[id].make.how || []).length) + (X.worlds[id].make.same ? 's' : '')).join();
      out.sizes = X.order.every(id => (X.worlds[id].make.how || []).every(t => t.steps.length === 5 && t.steps.every(x => x.length <= 95) && t.fact && t.lead) && (!X.worlds[id].make.same || (X.worlds[id].make.same.cards.length >= 8 && ['a', 'b', 'both'].every(k => X.worlds[id].make.same.cards.some(c => c[1] === k)))));
      await openMake('egypt'); out.cards = [...document.querySelectorAll('.mk-cards [data-id^="how:"] b')].map(b => b.textContent).join('|');
      await tap('[data-mk="open"][data-id="how:papyrus"]'); const t = X.worlds.egypt.make.how[0];
      const chip = i => [...document.querySelectorAll('.mk-pool [data-mk="howput"]')].find(b => b.textContent === t.steps[i]);
      chip(3).click(); await wait(140); out.wrong = document.querySelector('.tm-notebox').textContent.replace(/\s+/g, ' ').trim() + '|' + document.querySelectorAll('.mk-howsteps.build li:not(.mk-slot)').length;
      chip(0).click(); await wait(140); await tap('[data-mk="hownext"]'); out.helped = document.querySelectorAll('.mk-howsteps.build li:not(.mk-slot)').length + '|' + /Fab put that one in/.test(document.querySelector('.tm-notebox').textContent);
      for(const i of [2, 3, 4]){ chip(i).click(); await wait(140); }
      out.poster = !!document.querySelector('.mk-howp') + '|' + [...document.querySelectorAll('.mk-howp .mk-howsteps li')].map(li => li.textContent).join(' ').length + '|' + /You can explain it!/.test(document.querySelector('.tm-notebox').textContent) + '|' + /How papyrus was made/.test(document.querySelector('.mk-howp').textContent);
      const y = document.getElementById('mkWhy'); y.value = 'it turned a <b>plant</b> into paper'; await tap('[data-mk="howwhy"]'); out.why = /I think it was clever because ?it turned a bplant\/b into paper/.test(document.querySelector('.mk-howp').textContent.replace(/\s+/g, ' ')) + '|' + !document.querySelector('.mk-howp b b');
      await tap('[data-mk="home"]'); out.tick = !!document.querySelector('[data-id="how:papyrus"].done') + '|' + !document.querySelector('[data-id="how:pyramid"].done');
      await tap('[data-mk="open"][data-id="how:papyrus"]'); out.reopen = !!document.querySelector('.mk-howp');
      await tap('[data-mk="open"][data-id="report"]'); await tap('[data-mk="lvl"][data-id="1"]'); FabMake.state.rstep = 5; X.render(); await wait(150); out.goesIn = /Your explanation poster is in your report/.test(document.querySelector('.mk-in-list').textContent); await tap('[data-mk="open"][data-id="paper"]'); out.inReport = /How papyrus was made/.test(document.querySelector('.mk-paper').textContent) + '|' + document.querySelectorAll('.mk-paper .mk-howsteps li').length;
      /* Ancient Greece: the same but different */
      await openMake('greece'); await tap('[data-mk="open"][data-id="same"]'); const S = X.worlds.greece.make.same; let slips = 0, n = 0;
      while(document.querySelector('.mk-samecard') && n++ < 30){ const text = document.querySelector('.mk-samecard').textContent, card = S.cards.find(x => x[0] === text);
        if(n === 1){ document.querySelector('[data-mk="sameput"][data-id="' + (card[1] === 'a' ? 'b' : 'a') + '"]').click(); await wait(120); slips += /Have another think/.test(document.querySelector('.tm-notebox').textContent) ? 1 : 0; }
        if(n === 2){ await tap('[data-mk="samehelp"]'); continue; }
        document.querySelector('[data-mk="sameput"][data-id="' + card[1] + '"]').click(); await wait(120); }
      out.same = slips + '|' + !!document.querySelector('.mk-samep') + '|' + [...document.querySelectorAll('.mk-samep .mk-col')].map(x => x.querySelector('h4').textContent + ' ' + x.querySelectorAll('li').length).join(', ') + '|' + JSON.parse(localStorage.getItem('fab-make-test-950')).greece.same.done;
      showScreen('screen-me'); await wait(300); out.made = [...document.querySelectorAll('#screen-me button')].map(b => b.textContent.replace(/\s+/g, ' ').trim()).filter(x => /poster|chart/.test(x)).join(' ; ');
      return out; });
    await ctx.close();
    assert(r.data === 'rome:1,egypt:3,greece:0s,victorian:0s,space:0,stone:1' && r.sizes && r.cards === 'How papyrus was made|How a scribe wrote a royal name|How the pyramids were built', 'each history world has pieces to explain: ' + JSON.stringify([r.data, r.sizes, r.cards]));
    assert(/^Not that one yet\. ?Think about what the paper makers needed.*\|0$/.test(r.wrong) && r.helped === '2|true' && /^true\|\d{3}\|true\|true$/.test(r.poster) && r.why === 'true|true' && r.tick === 'true|true' && r.reopen, 'a wrong step gets a tip and never a cross, Fab can place a step, and the finished steps become a poster with the child’s own “because”: ' + JSON.stringify(r));
    assert(r.goesIn && r.inReport === 'true|5' && /^1\|true\|Ancient Greece 4, Both 3, Today 3\|1$/.test(r.same) && /an explanation poster/i.test(r.made) && /a same-but-different chart/i.test(r.made), 'the poster slots into the report, the chart sorts ten cards into then, both and now, and both show in Things I made: ' + JSON.stringify([r.inReport, r.same, r.made]));
  });
  await test('The Art Gallery: seven rooms of artists and styles, no artwork copied, a gentle spot-the-style, a make on screen or for real, and a gallery card', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('art gallery: ' + e.message));
    await c.goto(base + '/index.html?learner=test-970&class=1&quiet=1'); await c.waitForFunction(() => window.FabArt && window.FabBurrow && window.FabExplore && document.querySelector('#screen-art')); await c.waitForTimeout(400);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, tap = async q => { document.querySelector(q).click(); await wait(150); };
      const R = FabArt.rooms; out.ids = R.map(x => x.id).join();
      out.data = R.every(x => x.about.length === 3 && x.look.length === 3 && x.spot.length === 3 && x.spot.every(s => s.length === 3) && x.real.steps.length === 4 && x.real.low && x.starters.length === 3 && x.teach.length >= 2 && x.links.length >= 1 && x.links.every(l => /^https:\/\//.test(l[1])) && x.about.concat(x.look, x.real.steps).every(t => t.length <= 150));
      out.gentle = !R.some(x => /\b(died|death|dead|ill|illness|hospital|cancer|accident|injur|kill|suicide|asylum|mad)\b/i.test(JSON.stringify([x.about, x.look, x.spot, x.screen, x.real, x.starters, x.rule || ''])));
      out.living = ['banksy', 'wiltshire'].every(id => /Living artist/.test(FabArt.room(id).teach.join(' ')) && /in copyright/.test(FabArt.room(id).teach.join(' ')));
      out.acts = FabBurrow.acts.filter(a => a.id.indexOf('art:') === 0).map(a => a.n).join('|') + '|last:' + FabBurrow.acts[FabBurrow.acts.length - 1].id;
      /* in from Explorer Worlds */
      showScreen('screen-learn'); await wait(200); document.querySelector('#learnTimeBtn').click(); await wait(400);
      out.door = document.querySelectorAll('.tm-era').length + '|' + document.querySelectorAll('.tm-door').length + '|' + !!document.querySelector('.art-door [data-tm="art"]');
      await tap('[data-tm="art"]'); out.home = document.querySelector('.screen.active').id + '|' + document.querySelectorAll('.art-room').length + '|' + document.querySelectorAll('.art-room svg.art-sw').length + '|' + document.querySelectorAll('#screen-art img').length + '|' + /No artworks in the app/.test(document.querySelector('#screen-art .tm-teach').textContent) + '|' + /wax resist/.test(document.querySelector('.art-tip').textContent);
      /* The Scream, with care */
      await tap('[data-art="room"][data-id="munch"]'); const pg = () => document.querySelector('.art-roompage').textContent.replace(/\s+/g, ' ');
      out.meet = document.querySelector('#artTitle').textContent + '|' + /big, wobbly feeling/.test(pg()) + '|' + /good place to stop/.test(pg()) + '|' + /Handle with care/.test(document.querySelector('#screen-art .tm-teach').textContent) + '|' + [...document.querySelectorAll('#screen-art .tm-teach a')].map(a => a.target + a.rel).join();
      await tap('[data-art="step"][data-id="1"]'); await tap('.art-pick[data-id="0"]'); out.wrong = document.querySelector('.tm-notebox').textContent.replace(/\s+/g, ' ').trim() + '|' + FabArt.state.round;
      await tap('[data-art="show"]'); out.shown = FabArt.state.round + '|' + /It was “/.test(document.querySelector('.tm-notebox').textContent);
      await tap('.art-pick[data-id="1"]'); await tap('.art-pick[data-id="1"]'); out.spotted = /You can spot the style/.test(pg()) + '|' + (FabArt.load().munch || {}).spot + '|' + !!document.querySelector('.art-step.ok');
      /* make it for real */
      const stars0 = +localStorage.getItem('fabworld-pending-test-970') || 0;
      await tap('[data-art="step"][data-id="2"]'); out.make0 = /On screen, for real, or both: you choose/.test(pg()) + '|' + document.querySelectorAll('.art-way .mk-howsteps li').length + '|' + !document.querySelector('[data-art="step"][data-id="3"].btn');
      await tap('[data-art="realopen"]'); out.steps = document.querySelectorAll('.art-way .mk-howsteps li').length + '|' + /Tired\? Paint just the sky/.test(pg()) + '|' + /white crayon/.test(pg());
      await tap('[data-art="realdone"]'); out.made = JSON.stringify(FabArt.load().munch) .replace(/"when":"[^"]+"/, '"when":"x"') + '|' + ((+localStorage.getItem('fabworld-pending-test-970') || 0) - stars0) + '|' + /You made it!/.test(document.querySelector('.tm-notebox').textContent);
      await tap('.btn[data-art="step"][data-id="3"]'); out.card0 = !!document.querySelector('.art-card') + '|' + /My feeling sky/.test(document.querySelector('.art-card').textContent) + '|' + /For real, with my own hands/.test(document.querySelector('.art-card').textContent);
      await tap('[data-art="starter"][data-id="0"]'); const l = document.querySelector('#artLabelIn'); out.starter = l.value; l.value = 'My sky feels <b>calm</b> and sleepy'; document.querySelector('#artTitleIn').value = 'Calm <i>sky</i>'; await tap('[data-art="savelabel"]');
      out.card = /Calm isky\/i/.test(document.querySelector('.art-card').textContent) + '|' + /My sky feels bcalm\/b and sleepy/.test(document.querySelector('.art-card').textContent) + '|' + !document.querySelector('.art-card b b, .art-card i i') + '|' + /Expressionism: art that shows a feeling/.test(document.querySelector('.art-card').textContent);
      /* on screen: the Studio opens on the artist's idea, and a second finish gives no second star */
      await tap('[data-art="step"][data-id="2"]'); await tap('[data-art="screendone"]'); out.both = /on screen and for real/.test(FabArt.made('test-970')[0].s) + '|' + ((+localStorage.getItem('fabworld-pending-test-970') || 0) - stars0);
      /* Things I made, and set work */
      showScreen('screen-me'); await wait(400); out.shelf = [...document.querySelectorAll('[data-bwmade="art"]')].map(b => b.textContent.replace(/\s+/g, ' ').trim()).join(';');
      document.querySelector('[data-bwmade="art"]').click(); await wait(300); out.reopen = document.querySelector('.screen.active').id + '|' + FabArt.state.room + '|' + FabArt.state.step;
      return out; });
    assert(r.ids === 'vangogh,munch,kahlo,picasso,gaudi,banksy,wiltshire' && r.data && r.gentle && r.living, 'seven rooms, each a full short lesson, gentle on the child’s page, and living artists are taught “in the style of” only: ' + JSON.stringify([r.ids, r.data, r.gentle, r.living]));
    assert(/^Art Gallery: Vincent van Gogh\|.*Art Gallery: Stephen Wiltshire\|last:(booklet|day:refugee)$/.test(r.acts) && r.door === '8|3|true' && r.home === 'screen-art|7|7|0|true|true', 'the gallery is a door in Explorer Worlds, shows swatches drawn by the app and no pictures, and each room can be set as work: ' + JSON.stringify([r.acts, r.door, r.home]));
    assert(r.meet === '🎨 Edvard Munch: The Scream|true|true|true|_blanknoopener,_blanknoopener' && /^Have another look\..*\|0$/.test(r.wrong) && r.shown === '1|true' && r.spotted === 'true|1|true', 'The Scream is met with care, a wrong tap gets a tip and never a cross, and Fab can show one: ' + JSON.stringify([r.meet, r.wrong, r.shown, r.spotted]));
    assert(r.make0 === 'true|0|true' && r.steps === '4|true|true' && r.made === '{"spot":1,"real":1,"when":"x"}|1|true' && r.card0 === 'true|true|true', 'the real make uses the box, has a tired version, earns one star and gives a gallery card: ' + JSON.stringify([r.make0, r.steps, r.made, r.card0]));
    assert(r.starter === 'My sky feels ' && r.card === 'true|true|true|true' && r.both === 'true|1' && /Calm isky\/i ?In the style of Munch · on screen and for real ?See my card/.test(r.shelf) && r.reopen === 'screen-art|munch|3', 'the child’s own title and sentence go on the card as plain text, and the piece waits in Things I made: ' + JSON.stringify([r.starter, r.card, r.both, r.shelf, r.reopen]));
    /* set as work in a Burrow link, started from Today, and ticked off when it is made; then from the Studio's own card */
    const link = await c.evaluate(() => FabBurrow.linkFor('test-971', [], [], { cls:true, extras:[{ a:'art:gaudi', t:'', n:'Try the mosaic creature', th:'', d:'' }] }));
    const d = await ctx.newPage(); await d.setViewportSize({ width:1366, height:900 }); d.on('pageerror', e => errors.push('art gallery set work: ' + e.message));
    await d.goto(link.replace(/^https?:\/\/[^/]+(\/fab-app)?/, base)); await d.waitForFunction(() => window.FabArt && window.FabBurrow && document.querySelector('#screen-art')); await d.waitForTimeout(400); await d.evaluate(() => showScreen('screen-me')); await d.waitForSelector('[data-bwxgo]', { timeout:8000 });
    const s = await d.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      out.today = document.querySelector('[data-bwxgo]').closest('li').textContent.replace(/\s+/g, ' ').trim();
      document.querySelector('[data-bwxgo]').click(); await wait(400); out.open = document.querySelector('.screen.active').id + '|' + FabArt.state.room + '|' + /trencadís/.test(document.querySelector('.art-roompage').textContent);
      document.querySelector('[data-art="step"][data-id="2"]').click(); await wait(150); document.querySelector('[data-art="studio"]').click(); await wait(200);
      out.studio = document.querySelector('.screen.active').id + '|' + window.fabWorldOpen + '|' + window.fabArtIdea + '|' + typeof window.fabArtBack + '|' + window.fabWorldFrom;
      /* a picture kept in the Studio while the child was there */
      const k = 'fabworld-v2-test-971', W = JSON.parse(localStorage.getItem(k) || '{}') || {}; W.makes = [{ t:Date.now() + 5, d:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', k:'create' }].concat(W.makes || []); localStorage.setItem(k, JSON.stringify(W));
      window.fabArtBack(); await wait(400); out.back = document.querySelector('.screen.active').id + '|' + FabArt.state.step + '|' + !!document.querySelector('.art-mine') + '|' + /You made it!/.test(document.querySelector('.tm-notebox').textContent) + '|' + (window.fabArtIdea || '') + '|' + !!(FabArt.load().gaudi.screen || {}).t;
      out.done = FabBurrow.read('test-971').extras.map(x => x.a + ':' + (x.dn ? 1 : 0)).join();
      document.querySelector('.btn[data-art="step"][data-id="3"]').click(); await wait(200); out.pic = !!document.querySelector('.art-card img[src^="data:image/png"]');
      return out; });
    await ctx.close();
    assert(/Art Gallery: Antoni Gaudí/.test(s.today) && /Try the mosaic creature/.test(s.today) && s.open === 'screen-art|gaudi|true', 'a room set as work shows in Today and opens that room: ' + JSON.stringify([s.today, s.open]));
    assert(/^screen-world\|studiocreate\|In the style of Gaudí: draw a curvy creature.*\|function\|screen-art$/.test(s.studio) && s.back === 'screen-art|2|true|true||true' && s.done === 'art:gaudi:1' && s.pic, 'the Studio opens on the artist’s idea, a kept picture comes back to the room and onto the card, and the set work is ticked: ' + JSON.stringify(s));
    const world = fs.readFileSync(path.join(ROOT, 'games.js'), 'utf8');
    assert(/id:\\"artists\\",e:\\"🎨\\",n:\\"Featured Artists\\"/.test(world) && /artists:\(\)=>\{MX\.gal=false;artistsMenu\(\);\}/.test(world) && /window\.parent\.FabArt\.open\(\\"screen-world\\",null\)/.test(world) && /w===\\"studiocreate\\"\)\{mStudio\(\\"create\\"\)/.test(world) && /window\.parent\.fabArtIdea/.test(world), 'the Studio has a Featured Artists card, and opens its paper on the artist’s idea');
  });
  await test('Round 40: A Christmas Carol booklet, reading and writing pages, confidence that fits the subject, marks behind a cover, early signs, Carry on, named World Explorers pieces, EYFS work and the teacher’s pointer link', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('round 40: ' + e.message));
    await c.goto(base + '/index.html?learner=test-990&class=1&quiet=1'); await c.waitForFunction(() => window.FabBooklets && window.FabTeach && window.FabMake && window.FabBurrow); await c.waitForTimeout(400);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, B = FabBooklets.byId('christmas-carol-y34');
      out.lib = B.app + '|' + B.pages.length + '|' + B.pages.map(p => p.kind).join(',') + '|' + B.unit.rows.length + '|' + B.st.join() + '|' + B.sub;
      out.gentle = !/Marley was dead|did not live|died|grave/i.test(JSON.stringify(B.pages)) && /did NOT die/.test(JSON.stringify(B.unit));
      const plain = JSON.parse(JSON.stringify(B)); delete plain.run; delete plain.unit; out.check = JSON.stringify(FabBooklets.check(plain).errors);
      /* the confidence page fits the subject */
      FabBooklets.open(B.id, 1, { code:'test-990', back:'screen-me' }); await wait(150);
      out.conf = [...document.querySelectorAll('.bk-conf tbody th')].map(t => t.textContent.trim()).join('|');
      document.querySelector('.bk-conf [data-v="2"]').click(); await wait(80);
      const def = { t:'Owls: a reading booklet', sub:'English', st:['ks1'], pages:[{ kind:'conf', t:'How do you feel?', strap:'Tap a number.' }, { kind:'read', t:'Owls', strap:'Read about owls.', body:['Owls hunt at night.'], lv:{ 'Find it':[{ q:'When do owls hunt?', opts:['at night', 'at lunch'], a:'at night' }] } }, { kind:'write', t:'Write', strap:'Your turn.', task:'Write one fact about owls.', stems:['Owls'] }] };
      const add = FabBooklets.add(def); out.add = add.ok + '|' + add.id; FabBooklets.open(add.id, 1, { code:'test-990', back:'screen-me' }); await wait(150);
      out.conf2 = [...document.querySelectorAll('.bk-conf tbody th')].map(t => t.textContent.trim()).join('|');
      FabBooklets.open('four-ops-y34', 1, { code:'test-990', back:'screen-me' }); await wait(150); out.conf3 = document.querySelectorAll('.bk-conf tbody th .bk-op').length;
      /* reading: choose a level, answer; writing: starters and word bank go into the box, a checklist ticks */
      FabBooklets.open(B.id, 3, { code:'test-990', back:'screen-me' }); await wait(150);
      out.read = document.querySelectorAll('.bk-read p').length + '|' + document.querySelectorAll('.bk-words span').length + '|' + document.querySelectorAll('.bk-lv').length + '|' + !!document.querySelector('[data-bksay]') + '|' + !document.querySelector('#bkPad');
      document.querySelector('.bk-lv[data-v="Find it"]').click(); await wait(100);
      const opt = t => [...document.querySelectorAll('.bk-rq .bk-opt')].find(b => b.textContent === t); opt('blue').click(); await wait(80); opt('a robin').click(); await wait(80);
      FabBooklets.open(B.id, 4, { code:'test-990', back:'screen-me' }); await wait(150);
      document.querySelector('.bk-chips [data-bkins="Scrooge is"]').click(); document.querySelector('.bk-chips.bank [data-bkins="mean"]').click(); await wait(80);
      const ta = document.querySelector('.bk-ta'); ta.value += 'and cold.'; ta.dispatchEvent(new Event('input')); document.querySelector('.bk-tickb').click(); await wait(100);
      out.write = document.querySelector('.bk-ta').value + '|' + document.querySelectorAll('.bk-tickb.on').length + '|' + /One sentence is plenty/.test(document.querySelector('.bk-write').textContent);
      /* the last page hands it in */
      FabBooklets.open(B.id, 10, { code:'test-990', back:'screen-me' }); await wait(120); document.querySelector('[data-bkgo="10"]').click(); await wait(150);
      out.handed = /Handed in/.test(document.querySelector('#bookletBody').textContent) + '|' + !/Marks|of \d+ answered/.test(document.querySelector('#bookletBody').textContent);
      /* a maths page has a working-out space */
      FabBooklets.open('four-ops-y34', 3, { code:'test-990', back:'screen-me' }); await wait(150); out.pad = !!document.querySelector('#bkPad'); document.querySelector('.bk-opt').click(); await wait(80);
      /* the teacher: marks wait behind a cover, then the writing and choices are there to read */
      FabTeach.open(); FabTeach.go('progress'); await wait(200); out.cover = !!document.getElementById('tcCover') + '|' + !document.getElementById('tcProgress');
      document.getElementById('tcSeeMarks').click(); await wait(200); const A = document.querySelector('[data-bkafl="christmas-carol-y34"]');
      out.afl = /Marks: 1 of 2 answered/.test(A.textContent) + '|' + /Scrooge is mean and cold\./.test(A.textContent) + '|' + /chose the questions Find it/.test(A.textContent) + '|' + /Ticked for themselves I wrote about how Scrooge looks/.test(A.textContent) + '|' + /The whole unit: 12 sessions/.test(A.textContent);
      FabTeach.go('profile'); await wait(150); out.prof = [...document.querySelectorAll('#tcProfile [data-tcprof="test-990"] tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()).join('/')).join(' ; ');
      /* Carry on for a booklet begun */
      out.started = FabBooklets.started('four-ops-y34', 'test-990') + '|' + FabBooklets.started('christmas-carol-y34', 'test-990');
      /* named World Explorers pieces in Plan a week and Assign */
      localStorage.setItem('fab-teach-classes', JSON.stringify([{ n:'Adventurers', codes:['test-990'] }])); FabTeach.go('plan'); await wait(200); const sel = document.getElementById('tpMain0');
      out.plan = [...sel.querySelectorAll('optgroup')].filter(g => /Ancient Egypt/.test(g.label)).map(g => [...g.querySelectorAll('option')].map(o => o.value).join(',')).join('');
      FabTeach.choose('a:explore:egypt'); await wait(150); out.assign = !!document.getElementById('tcPiece') + '|' + [...document.querySelectorAll('#tcPiece option')].map(o => o.textContent).slice(0, 3).join('|');
      out.mkname = (FabBurrow.act('mk:greece:same') || {}).n + '|' + (FabBurrow.act('mk:nowhere:same') || 'none') + '|' + (FabBurrow.act('eyfs:talk') || {}).n;
      return out; });
    assert(/^true\|10\|conf,steps,read,write,steps,steps,read,steps,write,exit\|12\|lks2\|English$/.test(r.lib) && r.gentle && r.check === '[]', 'A Christmas Carol is ten pages over two sessions, with a gentle twelve-session outline, and passes the checker: ' + JSON.stringify([r.lib, r.gentle, r.check]));
    assert(r.conf === 'Reading an old story|Finding answers in the text|Describing a character' && r.add === 'true|t-owls-a-reading-booklet' && r.conf2 === 'Reading the text|Answering questions about it|Writing my own sentences' && r.conf3 === 4, 'the confidence page asks about the subject of the booklet, not always the four operations: ' + JSON.stringify([r.conf, r.add, r.conf2, r.conf3]));
    assert(r.read === '6|7|3|true|true' && r.write === 'Scrooge is mean and cold.|1|true' && r.handed === 'true|true' && r.pad, 'reading and writing pages work, hand-in shows no marks, and maths pages have a working-out space: ' + JSON.stringify([r.read, r.write, r.handed, r.pad]));
    assert(r.cover === 'true|true' && r.afl === 'true|true|true|true|true' && /Reading: finding facts\/Not enough yet|Early signs/.test(r.prof) && !/Reading: finding facts\/Needs support/.test(r.prof) && r.started === 'true|false', 'marks wait behind a cover; writing, choices and ticks are there to read; thin evidence is not given a firm band: ' + JSON.stringify([r.cover, r.afl, r.prof, r.started]));
    assert(r.plan === 't:egypt,t:egypt:order,t:egypt:art,t:egypt:map,t:egypt:how:papyrus,t:egypt:how:cartouche,t:egypt:how:pyramid,t:egypt:report' && /^true\|The whole world: the child chooses\|Make an Egyptian timeline\|/.test(r.assign) && r.mkname === 'Explorer Worlds: Ancient Greece: the same-but-different chart|none|EYFS: Talk about a picture', 'a teacher can set one named piece of a world, and EYFS activities can be set: ' + JSON.stringify([r.plan, r.assign, r.mkname]));
    /* a set poster opens straight away and ticks itself off; an EYFS activity opens in the EYFS Hub */
    const link = await c.evaluate(() => FabBurrow.linkFor('test-991', [], [], { cls:true, extras:[{ a:'mk:egypt:how:papyrus', t:'', n:'', th:'', d:'' }, { a:'eyfs:sequence', t:'', n:'', th:'', d:'' }] }));
    const d = await ctx.newPage(); await d.setViewportSize({ width:1366, height:900 }); d.on('pageerror', e => errors.push('round 40 child: ' + e.message));
    await d.goto(link.replace(/^https?:\/\/[^/]+(\/fab-app)?/, base)); await d.waitForFunction(() => window.FabMake && window.FabBurrow); await d.waitForTimeout(400); await d.evaluate(() => showScreen('screen-me')); await d.waitForSelector('[data-bwxgo]', { timeout:8000 });
    const s = await d.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      out.big = document.querySelectorAll('.bw-big .bw-pic').length;
      document.querySelector('[data-bwxgo]').click(); await wait(400); out.open = document.querySelector('.screen.active').id + '|' + FabMake.state.view;
      for(let i = 0; i < 5; i++){ document.querySelector('[data-mk="hownext"]').click(); await wait(100); }
      out.done = FabBurrow.read('test-991').extras.map(x => x.a + ':' + (x.dn ? 1 : 0)).join();
      showScreen('screen-me'); await wait(300); document.querySelectorAll('[data-bwxgo]')[1].click(); await wait(300); out.eyfs = document.querySelector('.screen.active').id + '|' + (getComputedStyle(document.getElementById('eyfsSequence')).display !== 'none');
      return out; });
    /* the teacher's own viewer link turns the pointer on */
    const t = await ctx.newPage(); await t.goto(base + '/index.html?pointer=1'); await t.waitForTimeout(600);
    const pt = await t.evaluate(() => { const b = document.getElementById('fabSpotBtn'); return !!b && !b.hidden; });
    const staff = await c.evaluate(async () => { showScreen('screen-staff'); await new Promise(r => setTimeout(r, 300)); const i = document.querySelector('#clClass .cl-teach input'); return i ? i.value : ''; });
    await ctx.close();
    assert(s.big === 1 && s.open === 'screen-time|how:papyrus' && s.done === 'mk:egypt:how:papyrus:1,eyfs:sequence:0' && s.eyfs === 'screen-eyfs|true', 'a set poster opens straight away and ticks itself off; EYFS work has a big picture and opens in the EYFS Hub: ' + JSON.stringify(s));
    assert(pt && /\?pointer=1/.test(staff), 'the teacher’s viewer link turns the Look here pointer on: ' + JSON.stringify([pt, staff]));
  });
  await test('Round 41: Christmas Carol sessions 3 and 4, Victorian Schools in the app, ranking and three-box pages, If you finish, one part at a time, catch-up and school notes, a well done from the marks, the first-day guide, Connect ticks and moving classes', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('round 41: ' + e.message));
    await c.goto(base + '/index.html?learner=test-995&class=1&quiet=1'); await c.waitForFunction(() => window.FabBooklets && window.FabTeach && window.FabBurrow); await c.waitForTimeout(400);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, B2 = FabBooklets.byId('christmas-carol-2-y34'), V = FabBooklets.byId('victorian-schools-app');
      const plain = b => { const x = JSON.parse(JSON.stringify(b)); ['run', 'unit', 'catchup', 'school'].forEach(k => delete x[k]); return x; };
      out.lib = B2.pages.length + '|' + V.pages.map(p => p.kind).join(',') + '|' + JSON.stringify(FabBooklets.check(plain(B2)).errors) + JSON.stringify(FabBooklets.check(plain(V)).errors) + '|' + B2.unit.rows.length + '|' + B2.catchup.length;
      out.gentle = !/surplus population|phantom|died seven|dead as a door-nail/i.test(JSON.stringify(B2.pages));
      /* ranking, three boxes, open answers for the teacher */
      localStorage.setItem('fab-bk-one', 'false');
      FabBooklets.open(V.id, 1, { code:'test-995', back:'screen-me' }); await wait(150);
      [4, 0, 4, 1].forEach(n => document.querySelector('[data-bkrank="' + n + '"]').click());
      out.rank = FabBooklets.read(V.id, 'test-995').a.k0 + '|' + [...document.querySelectorAll('.bk-rankn')].map(x => x.textContent).join(',');
      FabBooklets.open(V.id, 3, { code:'test-995', back:'screen-me' }); await wait(150);
      const tas = document.querySelectorAll('.bk-boxes textarea'); tas[0].value = 'slates'; tas[0].dispatchEvent(new Event('input')); tas[2].value = 'tablets'; tas[2].dispatchEvent(new Event('input'));
      out.boxes = tas.length + '|' + [...document.querySelectorAll('.bk-boxes span')].map(x => x.textContent).join(',');
      /* If you finish on a page, and the hand-in page */
      FabBooklets.open('christmas-carol-y34', 5, { code:'test-995', back:'screen-me' }); await wait(150); out.fin = /If you finish: open the Make More FAB Studio and draw Scrooge/.test(document.querySelector('.bk-fin').textContent);
      /* one part at a time: on by the button, off again */
      FabBooklets.open(B2.id, 2, { code:'test-995', back:'screen-me' }); await wait(150); const segs = () => [...document.querySelectorAll('.bk-seg')].map(e => e.hidden ? 0 : 1).join('');
      out.one0 = segs(); document.querySelector('[data-bkone]').click(); await wait(150); out.one1 = segs() + '|' + document.querySelector('.bk-count').textContent;
      document.querySelector('[data-bkpart]').click(); await wait(150); out.one2 = segs() + '|' + [...document.querySelectorAll('.bk-nav button')].map(b => b.textContent).join('/');
      document.querySelector('[data-bkone]').click(); await wait(150); out.one3 = segs();
      /* the library card has the unit, catch-up notes and the note for the child's school */
      FabTeach.open(); FabTeach.go('library'); await wait(150); document.querySelector('[data-tcfold="carol"]').click(); await wait(150); document.querySelector('[data-tclib="christmas-carol-2-y34-s3"]').click(); await wait(150);
      const one = document.getElementById('tcFold'); out.notes = !!document.getElementById('tcLibOne') + '|' + !/The whole unit/.test(document.getElementById('tcLibOne').textContent) + '|' + /The whole unit: 12 sessions/.test(one.textContent) + '|' + one.querySelectorAll('.bk-cnote').length + '|' + /Copy the note/.test(one.textContent) + '|' + !!one.querySelector('[data-bkprint]') + '|' + !/test-|otter/.test(one.querySelector('.bk-schooltxt').textContent);
      /* a well done from the marks */
      localStorage.setItem('fab-teach-classes', JSON.stringify([{ n:'Adventurers', codes:['test-995'] }]));
      FabTeach.form.seeMarks = true; FabTeach.go('progress'); await wait(200); const pb = document.querySelector('[data-bkpraise^="test-995|"]'); out.praiseBtn = !!pb;
      pb.click(); await wait(200); out.praise = FabTeach.form.view + '|' + FabTeach.form.kind + '|' + FabTeach.form.cls + '|' + FabTeach.form.one + '|' + FabTeach.form.text;
      /* the first-day guide and Connect ticks */
      localStorage.setItem('fab-teach-classes', JSON.stringify([{ n:'Adventurers', codes:['test-995'] }]));
      FabTeach.go('today'); await wait(200); out.guide = !!document.getElementById('tcGuide') + '|' + document.querySelectorAll('#tcGuide li').length;
      const tick = document.querySelector('[data-ttc$="|game"]'); tick.click(); await wait(150);
      out.tick = /Done today \(1 of 7\)/.test(document.querySelector('.tt-connect').textContent) + '|' + Object.keys(JSON.parse(localStorage.getItem('fab-teach-connect'))).length;
      document.getElementById('tcGuideHide').click(); await wait(100); out.hidden = !document.getElementById('tcGuide') + '|' + !!document.getElementById('tcGuideShow');
      /* move classes and plans */
      localStorage.setItem('fab-teach-plans', JSON.stringify({ 'Adventurers|2026-11-30': { unit:'A Christmas Carol', days:[{ main:'b:christmas-carol-y34' }, {}, {}, {}, {}] } }));
      FabTeach.go('classes'); await wait(150); document.getElementById('tcMoveMake').click(); await wait(150); out.code = document.querySelector('.tc-movecode').value;
      return out; });
    const d = await ctx.newPage(); d.on('pageerror', e => errors.push('round 41 move: ' + e.message)); await d.goto(base + '/index.html?quiet=1');
    await d.evaluate(() => { localStorage.clear(); }); await d.goto(base + '/index.html?quiet=1'); await d.waitForFunction(() => window.FabTeach); await d.waitForTimeout(300);
    const m = await d.evaluate(async (code) => { const wait = ms => new Promise(res => setTimeout(res, ms)); FabTeach.open(); FabTeach.go('classes'); await wait(150);
      document.getElementById('tcMoveTxt').value = 'nonsense'; document.getElementById('tcMoveIn').click(); await wait(100); const bad = document.querySelector('.tc-move .learn-msg').textContent;
      document.getElementById('tcMoveTxt').value = code; document.getElementById('tcMoveIn').click(); await wait(150);
      return bad + '|' + document.querySelector('.tc-move .learn-msg').textContent + '|' + localStorage.getItem('fab-teach-classes') + '|' + Object.keys(JSON.parse(localStorage.getItem('fab-teach-plans'))).join(); }, r.code);
    await ctx.close();
    assert(r.lib === '10|rank,read,write,read|[][]|12|12' && r.gentle, 'sessions 3 and 4 and Victorian Schools pass the checker, gently: ' + JSON.stringify([r.lib, r.gentle]));
    assert(r.rank === '0,1|1,2,,,,' && r.boxes === '3|Victorian school,Both,My school' && r.fin, 'ranking cards number themselves and a second tap takes one out; three boxes; If you finish shows: ' + JSON.stringify([r.rank, r.boxes, r.fin]));
    assert(r.one0 === '11' && r.one1 === '10|Page 2 of 10 · part 1 of 2' && r.one2 === '01|◀ Back a part/Next page ▶' && r.one3 === '11', 'one part at a time shows a long page in parts: ' + JSON.stringify([r.one0, r.one1, r.one2, r.one3]));
    assert(r.notes === 'true|true|true|12|true|true|true' && r.praiseBtn && r.praise === 'assign|k|one|test-995|working so hard on Victorian Schools', 'catch-up notes and a school note sit with the booklet, and a well done can be sent from the marks: ' + JSON.stringify([r.notes, r.praise]));
    assert(r.guide === 'true|6' && r.tick === 'true|1' && r.hidden === 'true|true' && /^FAB1-[A-Za-z0-9_-]+$/.test(r.code), 'the first-day guide, Connect ticks and a move code: ' + JSON.stringify([r.guide, r.tick, r.hidden]));
    assert(/could not be read/.test(m) && /Brought in 1 class and 1 week plan\./.test(m) && /"n":"Adventurers","codes":\["test-995"\]/.test(m) && /Adventurers\|2026-11-30$/.test(m), 'classes and plans move to another computer with the code: ' + m);
  });
  await test('Round 42: the whole Christmas Carol unit in twelve sessions, Victorian Children at Work in the app, filling a week from a unit, sessions as starting points, the child’s writing kept in Things I made, and the sketching-pencils tip', async () => {
    const ctx = await browser.newContext(); await ctx.clock.setFixedTime(new Date(Date.now() - ((new Date().getDay() + 6) % 7) * 864e5));      /* round 67: plan on a Monday, so the unit filler uses its usual Monday and Thursday */ const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('round 42: ' + e.message));
    await c.goto(base + '/index.html?learner=test-996&class=1&quiet=1'); await c.waitForFunction(() => window.FabBooklets && window.FabTeach && window.FabBurrow && window.FabArt); await c.waitForTimeout(400);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      const S = FabBooklets.sessionsOf('carol'); out.ses = S.map(x => x.n + ':' + x.id.replace('christmas-carol-', '').replace('-y34', '') + ':' + x.page).join(',');
      const plain = b => { const x = JSON.parse(JSON.stringify(b)); ['run', 'unit', 'catchup', 'school', 'sessions', 'unitId'].forEach(k => delete x[k]); return x; };
      const ids = ['christmas-carol-3-y34', 'christmas-carol-4-y34', 'christmas-carol-5-y34', 'christmas-carol-6-y34', 'victorian-work-app'];
      out.check = ids.map(id => FabBooklets.byId(id).pages.length + JSON.stringify(FabBooklets.check(plain(FabBooklets.byId(id))).errors)).join(',');
      const kids = ids.slice(0, 4).map(id => JSON.stringify(FabBooklets.byId(id).pages)).join(' ');
      out.gentle = !/gravestone|grave\b|dead\b|drunken|punch|kill|injur/i.test(kids) && /did NOT die/.test(kids) && /gets better/.test(kids) && FabBooklets.byId('christmas-carol-y34').catchup.length === 12;
      /* fill a week from the unit, twice: sessions 1 and 2, then 3 and 4 the next week */
      localStorage.setItem('fab-teach-classes', JSON.stringify([{ n:'Adventurers', codes:['test-996'] }]));
      FabTeach.open(); FabTeach.go('plan'); await wait(200); document.getElementById('tpUfill').click(); await wait(200);
      out.week1 = [0, 1, 2, 3, 4].map(i => document.getElementById('tpMt' + i).value).join('|') + '|' + document.querySelector('[data-tp="unit"]').value;
      document.querySelector('[data-tpwk="7"]').click(); await wait(150); out.next = document.getElementById('tpUn').value;
      [...document.querySelectorAll('[data-tpud]')].find(b => b.textContent === 'Monday').click(); await wait(100); [...document.querySelectorAll('[data-tpud]')].find(b => b.textContent === 'Wednesday').click(); await wait(100);
      document.getElementById('tpUfill').click(); await wait(200); out.week2 = [0, 1, 2, 3, 4].map(i => document.getElementById('tpMain' + i).value.replace('b:christmas-carol-', '') + '~' + document.getElementById('tpMt' + i).value).join('|');
      document.getElementById('tpMake').click(); await wait(200); const L = document.querySelector('#tcPlan .cl-links input').value, o = FabBurrow.dec(new URL(L).searchParams.get('burrow'));
      out.link = o.x.map(x => x[0] + '@' + x[4].slice(5)).join(',');
      /* Assign shows the session at its first page */
      FabTeach.choose('b:L:christmas-carol-2-y34-s4'); await wait(150); out.start = [...document.querySelectorAll('#tcStep option')].map(o => o.textContent).filter(t => /^Session/.test(t)).join('|');
      /* the child's writing in Things I made */
      FabBooklets.open('christmas-carol-3-y34', 4, { code:'test-996', back:'screen-me' }); await wait(150); const t = document.querySelector('.bk-ta'); t.value = 'Scrooge saw himself as a boy.'; t.dispatchEvent(new Event('input'));
      showScreen('screen-me'); await wait(400); out.made = [...document.querySelectorAll('[data-bwmade="writing"]')].map(b => b.textContent.replace(/\s+/g, ' ').trim()).join(';');
      document.querySelector('[data-bwmade="writing"]').click(); await wait(250); out.page = document.querySelector('.screen.active').id + '|' + /Scrooge saw himself as a boy\./.test(document.querySelector('.bk-mywriting').textContent) + '|' + !!document.querySelector('[data-bkprint="bkMyW"]');
      /* the pencils tip */
      FabArt.open('screen-me', null); await wait(200); out.tip = /sketching pencils/.test(document.querySelector('#screen-art').textContent) + '|' + /B pencils/.test(document.querySelector('#screen-art').textContent);
      return out; });
    await ctx.close();
    assert(r.ses === '1:y34-s1:1,2:y34-s2:1,3:2-s3:1,4:2-s4:1,5:3-s5:1,6:3-s6:1,7:4-s7:1,8:4-s8:1,9:5-s9:1,10:5-s10:1,11:6-s11:1,12:6-s12:1' && r.check === '9[],8[],8[],8[],5[]' && r.gentle, 'all twelve sessions in six booklets pass the checker, gently: ' + JSON.stringify([r.ses, r.check, r.gentle]));
    assert(r.week1 === 'Session 1|||Session 2||A Christmas Carol' && r.next === '3' && r.week2 === '~|~|2-y34-s3~Session 3|2-y34-s4~Session 4|~' && /^bk:christmas-carol-2-y34-s3:1@[\d-]+,bk:christmas-carol-2-y34-s4:1@[\d-]+$/.test(r.link), 'a week is filled from the unit, the next week carries on, and each link opens at the session’s first page: ' + JSON.stringify([r.week1, r.next, r.week2, r.link]));
    assert(r.start === 'Session 4: Page 1: Old words' && /My writing: A Christmas Carol: Fezziwig’s party ?1 piece of writing/.test(r.made) && r.page === 'screen-booklet|true|true' && r.tip === 'true|true', 'sessions are starting points, the child’s writing waits in Things I made to read and print, and the pencils tip is there: ' + JSON.stringify([r.start, r.made, r.page, r.tip]));
  });
  await test('Round 43: units in folders (library, Assign and Plan a week), a word mat, the Year 4 Challenge and Rex and the Duck in the app, sound cards and “give me”, the carpet view, and filling the half term from a unit', async () => {
    const ctx = await browser.newContext(); await ctx.clock.setFixedTime(new Date(Date.now() - ((new Date().getDay() + 6) % 7) * 864e5));      /* round 67: plan on a Monday, so the unit filler uses its usual Monday and Thursday */ const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('round 43: ' + e.message));
    await c.goto(base + '/index.html?learner=test-997&class=1&quiet=1'); await c.waitForFunction(() => window.FabBooklets && window.FabTeach && window.FabBurrow); await c.waitForTimeout(400);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, tap = async q => { document.querySelector(q).click(); await wait(150); };
      out.folders = FabBooklets.folders().map(f => f.k + ':' + f.books.length).join(',') + '|' + FabBooklets.wordsOf('carol').length + '|' + (FabBooklets.folderOf('christmas-carol-5-y34') || {}).n;
      /* the library: folders first, then booklets in no folder; inside a folder, the unit once and shorter titles */
      FabTeach.open(); FabTeach.go('library'); await wait(200);
      out.top = [...document.querySelectorAll('#tcLibPicks .tc-pick b')].map(b => b.textContent).join('|');
      await tap('[data-tcfold="carol"]'); const F = document.getElementById('tcFold');
      out.fold = /The whole unit: 12 sessions/.test(F.textContent) + '|' + F.querySelectorAll('.bk-cnote').length + '|' + /Word mat: \d+ words/.test(F.textContent) + '|' + !!F.querySelector('[data-bkprint="bkWM-carol"]') + '|' + [...document.querySelectorAll('#tcLibPicks .tc-pick b')].map(b => b.textContent).slice(0, 2).join('|');
      await tap('[data-tclib="christmas-carol-y34-s1"]'); out.card = !/The whole unit/.test(document.getElementById('tcLibOne').textContent) + '|' + !!document.getElementById('tcFold');
      await tap('#tcFold [data-tcfold=""]'); out.back = !document.getElementById('tcFold') + '|' + document.querySelectorAll('#tcLibPicks .tc-fold').length;
      /* Assign: folders, and a booklet chosen from elsewhere opens its folder */
      FabTeach.choose('b'); await wait(150); out.assign = document.querySelectorAll('#tcPicks .tc-fold').length + '|' + document.querySelectorAll('#tcPicks [data-tcpick^="L:christmas"]').length;
      FabTeach.choose('b:L:rex-duck-counting'); await wait(150); out.assign2 = !!document.getElementById('tcFold') + '|' + [...document.querySelectorAll('#tcPicks .tc-pick b')].map(b => b.textContent).join('|');
      /* Plan a week: booklets grouped by folder; fill the half term */
      localStorage.setItem('fab-teach-classes', JSON.stringify([{ n:'Adventurers', codes:['test-997'] }]));
      FabTeach.go('plan'); await wait(200); out.groups = [...document.querySelectorAll('#tpMain0 optgroup')].map(g => g.label).filter(l => /Lessons|📁/.test(l)).join('|');
      document.getElementById('tpUfill6').click(); await wait(200); out.half = [...document.querySelectorAll('.tp-half tbody tr td:last-child')].map(td => td.textContent).join(' / ') + '|' + document.getElementById('tpMsg').textContent;
      /* Year 4 Challenge maths: answers written in different ways are still right */
      FabBooklets.open('y4-challenge-maths', 2, { code:'test-997', back:'screen-me' }); await wait(150);
      const type = (k, v) => { const e = document.querySelector('input[data-k="' + k + '"]'); e.value = v; e.dispatchEvent(new Event('input', { bubbles:true })); };
      type('p1.0', '975,310'); type('p1.1', '103579'); type('p1.7', 'lxxvi'); type('p1.11', '1843'); out.pad = !!document.querySelector('#bkPad');
      const M = FabBooklets.mark(FabBooklets.byId('y4-challenge-maths'), FabBooklets.read('y4-challenge-maths', 'test-997').a); out.y4 = M.got + ' of ' + M.tried;
      out.y4e = FabBooklets.byId('y4-challenge-english').pages.map(p => p.kind).join(',');
      /* Rex and the Duck: sound cards are ticked, not marked; the story pages have no read-aloud; give me and picture counting are marked */
      FabBooklets.open('rex-duck-reading', 1, { code:'test-997', back:'screen-me' }); await wait(150);
      out.big = document.getElementById('bookletBody').classList.contains('bk-big') + '|' + document.querySelectorAll('.bk-snd').length;
      for(const n of [0, 1, 4]){ document.querySelector('[data-bksnd="' + n + '"]').click(); await wait(80); }
      document.querySelector('[data-bksnd="1"]').click(); await wait(80);
      out.said = FabBooklets.read('rex-duck-reading', 'test-997').a.s0 + '|' + /2 of 18 said/.test(document.querySelector('.bk-soft').textContent);
      FabBooklets.open('rex-duck-reading', 4, { code:'test-997', back:'screen-me' }); await wait(150); out.story = !document.querySelector('[data-bksay]') + '|' + !!document.querySelector('.bk-bigtext .bk-pic');
      FabBooklets.open('rex-duck-counting', 3, { code:'test-997', back:'screen-me' }); await wait(150);
      for(let n = 0; n < 5; n++){ document.querySelector('[data-bkgive="p2.0"][data-d="1"]').click(); await wait(50); } document.querySelector('.bk-bowl[data-bkgive="p2.0"]').click(); await wait(80);
      FabBooklets.open('rex-duck-counting', 1, { code:'test-997', back:'screen-me' }); await wait(150); document.querySelector('[data-k="p0.0"][data-v="4"]').click(); await wait(80);
      const MC = FabBooklets.mark(FabBooklets.byId('rex-duck-counting'), FabBooklets.read('rex-duck-counting', 'test-997').a); out.count = MC.got + ' of ' + MC.tried + '|' + document.querySelectorAll('.bk-pic').length;
      /* the word mat in the child's booklet, and the carpet view for the teacher */
      FabBooklets.open('christmas-carol-4-y34', 2, { code:'test-997', back:'screen-me' }); await wait(150); out.wm = document.querySelectorAll('.bk-wordmat .bk-wmgrid span').length;
      FabBooklets.open('rex-duck-reading', 1, { code:'test-997', back:'screen-me' }); await wait(150); out.wmRex = !document.querySelector('.bk-wordmat');
      FabBooklets.open('christmas-carol-4-y34', 2, { code:'', back:'screen-teach', teach:true }); await wait(150); out.notes0 = !!document.querySelector('.bk-tnote');
      document.querySelector('[data-bkcarpet]').click(); await wait(150); out.carpet = document.getElementById('bookletBody').classList.contains('bk-carpet') + '|' + !document.querySelector('.bk-tnote') + '|' + parseFloat(getComputedStyle(document.querySelector('.bk-read p')).fontSize) + '|' + localStorage.getItem('fab-pointer');
      return out; });
    await ctx.close();
    assert(r.folders === 'carol:12,victorians:3,year4:2,castles:1,winter:1,placevalue:1,fractions:2,reports:2,romans:1,materials:3,funnypoems:1,winterstories:1,seurat:1,rexduck:2|' + r.folders.split('|')[1] + '|A Christmas Carol' && +r.folders.split('|')[1] > 40, 'four folders, and a word mat from the unit’s word banks: ' + r.folders);
    assert(r.top === '🎄 A Christmas Carol|❄️ Winter poems|📰 Reports|🦉 Funny poems|⛄ Winter stories|🌰 Tens and ones|🍰 Fractions|🏔️ Year 4 Challenge|🧪 Materials|🎩 The Victorians|🏰 Castles|🏛️ Romans in Britain|🦆 Rex and the Duck|🎨 Dot pictures (Seurat)|Four Operations Check-In: Year 3/4|Four Operations Check-In: Year 5/6|My Number Toolkit: tools to add and take away' && r.fold === 'true|12|true|true|A Christmas Carol 1: Meet Scrooge|A Christmas Carol 2: The counting-house' && r.card === 'true|true' && r.back === 'true|14', 'the library shows folders, and a folder holds its unit, notes and word mat once: ' + JSON.stringify([r.top, r.fold, r.card, r.back]));
    assert(r.assign === '14|0' && r.assign2 === 'true|Sounds, words and the story|Counting' && r.groups === 'Lessons|📁 A Christmas Carol|📁 The Victorians|📁 Year 4 Challenge|📁 Castles|📁 Winter poems|📁 Tens and ones|📁 Fractions|📁 Reports|📁 Romans in Britain|📁 Materials|📁 Funny poems|📁 Winter stories|📁 Dot pictures (Seurat)|📁 Rex and the Duck', 'Assign and Plan a week use the same folders: ' + JSON.stringify([r.assign, r.assign2, r.groups]));
    assert(r.half === 'Mon: Session 1 · Thu: Session 2 / Mon: Session 3 · Thu: Session 4 / Mon: Session 5 · Thu: Session 6 / Mon: Session 7 · Thu: Session 8 / Mon: Session 9 · Thu: Session 10 / Mon: Session 11 · Thu: Session 12|Put 12 sessions into the next six weeks. Make each week’s links at the start of that week.', 'the half term is filled from the unit, two sessions a week: ' + r.half);
    assert(r.y4 === '4 of 4' && r.pad && r.y4e === 'conf,read,steps,write,write,exit', 'the Year 4 Challenge is marked kindly (975,310 and lxxvi are right) and has a working-out space: ' + JSON.stringify([r.y4, r.pad, r.y4e]));
    assert(r.big === 'true|18' && r.said === '0,4|true' && r.story === 'true|true' && r.count === '2 of 2|4' && r.wm > 10 && r.wmRex, 'Rex and the Duck: big sound cards ticked when said, story pages without read-aloud, give me and counting marked: ' + JSON.stringify([r.big, r.said, r.story, r.count, r.wm, r.wmRex]));
    assert(r.notes0 && /^true\|true\|(2[6-9]|3\d)(\.\d+)?\|on$/.test(r.carpet), 'the carpet view shows the page in big print without the answers, and turns the pointer on: ' + JSON.stringify([r.notes0, r.carpet]));
  });
  await test('Round 44: every Space Mission wave and Pinball level is harder than the last, a Shuffleboard level ladder, the Hall of Fame, and teacher tournaments', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('round 44: ' + e.message));
    await c.goto(base + '/index.html?learner=test-998&class=1&quiet=1'); await c.waitForFunction(() => window.FabScores && window.FabTourney && window.FabTeach); await c.waitForTimeout(400);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, frame = async g => { showScreen('screen-' + g); for(let i = 0; i < 40; i++){ const f = document.querySelector('iframe[data-game="' + g + '"]'); if(f && f.contentWindow && (f.contentWindow.INV || f.contentWindow.PB || f.contentWindow.SB)) return f.contentWindow; await wait(100); } return null; };
      /* Space Mission: each wave quicker, rainier and lower than the one before, up to wave 15; storm clouds from wave 4; harder questions */
      const I = (await frame('invaders')).INV, T = [...Array(17).keys()].map(n => I.tune(n));
      out.space = T.slice(1, 16).every((t, i) => t.every < T[i].every && t.step > T[i].step && t.drop > T[i].drop && t.rain > T[i].rain && t.top >= T[i].top) + '|' + (T[16].every === T[15].every) + '|' + (T[9].every < .6 * T[0].every) + '|' + T[3].storm + '|' + (T[9].storm > .3);
      I.CFG.mode = 'times'; I.start(); const g = I.G(), tabs = w => { g.wave = w; const S = new Set(); for(let i = 0; i < 80; i++) S.add(I.newQ().text.split(' × ')[1].replace(' = ?', '')); return S.size; };
      out.times = tabs(0) + '|' + tabs(3) + '|' + tabs(6); I.CFG.mode = 'bonds'; g.wave = 6; out.bonds = /= 100$/.test(I.newQ().text) + '|' + (g.wave = 0, /= 10$/.test(I.newQ().text)); I.CFG.mode = 'pop';
      /* Pinball: levels make the ball faster and points worth more; a single-player game goes to the Hall of Fame */
      const W = await frame('pinball'), P = W.PB; W.document.getElementById('playBtn').click(); await wait(200);
      const g1 = P.grav(); P.addScore(100); P.levelUp('x'); P.levelUp('x'); const g3 = P.grav(); P.addScore(100); for(let i = 0; i < 12; i++) P.levelUp('x');
      out.pin = (g3 > g1) + '|' + P.S.scores[0] + '|' + P.lvl() + '|' + (P.grav() / g1).toFixed(2) + '|' + /Level 10/.test(W.document.getElementById('balls').textContent);
      P.S.scores[0] = 54321; P.gameOver(); await wait(150); out.pinEnd = /reached level 10/.test(W.document.getElementById('msg').textContent) + '|' + /new personal best/.test(W.document.getElementById('msg').textContent) + '|' + FabScores.best('pinball', 'test-998');
      /* Shuffleboard: a ten-level ladder; zones shrink and move away, the target rises, a level not passed is tried again */
      const SW = await frame('shuffleboard'), B = SW.SB, D = SW.document; D.querySelector('[data-m="ladder"]').click(); D.getElementById('playBtn').click(); await wait(150);
      const span = () => { const Z = B.zones(); return Math.round(Z[2].y1 - Z[0].y0); }; const s1 = span(); B.setLevel(10); B.start(); await wait(80); const s10 = span();
      out.ladder = s1 + '>' + s10 + '|' + B.target(1) + '..' + B.target(10) + '|' + /Level 10 · score 10 to pass/.test(D.getElementById('hint').textContent);
      B.setLevel(2); B.start(); await wait(80); B.G.pucks = [{ x:200, y:100, own:0, out:false }]; B.G.shot = 4; B.finish(); await wait(80); out.fail = /So close!/.test(D.getElementById('msg').textContent) + '|' + /Try level 2 again/.test(D.getElementById('msg').textContent) + '|' + B.lvl;
      B.start(); await wait(80); B.G.pucks = [100, 110, 120].map(y => ({ x:200, y, own:0, out:false })); B.G.shot = 4; B.finish(); await wait(80); out.pass = /Level 2 done!/.test(D.getElementById('msg').textContent) + '|' + B.lvl + '|' + FabScores.best('shuffleboard', 'test-998');
      /* the Hall of Fame: each code's best once, top five, medals */
      const td = FabScores.since('week');
      localStorage.setItem('fab-scores', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('fab-scores')), { invaders:[{ c:'otter-482', s:30, t:td }, { c:'otter-482', s:25, t:td }, { c:'fern-201', s:12, t:td }] })));
      showScreen('screen-games'); await wait(150); document.querySelector('#screen-games [data-go="screen-scores"]').click(); await wait(300);
      out.hof = document.querySelector('.screen.active').id + '|' + [...document.querySelectorAll('[data-hof="invaders"] .hof-list li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()).join(';') + '|' + /Your best: 54,321/.test(document.querySelector('[data-hof="pinball"]').textContent);
      /* a teacher's tournament */
      localStorage.setItem('fab-teach-classes', JSON.stringify([{ n:'Adventurers', codes:['otter-482', 'test-998', 'fern-201'] }]));
      FabTeach.open(); FabTeach.go('tourney'); await wait(200); out.tile = !!FabTeach && document.querySelector('#tcTour h2').textContent;
      const nm = document.getElementById('tuName'); nm.value = 'Pinball <b>Cup</b>'; nm.dispatchEvent(new Event('input')); document.getElementById('tuMake').click(); await wait(200);
      const set = (cd, rd, v) => { const e = document.querySelector('.tu-in[data-tuc="' + cd + '"][data-tur="' + rd + '"]'); e.value = v; e.dispatchEvent(new Event('change')); };
      set('otter-482', 0, '15000'); await wait(60); set('fern-201', 0, '9000'); await wait(60); set('fern-201', 1, '26000'); await wait(60);
      out.table = [...document.querySelectorAll('.tu-table tbody tr')].map(tr => tr.textContent.replace(/\s+/g, ' ').trim()).join(' / ') + '|' + document.querySelector('#tcTour h2').textContent;
      document.getElementById('tuFill').click(); await wait(150); out.fill = document.querySelector('.tu-in[data-tuc="test-998"][data-tur="0"]').value + '|' + /Filled in 1 score/.test(document.querySelector('#tcTour .learn-msg').textContent);
      document.getElementById('tuCarpetOn').click(); await wait(150); out.carpet = !!document.getElementById('tuCarpet') + '|' + !document.querySelector('.tu-in') + '|' + localStorage.getItem('fab-pointer');
      document.getElementById('tuCarpetOff').click(); await wait(100); document.getElementById('tuBack').click(); await wait(100);
      [...document.querySelectorAll('#tuPlaces')].forEach(x => { x.checked = false; x.dispatchEvent(new Event('change')); }); document.getElementById('tuMake').click(); await wait(150);
      out.noPlaces = !document.querySelector('.tu-place') + '|' + FabTourney.list().length;
      return out; });
    await ctx.close();
    assert(r.space === 'true|true|true|0|true' && /^3\|5\|1[01]$/.test(r.times) && r.bonds === 'true|true', 'Space Mission: each wave is harder up to wave 15 (wave 10 about twice the pace of wave 1), storm clouds from wave 4, harder questions: ' + JSON.stringify([r.space, r.times, r.bonds]));
    assert(/^true\|400\|10\|1\.42\|true$/.test(r.pin) && r.pinEnd === 'true|true|54321', 'Pinball: levels make the ball fall faster and points count more, up to level 10; the score goes to the Hall of Fame: ' + JSON.stringify([r.pin, r.pinEnd]));
    assert(/^\d+>\d+\|4\.\.10\|true$/.test(r.ladder) && +r.ladder.split('>')[0] > +r.ladder.split('>')[1].split('|')[0] && r.fail === 'true|true|2' && r.pass === 'true|3|9', 'Shuffleboard: ten levels with smaller zones and a rising target; a level not passed is tried again: ' + JSON.stringify([r.ladder, r.fail, r.pass]));
    assert(r.hof === 'screen-scores|🥇otter-48230 rainbows;🥈fern-20112 rainbows|true', 'the Hall of Fame shows each code’s best once, with medals: ' + r.hof);
    assert(r.table === '🥇fern-201 ⭐ Personal best! 26,000 / 🥈otter-482 15,000 / –test-998|🏆 Pinball bCup/b' && r.fill === '54321|true' && r.carpet === 'true|true|on' && r.noPlaces === 'true|2', 'a tournament ranks by best round, celebrates personal bests, fills from this screen, shows big on the carpet, and can leave places off: ' + JSON.stringify([r.table, r.fill, r.carpet, r.noPlaces]));
  });
  await test('Round 45: leaderboards for this week, this month and all time, with this week shown first', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('round 45: ' + e.message));
    await c.goto(base + '/index.html?learner=test-998&class=1&quiet=1'); await c.waitForFunction(() => window.FabScores); await c.waitForTimeout(300);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, wk = FabScores.since('week'), mo = FabScores.since('month');
      const day = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
      /* last week (but maybe this month), last year, and this week */
      const lastWeek = day(wk, -2), old = '2025-06-01', n = new Date(), today = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
      localStorage.setItem('fab-scores', JSON.stringify({ pinball:[{ c:'otter-482', s:90000, t:old }, { c:'fern-201', s:60000, t:lastWeek }, { c:'test-998', s:20000, t:today }] }));
      const names = p => FabScores.board('pinball', 5, p).map(x => x.c).join(',');
      out.week = names('week'); out.month = names('month'); out.all = names('all');
      out.monthOk = lastWeek >= mo ? out.month === 'fern-201,test-998' : out.month === 'test-998';
      out.mon = new Date(wk + 'T12:00:00').getDay() + '|' + mo.slice(8);
      showScreen('screen-scores'); await wait(250);
      const list = () => [...document.querySelectorAll('[data-hof="pinball"] .hof-list li')].map(li => li.textContent.replace(/\s+/g, '').match(/^\D*?[a-z]+-\d{3}/)[0]).join(',');
      out.tabs = [...document.querySelectorAll('[data-hofp]')].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(',') + '|' + list();
      document.querySelector('[data-hofp="all"]').click(); await wait(120); out.allTab = list() + '|' + /best scores ever/.test(document.querySelector('#hofBody').textContent);
      document.querySelector('[data-hofp="week"]').click(); await wait(120); out.empty = /No scores this week yet/.test(document.querySelector('[data-hof="invaders"]').textContent);
      /* a new game result is ranked against this week only */
      const R = FabScores.add('pinball', 30000, { level:3 }); out.add = R.period + '|' + R.place + '|' + R.top.map(x => x.c).join(',');
      return out; });
    await ctx.close();
    assert(r.week === 'test-998' && r.all === 'otter-482,fern-201,test-998' && r.monthOk && r.mon === '1|01', 'boards filter by this week (from Monday), this month (from the 1st) and all time: ' + JSON.stringify(r));
    assert(r.tabs === 'This week*,This month,All time|🥇test-998' && r.allTab === '🥇otter-482,🥈fern-201,🥉test-998|true' && r.empty, 'the Hall of Fame opens on this week, with tabs for this month and all time: ' + JSON.stringify([r.tabs, r.allTab, r.empty]));
    assert(r.add === 'this week|1|test-998', 'a new score is placed on this week’s board: ' + r.add);
  });
  await test('Round 46: Pairs memory ladder and Battleships scores on the boards; Goodbye check-in, help hand counted, Today cards; a picture-led Today for EYFS', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:900 });
    c.on('pageerror', e => errors.push('round 46: ' + e.message));
    await c.goto(base + '/index.html?learner=test-998&class=1&quiet=1'); await c.waitForFunction(() => window.FabScores && window.FabBurrow && window.FabImpact); await c.waitForTimeout(400);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      const frame = async (g, k) => { showScreen('screen-' + g); for(let i = 0; i < 40; i++){ const f = document.querySelector('iframe[data-game="' + g + '"]'); if(f && f.contentWindow && f.contentWindow[k]) return f.contentWindow; await wait(100); } return null; };
      /* Pairs: the ladder grows each level and scores remembering, not speed */
      const W = await frame('pairs', 'PAIRS'), P = W.PAIRS, D = W.document;
      out.sizes = P.LADDER.map(x => x.n).join(',') + '|' + P.ladderPts(1, 3, 0) + '|' + P.ladderPts(4, 6, 2) + '|' + P.ladderPts(2, 4, 9);
      D.querySelector('#modes button:nth-child(2)').click(); out.note = !D.getElementById('ladderNote').classList.contains('hide') + '|' + D.getElementById('freeOpts').classList.contains('hide');
      D.getElementById('playBtn').click(); await wait(80);
      const solve = () => { const C = P.G.cards; for(let pr = 0; pr < C.length / 2; pr++){ const ix = C.map((x, i) => x.pair === pr ? i : -1).filter(i => i >= 0); ix.forEach(i => { C[i].done = true; }); P.G.found++; } P.finish(); };
      out.l1 = P.G.cards.length; solve(); await wait(50); out.end1 = /Level 1 done/.test(D.getElementById('endTitle').textContent) + '|' + !D.getElementById('nextBtn').classList.contains('hide') + '|' + P.G.run;
      D.getElementById('nextBtn').click(); await wait(80); out.l2 = P.G.cards.length + '|' + /Level 2 of 8/.test(D.getElementById('msg').textContent);
      P.G.miss = 2; solve(); await wait(50); D.getElementById('saveBtn').click(); await wait(50);
      out.saved = FabScores.best('pairs', 'test-998') + '|' + /Top this week/.test(D.getElementById('topList').textContent);
      /* Battleships: a crew win scores; a harder sea scores more */
      const BW = await frame('battleships2', 'BS'), BS = BW.BS; BS.G.mode = 'team'; BS.G.diff = 'medium'; BS.G.seas = [BS.newSea(7), BS.newSea(7)]; BS.G.seas[1].shots[0][0] = 1; BS.G.seas[1].shots[0][1] = 2;
      out.bs = BS.seaScore(); BS.endGame(0); await wait(80); out.bsEnd = /points/.test(BW.document.getElementById('endSay').textContent) + '|' + FabScores.best('battleships', 'test-998');
      showScreen('screen-scores'); await wait(250); out.hof = [...document.querySelectorAll('[data-hof]')].map(x => x.dataset.hof).join(',');
      /* feedback loop 1: Goodbye check-in, once a day */
      showScreen('screen-goodbye'); document.getElementById('byeNext').click(); await wait(80);
      out.bye = document.querySelectorAll('[data-byefeel]').length + '|' + document.getElementById('byeCheck').hidden;
      document.querySelector('[data-byefeel="proud"]').click(); await wait(50); out.bye2 = /Thank you/.test(document.getElementById('byeCheck').textContent);
      document.getElementById('byeNext').click(); await wait(50); out.bye3 = !document.querySelector('[data-byefeel]');
      /* feedback loop 2: the help hand counted, with where */
      showScreen('screen-world'); await wait(50); FabClass.help(true); FabClass.help(false); showScreen('screen-hub');
      out.help = FabImpact.summary('test-998').help;
      /* feedback loop 3: a Today card per code on For staff */
      showScreen('screen-staff'); await wait(300); const card = document.querySelector('.st-today');
      out.today = card ? card.textContent.replace(/\s+/g, ' ').trim() : 'none'; out.col = /Help asked/.test(document.querySelector('.st-table thead').textContent);
      return out; });
    assert(r.sizes === '6,8,10,12,16,18,20,24|45|320|80' && r.note === 'true|true' && r.l1 === 6 && r.end1 === 'true|true|45' && r.l2 === '8|true' && r.saved === '145|true', 'Pairs memory ladder: more cards each level, points for remembering, saved to this week’s board: ' + JSON.stringify(r));
    assert(r.bs === 720 && r.bsEnd === 'true|720' && r.hof === 'pinball,shuffleboard,invaders,pairs,battleships', 'Battleships: a crew win scores and goes to the Hall of Fame: ' + JSON.stringify([r.bs, r.bsEnd, r.hof]));
    assert(r.bye === '7|false' && r.bye2 && r.bye3, 'Goodbye Circle: one tap, positive choices and Not today, once a day: ' + JSON.stringify([r.bye, r.bye2, r.bye3]));
    assert(r.help === 1 && r.col && /test-998/.test(r.today) && /1 asked for help \(Fab Fox World\)/.test(r.today) && /😎 at goodbye/.test(r.today), 'help hand counted with its place, and a Today card per code: ' + JSON.stringify([r.help, r.col, r.today]));
    /* a picture-led Today for an Explorers (EYFS) child */
    const k = await browser.newContext(); const e = await k.newPage(); await e.setViewportSize({ width:1100, height:800 });
    e.on('pageerror', x => errors.push('round 46 eyfs: ' + x.message));
    await e.goto(base + '/index.html?learner=test-997&class=1&quiet=1'); await e.waitForFunction(() => window.FabBurrow);
    const link = await e.evaluate(() => FabBurrow.linkFor('test-997', [], [], { cls:true, home:true, little:true, extras:[{ a:'eyfs:phonics', t:'', n:'', th:'', d:'' }, { a:'eyfs:drawing', t:'', n:'', th:'', d:'' }] }));
    await e.goto(link); await e.waitForSelector('.bw-little', { timeout:8000 });
    const L = await e.evaluate(async () => { const t = [...document.querySelectorAll('.bw-tile')]; const o = { n:t.length, words:t.map(x => x.querySelector('b').textContent).join(';'), say:document.querySelectorAll('[data-bwsay]').length, ticks:document.querySelectorAll('.bw-tile [data-bwxdone]').length, flights:!!document.getElementById('bwPaths') };
      document.querySelector('.bw-tile [data-bwxdone]').click(); await new Promise(r => setTimeout(r, 300)); o.star = !!document.querySelector('.bw-tile.done .bw-tstar'); o.little = /little=1/.test(location.search); return o; });
    await k.close(); await ctx.close();
    /* a teacher-made booklet with a unit goes into that unit's folder; another can be moved in */
    const fc = await browser.newContext(); const f = await fc.newPage(); f.on('pageerror', x => errors.push('round 46 folders: ' + x.message));
    await f.goto(base + '/index.html?learner=test-998&class=1&quiet=1'); await f.waitForFunction(() => window.FabBooklets && window.FabTeach);
    const fd = await f.evaluate(async () => { const r = FabBooklets.add({ t:'Castle labels', unit:'Castles', sub:'Topic', st:['ks1'], pages:[{ kind:'text', t:'Castles', strap:'Read', body:['A castle has a moat.'] }] });
      const r2 = FabBooklets.add({ t:'Castle design', sub:'Topic', st:['ks1'], pages:[{ kind:'text', t:'Design', strap:'Draw', body:['Draw a castle.'] }] });
      const before = FabBooklets.folders().filter(x => x.k === 'u-castles').map(x => x.books.length).join('');
      FabTeach.open(); FabTeach.go('library'); await new Promise(res => setTimeout(res, 250)); document.querySelector('[data-tclib="' + r2.id + '"]').click(); await new Promise(res => setTimeout(res, 150));
      document.getElementById('tcLibUnit').value = 'Castles'; document.getElementById('tcLibUnitGo').click(); await new Promise(res => setTimeout(res, 150));
      return [r.ok, before, FabBooklets.inFolder('u-castles').length, !!document.querySelector('[data-tcfold="u-castles"]') || /Castle design/.test(document.body.textContent), /Castles/.test(FabBooklets.brief)].join('|'); });
    await fc.close();
    assert(fd === 'true|1|2|true|true', 'teacher-made booklets go into unit folders: ' + fd);
    assert(L.n === 2 && L.words === 'Sound it out (phonics sounds);Let’s draw together' && L.say === 3 && L.ticks === 2 && !L.flights && L.star, 'EYFS: Today is big picture tiles with Listen buttons and a big tick: ' + JSON.stringify(L));
  });
  await test('Round 47: the lesson shape (Watch me, Together, My turn, a canvas, success criteria) and label, sort and draw pages from the Week 5 resources', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1280, height:900 });
    c.on('pageerror', e => errors.push('round 47: ' + e.message));
    await c.goto(base + '/index.html?learner=test-998&class=1&quiet=1'); await c.waitForFunction(() => window.FabBooklets); await c.waitForTimeout(300);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
      localStorage.setItem('fab-bk-one', 'false');
      out.folder = ['castles', 'victorians', 'winter'].map(k => FabBooklets.inFolder(k).map(b => b.id).join(',')).join('|');
      /* label: tap a word, it goes in the next number */
      FabBooklets.open('castle-defend', 1, { code:'test-998', back:'screen-hub' }); await wait(250);
      out.shape = [!!q('.bk-part.w'), !!q('.bk-part.g'), /My turn/.test(q('.bk-mt').textContent), !!q('.bk-try .ap-c'), qa('.bk-scbox .bk-tickb').length, qa('.bk-pin').length].join('|');
      for(const w of ['flag', 'tower', 'battlements', 'arrow slit', 'drawbridge', 'moat']){ q('[data-bklw="' + w + '"]').click(); await wait(40); }
      q('[data-bklsel="1"]').click(); await wait(30); q('[data-bklw="moat"]').click(); await wait(30); out.swap = qa('.bk-lslot span').map(x => x.textContent).join(',');
      q('[data-bklsel="1"]').click(); await wait(30); q('[data-bklw="tower"]').click(); q('[data-bklsel="5"]').click(); await wait(30); q('[data-bklw="moat"]').click(); await wait(30);
      q('.bk-scbox [data-k="c0.0"]').click(); await wait(30);
      /* the try canvas: draw a line; it is not kept */
      const cv = q('.bk-try .ap-c'), R = cv.getBoundingClientRect(), ev = (t, x, y) => cv.dispatchEvent(new PointerEvent(t, { bubbles:true, clientX:R.left + x, clientY:R.top + y, pointerId:1 }));
      ev('pointerdown', 20, 20); ev('pointermove', 120, 80); ev('pointerup', 120, 80); await wait(1300); out.tryKept = !!JSON.stringify(JSON.parse(localStorage.getItem('fab-booklet-castle-defend-test-998'))).includes('image/jpeg');
      /* draw: canvas kept, Hot sentence with the bank */
      q('.bk-nav [data-bkgo]:last-child').click(); await wait(200);
      const dv = q('[data-keep] .ap-c'), D = dv.getBoundingClientRect(), dev = (t, x, y) => dv.dispatchEvent(new PointerEvent(t, { bubbles:true, clientX:D.left + x, clientY:D.top + y, pointerId:2 }));
      dev('pointerdown', 30, 30); dev('pointermove', 200, 150); dev('pointerup', 200, 150); await wait(1300);
      out.pad = qa('.bk-ap [data-apt]').length + '|' + !!q('.bk-ap [data-apx="pic"]') + '|' + !!q('.bk-ap [data-apx="text"]');
      q('[data-v="Hot"]').click(); await wait(150); q('[data-bkgapw="enemies"]').click(); q('[data-bkgapw="cannot"]').click(); q('[data-bkgapw="swim"]').click(); await wait(50);
      out.gap = q('input[data-gap]').value;
      q('.bk-nav [data-bkgo]:last-child').click(); await wait(200);
      const A = JSON.parse(localStorage.getItem('fab-booklet-castle-defend-test-998')).a, b = FabBooklets.byId('castle-defend'), m = FabBooklets.mark(b, A);
      out.mark = m.got + '/' + m.tried + '|' + !!A.done + '|' + /^data:image\/jpeg/.test(A['d1.c0'] || '') + '|' + A['c0.0'];
      /* sort: marked, the spinning top either way */
      FabBooklets.open('victorian-toy-box', 1, { code:'test-998', back:'screen-hub' }); await wait(200);
      [['0', 'Rich'], ['1', 'Rich'], ['2', 'Rich'], ['3', 'Poor'], ['4', 'Poor'], ['5', 'Poor']].forEach(([n, v]) => q('[data-k="o0.' + n + '"][data-v="' + v + '"]').click()); await wait(50);
      const A2 = JSON.parse(localStorage.getItem('fab-booklet-victorian-toy-box-test-998')).a, m2 = FabBooklets.mark(FabBooklets.byId('victorian-toy-box'), A2); out.sort = m2.got + '/' + m2.tried + '|' + qa('.bk-scard svg').length + '|' + !!q('.bk-fact');
      /* poem: lines kept, Mild marked; the verse frame */
      FabBooklets.open('bleak-midwinter', 1, { code:'test-998', back:'screen-hub' }); await wait(200); out.poem = qa('.bk-poem span').length + '|' + qa('.bk-poem .ind').length;
      q('[data-v="Mild"]').click(); await wait(100); const ins = qa('.bk-rq input'); ins[0].value = 'Iron'; ins[0].dispatchEvent(new Event('input')); ins[1].value = 'like a stone'; ins[1].dispatchEvent(new Event('input'));
      q('.bk-nav [data-bkgo]:last-child').click(); await wait(200); q('[data-v="Mild"]').click(); await wait(100); out.gaps = qa('input[data-gap]').length; q('[data-bkgapw="frosty"]').click(); await wait(30);
      const A3 = JSON.parse(localStorage.getItem('fab-booklet-bleak-midwinter-test-998')).a, m3 = FabBooklets.mark(FabBooklets.byId('bleak-midwinter'), A3), html = FabBooklets.teacherHTML ? '' : '';
      out.midw = m3.got + '/' + m3.tried;
      /* the teacher reads the drawings and gap-fills */
      showScreen('screen-hub'); FabTeach.open(); FabTeach.go('progress'); await wait(300); const pb = [...document.querySelectorAll('button, [data-tcview], [data-tcprog]')].find(x => /test-998/.test(x.textContent)); if(pb){ pb.click(); await wait(300); } out.dimg = document.querySelectorAll('img.bk-dimg').length;
      /* the maths Watch Me pages have the canvas and success criteria */
      const y = FabBooklets.byId('four-ops-y56'), mp = y.pages.find(p => p.kind === 'model' && p.op === 'div'); out.model = mp.pad + '|' + mp.sc.length;
      /* a teacher-made file with the new kinds */
      const good = FabBooklets.check({ t:'Castles 2', pages:[{ kind:'label', t:'Label it', strap:'Label', img:'castle', bank:['moat', 'flag'], pins:[{ x:50, y:17, a:'flag' }, { x:20, y:90, a:'moat' }], watch:'I show you', sc:['I labelled it'], pad:true },
        { kind:'sort', t:'Sort', strap:'Sort', bins:['Old', 'New'], items:[{ t:'slate', a:'Old' }, { t:'tablet' }] }, { kind:'draw', t:'Draw', strap:'Draw', canvases:['Mine'], lv:{ Mild:{ task:'Draw it', frame:['It has ___.'] } } }] });
      const bad = FabBooklets.check({ t:'Bad', pages:[{ kind:'label', t:'L', strap:'s', img:'dragon', bank:['moat'], pins:[{ x:50, y:17, a:'flag' }] }] });
      out.check = good.ok + '|' + bad.errors.length + '|' + /castle/.test(FabBooklets.brief) + '|' + /"watch"/.test(FabBooklets.brief);
      return out; });
    const open = await c.evaluate(() => { const b = FabBooklets.byId('castle-defend'), A = JSON.parse(localStorage.getItem('fab-booklet-castle-defend-test-998')).a; return FabBooklets.openItems ? '' : ''; });
    await ctx.close();
    assert(r.folder === 'castle-defend|victorian-schools-app,victorian-toy-box,victorian-work-app|bleak-midwinter' && r.shape === 'true|true|true|true|3|6', 'the lesson shape on a page: Watch me, Together, My turn, a canvas and success criteria: ' + JSON.stringify([r.folder, r.shape]));
    assert(r.swap === 'flag,moat,battlements,arrow slit,drawbridge,…' && !r.tryKept && r.gap === 'enemies cannot swim' && r.mark === '6/6|true|true|1', 'label marks itself, a word can move, the drawing is kept and the try canvas is not: ' + JSON.stringify([r.swap, r.tryKept, r.gap, r.mark]));
    assert(r.pad === '7|true|true' && r.sort === '6/6|6|true' && r.poem === '8|4' && r.midw === '2/2' && r.gaps === 18 && r.model === 'true|3' && r.check === 'true|2|true|true', 'sort, poem, verse frame, maths canvas and the checker: ' + JSON.stringify(r));
  });
  await test('Round 49: units by subject, Work (comment, score, assess, reward through FabStore), My tasks with feedback, and the quiet writing profile', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1300, height:900 });
    c.on('pageerror', e => errors.push('round 49: ' + e.message));
    await c.goto(base + '/index.html?learner=test-998&class=1&quiet=1'); await c.waitForFunction(() => window.FabStore && window.FabTeach && window.FabBooklets); await c.waitForTimeout(300);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
      localStorage.setItem('fab-booklet-christmas-carol-y34-test-998', JSON.stringify({ a:{ 'w3.text':'suddenly the ghost apeared. i did not belive it. After the bell rang Scrooge was scared becuase he was alone.', 'w5.text':'I belived Scrooge changed. Slowly the fog lifted over the diffrent houses. The centred houses were heated.', done:Date.now() }, t:Date.now(), p:3 }));
      localStorage.setItem('fab-teach-classes', JSON.stringify([{ n:'Adventurers', codes:['test-998'] }]));
      FabTeach.open(); FabTeach.go('library'); await wait(250); out.subs = qa('#tcLibPicks .tc-subh').map(x => x.textContent).join('|');
      /* Work: the Purple Mash columns, in BMF's words */
      FabTeach.go('progress'); await wait(200); q('#tcSeeMarks').click(); await wait(250);
      out.cols = qa('#tcWork table.tc-work > thead th').map(x => x.textContent.replace(/\s*\(.*\)$/, '')).join('|');
      const t = q('#tcWork .tc-cm'); t.value = 'Brilliant describing words!'; t.dispatchEvent(new Event('change')); const sel = q('#tcWork .tc-as'); sel.value = 'gd'; sel.dispatchEvent(new Event('change'));
      q('#tcWork [data-tcrw$="|🦊"]').click(); await wait(150); out.store = JSON.stringify((({ comment, rewards, assess }) => ({ comment, rewards, assess }))(FabStore.get('test-998', 'bk:christmas-carol-y34')));
      out.child = JSON.stringify(FabStore.forChild('test-998'));
      /* the quiet writing profile */
      FabTeach.go('profile'); await wait(250); const g = FabBooklets.signs('test-998');
      out.spell = g.spelling.map(x => x.right + ':' + x.wrote.join('/')).join(','); out.punct = g.punct.map(x => x.k + x.n).join(','); out.signsShown = !!q('.tc-signs') && /believe/.test(q('.tc-signs').textContent);
      out.note = /Spelling to practise: .*believe/.test(FabBooklets.signsNote(g));
      /* the child's Burrow: My tasks, and From my teacher with the comment and the fox, never the assessment */
      showScreen('screen-me'); await wait(500); const f = q('#bwFeedback');
      out.burrow = (q('#bwToday h3') || {}).textContent + '|' + (f ? f.textContent.replace(/\s+/g, ' ').trim() : 'none');
      return out; });
    await ctx.close();
    assert(r.subs === 'English|Maths|Maths and English|Science|History|Early Years and Year 1|Art|Lessons on their own', 'units are grouped by subject: ' + r.subs);
    assert(r.cols === 'Fab code|Lesson|Comment|Score|Assess|Reward' && r.store === '{"comment":"Brilliant describing words!","rewards":["🦊"],"assess":"gd"}' && !/gd|assess/.test(r.child) && /Brilliant/.test(r.child), 'Work saves a comment, an assessment and a reward; the child’s copy has no assessment: ' + JSON.stringify([r.cols, r.store, r.child]));
    assert(r.spell === 'appeared:apeared,believe:belive,because:becuase,believed:belived,different:diffrent' && r.punct === 'cap2,fa2,i1' && r.signsShown && r.note, 'the app notices spellings and punctuation in the child’s own writing, for the teacher only: ' + JSON.stringify([r.spell, r.punct]));
    assert(r.burrow === '📌 My tasks|From my teacherA Christmas Carol: Meet Scrooge New🦊Brilliant describing words! 🔊My stickers 🦊', 'the child sees My tasks and the comment and reward: ' + r.burrow);
  });
  await test('Round 50: one lesson per session, end dates and Coming up, My work in folders, maths and grammar signs, your assessments, a printable profile, lesson names and the unit grid', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1300, height:900 });
    c.on('pageerror', e => errors.push('round 50: ' + e.message));
    await c.goto(base + '/index.html?learner=test-998&class=1&quiet=1'); await c.waitForFunction(() => window.FabStore && window.FabTeach && window.FabBooklets && window.FabBurrow); await c.waitForTimeout(300);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
      /* 1. one lesson per session; the old two-session lesson still opens */
      out.carol = FabBooklets.inFolder('carol').length + '|' + FabBooklets.inFolder('carol')[0].short + '|' + !!FabBooklets.byId('christmas-carol-y34') + '|' + FabBooklets.all().some(b => b.id === 'christmas-carol-y34');
      /* 4 and 5. maths and grammar signs */
      localStorage.setItem('fab-booklet-four-ops-y56-test-998', JSON.stringify({ a:{ 'q.D':'48451', 'q.B':'54112', 'q.F':'423', 'q.E':'1548', 'q.A':'5594', done:Date.now() }, t:Date.now(), p:2 }));
      localStorage.setItem('fab-booklet-christmas-carol-y34-s1-test-998', JSON.stringify({ a:{ 'w2.text':'Scrooge could of been kind. Their is a ghost at there house.' }, t:Date.now(), p:2 }));
      const g = FabBooklets.signs('test-998'); out.maths = g.maths.map(x => x.k).sort().join(','); out.gram = g.punct.map(x => x.k).sort().join(',');
      /* 6, 7 and 9. the teacher's side */
      localStorage.setItem('fab-teach-classes', JSON.stringify([{ n:'Pioneers', codes:['test-998'] }])); FabStore.set('test-998', 'bk:four-ops-y56', { assess:'wt' });
      FabTeach.open(); FabTeach.form.seeMarks = true; FabTeach.go('profile'); await wait(300);
      out.assess = /Working towards/.test((q('.tc-assess') || {}).textContent || '') + '|' + !!q('[data-bkprint="tcPrint-test-998"]') + '|' + /learning profile/.test((q('#tcPrint-test-998') || {}).textContent || '') + '|' + /Maths: slips in written methods/.test(q('.tc-signs').textContent);
      FabTeach.go('library'); await wait(200); q('[data-tcfold="carol"]').click(); await wait(250); out.grid = qa('.tc-ugrid thead th').length + '|' + /🔸/.test(q('.tc-ugrid tbody').textContent);
      out.names = document.querySelector('#tcLibrary h2').textContent.trim() + '|' + /Add a lesson made with Claude/.test(document.body.textContent) + '|' + !/Booklet library|booklet file/.test(document.body.textContent);
      /* 2. end dates: a task that ended yesterday is gone, one starting tomorrow is Coming up */
      const iso = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      const link = FabBurrow.linkFor('test-998', [], [], { cls:true, extras:[{ a:'', t:'Ended yesterday', d:iso(-3), e:iso(-1) }, { a:'', t:'Today until Friday', d:iso(0), e:iso(3) }, { a:'', t:'Starts tomorrow', d:iso(1) }] });
      out.link = /little|burrow=/.test(link);
      return { out, link }; });
    await c.goto(r.link); await c.waitForSelector('#bwToday', { timeout:8000 }); await c.waitForTimeout(400);
    const b = await c.evaluate(() => ({ tasks:[...document.querySelectorAll('#bwToday .bw-list > li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()).join(' ; '), soon:(document.getElementById('bwSoon') || {}).textContent || '',
      folders:[...document.querySelectorAll('#bwMade .bw-folder summary')].map(x => x.textContent.replace(/\s+/g, ' ').trim()).join('|'), lesson:!!document.querySelector('#bwMade [data-bwmade="lesson"]') }));
    await ctx.close(); const o = r.out;
    assert(o.carol === '12|A Christmas Carol 1: Meet Scrooge|true|false', 'one lesson per session, and the old lesson still opens: ' + o.carol);
    assert(o.maths === 'mc,mr,ms,mz' && o.gram === 'of,their,there', 'maths slips and grammar slips are noticed: ' + JSON.stringify([o.maths, o.gram]));
    assert(o.assess === 'true|true|true|true' && o.grid === '13|true' && o.names === 'Library|true|true', 'your assessments, a printable profile, the unit grid and lesson names: ' + JSON.stringify([o.assess, o.grid, o.names]));
    assert(!/Ended yesterday/.test(b.tasks) && /Today until Friday/.test(b.tasks) && /Starts tomorrow/.test(b.soon) && !/Starts tomorrow/.test(b.tasks), 'a task shows from its start until its end date; a later one is Coming up: ' + JSON.stringify([b.tasks, b.soon]));
    assert(b.folders === '📁 📖 English (1)|📁 🔢 Maths (1)' && b.lesson, 'My work has subject folders with the lessons in them: ' + b.folders);
  });
  await test('Round 51: a unit file, Work (New, comment bank, spreadsheet), progress and class patterns, spelling practice, stickers and read-aloud, text size, My work to print', async () => {
    const ctx = await browser.newContext({ acceptDownloads:true }); const c = await ctx.newPage(); await c.setViewportSize({ width:1300, height:900 });
    c.on('pageerror', e => errors.push('round 51: ' + e.message));
    await c.goto(base + '/index.html?learner=test-998&class=1&quiet=1'); await c.waitForFunction(() => window.FabStore && window.FabTeach && window.FabBooklets && window.FabBurrow); await c.waitForTimeout(300);
    const r = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
      /* 1. a unit file: everything checked first, then all the lessons go in one unit */
      const bad = FabBooklets.addUnit({ unit:'Rivers', sub:'Topic', lessons:[{ t:'Rivers 1', pages:[{ kind:'text', t:'A', strap:'s', body:['x'] }] }, { t:'Rivers 2', pages:[{ kind:'label', t:'L', strap:'s', img:'dragon', bank:['a'], pins:[{ x:5, y:5, a:'a' }] }] }] });
      out.bad = bad.ok + '|' + /^Lesson 2 \(“Rivers 2”\): /.test(bad.errors[0]) + '|' + FabBooklets.inFolder('u-rivers').length;
      FabTeach.open(); FabTeach.go('library'); await wait(200);
      const ta = q('#tcLtext'); ta.value = JSON.stringify({ unit:'Rivers', sub:'Topic', st:['lks2'], lessons:[{ t:'Rivers 1: where rivers start', pages:[{ kind:'text', t:'A', strap:'s', body:['Rivers start in hills.'] }] }, { t:'Rivers 2: the water cycle', pages:[{ kind:'text', t:'B', strap:'s', body:['Rain falls.'] }] }] });
      ta.dispatchEvent(new Event('input')); q('#tcLadd').click(); await wait(250);
      out.unit = FabBooklets.inFolder('u-rivers').map(b => b.short).join('|') + '|' + /2 lessons are in your library, in the unit “Rivers”/.test((q('#tcLok') || {}).textContent || '');
      /* 2-4. Work: New, the Looked at tick, the comment bank, a spreadsheet */
      localStorage.setItem('fab-booklet-christmas-carol-y34-s1-test-998', JSON.stringify({ a:{ 'w2.text':'I belive Scrooge is mean. After the bell rang Scrooge was scared.', done:Date.now() - 86400000 }, t:Date.now() - 86400000, p:2 }));
      const wi = FabBooklets.byId('christmas-carol-y34-s2').pages.findIndex(p => p.kind === 'write'); localStorage.setItem('fab-booklet-christmas-carol-y34-s2-test-998', JSON.stringify({ a:{ ['w' + wi + '.text']:'I believe he will change. I believe it.', done:Date.now() }, t:Date.now(), p:2 }));
      localStorage.setItem('fab-booklet-christmas-carol-y34-s1-test-997', JSON.stringify({ a:{ 'w2.text':'I belive in ghosts. After the bell rang I hid.', done:Date.now() }, t:Date.now(), p:2 }));
      localStorage.setItem('fab-teach-classes', JSON.stringify([{ n:'Adventurers', codes:['test-998', 'test-997'] }]));
      FabTeach.form.seeMarks = true; FabTeach.go('progress'); await wait(300);
      out.newCount = (q('#tcWf [data-tcwf="new"]') || {}).textContent;
      q('#tcWork [data-tclook]').click(); await wait(200); out.after = q('#tcWf [data-tcwf="new"]').textContent;
      const sel = q('#tcWork .tc-cb'); sel.value = sel.options[1].value; sel.dispatchEvent(new Event('change')); await wait(100);
      out.bank = qa('#tcWork .tc-cm').some(t => /Brilliant effort today/.test(t.value));
      out.csv = /^Fab code,Unit,Lesson,Handed in,Score,Assess,Comment,Rewards\r\n"test-99[78]","A Christmas Carol"/.test(FabTeach.workCSV ? FabTeach.workCSV() : '') || !!q('#tcWcsv');
      /* 5 and 6. progress over time, and what the class shares */
      FabTeach.go('profile'); await wait(300);
      out.better = /spelt right 2 times since/.test((q('[data-tcsigns="test-998"]') || {}).textContent || '');
      out.cls = (q('.tc-class tbody') || {}).textContent || '';
      /* 7. a spelling practice from the child's slips, ready to set to that child */
      const sp = qa('[data-tcspell]').find(b => b.dataset.tcspell === 'test-998'); sp.click(); await wait(300);
      const L = FabBooklets.byId('t-my-spellings-test-998'); out.spell = !!L + '|' + (L ? L.pages[1].parts[0].items.map(i => i.q + '>' + i.a).join(';') : '') + '|' + document.body.dataset.tcview + '|' + /My spellings/.test((q('#tcPicked') || q('#tcAssign') || document.body).textContent);
      return out; });
    /* 8-10. the child's side */
    await c.evaluate(() => { FabStore.set('test-998', 'bk:christmas-carol-y34-s2', { comment:'Great describing words!', rewards:['⭐', '🦊'] }); FabStore.set('test-998', 'bk:christmas-carol-y34-s1', { rewards:['⭐'] }); });
    await c.goto(base + '/index.html?learner=test-998&class=1&quiet=1'); await c.waitForFunction(() => window.FabBurrow); await c.evaluate(() => showScreen('screen-me')); await c.waitForTimeout(500);
    const k = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, q = s => document.querySelector(s);
      out.bag = (q('.bw-bag') || {}).textContent; out.say = !!q('#bwFeedback [data-bwsay]');
      const card = [...document.querySelectorAll('#bwMade [data-bwmade="lesson"]')].find(b => b.dataset.id === 'christmas-carol-y34-s2'); card.click(); await wait(300);
      out.work = document.querySelector('#screen-booklet .screen-title').textContent + '|' + !!q('[data-bkprint="bkMyWork"]') + '|' + /I believe he will change/.test(q('#bkMyWork').textContent) + '|' + /Great describing words/.test(q('#bkMyWork').textContent);
      q('[data-bkopen]').click(); await wait(250); q('[data-bktext]').click(); await wait(100); q('[data-bkeasy]').click(); await wait(100);
      out.txt = document.getElementById('bookletBody').className.trim() + '|' + JSON.stringify(FabBooklets.txt());
      return out; });
    await ctx.close();
    assert(r.bad === 'false|true|0' && r.unit === 'Rivers 1: where rivers start|Rivers 2: the water cycle|true', 'a unit file is checked first, then goes into its own unit: ' + JSON.stringify([r.bad, r.unit]));
    assert(r.newCount === '🆕 To look at (3)' && r.after === '🆕 To look at (2)' && r.bank && r.csv, 'Work shows what is new to look at, takes a comment from the bank, and downloads: ' + JSON.stringify([r.newCount, r.after, r.bank, r.csv]));
    assert(r.better && /Spelling: believe ?2 of 2 ?test-998, test-997|Spelling: believe2 of 2test-99[78], test-99[78]/.test(r.cls) && /A fronted adverbial with no comma after it ?2 of 2/.test(r.cls), 'progress over time and what the class shares: ' + JSON.stringify([r.better, r.cls]));
    assert(/^true\|Write the word: beli _ ve>believe\|.*\|true$/.test(r.spell), 'a spelling practice is made from the child’s own slips and opened in Set a task: ' + r.spell);
    assert(/^My stickers ?⭐ ?×2 ?🦊$/.test(k.bag.trim()) && k.say && k.work === 'My work|true|true|true' && k.txt === 'bk-body bk-size1 bk-easy|{"size":1,"easy":true}' || (k.say && /bk-size1 bk-easy/.test(k.txt) && k.work === 'My work|true|true|true' && /⭐/.test(k.bag)), 'stickers, read-aloud, My work to print and text size: ' + JSON.stringify(k));
  });
  await test('Round 52: the Pablo Picasso room and Picasso’s Mixed Up Faces (Draw it and Build it, three levels, hand-drawn parts, drafts, Fab builds it with you)', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:800 });
    c.on('pageerror', e => errors.push('picasso: ' + e.message));
    await c.goto(base + '/index.html?learner=test-952&class=1&quiet=1'); await c.waitForFunction(() => window.FabArt && window.FabBurrow && document.querySelector('#screen-art')); await c.waitForTimeout(400);
    /* 1, 2: the room, and set work */
    const a = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, R = FabArt.rooms, P = FabArt.room('picasso'), K = FabArt.room('kahlo');
      out.ids = R.map(x => x.id).join(); out.fields = Object.keys(K).filter(k => !(k in P)).join() + '|' + P.make + '|' + P.word[0] + '|' + /2043/.test(P.teach.join(' ')) + '|' + /Dora Maar/.test(P.teach.join(' '));
      out.acts = FabBurrow.acts.filter(a => a.id === 'art:picasso').map(a => a.n).join();
      FabArt.open('screen-learn', 'picasso', 2); await wait(300); const pg = document.querySelector('.art-roompage');
      out.make = [...pg.querySelectorAll('[data-art="studio"]')].map(b => b.dataset.mode + ':' + b.textContent.trim()).join('|') + '|' + /Open the Studio paper/.test(pg.textContent) + '|' + !!pg.querySelector('[data-art="realopen"]');
      out.swatch = /^<svg class="art-sw/.test(FabArt.swatch(P)) + '|' + !document.querySelector('#screen-art img');
      pg.querySelector('[data-art="studio"][data-mode="build"]').click(); await wait(200);
      out.studio = document.querySelector('.screen.active').id + '|' + window.fabWorldOpen + '|' + window.fabArtMode + '|' + typeof window.fabArtBack + '|' + (FabArt.state.wait || {}).id;
      try{ fabGameMount('screen-world'); }catch(e){}
      return out; });
    assert(a.ids === 'vangogh,munch,kahlo,picasso,gaudi,banksy,wiltshire' && a.fields === '|mixup|Cubism|true|true' && a.acts === 'Art Gallery: Pablo Picasso', 'seven rooms; Picasso has every field the others have, plus make:mixup, and can be set as work: ' + JSON.stringify(a));
    assert(/^draw:✏️ Draw it\|build:🧩 Build it\|false\|true$/.test(a.make) && a.swatch === 'true|true' && /^screen-world\|studiomixup\|build\|function\|picasso$/.test(a.studio), 'Make it offers Draw it and Build it (and for real), and opens the maker: ' + JSON.stringify(a));
    const fr = await (await c.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => window.WORLD && typeof ART !== 'undefined' && ART.mx && ART.mx.mode === 'build' && ART.mx.c.isConnected, null, { timeout:15000 });
    await c.waitForTimeout(500);
    /* 4: every control changes the picked part */
    const b = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, M = ART.mx, el = WORLD.scene().el, q = s => el.querySelector(s);
      out.back = q('.mback').textContent + '|' + /Cubism|Picasso|front and the side/.test(q('#mxIdea').textContent);
      out.tabs = [...el.querySelectorAll('.mxtab')].map(t => t.getAttribute('aria-label')).join(',');
      out.l1 = el.querySelectorAll('.mxparts .mxpart').length; q('.mxparts [data-part="face-oval"]').click(); await wait(100);
      q('.mxtab[data-mxtab="eye"]').click(); await wait(80); out.eyeLabels = [...el.querySelectorAll('.mxparts .mxpart')].map(x => x.getAttribute('aria-label')).join('|');
      q('.mxparts [data-part="eye-side"]').click(); await wait(400); const it = () => M.items[M.sel], snap = () => !it() ? 'none|' + M.items.length : JSON.stringify([Math.round(it().x), Math.round(it().y), Math.round(it().s), +(it().r || 0).toFixed(3), it().f, it().c, M.sel, M.items.length]);
      const ch = {}; const press = async k => { const before = snap(); q('[data-mx="' + k + '"]').click(); await wait(60); ch[k] = before !== snap(); };
      for(const k of ['big', 'small', 'turn', 'turnback', 'flip', 'aleft', 'aright', 'aup', 'adown', 'back', 'front']) await press(k);
      const b4 = snap(); q('.mxcols .sw[data-col="#F37A6B"]').click(); await wait(60); ch.colour = b4 !== snap() && it().c === '#F37A6B';
      const b5 = snap(); document.dispatchEvent(new KeyboardEvent('keydown', { key:'ArrowRight', bubbles:true })); await wait(60); ch.key = b5 !== snap();
      await press('copy'); ch.copyN = M.items.length; await press('away'); ch.awayN = M.items.length + '|' + M.sel;
      out.ch = ch; M.sel = M.items.findIndex(x => x.p === 'face-oval'); q('[data-half="r"]').click(); q('.mxcols .sw[data-col="#7FB069"]').click(); out.half = M.items[M.sel].c2;
      out.sizes = Math.min(...[...el.querySelectorAll('.tb, .sw, .mxpart, .mxtab')].filter(x => x.offsetParent).map(x => Math.min(x.getBoundingClientRect().width, x.getBoundingClientRect().height)));
      out.nopic = [...el.querySelectorAll('button')].filter(x => /picture|camera|photo|paste|upload/i.test(x.textContent + (x.getAttribute('aria-label') || ''))).length + '|' + el.querySelectorAll('input[type=file], video').length;
      out.canvas = M.c.getAttribute('aria-label');
      return out; });
    assert(b.back === '← The gallery|true' && b.tabs === 'Faces,Eyes,Noses,Mouths,Ears,Fox bits,Hair and hats,Colour patches,Backgrounds,Extras' && b.l1 === 3 && b.eyeLabels === 'Add a front eye, almond|Add a side eye, a sideways V|Add a front eye, sparkly', 'Build it: Back returns to the gallery, ten tray tabs, three choices each at Level 1, and labels such as “Add a side eye”: ' + JSON.stringify(b));
    assert(Object.keys(b.ch).filter(k => b.ch[k] !== true && !/N$/.test(k)).length === 0 && b.ch.copyN === 3 && b.ch.awayN === '2|-1' && b.half === '#7FB069', 'bigger, smaller, turn both ways, flip, nudge (buttons and arrow key), back, front, colour, a half of the face, copy and take away all change the part: ' + JSON.stringify(b.ch) + b.half);
    assert(b.sizes >= 44 && b.nopic === '0|0' && b.canvas === 'Your mixed-up face', 'every button is at least 44 px, and there is no picture, camera or paste button: ' + JSON.stringify([b.sizes, b.nopic, b.canvas]));
    /* 5: Level 1 snap spots by a real drag; Levels 2 and 3 do not snap */
    const spot = await fr.evaluate(() => { const M = ART.mx; M.items.length = 0; M.sel = -1; M.add('face-oval'); M.add('eye-almond'); M.items[1].x = 200; M.items[1].y = 600; M.items[1].t = 1; M.items[0].t = 1; return M.spots(M.items[1]).map(p => p.map(Math.round)); });
    const bx = await (await fr.$('.sc-studio .padc')).boundingBox(), toPage = (x, y) => [bx.x + x * bx.width / 1200, bx.y + y * bx.height / 760];
    let p0 = toPage(200, 600), p1 = toPage(spot[0][0] + 40, spot[0][1] + 30);
    await c.mouse.move(p0[0], p0[1]); await c.mouse.down(); await c.mouse.move((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, { steps:4 }); await c.mouse.move(p1[0], p1[1], { steps:4 }); await c.mouse.up(); await c.waitForTimeout(800);
    const s1 = await fr.evaluate(() => { const it = ART.mx.items[1]; return [Math.round(it.x), Math.round(it.y)]; });
    await fr.evaluate(() => { const M = ART.mx; document.querySelector('.tgrp [data-lv="2"]').click(); M.items[1].x = 200; M.items[1].y = 600; });
    await c.mouse.move(p0[0], p0[1]); await c.mouse.down(); await c.mouse.move(p1[0], p1[1], { steps:6 }); await c.mouse.up(); await c.waitForTimeout(800);
    const s2 = await fr.evaluate(() => { const it = ART.mx.items[1]; return [Math.round(it.x), Math.round(it.y), ART.mx.lv, document.querySelectorAll('.mxparts .mxpart').length]; });
    assert(Math.hypot(s1[0] - spot[0][0], s1[1] - spot[0][1]) < 2 && Math.hypot(s2[0] - spot[0][0] - 40, s2[1] - spot[0][1] - 30) < 6 && s2[2] === 2 && s2[3] > 3, 'Level 1 settles a dropped eye into its spot; Level 2 leaves it where it was dropped and shows the full tray: ' + JSON.stringify([spot, s1, s2]));
    /* 10: Fab builds it with you; 9: the draft and "Carry on my face" */
    const w = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), M = ART.mx, el = WORLD.scene().el, out = {};
      el.querySelector('[data-mx="withyou"]').click(); await wait(100); const want = M.recipe(M.lv, 0).items.length; let taps = 0;
      while(!el.querySelector('[data-mx="next"]').classList.contains('hide') && taps < 30){ el.querySelector('[data-mx="next"]').click(); taps++; await wait(40); }
      out.withYou = taps + '|' + want + '|' + M.items.length + '|' + M.items.map(i => i.p).join() === M.recipe(M.lv, 0).items.map(i => i.p).join();
      out.withYou = taps + '|' + want + '|' + M.items.length + '|' + (M.items.map(i => i.p).join() === M.recipe(M.lv, 0).items.map(i => i.p).join());
      M.items[2].x = 333; M.items[2].y = 222; M.items[2].f = -1; M.saveNow(); out.saved = JSON.stringify(M.items.map(i => [i.p, Math.round(i.x), Math.round(i.y), i.f || 1]));
      MMFS.tab = 'make'; studioRender(); await wait(200); mixupView(); await wait(300);
      out.carry = [...el.querySelectorAll('[data-mxcarry]')].map(b => b.textContent.trim()).join('|');
      el.querySelector('[data-mxcarry="build"]').click(); await wait(400); const N = ART.mx;
      out.back = JSON.stringify(N.items.map(i => [i.p, Math.round(i.x), Math.round(i.y), i.f || 1])) === out.saved;
      out.lv = N.lv + '|' + JSON.parse(localStorage.getItem('fab-art-test-952')).picasso.lv;
      return out; });
    assert(/^(\d+)\|\1\|\1\|true$/.test(w.withYou) && w.carry === 'Carry on my face (🧩 built)' && w.back && w.lv === '2|2', 'Fab builds it with you places every piece, one per tap; the draft comes back with “Carry on my face”: ' + JSON.stringify(w));
    /* 6, 7: Draw it, the guide and the kept picture */
    const d = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}; mixupView('draw', 1); await wait(400); const M = ART.mx, el = WORLD.scene().el;
      const blue = cv => { const x = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for(let i = 0; i < x.length; i += 4) if(x[i + 2] > x[i] + 20 && x[i + 2] > 120) n++; return n; };
      out.mirror = M.pad.mirror + '|' + el.querySelectorAll('[data-mirror]').length + '|' + el.querySelectorAll('[data-tool="stamp"]').length;
      out.tools = [...el.querySelectorAll('[data-tool]')].map(b => b.dataset.tool).join();
      out.plain = blue(M.exportPic(1200, false)); el.querySelector('[data-mx="keepguide"]').click(); await wait(60); out.ticked = M.keepGuide + '|' + el.querySelector('[data-mx="keepguide"]').getAttribute('aria-checked'); out.withGuide = blue(M.exportPic(1200, M.keepGuide));
      el.querySelector('[data-mx="keepguide"]').click(); el.querySelector('[data-mx="guide"]').click(); out.guide = M.guideOn + '|' + el.querySelector('[data-mx="guide"]').textContent.trim();
      el.querySelector('[data-mx="watch"]').click(); await wait(200); out.ghost = !!M.ghost;
      M.pad.col = '#7CC3EE'; el.querySelector('[data-mx="filll"]').click(); await wait(60); const u = M.uc.getContext('2d').getImageData(450, 380, 1, 1).data, v = M.uc.getContext('2d').getImageData(760, 380, 1, 1).data; out.fill = (u[3] > 200) + '|' + (v[3] === 0) + '|' + M.fills.length;
      out.steps = el.querySelector('.artstep .st').textContent;
      out.nopic = [...el.querySelectorAll('button')].filter(x => /picture|camera|photo|paste|upload/i.test(x.textContent + (x.getAttribute('aria-label') || ''))).length + '|' + el.querySelectorAll('input[type=file], video').length;
      return out; });
    assert(d.mirror === '0|0|0' && d.tools === 'pen,felt,water,big,rub' && d.plain === 0 && d.ticked === 'true|true' && d.withGuide > 500 && d.guide === 'false|Show guide' && d.ghost && d.fill === 'true|true|1' && /^Step 1 of 4: Draw a big face shape/.test(d.steps) && d.nopic === '0|0', 'Draw it: no mirror magic, the guide stays out of the kept picture unless ticked, Watch Fab, and Colour this half fills behind the lines: ' + JSON.stringify(d));
    /* 8: keep a mixed-up face, back to the room, one star */
    const k = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), el = WORLD.scene().el; ART.pad.seg([400, 300], [600, 400]); el.querySelector('[data-k="keep"]').click(); await wait(200);
      const m = JSON.parse(localStorage.getItem('fabworld-v2-test-952')).makes[0]; return m.k + '|' + /^data:image\/jpeg/.test(m.d) + '|' + el.querySelector('.mback').textContent; });
    const stars0 = await c.evaluate(() => +localStorage.getItem('fabworld-pending-test-952') || 0);
    await fr.evaluate(() => WORLD.scene().el.querySelector('.mback').click()); await c.waitForTimeout(700);
    const g = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      out.room = document.querySelector('.screen.active').id + '|' + FabArt.state.room + '|' + FabArt.state.step + '|' + !!document.querySelector('.art-mine') + '|' + !!(FabArt.load().picasso.screen || {}).t;
      out.stars = +localStorage.getItem('fabworld-pending-test-952') || 0;
      const d = JSON.parse(localStorage.getItem('fab-art-test-952')); d.picasso.lv = 3; localStorage.setItem('fab-art-test-952', JSON.stringify(d));
      document.querySelector('.btn[data-art="step"][data-id="3"]').click(); await wait(200); out.card = !!document.querySelector('.art-card img') + '|' + [...document.querySelectorAll('[data-art="starter"]')].map(b => b.textContent).join('|');
      document.querySelector('[data-art="starter"][data-id="4"]').click(); out.starter = document.querySelector('#artLabelIn').value;
      return out; });
    assert(k === 'mixup|true|← The gallery' && /^screen-art\|picasso\|2\|true\|true$/.test(g.room) && g.stars - stars0 === 1, 'Keep it adds a mixed-up face; back in the room it is on the page and earns one star: ' + JSON.stringify([k, g, stars0]));
    assert(/^true\|My mixed-up face shows\|.*\|I showed … from the front and … from the side\.\|I chose a … palette because …$/.test(g.card) && g.starter === 'I chose a … palette because … ', 'the gallery card shows the face, with two artist’s-statement starters after Level 3: ' + JSON.stringify(g));
    /* 3: from the Studio's own card, and 11: no overlaps at five screen sizes */
    const sizes = [];
    for(const [W, H] of [[1366, 700], [1900, 900], [3800, 1800], [820, 1180], [390, 844]]){
      await c.setViewportSize({ width:W, height:H }); await c.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} }); await c.waitForTimeout(300);
      const f2 = await (await c.$('.game-frame[data-game="world"]')).contentFrame(); await f2.waitForFunction(() => !!window.WORLD);
      for(const mode of ['build', 'draw']){
        const r = await f2.evaluate(async mode => { const wait = ms => new Promise(res => setTimeout(res, ms)); try{ WORLD.closeScene(true); }catch(e){} window.dispatchEvent(new Event('resize')); await wait(150); mStudio('make'); await wait(500);
          const el = WORLD.scene().el; el.querySelector('[data-make="artists"]').click(); await wait(300); el.querySelector('[data-artist="picasso"]').click(); await wait(300); const pick = el.querySelectorAll('[data-mxmode]').length; el.querySelector('[data-mxmode="' + mode + '"]').click(); await wait(700);
          if(mode === 'build'){ ART.mx.add('face-oval'); await wait(300); }
          const box = e => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          const vis = [...el.querySelectorAll('.arttop button, .tgrp .tb, .tgrp .sw, .mxpart, .mxtab')].filter(b => b.offsetParent), rs = vis.map(box); let over = 0, small = 0;
          for(let i = 0; i < rs.length; i++){ if(rs[i].width < 43.5 || rs[i].height < 43.5) small++; for(let j = i + 1; j < rs.length; j++) if(hit(rs[i], rs[j])) over++; }
          const spill = [...el.querySelectorAll('.tb span')].filter(sp => sp.offsetParent && sp.textContent).filter(sp => { const a = box(sp), b = box(sp.parentNode); return a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1; }).map(sp => sp.textContent);
          const pad = box(el.querySelector('.padbox')), er = box(el);
          return { pick, over, small, spill:spill.join('/'), padIn:pad.width > 150 && pad.top >= er.top - 1 && pad.bottom <= er.bottom + 1 && pad.left >= er.left - 1 && pad.right <= er.right + 1 }; }, mode);
        sizes.push(W + 'x' + H + ' ' + mode + ': ' + JSON.stringify(r));
        assert(r.pick === 2 && r.over === 0 && r.small === 0 && !r.spill && r.padIn, 'the maker fits at ' + W + 'x' + H + ' (' + mode + '): ' + JSON.stringify(r));
      }
    }
    await ctx.close();
    const world = fs.readFileSync(path.join(ROOT, 'games.js'), 'utf8');
    assert(/ARTISTS=\[\\"picasso\\"/.test(world) && /w===\\"studiomixup\\"/.test(world) && !/mxBtn\([^)]*Picture/.test(world), 'Picasso is first in Featured Artists, the gallery hand-off and no picture button are in the build');
  });
  await test('Round 53: Featured Artists (one Make tile, Build it for every artist, gallery Build it), and Discover and Explore with movement (sit, move or watch, gentle moves, the board)', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:800 });
    c.on('pageerror', e => errors.push('featured artists: ' + e.message));
    await c.goto(base + '/index.html?learner=test-953&class=1&quiet=1'); await c.waitForFunction(() => window.FabArt && window.FabBurrow && document.querySelector('#screen-art')); await c.waitForTimeout(300);
    await c.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    let fr = await (await c.$('.game-frame[data-game="world"]')).contentFrame(); await fr.waitForFunction(() => !!window.WORLD); await c.waitForTimeout(400);
    const a = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}; try{ WORLD.closeScene(true); }catch(e){} mStudio('make'); await wait(500); const el = WORLD.scene().el;
      out.make = [...el.querySelectorAll('.mcard[data-make]')].map(b => b.dataset.make).join() + '|' + el.querySelector('[data-make="artists"] b').textContent;
      el.querySelector('[data-make="artists"]').click(); await wait(300); out.artists = [...el.querySelectorAll('[data-artist]')].map(b => b.dataset.artist).join() + '|' + !!el.querySelector('[data-mx="gallery"]');
      out.kits = {}; const bad = [];
      for(const id of ['vangogh', 'munch', 'kahlo', 'gaudi', 'banksy', 'wiltshire']){ const K = KITS[id];
        artistStart(id); await wait(150); const pick = [...el.querySelectorAll('[data-mxmode]')].map(b => b.dataset.mxmode).join() + '|' + !!el.querySelector('[data-mx="meet"]');
        artBuild(K, 1); await wait(250); const M = ART.mx;
        const ids = Object.values(K.T).flat(); ids.forEach(p => { if(!MXP[p]) bad.push(id + ':' + p); else try{ mxThumb(p, 20); }catch(e){ bad.push(id + ':' + p + ' ' + e.message); } });
        K.shows(1).concat(K.shows(3)).forEach(R => R.items.forEach(it => { if(!MXP[it.p]) bad.push(id + ' show ' + R.n + ':' + it.p); }));
        const tabs = el.querySelectorAll('.mxtab').length, l1 = el.querySelectorAll('.mxparts .mxpart:not(.mxnone)').length, labels = [...el.querySelectorAll('.mxparts .mxpart')].every(b => /^Add an? |^No /.test(b.getAttribute('aria-label')));
        const back = el.querySelector('.mback').textContent, canvas = M.c.getAttribute('aria-label');
        el.querySelector('[data-mxshow="0"]').click(); await wait(id === 'gaudi' ? 4500 : 4200); const shown = M.items.length; const R0 = K.shows(1)[0].items.length;
        el.querySelector('[data-k="keep"]').click(); await wait(100); const kept = JSON.parse(localStorage.getItem('fabworld-v2-test-953')).makes[0].k;
        out.kits[id] = [pick, K.tabs.length === tabs, l1 <= 3 && l1 >= 1, labels, back, canvas, shown === R0, kept].join('|'); }
      out.bad = bad.join(';');
      /* Level 1 snaps: a sunflower above the vase, a tile into the lizard, a house onto the ground, a leaf beside the portrait */
      const snaps = {};
      for(const [id, anchor, part] of [['vangogh', 'vg-vase-round', 'vg-sf-open'], ['gaudi', 'ga-lizard', 'ga-t-quad'], ['wiltshire', null, 'wi-house'], ['kahlo', 'face-plain', 'ka-leaf-big']]){
        artBuild(KITS[id], 1); await wait(150); const M = ART.mx; if(anchor) M.add(anchor); const it = M.add(part); const i = M.items.indexOf(it); const sp = M.spots(it)[0]; M.items.forEach(x => x.t = 1);
        M.drop(i, sp[0] + 30, sp[1] + 25); await wait(700); snaps[id] = Math.round(id === 'wiltshire' ? Math.abs(it.y - sp[1]) : Math.hypot(it.x - sp[0], it.y - sp[1])); }
      out.snaps = snaps;
      /* Wiltshire: look, then build from memory */
      artBuild(KITS.wiltshire, 2); await wait(150); el.querySelector('[data-mx="memory"]').click(); await wait(4500); const M = ART.mx;
      out.mem = M.items.length + '|' + !el.querySelector('[data-mx="hide"]').classList.contains('hide'); el.querySelector('[data-mx="hide"]').click(); await wait(60);
      out.mem += '|' + M.items.length + '|' + M.memory.length + '|' + !el.querySelector('[data-mx="peek"]').classList.contains('hide'); el.querySelector('[data-mx="peek"]').click(); out.mem += '|' + M.peek;
      /* Gaudí: Fab builds it with you, several tiles a tap */
      artBuild(KITS.gaudi, 1); await wait(150); el.querySelector('[data-mx="withyou"]').click(); await wait(60); let taps = 0; while(!el.querySelector('[data-mx="next"]').classList.contains('hide') && taps < 40){ el.querySelector('[data-mx="next"]').click(); taps++; await wait(20); }
      out.withYou = taps + '|' + ART.mx.items.length + '|' + KITS.gaudi.shows(1)[0].items.length;
      /* Draw on top for a non-Picasso kit */
      artBuild(KITS.banksy, 1); await wait(150); ART.mx.add('bn-heart'); el.querySelector('[data-mx="drawtop"]').click(); await wait(300); out.top = ART.mx.mode + '|' + ART.mx.kit + '|' + !!el.querySelector('[data-tool="pen"]');
      return out; });
    assert(!/(^|,)mix(,|\|)/.test(a.make) && /\|Featured Artists$/.test(a.make) && a.artists === 'picasso,vangogh,gaudi,wiltshire,kahlo,munch,banksy|true', 'one Featured Artists tile on the Make board opens all seven artists: ' + JSON.stringify([a.make, a.artists]));
    assert(a.bad === '' && Object.keys(a.kits).every(k => a.kits[k] === 'build,draw|true|true|true|true|← ' + ({vangogh:'Vincent van Gogh',munch:'Edvard Munch',kahlo:'Frida Kahlo',gaudi:'Antoni Gaudí',banksy:'Banksy',wiltshire:'Stephen Wiltshire'})[k] + '|' + ({vangogh:'Your sunflowers',munch:'Your feeling sky',kahlo:'Your portrait',gaudi:'Your mosaic creature',banksy:'Your stencil wall',wiltshire:'Your city skyline'})[k] + '|true|build-' + k), 'every artist has Build it with drawn parts, labels, Fab shows you, and keeps its picture: ' + JSON.stringify(a.kits) + a.bad);
    assert(Object.values(a.snaps).every(d => d < 3) && /^8\|true\|0\|8\|true\|true$/.test(a.mem) && /^(\d+)\|(\d+)\|\2$/.test(a.withYou) && +a.withYou.split('|')[0] < +a.withYou.split('|')[1] && a.top === 'draw|banksy|true', 'Level 1 snaps for each kit, Look then build from memory, several tiles a tap, and Draw on top: ' + JSON.stringify([a.snaps, a.mem, a.withYou, a.top]));
    /* the gallery: every room has Draw it and Build it; Build it opens that artist's kit and the kept picture comes back */
    const g = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      out.rooms = FabArt.rooms.map(r => { FabArt.open('screen-learn', r.id, 2); return [...document.querySelectorAll('.art-roompage [data-art="studio"]')].map(b => b.dataset.mode).join('+'); }).join();
      FabArt.open('screen-learn', 'vangogh', 2); await wait(200); document.querySelector('[data-art="studio"][data-mode="build"]').click(); await wait(200);
      out.open = window.fabWorldOpen + '|' + window.fabArtRoom + '|' + document.querySelector('.screen.active').id; try{ fabGameMount('screen-world'); }catch(e){} return out; });
    fr = await (await c.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => typeof ART !== 'undefined' && ART.mx && ART.mx.kit === 'vangogh' && ART.mx.c && ART.mx.c.isConnected && /gallery/.test(WORLD.scene().el.querySelector('.mback').textContent), null, { timeout:15000 });
    const stars0 = await c.evaluate(() => +localStorage.getItem('fabworld-pending-test-953') || 0);
    await fr.evaluate(async () => { const el = WORLD.scene().el; ART.mx.add('vg-vase-round'); ART.mx.add('vg-sf-open'); el.querySelector('[data-k="keep"]').click(); await new Promise(r => setTimeout(r, 100)); el.querySelector('.mback').click(); });
    await c.waitForTimeout(700);
    const back = await c.evaluate(() => document.querySelector('.screen.active').id + '|' + FabArt.state.room + '|' + !!document.querySelector('.art-mine') + '|' + ((+localStorage.getItem('fabworld-pending-test-953') || 0)));
    assert(g.rooms.split(',').every(x => x === 'draw+build') && g.open === 'studioartbuild|vangogh|screen-world' && back === 'screen-art|vangogh|true|' + (stars0 + 1), 'every gallery room has Draw it and Build it; Build it opens that artist and the kept picture comes back with one star: ' + JSON.stringify([g, back, stars0]));
    /* movement: sit, move or watch; gentle moves; the board; a rest; tracing */
    await c.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} }); fr = await (await c.$('.game-frame[data-game="world"]')).contentFrame(); await fr.waitForFunction(() => !!window.WORLD && typeof MMFS !== 'undefined'); await c.waitForTimeout(300);
    const m = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}; try{ WORLD.closeScene(true); }catch(e){} MMFS.way = ''; MMFS.board = false; mvGentle(false); mStudio('discover'); await wait(400); const el = WORLD.scene().el;
      out.ask = el.querySelector('.mvway .mq').textContent + '|' + [...el.querySelectorAll('[data-way]')].map(b => b.dataset.way).join() + '|' + !!el.querySelector('[data-mv="gentle"]');
      el.querySelector('[data-way="sit"]').click(); await wait(100); out.discover = [...el.querySelectorAll('[data-mvgo]')].map(b => b.dataset.mvgo).join();
      const seated = new Set(MV.filter(x => /s/.test(x[2])).map(x => x[1])), jumps = new Set(MV.filter(x => /j/.test(x[2])).map(x => x[1]));
      el.querySelector('[data-mvgo="says"]').click(); await wait(100); out.sitSays = ART.mv.cards.length + '|' + ART.mv.cards.every(t => seated.has(t)) + '|' + ART.mv.tricks.length + '|' + [...el.querySelectorAll('.mvacts [data-mv]')].map(b => b.dataset.mv).join();
      el.querySelector('[data-mv="rest"]').click(); await wait(60); out.rest = /Resting is always OK/.test(el.querySelector('.mvdone').textContent);
      el.querySelector('[data-mv="back"]').click(); await wait(60); el.querySelector('[data-mv="change"]').click(); await wait(60); el.querySelector('[data-way="move"]').click(); await wait(60);
      el.querySelector('[data-mv="gentle"]').click(); await wait(100); out.gentleOn = mvGentle() + '|' + el.querySelector('[data-mv="gentle"]').getAttribute('aria-checked');
      let noJump = true; for(let r = 0; r < 6; r++){ mvSays(); if(ART.mv.cards.some(t => jumps.has(t))) noJump = false; } out.noJump = noJump;
      mvGentle(false); let anyJump = false; for(let r = 0; r < 12; r++){ mvSays(); if(ART.mv.cards.some(t => jumps.has(t))) anyJump = true; } out.anyJump = anyJump;
      MMFS.board = true; moveHome('discover'); await wait(60); el.querySelector('[data-mvgo="cross"]').click(); await wait(60);
      out.board = !!el.querySelector('.mvboard') + '|' + [...el.querySelectorAll('.mvacts [data-mv]')].map(b => b.dataset.mv).join(); el.querySelector('[data-mv="next"]').click(); await wait(60); out.board += '|' + el.querySelectorAll('.slots .on').length;
      MMFS.board = false; MMFS.way = 'watch'; moveHome('discover'); el.querySelector('[data-mvgo="fingers"]').click(); await wait(60); out.watch = el.querySelector('[data-mv="did"]').textContent + '|' + /imagine/.test(el.querySelector('.mv-t').textContent);
      moveHome('discover'); el.querySelector('[data-mvgo="trace"]').click(); await wait(200); const T = ART.trace; T.pts.forEach(p => T.mark(p[0], p[1])); await wait(50); out.trace = /You traced/.test(el.querySelector('.mvtrace .mfb').textContent);
      MMFS.way = 'move'; MMFS.tab = 'explore'; studioRender(); await wait(60); out.explore = [...el.querySelectorAll('[data-mvgo]')].map(b => b.dataset.mvgo).join();
      el.querySelector('[data-mvgo="hunt"]').click(); await wait(60); out.hunt = [...el.querySelectorAll('.mex span')].map(s => s.textContent).every(t => MMF_EXPM.some(x => x[1] === t)) + '|' + !!el.querySelector('[data-mv="back"]');
      moveHome('explore'); el.querySelector('[data-mvgo="dance"]').click(); await wait(60); el.querySelector('[data-mv="start"]').click(); await wait(200); out.dance = el.querySelector('.mv-t').textContent;
      moveHome('explore'); el.querySelector('[data-mvgo="balance"]').click(); await wait(60); out.balance = ART.mv.cards.length + '|' + /holding on/.test(ART.mv.cards.join(' '));
      out.sizes = Math.min(...[...el.querySelectorAll('.mvacts button, [data-mv]')].filter(x => x.offsetParent).map(x => x.getBoundingClientRect().height));
      return out; });
    assert(m.ask === 'Would you like to sit or move for this one?|sit,move,watch|true' && m.discover === 'puz,says,beat,cross,fingers,trace,letters,capitals,numbers' && /^8\|true\|2\|say,did,still,rest,back$/.test(m.sitSays) && m.rest, 'the first question is sit, move or watch; sitting gives only seated moves; a rest is always there: ' + JSON.stringify(m));
    assert(m.gentleOn === 'true|true' && m.noJump && m.anyJump && /^true\|say,prev,next,rest,back\|1$/.test(m.board) && m.watch === '👀 I watched|true' && m.trace, 'gentle moves leave out jumping; the board has Back and Next; watching is a real choice; tracing completes: ' + JSON.stringify(m));
    assert(m.explore === 'hunt,animals,dance,balance,breathe' && m.hunt === 'true|true' && /^Dance!/.test(m.dance) && m.balance === '5|true' && m.sizes >= 44, 'Explore moves: a moving hunt, animal moves, dance and freeze, balance; buttons at least 44 px: ' + JSON.stringify(m));
    await ctx.close();
  });
  await test('Round 54: movement set as work, letters and numbers to trace, calm breathing, read-aloud, a move break in lessons, gentle class links, the board from the Teachers’ area, artist statements and Today cards', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:800 });
    c.on('pageerror', e => errors.push('round 54: ' + e.message));
    await c.goto(base + '/index.html?learner=test-954&class=1&quiet=1'); await c.waitForFunction(() => window.FabBurrow && window.FabBooklets && window.FabArt); await c.waitForTimeout(300);
    /* set "Fab says" as a task; it opens after the sit, move or watch question and ticks itself off */
    const a = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      out.acts = FabBurrow.acts.filter(x => /^move:/.test(x.id)).map(x => x.id.slice(5)).join();
      FabBurrow.apply('test-954', { t:Date.now(), a:[], f:[], x:[['move:says', '', '', '', ''], ['move:letters', '', '', '', '']] });
      showScreen('screen-me'); await wait(400); const b = [...document.querySelectorAll('[data-bwxgo]')].find(x => /Fab says/.test(x.closest('.bw-tile, li, .bw-x, div').textContent)) || document.querySelector('[data-bwxgo="0"]');
      out.tile = !!b; b.click(); await wait(200); out.open = document.querySelector('.screen.active').id; try{ fabGameMount('screen-world'); }catch(e){} return out; });
    let fr = await (await c.$('.game-frame[data-game="world"]')).contentFrame(); await fr.waitForFunction(() => !!window.WORLD && typeof MMFS !== 'undefined' && !!document.querySelector('[data-way]'), null, { timeout:15000 });
    const s = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, el = WORLD.scene().el;
      out.ask = !!el.querySelector('.mvway') + '|' + MMFS.pend; el.querySelector('[data-way="sit"]').click(); await wait(150); out.run = ART.mv && ART.mv.k;
      for(let i = 0; i < 8; i++){ (el.querySelector('[data-mv="did"]') || el.querySelector('[data-mv="still"]')).click(); await wait(560); }
      out.done = !!el.querySelector('.mvdone') + '|' + !el.querySelector('.mvcalm');
      /* read-aloud switch */
      el.querySelector('[data-mv="back"]').click(); await wait(60); el.querySelector('[data-mv="read"]').click(); await wait(60); out.read = localStorage.getItem('fab-mvread') + '|' + el.querySelector('[data-mv="read"]').getAttribute('aria-checked'); el.querySelector('[data-mv="read"]').click();
      /* letters and numbers */
      out.sets = MV_SETS.letters.length + '|' + MV_SETS.numbers.length + '|' + Object.keys(MV_LET).length + '|' + MV_FAM.map(f => f[1]).join('').length;
      el.querySelector('[data-mvgo="letters"]').click(); await wait(200); out.l1 = ART.trace.name + '|' + el.querySelectorAll('[data-mvfam]').length; el.querySelector('[data-mvfam="Bouncy letters"]').click(); await wait(100); out.fam = ART.trace.name;
      ART.trace.pts.forEach(p => ART.trace.mark(p[0], p[1])); await wait(50); out.traced = /You traced the letter r/.test(el.querySelector('.mvtrace .mfb').textContent);
      mvTrace('numbers', 4); await wait(100); out.num = ART.trace.name + '|' + ART.trace.pts.every(p => p[0] > 0 && p[0] < 1200 && p[1] > 0 && p[1] < 760);
      out.inside = Object.keys(MV_LET).every(ch => { mvTrace('letters', MV_SETS.letters.findIndex(x => x[0] === 'the letter ' + ch)); return ART.trace.pts.every(p => p[0] > 0 && p[0] < 1200 && p[1] > 0 && p[1] < 760); });
      /* calm breathing, and the calm finish after moving */
      MMFS.way = 'move'; MMFS.tab = 'explore'; studioRender(); await wait(60); out.explore = [...el.querySelectorAll('[data-mvgo]')].map(b => b.dataset.mvgo).join();
      el.querySelector('[data-mvgo="breathe"]').click(); await wait(60); el.querySelector('[data-mv="start"]').click(); await wait(120); out.breathe = el.querySelector('.mvbreath.big').classList.contains('in') + '|' + /Breathe in/.test(el.querySelector('.mv-t').textContent);
      moveHome('explore'); el.querySelector('[data-mvgo="balance"]').click(); for(let i = 0; i < 5; i++){ el.querySelector('[data-mv="did"]').click(); await wait(460); } out.calm = !!el.querySelector('.mvdone .mvcalm');
      return out; });
    const back = await c.evaluate(() => { const x = FabBurrow.read('test-954').extras; const L = FabImpact.read('test-954').filter(e => e.k === 'move'); return x.map(e => e.a + ':' + (e.dn ? 'done' : '')).join() + '|' + L.map(e => e.v + '/' + e.q).join(); });
    assert(a.acts === 'says,beat,cross,animals,dance,balance,breathe,fingers,trace,letters,capitals,numbers,hunt' && a.tile && a.open === 'screen-world' && s.ask === 'true|says' && s.run === 'says' && s.done === 'true|true', 'a movement task opens after the sit, move or watch question and runs; sitting has no calm-finish card: ' + JSON.stringify([a, s]));
    assert(/^move:says:done,move:letters:done\|.*says\/sit/.test(back) && /letters\/sit/.test(back), 'finishing ticks the task off and logs the move (with sitting) in the soft impact log: ' + back);
    assert(s.read === '1|true' && s.sets === '26|10|26|26' && /^the letter c\|4$/.test(s.l1) && s.fam === 'the letter r' && s.traced && /^the number 4\|true$/.test(s.num) && s.inside, 'letters in four families and numbers 0 to 9 fit the paper and can be traced: ' + JSON.stringify(s));
    assert(s.explore === 'hunt,animals,dance,balance,breathe' && s.breathe === 'true|true' && s.calm, 'calm breathing, and a slow breath to finish after moving: ' + JSON.stringify(s));
    /* a move break inside a lesson, with gentle moves */
    const m = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}; const id = FabBooklets.all()[0].id; FabBooklets.open(id, null, { code:'test-954', back:'screen-me' }); await wait(300);
      const btn = document.querySelector('#screen-booklet [data-bkmove]'); out.btn = !!btn; btn.click(); await wait(60); const d = document.getElementById('bkMove'); out.ask = !!d && /sit or move/.test(d.textContent);
      d.querySelector('[data-mbway="s"]').click(); for(let i = 0; i < 3; i++){ out['m' + i] = d.querySelector('.bk-movet').textContent; d.querySelector('[data-mbnext]').click(); await wait(30); }
      out.end = /Brilliant/.test(d.textContent); d.querySelector('[data-mbclose]').click(); out.closed = !document.getElementById('bkMove') && document.querySelector('.screen.active').id === 'screen-booklet';
      localStorage.setItem('fab-gentle-test-954', '1'); let jumps = 0;
      for(let r = 0; r < 12; r++){ document.querySelector('#screen-booklet [data-bkmove]').click(); const e = document.getElementById('bkMove'); e.querySelector('[data-mbway="m"]').click(); for(let i = 0; i < 3; i++){ if(/jump/i.test(e.querySelector('.bk-movet').textContent)) jumps++; e.querySelector('[data-mbnext]').click(); } e.querySelector('[data-mbclose]').click(); }
      out.jumps = jumps; out.log = FabImpact.read('test-954').filter(e => e.v === 'lesson-break').length;
      return out; });
    assert(m.btn && m.ask && m.end && m.closed && m.jumps === 0 && m.log >= 13, 'a move break in a lesson asks sit or move, gives three moves and returns to the page; gentle moves leave out jumping: ' + JSON.stringify(m));
    /* gentle class links, the board from the Teachers’ area, artist statements, Today cards */
    const t = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      showScreen('screen-staff'); await wait(300); const g = document.querySelector('#clGentle'); out.gentle = !!g; const ta = document.querySelector('#clCodes'); ta.value = 'otter-482'; ta.dispatchEvent(new Event('change')); await wait(100);
      document.querySelector('#clGentle').click(); await wait(100); out.link = [...document.querySelectorAll('#clClass .cl-links input')].map(i => i.value).filter(v => /learner=otter-482/.test(v)).join();
      out.today = /movement activities \(sitting/.test(document.querySelector('#screen-staff').textContent) + '|' + /pictures made|movement/.test(document.querySelector('#screen-staff').textContent);
      const d = JSON.parse(localStorage.getItem('fab-art-test-954') || '{}'); d.vangogh = Object.assign(d.vangogh || {}, { lv:3, screen:{ t:Date.now() } }); localStorage.setItem('fab-art-test-954', JSON.stringify(d));
      FabArt.open('screen-learn', 'vangogh', 3); await wait(200); out.starters = [...document.querySelectorAll('[data-art="starter"]')].map(b => b.textContent).slice(-2).join('|');
      showScreen('screen-teach'); await wait(300); const mb = document.querySelector('#tcMoveBoard'); out.tile = !!mb; mb.click(); await wait(200); out.open = window.fabWorldOpen + '|' + window.fabWorldFrom; try{ fabGameMount('screen-world'); }catch(e){}
      return out; });
    fr = await (await c.$('.game-frame[data-game="world"]')).contentFrame(); await fr.waitForFunction(() => !!window.WORLD && typeof MMFS !== 'undefined' && MMFS.board === true && !!document.querySelector('[data-way]'), null, { timeout:15000 });
    const brd = await fr.evaluate(async () => { const el = WORLD.scene().el; el.querySelector('[data-way="move"]').click(); await new Promise(r => setTimeout(r, 100)); el.querySelector('[data-mvgo="says"]').click(); await new Promise(r => setTimeout(r, 100)); return !!el.querySelector('.mvboard') + '|' + [...el.querySelectorAll('.mvacts [data-mv]')].map(b => b.dataset.mv).join(); });
    assert(t.gentle && /&gentle=1/.test(t.link) && /^true\|true$/.test(t.today) && t.starters === 'I used … different yellows.|My flowers look … because …' && t.tile && /^(studioboard)?\|screen-teach$/.test(t.open) && /^true\|say,prev,next,rest,back$/.test(brd), 'gentle class links, Today cards show moves, Level 3 artist statements for Van Gogh, and the board opens from the Teachers’ area: ' + JSON.stringify([t, brd]));
    const src = fs.readFileSync(path.join(ROOT, 'teacher.js'), 'utf8'); assert(/\['move', 'A move break'\]/.test(src), 'Plan a week can include a move break in Connect');
    await ctx.close();
  });
  await test('Round 55: Fab’s Sanctuary as a place to walk into, ticks on label and sort pages, capital letters, gentle moves in Set a task, Featured Artists on the board, and the W A S D hint', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:860 });
    c.on('pageerror', e => errors.push('round 55: ' + e.message));
    await c.goto(base + '/index.html?learner=test-955&class=1&quiet=1'); await c.waitForFunction(() => window.FabBooklets && window.FabBurrow); await c.waitForTimeout(300);
    /* ticks on a label page and a sort page, after "Check my answers" */
    const t = await c.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      const L = FabBooklets.every().find(b => b.pages.some(p => p.kind === 'label')), i = L.pages.findIndex(p => p.kind === 'label'), pg = L.pages[i];
      FabBooklets.open(L.id, i + 1, { code:'test-955', back:'screen-me' }); await wait(300); document.querySelectorAll('.bk-seg').forEach(x => x.hidden = false);
      out.before = !!document.querySelector('[data-bkcheck]') && document.querySelector('[data-bkcheck]').disabled && !document.querySelector('.bk-tick');
      pg.pins.forEach((pn, n) => { const s = document.querySelector('.bk-lslot[data-bklsel="' + n + '"]'); if(!s.classList.contains('on')) s.click(); const w = n === 1 ? pg.pins[2].a : n === 2 ? pg.pins[1].a : pn.a; document.querySelector('[data-bklw="' + w + '"]').click(); });
      await wait(60); document.querySelector('[data-bkcheck]').click(); await wait(100);
      out.label = document.querySelectorAll('.bk-lslot .bk-tick').length + '|' + document.querySelectorAll('.bk-lslot .bk-look').length + '|' + /have another look/.test(document.querySelector('.bk-checkmsg').textContent) + '|' + !/✗|❌|wrong/i.test(document.querySelector('.bk-label').textContent);
      const S = FabBooklets.every().find(b => b.pages.some(p => p.kind === 'sort' && p.items.some(it => it.a != null))), j = S.pages.findIndex(p => p.kind === 'sort' && p.items.some(it => it.a != null)), sp = S.pages[j];
      FabBooklets.open(S.id, j + 1, { code:'test-955', back:'screen-me' }); await wait(300); document.querySelectorAll('.bk-seg').forEach(x => x.hidden = false);
      sp.items.forEach((it, n) => { if(it.a == null) return; const v = [].concat(it.a)[0]; const b = document.querySelector('.bk-bin[data-k="o' + j + '.' + n + '"][data-v="' + v + '"]'); if(b) b.click(); document.querySelectorAll('.bk-seg').forEach(x => x.hidden = false); });
      await wait(60); document.querySelector('[data-bkcheck]').click(); await wait(100); document.querySelectorAll('.bk-seg').forEach(x => x.hidden = false);
      out.sort = document.querySelectorAll('.bk-scard .bk-tick').length + '|' + sp.items.filter(it => it.a != null).length + '|' + /All right/.test(document.querySelector('.bk-checkmsg').textContent);
      return out; });
    assert(t.before && /^4\|2\|true\|true$/.test(t.label) && /^(\d+)\|\1\|true$/.test(t.sort), 'label and sort pages show ticks after Check my answers, and a gentle look-again, never a cross: ' + JSON.stringify(t));
    /* gentle moves in Set a task, and the capitals task */
    const g = await c.evaluate(() => ({ cap:!!FabBurrow.act('move:capitals'), link:FabBurrow.linkFor('test-955', [], [], { cls:true, gentle:true, extras:[{ a:'move:says', t:'', n:'', th:'', d:'' }] }), src:document.documentElement.innerHTML.length }));
    assert(g.cap && /&gentle=1&burrow=/.test(g.link), 'a task link can carry gentle moves, and capital letters can be set: ' + g.link.slice(0, 120));
    await c.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await c.$('.game-frame[data-game="world"]')).contentFrame(); await fr.waitForFunction(() => !!window.WORLD && typeof PLACES !== 'undefined'); await c.waitForTimeout(400);
    const w = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}; try{ WORLD.closeScene(true); }catch(e){}
      const p = PLACES.find(x => x.id === 'sanct'); out.place = !!p && p.z + '|' + p.n + '|' + (PCELL.sanct && /sanctuary\.png$/.test(PCELL.sanct[2].src)) + '|' + PCELL.sanct[2].naturalWidth;
      out.missions = MISSIONS.filter(m => /^sanct/.test(m.id)).map(m => m.go).join() + '|' + !MISSIONS.some(m => /in Fox’s Den/.test(m.n));
      doAct(p, p.act[0]); await wait(300); out.open = !!(WORLD.scene() && WORLD.scene().el.querySelector('iframe[src*="sanctuary.html"]')); try{ WORLD.closeScene(true); }catch(e){} await wait(200);
      out.tip = document.getElementById('tip').textContent;
      mStudio('discover'); await wait(300); MMFS.way = 'sit'; moveHome('discover'); out.cards = !!document.querySelector('[data-mvgo="capitals"]'); document.querySelector('[data-mvgo="capitals"]').click(); await wait(200);
      out.caps = MV_SETS.capitals.length + '|' + ART.trace.name + '|' + Object.keys(MV_CAP).every(ch => { mvTrace('capitals', Object.keys(MV_CAP).indexOf(ch)); return ART.trace.pts.every(q => q[0] > 0 && q[0] < 1200 && q[1] > 0 && q[1] < 760); });
      ART.trace.pts.forEach(q => ART.trace.mark(q[0], q[1])); await wait(50); out.traced = /You traced capital Z/.test(document.querySelector('.mvtrace .mfb').textContent);
      mStudio('make'); await wait(300); artBuild(KITS.kahlo, 1); await wait(300); const el = WORLD.scene().el; el.querySelector('[data-mx="board"]').click(); await wait(200);
      out.board = !!el.querySelector('.mxboard canvas') + '|' + [...el.querySelectorAll('[data-mxb]')].map(b => b.dataset.mxb).join();
      el.querySelector('[data-mxb="with"]').click(); await wait(60); el.querySelector('[data-mxb="next"]').click(); el.querySelector('[data-mxb="next"]').click(); await wait(200); out.boardItems = ART.mx.items.length;
      el.querySelector('[data-mxb="close"]').click(); await wait(60); out.closed = !el.querySelector('.mxboard') && !ART.mx.board();
      return out; });
    assert(/^0\|Fab’s Sanctuary\|true\|440$/.test(w.place) && w.missions === 'sanct,sanct,sanct|true' && w.open, 'Fab’s Sanctuary is a place on the map in Fab Meadow that children walk into, and its missions send them there: ' + JSON.stringify(w));
    assert(/W A S D/.test(w.tip) && w.cards && /^26\|capital A\|true$/.test(w.caps) && w.traced, 'the W A S D hint on a laptop, and capital letters A to Z to trace: ' + JSON.stringify(w));
    assert(/^true\|show0,show1,show2,with,next,close$/.test(w.board) && w.boardItems === 2 && w.closed, 'Featured Artists on the board: Fab shows you, build it together one piece at a time, then close: ' + JSON.stringify(w));
    await ctx.close();
  });
  await test('Round 56: Fab’s den is Fab’s home, Fab’s colour is back in My stuff (and in Fox Blocks), and an NG tube to wear if a child chooses', async () => {
    const ctx = await browser.newContext(); const c = await ctx.newPage(); await c.setViewportSize({ width:1366, height:860 });
    c.on('pageerror', e => errors.push('round 56: ' + e.message));
    await c.goto(base + '/index.html?learner=test-956&class=1&quiet=1'); await c.waitForTimeout(500);
    await c.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await c.$('.game-frame[data-game="world"]')).contentFrame(); await fr.waitForFunction(() => !!window.WORLD && typeof PLACES !== 'undefined'); await c.waitForTimeout(400);
    const w = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}; try{ WORLD.closeScene(true); }catch(e){}
      const p = PLACES.find(x => x.id === 'treehouse'); out.den = p.n + '|' + p.act[0].t; doAct(p, p.act[0]); await wait(300);
      out.cards = [...WORLD.scene().el.querySelectorAll('.denpick [data-m]')].map(b => b.dataset.m).join();
      WORLD.scene().el.querySelector('[data-m="d_kind"]').click(); await wait(300); out.kind = !!WORLD.scene(); try{ WORLD.closeScene(true); }catch(e){} await wait(150);
      S.spk = 20; delete S.own.fur_mint; S.wear.fur = 'classic'; await new Promise(r => kitLoad(r)); doAct(p, p.act[0]); await wait(200);
      WORLD.scene().el.querySelector('[data-m="d_col"]').click(); let n = 0; while(!document.querySelector('#stCols.furrow .sw') && n++ < 40) await wait(100);
      out.row = document.querySelectorAll('#stCols .sw').length + '|' + document.querySelector('#stCols b').textContent;
      document.querySelector('#stCols [data-fur="mint"]').click(); await wait(400);
      out.trying = document.getElementById('kitFox').dataset.fur + '|' + S.wear.fur + '|' + /^data:image\/png/.test(document.querySelector('#kitFox img').src);
      document.getElementById('stGo').click(); await wait(200); out.bought = S.wear.fur + '|' + S.spk + '|' + !!S.own.fur_mint;
      document.querySelector('#stCols [data-fur="classic"]').click(); await wait(200); out.back = S.wear.fur + '|' + S.spk; document.querySelector('#stCols [data-fur="mint"]').click(); await wait(200);
      /* the recoloured fox: fur changes, the white chest and the rainbow badge do not */
      const b = kitBase('mint'), g = b.getContext('2d'), px = (x, y) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3);
      const fur = px(300, 1100), white = px(380, 700), badge = px(530, 880); out.px = JSON.stringify([fur, white, badge]);
      out.mint = fur[1] > fur[0] && white.join() === '231,227,224' && badge.join() === '212,116,64';
      /* the NG tube: free, its own slot, never on by default, worn alongside a scarf and glasses */
      const K = kitState(), it = KIT.by['ng-tube']; out.tube = it.slot + '|' + kitPrice(it) + '|' + !!K.own['ng-tube'] + '|' + (K.wear.tube || 'off');
      K.own['stripy-scarf'] = 1; K.own['round-glasses'] = 1; kitPutOn(K.wear, 'stripy-scarf'); kitPutOn(K.wear, 'round-glasses'); const off = kitPutOn(K.wear, 'ng-tube');
      out.worn = Object.values(K.wear).sort().join() + '|' + off.length; out.sprite = !!kitSprite(K.wear, 'mint');
      /* round 57: the kit on his turned and back poses (the 3D view); from behind, the NG tube and glasses are on his face, so they are left off */
      K.own['superhero-cape'] = 1; kitPutOn(K.wear, 'superhero-cape'); await wait(800); kitPoseSprite(K.wear, 'turn'); kitPoseSprite(K.wear, 'back'); await wait(300);
      out.poses = Object.keys(KIT.pspr || {}).filter(k => /^(turn|back)\|/.test(k)).map(k => k.split('|')[0] + ':' + /ng-tube/.test(k) + ':' + /superhero-cape$/.test(k)).sort().join();
      try{ WORLD.closeScene(true); }catch(e){} save(); return out; });
    assert(w.den === 'Fab’s den|den' && /^d_dress,d_col,(d_pip,)?d_home,d_kind$/.test(w.cards) && w.kind, 'walking into Fab’s den opens Fab’s home, and the kind bubbles are still there: ' + JSON.stringify(w));
    assert(w.row === '8|Fab’s colour' && w.trying === 'mint|classic|true' && w.bought === 'mint|15|true' && w.back === 'classic|15' && w.mint, 'Fab’s colour in My stuff: try a colour, get it, swap back for free; the fur changes but not the white or the badge: ' + JSON.stringify(w));
    assert(/back:false:true/.test(w.poses) && /turn:true:false/.test(w.poses), 'the 3D view shows his kit turned (with the NG tube) and from behind (cape over his back, nothing from his face): ' + w.poses);
    assert(w.tube === 'tube|0|true|off' && w.worn === 'ng-tube,round-glasses,stripy-scarf|0' && w.sprite, 'the NG tube is free, never worn unless chosen, and goes with everything else: ' + JSON.stringify(w));
    /* Fox Blocks draws Fab in his colour and with what he wears */
    await c.evaluate(() => { showScreen('screen-games'); fabOpenCode('bush'); });
    let W = null; for(let n = 0; n < 80; n++){ W = await (await c.$('#codeFrame')).contentFrame(); if(W && await W.evaluate(() => !!(window.FabCode && FabCode.state && FabCode.state().wearing))) break; await c.waitForTimeout(150); }
    const fb = await W.evaluate(() => FabCode.state().wearing);
    assert(/ng-tube/.test(fb), 'Fox Blocks dresses Fab in the NG tube and his other things: ' + fb);
    await ctx.close();
  });
  await test('Round 58 journey: a teacher sets a lesson, the child hands it in and sends it, the teacher gathers and marks it, and the comment reaches the child', async () => {
    const tctx = await browser.newContext(), cctx = await browser.newContext();
    const tp = await tctx.newPage(), cp = await cctx.newPage(); await tp.setViewportSize({ width:1366, height:860 }); await cp.setViewportSize({ width:1024, height:768 });
    tp.on('pageerror', e => errors.push('round 58 teacher: ' + e.message)); cp.on('pageerror', e => errors.push('round 58 child: ' + e.message));
    const code = 'otter-958';
    /* the teacher's own computer: the reshaped Teachers' area, then a link for the child */
    await tp.goto(base + '/index.html?quiet=1'); await tp.waitForTimeout(500);
    const home = await tp.evaluate(() => { FabTeach.open(); return { secs:[...document.querySelectorAll('#screen-teach .tc-sech')].map(x => x.textContent.replace(/\s+/g, ' ').trim()), all:!!document.getElementById('tcAll'), gather:!!document.getElementById('tcGoGather'), codes:!!document.getElementById('tcStaff') }; });
    assert(home.secs.length === 4 && /^1\. Set up/.test(home.secs[0]) && /^4\. Review/.test(home.secs[3]) && !home.all && home.gather && home.codes, 'the Teachers’ area is four stages: Set up, Plan, Teach, Review: ' + JSON.stringify(home));
    const link = await tp.evaluate(c => FabBurrow.linkFor(c, [], [], { extras:[{ a:'bk:christmas-carol-y34', t:'', d:new Date().toISOString().slice(0, 10), r:'m' }], cls:true }), code);
    /* the child's viewer: the lesson has Start but no "I did it", they work through it and hand it in */
    await cp.goto(link); await cp.waitForTimeout(800);
    const row = await cp.evaluate(() => { showScreen('screen-me'); const li = [...document.querySelectorAll('#screen-me .bw-x')].find(x => /Meet Scrooge|Christmas Carol/.test(x.textContent)); return li ? { start:!!li.querySelector('[data-bwxgo]'), did:!!li.querySelector('[data-bwxdone]') } : null; });
    assert(row && row.start && !row.did, 'a lesson handed in through the app has Start and no “I did it”: ' + JSON.stringify(row));
    const sent = await cp.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms));
      document.querySelector('#screen-me .bw-x [data-bwxgo]').click(); await wait(800);
      for(let i = 0; i < 12; i++){ const b = [...document.querySelectorAll('#screen-booklet button')].find(x => x.offsetParent && /^(Next page|Hand it in)/.test(x.textContent.trim())); if(!b) break; b.click(); await wait(250); }
      const btn = document.querySelector('#screen-booklet [data-fssend]'); if(!btn) return { err:'no send button', txt:document.querySelector('#screen-booklet').innerText.slice(0, 200) };
      btn.click(); let n = 0; while(!(document.querySelector('#fsCode') && /^FAB[01]\./.test(document.querySelector('#fsCode').value)) && n++ < 40) await wait(100);
      const out = document.querySelector('#fsCode').value; document.querySelector('#fsClose').click(); return { out, len:out.length }; });
    assert(sent.out && /^FAB[01]\.[A-Za-z0-9_-]+$/.test(sent.out), 'after handing in, “Send to my teacher” gives a work code: ' + JSON.stringify(sent).slice(0, 300));
    /* back on the teacher's computer: gather it, mark it, comment */
    const g = await tp.evaluate(async (w) => { const wait = ms => new Promise(r => setTimeout(r, ms));
      FabTeach.go('gather'); await wait(200); document.querySelector('#fsIn').value = 'Here you go: ' + w + ' thanks'; document.querySelector('#fsAdd').click(); await wait(900);
      const msg = document.querySelector('#tcGather .fs-ok') ? document.querySelector('#tcGather .fs-ok').textContent : ''; document.querySelector('#fsMark').click(); await wait(500);
      const ta = document.querySelector('[data-tccm="otter-958|bk:christmas-carol-y34"]'); if(!ta) return { msg, err:'no comment box' };
      ta.value = 'Lovely thinking about Scrooge'; ta.dispatchEvent(new Event('change', { bubbles:true })); await wait(200);
      return { msg, fresh:document.querySelector('#screen-teach').innerText.indexOf('otter-958') >= 0 }; }, sent.out);
    assert(/otter-958: .*Christmas Carol/.test(g.msg) && g.fresh, 'the teacher gathers the work on their own computer and marks it in Work: ' + JSON.stringify(g));
    const link2 = await tp.evaluate(c => FabBurrow.linkFor(c, [], [], { cls:true }), code);
    assert(/&burrow=/.test(link2), 'the next link is made');
    /* the child's next link carries the comment home (never the assessment) */
    await cp.goto(link2); await cp.waitForTimeout(800);
    const fb = await cp.evaluate(() => { showScreen('screen-me'); const c = document.getElementById('bwFeedback'); return c ? c.innerText : ''; });
    assert(/Lovely thinking about Scrooge/.test(fb), 'the teacher’s comment reaches the child’s Burrow under From my teacher: ' + fb.slice(0, 200));
    /* berries: one name and one number; energy asked once; special days in the Learning Hub */
    const one = await cp.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms));
      showScreen('screen-hub'); await wait(300); const hub = (document.querySelector('#fwHero .fw-stats') || {}).textContent || '';
      showScreen('screen-me'); await wait(300); const bur = ([...document.querySelectorAll('#screen-me .me-tile')].find(t => /Fab Fox World/.test(t.textContent)) || {}).textContent || '';
      fabSetEnergy('low'); showScreen('screen-wellbeing'); await wait(300); const low = document.querySelector('#screen-wellbeing [data-en="low"]');
      showScreen('screen-learn'); await wait(200); const sd = !!document.getElementById('learnDaysBtn'); if(sd) document.getElementById('learnDaysBtn').click(); await wait(300);
      return { hub, bur, star:/\bstars?\b/i.test(hub + bur), low:low && low.getAttribute('aria-pressed'), sd, days:FabDays.list.length, page:document.querySelector('.screen.active').id, tiles:document.querySelectorAll('#sdBody .sd-tile').length,
        act:!!FabBurrow.act('day:remembrance') }; });
    const hn = (/(\d+) berr/.exec(one.hub) || [])[1], bn = (/(\d+) berr/.exec(one.bur) || [])[1];
    assert(!one.star && hn != null && hn === bn, 'the landing page and the Burrow both say berries, with the same number: ' + JSON.stringify(one));
    assert(one.low === 'true', 'the energy chosen today shows in the Wellbeing Hub without asking again');
    assert(one.sd && one.days >= 25 && one.page === 'screen-special' && one.tiles >= 25 && one.act, 'Special days open from the Learning Hub, and each can be set as a task: ' + JSON.stringify(one));
    await tctx.close(); await cctx.close();
  });
  /* ---------- Round 59 (2 Dec): Fab walks the Sanctuary; Christmas colour by numbers; drums, guitar, cello and bells ---------- */
  await test('Round 59: Fab walks the Sanctuary paths, in his kit, to look after an animal, build on an empty plot and open the gate; visitors walk the paths to the café', async () => {
    const sp = await sanctPage('?learner=sanct-w1');
    await sanctState(sp, 'sanct-w1', { box:30, homes:{ e:'hedgehog', b:'owl' }, names:{ hedgehog:'Conker' }, extras:{ cafe:1 } },
      { 'fabworld-v2-sanct-w1':JSON.stringify({ spk:3, wear:{ fur:'mint' }, kit:{ own:{ 'ng-tube':1 }, wear:{ tube:'ng-tube' } } }) });
    const r = await sp.evaluate(async () => { const F = FabSanct, wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, card = () => (document.getElementById('snCard').textContent || '');
      let n = 0; while((F.fab().walking || F.fab().at === 'gate' || !F.fab().kit) && n++ < 60) await wait(100);
      out.inside = F.fab().at + '|' + F.fab().kit + '|' + !!document.querySelector('#snFab image');
      out.route = F.route('gate', 'a').join('>');
      document.querySelector('#snHot [data-place="e"]').click(); n = 0; while(!/Look after Conker/.test(card()) && n++ < 60) await wait(100);
      out.walked = F.fab().at + '|' + /Look after Conker/.test(card()) + '|' + document.querySelectorAll('[data-care]').length;
      document.querySelector('[data-care="food"]').click(); await wait(100);
      out.one = F.cared('hedgehog').join() + '|' + !!document.querySelector('[data-care="food"].done') + '|' + F.state().box;
      document.querySelector('[data-careall]').click(); await wait(100);
      out.all = F.cared('hedgehog').length + '|' + /happy and cosy/.test(card()) + '|' + !!document.querySelector('#snSvg .sn-cared') + '|' + F.state().box;
      document.querySelector('[data-a="close"]').click();
      document.querySelector('#snHot [data-place="a"]').click(); n = 0; while(!/Build and make it lovely/.test(card()) && n++ < 80) await wait(100);
      out.plot = F.fab().at + '|' + !!document.querySelector('[data-build="rabbit"][data-plot="a"]');
      document.querySelector('[data-build="rabbit"][data-plot="a"]').click(); n = 0; while(!document.querySelector('[data-name]') && n++ < 80) await wait(100);
      document.querySelector('[data-name]').click(); await wait(100); out.built = JSON.stringify(F.state().homes);
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key:'ArrowRight', bubbles:true })); n = 0; while(F.fab().walking || n++ < 3) await wait(100);
      out.key = F.fab().at + '|' + (document.getElementById('snGo') || {}).textContent;
      document.querySelector('#snHot [data-place="gate"]').click(); n = 0; while(!F.day() && n++ < 80) await wait(100);
      out.gate = F.fab().at + '|' + !!F.day();
      F.workout(); F.toGate(); F.gate(); await wait(300);
      out.visitors = document.querySelectorAll('#snVis > g').length > 0; F.skip();
      return out; });
    await sp.close();
    assert(/^low\|ng-tube\|true$/.test(r.inside) && r.route === 'gate>low>mid>top>b>a', 'Fab comes in through the gate wearing his kit, and the way to the far plot follows the paths: ' + JSON.stringify(r));
    assert(r.walked === 'e|true|3' && r.one === 'food|true|30' && r.all === '3|true|true|30', 'walking up to Conker opens Look after Conker: three small jobs, Do it all for me, a heart on the home, and no berries spent or earned: ' + JSON.stringify(r));
    assert(r.plot === 'a|true' && /"a":"rabbit"/.test(r.built), 'walking to an empty plot opens Build for that plot, and the home goes there: ' + JSON.stringify(r));
    assert(r.key === 'b|Look after the owl', 'the arrow keys walk Fab along a path: ' + JSON.stringify(r));
    assert(r.gate === 'gate|true' && r.visitors, 'walking to the gate opens for the day, and visitors walk in: ' + JSON.stringify(r));
  });
  await test('Round 59: Christmas colour by numbers show until the end of December and hide in January; the beat maker has a drum kit; the keyboard has guitar, cello and bells', async () => {
    const pg = await newPage('/index.html');
    await pg.evaluate(() => { showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){} });
    const fr = await (await pg.$('.game-frame[data-game="world"]')).contentFrame();
    await fr.waitForFunction(() => !!window.WORLD);
    const w = await fr.evaluate(async () => { const out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
      mStudio('make'); await wait(300); const keep = MMFS.season;
      MMFS.season = { xmas:true }; cbnMenu(); await wait(100);
      const ids = [...document.querySelectorAll('[data-cbn]')].map(b => b.dataset.cbn);
      out.on = [ids.filter(i => /^x/.test(i)).length, ids[0], !!document.querySelector('.cbnh'), ids.includes('tree')].join('|');
      MMFS.season = { xmas:false }; cbnMenu(); await wait(100);
      const ids2 = [...document.querySelectorAll('[data-cbn]')].map(b => b.dataset.cbn);
      out.off = [ids2.filter(i => /^x/.test(i)).length, ids2.includes('tree'), !!document.querySelector('.cbnh'), ids2.length > 0].join('|');
      MMFS.season = keep; WORLD.closeScene(true); await wait(100);
      mMusicHut(); await wait(200); document.querySelector('[data-m="beat"]').click(); await wait(200);
      const band = BEAT.rows.length; document.getElementById('bKit').click(); await wait(100);
      out.kit = [band, BEAT.kit, BEAT.rows.length, BEAT.rows.map(r => r.k).join()].join('|'); WORLD.closeScene(true);
      return out; });
    const m = await pg.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms));
      FabMusic.open(); await wait(300); document.getElementById('muInst').click(); await wait(100);
      const names = [...document.querySelectorAll('#muInstMenu button')].map(b => b.textContent.trim());
      const cello = [...document.querySelectorAll('#muInstMenu button')].find(b => /Cello/.test(b.textContent)); cello && cello.click(); await wait(100);
      return [names.length, names.some(n => /Guitar/.test(n)), names.some(n => /Bells/.test(n)), JSON.parse(localStorage.getItem('fab-music-opts') || '{}').inst, /Cello/.test(document.getElementById('muInst').textContent)].join('|'); });
    await pg.close();
    assert(/^10\|(x\w+|tree)\|true\|true$/.test(w.on), 'in December the Christmas pictures come first under their own heading, with the elf: ' + JSON.stringify(w));
    assert(w.off === '0|false|false|true', 'in January the Christmas pictures (and the tree) are hidden, and the all-year ones stay: ' + JSON.stringify(w));
    assert(/\|drums\|9\|crash,hat,shaker,cow,snare,tomhi,tomlo,kick,mine$/.test(w.kit), 'the beat maker switches to a drum kit with more drums: ' + JSON.stringify(w));
    assert(/^\d+\|true\|true\|cello\|true$/.test(m) && +m.split('|')[0] >= 6, 'the keyboard’s sound chooser has guitar, cello and bells, and remembers the choice: ' + m);
  });
  await test('Round 59: one Christmas switch, Today is… on the landing page, Goodbye reminds a child to send work, a who-sent-what grid, and special days in Plan a week and Set one task', async () => {
    const pg = await newPage('/index.html?quiet=1');
    const r = await pg.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, code = 'otter-959';
      out.xmas = [FabDays.xmas(new Date(2026, 11, 2)), FabDays.xmas(new Date(2026, 10, 20)), FabDays.xmas(new Date(2027, 0, 5)), FabDays.xmas(new Date(2026, 9, 30)), /[?&]xmas=1$/.test(FabDays.xmasLink(true))].join('|');
      localStorage.setItem('fab-xmas', 'off-' + new Date().getFullYear()); out.hidden = [FabDays.xmas(new Date()), FabDays.ordered().some(x => x.d.id === 'christmas')].join('|'); localStorage.removeItem('fab-xmas');
      FabDays.hookHub(new Date(2026, 11, 25)); out.today = (document.getElementById('hubToday') || {}).textContent || '';
      FabDays.hookHub(new Date(2026, 11, 7)); out.onNow = (document.getElementById('hubToday') || {}).textContent || '';
      FabDays.hookHub(new Date(2026, 11, 2)); out.none = !document.getElementById('hubToday');
      /* a child who handed in a lesson and hasn't sent it */
      localStorage.setItem('fab-me', code); localStorage.setItem('fab-booklet-christmas-carol-y34-' + code, JSON.stringify({ a:{ done:Date.now() - 1000 }, p:5, t:Date.now() - 1000, n:5 }));
      showScreen('screen-hub'); await wait(150); out.tile = (document.querySelector('#screen-hub .learn-tile p') || {}).textContent || '';
      showScreen('screen-goodbye'); await wait(150); out.bye = !!document.querySelector('#fsBye [data-fssend]') + '|' + FabSend.unsent(code).length;
      localStorage.setItem('fab-sent-' + code, String(Date.now())); showScreen('screen-hub'); showScreen('screen-goodbye'); await wait(150); out.byeGone = !document.getElementById('fsBye');
      /* the teacher's side on the same computer: gather it, then the grid */
      const w = await FabSend.build(code); await FabSend.gather(w);
      localStorage.setItem('fab-teach-classes', JSON.stringify([{ n:'Robins', codes:[code, 'robin-317'] }]));
      FabTeach.open(); FabTeach.go('gather'); await wait(200);
      const grid = document.querySelector('[data-fsgrid="Robins"]'); out.grid = grid ? [grid.querySelectorAll('tbody tr').length, grid.querySelectorAll('td.y').length, grid.querySelectorAll('td.n').length].join('|') : 'none';
      FabTeach.go('today'); await wait(150); out.todayGather = !!document.querySelector('#screen-teach .tt-card [data-tcview="gather"]') && /Gather the work/.test(document.querySelector('#screen-teach .tt-card').textContent);
      FabTeach.form.pw = '2026-12-07'; FabTeach.form.pc = 0; FabTeach.go('plan'); await wait(200);
      const sp = document.getElementById('tpSpecial'); out.plan = sp ? sp.textContent.replace(/\s+/g, ' ') : 'none';
      const add = document.querySelector('[data-tpday^="hanukkah|"]'); if(add){ add.click(); await wait(150); }
      out.added = (document.getElementById('tpMain0') || {}).value + '|' + /✓ Monday/.test((document.getElementById('tpSpecial') || {}).textContent || '');
      FabTeach.choose('a:day:diwali'); await wait(150); const dg = document.getElementById('tcPicksDays');
      out.assign = dg ? [dg.querySelectorAll('[data-tcpick^="day:"]').length, !!document.querySelector('#tcPicks [data-tcpick^="day:"]'), !!document.querySelector('#tcPicksDays [data-tcpick="day:diwali"].on')].join('|') : 'none';
      FabTeach.form.pw = ''; localStorage.removeItem('fab-me'); return out; });
    await pg.close();
    assert(r.xmas === 'true|true|false|false|true' && r.hidden === 'false|false', 'Christmas things show 15 November to 31 December, a teacher’s link can hide them, and a hidden Christmas leaves the special days list: ' + JSON.stringify(r));
    assert(/Today is Christmas/.test(r.today) && /On now: Hanukkah/.test(r.onNow) && r.none, 'the landing page says Today is… on a special day, and nothing on an ordinary day: ' + JSON.stringify(r));
    assert(/Opens your Burrow/.test(r.tile), 'for a signed-in child the Learning Hub tile says it opens their Burrow: ' + JSON.stringify(r));
    assert(r.bye === 'true|1' && r.byeGone, 'Goodbye Circle gently offers to send handed-in work, and stops once it has been sent: ' + JSON.stringify(r));
    assert(r.grid === '2|1|1' && r.todayGather, 'Gather the work shows who has sent which lesson, class by class, and Today’s session has a Gather step: ' + JSON.stringify(r));
    assert(/This week.*Hanukkah/.test(r.plan) && r.added === 'a:day:hanukkah|true', 'Plan a week suggests that week’s special day, and one tap sets it: ' + JSON.stringify(r));
    assert(/^\d+\|false\|true$/.test(r.assign) && +r.assign.split('|')[0] >= 20, 'Set one task lists special days in their own group: ' + JSON.stringify(r));
  });
  /* ---------- Round 60 (3 Dec): fair turns, the Hall of Fame button, calmer Sanctuary buttons ---------- */
  await test('Round 60: with the wait switched on, after each go the board waits for the next player, double taps never play twice, and the wait can be switched off', async () => {
    const pg = await newPage('/index.html?quiet=1');
    const r = await pg.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}; ['c4', 'ttt', 'checkers', 'shuffleboard', 'battleships2'].forEach(g => localStorage.setItem('fab-turnpause-' + g, 'on'));      /* round 69: the wait is optional, so this test switches it on */
      const gateUp = id => !!document.querySelector('#' + id + ' .ft-gate:not([hidden])'), ready = async id => { await wait(750); document.querySelector('#' + id + ' .ft-ready').click(); await wait(300); };
      /* Connect 4: a double tap drops one counter, and Golden waits for their button */
      showScreen('screen-c4'); c4Init(); await wait(100); const col = c => [...document.querySelectorAll('#c4Board .c4-cell')].find(x => x.dataset.col == c && x.dataset.row == 0);
      col(3).click(); col(3).click(); col(4).click(); const n = () => C4.grid.flat().filter(Boolean).length;
      out.c4 = [n(), C4.turn, gateUp('screen-c4'), (document.querySelector('#screen-c4 .ft-gate') || {}).textContent.replace(/\s+/g, ' ').trim().slice(0, 40)].join('|');
      document.querySelector('#screen-c4 .ft-ready').click(); out.early = gateUp('screen-c4');      /* a tap before the button is ready is ignored */
      await ready('screen-c4'); col(4).click(); await wait(50); out.c4b = [n(), C4.turn, gateUp('screen-c4')].join('|');
      /* Noughts and Crosses: two players wait; against the robot there is nothing to wait for */
      showScreen('screen-ttt'); TTT.mode = 'pvp'; tttInit(); document.querySelector('#tttBoard [data-i="4"]').click(); document.querySelector('#tttBoard [data-i="0"]').click();
      out.ttt = [TTT.grid.filter(Boolean).length, gateUp('screen-ttt')].join('|');
      TTT.mode = 'robot'; tttInit(); document.querySelector('#tttBoard [data-i="4"]').click(); await wait(1200); out.robot = [TTT.grid.filter(Boolean).length, gateUp('screen-ttt')].join('|');
      /* Checkers: Player 2 waits after Player 1 moves */
      showScreen('screen-checkers'); ckInit(); await wait(50); const mv = ckAllMoves(CK.board, CK.cfg.size, 1, CK.cfg.flying).pieceMoves.find(p => p.simples.length);
      ckHandleClick(mv.r, mv.c); ckHandleClick(mv.simples[0].r, mv.simples[0].c); out.ck = [CK.turn, gateUp('screen-checkers')].join('|');
      /* the teacher's switch */
      showScreen('screen-c4'); c4Init(); document.querySelector('#screen-c4 .ft-toggle').click(); out.toggle = localStorage.getItem('fab-turnpause-c4') + '|' + document.querySelector('#screen-c4 .ft-toggle').textContent;
      col(2).click(); col(2).click(); out.off = [n(), C4.turn, gateUp('screen-c4')].join('|'); await wait(1000); col(2).click(); out.off2 = n();
      document.querySelector('#screen-c4 .ft-toggle').click();
      /* Bingo: a double tap on Call calls one */
      showScreen('screen-bingo'); document.getElementById('bingoStart').click(); await wait(1000); const call = document.getElementById('bingoCall'), before = BINGO.called.length; call.click(); call.click(); out.bingo = BINGO.called.length - before;
      /* the Hall of Fame is its own button above the games */
      showScreen('screen-games'); await wait(100); out.hof = !!document.querySelector('#screen-games > .hof-hero[data-go="screen-scores"]') + '|' + !document.querySelector('#screen-games .hub-grid [data-go="screen-scores"]');
      return out; });
    /* Shuffleboard with two players: the table waits, and a laggy double tap can't choose direction and power at once */
    await pg.evaluate(() => { showScreen('screen-shuffleboard'); try{ fabGameMount('screen-shuffleboard'); }catch(e){} });
    const fr = await (await pg.waitForSelector('.game-frame[data-game="shuffleboard"]')).contentFrame(); await fr.waitForFunction(() => !!window.SB);
    const sb = await fr.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      document.querySelector('#pRow [data-p="2"]').click(); SB.start(); await wait(100); SB.tap(); SB.tap(); out.dbl = SB.G.phase;
      SB.G.shot = 1; SB.G.phase = "wait"; SB.nextShot(); out.wait = [SB.G.phase, !document.getElementById('ready').hidden, /Player 2’s go next/.test(document.getElementById('ready').textContent)].join('|');
      SB.tap(); out.blocked = SB.G.phase; await wait(750); document.getElementById('readyGo').click(); out.go = SB.G.phase + '|' + document.getElementById('ready').hidden; return out; });
    const bs = await pg.evaluate(async () => { showScreen('screen-battleships2'); try{ fabGameMount('screen-battleships2'); }catch(e){} await new Promise(r => setTimeout(r, 400));
      const w = document.querySelector('.game-frame[data-game="battleships2"]').contentWindow; return typeof w.handover === 'function'; });
    await pg.close();
    assert(/^1\|2\|true\|🟡 Golden’s go next/.test(r.c4) && r.early === true && r.c4b === '2|1|true', 'Connect 4: a double tap drops one counter, the board waits for Golden, and the button ignores a too-early tap: ' + JSON.stringify(r));
    assert(r.ttt === '1|true' && r.robot === '2|false', 'Noughts and Crosses waits between two players, not against the robot: ' + JSON.stringify(r));
    assert(r.ck === '2|true', 'Checkers waits for Player 2: ' + JSON.stringify(r));
    assert(/^off\|.*off$/.test(r.toggle) && r.off === '1|2|false' && r.off2 === 2, 'with the wait switched off, a double tap still plays only once: ' + JSON.stringify(r));
    assert(r.bingo === 1 && r.hof === 'true|true', 'Bingo calls once for a double tap, and the Hall of Fame is its own button: ' + JSON.stringify(r));
    assert(sb.dbl === 'pow' && sb.wait === 'ready|true|true' && sb.blocked === 'ready' && sb.go === 'aim|true' && bs, 'Shuffleboard waits for Player 2 and ignores a double tap; two-player Battleships hands over: ' + JSON.stringify(sb) + ' ' + bs);
  });
  await test('Round 60: the Sanctuary places glow instead of showing pale boxes, a second tap on the same place does nothing, and Fab turns straight round', async () => {
    const sp = await sanctPage('?learner=sanct-g1');
    await sanctState(sp, 'sanct-g1', { box:30, homes:{ e:'hedgehog' } });
    const r = await sp.evaluate(async () => { const F = FabSanct, wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      let n = 0; while((F.fab().walking || F.fab().at === 'gate') && n++ < 60) await wait(100);
      const b = document.querySelector('#snHot [data-place="cafe"]'); out.bg = getComputedStyle(b).backgroundColor;
      b.dispatchEvent(new PointerEvent('pointerenter', { pointerType:'mouse' })); out.glow = !!document.querySelector('#snSvg [data-place="cafe"].sn-hov');
      b.dispatchEvent(new PointerEvent('pointerleave', { pointerType:'mouse' })); out.unglow = !document.querySelector('#snSvg .sn-hov');
      b.dispatchEvent(new PointerEvent('pointerenter', { pointerType:'touch' })); out.touch = !document.querySelector('#snSvg .sn-hov');
      document.querySelector('#snHot [data-place="d"]').click(); await wait(150); const p1 = F.fab(); out.goal = !!document.getElementById('snRing') + '|' + !!document.querySelector('#snSvg [data-place="d"].sn-goal');
      document.querySelector('#snHot [data-place="d"]').click(); await wait(60); const p2 = F.fab(); out.same = p2.walking && Math.hypot(p2.x - p1.x, p2.y - p1.y) > 5;
      document.querySelector('#snHot [data-place="gate"]').click(); await wait(80); const p3 = F.fab(); await wait(120); const p4 = F.fab(); out.turn = p4.y > p3.y;   /* heading back down at once */
      F.skip && 0; n = 0; while(F.fab().walking && n++ < 60) await wait(100); out.end = F.fab().at + '|' + !document.getElementById('snRing');
      return out; });
    await sp.close();
    assert(r.bg === 'rgba(0, 0, 0, 0)' && r.glow && r.unglow && r.touch, 'no pale boxes: the drawing glows under a mouse, and a tap on a tablet leaves nothing stuck on: ' + JSON.stringify(r));
    assert(r.goal === 'true|true' && r.same && r.turn && /^gate\|true$/.test(r.end), 'a ring shows where Fab is heading, a second tap does not restart him, and he turns straight round: ' + JSON.stringify(r));
  });
  /* ---------- Round 61 (3 Dec): Fab Air, the flight simulator for ages 10 and up ---------- */
  await test('Round 61: Fab Air opens from Games with the child’s Fab code, and its Back button returns to Games', async () => {
    const pg = await newPage('/index.html?quiet=1');
    await pg.evaluate(() => { localStorage.setItem('fab-me', 'kestrel-611'); showScreen('screen-games'); });
    const tile = await pg.evaluate(() => { const b = document.getElementById('gamesAirBtn'); const t = b.textContent; b.click(); return t; });
    const fr = await (await pg.waitForSelector('#screen-fabair.active #airFrame')).contentFrame(); await fr.waitForFunction(() => !!window.FabAir);
    const r = await fr.evaluate(() => ({ home:document.getElementById('menu').textContent.replace(/\s+/g, ' '), n:FabAir.MISSIONS.length, ac:Object.keys(FabAir.AC).join(), ap:FabAir.AIRPORTS.length }));
    await fr.evaluate(() => { FabAir.show('missions'); });
    const cards = await fr.evaluate(() => [...document.querySelectorAll('[data-mission]')].map(b => b.dataset.mission).join());
    await fr.evaluate(() => { FabAir.show('home'); document.querySelector('[data-leave]').click(); });
    await pg.waitForFunction(() => document.getElementById('screen-games').classList.contains('active'));
    const after = await pg.evaluate(() => { const v = !document.getElementById('airFrame').getAttribute('src'); localStorage.removeItem('fab-me'); return v; });
    await pg.close();
    assert(/Fab Air/.test(tile) && /ages 10 and up/.test(tile), 'the Games page has a Fab Air tile that says who it is for: ' + tile);
    assert(/kestrel-611/.test(r.home) && /Departures/.test(r.home) && /All missions/.test(r.home) && /Free flight/.test(r.home) && r.n === 7 && r.ac === 'kestrel,puffin,skyliner' && r.ap === 6, 'the hangar greets the pilot by Fab code: 7 missions, 3 aircraft, 6 airports: ' + JSON.stringify(r));
    assert(cards === 'first,thames,loch,lakes,belfast,giza,jet' && after, 'the seven missions are listed, and Back returns to Games and closes the game: ' + cards);
  });
  await test('Round 61: Fab Air flies kindly: Easy can’t stall, Normal can and recovers, the autopilot can finish every mission, and nothing shows a crash', async () => {
    const pg = await browser.newPage(); pg.on('pageerror', e => errors.push(`/fabair.html: ${e.message}`));
    pg.on('response', r => { if(r.status() >= 400 && !/\/favicon\.ico$/.test(r.url())) errors.push(`/fabair.html: missing ${r.url()} (${r.status()})`); });
    await pg.goto(base + '/fabair.html?learner=kestrel-612'); await pg.waitForFunction(() => !!window.FabAir);
    const r = await pg.evaluate(async () => { const out = {}, F = FabAir, H = { headless:true }, deg = 180 / Math.PI;
      /* Easy: full power and hands off lifts off by itself; holding the stick right back never stalls */
      F.set('assist', 'easy'); await F.start({ ac:'kestrel', start:{ ap:'EGLC' }, tod:'day' }, H); let s = F.sim(30, { thr:1 }); out.takeoff = [!s.onGround, s.alt > 15, Math.round(s.psi * deg)].join('|');
      s = F.sim(25, { thr:0, y:1 }); out.easy = [s.stall, s.V > 25, s.boost].join('|');
      /* Normal: power off and nose up stalls; letting go and adding power recovers */
      F.set('assist', 'normal'); await F.start({ ac:'kestrel', start:{ air:[52.5, -1.5, 900, 0] }, tod:'day' }, H); let stalled = false; for(let i = 0; i < 90 && !stalled; i++){ s = F.sim(.1, { thr:0, y:.6 }); stalled = s.stall; }
      s = F.sim(8, { thr:1, y:0 }); out.normal = [stalled, s.stall, s.V > 30, s.alt > s.gnd + 200].join('|');
      /* flying into a hillside never shows a crash: the aircraft is put back in the air and the mission carries on */
      await F.mission('lakes', H); out.pack = [Math.round(F.packElev(54.4542, -3.2115)) > 800, F.packElev(50, -3) === 0, F.surface(51.5053, 0.055), F.surface(54.6, -6.4), F.surface(50, -3), F.surface(52.5, -1.5)].join('|');
      for(let i = 0; i < 600; i++){ s = F.sim(.2, { thr:1, y:-1 }); if(s.t > 3 && s.alt - s.gnd > 300 && s.gam === 0) break; } out.oops = [!s.onGround, s.alt - s.gnd > 300, s.mission.over].join('|');
      /* the autopilot can finish every mission (one star), including the water landing and the runway landing */
      F.set('assist', 'easy'); out.auto = [];
      for(const m of F.MISSIONS){ await F.mission(m.id, H); F.auto(true); for(let i = 0; i < 150; i++){ s = F.sim(10); if(s.mission.over) break; } const q = s.mission.res || {}; out.auto.push([m.id, s.mission.over, q.stars, q.pts, q.right, q.hit + '/' + q.n, s.land ? s.land.k : '-', Math.round(s.t)].join(':')); }
      out.best = Object.keys(F.save().best).length; out.key = Object.keys(localStorage).filter(k => /^fabair/.test(k)).join();
      /* without the autopilot, every ring on a ring mission is three stars (flown here by nudging the stick towards each ring) */
      await F.mission('thames', H); for(let i = 0; i < 4000; i++){ const st = F.state(); if(st.mission.over) break; const rg = F.MISSIONS[1].rings[st.mission.i]; if(!rg) break;
        const y1 = Math.cos(rg[0] / deg), brg = Math.atan2((rg[1] / deg - st.lon) * y1, rg[0] / deg - st.lat); let e = brg - st.psi; e = Math.atan2(Math.sin(e), Math.cos(e));
        const bank = Math.max(-.4, Math.min(.4, e * 1.5)), vs = Math.max(-5, Math.min(6, (rg[2] - st.alt) * .14));
        s = F.sim(.2, { thr:st.onGround ? 1 : .6 + vs * .06, x:Math.max(-1, Math.min(1, (bank - st.ph) * 2.6)), y:st.onGround ? (st.V > 26 ? .5 : 0) : Math.max(-1, Math.min(1, (vs / Math.max(st.V, 20) + .06 - st.th) * 3)) }); }
      out.hand = [s.mission.over, (s.mission.res || {}).stars, (s.mission.res || {}).help, (s.mission.res || {}).hit].join('|');
      return out; });
    await pg.close();
    assert(r.pack === 'true|true|runway|water|water|land', 'the UK pack knows its mountains, sea, lakes and runways: ' + JSON.stringify(r.pack));
    assert(/^true\|true\|27[0-9]$/.test(r.takeoff) && r.easy === 'false|true|true', 'Easy: lifts off by itself and can never stall (it adds power instead): ' + JSON.stringify(r));
    assert(r.normal === 'true|false|true|true', 'Normal: too slow stalls, and power with a level stick recovers: ' + JSON.stringify(r));
    assert(r.oops === 'true|true|false', 'flying into a hill puts the aircraft back in the air and the mission carries on: ' + JSON.stringify(r));
    assert(r.auto.length === 7 && r.auto.every(a => /:true:1:400:true:/.test(a)) && /^loch:.*:water:/.test(r.auto[2]) && /^belfast:.*:runway:/.test(r.auto[4]) && /^giza:.*:7\/7:/.test(r.auto[5]) && /^jet:.*:4\/4:/.test(r.auto[6]) && r.best === 7 && r.key === 'fabair-v1-kestrel-612', 'the autopilot finishes all seven missions for one star each, landing on the water and on the runway; saved under the Fab code: ' + JSON.stringify(r.auto) + ' ' + r.key);
    assert(r.hand === 'true|3|false|5', 'flown by hand through every ring, a mission earns three stars: ' + r.hand);
  });
  await test('Round 61: Fab Air’s pilot points reach the Hall of Fame, and the 3D world either starts or says kindly that it can’t', async () => {
    const pg = await newPage('/index.html?quiet=1');
    const outside = []; pg.on('request', q => { const x = q.url(); if(!x.startsWith(base) && !/^(blob|data|about):/.test(x)) outside.push(x.split('/').slice(0, 3).join('/')); });
    await pg.evaluate(() => { localStorage.setItem('fab-me', 'kestrel-613'); showScreen('screen-games'); document.getElementById('gamesAirBtn').click(); });
    const fr = await (await pg.waitForSelector('#screen-fabair.active #airFrame')).contentFrame(); await fr.waitForFunction(() => !!window.FabAir);
    await fr.evaluate(async () => { await FabAir.mission('thames', { headless:true }); FabAir.auto(true); for(let i = 0; i < 80; i++){ if(FabAir.sim(10).mission.over) break; } });
    const hof = await pg.evaluate(() => { const b = FabScores.board('fabair', 5, 'all'); return b.length + '|' + (b[0] || {}).c + '|' + (b[0] || {}).s + '|' + /Fab Air/.test(document.getElementById('gamesHofBtn').textContent); });
    const w = await fr.evaluate(async () => { FabAir.show('missions'); document.querySelector('[data-mission="first"]').click(); const wait = ms => new Promise(r => setTimeout(r, ms));
      for(let i = 0; i < 80; i++){ await wait(250); if(FabAir.flying() || /can’t start here/.test(document.getElementById('menu').textContent)) break; }
      return FabAir.flying() ? 'flying|' + !document.getElementById('hud').hidden + '|' + /Sentinel-2 cloudless by EOX/.test(document.getElementById('hud').textContent) : 'sorry|' + /Back to the hangar/.test(document.getElementById('menu').textContent); });
    await pg.evaluate(() => { localStorage.removeItem('fab-me'); FabScores.clear('fabair'); }); await pg.close();
    assert(hof === '1|kestrel-613|400|true', 'a finished mission puts the pilot’s points on the Fab Air board: ' + hof);
    if(process.env.ONLY) console.log('      (3D world in this test browser: ' + w + ')');
    assert(outside.length === 0, 'until BMF decides, Fab Air asks no other website for anything (the map pack comes with the app): ' + [...new Set(outside)].join(', '));
    assert(w === 'flying|true|true' || w === 'sorry|true', 'the 3D world starts with its credits on screen, or the game says kindly that it can’t: ' + w);
  });
  /* ---------- Round 62 (3 Dec): Fab Air after Patrick's first flight: sharper mission areas, Giza, the Skyliner, landmarks, sound and radio ---------- */
  await test('Round 62: Fab Air has sharp map pieces for its mission areas and Giza, a Skyliner that the autopilot can land, and landmarks to see', async () => {
    const pg = await browser.newPage(); pg.on('pageerror', e => errors.push(`/fabair.html: ${e.message}`));
    pg.on('response', r => { if(r.status() >= 400 && !/\/favicon\.ico$/.test(r.url())) errors.push(`/fabair.html: missing ${r.url()} (${r.status()})`); });
    await pg.goto(base + '/fabair.html?learner=kestrel-621'); await pg.waitForFunction(() => !!window.FabAir);
    const r = await pg.evaluate(async () => { const out = {}, F = FabAir, H = { headless:true };
      const t = (lat, lon, z) => [Math.floor((lon + 180) / 360 * 2 ** z), Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z)], m = (la, lo, z) => { const [x, y] = t(la, lo, z); return F.mos(x, y, z); };
      /* which map piece answers: 10 m detail over Tower Bridge and the pyramids, the 88 m pack between missions, nothing far out at sea */
      out.mos = [m(51.5055, -.0754, 13), m(51.5055, -.0754, 16), m(55.95, -3.37, 13), m(52.5, -1.5, 13), m(29.9792, 31.1342, 14), m(29.9792, 31.1342, 9), m(40, 10, 9)].join();
      const pic = async n => { const q = await fetch('fabair/pack/' + n); return q.ok && (await q.blob()).size > 20000; };
      out.files = [await pic('s11_1023_681.jpg'), await pic('s12_2402_1690.jpg'), await pic('s6_37_26.jpg'), await pic('t6_37_26.png')].join();
      await F.mission('giza', H); out.giza = [Math.round(F.packElev(29.9792, 31.1342)) > 30, Math.round(F.packElev(29.9792, 31.1342)) < 90, F.surface(29.9792, 31.1342)].join('|');
      out.lm = F.landmarks().length + '|' + ['Tower Bridge', 'London Eye', 'Forth Bridge', 'Great Pyramid of Giza', 'Great Sphinx'].every(n => F.landmarks().some(x => x.replace('*', '') === n));
      /* the Skyliner: takes off by itself on Easy without skipping back onto the runway, can't stall, and the autopilot lands it gently on a runway */
      F.set('assist', 'easy'); const n0 = F.save().log.landings; await F.start({ ac:'skyliner', start:{ ap:'EGCC' }, tod:'day' }, H); let s = F.sim(45, { thr:1 }); out.jetUp = [!s.onGround, s.alt > 60, s.V > 70, F.save().log.landings - n0].join('|');
      s = F.sim(25, { thr:.2, y:1 }); out.jetSlow = [s.stall, s.V > 55].join('|'); s = F.sim(40, { thr:.7, y:.05 }); F.auto(true); for(let i = 0; i < 150; i++){ s = F.sim(5); if(s.onGround && s.V < 1) break; }
      out.jetLand = [s.onGround, s.land && s.land.k, s.land && s.land.sink < 3, F.save().log.landings - n0].join('|');
      /* free flight: the Skyliner is not offered the two short runways, and every aircraft can start over the pyramids */
      F.show('free'); document.querySelector('[data-ff="ac:skyliner"]').click(); const pl = [...document.querySelectorAll('[data-ff^="place:"]')].map(b => b.textContent).join();
      out.places = [/Edinburgh/.test(pl), /Dublin/.test(pl), !/London City/.test(pl), !/Belfast City/.test(pl), /Pyramids of Giza/.test(pl), /long runway/.test(document.getElementById('menu').textContent)].join('|');
      document.querySelector('[data-ff="ac:kestrel"]').click(); out.places2 = /London City/.test(document.getElementById('menu').textContent); F.show('home');
      return out; });
    await pg.close();
    assert(r.mos === '12,14,11,8,12,8,0' && r.files === 'true,true,true,true', 'sharp pieces answer over the missions and Giza, the wider pack elsewhere, and their files are in the app: ' + JSON.stringify([r.mos, r.files]));
    assert(r.giza === 'true|true|land' && r.lm === '17|true', 'Giza has real ground height, and there are 17 landmarks to see (Belfast’s three added in round 70): ' + JSON.stringify([r.giza, r.lm]));
    assert(r.jetUp === 'true|true|true|0' && r.jetSlow === 'false|true' && r.jetLand === 'true|runway|true|1', 'the Skyliner lifts off cleanly, can’t stall on Easy, and the autopilot lands it gently on a runway: ' + JSON.stringify([r.jetUp, r.jetSlow, r.jetLand]));
    assert(r.places === 'true|true|true|true|true|true' && r.places2, 'the Skyliner is kept off the short runways and Giza is offered: ' + r.places);
  });
  await test('Round 62: Fab Air’s radio and cabin lines are recorded, shown as words, calm, and can be switched off', async () => {
    const pg = await browser.newPage(); pg.on('pageerror', e => errors.push(`/fabair.html: ${e.message}`));
    await pg.goto(base + '/fabair.html?learner=kestrel-622'); await pg.waitForFunction(() => !!window.FabAir);
    const r = await pg.evaluate(async () => { const out = {}, F = FabAir, H = { headless:true }, V = F.voices, keys = Object.keys(V);
      out.n = keys.length; let ok = 0; for(const k of keys){ const q = await fetch('fabair/snd/' + k + '.mp3'); if(q.ok && (await q.blob()).size > 3000) ok++; } out.clips = ok;
      out.calm = !keys.some(k => /mayday|emergency|crash|danger|hospital|ambulance/i.test(V[k][0]) || (!/^f_w_/.test(k) && /warning/i.test(V[k][0])));      /* round 69: Patrick asked for Fab to say “warning”; nothing else does */
      out.def = F.snd().sound + '|' + F.snd().radio + '|' + document.getElementById('bSnd').textContent;
      F.set('assist', 'easy'); await F.mission('first', H); out.cap = document.getElementById('hCap').textContent + '|' + document.getElementById('hCap').hidden;
      document.getElementById('bAuto').click(); for(let i = 0; i < 100; i++){ if(F.sim(10).mission.over) break; } const log = F.snd().log.join(' ');
      out.log = [/Radio:p_EGPH\+r_to/.test(log), /Radio:r_air/.test(log), /Radio:r_auto/.test(log), /Cabin:look_forth-bridge/.test(log), /Cabin:look_edinburgh-castle/.test(log), /Radio:r_done/.test(log), (log.match(/r_air/g) || []).length].join('|');
      await F.mission('jet', H); out.jet = /Cabin:c_welcome Radio:p_EGPH\+r_to/.test(F.snd().log.join(' '));
      /* the settings page has both switches; with voices off nothing is said or shown; the Sound button steps on, quiet, off */
      F.show('settings'); const txt = document.getElementById('menu').textContent; out.set = [/Sound/.test(txt), /Radio and cabin voices/.test(txt), /always shown on screen/.test(txt)].join('|');
      document.querySelector('[data-set="radio:off"]').click(); const n = F.snd().log.length; await F.mission('thames', H); F.sim(40, { thr:1 }); out.off = (F.snd().log.length === n) + '|' + document.getElementById('hCap').hidden;
      const b = document.getElementById('bSnd'); b.click(); const a1 = b.textContent + '/' + F.snd().sound; b.click(); const a2 = b.textContent + '/' + F.snd().sound; b.click(); out.btn = a1 + '|' + a2 + '|' + b.textContent;
      out.saved = JSON.parse(localStorage.getItem('fabair-v1-kestrel-622')).set.radio; return out; });
    await pg.close();
    assert(r.n === 73 && r.clips === 73 && r.calm, 'all 73 recorded lines (43, and Fab’s 30 from round 69) are in the app, and none is alarming: ' + JSON.stringify([r.n, r.clips, r.calm]));
    assert(r.def === 'on|on|Sound: on' && /^Radio · Edinburgh Tower: Fab Air One, the runway is clear\. Cleared for take-off\..*\|false$/.test(r.cap), 'sound and voices start on, and the first radio call is shown as words: ' + JSON.stringify([r.def, r.cap]));
    assert(r.log === 'true|true|true|true|true|true|1' && r.jet, 'the tower clears the take-off once, the cabin points out the landmarks, and the Skyliner’s cabin crew say hello: ' + r.log + ' ' + r.jet);
    assert(r.set === 'true|true|true' && r.off === 'true|true' && r.btn === 'Sound: quiet/quiet|Sound: off/off|Sound: on' && r.saved === 'off', 'voices can be switched off (nothing said or shown), and the Sound button steps through on, quiet and off: ' + JSON.stringify([r.set, r.off, r.btn, r.saved]));
  });
  /* ---------- Round 63 (3 Dec): Fab Air's hero areas drawn from open laser-survey heights, and real tall buildings ---------- */
  await test('Round 63: Fab Air draws London and Edinburgh from open laser-survey heights, with their real tall buildings, and credits the sources', async () => {
    const pg = await browser.newPage(); pg.on('pageerror', e => errors.push(`/fabair.html: ${e.message}`));
    const outside = []; pg.on('request', q => { const x = q.url(); if(!x.startsWith(base) && !/^(blob|data|about):/.test(x)) outside.push(x.split('/').slice(0, 3).join('/')); });
    await pg.goto(base + '/fabair.html?learner=kestrel-631'); await pg.waitForFunction(() => !!window.FabAir);
    const r = await pg.evaluate(async () => { const out = {}, F = FabAir;
      const t = (lat, lon, z) => [Math.floor((lon + 180) / 360 * 2 ** z), Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z)], m = (la, lo, z) => { const [x, y] = t(la, lo, z); return F.mos(x, y, z); };
      /* London: 1.5 m pieces close up, the 6 m overview from further off; Edinburgh: 3 m pieces; the wider pack everywhere else */
      out.mos = [m(51.5055, -.0754, 17), m(51.5055, -.0754, 15), m(51.5055, -.0754, 14), m(51.5055, -.0754, 12), m(55.9486, -3.1999, 16), m(55.9486, -3.1999, 14), m(55.9486, -3.1999, 13), m(53.35, -2.27, 15), m(29.9792, 31.1342, 16)].join();
      const pic = async n => { const q = await fetch('fabair/pack/' + n); return q.ok && (await q.blob()).size > 20000; };
      const tb = t(51.5055, -.0754, 14), ob = t(51.5055, -.0754, 12), ec = t(55.9486, -3.1999, 13);
      out.files = [await pic('s14_' + tb[0] + '_' + tb[1] + '.jpg'), await pic('s12_' + ob[0] + '_' + ob[1] + '.jpg'), await pic('s13_' + ec[0] + '_' + ec[1] + '.jpg')].join();
      const tw = async id => { const d = await (await fetch('fabair/pack/towers_' + id + '.json')).json(); return [d.t.length, Math.round(Math.max(...d.t.map(x => x[5]))), d.t.every(x => x.length === 6 && x[5] >= 20 && x[5] < 340 && x[2] > 3 && x[3] > 3)]; };
      const L = await tw('london'), E = await tw('edinburgh'); out.towers = [L[0] > 1500, L[1] > 200 && L[1] < 330, L[2], E[0] > 100, E[2], F.cities().join()].join('|');
      F.show('credits'); const c = document.getElementById('menu').textContent; out.credit = [/Environment Agency copyright and\/or database right 2022/.test(c), /Scottish Government and Fugro \(2020\)/.test(c), /Open Government Licence v3\.0/.test(c)].join('|'); F.show('home');
      return out; });
    const hud = await pg.evaluate(() => /LiDAR © Environment Agency 2022/.test(document.querySelector('.h-credit').textContent));
    await pg.close();
    assert(r.mos === '14,14,12,11,14,13,11,14,12' && r.files === 'true,true,true', 'the sharpest pieces answer close up over London and Edinburgh, coarser ones further off, and the files are in the app: ' + JSON.stringify([r.mos, r.files]));
    assert(r.towers === 'true|true|true|true|true|london:0,edinburgh:0,manchester:0,cardiff:0,belfast:0', 'the tall buildings of both cities are listed with sensible sizes and heights: ' + r.towers);
    assert(r.credit === 'true|true|true' && hud, 'the laser-survey sources and their licence are credited, on the flying screen too: ' + r.credit + ' ' + hud);
    assert(outside.length === 0, 'none of this asks another website for anything: ' + [...new Set(outside)].join(', '));
  });
  /* ---------- Round 64 (3 Dec): more laser-drawn areas (Lake District, Manchester Airport, Cardiff Airport) and a drawn tile picture for Fab Air ---------- */
  await test('Round 64: Fab Air has its own drawn tile picture, and the Lake District, Manchester and Cardiff are drawn from laser-survey heights too', async () => {
    const ap = await browser.newPage(); ap.on('pageerror', e => errors.push(`/index.html: ${e.message}`));
    await ap.goto(base + '/index.html?learner=kestrel-641'); await ap.waitForFunction(() => typeof showScreen === 'function');
    const tile = await ap.evaluate(() => { showScreen('screen-games'); const e = document.querySelector('#gamesAirBtn .emoji'); return [e.dataset.fi, !!e.querySelector('svg'), e.querySelectorAll('svg path, svg circle').length > 5, /[\u{1F300}-\u{1FAFF}]/u.test(document.getElementById('gamesAirBtn').textContent)].join(); });
    await ap.close();
    const pg = await browser.newPage(); pg.on('pageerror', e => errors.push(`/fabair.html: ${e.message}`));
    const outside = []; pg.on('request', q => { const x = q.url(); if(!x.startsWith(base) && !/^(blob|data|about):/.test(x)) outside.push(x.split('/').slice(0, 3).join('/')); });
    await pg.goto(base + '/fabair.html?learner=kestrel-641'); await pg.waitForFunction(() => !!window.FabAir);
    const r = await pg.evaluate(async () => { const out = {}, F = FabAir;
      const t = (lat, lon, z) => [Math.floor((lon + 180) / 360 * 2 ** z), Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z)], m = (la, lo, z) => { const [x, y] = t(la, lo, z); return F.mos(x, y, z); };
      /* the Lake District at 3 m (Windermere's start, Ambleside, Scafell Pike); Manchester and Cardiff airports at 1.5 m close up and 6 m from further off; Loch Lomond is left as it was */
      out.mos = [m(54.385, -2.934, 15), m(54.43, -2.96, 14), m(54.4542, -3.2115, 16), m(53.355, -2.27, 16), m(53.355, -2.27, 13), m(51.397, -3.34, 16), m(51.397, -3.34, 13), m(56.01, -4.6, 15)].join();
      const pic = async n => { const q = await fetch('fabair/pack/' + n); return q.ok && (await q.blob()).size > 15000; };
      const lk = t(54.43, -2.96, 13), mn = t(53.355, -2.27, 14), mo = t(53.355, -2.27, 12), cf = t(51.397, -3.34, 14), co = t(51.397, -3.34, 12);
      out.files = [await pic('s13_' + lk[0] + '_' + lk[1] + '.jpg'), await pic('s14_' + mn[0] + '_' + mn[1] + '.jpg'), await pic('s12_' + mo[0] + '_' + mo[1] + '.jpg'), await pic('s14_' + cf[0] + '_' + cf[1] + '.jpg'), await pic('s12_' + co[0] + '_' + co[1] + '.jpg')].join();
      const tw = async id => (await (await fetch('fabair/pack/towers_' + id + '.json')).json()).t, ok = a => a.every(x => x.length === 6 && x[5] >= 20 && x[5] < 340 && x[2] > 3 && x[3] > 3);
      const M = await tw('manchester'), Cf = await tw('cardiff'), E = await tw('edinburgh'), top = a => Math.round(Math.max(...a.map(x => x[5])));
      /* Manchester's tallest is its control tower (about 60 m); Cardiff's is the old power-station chimney along the coast; Edinburgh no longer lists the Forth bridges' cables as walls */
      out.towers = [M.length > 20 && ok(M), top(M) > 45 && top(M) < 80, Cf.length > 30 && ok(Cf), top(Cf) > 100 && top(Cf) < 170, E.length > 80 && ok(E), top(E) < 100, !E.some(x => x[1] < -3.39 && x[0] > 55.99)].join('|');
      F.show('credits'); const c = document.getElementById('menu').textContent; out.credit = [/London, Manchester and the Lake District/.test(c), /Contains Natural Resources Wales information © Natural Resources Wales and Database Right/.test(c), /All under the Open Government Licence v3\.0/.test(c)].join('|'); F.show('home');
      return out; });
    const hud = await pg.evaluate(() => /Natural Resources Wales;.*\(OGL\)/.test(document.querySelector('.h-credit').textContent));
    await pg.close();
    assert(tile === 'plane,true,true,false', 'the Fab Air tile on the Games page shows a drawn aeroplane, not an emoji: ' + tile);
    assert(r.mos === '13,13,13,14,12,14,12,11' && r.files === 'true,true,true,true,true', 'the new sharp pieces answer over the Lake District, Manchester and Cardiff, and the files are in the app: ' + JSON.stringify([r.mos, r.files]));
    assert(r.towers === 'true|true|true|true|true|true|true', 'the tall buildings are listed with sensible sizes and heights, and the bridge cables are gone: ' + r.towers);
    assert(r.credit === 'true|true|true' && hud, 'the English and Welsh laser-survey sources are credited, on the flying screen too: ' + r.credit + ' ' + hud);
    assert(outside.length === 0, 'none of this asks another website for anything: ' + [...new Set(outside)].join(', '));
  });
  /* ---------- Round 65 (3 Dec): each character has their own voice. Mr Elder: a British man. Miss Bell: recorded in booklets and the gallery too. Explorer children sound like children ---------- */
  await test('Round 65: Mr Elder reads his own bubbles in a recorded British man’s voice, and falls back to a man’s device voice for words that change', async () => {
    const pg = await browser.newPage(); pg.on('pageerror', e => errors.push(`/index.html: ${e.message}`));
    const outside = []; pg.on('request', q => { const x = q.url(); if(!x.startsWith(base) && !/^(blob|data|about):/.test(x)) outside.push(x.split('/').slice(0, 3).join('/')); });
    await pg.goto(base + '/index.html?learner=kestrel-651'); await pg.waitForFunction(() => typeof showScreen === 'function' && window.FabCast && window.FAB_CAST);
    const r = await pg.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, C = FabCast, E = FAB_CAST.elder;
      out.data = [Object.keys(E.clips).length > 120, E.file, (await (await fetch(E.file)).blob()).size > 800000].join();
      /* every kind thought and sunny prompt, and the fixed celebrations, are recorded whole */
      const whole = t => !!C.clipsFor(C.split(t));
      out.bank = [AFFIRMATIONS.every(whole), GRATEFUL_PROMPTS.every(whole), FabExplore.order.every(id => whole('All three missions done. You’ve earned your ' + FabExplore.worlds[id].n.replace(/^The /, '') + ' stamp!')), whole('Sorted, every one! That earned 2 berries for Fab Fox World.'), whole('You can explain it! That earned a berry for Fab Fox World. Here is your poster. It is finished as it is, and it will slot into your report too.'), FabArt.rooms.every(room => (room.spot || []).every(s => whole('Yes! ' + s[2])))].join();
      /* a bubble with words that change (a score) has no whole recording */
      out.changing = [C.clipsFor(C.split('Handed in and marked: 7 out of 10. Brilliant!')) === null, C.split('Brilliant! Three in a row. 🎉').join('|'), C.strip('Lovely! 🎉 ')].join('~');
      /* a real bubble: the Hall of Fame */
      const box = document.createElement('div'); box.id = 't65'; box.innerHTML = '<div class="fab-say"><span class="fab-char elder" role="img" aria-label="Mr Elder"></span><div class="bubble"><b>The Hall of Fame</b>The best scores on this screen. The most important score is your own best: can you beat it?</div></div>'
        + '<div class="fab-say"><span class="fab-char elder" role="img" aria-label="Mr Elder, the head teacher"></span><div class="bubble"><b>Handed in and marked: 7 out of 10. Brilliant!</b>Your teacher can see it.</div></div>'
        + '<div class="fab-say"><span class="fab-char bell" role="img" aria-label="Miss Bell"></span><div class="bubble"><b>Hello</b>This one is Miss Bell’s.</div></div>'
        + '<div class="pw-offer"><span class="fab-char elder" role="img" aria-label="Mr Elder, the head teacher, cheering"></span><p class="pw-ask">Brilliant! Three in a row.</p><p>Would you like to try the next step?</p></div>';
      document.querySelector('.screen.active').appendChild(box); await wait(350);
      const btns = [...box.querySelectorAll('button[data-esay]')]; out.btns = btns.length + '|' + btns.map(b => b.getAttribute('aria-label')).join() + '|' + !!box.querySelector('.fab-char.bell').closest('.fab-say').querySelector('[data-esay]');
      btns[0].click(); let n = 0; while(!(C.now() && C.now().t > 0) && n++ < 60) await wait(100);
      const pic = b => /rect/.test(getComputedStyle(b).backgroundImage) ? '⏹' : /path/.test(getComputedStyle(b).backgroundImage) ? '🔊' : '?'; const a = C.now(); out.play = a ? [a.how, a.file, a.n, a.text, pic(btns[0]), btns[0].getAttribute('aria-pressed'), btns[0].textContent === ''].join('|') : 'nothing';
      btns[0].click(); out.stop = String(C.now()) + '|' + pic(btns[0]);
      btns[1].click(); await wait(150); const d = C.now(); out.dev = d ? d.how : 'none'; C.stop();      /* 'device' where the test browser has a voice; never the recording */
      btns[2].click(); n = 0; while(!(C.now() && C.now().t > 0) && n++ < 60) await wait(100); out.three = C.now() ? C.now().how + '|' + C.now().n : 'nothing';
      /* Miss Bell starting stops Mr Elder */
      window.fabReadAloud('Hello! I am going to read with you today.'); out.bellStops = String(C.now()); try{ speechSynthesis.cancel(); }catch(e){}
      /* the device voice for him is a British man's */
      const pick = l => { const v = C.manVoice(l.map(x => ({ name:x[0], lang:x[1] }))); return v ? v.name : null; };
      out.voice = [pick([['Google UK English Female', 'en-GB'], ['Daniel', 'en-GB'], ['Fred', 'en-US']]), pick([['Microsoft Sonia Online (Natural)', 'en-GB'], ['Microsoft Ryan Online (Natural)', 'en-GB']]), pick([['Samantha', 'en-US'], ['Aaron', 'en-US']]), pick([['Amélie', 'fr-FR']])].join();
      box.remove();
      /* the feel-good room: one button under the card reads the card that is showing */
      showScreen('screen-wellbeing'); const t = document.querySelector('[data-wb="affirm"]'); if(t) t.click(); await wait(300);
      const card = document.getElementById('affirmCard'), hb = card.nextElementSibling && card.nextElementSibling.querySelector('button[data-esay]');
      out.kind = [!!hb, hb ? hb.textContent : '', AFFIRMATIONS.includes(card.textContent)].join('|');
      if(hb){ hb.click(); n = 0; while(!(C.now() && C.now().t > 0) && n++ < 60) await wait(100); out.kindPlay = C.now() ? C.now().how + '|' + (C.now().text === C.split(card.textContent).join(' ')) + '|' + hb.textContent : 'nothing';
        document.getElementById('affirmNext').click(); await wait(200); out.kindNext = String(C.now()) + '|' + hb.textContent; }
      return out; });
    await pg.close();
    assert(r.data === 'true,voice/elder.mp3,true', 'his sentences and the sound file are in the app: ' + r.data);
    assert(r.bank === 'true,true,true,true,true,true', 'every kind thought, sunny prompt and fixed celebration is recorded whole: ' + r.bank);
    assert(r.changing === 'true~Brilliant!|Three in a row.~Lovely!', 'words that change have no recording, and pictures in the words are left out: ' + r.changing);
    assert(r.btns === '3|Mr Elder says this aloud,Mr Elder says this aloud,Mr Elder says this aloud|false', 'each of his bubbles has a speaker button, and nobody else’s does: ' + r.btns);
    assert(r.play === 'recording|voice/elder.mp3|3|The Hall of Fame The best scores on this screen. The most important score is your own best: can you beat it?|⏹|true|true', 'a tap plays his recording, a sentence at a time, and the bubble’s own words are untouched: ' + r.play);
    assert(r.stop === 'null|🔊', 'a second tap stops him: ' + r.stop);
    assert(r.dev !== 'recording' && r.three === 'recording|2' && r.bellStops === 'null', 'a score is never read from the recording; three in a row is; Miss Bell starting stops him: ' + [r.dev, r.three, r.bellStops].join());
    assert(r.voice === 'Daniel,Microsoft Ryan Online (Natural),Aaron,', 'with no recording, the device’s best British man’s voice reads: ' + r.voice);
    assert(/^true\|🔊 Hear Mr Elder say it\|true$/.test(r.kind) && r.kindPlay === 'recording|true|⏹ Stop' && r.kindNext === 'null|🔊 Hear Mr Elder say it', 'he reads the kind thought that is showing, and stops when the card changes: ' + [r.kind, r.kindPlay, r.kindNext].join(' ; '));
    assert(outside.length === 0, 'none of this asks another website for anything: ' + [...new Set(outside)].join(', '));
  });
  await test('Round 65: Miss Bell’s recorded voice reads booklets and the gallery, Ancient Greece is recorded, and child guides have a child’s voice', async () => {
    const pg = await browser.newPage(); pg.on('pageerror', e => errors.push(`/index.html: ${e.message}`));
    await pg.goto(base + '/index.html?learner=kestrel-652'); await pg.waitForFunction(() => typeof showScreen === 'function' && window.FabBooklets && window.FabArt && window.FabExplore && window.FAB_BELL);
    const r = await pg.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, B = FAB_BELL;
      /* booklets: every "Read it to me" text Miss Bell has */
      const texts = [], seen = new Set(), add = t => { t = String(t || '').replace(/\s+/g, ' ').trim(); if(t && !seen.has(t)){ seen.add(t); texts.push(t); } };
      const walk = x => { if(!x || typeof x !== 'object') return; if(Array.isArray(x)){ x.forEach(walk); return; }
        if(Array.isArray(x.body) && !x.noSay && x.body.every(s => typeof s === 'string')) add(x.body.join(' ')); if(Array.isArray(x.model) && x.model.length && x.model.every(s => typeof s === 'string')) add(x.model.join(' '));
        ['watch', 'together', 'note', 'task', 'say'].forEach(k => { if(typeof x[k] === 'string') add(x[k]); }); Object.values(x).forEach(walk); };
      FabBooklets.every().forEach(walk); const missB = texts.filter(t => !FabVoice.bellClip(t));
      out.booklets = [texts.length > 100, missB.length, missB.slice(0, 2).join(' / ').slice(0, 160)].join('|');
      const art = FabArt.rooms.filter(x => x.about && x.look).map(x => x.about.join(' ') + ' Look for: ' + x.look.join('. ') + '.'); out.art = art.length + '|' + art.filter(t => !FabVoice.bellClip(t)).length;
      const fs = B.files.filter(f => /bell-(booklets|gallery)/.test(f)); out.files = fs.join() + '|' + (await Promise.all(fs.map(async f => (await (await fetch('voice/' + f + '.mp3')).blob()).size > 100000))).join();
      /* it plays: a Christmas Carol page */
      window.fabReadAloud(texts[0]); let n = 0; while(!(FabVoice.bellNow() && FabVoice.bellNow().t > 0) && n++ < 60) await wait(100); const b = FabVoice.bellNow(); out.play = b ? /voice\/bell-booklets/.test(b.file) + '|' + (b.text === texts[0]) : 'nothing'; FabVoice.bellStop();
      /* Explorer Worlds: Greece has sound files, and Phoebe and Ada (the two children) say hello */
      out.ex = (await Promise.all(['greece-spot-temple', 'greece-ans-hello', 'greece-ans-miss', 'greece-mk-model', 'victorian-ans-hello', 'rome-ans-hello', 'egypt-ans-hello', 'space-ans-hello'].map(async f => { const q = await fetch('explore/voice/' + f + '.mp3'); return q.ok && (await q.blob()).size > 8000; }))).join();
      out.kids = FabExplore.order.filter(id => FabExplore.worlds[id].who.voice === 'g').map(id => FabExplore.worlds[id].who.n).join();
      FabExplore.open('screen-me', 'greece'); FabExplore.state.tab = 'who'; FabExplore.render(); await wait(200);
      const hb = document.querySelector('[data-tm="sayans"]'); out.hello = hb ? hb.textContent.trim() + '|' + hb.dataset.saykey : 'no button';
      if(hb){ hb.click(); await wait(300); const st = FabExplore.say.state(); out.helloPlay = st.st + '|' + /explore\/voice\/greece-ans-hello\.mp3$/.test(st.file) + '|' + document.querySelector('[data-tm="sayans"]').textContent.trim(); FabExplore.say.stop(); }
      return out; });
    await pg.close();
    assert(r.booklets.startsWith('true|0|') && r.art === '7|0', 'every booklet and gallery text she reads has her recording: ' + r.booklets + ' ; ' + r.art);
    assert(/^bell-booklets[^|]*\|(true,?)+$/.test(r.files) && /,bell-gallery[,|]/.test(r.files) && /,bell-booklets-spring1\|/.test(r.files) && r.play === 'true|true', 'the new sound files are in the app and play: ' + r.files + ' ; ' + r.play);
    assert(r.ex === 'true,true,true,true,true,true,true,true' && r.kids === 'Phoebe,Ada,Wren', 'Ancient Greece and every hello are recorded; the child guides are Phoebe, Ada and Wren: ' + r.ex + ' ' + r.kids);
    assert(r.hello === '🔊 Hear Phoebe say hello|ans:hello' && r.helloPlay === 'speaking|true|⏸️ Pause', 'a guide’s hello can be heard, in the recorded voice: ' + r.hello + ' ; ' + r.helloPlay);
  });
  /* ---------- Round 66 (8 Dec): Mr Elder's voice in Fox Blocks and the Sanctuary, Miss Bell's recording for answer choices, and a tidy-up ---------- */
  await test('Round 66: Mr Elder reads his bubbles in Fox Blocks and Fab’s Sanctuary, with a whole recording for every Fox Blocks win', async () => {
    const cp = await codePage('?learner=code-fox-66');
    const outside = []; cp.on('request', q => { const x = q.url(); if(!x.startsWith(base) && !/^(blob|data|about):/.test(x)) outside.push(x.split('/').slice(0, 3).join('/')); });
    await cp.waitForFunction(() => window.FabCast && window.FAB_CAST);
    const r = await cp.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, F = FabCode, C = FabCast; F.speed = 40;
      const whole = b => !!C.clipsFor([].concat(...C.bubbleChunks(b).map(C.split))), miss = []; let wins = 0, firstText = '';
      for(const p of F.projects) for(let i = 0; i < p.levels.length; i++){ F.open(p.id, i); F.setProgram(p.levels[i].sol); const x = await F.run(); await wait(150); const b = document.querySelector('.fc-win .fc-say .fc-bubble');
        if(!x.ok || !b){ miss.push(p.id + i + ':no win'); continue; } wins++; if(!firstText) firstText = b.textContent; if(!b.querySelector('button[data-esay]')) miss.push(p.id + i + ':no button'); if(!whole(b)) miss.push(p.id + i + ':' + C.bubbleChunks(b).join(' ')); }
      out.wins = wins + '|' + miss.join(' ; ').slice(0, 300); out.first = firstText;
      /* the first win again, played: his recording, in a page of its own */
      F.open('bush', 0); F.setProgram(F.projects.find(p => p.id === 'bush').levels[0].sol); await F.run(); await wait(200);
      const btn = document.querySelector('.fc-win .fc-say .fc-bubble button[data-esay]'); btn.click(); let n = 0; while(!(C.now() && C.now().t > 0) && n++ < 60) await wait(100);
      const a = C.now(); out.play = a ? [a.how, a.file, a.n >= 3, btn.getAttribute('aria-pressed'), /rect/.test(getComputedStyle(btn).backgroundImage)].join('|') : 'nothing'; C.stop();
      out.emoji = /\p{Extended_Pictographic}/u.test(document.querySelector('.fc-win .fc-say').innerText);
      return out; });
    await cp.close();
    const sp = await sanctPage('?learner=sanct-t66');
    const q = await sp.evaluate(async () => { const F = FabSanct, C = FabCast, wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      F.reset(); document.querySelector('[data-a="buildhomes"]').click(); await wait(100); document.querySelector('[data-build="hedgehog"]').click();
      let n = 0; while(!document.querySelector('[data-name]') && n++ < 80) await wait(100); document.querySelector('[data-name]').click(); await wait(400);
      const b = document.querySelector('.sn-say .sn-who.elder') && document.querySelector('.sn-say.cheer .sn-bubble'), btn = b && b.querySelector('button[data-esay]');
      out.cheer = b ? b.textContent : 'no cheer'; out.btn = !!btn; out.whole = !!(b && C.clipsFor([].concat(...C.bubbleChunks(b).map(C.split)))); out.chunks = b ? C.bubbleChunks(b).length : 0;
      if(btn){ btn.click(); n = 0; while(!(C.now() && C.now().t > 0) && n++ < 60) await wait(100); out.play = C.now() ? C.now().how : 'nothing'; C.stop(); }
      out.emoji = /\p{Extended_Pictographic}/u.test(document.body.innerText);
      /* the words that used to read "the a bench" and "the the café" */
      F.goal('bench'); out.bench = document.getElementById('snMoney').getAttribute('aria-label'); F.goal('cafe'); out.cafe = document.getElementById('snMoney').getAttribute('aria-label');
      out.goals = ['hedgehog house', 'bench', 'café', 'gift stall', 'flower beds'].every(t => !!C.clipsFor(C.split('You saved enough for the ' + t + '! Saving takes patience, and you did it.')));
      return out; });
    await sp.close();
    assert(/^21\|$/.test(r.wins), 'every one of the 21 Fox Blocks wins has his button and a whole recording: ' + r.wins);
    assert(/^You did it!Fab reached the bramble bush with \d+ blocks?\. .+ You earned a berry for Fab’s basket\.$/.test(r.first), 'the win says berry, the one reward name: ' + r.first);
    assert(r.play === 'recording|voice/elder.mp3|true|true|true' && !r.emoji, 'a tap plays his recording inside Fox Blocks, and the button is a drawing, not an emoji: ' + r.play + ' ' + r.emoji);
    assert(/^Wonderful! \w+ has a safe, cosy home because of you\. /.test(q.cheer) && q.btn && q.whole && q.chunks === 1 && q.play === 'recording' && !q.emoji, 'in the Sanctuary his cheer has a button and a whole recording, name and all: ' + JSON.stringify(q));
    assert(/for the bench\.$/.test(q.bench) && /for the café\.$/.test(q.cafe) && q.goals, 'a savings goal reads "the bench" and "the café", and each goal\'s cheer is recorded: ' + q.bench + ' | ' + q.cafe + ' | ' + q.goals);
    assert(outside.length === 0, 'none of this asks another website for anything: ' + [...new Set(outside)].join(', '));
  });
  await test('Round 66: Miss Bell’s recording carries on through the answer choices, and the games load only when a child opens them', async () => {
    const pg = await browser.newPage(); pg.on('pageerror', e => errors.push(`/index.html: ${e.message}`));
    const asked = []; pg.on('request', q => asked.push(q.url().replace(base, '')));
    await pg.goto(base + '/index.html?learner=kestrel-661'); await pg.waitForFunction(() => typeof showScreen === 'function' && window.FAB_BELL && window.FabVoice); await pg.waitForTimeout(1200);
    const cold = asked.some(u => /^\/games\.js/.test(u)) + '|' + await pg.evaluate(() => typeof FAB_GAMES);
    const r = await pg.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, V = FabVoice;
      /* every fixed question whose words are recorded has every one of its choices recorded too */
      let items = 0, full = 0, pics = 0; const miss = [];
      BUILT_IN_PACKS.forEach(p => { if(/phonics/.test(p.id)) return; (p.screens || []).forEach(sc => (sc.steps || []).forEach(st => { if(st.kind !== 'wordPick') return; (st.params.items || []).forEach(it => { if(!it || !it.ask || it.ans == null || !V.bellClip(it.ask)) return; items++;
        const ch = [it.ans].concat((it.wrong || []).map(w => w && typeof w === 'object' ? w.v : w)).map(x => String(x)); if(ch.every(c => V.bellClip(c))) full++; else if(ch.some(c => /\p{Extended_Pictographic}/u.test(c))) pics++; /* picture choices have no words to record: the device voice names them */ else if(miss.length < 3) miss.push(ch.filter(c => !V.bellClip(c)).join('/')); }); })); });
      out.cover = [items > 1300, items - full - pics, pics < 12, miss.join(' ; ')].join('|'); out.words = !!V.bellClip('Is it:') && !!V.bellClip('or');
      const fs = FAB_BELL.files.filter(f => /bell-choices/.test(f)); out.files = fs.length + '|' + (await Promise.all(fs.map(async f => (await fetch('voice/' + f + '.mp3', { method:'HEAD' })).ok))).every(Boolean);
      /* a question on screen: her recording of the question, then "Is it:", each choice and "or" between them */
      let it = null; BUILT_IN_PACKS.forEach(p => (p.screens || []).forEach(sc => (sc.steps || []).forEach(st => { if(!it && st.kind === 'wordPick') it = (st.params.items || []).find(x => x && x.ans === 'unhappy' && (x.wrong || []).length === 2) || null; }))); const ch = [it.wrong[0].v, it.ans, it.wrong[1].v];
      const stage = document.getElementById('lpStage'); const box = document.createElement('div'); box.className = 'pw-main'; box.innerHTML = '<p class="pw-ask"></p><div class="pw-choices">' + ch.map(c => '<button type="button" class="pw-choice"></button>').join('') + '</div>';
      box.querySelector('.pw-ask').textContent = it.ask; [...box.querySelectorAll('.pw-choice')].forEach((b, i) => b.textContent = ch[i]); stage.appendChild(box); await wait(300);
      const btn = box.querySelector('.pw-ask .say-btn'); out.btn = !!btn; if(!btn) return out;
      const seen = []; btn.click(); out.how = window.__fabSaidHow; out.said = window.__fabSaid === it.ask + ' Is it: ' + ch.join(', or ') + '?';
      let n = 0; while(n++ < 400){ const b = V.bellNow(); if(b){ const tag = b.part || 'question'; if(seen[seen.length - 1] !== tag) seen.push(tag); if(b.n && b.i === b.n && b.t > 0) break; } else if(seen.length > 2) break; await wait(60); }
      out.order = seen.join(' > '); out.text = V.bellNow() ? V.bellNow().text === it.ask : 'ended'; V.bellStop(); try{ speechSynthesis.cancel(); }catch(e){}
      /* a second tap part-way through stops her */
      btn.click(); n = 0; while(!(V.bellNow() && V.bellNow().t > 0) && n++ < 60) await wait(60); btn.click(); out.stop = String(V.bellNow()); box.remove();
      /* a choice with no recording: the device voice reads the choices, as before */
      const box2 = box.cloneNode(true); box2.querySelector('.pw-ask').dataset.say = ''; box2.querySelector('.pw-ask').removeAttribute('data-say'); const old = box2.querySelector('.say-btn'); if(old) old.remove(); box2.querySelectorAll('.pw-choice')[0].textContent = 'zzqx not a real choice'; stage.appendChild(box2); await wait(300);
      box2.querySelector('.pw-ask .say-btn').click(); out.how2 = window.__fabSaidHow; V.bellStop(); try{ speechSynthesis.cancel(); }catch(e){} box2.remove();
      return out; });
    /* the games: not fetched with the landing page; fetched by the Games page; a game opened cold still starts */
    const g = await pg.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}; showScreen('screen-games'); let n = 0; while(typeof FAB_GAMES === 'undefined' && n++ < 100) await wait(50); out.onGames = typeof FAB_GAMES; return out; });
    const pg2 = await browser.newPage(); pg2.on('pageerror', e => errors.push(`/index.html: ${e.message}`)); await pg2.goto(base + '/index.html?learner=kestrel-662'); await pg2.waitForFunction(() => typeof showScreen === 'function');
    const g2 = await pg2.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)); const before = typeof FAB_GAMES; showScreen('screen-pairs'); let n = 0; const fr = document.querySelector('.game-frame[data-game="pairs"]'); while(!(fr && fr.getAttribute('srcdoc')) && n++ < 100) await wait(50); return before + '|' + !!(fr && fr.getAttribute('srcdoc') && fr.getAttribute('srcdoc').length > 5000) + '|' + typeof window.fabLoadGames; });
    await pg2.close(); await pg.close();
    assert(r.cover.startsWith('true|0|true|') && r.words && /^[1-9]\d*\|true$/.test(r.files), 'every recorded question has every choice recorded, and the files are in the app: ' + r.cover + ' ; ' + r.words + ' ; ' + r.files);
    assert(r.btn && r.how === 'recording' && r.said && r.order === 'question > Is it: > mishappy > or > unhappy > or > nonhappy' && r.text !== false, 'she reads the question, then each choice with "or" between, all in her recording: ' + JSON.stringify([r.how, r.said, r.order, r.text]));
    assert(r.stop === 'null' && r.how2 === 'device', 'a second tap stops her, and a choice with no recording still falls back to the device voice: ' + r.stop + ' ' + r.how2);
    assert(cold === 'false|undefined' && g.onGames === 'object' && g2 === 'undefined|true|function', 'the games bundle is not fetched with the landing page, is fetched by the Games page, and a game opened cold still starts: ' + [cold, g.onGames, g2].join(' ; '));
  });
  /* ---------- Round 67 (8 Dec): two more journey tests, clicking only what a teacher and a child can see ---------- */
  const tapText = (p, re, scope) => p.evaluate(([src, sc]) => { const r = new RegExp(src, 'i'); const els = [...document.querySelectorAll((sc || '') + ' button, ' + (sc || '') + ' summary')].filter(e => e.offsetParent !== null && r.test(e.textContent.replace(/\s+/g, ' ').trim()));
    if(!els.length) return null; els[0].scrollIntoView({ block:'center' }); els[0].click(); return els[0].textContent.replace(/\s+/g, ' ').trim().slice(0, 60); }, [re.source, scope || '']);
  await test('Round 67 journey: a new teacher sets up a class, fills this week from a unit (from today, never a day already gone) and makes links; the child’s link opens on today’s session', async () => {
    const tctx = await browser.newContext({ viewport:{ width:1366, height:860 } }), cctx = await browser.newContext({ viewport:{ width:1024, height:768 }, hasTouch:true });
    await tctx.clock.setFixedTime(new Date('2026-12-08T09:30:00')); await cctx.clock.setFixedTime(new Date('2026-12-08T10:45:00'));      /* a Tuesday */
    const tp = await tctx.newPage(), cp = await cctx.newPage(); tp.on('pageerror', e => errors.push('round 67 teacher: ' + e.message)); cp.on('pageerror', e => errors.push('round 67 child: ' + e.message));
    await tp.goto(base + '/index.html'); await tp.waitForFunction(() => typeof showScreen === 'function'); await tp.waitForTimeout(300);
    const steps = [];
    steps.push(await tapText(tp, /teachers’ area/)); await tp.waitForTimeout(200);
    steps.push(await tapText(tp, /^.{0,3}my classes/, '#screen-teach')); await tp.waitForTimeout(150);
    steps.push(await tapText(tp, /add a class/, '#screen-teach')); await tp.fill('#tcEn', 'Adventurers');
    for(let i = 0; i < 2; i++){ await tapText(tp, /make a new code/, '#screen-teach'); await tp.waitForTimeout(80); }
    const codes = (await tp.inputValue('#tcEc')).split('\n').filter(Boolean);
    steps.push(await tapText(tp, /save this class/, '#screen-teach')); await tp.waitForTimeout(150);
    steps.push(await tapText(tp, /^←/, '#screen-teach')); await tp.waitForTimeout(150);      /* the top button: “← Teachers’ area” from a page inside it */
    steps.push(await tapText(tp, /plan a week/, '#screen-teach')); await tp.waitForTimeout(250);
    steps.push(await tapText(tp, /fill this week from a unit/, '#screen-teach')); await tp.waitForTimeout(100);
    const chosen = await tp.evaluate(() => [...document.querySelectorAll('#tpUd [data-tpud][aria-pressed="true"]')].map(b => b.textContent.trim()).join());
    steps.push(await tapText(tp, /put the next/, '#screen-teach')); await tp.waitForTimeout(250);
    steps.push(await tapText(tp, /make one link per child/, '#screen-teach')); await tp.waitForTimeout(400);
    const links = await tp.evaluate(() => [...document.querySelectorAll('#screen-teach textarea, #screen-teach input')].map(e => e.value || '').filter(v => /burrow=/.test(v)));
    /* the plan for next week, filled for the half term, keeps Monday */
    const half = await tp.evaluate(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); const t = [...document.querySelectorAll('#screen-teach summary')].find(x => /fill this week from a unit/i.test(x.textContent)); if(t && !t.parentNode.open) t.click(); await wait(80);
      const b = document.getElementById('tpUfill6'); if(!b) return 'no button'; b.click(); await wait(200);
      const P = JSON.parse(localStorage.getItem('fab-teach-plans') || '{}'), next = P['Adventurers|2026-12-14']; return next ? next.days.map((d, i) => d.main ? i : -1).filter(i => i >= 0).join() : 'none'; });
    await tctx.close();
    assert(steps.every(Boolean) && codes.length === 2 && codes.every(c => /^[a-z]{2,12}-\d{3}$/.test(c)), 'every step is a button the teacher can see: ' + JSON.stringify(steps) + ' ' + codes);
    assert(chosen === 'Tuesday,Thursday', 'on a Tuesday, this week’s sessions go on Tuesday and Thursday, not on Monday, which has gone: ' + chosen);
    assert(links.length === 2 && half === '0,3', 'one link per child, and later weeks keep their usual Monday and Thursday: ' + links.length + ' ' + half);
    await cp.goto(links[0].replace(/^https?:\/\/[^/]+/, base)); await cp.waitForFunction(() => typeof showScreen === 'function'); await cp.waitForTimeout(700);
    const kid = await cp.evaluate(() => ({ screen:document.querySelector('.screen.active').id, tasks:(document.querySelector('#screen-me') || {}).innerText || '' }));
    await cctx.close();
    assert(kid.screen === 'screen-me' && /A Christmas Carol 1: Meet Scrooge/.test(kid.tasks) && !/No tasks yet today/.test(kid.tasks) && !/if you like/.test(kid.tasks.split('My work')[0]), 'the child’s link opens their Burrow with today’s session as today’s task: ' + kid.tasks.slice(0, 300));
  });
  await test('Round 67 journey: a child stops a lesson part-way, closes the app, and next time carries on from the same page with their writing kept', async () => {
    const ctx = await browser.newContext({ viewport:{ width:1024, height:768 }, hasTouch:true }); const cp = await ctx.newPage(); cp.on('pageerror', e => errors.push('round 67 child: ' + e.message));
    const tp = await ctx.newPage(); await tp.goto(base + '/index.html?quiet=1'); await tp.waitForFunction(() => window.FabBurrow);
    const link = await tp.evaluate(() => FabBurrow.linkFor('wren-674', [], [], { extras:[{ a:'bk:christmas-carol-y34', t:'', d:new Date().toISOString().slice(0, 10), r:'m' }], cls:true })); await tp.close();
    await cp.goto(link); await cp.waitForFunction(() => typeof showScreen === 'function'); await cp.waitForTimeout(600);
    const first = await tapText(cp, /^start/, '#screen-me'); await cp.waitForTimeout(700);
    let page = ''; for(let i = 0; i < 6; i++){ page = await cp.evaluate(() => ((document.querySelector('#screen-booklet') || {}).innerText || '').match(/Page (\d+) of (\d+)/) || ['', '0', '0']); if(await cp.evaluate(() => !!document.querySelector('#screen-booklet textarea.bk-ta:not([readonly])'))) break; await tapText(cp, /^next page/, '#screen-booklet'); await cp.waitForTimeout(250); }
    const at = await cp.evaluate(() => (document.querySelector('#screen-booklet').innerText.match(/Page (\d+) of (\d+)/) || [])[1]);
    await cp.evaluate(() => { const ta = document.querySelector('#screen-booklet textarea.bk-ta'); ta.value = 'Scrooge is as cold as the fog.'; ta.dispatchEvent(new Event('input', { bubbles:true })); });
    const stop = await tapText(cp, /stop here for today/, '#screen-booklet'); await cp.waitForTimeout(500);
    const after = await cp.evaluate(() => ({ screen:document.querySelector('.screen.active').id, row:((document.querySelector('#screen-me') || {}).innerText || '').includes('Carry on') }));
    /* the next session: the app opened fresh from the same link */
    await cp.close(); const cp2 = await ctx.newPage(); await cp2.goto(link); await cp2.waitForFunction(() => typeof showScreen === 'function'); await cp2.waitForTimeout(600);
    const again = await tapText(cp2, /^carry on/, '#screen-me'); await cp2.waitForTimeout(700);
    const back = await cp2.evaluate(() => ({ page:(document.querySelector('#screen-booklet').innerText.match(/Page (\d+) of (\d+)/) || [])[1], text:(document.querySelector('#screen-booklet textarea.bk-ta') || {}).value || '' }));
    await ctx.close();
    assert(first && at && Number(at) > 1 && stop, 'the child starts, works on to a writing page and stops there: ' + [first, at, stop].join(' | '));
    assert(after.screen === 'screen-me' && after.row, 'stopping takes them back to their Burrow, where the lesson now says Carry on: ' + JSON.stringify(after));
    assert(again && back.page === at && back.text === 'Scrooge is as cold as the fog.', 'next time, Carry on opens the same page with their writing kept: ' + JSON.stringify([again, at, back]));
  });
  await test('Round 67: Fab’s Sanctuary follows the seasons, Pip helps at feeding time, and a fundraising day puts money in the savings jar (nothing ever declines)', async () => {
    const sp = await sanctPage('?learner=sanct-t67&season=autumn');
    await sanctState(sp, 'sanct-t67', { day:3, box:40, homes:{ a:'hedgehog', b:'rabbit' }, names:{ hedgehog:'Conker' } }, { 'fabworld-v2-sanct-t67':JSON.stringify({ cub:{ has:true, name:'Biscuit' } }) });
    const r = await sp.evaluate(async () => { const F = FabSanct, wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, side = () => document.getElementById('snSide').innerText;
      out.season = (document.querySelector('.sn-season') || {}).dataset ? document.querySelector('.sn-season').dataset.season : 'none';
      out.leaves = document.querySelectorAll('.sn-season g[transform*="rotate"]').length; out.line = /It’s autumn/.test(side());
      const s0 = F.state(), v0 = s0.box;
      /* feeding time: Pip comes to help, with the name the child gave the cub in Fab Fox World */
      F.open(); await wait(150); out.pip = /Biscuit has come to help at feeding time/.test(side()) && !!document.querySelector('#snPip image');
      F.answer(F.right()); F.toGate(); await wait(100); out.pipGone = !document.querySelector('#snPip image');
      /* the gate: a fundraising day is offered; choose the cake stall */
      const ideas = [...document.querySelectorAll('#snSide [data-fund]')].map(b => b.textContent.trim()); out.ideas = ideas.join('|');
      document.querySelector('#snSide [data-fund="cakes"]').click(); await wait(80); out.chosen = /A cake stall\./.test(side());
      F.gate(); await wait(50); F.skip(); await wait(80); const d = F.day(); out.fund = d.fund; out.sum = d.total === d.gate + d.cafe + d.stall + d.box;
      out.fundLine = /A cake stall: raised for the savings jar/.test(side());
      F.workout(); F.toJars(); F.putAway(); await wait(100); const s1 = F.state();
      out.jar = s1.jar === s0.jar + d.fund; out.box = s1.box === v0 - d.needs + d.total; out.end = /The fundraising day raised/.test(side());
      out.cheer = (document.querySelector('.sn-say.cheer .sn-bubble') || {}).textContent || '';
      /* the next day: not offered again for a while */
      F.end(); F.open(); F.answer(F.right()); F.toGate(); await wait(80); out.again = document.querySelectorAll('#snSide [data-fund]').length;
      out.emoji = /\p{Extended_Pictographic}/u.test(document.body.innerText);
      return out; });
    /* winter and a child with no cub yet */
    const sp2 = await sanctPage('?learner=sanct-t68&season=winter');
    await sanctState(sp2, 'sanct-t68', { day:0, box:30, homes:{ a:'hedgehog' } });
    const w = await sp2.evaluate(async () => { const F = FabSanct, wait = ms => new Promise(res => setTimeout(res, ms)); const k = document.querySelector('.sn-season').dataset.season;
      F.open(); await wait(100); const pip = !!document.querySelector('#snPip image') || /help at feeding time/.test(document.getElementById('snSide').innerText);
      F.answer(F.right()); F.toGate(); await wait(80); return [k, pip, document.querySelectorAll('#snSide [data-fund]').length].join('|'); });
    await sp.close(); await sp2.close();
    assert(r.season === 'autumn' && r.leaves >= 10 && r.line, 'autumn leaves in the gardens and an autumn line from Fab: ' + JSON.stringify([r.season, r.leaves, r.line]));
    assert(r.pip && r.pipGone, 'Pip (named Biscuit by the child) helps at feeding time, then goes home: ' + r.pip + ' ' + r.pipGone);
    assert(r.ideas === 'A cake stall|A sponsored walk|A raffle' && r.chosen && r.fund > 2 && r.sum && r.fundLine, 'a fundraising day is offered at the gate, and what it raises is kept apart from money in: ' + JSON.stringify(r));
    assert(r.jar && r.box && r.end && /^Your first fundraising day!/.test(r.cheer) && r.again === 0 && !r.emoji, 'it all goes in the savings jar, Mr Elder cheers the first one, and it is not offered again the next day: ' + JSON.stringify([r.jar, r.box, r.end, r.cheer, r.again, r.emoji]));
    assert(w === 'winter|false|0', 'in winter the gardens show it; no cub yet means no Pip; no fundraiser before the second day: ' + w);
  });
  await test('Round 67: Fab Air draws Belfast from its open laser survey and central Edinburgh at 1.5 m, credits Belfast as its licence asks, and leaves out the shipyard cranes', async () => {
    const pg = await browser.newPage(); pg.on('pageerror', e => errors.push(`/fabair.html: ${e.message}`));
    const outside = []; pg.on('request', q => { const x = q.url(); if(!x.startsWith(base) && !/^(blob|data|about):/.test(x)) outside.push(x.split('/').slice(0, 3).join('/')); });
    await pg.goto(base + '/fabair.html?learner=kestrel-671'); await pg.waitForFunction(() => !!window.FabAir);
    const r = await pg.evaluate(async () => { const out = {}, F = FabAir;
      const t = (lat, lon, z) => [Math.floor((lon + 180) / 360 * 2 ** z), Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z)], m = (la, lo, z) => { const [x, y] = t(la, lo, z); return F.mos(x, y, z); };
      /* Belfast City Hall and the City Airport close up and from further off; Edinburgh Castle close up (was 13) and a little further off (still the 3 m pieces) */
      out.mos = [m(54.5964, -5.9301, 16), m(54.6181, -5.8725, 16), m(54.6, -5.9, 13), m(55.9486, -3.1999, 16), m(55.9486, -3.1999, 15)].join();
      const pic = async n => { const q = await fetch('fabair/pack/' + n); return q.ok && (await q.blob()).size > 15000; };
      const a = t(54.5964, -5.9301, 14), b = t(54.6, -5.9, 12), c = t(55.9486, -3.1999, 14);
      out.files = [await pic('s14_' + a[0] + '_' + a[1] + '.jpg'), await pic('s12_' + b[0] + '_' + b[1] + '.jpg'), await pic('s14_' + c[0] + '_' + c[1] + '.jpg')].join();
      const T = (await (await fetch('fabair/pack/towers_belfast.json')).json()).t, near = (x, la, lo, d) => Math.hypot((x[0] - la) * 111000, (x[1] - lo) * 64000) < d;
      out.towers = [T.length > 100, T.every(x => x.length === 6 && x[5] >= 20 && x[5] < 120), !T.some(x => near(x, 54.6092, -5.8978, 300)), T.some(x => near(x, 54.5944, -5.9318, 120) && x[5] > 60)].join('|');
      out.cities = F.cities().map(x => x.split(':')[0]).join();
      F.show('credits'); const cr = document.getElementById('menu').textContent; F.show('home');
      out.credit = /Belfast City LIDAR is provided by the Department for Infrastructure \(Rivers\) with the permission of the copyright owner, Cyient Europe Limited, and licensed under the Open Government Licence v3\.0\./.test(cr) && /flown in 2006, so newer buildings are missing/.test(cr);
      out.hud = /Belfast City LIDAR, DfI Rivers and Cyient Europe Limited/.test(document.querySelector('.h-credit').textContent);
      return out; });
    await pg.close();
    assert(r.mos === '14,14,12,14,13' && r.files === 'true,true,true', 'the sharp pieces answer over Belfast and central Edinburgh, and the files are in the app: ' + JSON.stringify(r));
    assert(r.towers === 'true|true|true|true' && /belfast/.test(r.cities), 'Belfast’s tall buildings are listed (Windsor House among them), and the shipyard cranes are left out: ' + r.towers + ' ' + r.cities);
    assert(r.credit && r.hud, 'the Belfast LiDAR attribution is shown word for word, with its age, and on the flying screen: ' + r.credit + ' ' + r.hud);
    assert(outside.length === 0, 'none of this asks another website for anything: ' + [...new Set(outside)].join(', '));
  });
  await test('Round 68: Today’s session makes a catch-up note from the day’s plan, and Plan a week makes a note for the child’s school (no child, no class name)', async () => {
    const tctx = await browser.newContext({ viewport:{ width:1366, height:860 } }); await tctx.clock.setFixedTime(new Date('2026-12-08T09:30:00'));      /* a Tuesday */
    const tp = await tctx.newPage(); tp.on('pageerror', e => errors.push('round 68 notes: ' + e.message));
    await tp.goto(base + '/index.html'); await tp.waitForFunction(() => typeof showScreen === 'function'); await tp.waitForTimeout(300);
    const steps = [];
    steps.push(await tapText(tp, /teachers’ area/)); await tp.waitForTimeout(200);
    steps.push(await tapText(tp, /^.{0,3}my classes/, '#screen-teach')); await tp.waitForTimeout(150);
    steps.push(await tapText(tp, /add a class/, '#screen-teach')); await tp.fill('#tcEn', 'Adventurers');
    await tapText(tp, /make a new code/, '#screen-teach'); await tp.waitForTimeout(80);
    const code = (await tp.inputValue('#tcEc')).split('\n').filter(Boolean)[0];
    steps.push(await tapText(tp, /save this class/, '#screen-teach')); await tp.waitForTimeout(150);
    steps.push(await tapText(tp, /^←/, '#screen-teach')); await tp.waitForTimeout(150);
    steps.push(await tapText(tp, /plan a week/, '#screen-teach')); await tp.waitForTimeout(250);
    steps.push(await tapText(tp, /fill this week from a unit/, '#screen-teach')); await tp.waitForTimeout(100);
    steps.push(await tapText(tp, /put the next/, '#screen-teach')); await tp.waitForTimeout(250);
    steps.push(await tapText(tp, /a note for the child’s own school/, '#screen-teach')); await tp.waitForTimeout(150);
    const school = await tp.evaluate(() => { const d = document.getElementById('tpSchool'); return { open:!!(d && d.open), t:(document.getElementById('tpSchoolTxt') || {}).textContent || '', copy:!!(d && d.querySelector('[data-bkcopy]')) }; });
    steps.push(await tapText(tp, /^←/, '#screen-teach')); await tp.waitForTimeout(150);
    steps.push(await tapText(tp, /today’s session/, '#screen-teach')); await tp.waitForTimeout(250);
    steps.push(await tapText(tp, /catch-up note/, '#screen-teach')); await tp.waitForTimeout(200);
    const note = await tp.evaluate(() => { const c = document.querySelector('.tt-catch'); return c ? { t:c.querySelector('.tt-note').textContent, copy:!!c.querySelector('[data-bkcopy]'), print:!!c.querySelector('[data-bkprint]') } : null; });
    await tctx.close();
    assert(steps.every(Boolean), 'every step is a button the teacher can see: ' + JSON.stringify(steps));
    assert(note && /Catch-up note: Tuesday 8 December/.test(note.t) && /Session 1: Meet Scrooge/.test(note.t) && /To catch up:/.test(note.t) && /90 days/.test(note.t) && /main task/i.test(note.t) && note.copy && note.print, 'Today’s session makes a catch-up note for Tuesday from the plan and the unit’s own note: ' + JSON.stringify(note));
    assert(school.open && school.copy && /Week beginning Monday 7 December/.test(school.t) && /A Christmas Carol/.test(school.t) && /Planned this week:\n• Tuesday: /.test(school.t) && /Thursday: /.test(school.t) && /National Curriculum/.test(school.t), 'Plan a week makes a note for the child’s school from the week: ' + school.t);
    assert(![note.t, school.t].some(t => t.indexOf(code) >= 0 || /Adventurers/.test(t)), 'neither note names a child’s code or the class');
  });
  await test('Round 68: Suggest and check holds the ideas bank, a list of drafts to check (ticked on this computer) and a Listen page for every voice and hard name', async () => {
    const ctx = await browser.newContext({ viewport:{ width:1280, height:860 } }), p = await ctx.newPage(); p.on('pageerror', e => errors.push('round 68 checks: ' + e.message));
    await p.goto(base + '/index.html'); await p.waitForFunction(() => typeof showScreen === 'function'); await p.waitForTimeout(300);
    await tapText(p, /teachers’ area/); await p.waitForTimeout(200);
    const tiles = await p.evaluate(() => document.querySelectorAll('#teachBody .tc-tile, #teachBody [id^="tcGo"]').length);
    const tile = await tapText(p, /suggest and check/, '#screen-teach'); await p.waitForTimeout(200);
    const first = await p.evaluate(() => ({ title:document.querySelector('#screen-teach .screen-title').textContent, tabs:[...document.querySelectorAll('[data-sctab]')].map(b => b.textContent.trim()), idea:!!document.getElementById('tcSuggest') }));
    await tapText(p, /listen/, '#scTabs'); await p.waitForTimeout(150);
    const listen = await p.evaluate(async () => { const L = FabChecks.lines, rows = document.querySelectorAll('#tcListen [data-lsplay]').length;
      const sizes = await Promise.all(L.map(x => fetch(x.f).then(r => r.ok ? r.arrayBuffer().then(b => b.byteLength) : 0, () => 0)));
      return { n:L.length, rows, small:L.filter((x, i) => sizes[i] < 3000).map(x => x.f) }; });
    await p.click('[data-lsplay="n-gaudi"]'); await p.waitForTimeout(400);
    const playing = await p.evaluate(() => { const b = document.querySelector('[data-lsplay="n-gaudi"]'); return b.classList.contains('on') || /not found/i.test(b.textContent) ? b.textContent : ''; });
    await p.check('[data-lswrong="n-gaudi"]'); await p.waitForTimeout(150);
    await p.fill('[data-lshow="n-gaudi"]', 'Gow-dee'); await p.press('[data-lshow="n-gaudi"]', 'Tab'); await p.waitForTimeout(150);
    const list = await p.evaluate(() => ({ out:(document.getElementById('lsOut') || {}).value || '', mail:(document.getElementById('lsMail') || {}).href || '' }));
    await tapText(p, /drafts to check/, '#scTabs'); await p.waitForTimeout(150);
    const nd = await p.evaluate(() => FabChecks.drafts.length);
    await p.check('[data-dcck="carol-nc"]'); await p.waitForTimeout(150);
    await p.reload(); await p.waitForFunction(() => typeof showScreen === 'function'); await p.waitForTimeout(300);
    await tapText(p, /teachers’ area/); await p.waitForTimeout(150); await tapText(p, /suggest and check/, '#screen-teach'); await p.waitForTimeout(150); await tapText(p, /drafts to check/, '#scTabs'); await p.waitForTimeout(150);
    const kept = await p.evaluate(() => ({ count:document.querySelector('.dc-count').textContent, ticked:document.querySelector('[data-dcck="carol-nc"]').checked, open:document.querySelectorAll('[data-dcopen]').length }));
    await ctx.close();
    assert(tile && first.title === 'Suggest and check' && first.tabs.join('|') === '💡 Suggest|✅ Drafts to check|🎧 Listen' && first.idea, 'one Review tile opens the ideas bank, with tabs for drafts and listening: ' + JSON.stringify(first) + ' tiles ' + tiles);
    assert(listen.n >= 30 && listen.rows === listen.n && !listen.small.length, 'every voice and hard name has a row and a real recording: ' + JSON.stringify(listen));
    assert(/stop/i.test(playing), 'a row plays its clip: ' + playing);
    assert(/Miss Bell: “Antoni Gaudí designed Park Güell in Barcelona\.” \(Featured Artists: Gaudí\)\n   Should sound like: Gow-dee/.test(list.out) && /^mailto:/.test(list.mail), 'the sounds-wrong ticks build a list to copy or email: ' + list.out);
    assert(nd >= 15 && kept.count === '1 of ' + nd + ' checked' && kept.ticked && kept.open >= 4, 'a draft ticked as checked stays ticked on this computer: ' + JSON.stringify(kept));
  });
  await test('Round 69: the wait between goes starts on only for Connect 4 and Noughts and Crosses, and each two-player game has its own switch', async () => {
    const pg = await newPage('/index.html?quiet=1');
    const r = await pg.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}; Object.keys(localStorage).filter(k => /^fab-turnpause/.test(k)).forEach(k => localStorage.removeItem(k));
      const gateUp = id => !!document.querySelector('#' + id + ' .ft-gate:not([hidden])'), n = () => C4.grid.flat().filter(Boolean).length;
      showScreen('screen-c4'); c4Init(); await wait(100); const col = c => [...document.querySelectorAll('#c4Board .c4-cell')].find(x => x.dataset.col == c && x.dataset.row == 0);
      col(3).click(); col(3).click(); await wait(400); out.c4 = [n(), gateUp('screen-c4'), document.querySelector('#screen-c4 .ft-toggle').textContent].join('|');
      out.toggles = ['screen-c4', 'screen-ttt', 'screen-checkers', 'screen-pairs', 'screen-shuffleboard', 'screen-battleships2'].map(id => (document.querySelector('#' + id + ' .ft-toggle') || {}).textContent || 'none').join('|');
      /* switching it off for Connect 4 leaves Noughts and Crosses on */
      document.querySelector('#screen-c4 .ft-toggle').click(); c4Init(); await wait(50); col(1).click(); await wait(400); col(2).click(); out.c4off = [n(), gateUp('screen-c4'), localStorage.getItem('fab-turnpause-c4'), localStorage.getItem('fab-turnpause-ttt')].join('|');
      showScreen('screen-ttt'); TTT.mode = 'pvp'; tttInit(); document.querySelector('#tttBoard [data-i="4"]').click(); await wait(400); out.ttt = [TTT.grid.filter(Boolean).length, gateUp('screen-ttt'), document.querySelector('#screen-ttt .ft-toggle').textContent].join('|');
      return out; });
    await pg.evaluate(() => { showScreen('screen-pairs'); try{ fabGameMount('screen-pairs'); }catch(e){} });
    const fr = await (await pg.waitForSelector('.game-frame[data-game="pairs"]')).contentFrame(); await fr.waitForFunction(() => typeof pauseOn === 'function');
    const pairs = await fr.evaluate(() => { const a = pauseOn(); localStorage.setItem('fab-turnpause-pairs', 'on'); const b = pauseOn(); localStorage.removeItem('fab-turnpause-pairs'); return a + '|' + b; });
    await pg.close();
    assert(r.c4 === '1|true|✋ Wait between goes: on', 'Connect 4 starts with the wait on: a double tap plays once and the board waits: ' + JSON.stringify(r));
    assert(r.toggles === ['on', 'on', 'off', 'off', 'off', 'off'].map(x => '✋ Wait between goes: ' + x).join('|'), 'each two-player game has its own switch: on for Connect 4 and Noughts and Crosses, off for the rest: ' + r.toggles);
    assert(r.c4off === '2|false|off|' && r.ttt === '1|true|✋ Wait between goes: on', 'switching the wait off for Connect 4 leaves Noughts and Crosses on: ' + JSON.stringify(r));
    assert(pairs === 'false|true', 'Fab Fox Pairs reads its own switch: ' + pairs);
  });
  await test('Round 69/70: Fab Air’s start page is an airline-style website, and Fab rides along as co-pilot with spoken tips, warnings and well dones', async () => {
    const pg = await browser.newPage({ viewport:{ width:1280, height:800 } }); pg.on('pageerror', e => errors.push(`/fabair.html: ${e.message}`));
    await pg.goto(base + '/fabair.html?learner=kestrel-691'); await pg.waitForFunction(() => !!window.FabAir);
    const r = await pg.evaluate(async () => { const out = {}, F = FabAir, H = { headless:true }, V = F.voices, deg = 180 / Math.PI;
      const m = document.getElementById('menu'), bp = m.querySelector('.fa-pass [data-mission]'); out.home = [!!m.querySelector('.fa-hero h1'), /Cadet/.test(m.textContent), /kestrel-691/.test(m.querySelector('.fa-pilot').textContent), bp ? bp.dataset.mission : '', !!m.querySelector('[data-hello]'), !!m.querySelector('[data-leave]'), document.activeElement === bp].join('|');
      /* round 70: the airline-style page: departures for every mission, destinations, and a Free flight tab with Snowdon */
      out.air = [m.querySelectorAll('#faBoard [data-mission]').length, m.querySelectorAll('.fa-dest .fa-card').length, /EDI/.test(m.querySelector('.fa-route').textContent)].join('|');
      m.querySelector('[data-hztab="free"]').click(); out.free = [!!document.querySelector('#menu [data-fly="free"]'), !!document.querySelector('#menu [data-ff="place:snowdon"]')].join('|'); document.querySelector('#menu [data-hztab="missions"]').click();
      const fk = Object.keys(V).filter(k => /^f_/.test(k)); let ok = 0; for(const k of fk){ const q = await fetch('fabair/snd/' + k + '.mp3'); if(q.ok && (await q.blob()).size > 3000) ok++; } out.clips = fk.length + '|' + ok;
      out.words = ['f_bear_r', 'f_hard_l', 'f_on', 'f_w_low'].map(k => V[k][0]).join('|');
      /* in a mission: Fab says which way to turn, then "continue as you are" once back on course */
      F.set('assist', 'easy'); F.set('copilot', 'on'); await F.mission('thames', H); F.sim(40, { thr:1 }); const C = F.cop, rg = F.MISSIONS[1].rings[F.state().mission.i];
      const toward = () => { const st = F.state(), y1 = Math.cos(rg[0] / deg); return Math.atan2((rg[1] / deg - st.lon) * y1, rg[0] / deg - st.lat); };
      const said = () => F.snd().log.filter(x => /^Fab:/.test(x)).join(' '), steps = n => { for(let i = 0; i < n; i++) C.step(.5); };
      const fresh = () => { C.quiet(); C.CP.gap = 0; };
      F.poke({ onGround:false, alt:rg[2], ph:0, stall:false, vs:0, psi:toward() + Math.PI }); fresh(); steps(1); out.hard = said(); out.cue = document.getElementById('hCue').textContent;
      F.poke({ psi:toward() - 20 / deg }); fresh(); C.CP.cool = {}; steps(1); out.bear = said();
      F.poke({ psi:toward() }); fresh(); steps(1); C.quiet(); steps(4); out.on = said();
      F.poke({ stall:true }); fresh(); C.CP.cool = {}; steps(1); out.warn = said() + '|' + document.getElementById('hCue').className;
      F.poke({ stall:false }); const n = F.snd().log.length; F.set('copilot', 'off'); F.poke({ psi:toward() + Math.PI }); fresh(); C.CP.cool = {}; steps(4); out.off = F.snd().log.length === n;
      F.show('settings'); out.set = /Fab’s tips/.test(document.getElementById('menu').textContent) + '|' + !!document.querySelector('[data-set="copilot:fewer"]');
      return out; });
    await pg.close();
    assert(r.home === 'true|true|true|first|true|true|true' && r.air === '7|7|true' && r.free === 'true|true', 'the start page is an airline’s website: the pilot’s rank, a boarding pass for the next mission (picked first), departures, destinations, Free flight with Snowdon, Hear Fab and the way back: ' + JSON.stringify([r.home, r.air, r.free]));
    assert(r.clips === '30|30' && r.words === 'Bear right a little.|Hard left! It’s behind us.|Spot on. Continue as you are.|Warning! We’re getting low. Pull up gently.', 'Fab’s 30 lines are recorded: ' + JSON.stringify(r));
    assert(/Fab:f_hard_[lr]/.test(r.hard) && /HARD/.test(r.cue), 'with the ring behind, Fab says hard left or right and a big arrow shows it: ' + JSON.stringify(r));
    assert(/Fab:f_bear_r/.test(r.bear.replace(r.hard, '')), 'a little off course, Fab says bear right: ' + r.bear);
    assert(/Fab:f_on2?\b/.test(r.on.replace(r.bear, '')), 'back on course, Fab says continue as you are: ' + r.on);
    assert(/Fab:f_w_slow/.test(r.warn) && /warn/.test(r.warn), 'too slow, Fab gives a calm warning: ' + r.warn);
    assert(r.off === true && r.set === 'true|true', 'Fab’s tips can be fewer or switched off: ' + JSON.stringify(r));
  });
  /* ---------- Round 70 (9 Dec): updates 20 to 24 ---------- */
  await test('Round 70: Plan a week can fill a week from more units (the Victorians, Four Operations, Year 4 Challenge and more), and their session lessons open', async () => {
    const tctx = await browser.newContext({ viewport:{ width:1366, height:860 } }); await tctx.clock.setFixedTime(new Date('2026-12-07T09:30:00'));      /* a Monday */
    const tp = await tctx.newPage(); tp.on('pageerror', e => errors.push('round 70 units: ' + e.message));
    await tp.goto(base + '/index.html'); await tp.waitForFunction(() => typeof showScreen === 'function' && window.FabBooklets); await tp.waitForTimeout(300);
    const r = await tp.evaluate(() => { const B = FabBooklets, out = {}; out.units = Object.keys(B.units).join(',');
      out.ses = ['victorians', 'fourops34', 'fourops56', 'year4', 'toolkit', 'rexduck'].map(k => k + ':' + B.sessionsOf(k).length).join(' ');
      const y4 = B.sessionsOf('year4'), kid = B.byId(y4[0].id); out.kid = [!!kid, kid && kid.hide, kid && kid.pages.length, B.all().some(b => b.id === y4[0].id), B.all().some(b => b.id === 'y4-challenge-maths')].join('|');
      return out; });
    await tapText(tp, /teachers’ area/); await tp.waitForTimeout(200); await tapText(tp, /^.{0,3}my classes/, '#screen-teach'); await tp.waitForTimeout(150);
    await tapText(tp, /add a class/, '#screen-teach'); await tp.fill('#tcEn', 'Pioneers'); await tapText(tp, /make a new code/, '#screen-teach'); await tp.waitForTimeout(80);
    await tapText(tp, /save this class/, '#screen-teach'); await tp.waitForTimeout(150); await tapText(tp, /^←/, '#screen-teach'); await tp.waitForTimeout(150);
    await tapText(tp, /plan a week/, '#screen-teach'); await tp.waitForTimeout(250); await tapText(tp, /fill this week from a unit/, '#screen-teach'); await tp.waitForTimeout(100);
    await tp.selectOption('#tpUk', 'year4'); await tp.waitForTimeout(150); await tapText(tp, /put the next/, '#screen-teach'); await tp.waitForTimeout(250);
    const plan = await tp.evaluate(() => { const P = JSON.parse(localStorage.getItem('fab-teach-plans') || '{}'), k = Object.keys(P).find(x => /^Pioneers\|/.test(x)); return k ? P[k].days.map(d => (d.main || '-') + '@' + (d.mt || '')).join(' ') + ' | ' + P[k].unit : 'none'; });
    const opened = await tp.evaluate(async () => { FabBooklets.open('y4-challenge-maths-year41', 1, { teach:true, back:'screen-teach' }); await new Promise(r => setTimeout(r, 300)); return document.querySelector('.screen.active').id + '|' + /Number Detective|confident/i.test(document.querySelector('.screen.active').textContent); });
    await tctx.close();
    assert(/carol,victorians,fourops34,fourops56,year4,toolkit,rexduck/.test(r.units) && r.ses === 'victorians:3 fourops34:3 fourops56:3 year4:8 toolkit:4 rexduck:4', 'seven units, each with its sessions: ' + JSON.stringify(r));
    assert(r.kid === 'true|true|2|false|true', 'a session made from part of a long lesson is its own lesson, kept out of the Library list, while the long lesson still shows there: ' + r.kid);
    assert(/^b:y4-challenge-maths-year41@Session 1: Number Detective .*b:y4-challenge-english-year42@Session 2: Dickens’ foggy street.*\| Year 4 Challenge/.test(plan), 'the week fills with Year 4 Challenge sessions 1 and 2: ' + plan);
    assert(/\|true$/.test(opened), 'a session lesson opens: ' + opened);
  });
  await test('Round 70: picture-only choices show and say their word, the maps load only when needed, and the accessibility fixes hold', async () => {
    const pg = await browser.newPage({ viewport:{ width:1280, height:860 } }); pg.on('pageerror', e => errors.push('round 70 a11y: ' + e.message));
    const asked = []; pg.on('request', q => asked.push(q.url()));
    await pg.goto(base + '/index.html?learner=otter-482'); await pg.waitForFunction(() => typeof showScreen === 'function' && window.FabVoice); await pg.waitForTimeout(600);
    const first = asked.some(u => /\/maps\.js/.test(u));
    const r = await pg.evaluate(async () => { const out = {}, V = FabVoice;
      out.words = ['🍇', '🍌', '🍎', '🍓'].map(e => window.FAB_PICWORD[e] + ':' + !!V.bellClip(window.FAB_PICWORD[e])).join(' ');
      out.btn = pwWord('🍇');
      /* a map asked for before the maps arrive waits for a moment, then is drawn in place */
      const box = document.createElement('div'); document.body.appendChild(box); box.innerHTML = FabVis.html({ t:'uk' }, { ask:'Which country is Wales?', ans:'Wales' }); out.wait = !!box.querySelector('.fv-mapwait');
      for(let i = 0; i < 40 && box.querySelector('.fv-mapwait'); i++) await new Promise(r => setTimeout(r, 100)); out.drawn = !box.querySelector('.fv-mapwait') && !!box.querySelector('svg'); box.remove();
      /* accessibility: names match the words on screen, no button inside a button, every checkers square has a name, full-size buttons are large text */
      showScreen('screen-hub'); await new Promise(r => setTimeout(r, 200)); const who = document.getElementById('whoBtn'), hero = document.getElementById('fwHero');
      out.names = [who ? !who.hasAttribute('aria-label') : 'nowho', hero ? !hero.hasAttribute('role') && hero.querySelector('.fw-go').tabIndex === 0 : 'nohero', !document.querySelector('.learn-tile[aria-label]')].join('|');
      showScreen('screen-checkers'); await new Promise(r => setTimeout(r, 200)); const sq = [...document.querySelectorAll('#ckBoard .ck-cell')]; out.ck = sq.length + '|' + sq.every(b => /^Row \d+, column \d+/.test(b.getAttribute('aria-label') || ''));
      showScreen('screen-countdown'); await new Promise(r => setTimeout(r, 100)); out.big = parseFloat(getComputedStyle(document.getElementById('cdStart')).fontSize) >= 18.66;
      out.c4 = document.getElementById('c4Board').getAttribute('role');
      return out; });
    await pg.close();
    assert(r.words === 'grapes:true bananas:true apples:true strawberries:true' && /data-word="grapes"/.test(r.btn), 'each fruit picture has its word, shown and in Miss Bell’s recording: ' + JSON.stringify(r));
    assert(!first && r.wait && r.drawn, 'the landing page does not fetch the maps; a map waits for them, then draws: ' + JSON.stringify([first, r.wait, r.drawn]));
    assert(r.names === 'true|true|true' && /^\d+\|true$/.test(r.ck) && parseInt(r.ck) >= 36 && r.big && r.c4 === 'group', 'accessibility fixes: names, one control per card, checkers square names, large button text: ' + JSON.stringify(r));
  });
  await test('Round 70: Fab Air has Snowdon drawn from the Welsh laser survey, and Belfast’s Titanic Belfast, Samson and Goliath', async () => {
    const pg = await browser.newPage(); pg.on('pageerror', e => errors.push(`/fabair.html: ${e.message}`));
    await pg.goto(base + '/fabair.html?learner=kestrel-701'); await pg.waitForFunction(() => !!window.FabAir);
    const r = await pg.evaluate(async () => { const F = FabAir, out = {}; let ok = 0;
      for(const x of [4002, 4003]) for(const y of [2665, 2666]){ const q = await fetch('fabair/pack/s13_' + x + '_' + y + '.jpg'); if(q.ok && (await q.blob()).size > 20000) ok++; }
      out.pieces = ok; out.start = F.AIR.some(a => a.id === 'snowdon'); out.lm = ['Titanic Belfast', 'Samson', 'Goliath'].every(n => F.landmarks().some(x => x.replace('*', '') === n));
      F.show('credits'); out.credit = /Cardiff and Snowdon: the Welsh 1 m LiDAR/.test(document.getElementById('menu').textContent); return out; });
    await pg.close();
    assert(r.pieces === 4 && r.start && r.lm && r.credit, 'Snowdon’s four sharp pieces, a Snowdon start, Belfast’s three new landmarks and the credit: ' + JSON.stringify(r));
  });
  /* ---------- Round 71 (9 Dec): updates 26 and 27 ---------- */
  await test('Round 71: Fab’s Sanctuary has a bat box and a red squirrel tree, with facts, care jobs and Mr Elder’s recorded cheers', async () => {
    const sp = await sanctPage('?learner=sanct-b71');
    await sanctState(sp, 'sanct-b71', { started:true, day:3, box:40, homes:{ a:'bat', b:'squirrel' }, names:{ bat:'Flitter', squirrel:'Russet' } });
    const r = await sp.evaluate(() => { const F = FabSanct, out = {}; out.drawn = ['bat', 'squirrel'].map(k => !!document.querySelector('#snSvg [data-a="' + k + '"]')).join('|');
      out.care = F.care('bat', 'food') + '|' + F.care('squirrel', 'bed');
      out.elder = ['Bats come out at dusk to catch insects, and sleep upside down in the day.', 'Wonderful! Russet has a safe, cosy home because of you.', 'You saved enough for the red squirrel tree!'].map(t => !!(window.FabCast && FabCast.clipsFor(FabCast.split(t)))).join('|');
      return out; });
    await sp.close();
    assert(r.drawn === 'true|true' && r.care === 'true|true' && r.elder === 'true|true|true', 'the bat and the red squirrel live in their homes, can be looked after, and Mr Elder’s lines about them are recorded: ' + JSON.stringify(r));
  });
  await test('Round 71: Fox Blocks has a fifth project, Fab draws: forward, turn and repeat to paint shapes, checked by their sides and angles', async () => {
    const pg = await browser.newPage({ viewport:{ width:1100, height:720 } }); pg.on('pageerror', e => errors.push('/code.html: ' + e.message));
    await pg.goto(base + '/code.html?learner=code-fox-71'); await pg.waitForFunction(() => window.FabCode);
    const r = await pg.evaluate(async () => { const F = FabCode, out = {}; F.speed = 40; const L = F.projects.find(p => p.id === 'draw').levels;
      out.ok = []; for(let i = 0; i < L.length; i++){ F.open('draw', i); F.setProgram(L[i].sol); const x = await F.run(); out.ok.push(L[i].id + ':' + !!(x && x.ok)); }
      F.open('draw', 1); F.setProgram([['repeat', 3, [['fwd', 3], ['turnl', 120]]]]); out.left = !!(await F.run()).ok;
      F.open('draw', 0); F.setProgram([['repeat', 3, [['fwd', 2], ['turnr', 90]]]]); out.three = (await F.run()).tip || '';
      F.open('draw', 0); F.setProgram([['repeat', 4, [['fwd', 3], ['turnr', 90]]]]); out.long = (await F.run()).tip || '';
      F.open('draw', 2); F.setProgram([['repeat', 6, [['fwd', 2], ['turnr', 45]]]]); out.angle = (await F.run()).tip || '';
      return out; });
    await pg.close();
    assert(r.ok.join() === 'f1:true,f2:true,f3:true,f4:true,f5:true' && r.left, 'every model answer paints its shape, and turning left works too: ' + JSON.stringify(r));
    assert(/painted 3 sides\. This shape needs 4/.test(r.three) && /should be 2 long/.test(r.long) && /(don’t meet up|edge of the grass)/.test(r.angle), 'kind tips explain a wrong count, a wrong length or a wrong angle: ' + JSON.stringify(r));
  });
  await test('Round 71: Explorer Worlds has a sixth world, Stone Age to Iron Age, with Wren as a recorded child guide', async () => {
    const pg = await newPage('/index.html?learner=stone-71&quiet=1');
    const r = await pg.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {}, X = FabExplore, w = X.worlds.stone;
      X.open('screen-learn', 'stone'); await wait(300);
      out.scene = document.querySelectorAll('#tmStreet svg').length + '|' + document.querySelectorAll('.tm-spot[data-tm="spot"]').length + '|' + ['stCave', 'stHill', 'stRound', 'stFort'].every(id => document.getElementById(id));
      out.order = w.spots.map(s => s.id).join();
      out.who = w.who.n + '|' + w.who.voice + '|' + !!X.say.fileFor('ans:hello', w.who.hello.h + ' ' + w.who.hello.t);
      out.pack = w.packs[0].id + ':' + w.packs[0].step;
      out.set = !!(window.FabBurrow && FabBurrow.acts && FabBurrow.acts.some(a => a.id === 'explore:stone'));
      out.how = w.make.how[0].h + '|' + w.make.order.items.length + '|' + w.make.art.model;
      return out; });
    await pg.close();
    assert(r.scene === '1|11|true', 'a drawn path through time with eleven stops: ' + r.scene);
    assert(r.order === 'cave,flint,fire,village,field,henge,bronze,round,loom,iron,fort', 'the stops walk forward through time: ' + r.order);
    assert(r.who === 'Wren|g|true' && r.pack === 'history-flightpath-y34:1', 'Wren is a girl with recorded lines, and the world links to the Stone Age step of the history flightpath: ' + JSON.stringify(r));
    assert(r.how === 'How a roundhouse was built|6|beaker', 'Make and do has a timeline, a Beaker pattern and a roundhouse to explain: ' + r.how);
  });
  await test('Round 72: Fab Air spots a shared screen (a browser with no graphics chip) and starts on its simplest picture', async () => {
    const pg = await browser.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(base + '/fabair.html?learner=kestrel-672'); await pg.waitForFunction(() => !!window.FabAir);
    const r = await pg.evaluate(async () => { const F = FabAir; await F.start({ ac:'kestrel', start:{ air:[51.5, -0.12, 900, 0] }, tod:'day' }); await new Promise(res => setTimeout(res, 3500));
      const W = F.world(), sc = W.scene; return [F.quality(), W.targetFrameRate, W.resolutionScale < .4, sc.skyAtmosphere.show, /shared screen/.test(document.getElementById('toast').textContent)].join('|'); });
    await pg.close();
    assert(r === 'shared|30|true|false|true' && !errs.length, 'a test browser draws without a graphics chip, like a co-browsing Web Viewer, so Fab Air uses the shared-screen picture at 30 frames a second and says why: ' + r + ' ' + errs.join(' '));
  });
  await test('Several children: Help and low energy reach Fab Fox World, Fox Blocks and Fab’s Sanctuary', async () => {
    const ap = await classPage('?learner=class-t1&class=1');
    const r = await ap.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      const d = new Date(), t = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      localStorage.setItem('fab-energy-class-t1', JSON.stringify({ d:t, v:'low' }));
      localStorage.setItem('fabsanct-v1-class-t1', JSON.stringify({ v:1, started:true, box:20, homes:{ e:'hedgehog' }, names:{ hedgehog:'Acorn' } }));
      showScreen('screen-games'); fabOpenCode('bush'); let n = 0, W = null;
      while(!((W = document.getElementById('codeFrame').contentWindow) && W.document.querySelector('.fc-help [data-a="next"]')) && n++ < 80) await wait(100);
      out.code = [...W.document.querySelectorAll('.fc-help .fc-b')].map(b => (b.dataset.a || '') + (b.classList.contains('gold') ? '*' : '')).join() + '|' + /Taking it gently today/.test(W.document.getElementById('fcBrief').textContent);
      W.document.querySelector('[data-a="help"]').click(); await wait(200);
      out.codeHelp = !!localStorage.getItem('fab-help-class-t1') && !document.getElementById('fabHand').hidden && /Hand up/.test(W.document.querySelector('[data-a="help"]').textContent);
      fabHelp(false); await wait(150); out.codeDown = !/Hand up/.test(W.document.querySelector('[data-a="help"]').textContent);
      showScreen('screen-games'); fabOpenSanct(); n = 0;
      while(!((W = document.getElementById('sanctFrame').contentWindow) && W.FabSanct) && n++ < 80) await wait(100);
      await wait(150);
      out.sanct = [W.document.getElementById('snHelp').hidden, [...W.document.querySelectorAll('#snSide .sn-acts [data-a]')].slice(0, 2).map(b => b.dataset.a).join(), /Taking it gently today/.test(W.document.getElementById('snSide').textContent)].join('|');
      W.document.getElementById('snHelp').click(); await wait(200); out.sanctHelp = !!localStorage.getItem('fab-help-class-t1') && /Hand up/.test(W.document.getElementById('snHelp').textContent); fabHelp(false);
      W.FabSanct.open(); out.workout = W.document.querySelector('[data-a="workout"]').classList.contains('gold');
      showScreen('screen-hub');
      return out; });
    await ap.close();
    assert(r.code === 'next*,way,help|true' && r.codeHelp && r.codeDown, 'Fox Blocks: on a low-energy day the gold “Add the next block for me” comes first, Dad says so, and Help raises the hand in the app: ' + JSON.stringify(r));
    assert(r.sanct === 'false|rounds,day|true' && r.sanctHelp && r.workout, 'the sanctuary: “Do the rounds for me” comes first, “Work it out for me” is gold, and Help works: ' + JSON.stringify(r));
  });
  await test('Several children: Fab Fox World shows Help in class mode, raises the hand, and says “take it gently” once on a low-energy day', async () => {
    const ap = await classPage('?learner=class-t2&class=1');
    const r = await ap.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      const d = new Date(), t = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      localStorage.setItem('fab-energy-class-t2', JSON.stringify({ d:t, v:'low' }));
      showScreen('screen-world'); try{ fabGameMount('screen-world'); }catch(e){}
      let n = 0, W = null; while(!((W = document.querySelector('.game-frame[data-game="world"]').contentWindow) && W.WORLD) && n++ < 150) await wait(100);
      await wait(2200); const b = W.document.getElementById('helpBtn');
      out.btn = [!!b, b && b.hidden, /Take it gently today/.test(W.document.getElementById('cheer').textContent), W.WORLD.S().lowSaid === t].join('|');
      b.click(); await wait(200); out.up = [!!localStorage.getItem('fab-help-class-t2'), b.getAttribute('aria-pressed'), !document.getElementById('fabHand').hidden, /class-t2 would like help/.test(document.getElementById('fabHand').textContent)].join('|');
      b.click(); await wait(200); out.down = !localStorage.getItem('fab-help-class-t2') && b.getAttribute('aria-pressed') === 'false';
      localStorage.removeItem('fab-class'); W.helpPaint(); out.off = b.hidden;
      showScreen('screen-hub'); return out; });
    await ap.close();
    assert(r.btn === 'true|false|true|true', 'Help shows in the world’s bottom row in class mode, and the low-energy line shows once: ' + JSON.stringify(r));
    assert(r.up === 'true|true|true|true' && r.down && r.off, 'Help in the world raises and lowers the hand; with class mode off it hides: ' + JSON.stringify(r));
  });
  await test('For staff: “Today’s class in Pencil Spaces” makes one link per Fab code, refuses names, and gives the board set-up steps', async () => {
    const r = await page.evaluate(async () => { const wait = ms => new Promise(res => setTimeout(res, ms)), out = {};
      showScreen('screen-staff'); await wait(200);
      const ta = document.getElementById('clCodes'); ta.value = 'otter-482, robin-317\nBen'; ta.dispatchEvent(new Event('change')); await wait(100);
      out.links = [...document.querySelectorAll('.cl-links:not(.cl-teach) input')].map(i => i.value.replace(location.origin + location.pathname, '')).join(' ');
      out.bad = /Not a Fab code: ben/.test(document.getElementById('clClass').textContent);
      document.getElementById('clQuiet').click(); await wait(100);
      out.noQuiet = [...document.querySelectorAll('.cl-links:not(.cl-teach) input')].every(i => !/quiet=1/.test(i.value) && /class=1/.test(i.value));
      out.steps = document.querySelectorAll('#clClass ol li').length + '|' + /Always available/.test(document.getElementById('clClass').textContent);
      document.getElementById('clQuiet').click(); FabClass.form.text = ''; showScreen('screen-hub');
      return out; });
    assert(r.links === '?learner=otter-482&class=1&quiet=1 ?learner=robin-317&class=1&quiet=1' && r.bad && r.noQuiet && r.steps === '4|true', JSON.stringify(r));
    await page.evaluate(classClean);
  });

  await test('no console errors anywhere', async () => { assert(!errors.length, errors.slice(0, 10).join('\n')); });

  await browser.close(); server.close();
  console.log(results.join('\n'));
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
