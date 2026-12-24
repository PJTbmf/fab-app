/* The home screen icon (round 78): the icon's address carries the child's key only while the grown-up's box is open, and a home
   screen copy (its own empty storage) comes up knowing the child. Test codes only. Run: node tests/homescreen.cjs
   What this cannot show: how a real iPad or iPhone behaves. That check is by hand. */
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
  await new Promise(r => server.listen(8782, '127.0.0.1', r)); const base = 'http://127.0.0.1:8782', errs = [];
  await staff('PUT staff/classes/{id}', { params:{ id:'adventurers' }, body:{ name:'Adventurers', stage:'lks2' } });
  const mk = async c => (await staff('POST staff/codes/{code}', { params:{ code:c }, body:{ classId:'adventurers' } })).body.key;
  let key = await mk('testotter-101'); const other = await mk('testfox-202');
  await staff('POST staff/tasks', { body:{ item:'bk:christmas-carol-y34', classId:'adventurers', note:'Meet Scrooge' } });
  const b = await chromium.launch();
  const device = async (o = {}) => { const c = await b.newContext(o.ctx || {});
    if(o.api !== false) await c.addInitScript(() => { try{ localStorage.setItem('fab-cloud-api', '/api'); }catch(e){} });
    if(o.icon) await c.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { value:true }); });
    return c; };
  const open = async (c, u) => { const p = await c.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.goto(base + u); await p.waitForFunction(() => !!window.FabHomeScreen); return p; };
  const saved = p => p.waitForFunction(() => FabCloud.status().last > 0, null, { timeout:15000 }).then(() => true, () => false);

  /* 1. files */
  const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  assert(!('start_url' in man) && man.icons.every(i => fs.existsSync(path.join(ROOT, i.src))) && fs.existsSync(path.join(ROOT, 'icon-180.png')), 'the manifest names no fixed address and every icon is there');

  /* 2. in the browser: the box */
  const saf = await device(); let pg = await open(saf, '/index.html?learner=testotter-101&little=1&k=' + key); await saved(pg);
  const before = pg.url(); await pg.evaluate(() => showScreen('screen-me')); await pg.click('[data-hs="add"]');
  const icon = pg.url(); assert(icon.includes('learner=testotter-101') && icon.includes('little=1') && icon.endsWith('#hk=' + key) && !/[?&]k=/.test(icon), 'while the box is open, the address holds the code, the child’s settings and the key after the #');
  const cdp = await saf.newCDPSession(pg), am = await cdp.send('Page.getAppManifest'); const su = am.manifest && am.manifest.startUrl;
  assert(!(am.errors || []).length, 'the browser reads the manifest with no errors'); console.log('    start address the browser worked out: ' + String(su).replace(key, '<key>').replace(base, ''));
  if(process.env.SHOT){ await pg.setViewportSize({ width:820, height:1180 }); await pg.screenshot({ path:process.env.SHOT + '/add.png' }); }
  await pg.click('[data-hsclose]'); await pg.waitForFunction(() => !document.getElementById('hsBox')); /* the browser tells us it closed a moment later */
  if(pg.url() !== before) console.log('    address after closing: ' + pg.url().replace(key, '<key>') + ' before: ' + before);
  assert(pg.url() === before && !pg.url().includes(key), 'closing the box takes the key out again');
  await pg.evaluate(() => showScreen('screen-me')); await pg.click('[data-hs="add"]'); await pg.reload(); await pg.waitForFunction(() => !!window.FabHomeScreen);
  assert(!pg.url().includes(key), 'a reload with the box open takes the key out too');
  await pg.evaluate(() => showScreen('screen-me')); await pg.click('[data-hs="add"]'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(100); assert(!pg.url().includes(key), 'so does the Escape key'); await pg.close();

  /* 3. the icon: its own empty storage */
  const app = await device({ icon:true }); hits.length = 0; pg = await open(app, icon.replace(base, ''));
  assert(await saved(pg), 'the icon’s copy knows the child and saves online');
  const st = await pg.evaluate(() => ({ url:location.href, code:fabLearnerCode(), tasks:FabBurrow.read('testotter-101').extras.length, stuck:FabHomeScreen.stuck(), foot:FabHomeScreen.footHTML(), box:!!document.getElementById('hsBox') }));
  assert(!st.url.includes(key) && st.code === 'testotter-101' && st.tasks === 1 && !st.stuck && !st.foot && !st.box, 'set work arrives, the key is out of the address, and nobody is asked anything');
  assert(!hits.some(x => x.includes(key)), 'the key is never in an address sent to the store'); await pg.close();

  /* 4. what happened before: an icon with no key */
  const bare = await device({ icon:true }); pg = await open(bare, '/index.html?learner=testotter-101');
  await pg.waitForSelector('#hsBox', { timeout:8000 }); assert(true, 'an icon with no key asks a grown-up for the private link');
  if(process.env.SHOT){ await pg.setViewportSize({ width:820, height:1180 }); await pg.screenshot({ path:process.env.SHOT + '/fix.png' }); }
  const paste = async t => { await pg.fill('#hsLink', t); await pg.click('#hsForm button[type=submit]'); };
  await paste('hello'); assert(/does not look like/.test(await pg.textContent('#hsMsg')), 'words that are not a link are turned away');
  await paste(base + '/index.html?learner=testfox-202&k=' + other); assert(/different Fab code/.test(await pg.textContent('#hsMsg')) && await pg.evaluate(() => !localStorage.getItem('fab-cloud-key-testfox-202')), 'another child’s link is turned away and not kept');
  await Promise.all([pg.waitForNavigation(), paste('Here is the link: ' + base + '/index.html?learner=testotter-101&k=' + key)]);
  assert(await saved(pg), 'the right link, pasted with other words round it, turns saving on'); await pg.close();
  const bare2 = await device({ icon:true }); pg = await open(bare2, '/index.html?learner=testotter-101'); await pg.waitForSelector('#hsBox'); await pg.click('[data-hsclose]'); await pg.reload(); await pg.waitForTimeout(3000);
  assert(await pg.evaluate(() => !document.getElementById('hsBox') && /finish setting up/.test(FabHomeScreen.footHTML())), '“Not now” is kept to for the day; the line stays in My Burrow'); await pg.close();

  /* 5. a new key from the teacher: the old icon stops, the new link wins and stays */
  const oldKey = key; key = await mk('testotter-101'); assert(key !== oldKey, 'the teacher makes a new key');
  pg = await open(app, '/index.html?learner=testotter-101#hk=' + oldKey); await pg.waitForSelector('#hsBox', { timeout:16000 });
  await Promise.all([pg.waitForNavigation(), pg.fill('#hsLink', base + '/index.html?learner=testotter-101&k=' + key).then(() => pg.click('#hsForm button[type=submit]'))]); await saved(pg); await pg.close();
  pg = await open(app, '/index.html?learner=testotter-101#hk=' + oldKey); assert(await saved(pg) && await pg.evaluate(k => localStorage.getItem('fab-cloud-key-testotter-101') === k, key), 'opening the old icon again does not bring the old key back');

  /* 6. forgetting */
  await pg.evaluate(() => FabCloud.forget()); await pg.close(); pg = await open(app, '/index.html?learner=testotter-101#hk=' + key);
  assert(await pg.evaluate(() => !FabCloud.on()) && !pg.url().includes(key), 'a device told to forget the key does not learn it again from the icon'); await pg.close();

  /* 7. today's live site: no online saving */
  const gh = await device({ api:false }); pg = await open(gh, '/index.html'); await pg.evaluate(() => { FabMe.signIn('testotter-101'); showScreen('screen-me'); }); await pg.click('[data-hs="add"]');
  assert(pg.url() === base + '/index.html?learner=testotter-101' && /starts fresh/.test(await pg.textContent('#hsBox')), 'with online saving off, a child who typed their code still gets an icon that knows them, and the box says work stays behind'); await pg.close();
  const gh2 = await device({ api:false, icon:true }); pg = await open(gh2, '/index.html?learner=testotter-101'); await pg.waitForTimeout(2500);
  assert(await pg.evaluate(() => !document.getElementById('hsBox') && FabHomeScreen.footHTML() === ''), 'and the icon asks for nothing'); await pg.close();

  assert(!errs.length, 'no page errors ' + errs.slice(0, 3).join(' | '));
  await b.close(); server.close(); console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
