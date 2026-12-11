/* Online saving, end to end on this computer (round 74): the app in a browser, the progress store's API on a local
   server with a memory store, test codes only. Run: NODE_PATH=$(npm root -g):/home/claude/work/cloud/node_modules node tests/cloud.cjs */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
process.env.ALLOW_ONLY_TEST_CODES = 'true';
const { ROUTES } = require('../api/src/lib/handlers');
const { MemoryStore } = require('../api/src/lib/store');

const ROOT = path.join(__dirname, '..'), store = new MemoryStore(), hits = [];
const TYPES = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.svg':'image/svg+xml', '.mp3':'audio/mpeg', '.woff2':'font/woff2' };
const match = (pat, p) => { const a = pat.split('/'), b = p.split('/'); if(a.length !== b.length) return null; const out = {}; for(let i = 0; i < a.length; i++){ if(/^\{.+\}$/.test(a[i])) out[a[i].slice(1, -1)] = decodeURIComponent(b[i]); else if(a[i] !== b[i]) return null; } return out; };
const teacherHdr = { 'x-ms-client-principal':Buffer.from(JSON.stringify({ userId:'t1', userDetails:'teacher.one@bemorefab.co.uk', userRoles:['authenticated', 'teacher'] })).toString('base64') };
const staff = (key, o = {}) => ROUTES.find(r => r[0] + ' ' + r[1] === key)[2](store, Object.assign({ params:{}, query:{}, body:null, headers:teacherHdr }, o));

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if(u.pathname.startsWith('/api/')){
    hits.push(req.method + ' ' + u.pathname);
    const p = u.pathname.slice(5); let body = ''; for await (const ch of req) body += ch;
    for(const [m, pat, fn] of ROUTES){ if(m !== req.method) continue; const params = match(pat, p); if(!params) continue;
      const headers = {}; Object.keys(req.headers).forEach(k => { headers[k.toLowerCase()] = req.headers[k]; }); delete headers['x-ms-client-principal'];   /* as on Azure: the browser cannot send this */
      const r = await fn(store, { params, query:Object.fromEntries(u.searchParams), body:body ? JSON.parse(body) : null, headers });
      res.writeHead(r.status, { 'Content-Type':'application/json' }); return res.end(JSON.stringify(r.body)); }
    res.writeHead(404); return res.end('{}');
  }
  const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  if(!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type':TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});

let pass = 0, fail = 0;
const assert = (c, m) => { if(c){ pass++; console.log('  ✓ ' + m); } else { fail++; console.log('  ✗ ' + m); } };

(async () => {
  await new Promise(r => server.listen(8781, '127.0.0.1', r)); const base = 'http://127.0.0.1:8781';
  await staff('PUT staff/classes/{id}', { params:{ id:'adventurers' }, body:{ name:'Adventurers', stage:'lks2' } });
  const key = (await staff('POST staff/codes/{code}', { params:{ code:'testotter-101' }, body:{ classId:'adventurers' } })).body.key;
  await staff('POST staff/tasks', { body:{ item:'bk:christmas-carol-y34', classId:'adventurers', note:'Meet Scrooge' } });
  await staff('PUT staff/feedback/{code}/{item}', { params:{ code:'testotter-101', item:'bk:christmas-carol-y34' }, body:{ comment:'Great start!', rewards:['⭐'], assess:'gd' } });

  const b = await chromium.launch();
  /* 1. off by default: no store address, no requests */
  let pg = await b.newPage(); await pg.goto(base + '/index.html?learner=testotter-101&k=' + key); await pg.waitForFunction(() => !!window.FabCloud);
  await pg.waitForTimeout(2500);
  assert(await pg.evaluate(() => !FabCloud.on() && !/k=/.test(location.search)) && hits.length === 0, 'off unless the app is on BMF’s Azure address: no requests, and the key is taken out of the address bar');
  await pg.close();

  /* 2. on: the child's link with the key, the store's address set as on Azure */
  const ctx = await b.newContext(); await ctx.addInitScript(() => { try{ localStorage.setItem('fab-cloud-api', '/api'); }catch(e){} });
  pg = await ctx.newPage(); await pg.goto(base + '/index.html?learner=testotter-101&k=' + key); await pg.waitForFunction(() => !!window.FabCloud);
  await pg.waitForFunction(() => FabCloud.status().last > 0, null, { timeout:15000 });
  const r = await pg.evaluate(() => { const B = FabBurrow.read('testotter-101'), fb = FabStore.forChild('testotter-101');
    return { url:location.search, task:B.extras.map(x => x.a + '|' + x.n).join(), fb:fb.map(f => f.comment + f.rewards.join('')).join(), raw:JSON.stringify(FabStore.list('testotter-101')) }; });
  assert(!/k=/.test(r.url), 'the key is not left in the address bar');
  assert(r.task === 'bk:christmas-carol-y34|Meet Scrooge', 'work set for the class arrives in My tasks: ' + r.task);
  assert(r.fb === 'Great start!⭐' && !/"gd"|assess":"g/.test(r.raw), 'the teacher’s comment and sticker arrive; the assessment does not');

  /* 3. the child's lesson answers and flightpath progress go up */
  await pg.evaluate(async () => {
    localStorage.setItem('fab-booklet-christmas-carol-y34-testotter-101', JSON.stringify({ a:{ done:Date.now(), 'w.1':'Scrooge was mean and cold.' }, p:9, t:Date.now(), n:10 }));
    localStorage.setItem('bmf_progress_maths-times_testotter-101', JSON.stringify({ rev:1, saved:Date.now(), state:[{ kids:{ 'learner:testotter-101':{ step:3, secured:[0, 1, 2] } } }] }));
    await FabCloud.push(); });
  const w = (await staff('GET staff/work', { query:{ code:'testotter-101' } })).body.work.find(x => x.item === 'bk:christmas-carol-y34');
  assert(!!w && w.handedIn > 0 && w.answers['w.1'] === 'Scrooge was mean and cold.', 'the handed-in lesson reaches the teacher');
  const pr = await store.get('progress', 'testotter-101', 'main');
  assert(!!pr && pr.data.fp['maths-times'].state[0].kids['learner:testotter-101'].step === 3, 'flightpath progress is saved');
  await pg.close(); await ctx.close();

  /* 4. a second device: same link, progress follows the child */
  const ctx2 = await b.newContext(); await ctx2.addInitScript(() => { try{ localStorage.setItem('fab-cloud-api', '/api'); }catch(e){} });
  pg = await ctx2.newPage(); await pg.goto(base + '/index.html?learner=testotter-101&k=' + key); await pg.waitForFunction(() => !!window.FabCloud);
  await pg.waitForFunction(() => FabCloud.status().last > 0 && !!localStorage.getItem('bmf_progress_maths-times_testotter-101'), null, { timeout:15000 }).catch(() => {});
  assert(await pg.evaluate(() => { const v = JSON.parse(localStorage.getItem('bmf_progress_maths-times_testotter-101') || 'null'); return !!v && v.state[0].kids['learner:testotter-101'].step === 3; }), 'on another device, the flightpath progress follows the child');
  await pg.close(); await ctx2.close();

  /* 5. a wrong key: nothing arrives, and the child is told kindly */
  const ctx3 = await b.newContext(); await ctx3.addInitScript(() => { try{ localStorage.setItem('fab-cloud-api', '/api'); }catch(e){} });
  pg = await ctx3.newPage(); await pg.goto(base + '/index.html?learner=testotter-101&k=' + 'x'.repeat(32)); await pg.waitForFunction(() => !!window.FabCloud);
  await pg.waitForFunction(() => FabCloud.status().status === 'refused', null, { timeout:15000 }).catch(() => {});
  const s3 = await pg.evaluate(() => Object.assign(FabCloud.status(), { fb:FabStore.forChild('testotter-101').length }));
  assert(s3.status === 'refused' && s3.fb === 0 && /still safe/.test(s3.msg), 'a wrong key gets nothing back: ' + JSON.stringify(s3));
  await b.close(); server.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
