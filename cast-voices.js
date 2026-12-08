/* Round 65 (3 Dec 2026, Patrick: "British male voices for Mr Elder, female for the teacher, British child voices for the Explorer children").
   Mr Elder's own voice. Until now nobody read his words aloud: Miss Bell's "Read to me" covered lessons only, so his celebrations were silent.
   Every bubble he speaks in now has a speaker button. His fixed sentences are recorded once with an open-source British man's voice (the Kokoro
   voice model, Apache 2.0) and kept in voice/elder*.mp3; cast-clips.js lists which file each sentence sits in and where, by a fingerprint of its words.
   A bubble plays the recording only when every sentence in it has one; otherwise (a score, a name of a step) the device's best British man's
   voice reads the whole bubble, so two voices never mix in one bubble. Nothing plays until a child taps. Nothing leaves the device.
   Miss Bell stays as she was (me.js): her recording, or the device's best woman's voice. Explorer Worlds guides have their own voices (timemachine.js).
   Round 66 (8 Dec): the same in Fox Blocks (code.html) and Fab's Sanctuary (sanctuary.html), which load this file too. */
(() => {
  const strip = t => String(t == null ? '' : t).replace(/[\p{Extended_Pictographic}️‍]/gu, '').replace(/\s+/g, ' ').trim();
  const split = t => (strip(t).match(/[^.!?]+[.!?]+["’”)]*\s*|[^.!?]+$/g) || []).map(x => x.trim()).filter(Boolean);
  const key = t => { let n = 5381; for(let j = 0; j < t.length; j++) n = ((n << 5) + n + t.charCodeAt(j)) >>> 0; return n.toString(36) + '-' + t.length.toString(36); };
  const cast = () => (window.FAB_CAST || {}).elder || null;
  const S = () => window.speechSynthesis || null;
  try{ const st = document.createElement('style'); /* the picture on the round button is drawn (a speaker, or a square to stop), like the app's other icons: no emoji, so it looks the same in Fox Blocks and the Sanctuary */
    st.textContent = `button.say-btn[data-esay]{border:0;background:#fff url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48' fill='none' stroke='%232B1A12' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M7 19h8l10-8v26l-10-8H7z' fill='%23F28C28'/%3E%3Cpath d='M31 18c3 3 3 9 0 12M36 13c6 6 6 16 0 22'/%3E%3C/svg%3E\") center/62% no-repeat;border-radius:999px;width:44px;height:44px;padding:0;cursor:pointer;box-shadow:0 2px 0 rgba(43,26,18,.2);vertical-align:middle}button.say-btn[data-esay][aria-pressed="true"]{background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48' fill='none' stroke='%232B1A12' stroke-width='3.4' stroke-linejoin='round'%3E%3Crect x='13' y='13' width='22' height='22' rx='4' fill='%23F28C28'/%3E%3C/svg%3E\")}`; document.head.appendChild(st); }catch(e){}
  let now = null, log = [];      /* now: { text, btn, a (the recording) or u (the device voice) } */

  function paint(){ document.querySelectorAll('[data-esay]').forEach(b => { if(b.tagName !== 'BUTTON') return; const on = !!now && now.btn === b; b.setAttribute('aria-pressed', String(on)); const w = b.dataset.words; if(w) b.textContent = on ? '⏹ Stop' : '🔊 ' + w; }); }      /* a round button's picture comes from the style sheet, so a bubble's own words stay exactly as they were */
  function stop(){ const n = now; now = null; if(n){ try{ n.a && n.a.pause(); }catch(e){} if(n.u){ try{ S() && S().cancel(); }catch(e){} } } paint(); }
  /* the recording for a list of sentences: every one, or none */
  function clipsFor(parts){ const c = cast(); if(!c || !c.clips || !parts.length) return null; const out = []; for(const s of parts){ const k = c.clips[key(s)]; if(!k) return null; out.push(k); } return out; }

  /* the device voice for Mr Elder: the best British man's voice it has; if it has none, the reading voice a little lower */
  const MALE = /\b(Daniel|Arthur|Oliver|Ryan|Thomas|George|Male|Fred|Brian|Alfie|Elliot|Ethan|Noah|Rishi|Gordon|James|David|Mark|Guy|Aaron|William|Liam|Connor|Andrew)\b/i, FEM = /female|sonia|libby|maisie|hazel|susan|kate|serena|martha|stephanie|samantha|karen|moira|tessa|fiona|zira|jenny|aria|emma|amy|olivia|abbi|bella|hollie|catherine|victoria/i;
  const isMan = v => MALE.test(v.name || '') && !/female/i.test(v.name || '');
  function manVoice(list){ let vs = []; try{ vs = (list || (S() ? S().getVoices() : []) || []).filter(v => /^en/i.test(v.lang || '')); }catch(e){} if(!vs.length) return null;
    const sc = v => (isMan(v) ? 8 : 0) - (FEM.test(v.name || '') ? 8 : 0) + (/en[-_]GB/i.test(v.lang) ? 5 : 0) + (/natural|neural|online/i.test(v.name || '') ? 3 : 0) + (/google/i.test(v.name || '') ? 1 : 0);
    return vs.slice().sort((a, b) => sc(b) - sc(a))[0]; }
  function device(text, me){
    const sp = S(); if(!sp || !window.SpeechSynthesisUtterance){ if(now === me){ now = null; paint(); } return false; }
    try{ sp.cancel(); const u = new SpeechSynthesisUtterance(text), v = manVoice(); if(v){ u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
      u.rate = .92; u.pitch = v && isMan(v) ? 1 : .78; me.u = u; me.how = 'device'; const done = () => { if(now === me){ now = null; paint(); } }; u.onend = done; u.onerror = done; sp.speak(u); return true;
    }catch(e){ if(now === me){ now = null; paint(); } return false; }
  }

  /* Read Mr Elder's words. chunks: the heading and the rest of a bubble (each is cut into sentences by itself). A second tap stops. */
  function say(chunks, btn){
    const parts = [].concat(...[].concat(chunks).map(split)), text = parts.join(' '); if(!text) return false;
    if(now && now.text === text && (!btn || now.btn === btn)){ stop(); return false; }
    stop();
    try{ window.FabVoice && FabVoice.bellStop(); }catch(e){} try{ S() && S().cancel(); }catch(e){} try{ window.FabExplore && FabExplore.say && FabExplore.say.stop(); }catch(e){}
    try{ if(window.parent !== window){ parent.FabVoice && parent.FabVoice.bellStop(); parent.FabCast && parent.FabCast.stop(); } }catch(e){}      /* inside Fox Blocks or the Sanctuary: quieten the page around it */
    const me = { text, btn:btn || null, parts, i:0, how:'' }; now = me; log.push(text); if(log.length > 20) log.shift(); paint();
    const cl = clipsFor(parts), c = cast();
    if(!cl) return device(text, me);
    /* his sentences sit in a few sound files (round 66); a bubble may draw on more than one, so each file gets its own player, made when first needed */
    const files = c.files || [c.file], auds = {}; me.how = 'recording';
    const fail = () => { if(now !== me) return; try{ me.a && me.a.pause(); }catch(e){} me.a = null; device(text, me); };
    const go = () => { if(now !== me) return; if(me.i >= cl.length){ now = null; paint(); return; }
      const k = cl[me.i]; let a = auds[k[0]];
      if(!a){ try{ a = auds[k[0]] = new Audio(files[k[0]]); }catch(e){ fail(); return; }
        a.addEventListener('timeupdate', () => { if(now !== me || me.a !== a) return;
          if(me.btn && (!me.btn.isConnected || me.btn.offsetParent === null)){ stop(); return; }      /* the page moved on: stop talking */
          const kk = cl[me.i]; if(kk && a.currentTime >= kk[1] + kk[2] + .04){ try{ a.pause(); }catch(e){} me.i++; setTimeout(go, 130); } });
        a.addEventListener('ended', () => { if(now === me && me.a === a){ me.i++; go(); } });
        a.addEventListener('error', fail, { once:true }); }
      me.a = a; me.file = files[k[0]];
      const start = () => { if(now !== me || me.a !== a) return; try{ a.currentTime = Math.max(0, k[1] - .03); const p = a.play(); if(p && p.catch) p.catch(fail); }catch(e){ fail(); } };
      if(a.readyState >= 1) start(); else { a.addEventListener('loadedmetadata', start, { once:true }); try{ a.load(); }catch(e){} } };
    go();
    return true;
  }

  /* the words of one of his bubbles: the bold heading, then the rest, leaving out stamps, buttons and small print */
  function bubbleChunks(b){ const c = b.cloneNode(true); c.querySelectorAll('button, .tm-stamp, small, svg, [aria-hidden="true"]').forEach(x => x.remove());
    /* a bold line counts as the heading only when the bubble starts with it; a bold name in the middle of a sentence stays in its sentence */
    let head = c.firstChild; while(head && head.nodeType === 3 && !head.textContent.trim()) head = head.nextSibling;
    let h = ''; if(head && head.nodeName === 'B'){ h = head.textContent; head.remove(); } return [h, c.textContent].filter(x => strip(x)); }
  function mkBtn(label, words){ const b = document.createElement('button'); b.type = 'button'; b.dataset.esay = '1'; b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', 'false');
    if(words){ b.className = 'btn small soft'; b.dataset.words = words; b.textContent = '🔊 ' + words; } else b.className = 'say-btn'; return b; }
  const can = () => !!S() || !!cast();
  function scan(){
    if(!can()) return;
    /* 1. every speech bubble with Mr Elder beside it: in the app, in Fox Blocks and in Fab's Sanctuary */
    [['.fab-say .fab-char.elder', '.fab-say', '.bubble'], ['.fc-say .fc-who.elder', '.fc-say', '.fc-bubble'], ['.sn-say .sn-who.elder', '.sn-say', '.sn-bubble']].forEach(([who, wrap, bub]) => document.querySelectorAll(who).forEach(ch => { const box = ch.closest(wrap), b = box && box.querySelector(bub); if(!b || b.dataset.esay) return; b.dataset.esay = '1';
      const btn = mkBtn('Mr Elder says this aloud'); btn.style.cssText = 'float:right;margin:0 0 6px 10px'; btn.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); say(bubbleChunks(b), btn); }); b.insertBefore(btn, b.firstChild); }));
    /* 2. "Brilliant! Three in a row." when a step is secure */
    document.querySelectorAll('.pw-offer .fab-char.elder').forEach(ch => { const p = ch.closest('.pw-offer').querySelector('.pw-ask'); if(!p || p.dataset.esay) return; p.dataset.esay = '1'; p.dataset.say = '1';
      const words = p.textContent, btn = mkBtn('Mr Elder says this aloud'); btn.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); say([words], btn); }); p.appendChild(btn); });
    /* 3. his kind thoughts and sunny prompts in the feel-good room: one button under the card, which reads whatever the card says now */
    [['affirmCard', 'Hear Mr Elder say it'], ['gratefulCard', 'Hear Mr Elder ask it']].forEach(([id, words]) => { const card = document.getElementById(id); if(!card || card.dataset.esay) return; card.dataset.esay = '1';
      const row = document.createElement('div'); row.className = 'choice-row'; row.style.justifyContent = 'center'; const btn = mkBtn(words, words); btn.addEventListener('click', () => say([card.textContent], btn)); row.appendChild(btn); card.insertAdjacentElement('afterend', row);
      new MutationObserver(() => { if(now && now.btn === btn) stop(); }).observe(card, { childList:true, characterData:true, subtree:true }); });      /* a new card: stop the old one */
  }
  let due = 0; const soon = () => { if(due) return; due = setTimeout(() => { due = 0; try{ scan(); }catch(e){} }, 90); };
  function start(){ try{ scan(); new MutationObserver(soon).observe(document.body, { childList:true, subtree:true }); }catch(e){}
    try{ const sp = S(); if(sp){ sp.getVoices(); } }catch(e){}
    setInterval(() => { if(now && now.u && now.btn && (!now.btn.isConnected || now.btn.offsetParent === null)) stop(); }, 500); }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.FabCast = { say, stop, scan, split, key, strip, clipsFor, manVoice, isMan, bubbleChunks, now:() => now && { text:now.text, how:now.how, file:now.file || '', i:now.i, n:now.parts.length, t:now.a ? now.a.currentTime : 0, paused:now.a ? now.a.paused : null }, said:() => log.slice() };
})();
