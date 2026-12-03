/* ============ 📤 FabSend: "Send to my teacher" and "Gather the work" (round 58, 2 Dec 2026) ============
   The audit found that a child's work stays in their own Pencil viewer, so a teacher could only mark it inside that viewer,
   one child at a time, with the child watching. Patrick: "Is Send to my teacher a way to hand work in? If so yes."
   Child: after "Hand it in", or from My work, "Send to my teacher" makes a short code holding the lessons they have handed in
   (answers, writing, small copies of drawings) under their Fab code. Never a name.
   Teacher: Teachers' area → 4. Review → Gather the work. Paste the codes (one or many). The work is saved in the teacher's own
   browser exactly as if the lesson had been done there, so Work, Assessment profiles and the writing notes all show it.
   Comments and rewards given there travel back inside the child's next link (burrow.js linkFor / apply, FabStore.merge).
   Nothing is sent anywhere: the code is copied (or saved as a file) and pasted by the teacher. When online saving arrives,
   this file is the one to switch off. */
(function(){
  'use strict';
  const CODE_RE = /^[a-z]{2,12}-\d{3}$/, ID_RE = /^[A-Za-z0-9:_.-]{1,80}$/, LOG = 'fab-gathered';
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const snd = k => { try{ Sound[k](); }catch(e){} };
  const who = () => { try{ return String((typeof fabLearnerCode === 'function' && fabLearnerCode()) || '').toLowerCase(); }catch(e){ return ''; } };
  const day = t => t ? new Date(t).toLocaleDateString('en-GB', { day:'numeric', month:'short' }) : '';

  /* ---- the code: FAB1. + base64url(deflate-raw(JSON)); FAB0. when the browser can't compress ---- */
  const b64u = bytes => { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)); const u = new Uint8Array(s.length); for(let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  async function pipe(bytes, Stream, kind){ const cs = new Stream(kind), w = cs.writable.getWriter(); w.write(bytes); w.close(); return new Uint8Array(await new Response(cs.readable).arrayBuffer()); }
  async function pack(obj){
    const raw = new TextEncoder().encode(JSON.stringify(obj));
    if(typeof CompressionStream === 'function'){ try{ return 'FAB1.' + b64u(await pipe(raw, CompressionStream, 'deflate-raw')); }catch(e){} }
    return 'FAB0.' + b64u(raw);
  }
  async function unpack(code){
    const m = /^FAB([01])\.([A-Za-z0-9_-]+)$/.exec(String(code || '').trim()); if(!m) throw new Error('not a code');
    let bytes = unb64u(m[2]); if(m[1] === '1') bytes = await pipe(bytes, DecompressionStream, 'deflate-raw');
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  /* drawings travel as small copies (a JPEG about 320 pixels wide), so a code stays short enough to copy */
  function shrink(src){ return new Promise(res => { try{ const im = new Image(); im.onload = () => { try{ const k = Math.min(1, 320 / (im.naturalWidth || 320)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .6)); }catch(e){ res(''); } }; im.onerror = () => res(''); im.src = src; }catch(e){ res(''); } }); }
  async function slim(v){
    if(typeof v === 'string') return v.indexOf('data:image') === 0 && v.length > 6000 ? shrink(v) : v;
    if(Array.isArray(v)) return Promise.all(v.map(slim));
    if(v && typeof v === 'object'){ const o = {}; for(const k of Object.keys(v)) o[k] = await slim(v[k]); return o; }
    return v;
  }

  /* ---- the child's side ---- */
  function handedIn(code){ try{ return FabBooklets.known(code).filter(x => x.d && x.d.a && x.d.a.done); }catch(e){ return []; } }
  async function build(code){
    code = String(code || who()).toLowerCase(); if(!CODE_RE.test(code)) return '';
    const L = handedIn(code); if(!L.length) return '';
    const w = []; for(const x of L) w.push([x.b.id, { a:await slim(x.d.a), p:x.d.p || 0, t:x.d.t || 0, n:x.d.n || (x.b.pages || []).length }]);
    return pack({ v:1, c:code, s:Date.now(), w });
  }
  const CSS = `.fs-wrap{position:fixed;inset:0;z-index:9000;background:rgba(43,26,18,.45);display:flex;align-items:center;justify-content:center;padding:16px}
    .fs-box{background:#FFF9EE;border:3px solid #2B1A12;border-radius:22px 26px 20px 24px;max-width:560px;width:100%;padding:18px 20px;box-shadow:0 6px 0 rgba(43,26,18,.25);font-family:inherit}
    .fs-box h2{margin:0 0 6px;font-size:1.4rem}.fs-box p{margin:6px 0}.fs-box textarea{width:100%;box-sizing:border-box;height:96px;font:600 .8rem/1.3 ui-monospace,monospace;border:2px solid #d9c49b;border-radius:12px;padding:8px;background:#fff;word-break:break-all}
    .fs-box .st-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.fs-list{margin:6px 0 0;padding-left:20px}.fs-ok{color:#2e6b1f;font-weight:700}
    .fs-send{margin-top:10px}.fs-bye{max-width:560px;margin:12px auto;padding:10px 14px;background:#FFF4D6;border:3px solid #f1dfb8;border-radius:16px;text-align:center}.fs-bye p{margin:0 0 6px}
    .fs-grid td,.fs-grid th{text-align:center;padding:5px 7px}.fs-grid th:first-child,.fs-grid td:first-child{text-align:left}.fs-grid .y{color:#2e6b1f;font-weight:800}.fs-grid .n{color:#b9a88f}.tc-gtable td,.tc-gtable th{padding:6px 8px}.fs-msgs{list-style:none;padding:0;margin:8px 0}.fs-msgs li{padding:4px 0}`;
  let css = false; const addCss = () => { if(css) return; css = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); };
  async function open(code){
    addCss(); code = String(code || who()).toLowerCase();
    document.querySelectorAll('.fs-wrap').forEach(x => x.remove());
    const wrap = document.createElement('div'); wrap.className = 'fs-wrap'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', 'Send to my teacher');
    const L = handedIn(code);
    wrap.innerHTML = `<div class="fs-box"><h2>📤 Send to my teacher</h2>${L.length ? `<p>This code carries the ${L.length === 1 ? 'lesson' : L.length + ' lessons'} you handed in. It has your Fab code, never your name.</p>
      <ul class="fs-list">${L.map(x => `<li>${h(x.b.short || x.b.t)}</li>`).join('')}</ul><textarea readonly aria-label="Your work code" id="fsCode">Making your code…</textarea>
      <div class="st-row"><button type="button" class="btn leaf" id="fsCopy">📋 Copy it</button><button type="button" class="btn soft" id="fsSave">⬇️ Save as a file</button><button type="button" class="btn soft" id="fsClose">Close</button></div>
      <p class="hint">Your teacher pastes it into “Gather the work” in the Teachers’ area.</p>` : `<p>Nothing to send yet. When you hand in a lesson, it can go to your teacher from here.</p><div class="st-row"><button type="button" class="btn soft" id="fsClose">Close</button></div>`}</div>`;
    document.body.appendChild(wrap);
    const close = () => { wrap.remove(); snd('tick'); };
    wrap.querySelector('#fsClose').addEventListener('click', close); wrap.addEventListener('click', e => { if(e.target === wrap) close(); });
    wrap.addEventListener('keydown', e => { if(e.key === 'Escape') close(); });
    if(!L.length){ wrap.querySelector('#fsClose').focus(); return; }
    const out = await build(code), ta = wrap.querySelector('#fsCode'); ta.value = out; wrap.querySelector('#fsCopy').focus();
    const sent = () => { try{ localStorage.setItem('fab-sent-' + code, String(Date.now())); }catch(e){} };
    wrap.querySelector('#fsCopy').addEventListener('click', e => { const b = e.currentTarget; const ok = () => { b.textContent = '✓ Copied'; sent(); snd('ding'); };
      try{ ta.select(); }catch(_){} try{ navigator.clipboard.writeText(out).then(ok, () => { try{ document.execCommand('copy'); ok(); }catch(_){ b.textContent = 'Select the code and copy it'; } }); }catch(_){ try{ document.execCommand('copy'); ok(); }catch(__){} } });
    wrap.querySelector('#fsSave').addEventListener('click', () => { try{ const a = document.createElement('a'); a.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(out); a.download = 'fab-work-' + code + '.txt'; document.body.appendChild(a); a.click(); a.remove(); sent(); snd('tick'); }catch(e){} });
    return out;
  }
  /* round 59: work handed in since the last time it was sent (Send counts as sent once the code is copied or saved) */
  function unsent(code){ code = String(code || who()).toLowerCase(); let at = 0; try{ at = Number(localStorage.getItem('fab-sent-' + code)) || 0; }catch(e){}
    return handedIn(code).filter(x => (Number(x.d.t) || Number(x.d.a.done) || 0) > at); }
  /* the Goodbye Circle: a gentle reminder, only when there is something to send, and never a must */
  function byeNudge(){
    const scr = document.getElementById('screen-goodbye'); if(!scr) return; let box = document.getElementById('fsBye');
    const code = who(), L = CODE_RE.test(code) ? unsent(code) : [];
    if(!L.length){ if(box) box.remove(); return; }
    addCss(); if(!box){ box = document.createElement('div'); box.id = 'fsBye'; box.className = 'fs-bye'; const row = scr.querySelector('.choice-row'); (row ? row.parentNode : scr).insertBefore(box, row ? row.nextSibling : null); }
    box.innerHTML = `<p>📤 ${L.length === 1 ? 'A lesson you handed in hasn’t' : L.length + ' lessons you handed in haven’t'} gone to your teacher yet. Would you like to send ${L.length === 1 ? 'it' : 'them'}? It’s up to you.</p>${button(code, 'Send to my teacher')}`;
  }
  try{ const scr = document.getElementById('screen-goodbye'); if(scr) new MutationObserver(() => { if(scr.classList.contains('active')) byeNudge(); }).observe(scr, { attributes:true, attributeFilter:['class'] }); }catch(e){}
  const button = (code, label) => `<button type="button" class="btn soft fs-send" data-fssend="${h(code || '')}">📤 ${h(label || 'Send to my teacher')}</button>`;
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-fssend]'); if(b){ e.preventDefault(); open(b.dataset.fssend || who()); } });

  /* ---- the teacher's side: Gather the work ---- */
  const log = () => { try{ const v = JSON.parse(localStorage.getItem(LOG) || '[]'); return Array.isArray(v) ? v : []; }catch(e){ return []; } };
  const count = () => log().length;
  async function gather(text){
    const tokens = String(text || '').match(/FAB[01]\.[A-Za-z0-9_-]+/g) || [], out = [], L = log();
    if(!tokens.length) return [{ bad:true, t:'No work codes found. A code starts with FAB1.' }];
    for(const tok of tokens){
      let o; try{ o = await unpack(tok); }catch(e){ out.push({ bad:true, t:'One code could not be read. Ask for it to be copied again.' }); continue; }
      const code = String(o && o.c || '').toLowerCase(); if(!o || o.v !== 1 || !CODE_RE.test(code) || !Array.isArray(o.w)){ out.push({ bad:true, t:'One code was not a Fab App work code.' }); continue; }
      const got = [];
      o.w.slice(0, 60).forEach(r => { const id = String(r && r[0] || ''), d = r && r[1]; if(!ID_RE.test(id) || !d || typeof d.a !== 'object' || Array.isArray(d.a)) return;
        const b = window.FabBooklets && FabBooklets.byId(id); if(!b){ got.push({ id, t:id, miss:true }); return; }
        const k = 'fab-booklet-' + id + '-' + code; let cur = null; try{ cur = JSON.parse(localStorage.getItem(k) || 'null'); }catch(e){}
        const nd = Number(d.a.done) || 0, cd = cur && cur.a ? Number(cur.a.done) || 0 : 0;
        if(!cur || nd > cd || (nd === cd && (Number(d.t) || 0) > (Number(cur.t) || 0))){ try{ localStorage.setItem(k, JSON.stringify({ a:d.a, p:Number(d.p) || 0, t:Number(d.t) || Date.now(), n:Number(d.n) || 0 })); }catch(e){} }
        const i = L.findIndex(x => x.c === code && x.id === id); const row = { c:code, id, done:nd, at:Date.now() }; if(i >= 0) L[i] = row; else L.push(row);
        got.push({ id, t:b.short || b.t }); });
      out.push({ code, got });
    }
    try{ localStorage.setItem(LOG, JSON.stringify(L.slice(-400))); }catch(e){}
    return out;
  }
  let msgs = [];
  /* round 59: who has sent which lesson, class by class (children not in a class are listed together) */
  function gridHTML(){
    const L = log(); if(!L.length) return ''; let C = []; try{ C = (window.FabTeach && FabTeach.classes()) || []; }catch(e){}
    const name = id => { try{ const b = FabBooklets.byId(id); return b ? b.short || b.t : id; }catch(e){ return id; } };
    const groups = C.filter(c => c.codes && c.codes.length).map(c => ({ n:c.n, codes:c.codes })), inClass = new Set([].concat(...groups.map(g => g.codes)));
    const other = [...new Set(L.map(r => r.c))].filter(c => !inClass.has(c)); if(other.length) groups.push({ n:groups.length ? 'Not in a class' : 'Everyone', codes:other });
    return groups.map(g => { const rows = L.filter(r => g.codes.includes(r.c)); if(!rows.length) return '';
      const ids = [...new Set(rows.slice().sort((a, b) => b.at - a.at).map(r => r.id))].slice(0, 8);
      return `<h3>${h(g.n)}: who has sent what</h3><div style="overflow-x:auto"><table class="st-table fs-grid" data-fsgrid="${h(g.n)}"><thead><tr><th>Fab code</th>${ids.map(id => `<th>${h(name(id))}</th>`).join('')}</tr></thead><tbody>${g.codes.map(c => `<tr><td><b>${h(c)}</b></td>${ids.map(id => { const r = rows.find(x => x.c === c && x.id === id);
        return r ? `<td class="y" title="Handed in ${h(day(r.done))}">✓ <small>${h(day(r.done))}</small></td>` : '<td class="n" aria-label="not sent yet">·</td>'; }).join('')}</tr>`).join('')}</tbody></table></div>`; }).join('');
  }
  function gatherHTML(){
    addCss();
    const L = log().slice().sort((a, b) => b.at - a.at), name = id => { try{ const b = FabBooklets.byId(id); return b ? b.short || b.t : id; }catch(e){ return id; } };
    return `<div class="me-card" id="tcGather"><h2>📥 Gather the work</h2>
      <p>Mark the whole class in one place, on your own computer, away from the children.</p>
      <ol class="tc-how"><li>When a child hands in a lesson, tap <b>📤 Send to my teacher</b> in their viewer (on the “All done!” page, or under My work in their Burrow).</li>
        <li><b>Copy</b> the code it shows (or save it as a file).</li><li><b>Paste</b> it below. You can paste several children’s codes at once.</li></ol>
      <label class="bw-note"><span>Work codes</span><textarea id="fsIn" rows="4" spellcheck="false" autocapitalize="none" placeholder="FAB1.…"></textarea></label>
      <div class="st-row"><button type="button" class="btn leaf" id="fsAdd">Add the work</button><label class="btn soft tc-file">Or choose saved files<input type="file" id="fsFiles" accept=".txt,text/plain" multiple hidden></label></div>
      ${msgs.length ? `<ul class="fs-msgs" aria-live="polite">${msgs.map(m => m.bad ? `<li>⚠️ ${h(m.t)}</li>` : `<li class="fs-ok">✓ ${h(m.code)}: ${m.got.length ? m.got.map(g => h(g.t) + (g.miss ? ' (this lesson isn’t in this browser’s library yet)' : '')).join(', ') : 'nothing handed in'}</li>`).join('')}</ul>` : ''}
      ${gridHTML()}
      ${L.length ? `<h3>Gathered on this computer</h3><div style="overflow-x:auto"><table class="st-table tc-gtable"><thead><tr><th>Fab code</th><th>Lesson</th><th>Handed in</th><th>Gathered</th></tr></thead><tbody>${L.slice(0, 60).map(r => `<tr><td><b>${h(r.c)}</b></td><td>${h(name(r.id))}</td><td>${h(day(r.done))}</td><td>${h(day(r.at))}</td></tr>`).join('')}</tbody></table></div>
        <div class="st-row"><button type="button" class="btn leaf" id="fsMark">Mark it in Work</button></div>` : '<p class="hint">Nothing gathered yet.</p>'}
      <p class="hint">Your comments and rewards go back to each child inside their next link (Plan a week or Set one task). Your assessment never does. Drawings arrive as small copies; the full drawing stays in the child’s viewer.</p></div>`;
  }
  function gatherWire(box, redraw){
    const add = async text => { msgs = await gather(text); snd(msgs.some(m => !m.bad) ? 'ding' : 'tick'); redraw(); };
    const b = box.querySelector('#fsAdd'); if(b) b.addEventListener('click', () => add((box.querySelector('#fsIn') || {}).value));
    const f = box.querySelector('#fsFiles'); if(f) f.addEventListener('change', async () => { let all = ''; for(const file of [...f.files].slice(0, 40)){ try{ all += '\n' + await file.text(); }catch(e){} } add(all); });
    const m = box.querySelector('#fsMark'); if(m) m.addEventListener('click', () => { try{ FabTeach.form.seeMarks = true; FabTeach.form.wf = 'new'; FabTeach.go('progress'); }catch(e){} });
  }

  window.FabSend = { build, open, button, pack, unpack, gather, gatherHTML, gatherWire, count, log, unsent, byeNudge, gridHTML };
})();
