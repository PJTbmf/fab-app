const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = '/home/claude/fab-app';
const TYPES = { '.svg':'image/svg+xml', '.webp':'image/webp', '.css':'text/css', '.html':'text/html; charset=utf-8', '.png':'image/png', '.js':'text/javascript', '.json':'application/json', '.mp3':'audio/mpeg' };
const server = http.createServer((req, res) => { const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)); if(!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()){ res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ headless:true, executablePath:'/usr/bin/google-chrome' });
  const page = await browser.newPage(); await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.waitForFunction(() => typeof FabBooklets !== 'undefined' && typeof FabVoice !== 'undefined' && window.FAB_BELL);
  const out = await page.evaluate(() => { const texts = [], seen = new Set(), add = t => { t = String(t || '').replace(/\s+/g, ' ').trim(); if(t && !seen.has(t)){ seen.add(t); texts.push(t); } };
    const walk = x => { if(!x || typeof x !== 'object') return; if(Array.isArray(x)){ x.forEach(walk); return; }
      if(Array.isArray(x.body) && !x.noSay && x.body.every(s => typeof s === 'string')) add(x.body.join(' ')); if(Array.isArray(x.model) && x.model.length && x.model.every(s => typeof s === 'string')) add(x.model.join(' '));
      ['watch', 'together', 'note', 'task', 'say'].forEach(k => { if(typeof x[k] === 'string') add(x[k]); }); Object.values(x).forEach(walk); };
    FabBooklets.every().forEach(walk); return { total:texts.length, miss:texts.filter(t => !FabVoice.bellClip(t)).map(t => ({ k:FabVoice.bellKey(t), t })), files:FAB_BELL.files.length, clips:Object.keys(FAB_BELL.clips).length }; });
  console.log(out.total, 'texts', out.miss.length, 'missing', out.files, 'files', out.clips, 'clips', out.miss.reduce((a, o) => a + o.t.length, 0), 'chars');
  fs.writeFileSync(process.argv[2] || '/home/claude/work/voice/spring1_lines.json', JSON.stringify(out.miss, null, 1));
  await browser.close(); server.close();
})();
