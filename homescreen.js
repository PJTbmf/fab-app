/* ============ 📲 The home screen icon (round 78, 24 Dec 2026) ============
   On an iPad or iPhone, an app on the home screen keeps its own storage, apart from Safari's. So a copy added to the
   home screen does not know the child's private key, and online saving stays off without anyone being told.
   This file:
     • gives a grown-up one place to add the icon (My Burrow, at the bottom). While that box is open, and only then, the address
       holds what the new icon needs: the child's Fab code and, when online saving is on, their private key after the # sign.
       The part after # is never sent to any server. Closing the box takes it out again.
     • in a home screen copy that has a code but no working key, asks a grown-up to paste the child's private link.
   There is no start_url in manifest.json on purpose: the icon then opens the address that was showing when it was added.
   Codes only, no names. Nothing here is sent anywhere. */
(function(){
  'use strict';
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const today = () => new Date().toDateString();
  const code = () => { try{ const c = fabLearnerCode(); return /^[a-z]{2,12}-\d{3}$/.test(c || '') ? c : ''; }catch(e){ return ''; } };
  const cloud = () => window.FabCloud || null;
  const KEEP = ['home', 'little', 'gentle'];           /* settings from the child's link that the icon keeps */
  const OPEN_FOR = 10 * 60000;                          /* the box closes itself after ten minutes */

  function installed(){ try{ return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; }catch(e){ return false; } }
  function inFrame(){ try{ return window.top !== window; }catch(e){ return true; } }
  /* a home screen copy that knows the child but cannot save online */
  function stuck(){ const C = cloud(); return !!(installed() && C && C.api() && code() && (!C.on() || C.status().status === 'refused')); }

  /* the address the new icon opens */
  function iconAddress(){
    const c = code(); if(!c) return '';
    const q = new URLSearchParams(location.search), out = new URLSearchParams({ learner:c });
    KEEP.forEach(k => { if(q.has(k)) out.set(k, q.get(k)); });
    const C = cloud(), hand = C && C.handover ? C.handover() : '';
    return location.pathname + '?' + out.toString() + (hand ? '#' + hand : '');
  }

  const CSS = `
.hs-box{border:3px solid var(--ink,#2B1A12);border-radius:22px;background:var(--cream,#FFF6E6);color:var(--ink,#2B1A12);padding:20px 22px;width:min(560px,92vw);max-height:88vh;overflow:auto;font:400 1.08rem/1.5 Aleo,Georgia,serif}
.hs-box::backdrop{background:rgba(43,26,18,.55)}
.hs-box h2{margin:0 0 6px;color:var(--flame-dark,#C93C00)}.hs-box ol{margin:10px 0;padding-left:24px}.hs-box li{margin-bottom:8px}
.hs-top{display:flex;gap:14px;align-items:center}.hs-top img{width:72px;height:72px;border-radius:16px;flex:0 0 auto}
.hs-note{background:#fff;border-radius:14px;padding:10px 14px;margin:10px 0}
.hs-box textarea{width:100%;min-height:84px;font:inherit;padding:10px;border-radius:12px;border:2px solid var(--ink,#2B1A12);background:#fff;color:inherit}
.hs-msg{min-height:1.5em;font-weight:700;color:var(--flame-dark,#C93C00);margin:6px 0}
.hs-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}`;
  function box(inner, onClose){
    if(!document.getElementById('hsCss')){ const s = document.createElement('style'); s.id = 'hsCss'; s.textContent = CSS; document.head.appendChild(s); }
    const old = document.getElementById('hsBox'); if(old) old.close();
    const d = document.createElement('dialog'); d.id = 'hsBox'; d.className = 'hs-box'; d.setAttribute('aria-labelledby', 'hsTitle'); d.innerHTML = inner;
    d.addEventListener('close', () => { try{ onClose && onClose(); }finally{ d.remove(); } });
    d.addEventListener('click', e => { if(e.target.closest('[data-hsclose]')) d.close(); });
    document.body.appendChild(d); d.showModal(); return d;
  }

  /* ---- adding the icon ---- */
  function openAdd(){
    const c = code(); if(!c || installed()) return;
    const saving = !!(cloud() && cloud().handover && cloud().handover()), before = location.pathname + location.search + location.hash;
    let timer = 0;
    const d = box(`<div class="hs-top"><img src="icon-192.png" alt=""><div><h2 id="hsTitle">Put the app on the home screen</h2><p style="margin:0">For a grown-up, on the iPad or phone <b>${h(c)}</b> uses.</p></div></div>
      <ol><li>Leave this box open.</li>
        <li>Tap <b>Share</b> (a square with an arrow pointing up). You may need to tap the three dots first.</li>
        <li>Tap <b>Add to Home Screen</b>. Leave <b>Open as Web App</b> switched on, if you see it.</li>
        <li>Tap <b>Add</b>. Then come back here and tap <b>Finished</b>.</li>
        <li>Open the new icon once, to check it says ${h(c)} in My Burrow.</li></ol>
      <p class="hs-note">On an Android phone or tablet, open the browser’s menu and tap <b>Add to Home screen</b>.</p>
      <p class="hs-note">${saving
        ? 'Set work, teacher’s comments and flightpaths will come across to the new icon. Lessons that are part finished, berries, treasure and pictures stay in this browser, so finish and hand in any open lesson first.'
        : 'The new icon starts fresh. Work already done in this browser stays in this browser, so ask your teacher before you change over.'}</p>
      ${saving ? '<p><b>Please don’t copy or send the web address while this box is open.</b> It holds this child’s private link.</p>' : ''}
      <div class="hs-row"><button type="button" class="btn leaf" data-hsclose>Finished</button></div>`,
      () => { clearTimeout(timer); try{ history.replaceState(history.state, '', before); }catch(e){} });
    try{ history.replaceState(history.state, '', iconAddress()); }catch(e){}
    timer = setTimeout(() => d.close(), OPEN_FOR);
  }

  /* ---- a home screen copy that needs the child's private link ---- */
  function openFix(){
    const c = code(), C = cloud(); if(!C || !C.accept) return;
    const d = box(`<h2 id="hsTitle">One more step, for a grown-up</h2>
      <p>This icon is not saving ${h(c || 'your child')}’s work online yet. The work is still kept on this device.</p>
      <p>Copy the private link BeMoreFab sent you, then paste it here.</p>
      <form id="hsForm"><textarea id="hsLink" aria-label="Your child’s private link" autocomplete="off" autocapitalize="none" spellcheck="false"></textarea>
        <p class="hs-msg" id="hsMsg" aria-live="polite"></p>
        <div class="hs-row"><button type="submit" class="btn leaf">Save</button><button type="button" class="btn soft" data-hsclose>Not now</button></div></form>
      <p class="hint">Can’t find the link? Ask your teacher for a new one.</p>`);
    d.querySelector('#hsForm').addEventListener('submit', e => {
      e.preventDefault();
      const r = C.accept(d.querySelector('#hsLink').value, c);
      if(!r.ok){ d.querySelector('#hsMsg').textContent = r.why === 'other' ? 'That link is for a different Fab code. This icon belongs to ' + c + '.' : 'That does not look like a private link. Copy all of it and try again.'; return; }
      location.replace(location.pathname + '?learner=' + encodeURIComponent(r.code));
    });
  }

  /* My Burrow asks for this line (me.js) */
  function footHTML(){
    if(inFrame()) return '';
    if(stuck()) return '<button type="button" class="btn soft small" data-hs="fix">For a grown-up: finish setting up this icon</button>';
    return !installed() && code() ? '<button type="button" class="btn soft small" data-hs="add">For a grown-up: put the app on the home screen</button>' : '';
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-hs]'); if(!b) return; if(b.dataset.hs === 'fix') openFix(); else openAdd(); });

  /* tell a grown-up once a day, not every time */
  function nudge(){
    if(inFrame() || !stuck() || document.getElementById('hsBox')) return;
    try{ if(localStorage.getItem('fab-hs-asked') === today()) return; localStorage.setItem('fab-hs-asked', today()); }catch(e){}
    openFix();
  }
  function start(){ if(installed() && !inFrame()){ setTimeout(nudge, 1200); setTimeout(nudge, 12000); } }   /* the second look catches a key the store refused */
  window.FabHomeScreen = { installed, stuck, iconAddress, openAdd, openFix, footHTML };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
