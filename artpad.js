/* ============ 🎨 Fab art pad: the Make More FAB Studio pad, for any page in the app ============
   1 Dec (Patrick): "When the children do their turn, maybe we could have the same canvas as the 'draw' one from the Make More Fab
   studio … They should be able to add pictures and decorate their designs."
   The drawing engine is the studio's own (pencil, felt tip, real-feeling watercolour, water, big brush, stamps, rubber), copied from
   Fab Fox World's pad so the two feel the same. On top: a picture (from the device or the page's own pictures) or some words, which the
   child moves and sizes, then sticks down. Undo, Start again, paper colours.
   FabArtPad.mount(host, { label, paper, load:dataURL, onSave(dataURL), pics:{ name:svg } }) → { pad, save(), destroy() }
   Nothing is sent anywhere: the caller decides where the picture is kept. */
(function(){
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const snd = k => { try{ window.Sound && Sound[k] && Sound[k](); }catch(e){} };
  const COLS = ['#2B1A12', '#FE4D02', '#ef915e', '#f3bb17', '#ffd483', '#4F7A2E', '#7fb069', '#3F6A8C', '#5aa9e6', '#9b6bd1', '#ff8fab', '#8d5a3b', '#ffffff'];
  const STAMPS = ['⭐', '❤️', '🦊', '🌸', '🌈', '☀️', '🌳', '🏰', '🛡️', '❄️', '⛄', '🦋', '🍂', '✨', '🎄', '🚩'];
  const PAPERS = ['#fffdf6', '#fff1f5', '#eef6ff', '#f1f8ea', '#fff6d6'];
  const SIZES = { pen:[3, 6, 11], felt:[9, 16, 26], water:[16, 30, 50], wash:[18, 34, 56], big:[30, 52, 84], rub:[16, 34, 64], stamp:[56, 90, 140] };
  const TOOLS = { pen:['✏️', 'Pencil'], felt:['🖊️', 'Felt tip'], water:['🎨', 'Watercolour'], wash:['💧', 'Water'], big:['🖌️', 'Big brush'], stamp:['⭐', 'Stamps'], rub:['🧽', 'Rubber'] };
  const hexA = (col, a) => { const n = parseInt(String(col).slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; };
  const posOf = (c, e) => { const r = c.getBoundingClientRect(); return { x:(e.clientX - r.left) * c.width / r.width, y:(e.clientY - r.top) * c.height / r.height }; };
  const emo = (g, e, x, y, s) => { g.save(); g.font = Math.round(s) + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, x, y); g.restore(); };
  let GRAIN = null, GRAINURL = '', CLOUD = null;
  function grain(){ if(GRAIN) return GRAIN; const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'), d = g.createImageData(160, 160);
    for(let i = 0; i < d.data.length; i += 4){ const v = Math.random(); d.data[i] = 120; d.data[i + 1] = 92; d.data[i + 2] = 58; d.data[i + 3] = v < .45 ? Math.floor(v * 26) : 0; } g.putImageData(d, 0, 0); GRAIN = c; GRAINURL = c.toDataURL(); return c; }
  function cloud(){ if(CLOUD) return CLOUD; const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N), val = new Float32Array(N * N);
    [[6, .5], [12, .3], [24, .2]].forEach(([n, amp]) => { const gr = []; for(let i = 0; i < n * n; i++) gr.push(Math.random()); const s = N / n, sm = t => t * t * (3 - 2 * t);
      for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){ const gx = x / s, gy = y / s, x0 = Math.floor(gx) % n, y0 = Math.floor(gy) % n, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n, fx = sm(gx - Math.floor(gx)), fy = sm(gy - Math.floor(gy));
        const a = gr[y0 * n + x0] * (1 - fx) + gr[y0 * n + x1] * fx, b = gr[y1 * n + x0] * (1 - fx) + gr[y1 * n + x1] * fx; val[y * N + x] += (a * (1 - fy) + b * fy) * amp; } });
    for(let i = 0; i < N * N; i++){ const v = Math.max(0, Math.min(1, (val[i] - .28) * 1.35)); d.data[i * 4 + 3] = Math.round(v * v * 230); } g.putImageData(d, 0, 0); CLOUD = c; return c; }

  /* the studio's drawing engine (from Fab Fox World's makePad, without the mirror and the demo) */
  function engine(box, W, H, opt){
    grain();
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.className = 'ap-c'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', opt.label || 'Your drawing paper');
    const lc = document.createElement('canvas'); lc.width = W; lc.height = H; lc.className = 'ap-l'; lc.setAttribute('aria-hidden', 'true');
    const ov = document.createElement('canvas'); ov.width = W; ov.height = H; ov.className = 'ap-o'; ov.setAttribute('aria-hidden', 'true');
    box.appendChild(c); box.appendChild(lc); box.appendChild(ov);
    const g = c.getContext('2d'), l = lc.getContext('2d'), o = ov.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round';
    const wl = document.createElement('canvas'); wl.width = W; wl.height = H; const w2 = wl.getContext('2d'), WCA = .5; lc.style.opacity = WCA;
    const GS = 16, GX = Math.ceil(W / GS), GY = Math.ceil(H / GS), wet = new Float32Array(GX * GY), tiny = document.createElement('canvas'); tiny.width = GX; tiny.height = GY;
    const tg = tiny.getContext('2d'), tid = tg.createImageData(GX, GY);
    const pad = { W, H, c, g, box, tool:'felt', col:'#2B1A12', size:1, stamp:'⭐', paper:opt.paper || '#fffdf6', hist:[], bleed:[], dirty:false, onStroke:null, wetOn:false, busy:false };
    const wi = (x, y) => { const gx = Math.floor(x / GS), gy = Math.floor(y / GS); return gx < 0 || gy < 0 || gx >= GX || gy >= GY ? -1 : gy * GX + gx; };
    const wetAt = (x, y) => { const i = wi(x, y); return i < 0 ? 0 : wet[i]; };
    const wetAdd = (x, y, r, v) => { const ax = Math.max(0, Math.floor((x - r) / GS)), bx = Math.min(GX - 1, Math.floor((x + r) / GS)), ay = Math.max(0, Math.floor((y - r) / GS)), by = Math.min(GY - 1, Math.floor((y + r) / GS));
      for(let gy = ay; gy <= by; gy++) for(let gx = ax; gx <= bx; gx++){ const d = Math.hypot(gx * GS + GS / 2 - x, gy * GS + GS / 2 - y); if(d < r){ const i = gy * GX + gx; wet[i] = Math.min(1, Math.max(wet[i], v * (1 - d / r * .5))); } } pad.wetOn = true; };
    const R = () => SIZES[pad.tool][pad.size];
    let wcOn = false, wcDirty = false, wcLast = 0, down = false, last = null, cloudM = null;
    function wcBegin(){ if(!wcOn){ wcOn = true; w2.clearRect(0, 0, W, H); try{ cloudM = new DOMMatrix().translate(Math.random() * 256, Math.random() * 256).rotate(Math.random() * 360); }catch(e){ cloudM = null; } } wcDirty = true; wcLast = performance.now(); }
    function wcRender(){ l.clearRect(0, 0, W, H); if(!wcOn) return; l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.drawImage(wl, 0, 0);
      l.globalCompositeOperation = 'destination-out'; l.globalAlpha = .36; const pt = l.createPattern(cloud(), 'repeat'); try{ if(cloudM) pt.setTransform(cloudM); }catch(e){} l.fillStyle = pt; l.fillRect(0, 0, W, H); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; wcDirty = false; }
    function wcFlush(){ if(!wcOn) return; wcRender(); g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = WCA; g.drawImage(lc, 0, 0); g.restore(); wcOn = false; l.clearRect(0, 0, W, H); pad.bleed = []; }
    function wcDrop(){ wcOn = false; l.clearRect(0, 0, W, H); pad.bleed = []; }
    pad.flush = wcFlush;
    function dabWater(x, y, r, col){ const w = wetAt(x, y), j = 1 + (Math.random() * 2 - 1) * .12, rr = r * j * (1 + .8 * w), jx = (Math.random() * 2 - 1) * r * .08, jy = (Math.random() * 2 - 1) * r * .08;
      const gr = w2.createRadialGradient(x + jx, y + jy, 0, x + jx, y + jy, rr); gr.addColorStop(0, hexA(col, .9 - .25 * w)); gr.addColorStop(.55 - .2 * w, hexA(col, .8 - .25 * w)); gr.addColorStop(1, hexA(col, 0));
      w2.fillStyle = gr; w2.beginPath(); w2.arc(x + jx, y + jy, rr, 0, 7); w2.fill(); wetAdd(x, y, r * .7, .22);
      if(w > .25 && pad.bleed.length < 220 && Math.random() < .3){ const an = Math.random() * 7, sp = 30 + Math.random() * 50; pad.bleed.push({ x, y, vx:Math.cos(an) * sp, vy:Math.sin(an) * sp, col, r:r * (.45 + Math.random() * .3), life:1 + Math.random() * 1.2 }); } }
    function dabBig(x, y, r, col){ const gr = g.createRadialGradient(x, y, r * .2, x, y, r); gr.addColorStop(0, hexA(col, .16)); gr.addColorStop(1, hexA(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    function seg(a, b){ const t = pad.tool, r = R(), col = pad.col; if(t === 'rub') wcFlush();
      if(t === 'pen' || t === 'felt' || t === 'rub'){ g.globalCompositeOperation = t === 'rub' ? 'destination-out' : 'source-over'; g.strokeStyle = t === 'rub' ? '#000' : col; g.lineWidth = r; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.globalCompositeOperation = 'source-over'; pad.dirty = true; return; }
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]), st = Math.max(2, r * (t === 'water' ? .22 : .35)), n = Math.max(1, Math.ceil(d / st));
      if(t === 'water') wcBegin();
      for(let i = 1; i <= n; i++){ const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; if(t === 'water') dabWater(x, y, r, col); else if(t === 'wash') wetAdd(x, y, r, 1); else dabBig(x, y, r, col); } pad.dirty = true; }
    c.style.touchAction = 'none';
    c.addEventListener('pointerdown', e => { if(pad.busy) return; e.preventDefault(); const p = posOf(c, e); wcFlush(); pad.snap();
      if(pad.tool === 'stamp'){ emo(g, pad.stamp, p.x, p.y, SIZES.stamp[pad.size]); pad.dirty = true; snd('pop'); pad.onStroke && pad.onStroke(); return; }
      down = true; last = [p.x, p.y]; try{ c.setPointerCapture(e.pointerId); }catch(err){} seg(last, [p.x + .1, p.y + .1]); });
    c.addEventListener('pointermove', e => { if(!down) return; const p = posOf(c, e), q = [p.x, p.y]; seg(last, q); last = q; });
    const up = () => { if(down){ down = false; setTimeout(() => { wcFlush(); pad.onStroke && pad.onStroke(); }, 650); } };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    pad.snap = () => { try{ pad.hist.push(g.getImageData(0, 0, W, H)); if(pad.hist.length > 10) pad.hist.shift(); }catch(e){} };
    pad.undo = () => { wcDrop(); const h = pad.hist.pop(); if(h) g.putImageData(h, 0, 0); return !!h; };
    pad.clear = () => { wcFlush(); pad.snap(); g.clearRect(0, 0, W, H); wet.fill(0); pad.bleed = []; pad.dirty = false; };
    pad.setPaper = col => { pad.paper = col; box.style.backgroundColor = col; };
    pad.draw = (im, x, y, w, h) => { wcFlush(); pad.snap(); g.drawImage(im, x, y, w, h); pad.dirty = true; };
    pad.text = (t, x, y, size, col) => { wcFlush(); pad.snap(); g.save(); g.fillStyle = col; g.font = '700 ' + Math.round(size) + "px 'Comic Neue','Comic Sans MS','Chalkboard SE',sans-serif"; g.textBaseline = 'top';
      String(t).split('\n').forEach((line, i) => g.fillText(line, x, y + i * size * 1.2)); g.restore(); pad.dirty = true; };
    pad.export = maxW => { wcFlush(); const k = Math.min(1, (maxW || 900) / W), e2 = document.createElement('canvas'); e2.width = Math.round(W * k); e2.height = Math.round(H * k); const x = e2.getContext('2d');
      x.fillStyle = pad.paper; x.fillRect(0, 0, e2.width, e2.height); x.drawImage(c, 0, 0, e2.width, e2.height); return e2.toDataURL('image/jpeg', .72); };
    let lt = performance.now();
    pad.tick = () => { const now = performance.now(), dt = Math.min(.05, (now - lt) / 1000); lt = now;
      if(pad.bleed.length && wcOn){ pad.bleed.forEach(b => { b.life -= dt; const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt; if(wetAt(nx, ny) < .15){ b.life = 0; return; }
          b.x = nx; b.y = ny; b.vx *= .97; b.vy *= .97; const gr = w2.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r); gr.addColorStop(0, hexA(b.col, .22)); gr.addColorStop(1, hexA(b.col, 0)); w2.fillStyle = gr; w2.beginPath(); w2.arc(b.x, b.y, b.r, 0, 7); w2.fill(); });
        pad.bleed = pad.bleed.filter(b => b.life > 0); wcDirty = true; }
      if(wcDirty) wcRender();
      if(wcOn && !down && !pad.bleed.length && now - wcLast > 600) wcFlush();
      let any = false; if(pad.wetOn){ const f = Math.exp(-dt / 16); for(let i = 0; i < wet.length; i++){ if(wet[i] > .01){ wet[i] *= f; any = true; } else wet[i] = 0; } pad.wetOn = any; }
      o.clearRect(0, 0, W, H);
      if(any){ for(let i = 0; i < wet.length; i++){ const j = i * 4; tid.data[j] = 150; tid.data[j + 1] = 195; tid.data[j + 2] = 245; tid.data[j + 3] = Math.round(wet[i] * 70); } tg.putImageData(tid, 0, 0); o.imageSmoothingEnabled = true; o.drawImage(tiny, 0, 0, W, H); } };
    return pad;
  }

  /* ---------- the pad with its tools, a picture or words to place, and saving ---------- */
  const PADS = new Set();
  let raf = 0;
  function loop(){ PADS.forEach(P => { if(!P.host.isConnected){ PADS.delete(P); return; } try{ P.pad.tick(); }catch(e){} }); raf = PADS.size ? requestAnimationFrame(loop) : 0; }
  function mount(host, opt){
    opt = opt || {}; const W = opt.w || 1100, H = opt.h || 640;
    host.classList.add('ap'); host.innerHTML = `<div class="ap-bar" role="toolbar" aria-label="Drawing tools">
        <div class="ap-g ap-tools">${Object.keys(TOOLS).map(k => `<button type="button" class="ap-b" data-apt="${k}" aria-pressed="false"><i aria-hidden="true">${TOOLS[k][0]}</i><span>${TOOLS[k][1]}</span></button>`).join('')}</div>
        <div class="ap-g ap-cols">${COLS.map(c => `<button type="button" class="ap-sw" data-apc="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('')}</div>
        <div class="ap-g ap-stamps" hidden>${STAMPS.map(s => `<button type="button" class="ap-st" data-aps="${s}" aria-label="Stamp ${s}">${s}</button>`).join('')}</div>
        <div class="ap-g ap-sizes">${['Small', 'Medium', 'Big'].map((s, i) => `<button type="button" class="ap-b ap-sz" data-apz="${i}" aria-label="${s}"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${[7, 13, 21][i]}" fill="#2B1A12"/></svg></button>`).join('')}</div>
        <div class="ap-g ap-more"><button type="button" class="ap-b" data-apx="pic"><i aria-hidden="true">🖼️</i><span>Picture</span></button><button type="button" class="ap-b" data-apx="text"><i aria-hidden="true">🔤</i><span>Words</span></button>
          <button type="button" class="ap-b" data-apx="paper"><i aria-hidden="true">📄</i><span>Paper</span></button><button type="button" class="ap-b" data-apx="undo"><i aria-hidden="true">↩️</i><span>Undo</span></button><button type="button" class="ap-b" data-apx="clear"><i aria-hidden="true">🗑️</i><span>Start again</span></button></div>
      </div>
      <div class="ap-panel" hidden></div>
      <div class="ap-box"></div>`;
    const box = host.querySelector('.ap-box'), bar = host.querySelector('.ap-bar'), panel = host.querySelector('.ap-panel');
    box.style.aspectRatio = W + '/' + H; box.style.backgroundColor = opt.paper || '#fffdf6'; grain(); box.style.backgroundImage = 'url(' + GRAINURL + ')';
    const pad = engine(box, W, H, opt);
    if(opt.load){ const im = new Image(); im.onload = () => { try{ pad.g.drawImage(im, 0, 0, W, H); }catch(e){} }; im.src = opt.load; }
    let saveT = 0; const save = () => { clearTimeout(saveT); if(!opt.onSave) return; try{ opt.onSave(pad.export(opt.saveW || 760)); }catch(e){} };
    pad.onStroke = () => { clearTimeout(saveT); saveT = setTimeout(save, 400); };
    const paint = () => {
      bar.querySelectorAll('[data-apt]').forEach(b => { const on = pad.tool === b.dataset.apt; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      bar.querySelectorAll('[data-apc]').forEach(b => b.classList.toggle('on', b.dataset.apc === pad.col && !/stamp|rub|wash/.test(pad.tool)));
      bar.querySelectorAll('[data-apz]').forEach(b => b.classList.toggle('on', Number(b.dataset.apz) === pad.size));
      bar.querySelectorAll('[data-aps]').forEach(b => b.classList.toggle('on', b.dataset.aps === pad.stamp));
      bar.querySelector('.ap-stamps').hidden = pad.tool !== 'stamp'; bar.querySelector('.ap-cols').hidden = pad.tool === 'stamp'; };
    let armed = 0;
    bar.addEventListener('click', e => {
      const t = e.target.closest('[data-apt]'), cl = e.target.closest('[data-apc]'), z = e.target.closest('[data-apz]'), st = e.target.closest('[data-aps]'), x = e.target.closest('[data-apx]');
      if(t){ pad.tool = t.dataset.apt; if(/pen|felt|water|big/.test(pad.tool)) pad.lastDraw = pad.tool; }
      else if(cl){ pad.col = cl.dataset.apc; if(/stamp|rub|wash/.test(pad.tool)) pad.tool = pad.lastDraw || 'felt'; }
      else if(z) pad.size = Number(z.dataset.apz);
      else if(st){ pad.stamp = st.dataset.aps; pad.tool = 'stamp'; }
      else if(x){ const k = x.dataset.apx;
        if(k === 'undo'){ if(pad.undo()) pad.onStroke(); }
        else if(k === 'clear'){ if(!armed){ armed = 1; x.querySelector('span').textContent = 'Tap again'; setTimeout(() => { armed = 0; x.querySelector('span').textContent = 'Start again'; }, 2500); return; } armed = 0; x.querySelector('span').textContent = 'Start again'; pad.clear(); pad.onStroke(); }
        else if(k === 'paper') openPanel('paper'); else if(k === 'pic') openPanel('pic'); else if(k === 'text') openPanel('text'); }
      else return;
      snd('tick'); paint(); });
    /* the panel for paper, pictures and words */
    function openPanel(k){
      if(!panel.hidden && panel.dataset.k === k){ panel.hidden = true; return; } panel.dataset.k = k; panel.hidden = false;
      if(k === 'paper') panel.innerHTML = `<b>Paper colour</b> ${PAPERS.map(c => `<button type="button" class="ap-sw" data-app="${c}" style="background:${c}" aria-label="Paper ${c}"></button>`).join('')}`;
      if(k === 'pic'){ const P = opt.pics || {}; panel.innerHTML = `<b>Add a picture</b> <span class="ap-hint">Pictures of things, not people.</span>
        <div class="ap-pics">${Object.keys(P).map(n => `<button type="button" class="ap-pic" data-appic="${esc(n)}" aria-label="${esc(n.replace(/-/g, ' '))}">${P[n]}</button>`).join('')}
        <label class="ap-b ap-file"><i aria-hidden="true">📁</i><span>From this device</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></label></div>`; }
      if(k === 'text') panel.innerHTML = `<label><b>Your words</b> <input type="text" class="ap-tin" maxlength="60" placeholder="e.g. drawbridge"></label>
        <button type="button" class="ap-b go" data-aptxt>Place them</button>`;
      const f = panel.querySelector('input[type=file]');
      if(f) f.addEventListener('change', () => { const file = f.files && f.files[0]; if(!file) return; const rd = new FileReader(); rd.onload = () => place(rd.result); rd.readAsDataURL(file); });
    }
    panel.addEventListener('click', e => {
      const p = e.target.closest('[data-app]'), pic = e.target.closest('[data-appic]'), tx = e.target.closest('[data-aptxt]');
      if(p){ pad.setPaper(p.dataset.app); pad.onStroke(); snd('tick'); }
      if(pic){ const svg = (opt.pics || {})[pic.dataset.appic]; if(svg) place('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.indexOf('xmlns') < 0 ? svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"') : svg)); }
      if(tx){ const v = (panel.querySelector('.ap-tin') || {}).value; if(v && v.trim()) placeText(v.trim()); } });
    /* a picture or words float over the paper: drag to move, the corner to size, then stick it down */
    function floater(el, done, onLay){
      panel.hidden = true; pad.busy = true; const fl = document.createElement('div'); fl.className = 'ap-float'; fl.appendChild(el);
      fl.insertAdjacentHTML('beforeend', '<span class="ap-grip" aria-hidden="true"></span><div class="ap-fbtns"><button type="button" class="ap-b go" data-apok>📌 Stick it down</button><button type="button" class="ap-b" data-apno>✖ Not this</button></div>');
      box.appendChild(fl); const B = box.getBoundingClientRect(); let x = .3, y = .25, w = .4;
      const lay = () => { fl.style.left = (x * 100) + '%'; fl.style.top = (y * 100) + '%'; fl.style.width = (w * 100) + '%'; onLay && onLay(w * box.clientWidth); }; lay();
      let mode = '', sx = 0, sy = 0, ox = 0, oy = 0, ow = 0;
      fl.addEventListener('pointerdown', e => { if(e.target.closest('button')) return; const r = box.getBoundingClientRect(); mode = e.target.classList.contains('ap-grip') ? 'size' : 'move'; sx = e.clientX / r.width; sy = e.clientY / r.height; ox = x; oy = y; ow = w; try{ fl.setPointerCapture(e.pointerId); }catch(err){} e.preventDefault(); });
      fl.addEventListener('pointermove', e => { if(!mode) return; const r = box.getBoundingClientRect(), dx = e.clientX / r.width - sx, dy = e.clientY / r.height - sy;
        if(mode === 'move'){ x = Math.max(-.2, Math.min(.95, ox + dx)); y = Math.max(-.2, Math.min(.95, oy + dy)); } else w = Math.max(.06, Math.min(1, ow + dx)); lay(); });
      fl.addEventListener('pointerup', () => { mode = ''; });
      fl.querySelector('[data-apno]').addEventListener('click', () => { fl.remove(); pad.busy = false; });
      fl.querySelector('[data-apok]').addEventListener('click', () => { const r = box.getBoundingClientRect(), er = el.getBoundingClientRect();
        done(x * W, y * H, er.width * W / r.width, er.height * H / r.height); fl.remove(); pad.busy = false; pad.onStroke(); snd('pop'); });
      void B;
    }
    function place(src){ const im = new Image(); im.onload = () => { im.className = 'ap-fimg'; im.alt = ''; floater(im, (x, y, w, h) => pad.draw(im, x, y, w, h)); }; im.src = src; }
    function placeText(t){ const s = document.createElement('div'); s.className = 'ap-ftext'; s.textContent = t; s.style.color = pad.col === '#ffffff' ? '#2B1A12' : pad.col;
      floater(s, (x, y, w, h) => pad.text(t, x, y, Math.max(16, h * .82), s.style.color), px => { s.style.fontSize = Math.max(14, px / Math.max(3, t.length) * 1.7) + 'px'; }); }
    paint(); const P = { host, pad, save, destroy(){ PADS.delete(P); } }; PADS.add(P); if(!raf) raf = requestAnimationFrame(loop);
    return P;
  }

  const css = document.createElement('style'); css.textContent = `
.ap{display:flex;flex-direction:column;gap:8px}
.ap-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:stretch}
.ap-g{display:flex;flex-wrap:wrap;gap:5px;background:#FFF6E6;border:2px solid #2B1A12;border-radius:16px 20px 16px 22px;padding:6px;align-items:center}
.ap-g[hidden]{display:none}
.ap-b{font:inherit;display:inline-flex;align-items:center;gap:4px;min-height:44px;padding:4px 9px;border:2px solid #2B1A12;border-radius:12px;background:#fff;cursor:pointer;font-size:.9rem}
.ap-b i{font-style:normal;font-size:1.3rem}.ap-b.on{background:#FFD483;box-shadow:inset 0 0 0 2px #2B1A12}.ap-b.go{background:#DDF0CF}
.ap-sz{padding:4px}.ap-sz svg{width:26px;height:26px}
.ap-sw{width:32px;height:32px;border-radius:50%;border:2px solid #2B1A12;cursor:pointer;padding:0}.ap-sw.on{outline:4px solid #F3BB17;outline-offset:1px}
.ap-st{font-size:1.5rem;width:44px;height:44px;border:2px solid transparent;border-radius:12px;background:#fff;cursor:pointer}.ap-st.on{border-color:#2B1A12;background:#FFD483}
.ap-panel{background:#fff;border:2px dashed #2B1A12;border-radius:14px;padding:8px 10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}.ap-panel[hidden]{display:none}
.ap-hint{font-size:.9rem;opacity:.8}.ap-pics{display:flex;flex-wrap:wrap;gap:8px;width:100%}.ap-pic{width:86px;height:70px;border:2px solid #2B1A12;border-radius:10px;background:#FFF6E6;cursor:pointer;padding:4px}.ap-pic svg{width:100%;height:100%}
.ap-tin{font:inherit;font-size:1.05rem;padding:6px 10px;border:2px solid #2B1A12;border-radius:10px;min-width:14em}
.ap-box{position:relative;width:100%;border:3px solid #2B1A12;border-radius:20px 26px 22px 28px / 26px 20px 28px 22px;overflow:hidden}
.ap-box canvas{position:absolute;inset:0;width:100%;height:100%}.ap-c{touch-action:none;cursor:crosshair}.ap-l,.ap-o{pointer-events:none}.ap-l{mix-blend-mode:multiply}
.ap-float{position:absolute;outline:3px dashed #E84432;outline-offset:3px;cursor:move;touch-action:none;z-index:2}
.ap-fimg{display:block;width:100%;height:auto;pointer-events:none}.ap-ftext{font:700 32px 'Comic Neue','Comic Sans MS',sans-serif;line-height:1.1;pointer-events:none;white-space:nowrap}
.ap-grip{position:absolute;right:-12px;bottom:-12px;width:26px;height:26px;border-radius:50%;background:#F3BB17;border:3px solid #2B1A12;cursor:nwse-resize}
.ap-fbtns{position:absolute;left:0;top:calc(100% + 16px);display:flex;gap:6px;white-space:nowrap}
`; document.head.appendChild(css);
  window.FabArtPad = { mount, tools:Object.keys(TOOLS) };
})();
