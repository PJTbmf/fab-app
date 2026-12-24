/* ============ ☁️ FabCloud: the child's side of online saving (round 74, 11 Dec 2026) ============
   OFF unless all three are true:
     1. the app is served from BMF's Azure address (or a tester has set localStorage 'fab-cloud-api'),
     2. the child has a Fab code, and
     3. their link carried their private key (&k=…), which is kept on this device and taken out of the address bar.
   On GitHub Pages none of this happens, and everything keeps working on the device exactly as before.
   When it is on:
     • pull: the child's set work (My tasks), their teacher's comments and rewards (never the assessment), and their
       flightpath progress from another device arrive from the store.
     • push: their lesson answers, the app's marks and hand-in, and their flightpath progress go to the store, a minute at a time
       and when the page is hidden. Nothing is ever deleted on the device because of the store.
   Until BMF signs off the DPIA and privacy notice, the store itself refuses every code that does not start with "test". */
(function(){
  'use strict';
  const CODE_RE = /^[a-z]{2,12}-\d{3}$/;
  const KEY_RE = /^[A-Za-z0-9_-]{20,64}$/;
  const ls = {
    get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
    set(k, v){ try{ localStorage.setItem(k, v); }catch(e){} },
    del(k){ try{ localStorage.removeItem(k); }catch(e){} },
    json(k, f){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? f : v; }catch(e){ return f; } }
  };
  const S = { status:'off', last:0, msg:'' };
  function api(){
    const o = ls.get('fab-cloud-api'); if(o && /^(\/|https:\/\/)/.test(o)) return o.replace(/\/$/, '');
    return /\.azurestaticapps\.net$|^app\.bemorefab\.co\.uk$/.test(location.hostname) ? '/api' : '';
  }
  function code(){ try{ const c = typeof fabLearnerCode === 'function' ? fabLearnerCode() : ''; return CODE_RE.test(c || '') ? c : ''; }catch(e){ return ''; } }
  const keyName = c => 'fab-cloud-key-' + c, forgotName = c => 'fab-cloud-forgot-' + c;
  const key = c => { const k = ls.get(keyName(c)) || ''; return KEY_RE.test(k) ? k : ''; };
  function on(){ const c = code(); return !!(api() && c && key(c)); }

  /* the key arrives once, in the child's link; keep it on this device and take it out of the address bar */
  (function capture(){
    try{
      const q = new URLSearchParams(location.search), k = q.get('k'), c = (q.get('learner') || '').trim().toLowerCase();
      if(k && KEY_RE.test(k) && CODE_RE.test(c)) ls.set(keyName(c), k);
      if(k && KEY_RE.test(k) && CODE_RE.test(c)) ls.del(forgotName(c));
      /* round 78: a home screen icon carries the key after the # sign (homescreen.js). It only fills an empty slot, so an old icon
         can never undo a newer link, and it is ignored once this device has been told to forget the key. */
      const hm = /(?:^#|&)hk=([A-Za-z0-9_-]{20,64})(?=&|$)/.exec(location.hash || ''), rest = hm ? (location.hash || '').replace(hm[0], '').replace(/^&/, '#') : location.hash;
      if(hm && CODE_RE.test(c) && !key(c) && !ls.get(forgotName(c))) ls.set(keyName(c), hm[1]);
      if(q.has('k') || hm){ q.delete('k'); const s = q.toString(); history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + rest); }
    }catch(e){}
  })();

  async function req(method, path, body){
    const c = code(), k = key(c); if(!api() || !c || !k) return null;
    const ctl = typeof AbortController === 'function' ? new AbortController() : null, timer = ctl ? setTimeout(() => ctl.abort(), 9000) : 0;
    try{
      const r = await fetch(api() + '/' + path, { method, cache:'no-store', signal:ctl ? ctl.signal : undefined,
        headers:{ 'Content-Type':'application/json', 'X-Fab-Code':c, 'X-Fab-Key':k }, body:body == null ? undefined : JSON.stringify(body) });
      if(r.status === 401){ S.status = 'refused'; S.msg = 'This link is not recognised. Your work is still safe on this device.'; return null; }
      if(!r.ok){ S.status = 'offline'; S.msg = 'Saving online will try again soon.'; return null; }
      S.status = 'ok'; S.msg = ''; S.last = Date.now(); return await r.json();
    }catch(e){ S.status = 'offline'; S.msg = 'Saving online will try again soon.'; return null; }
    finally{ if(timer) clearTimeout(timer); }
  }
  const iso = ms => { if(!ms) return ''; const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  /* flightpath progress lives in bmf_progress_<pack>_<code>; it travels whole, and the newer copy wins */
  function fpLocal(c){
    const out = {}; try{ for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i) || '', m = /^bmf_progress_(.+)_([a-z]{2,12}-\d{3})$/.exec(k); if(m && m[2] === c){ const v = ls.json(k, null); if(v && typeof v === 'object') out[m[1]] = v; } } }catch(e){}
    return out;
  }
  let pulling = null;
  async function pull(){
    if(!on()) return false; if(pulling) return pulling;
    pulling = (async () => {
      const c = code(), me = await req('GET', 'child/me'); if(!me) return false;
      try{ if(window.FabStore && FabStore.merge) (me.feedback || []).forEach(f => FabStore.merge(c, f.item, { comment:f.comment, rewards:f.rewards, t:f.t })); }catch(e){}
      try{
        const x = (me.tasks || []).filter(t => t && t.item).slice(0, 30).map(t => [t.item, '', t.note || '', '', iso(t.start), '']);
        if(x.length && window.FabBurrow && FabBurrow.apply) FabBurrow.apply(c, { t:Date.now(), m:1, w:1, x });
      }catch(e){}
      try{
        const fp = me.progress && me.progress.fp; if(fp && typeof fp === 'object') Object.keys(fp).slice(0, 60).forEach(id => {
          if(!/^[A-Za-z0-9_-]{1,80}$/.test(id)) return; const k = 'bmf_progress_' + id + '_' + c, mine = ls.json(k, null), theirs = fp[id];
          if(theirs && typeof theirs === 'object' && (!mine || (Number(theirs.saved) || 0) > (Number(mine.saved) || 0))) ls.set(k, JSON.stringify(theirs)); });
      }catch(e){}
      try{ window.dispatchEvent(new CustomEvent('fabcloud:pulled')); }catch(e){}
      return true;
    })();
    try{ return await pulling; }finally{ pulling = null; }
  }
  let pushing = false;
  async function push(){
    if(!on() || pushing) return false; pushing = true;
    try{
      const c = code(), sentK = 'fab-cloud-sent-' + c, sent = ls.json(sentK, {}) || {};
      /* lessons: answers, the app's marks and the hand-in, when they have changed */
      if(window.FabBooklets && FabBooklets.known) for(const x of FabBooklets.known(c).slice(0, 80)){
        const id = 'bk:' + x.b.id, t = Number(x.d.t) || 0; if(!t || sent[id] >= t) continue;
        let m = { got:0, tried:0 }; try{ m = FabBooklets.mark(x.b, x.d.a); }catch(e){}
        const r = await req('PUT', 'child/work/' + encodeURIComponent(id), { answers:x.d.a, marks:{ got:m.got || 0, tried:m.tried || 0 }, handedIn:!!x.d.a.done });
        if(!r) return false; sent[id] = t; ls.set(sentK, JSON.stringify(sent));
      }
      /* flightpath progress, when it has changed */
      const fp = fpLocal(c), sig = JSON.stringify(fp).length + ':' + Object.keys(fp).map(k => fp[k].saved || 0).join(',');
      if(Object.keys(fp).length && sent['@fp'] !== sig){ const r = await req('PUT', 'child/progress', { data:{ fp } }); if(!r) return false; sent['@fp'] = sig; ls.set(sentK, JSON.stringify(sent)); }
      return true;
    }finally{ pushing = false; }
  }
  /* the device forgets the key (e.g. a shared computer); the work stays on the device */
  function forget(){ const c = code(); if(c){ ls.del(keyName(c)); ls.set(forgotName(c), '1'); } S.status = 'off'; }
  /* round 78, for homescreen.js: what a new icon carries, and a private link pasted by a grown-up */
  function handover(){ const c = code(); return on() && S.status !== 'refused' ? 'hk=' + key(c) : ''; }
  function accept(text, want){
    let u; try{ u = new URL((/https?:\/\/\S+/.exec(String(text || '')) || [''])[0]); }catch(e){ return { ok:false, why:'link' }; }
    const c = (u.searchParams.get('learner') || '').trim().toLowerCase(), k = u.searchParams.get('k') || (/(?:^#|&)hk=([A-Za-z0-9_-]+)/.exec(u.hash) || [])[1] || '';
    if(!CODE_RE.test(c) || !KEY_RE.test(k)) return { ok:false, why:'link' };
    if(want && want !== c) return { ok:false, why:'other' };
    ls.set(keyName(c), k); ls.del(forgotName(c)); return { ok:true, code:c };
  }
  function status(){ return on() ? { on:true, status:S.status === 'off' ? 'waiting' : S.status, last:S.last, msg:S.msg } : { on:false, status:'off', last:0, msg:'' }; }

  function start(){
    if(!on()) return; S.status = 'waiting';
    setTimeout(() => { pull().then(push); }, 1500);
    setInterval(() => { push(); }, 60000);
    document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') push(); else pull(); });
    window.addEventListener('pagehide', () => { push(); });
  }
  window.FabCloud = { on, api, pull, push, forget, status, start, handover, accept };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
