/* teacher.js — the Teachers' area (second version, 27 Nov 2026, evening).
   Patrick, 17:08: "Can the teacher page be set out in a similar style to the landing page with buttons for 'assign a task'; View task
   progress; suggest a resource!; Print achievements", and for Assign a task: "I don't think a teacher will want to scroll through dozens
   of flightpaths and resources. Perhaps separating by either subject area or key stage might assist", and "being able to assign booklet
   activities as opposed to relying on flightpaths alone". 23:00: "Suggest a resource could go into an ideas bank that then sends a
   spreadsheet to the teacher@ ... email every week or month".
   What it is: a landing page of four cards for teachers, opened from the app's landing page.
     - Assign a task: who for, what kind (booklet, flightpath, topic, activity, challenge, well done), then subject and key stage, then
       a short list of cards to pick from. One link per child; a class link ADDS to what a child already has.
     - Work: what this device holds for each Fab code, task by task.
     - Suggest a resource: a short form into an ideas bank kept in this browser, which can be emailed or downloaded as a spreadsheet.
     - Print achievements: a certificate for anything earned, or in the teacher's own words.
     - My classes: named groups of Fab codes (Explorers, Voyagers, Adventurers, Pioneers), kept in this browser only.
   What it is not, yet: a sign-in, or one place that shows every child. There is no server. Each child's progress lives in their own
   viewer. Seeing everyone at once, and an ideas bank that posts itself every week, both need something online (a BMF decision).
   The door is two taps on a child's viewer: it keeps a child out by accident, it is not a lock.
   Fab codes only. Never a child's name. Loaded after burrow.js, checkpoint.js, me.js and classroom.js. */
(function(){
  'use strict';
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const arr = v => Array.isArray(v) ? v : [];
  const snd = k => { try{ Sound[k](); }catch(e){} };
  const CODE_RE = /^[a-z]{2,12}-\d{3}$/;
  const ls = { json(k, f){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? f : v; }catch(e){ return f; } }, set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} } };
  const B = () => window.FabBurrow;
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const me = () => { try{ return (typeof fabLearnerCode === 'function' && fabLearnerCode()) || ''; }catch(e){ return ''; } };
  const ic = (name, emoji) => { try{ if(window.FabIcon && FabIcon.names.includes(name)) return FabIcon.svg(name); }catch(e){} return `<span aria-hidden="true">${emoji}</span>`; };
  const parse = t => [...new Set(String(t || '').toLowerCase().split(/[\s,;]+/).map(x => x.replace(/[^a-z0-9-]/g, '').slice(0, 20)).filter(Boolean))];
  const cleanName = v => String(v || '').replace(/[^A-Za-z0-9 &'’-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  const words = (v, n) => String(v || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
  const TERMS = ['Autumn 1', 'Autumn 2', 'Spring 1', 'Spring 2', 'Summer 1', 'Summer 2'];

  /* ---------- subjects and key stages (Patrick: Explorers are EYFS, Voyagers KS1, Adventurers lower KS2, Pioneers upper KS2,
     "but that isn't strictly how we assign flightpaths given children's gaps and school absences": so the class's usual stage is
     offered first and any other stage is one tap away) ---------- */
  const STAGES = [{ k:'eyfs', n:'EYFS', y:['R'] }, { k:'ks1', n:'KS1', y:['Y1', 'Y2'] }, { k:'lks2', n:'Lower KS2', y:['Y3', 'Y4'] }, { k:'uks2', n:'Upper KS2', y:['Y5', 'Y6'] }];
  const SUBJECTS = ['Maths', 'English', 'Phonics', 'Science', 'Topic'];
  const stageName = k => (STAGES.find(s => s.k === k) || { n:'' }).n;
  const usualStage = name => { const n = String(name || '').toLowerCase(); return /explorer/.test(n) ? 'eyfs' : /voyager/.test(n) ? 'ks1' : /adventurer/.test(n) ? 'lks2' : /pioneer/.test(n) ? 'uks2' : ''; };
  function stagesOfPack(p){
    const po = B().pathOf(p), ys = new Set();
    (po ? po.s.steps : []).forEach(s => String(s.year || '').split('/').forEach(y => ys.add(y.trim())));
    return STAGES.filter(s => s.y.some(y => ys.has(y))).map(s => s.k);
  }
  /* Explorer Worlds: where each usually sits in the National Curriculum (a draft for a teacher to check) */
  const TOPICS = { victorian:{ sub:'Topic', st:['ks1', 'lks2', 'uks2'] }, egypt:{ sub:'Topic', st:['lks2', 'uks2'] }, greece:{ sub:'Topic', st:['lks2', 'uks2'] }, rome:{ sub:'Topic', st:['lks2', 'uks2'] }, space:{ sub:'Science', st:['lks2', 'uks2'] }, stone:{ sub:'Topic', st:['lks2'] } };
  /* a booklet's title often says where it sits ("Place value: Year 1"): used only when the teacher leaves the boxes empty */
  const stageIn = t => { const m = /\b(?:year|y)\s*([1-6])\b/i.exec(t); return m ? STAGES[Math.ceil(Number(m[1]) / 2)].k : /\b(reception|eyfs)\b/i.test(t) ? 'eyfs' : ''; };
  const subjectIn = t => /phonics/i.test(t) ? 'Phonics' : /\b(maths?|number|place value|fractions?|times tables?|addition|subtraction|multiplication|division|shape|measure)/i.test(t) ? 'Maths' : /\b(english|reading|writing|grammar|spelling|punctuation)/i.test(t) ? 'English' : /\bscience\b/i.test(t) ? 'Science' : /\b(history|geography|topic)\b/i.test(t) ? 'Topic' : '';
  const KINDS = [
    { k:'b', n:'A lesson', ic:'books', e:'📚', say:'You open the lesson on the board. The child sees which part to do and taps “I did it”.' },
    { k:'p', n:'A flightpath', ic:'map', e:'🗺️', say:'Steps the child works through in the app, each with a place to stop.' },
    { k:'t', n:'A whole topic', ic:'compass', e:'🧭', say:'An Explorer World to visit: look around, find, sort, match and make.' },
    { k:'a', n:'An activity in the app', ic:'canvas', e:'🎨', say:'Fox Blocks, the Studio, music, the canvas or Fab’s Sanctuary.' },
    { k:'c', n:'A challenge in my own words', ic:'pencil', e:'✏️', say:'Paper, the board or talking. The child taps “I did it”.' },
    { k:'k', n:'A well done', ic:'star', e:'⭐', say:'Your words show at the top of each child’s Burrow.' }
  ];

  /* ---------- kept in this browser only ---------- */
  const CK = 'fab-teach-classes', LK = 'fab-teach-log', BK = 'fab-teach-booklets', IK = 'fab-teach-ideas';
  const classes = () => arr(ls.json(CK, [])).filter(c => c && c.n).map(c => ({ n:cleanName(c.n), codes:arr(c.codes).filter(x => CODE_RE.test(x)) }));
  const saveClasses = a => ls.set(CK, a.slice(0, 12));
  const booklets = () => arr(ls.json(BK, [])).filter(b => b && b.t).map(b => ({ t:words(b.t, 40), sub:SUBJECTS.includes(b.sub) ? b.sub : '', st:stageName(b.st) ? b.st : '' }));
  const ideas = () => arr(ls.json(IK, [])).filter(x => x && x.w).map(x => ({ t:Number(x.t) || 0, w:words(x.w, 200), k:words(x.k, 30), sub:words(x.sub, 20), st:words(x.st, 20), y:words(x.y, 200) }));
  /* Where the ideas bank goes. A Microsoft Form that fills a spreadsheet and posts it each week needs a BMF account to create it:
     paste the form's address here when it exists and the button appears. Until then the bank is emailed or downloaded by hand. */
  const IDEAS_FORM = '';
  const IDEAS_TO = ['teacher', 'bemorefab.co.uk'].join('@');

  const T = { view:'home', cls:0, one:'', kind:'', sub:'all', st:'auto', pick:'', step:'own', text:'', part:'', label:'', day:'', note:'', links:[], msg:'',
    edit:null, en:'', ec:'', emsg:'', rm:-1, open:'', own:'', badd:false, bt:'', bsub:'', bst:'', bmsg:'', brm:-1,
    iw:'', ik:'A lesson', isub:'', ist:'', iy:'', imsg:'', irm:-1, iclear:0, tv:'active', pw:'', pc:0, plinks:[], pmsg:'', td:-1, lib:'', ladd:false, ltext:'', lmsg:[], lok:'', lrm:'' };
  const TITLES = { home:'Teachers’ area', plan:'Plan a week', today:'Today’s session', assign:'Set one task', tasks:'What I’ve set', library:'Library', gather:'Gather the work', progress:'Work', profile:'Assessment profiles', suggest:'Suggest and check', print:'Print achievements', classes:'My classes', tourney:'Tournaments' };

  /* ---------- assign: who, what kind, which one ---------- */
  function targets(){ const C = classes(); if(T.cls === 'one') return CODE_RE.test(T.one) ? [T.one] : []; if(T.cls === 'all') return [...new Set([].concat(...C.map(c => c.codes)))]; const c = C[Number(T.cls)]; return c ? c.codes : []; }
  function clsName(){ const C = classes(); return T.cls === 'one' ? T.one : T.cls === 'all' ? 'Everyone' : (C[Number(T.cls)] || {}).n || ''; }
  function stageNow(){ return T.st === 'auto' ? (T.cls === 'one' || T.cls === 'all' ? '' : usualStage(clsName())) || 'all' : T.st; }
  function items(){
    if(!B()) return [];
    const st = stageNow(), okS = x => T.sub === 'all' || [].concat(x.sub).includes(T.sub), okT = x => st === 'all' || !x.st.length || x.st.includes(st);
    let L = [];
    if(T.kind === 'p') L = B().paths().map(p => ({ id:p.id, t:p.title, e:p.emoji || '📘', s:[p.subject, p.years].filter(Boolean).join(' · '), sub:p.subject || '', st:stagesOfPack(p) }));
    else if(T.kind === 't') L = B().acts.filter(a => a.id.indexOf('explore:') === 0).map(a => { const id = a.id.slice(8), m = TOPICS[id] || { sub:'Topic', st:[] };
      return { id, t:a.n.replace('Explorer Worlds: ', ''), i:a.ic, e:a.e, s:m.sub + (m.st.length ? ' · ' + m.st.map(stageName).join(', ') : ''), sub:m.sub, st:m.st }; });
    else if(T.kind === 'b') L = lib().map(bookItem)
      .concat(booklets().map((b, i) => ({ id:String(i), t:b.t, i:'books', e:'📚', s:[b.sub, stageName(b.st)].filter(Boolean).join(' · ') || 'Any subject, any stage', tag:'My own list', sub:b.sub, st:b.st ? [b.st] : [], own:true })));
    else if(T.kind === 'a') return B().acts.filter(a => a.id && a.id !== 'booklet' && a.id.indexOf('explore:') !== 0).map(a => ({ id:a.id, t:a.n, i:a.ic, e:a.e, s:'', sub:'', st:[] }));
    return L.filter(x => (T.kind === 'b' && !x.sub ? true : okS(x)) && okT(x));
  }
  const lib = () => { try{ return window.FabBooklets ? FabBooklets.all() : []; }catch(e){ return []; } };
  const libAll = () => { try{ return window.FabBooklets ? FabBooklets.every() : []; }catch(e){ return []; } };      /* round 70: also the session lessons of the draft units, hidden from the Library list */
  const bookItem = b => ({ id:'L:' + b.id, t:b.t, i:'books', e:'📚', s:[[].concat(b.sub).join(' and '), b.st.map(stageName).join(', ')].join(' · '), tag:b.mine ? 'Made by a teacher' : b.app ? 'In the app' : 'On the board', sub:b.sub, st:b.st, lib:b });
  /* ---------- folders (Patrick, 29 Nov: "A Christmas Carol would be in one folder, not spread across the main English folder") ---------- */
  /* inside a folder, a booklet's title drops the folder's name: "A Christmas Carol: Meet Scrooge" → "Meet Scrooge" */
  const inF = (t, k) => { const f = k && folderList().find(x => x.k === k); if(!f || String(t).indexOf(f.n + ': ') !== 0) return t; const r = String(t).slice(f.n.length + 2); return r.charAt(0).toUpperCase() + r.slice(1); };
  const folderList = () => { try{ return FabBooklets.folders(); }catch(e){ return []; } };
  const folderCard = f => `<button type="button" class="tc-pick tc-fold" data-tcfold="${h(f.k)}"><span class="tc-pic" aria-hidden="true">📁</span><b>${h(f.e)} ${h(f.n)}</b><small>${h([[...new Set([].concat(...f.books.map(b => [].concat(b.sub))))].join(' and '), [...new Set([].concat(...f.books.map(b => b.st)))].map(stageName).join(', ')].filter(Boolean).join(' · '))} · ${f.books.length === 1 ? '1 lesson' : f.books.length + ' lessons'}</small><i class="tc-tag fold">Unit</i></button>`;
  /* what to show at the top level: folders that hold a matching booklet, then the booklets in no folder */
  /* units under their subject (Patrick, 1 Dec: "They should be in folders respective of their content") */
  const AREAS = ['English', 'Phonics', 'Maths', 'Maths and English', 'Science', 'History', 'Geography', 'Early Years and Year 1'];
  function bySubject(F){ const g = {}; F.forEach(f => { const a = f.area || [].concat(f.sub)[0] || 'Other'; (g[a] = g[a] || []).push(f); });
    return Object.keys(g).sort((a, b) => (AREAS.indexOf(a) < 0 ? 99 : AREAS.indexOf(a)) - (AREAS.indexOf(b) < 0 ? 99 : AREAS.indexOf(b))).map(a => `<h3 class="tc-subh">${h(a)}</h3><div class="tc-picks">${g[a].map(folderCard).join('')}</div>`).join(''); }
  function topLevel(L, isB){ const F = folderList().filter(f => L.some(x => isB(x) && isB(x).folder === f.k)); return { F, loose:L.filter(x => !(isB(x) && isB(x).folder)) }; }
  const foldHead = (k, extra) => { const f = folderList().find(x => x.k === k); return f ? `<div class="tc-foldhead" id="tcFold"><div class="st-row"><button type="button" class="btn small soft" data-tcfold="">← All units</button></div><h3>📁 ${h(f.e)} ${h(f.n)}</h3>${extra ? unitGridHTML(f) + FabBooklets.folderHTML(k) : ''}</div>` : ''; };
  /* the unit at a glance: each child (Fab code) against each lesson, with your assessment where you gave one */
  function unitGridHTML(f){
    const codes = knownCodes(), L = f.books || []; if(!codes.length || !L.length) return '';
    const cell = (c, b) => { let d = null, fb = null; try{ d = FabBooklets.read(b.id, c); fb = FabStore.get(c, 'bk:' + b.id); }catch(e){}
      const st = d && d.a && d.a.done ? '⭐' : d && d.t ? '🔸' : '·', as = fb && fb.assess ? `<i class="tc-asb ${fb.assess}">${{ wt:'WT', wa:'WA', gd:'GD' }[fb.assess]}</i>` : '';
      return `<td title="${h(b.short || b.t)}">${st}${as}</td>`; };
    return `<details class="tc-ugrid" open><summary>The unit at a glance: ${codes.length === 1 ? '1 child' : codes.length + ' children'} on this device</summary><div style="overflow-x:auto"><table class="st-table"><thead><tr><th>Fab code</th>${L.map((b, i) => `<th title="${h(b.short || b.t)}">${i + 1}</th>`).join('')}</tr></thead>
      <tbody>${codes.map(c => `<tr><td><b>${h(c)}</b></td>${L.map(b => cell(c, b)).join('')}</tr>`).join('')}</tbody></table></div><p class="hint">⭐ handed in · 🔸 started · WT, WA, GD: your assessment (only you see it). Lessons in order: ${L.map((b, i) => (i + 1) + ' ' + h(b.short || b.t)).join(' · ')}</p></details>`;
  }
  function picked(){ return items().find(x => x.id === T.pick) || null; }
  function whatName(){
    const p = picked();
    if(T.kind === 'c') return T.text; if(T.kind === 'k') return 'Well done: ' + T.text;
    if(!p) return '';
    if(T.kind === 'b') return 'Lesson: ' + (p.lib ? p.lib.short : p.t) + (p.lib && p.lib.app ? (T.step === 'own' ? '' : ', from page ' + (Number(T.step) + 1)) : T.part ? ': ' + T.part : '');
    return p.t + (T.text ? ': ' + T.text : '');
  }
  function makeLinks(){
    const codes = targets(), d = T.day || today(), p = picked(), e = /^\d{4}-\d\d-\d\d$/.test(T.end || '') && T.end >= d ? T.end : '';
    if(!B()) return 'The Burrow is not ready on this page. Reload and try again.';
    if(!codes.length) return T.cls === 'one' ? 'Type a Fab code first: an animal, a dash and three numbers, like otter-482. Never a name.' : T.cls === 'all' ? 'Add a class first (My classes). Everyone means every child in your classes.' : 'Add a class with at least one Fab code first (My classes).';
    if(!T.kind) return 'Choose what kind of task first.';
    if((T.kind === 'c' || T.kind === 'k') && !T.text.trim()) return T.kind === 'k' ? 'Say what the well done is for, in a few words.' : 'Type the challenge first, in a few words.';
    if(!p && T.kind !== 'c' && T.kind !== 'k') return T.kind === 'b' ? 'Choose a lesson first, or add one to your list.' : 'Choose one of the cards first.';
    let rows = [], opt = { cls:true, merge:true, extras:[] };
    if(T.kind === 'p') rows = [{ p:p.id, s:T.step === 'own' ? null : Number(T.step) || 0, d, n:T.note, th:T.label }];
    else if(T.kind === 't') opt.extras = [{ a:T.piece ? 'mk:' + p.id + ':' + T.piece : 'explore:' + p.id, t:T.text, n:T.note, th:T.label, d, e }];
    else if(T.kind === 'a') opt.extras = [{ a:p.id, t:T.text, n:T.note, th:T.label, d, e }];
    else if(T.kind === 'b' && p.lib) opt.extras = [{ a:'bk:' + p.lib.id + (p.lib.app && T.step !== 'own' ? ':' + (Number(T.step) + 1) : ''), t:p.lib.app ? '' : words(T.part, 60), n:T.note, th:T.label, d, e }];
    else if(T.kind === 'b') opt.extras = [{ a:'booklet', t:p.t + (T.part.trim() ? ': ' + T.part.trim() : ''), n:T.note, th:T.label, d, e }];
    else if(T.kind === 'c') opt.extras = [{ a:'', t:T.text, n:T.note, th:T.label, d, e }];
    else if(T.kind === 'k') opt.praise = T.text;
    /* a booklet a teacher added is not on the app's site, so it travels after the # in each child's link */
    const tail = T.kind === 'b' && p.lib && p.lib.mine ? FabBooklets.hashFor(p.lib.id) : '';
    if(usualStage(clsName()) === 'eyfs') opt.little = true;   /* Early Years classes get the picture-led Today */
    if(T.gentle) opt.gentle = true;   /* round 55: gentle moves only (no jumping or floor moves); the link never says why */
    T.links = codes.map(c => ({ c, l:B().linkFor(c, rows, [], opt) + tail }));
    const K = KINDS.find(x => x.k === T.kind), log = arr(ls.json(LK, [])); log.unshift({ t:Date.now(), c:clsName(), w:whatName().slice(0, 90), l:T.kind === 'k' ? '' : T.label, n:codes.length, d:T.kind === 'k' ? today() : d, e, k:K ? K.n.replace(/^An? /, '') : '', sub:p ? [].concat(p.sub || '').filter(Boolean).join(', ') : '' }); ls.set(LK, log.slice(0, 60));
    return '';
  }

  /* ---------- what this device knows about a Fab code ---------- */
  function knownCodes(){
    const out = new Set(); const m = me(); if(CODE_RE.test(m)) out.add(m);
    try{ for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i) || ''; const c = k.indexOf('fab-burrow-') === 0 ? k.slice(11) : k.indexOf('fabimpact-') === 0 ? k.slice(10) : ''; if(CODE_RE.test(c)) out.add(c); } }catch(e){}
    try{ FabCheck.Store.all().forEach(r => { if(CODE_RE.test(r.code)) out.add(r.code); }); }catch(e){}
    try{ FabBooklets.codes().forEach(c => out.add(c)); }catch(e){}
    return [...out].sort();
  }
  function look(code){
    const b = B(), paths = [], earned = [], tasks = [];
    b.paths().forEach(p => { const pr = b.progress(code, p), po = b.pathOf(p); if(!pr) return;
      paths.push({ t:p.title, step:pr.step + 1, sec:pr.secured.length, n:pr.n });
      pr.secured.slice().sort((x, y) => x - y).forEach(i => { const st = po.s.steps[i]; if(st) earned.push({ did:'for climbing a step on the flightpath', t:'Step ' + (i + 1) + ': ' + st.name, s:p.title + (st.year ? ' · ' + st.year : '') }); }); });
    let checks = []; try{ checks = FabCheck.Store.all().filter(r => r.passed && r.code === code); }catch(e){}
    checks.forEach(r => earned.push({ did:'for completing the checkpoint', t:r.title, s:r.packTitle + (r.year ? ' · ' + r.year : '') }));
    const bw = b.read(code); let set = 0, done = 0;
    bw.items.forEach(it => { set++; const S = b.status(code, it); if(!S.po) return; if(S.done) done++;
      tasks.push({ t:S.pack.title + (it.s != null ? ', step ' + (it.s + 1) + ': ' + S.po.s.steps[it.s].name : ', the child’s own step'), th:it.th || '', d:it.d || '', s:S.done ? 'Done' : S.started ? 'Started' : 'Not started yet' }); });
    bw.extras.forEach(x => { set++; if(x.dn){ done++; earned.push({ did:'for finishing', t:b.extraTitle(x), s:x.th || 'Set by your teacher' }); }
      const lb = String(x.a || '').indexOf('bk:') === 0 ? b.act(x.a) : null;
      tasks.push({ t:lb ? lb.n + (x.t ? ': ' + x.t : '') : (x.a === 'booklet' ? 'Lesson: ' : '') + b.extraTitle(x), th:x.th || '', d:x.d || '', s:x.dn ? 'Done' : 'Not done yet' }); });
    let stars = 0, days = 0, last = 0; try{ const s = FabImpact.summary(code); stars = s.stars; days = s.days; last = s.last; }catch(e){}
    let made = 0; try{ made = b.made(code).length; }catch(e){}
    return { code, paths, earned, tasks, set, done, stars, days, last, checks:checks.length, made };
  }

  /* ---------- certificates (the look of the checkpoint certificate; the name is typed or written by hand and never saved) ---------- */
  function certHTML(code, e){
    const d = new Date().toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' });
    return `<div class="fc-cert-wrap" role="dialog" aria-label="Certificate"><div class="fc-cert" id="tcCert">
      <div class="fc-cert-band"></div>
      <h2>Certificate of Achievement</h2><p class="fc-cert-for">This certificate is for</p>
      <input class="fc-cert-name" aria-label="Write the child's name, or leave it empty and write it by hand (it is not saved)" placeholder="write the name here">
      <p class="fc-cert-did">${h(e.did)}</p><p class="fc-cert-title">${ic('star', '🏅')} ${h(e.t)}</p>
      <p class="fc-cert-sub">${e.s ? h(e.s) + ' · ' : ''}${h(d)}</p>
      <div class="fc-cert-sign"><span class="fab-char elder" aria-hidden="true"></span><div>Mr Elder says: well done!<br><small>BeMoreFab Virtual School</small></div></div></div>
      <div class="st-row fc-cert-btns"><button type="button" class="btn leaf" data-tcprint>Print or save as PDF</button><button type="button" class="btn soft" data-tcclose>Close</button></div>
      <p class="hint fc-cert-btns">The name you type is only on this page and is never saved. You can also leave it empty and write it by hand.</p></div>`;
  }
  function showCert(code, e){
    document.querySelectorAll('.fc-cert-wrap').forEach(x => x.remove());
    const d = document.createElement('div'); d.innerHTML = certHTML(code, e); const w = d.firstElementChild; document.body.appendChild(w);
    w.querySelector('[data-tcclose]').addEventListener('click', () => w.remove());
    w.querySelector('[data-tcprint]').addEventListener('click', () => { document.body.classList.add('fc-printing'); setTimeout(() => { try{ window.print(); }catch(err){} setTimeout(() => document.body.classList.remove('fc-printing'), 400); }, 60); });
    snd('ding');
  }

  /* ---------- the home page: four cards, like the app's landing page ---------- */
  function homeHTML(){
    const C = classes(), nb = lib().length;
    const tile = (id, v, name, emoji, t, p) => `<button type="button" class="tile category-tile tc-tile" id="${id}" ${v ? `data-tcview="${v}"` : ''}><span class="emoji">${ic(name, emoji)}</span><h2>${t}</h2><p>${p}</p></button>`;
    const sec = (id, t, tiles) => `<section class="tc-sec" id="${id}"><h2 class="tc-sech">${t}</h2><div class="hub-grid tc-home">${tiles}</div></section>`;
    /* round 58 (audit, Patrick 2 Dec): four stages in the order of a teacher's week, instead of fifteen cards in build order */
    const sw = window.FabSend ? FabSend.count() : 0;
    return `<p class="tc-top"><b>Fab codes only, never a child’s name.</b> Everything on these pages stays in this browser. New here? Start at 1.</p>
      ${sec('tcSecSetup', '1. Set up <small>once a term</small>', tile('tcGoClasses', 'classes', 'paw', '🐾', 'My classes', C.length ? C.length + (C.length === 1 ? ' class' : ' classes') + '. Make Fab codes here too' : 'Start here: a class, its Fab codes and its usual days')
        + tile('tcStaff', '', 'toolbox', '🧰', 'Viewer links and the impact log', 'Your own viewer link, one link for a whole class, and the soft impact log'))}
      ${sec('tcSecPlan', '2. Plan <small>once a week</small>', tile('tcGoPlan', 'plan', 'map', '🗓️', 'Plan a week', 'Each day’s session for a class, from a unit or lesson by lesson. One link per child for the week')
        + tile('tcGoAssign', 'assign', 'target', '📌', 'Set one task', 'One lesson, practice, topic or activity for one child or a group, outside the week’s plan')
        + tile('tcGoLibrary', 'library', 'books', '📚', 'Library', nb + ' lessons in units, and the flightpaths for practice. Look inside, set one or add your own')
        + tile('tcGoTasks', 'tasks', 'pencil', '🗒️', 'What I’ve set', 'Everything set from this browser: coming up, active and past'))}
      ${sec('tcSecTeach', '3. Teach <small>every session</small>', tile('tcGoToday', 'today', 'sun', '☀️', 'Today’s session', 'Hello, energy, a game, the lesson, practice and goodbye: today’s plan to tick off')
        + tile('tcMoveBoard', '', 'sun', '🤸', 'Lead a move break', 'Big cards for the board: Fab says, copy the pattern, animal moves, dance and freeze, calm breathing')
        + tile('tcPointer', '', 'sun', '☁️', 'Look here pointer', (window.FabSpot && FabSpot.shown() ? '<b>On.</b> A “Look here” button sits bottom left on every page.' : 'A soft cloud of light to show children where to look.') + ' Shift + L works anywhere')
        + tile('tcGoTourney', 'tourney', 'star', '🏆', 'Tournaments', 'A friendly games tournament for a class, with a big board for the carpet'))}
      ${sec('tcSecReview', '4. Review <small>after the session</small>', tile('tcGoGather', 'gather', 'paw', '📥', 'Gather the work', (sw ? sw + (sw === 1 ? ' hand-in' : ' hand-ins') + ' gathered here. ' : '') + 'Paste each child’s “Send to my teacher” code to mark the class in one place, away from the children')
        + tile('tcGoProgress', 'progress', 'map', '🗂️', 'Work', 'Lessons to look at: answers, writing, your assessment, a comment and a reward')
        + tile('tcGoProfile', 'profile', 'compass', '🧭', 'Assessment profiles', 'Marks by strand, and what the app notices in their writing')
        + tile('tcGoPrint', 'print', 'star', '🏅', 'Print achievements', 'Certificates for steps, checkpoints and super effort')
        + tile('tcGoSuggest', 'suggest', 'pencil', '💡', 'Suggest and check', 'The ideas bank, drafts to check, and the voices to listen to'))}`;
  }

  /* ---------- set tasks: what is coming up, active and past (like a to-do list for the school) ---------- */
  function tasksHTML(){
    const log = arr(ls.json(LK, [])), td = today(), old = Date.now() - 28 * 864e5;
    const st = r => (r.d || '') > td ? 'future' : (r.e ? r.e < td : r.t < old) ? 'past' : 'active', n = k => log.filter(r => st(r) === k).length, L = log.filter(r => st(r) === T.tv);
    const day = d => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || ''); return m ? new Date(m[1], m[2] - 1, m[3]).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }) : ''; };
    return `<div class="me-card" id="tcTasks"><h2>${ic('pencil', '🗒️')} What I’ve set</h2>
      <div class="tc-chips" id="tcTv">${[['future', 'Future'], ['active', 'Active'], ['past', 'Past']].map(x => chip('data-tctv', x[0], x[1] + ' (' + n(x[0]) + ')', T.tv === x[0])).join('')}<button type="button" class="btn small leaf" data-tcview="assign">New task</button></div>
      ${L.length ? `<ul class="tc-tasklist">${L.map(r => `<li><div><b>${h(r.w)}</b><span>Set for: ${h(r.c)} (${Number(r.n) === 1 ? '1 child' : (Number(r.n) || 0) + ' children'})${r.d ? ' · shows from ' + h(day(r.d)) : ''}${r.e ? ' until ' + h(day(r.e)) : ''} · set on ${h(new Date(r.t).toLocaleDateString('en-GB', { day:'numeric', month:'short' }))}</span>
        <span class="tc-tags">${[r.k, r.sub, r.l].filter(Boolean).map(x => `<i>${h(x)}</i>`).join('')}</span></div></li>`).join('')}</ul>` : `<p class="hint">Nothing ${T.tv === 'future' ? 'coming up' : T.tv === 'past' ? 'older than four weeks' : 'active'} yet.</p>`}
      <p class="hint">This lists what was set from this browser (the last 60). How many children have done each task can only be counted once progress is saved online; today, open Work on a child’s viewer.</p></div>`;
  }

  /* ---------- plan a week, and today's session (28 Nov: the model Patrick agreed) ----------
     A session = Connect (a third of it: games, wellbeing, confidence) → I do, we do (the carpet) → You do (the child's own viewer)
     → Practise (one flightpath step) → Goodbye. A week is planned once for a class and travels in ONE link per child: each day's
     main task and practice appear in the child's Today on their day, and "if you finish" appears when the main task is done.
     Connect choices and the teacher's own notes stay in this browser: they are for the teacher, not sent to the child. */
  const PK = 'fab-teach-plans', DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  /* BMF's morning timetable (Patrick, 28 Nov): the usual time and the minutes for connect, carpet, you do, practise, goodbye */
  const SLOT = { eyfs:['9:00 to 9:30', [10, 7, 8, 3, 2]], ks1:['9:45 to 10:30', [15, 10, 12, 5, 3]], lks2:['10:45 to 11:30', [15, 10, 12, 5, 3]], uks2:['11:45 to 12:30', [15, 10, 12, 5, 3]] };
  const GAMES = ['Fab Fox Pairs', 'Charades', 'Connect 4', 'Noughts and crosses', 'Bingo', 'Word Detective', 'Rainbow Words', 'Countdown', 'Chatter Corner', 'Fab Faves', 'Uno', 'Checkers', 'Fab’s Sanctuary', 'A walk in Fab Fox World', 'The breathing circle', 'Bubbles', 'Feeling faces', 'Story dice', 'Colour by numbers', 'Music'];
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const monday = () => { const d = new Date(), w = d.getDay(); d.setDate(d.getDate() + (w === 0 ? 1 : w === 6 ? 2 : 1 - w)); return iso(d); };
  const addDays = (s0, n) => { const m = String(s0).split('-').map(Number); return iso(new Date(m[0], m[1] - 1, m[2] + n)); };
  const niceDay = s0 => { const m = String(s0).split('-').map(Number); return new Date(m[0], m[1] - 1, m[2]).toLocaleDateString('en-GB', { day:'numeric', month:'long' }); };
  const blankDay = () => ({ c1:'', c2:'', teach:'', main:'', mt:'', prac:'', fin:'', low:'' });
  const plans = () => { const v = ls.json(PK, {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
  const week = () => /^\d{4}-\d\d-\d\d$/.test(T.pw) ? T.pw : monday();
  /* Round 67 (walkthrough): the unit filler's days. Planning this week part-way through, the default no longer puts session 1 on a day that has
     already gone (a child opened the link on Tuesday and saw "No tasks yet today" and Monday's lesson "if you like"): it starts from today. */
  const unitDays = () => { if(T.ud) return T.ud; const base = [0, 3]; if(week() !== monday()) return base; const wd = new Date().getDay(), ti = wd >= 1 && wd <= 5 ? wd - 1 : -1;
    if(ti < 0) return base; const left = base.filter(d => d >= ti); return left[0] === ti ? left : [ti].concat(left.filter(d => d > ti)).slice(0, 2); };
  function planOf(cn, wk){ const p = plans()[cn + '|' + wk] || {}, days = arr(p.days).slice(0, 5); while(days.length < 5) days.push({}); return { unit:words(p.unit, 30), days:days.map(d => Object.assign(blankDay(), d)) }; }
  function savePlan(cn, wk, p){ const all = plans(); all[cn + '|' + wk] = p; const keys = Object.keys(all).sort((a, b) => a.split('|')[1] < b.split('|')[1] ? -1 : 1); while(keys.length > 40) delete all[keys.shift()]; ls.set(PK, all); }
  const topicsList = () => B() ? B().acts.filter(a => a.id.indexOf('explore:') === 0) : [];
  const actsList = () => B() ? B().acts.filter(a => a.id && a.id !== 'booklet' && a.id.indexOf('explore:') !== 0) : [];
  /* the pieces a teacher can set in a world (a poster, a chart, the timeline...) */
  const piecesOf = w => { try{ if(window.FabMake) return FabMake.pieces(w); }catch(e){} return []; };
  function mainName(d){
    const m = d.main || '', mt = words(d.mt, 60);
    if(m.indexOf('b:') === 0){ const b = libAll().find(x => x.id === m.slice(2)); const bn = b ? (b.short || b.t) : '', same = mt && (bn.toLowerCase().indexOf(mt.replace(/^Session \d+:\s*/i, '').toLowerCase()) >= 0); return b ? 'Lesson: ' + bn + (mt && !same ? ' (' + mt + ')' : '') + (b.app ? '' : ', on the board') : ''; }
    if(m.indexOf('t:') === 0){ const [w, ...pc] = m.slice(2).split(':'), a = topicsList().find(x => x.id === 'explore:' + w), pn = pc.length ? (piecesOf(w).find(x => x[0] === pc.join(':')) || [])[1] : ''; return a ? a.n + (pn ? ': ' + pn : '') + (mt ? ': ' + mt : '') : ''; }
    if(m.indexOf('a:') === 0){ const a = actsList().find(x => x.id === m.slice(2)); return a ? a.n + (mt ? ': ' + mt : '') : ''; }
    return m === 'c' ? mt : '';
  }
  const pracName = d => { const p = d.prac && B() ? B().packById(d.prac) : null; return p ? p.title + ', each child’s own step' : ''; };
  function planEntries(p, wk){
    const out = [], mineIds = new Set();
    p.days.forEach((d, i) => { const day = addDays(wk, i), m = d.main || '', mt = words(d.mt, 60);
      if(m.indexOf('b:') === 0){ const b = libAll().find(x => x.id === m.slice(2)), ses = b && b.app && Array.isArray(b.sessions) ? b.sessions.find(x => mt.toLowerCase().indexOf(String(x[0]).toLowerCase()) === 0) : null; if(b){ out.push({ a:'bk:' + b.id + (ses ? ':' + ses[1] : ''), t:b.app ? '' : mt, n:b.app && !/^Session \d+$/i.test(mt) ? mt : '', th:p.unit, d:day, r:'m' });   /* round 58: a bare "Session 3" label isn't shown to the child as a message: the lesson's own title says it */ if(b.mine) mineIds.add(b.id); } }
      else if(m.indexOf('t:') === 0){ const [w, ...pc] = m.slice(2).split(':'); out.push({ a:pc.length ? 'mk:' + w + ':' + pc.join(':') : 'explore:' + w, t:mt, n:'', th:p.unit, d:day, r:'m' }); }
      else if(m.indexOf('a:') === 0) out.push({ a:m.slice(2), t:mt, n:'', th:p.unit, d:day, r:'m' });
      else if(m === 'c' && mt) out.push({ a:'', t:mt, n:'', th:p.unit, d:day, r:'m' });
      if(d.prac) out.push({ a:'fp:' + d.prac, t:'', n:'', th:'', d:day, r:'p' });
      if(words(d.fin, 60)) out.push({ a:'', t:words(d.fin, 60), n:'', th:'', d:day, r:'f' }); });
    return { out, mine:[...mineIds] };
  }
  /* fill a week from a unit's sessions: the next sessions go on the days chosen (about two English sessions a week) */
  const unitList = () => { try{ return Object.keys(FabBooklets.units).map(k => ({ k, n:FabBooklets.units[k], s:FabBooklets.sessionsOf(k) })).filter(u => u.s.length); }catch(e){ return []; } };
  /* every unit session can be chosen as a day's main task, so a filled day never shows “Nothing set” (fresh-eyes review, 9 Dec) */
  function unitOpts(d, opt){ const seen = new Set(lib().filter(b => !b.folder).map(b => 'b:' + b.id)); folderList().forEach(f => f.books.forEach(b => seen.add('b:' + b.id)));
    return unitList().map(u => { const xs = u.s.filter(x => !seen.has('b:' + x.id)); xs.forEach(x => seen.add('b:' + x.id)); return xs.length ? `<optgroup label="📚 ${h(u.n)}">${xs.map(x => opt('b:' + x.id, x.label, d.main)).join('')}</optgroup>` : ''; }).join(''); }
  function nextSession(cn, u){ const P = plans(); let max = 0; Object.keys(P).filter(k => k.indexOf(cn + '|') === 0).forEach(k => (P[k].days || []).forEach(d => { const m = /^Session (\d+)/.exec(d && d.mt || ''); if(m && d.main && u.s.some(x => 'b:' + x.id === d.main)) max = Math.max(max, Number(m[1])); })); return Math.min(u.s.length, max + 1); }
  /* the unit across the next six weeks, so a teacher can see where the half term is going */
  function halfHTML(cn, u, wk){ const P = plans(), rows = [];
    for(let w = 0; w < 6; w++){ const k = addDays(wk, 7 * w), pl = P[cn + '|' + k], ses = pl ? pl.days.map((d, i) => d && d.main && u.s.some(x => 'b:' + x.id === d.main) && /^Session \d+/.test(d.mt || '') ? DAYS[i].slice(0, 3) + ': ' + d.mt : '').filter(Boolean) : []; rows.push(`<tr><td>${h(niceDay(k))}</td><td>${ses.length ? h(ses.join(' · ')) : '<span class="bk-na">Nothing from this unit yet</span>'}</td></tr>`); }
    return `<div style="overflow-x:auto"><table class="st-table tp-half"><thead><tr><th>Week beginning</th><th>${h(u.n)}</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`; }
  function fillWeeks(c, u, weeks){
    let n = T.un || nextSession(c.n, u), put = 0; const D = unitDays().slice().sort(), wk0 = week();
    for(let w = 0; w < weeks; w++){ const wk = addDays(wk0, 7 * w), p = planOf(c.n, wk); let any = false;
      (w === 0 ? D : (T.ud || [0, 3]).slice().sort()).forEach(k => { const x = u.s.find(z => z.n === n);      /* later weeks keep the usual days, Monday included */ if(!x) return;
        /* a day that already has a different main task is kept, never overwritten (fresh-eyes review, 9 Dec) */ const cur = p.days[k].main; if(cur && !u.s.some(z => 'b:' + z.id === cur)){ T.uskip = (T.uskip || 0) + 1; return; }
        p.days[k].main = 'b:' + x.id; p.days[k].mt = x.label; n++; put++; any = true; });
      if(any){ p.unit = u.n.slice(0, 30); savePlan(c.n, wk, p); } }
    return put; }
  function unitFillHTML(p, wk){
    const U = unitList(); if(!U.length) return '';
    const C = classes(), c = C[T.pc], u = U.find(x => x.k === T.uk) || U[0], from = T.un || (c ? nextSession(c.n, u) : 1), days = unitDays();
    return `<details class="tp-unit" ${T.uopen ? 'open' : ''}><summary>Fill this week from a unit</summary><div class="bw-row">
      <label><span>Unit</span><select id="tpUk">${U.map(x => `<option value="${h(x.k)}" ${x.k === u.k ? 'selected' : ''}>${h(x.n)} (${x.s.length} sessions)</option>`).join('')}</select></label>
      <label><span>Start at</span><select id="tpUn">${u.s.map(x => `<option value="${x.n}" ${x.n === from ? 'selected' : ''}>${h(x.label)}</option>`).join('')}</select></label></div>
      <div class="tc-chips" id="tpUd">${DAYS.map((n, k) => chip('data-tpud', k, n, days.includes(k))).join('')}</div>
      <div class="st-row"><button type="button" class="btn small leaf" id="tpUfill">Put the next ${days.length === 1 ? 'session' : days.length + ' sessions'} on these days</button><button type="button" class="btn small soft" id="tpUfill6">Fill the half term (6 weeks)</button></div>
      ${c ? halfHTML(c.n, u, wk) : ''}
      <p class="hint">Each chosen day gets the next session as its main task, and the lesson opens at that session’s first page. It does not change the other parts of the day.</p></details>`;
  }
  /* round 59 (2 Dec): the special days that fall in this week, each with one tap to set it as that day's main task */
  function weekDaysHTML(p, wk){
    if(!window.FabDays) return ''; const sun = addDays(wk, 6), now = (m => new Date(m[0], m[1] - 1, m[2]))(wk.split('-').map(Number));
    const L = FabDays.ordered(now).filter(x => x.n && x.n.from <= sun && x.n.to >= wk); if(!L.length) return '';
    const di = x => { const want = Math.max(0, Math.min(4, Math.round((Date.parse(x.n.from < wk ? wk : x.n.from) - Date.parse(wk)) / 864e5))); if(!p.days[want].main) return want; const f = p.days.findIndex(d => !d.main); return f >= 0 ? f : -1; };
    return `<div class="tp-special" id="tpSpecial"><b>📅 This week</b>${L.map(x => { const id = x.d.id, on = p.days.findIndex(d => d.main === 'a:day:' + id), i = di(x);
      return `<span class="tp-sd">${x.d.e} ${h(x.d.n)} <small>${h(FabDays.whenText(x.d, now).replace(/^On now · /, ''))}</small> ${on >= 0 ? `<span class="tp-ok">✓ ${DAYS[on]}</span>` : i >= 0 ? `<button type="button" class="btn small leaf" data-tpday="${h(id)}|${i}">Add to ${DAYS[i]}</button>` : '<small>(every day has a main task)</small>'} <button type="button" class="btn small soft" data-sdlook="${h(id)}">Look inside</button></span>`; }).join('')}</div>`;
  }
  function planHTML(){
    const C = classes(); if(!C[T.pc]) T.pc = 0; const c = C[T.pc], wk = week();
    if(!c) return `<div class="me-card" id="tcPlan"><h2>${ic('map', '🗓️')} Plan a week</h2><p>Set up a class first: a class name and its children’s Fab codes.</p><div class="st-row"><button type="button" class="btn leaf" data-tcview="classes">Add a class</button></div></div>`;
    const p = planOf(c.n, wk), st = usualStage(c.n), slot = SLOT[st] || SLOT.lks2, packs = B() ? B().paths() : [];
    const opt = (v, label, cur) => `<option value="${h(v)}" ${cur === v ? 'selected' : ''}>${h(label)}</option>`;
    const day = (d, i) => `<div class="tp-day" data-day="${i}"><h3>${DAYS[i]} <small>${h(niceDay(addDays(wk, i)))}</small></h3><div class="tp-grid">
      <label><span>Connect (${slot[1][0]} min): choose from</span><input type="text" list="tpGames" data-tp="c1" data-day="${i}" maxlength="30" value="${h(d.c1)}" placeholder="Fab Fox Pairs"></label>
      <label><span>or</span><input type="text" list="tpGames" data-tp="c2" data-day="${i}" maxlength="30" value="${h(d.c2)}" placeholder="Charades"></label>
      <label class="wide"><span>I do, we do, on the carpet (your own note)</span><input type="text" data-tp="teach" data-day="${i}" maxlength="160" value="${h(d.teach)}" placeholder="Read the extract twice; word bank; answer the first question together"></label>
      <label><span>You do: the main task</span><select data-tp="main" data-day="${i}" id="tpMain${i}">${opt('', 'Nothing set', d.main)}<optgroup label="Lessons">${lib().filter(b => !b.folder).map(b => opt('b:' + b.id, (b.short || b.t) + (b.app ? '' : ' (on the board)'), d.main)).join('')}</optgroup>${folderList().map(f => `<optgroup label="📁 ${h(f.n)}">${f.books.map(b => opt('b:' + b.id, (x => /\s/.test(x) ? x : (b.short || b.t))((b.short || b.t).replace(f.n + ': ', '')), d.main)).join('')}</optgroup>`).join('')}${unitOpts(d, opt)}${topicsList().map(a => `<optgroup label="${h(a.n)}">${opt('t:' + a.id.slice(8), 'The whole world: the child chooses', d.main)}${piecesOf(a.id.slice(8)).map(x => opt('t:' + a.id.slice(8) + ':' + x[0], x[1], d.main)).join('')}</optgroup>`).join('')}<optgroup label="Activities in the app">${actsList().map(a => opt('a:' + a.id, a.n, d.main)).join('')}</optgroup>${opt('c', 'A challenge in my own words', d.main)}</select></label>
      <label><span>Which part, or the challenge</span><input type="text" data-tp="mt" data-day="${i}" id="tpMt${i}" maxlength="60" value="${h(d.mt)}" placeholder="Pages 1 to 5" list="tpSes${i}"></label><datalist id="tpSes${i}">${(((d.main || '').indexOf('b:') === 0 && (libAll().find(z => z.id === d.main.slice(2)) || {}).sessions) || []).map(x => `<option value="${h(x[0])}">`).join('')}</datalist>
      <label><span>Practise (${slot[1][3]} min): a flightpath</span><select data-tp="prac" data-day="${i}" id="tpPrac${i}">${opt('', 'None', d.prac)}${packs.map(k => opt(k.id, k.title + (k.years ? ' (' + k.years + ')' : ''), d.prac)).join('')}</select></label>
      <label><span>If you finish</span><input type="text" data-tp="fin" data-day="${i}" id="tpFin${i}" maxlength="60" value="${h(d.fin)}" placeholder="Draw the foggy street and label three things"></label>
      <label class="wide"><span>Low energy, and where to stop (your own note)</span><input type="text" data-tp="low" data-day="${i}" maxlength="160" value="${h(d.low)}" placeholder="Two questions aloud, teacher scribes. Stop after Quick start"></label></div></div>`;
    return `<div class="me-card" id="tcPlan"><h2>${ic('map', '🗓️')} Plan a week</h2>
      <div class="tc-chips" id="tpCls">${C.map((x, i) => chip('data-tpcls', i, h(x.n) + ' (' + x.codes.length + ')', T.pc === i)).join('')}</div>
      <div class="tp-week"><button type="button" class="btn small soft" data-tpwk="-7" aria-label="The week before">◀</button><b id="tpWeek">Week beginning Monday ${h(niceDay(wk))}</b><button type="button" class="btn small soft" data-tpwk="7" aria-label="The week after">▶</button>
        <span class="tp-slot">${h(c.n)}${SLOT[st] ? ': usually ' + slot[0] : ''}</span></div>
      <div class="bw-row"><label><span>Unit or theme (a tag on each main task)</span><input type="text" data-tp="unit" maxlength="30" list="tcLabels2" value="${h(p.unit)}" placeholder="A Christmas Carol"></label></div>
      <datalist id="tpGames">${GAMES.map(g => `<option value="${h(g)}">`).join('')}</datalist><datalist id="tcLabels2">${(B() ? Object.keys(B().themes) : []).map(t => `<option value="${h(t)}">`).join('')}</datalist>
      ${unitFillHTML(p, wk)}
      ${weekDaysHTML(p, wk)}
      ${p.days.map(day).join('')}
      ${schoolHTML(c, p, wk)}
      <div class="st-row"><button type="button" class="btn leaf" id="tpMake">Make one link per child for the week</button>${T.plinks.length > 1 ? '<button type="button" class="btn small soft" id="tpCopyAll">Copy all links</button>' : ''}<button type="button" class="btn small soft" data-tcview="today">See today’s session</button></div>
      <p class="learn-msg" id="tpMsg" aria-live="polite">${h(T.pmsg)}</p>
      ${T.plinks.length ? `<div class="cl-links">${T.plinks.map(x => `<div><b>${h(x.c)}</b><input readonly value="${h(x.l)}" aria-label="Week link for ${h(x.c)}"><button type="button" class="btn small soft" data-tpcopy="${h(x.c)}">Copy link</button></div>`).join('')}</div>` : ''}
      <p class="hint">The plan saves as you type, in this browser. <b>Paste each child’s link into their viewer once.</b> Each day they see that day’s main task and practice; “if you finish” appears when the main task is done; a main task from earlier in the week stays, marked “if you like”. Connect choices and your notes are for you and are not sent. Change the plan later? Make the links again: new work is added and nothing a child has done is lost.</p></div>`;
  }
  /* ---------- the 15 minutes that matter most leave a trace (stress test T6): a tick for each part of the session, kept in this browser ---------- */
  const CONNECT = [['hello', 'Today’s Hello'], ['energy', 'Energy check'], ['game', 'A game'], ['well', 'A wellbeing moment'], ['move', 'A move break'], ['learn', 'The learning'], ['bye', 'Goodbye Circle']];
  const connectLog = () => { try{ const v = JSON.parse(localStorage.getItem('fab-teach-connect') || '{}'); return v && typeof v === 'object' ? v : {}; }catch(e){ return {}; } };
  function connectHTML(cn, day){ const L = connectLog(), n = CONNECT.filter(c => L[cn + '|' + day + '|' + c[0]]).length;
    return `<div class="tt-connect"><b>Done today${n ? ' (' + n + ' of ' + CONNECT.length + ')' : ''}:</b> ${CONNECT.map(c => { const k = cn + '|' + day + '|' + c[0], on = !!L[k]; return `<button type="button" class="btn small ${on ? 'leaf' : 'soft'} tc-chip" data-ttc="${h(k)}" aria-pressed="${on}">${on ? '✓ ' : ''}${h(c[1])}</button>`; }).join('')}</div>`; }
  /* a first-day guide for a teacher new to the model (stress test: "if I were to say to my staff tomorrow, go and plan... it would simply fail") */
  function guideHTML(){
    let hide = false; try{ hide = localStorage.getItem('fab-teach-guide') === 'hide'; }catch(e){}
    if(hide) return `<div class="st-row"><button type="button" class="btn small soft" id="tcGuideShow">Show the first-day guide</button></div>`;
    return `<div class="me-card tc-guide" id="tcGuide"><h2>${ic('compass', '🧭')} Your first day with the app</h2><ol class="tc-how">
      <li><b>Before the session:</b> in <i>My classes</i>, add each class with its children’s Fab codes (never names). The list of who has which code stays on Beacon.</li>
      <li><b>Plan the week once:</b> in <i>Plan a week</i>, choose each day’s main task, practice and “if you finish”, then copy one link per child into their Web Viewer. That one link carries the whole week.</li>
      <li><b>On the day:</b> open this page. Each class shows its session: Connect first (a third of the session), then I do and we do on the carpet, you do in the child’s own viewer, practice, and Goodbye.</li>
      <li><b>On the carpet:</b> use your own viewer link (Teachers’ area, 1. Set up, <i>Viewer links and the impact log</i>) so the “Look here” pointer is on.</li>
      <li><b>During:</b> tick each part as it happens. A child who finishes has “If you finish” in their My tasks. A tired child can stop after any page: their place is kept.</li>
      <li><b>After:</b> read the marks and writing under <i>Work</i> on your own (never with the child watching), send a well done, and set next steps.</li></ol>
      <div class="st-row"><button type="button" class="btn small soft" id="tcGuideHide">Hide this guide</button></div></div>`;
  }
  function todayHTML(){
    const C = classes(), now = new Date(), wd = now.getDay(), wk = monday(), i = T.td >= 0 ? T.td : (wd >= 1 && wd <= 5 ? wd - 1 : 0);
    const order = ['eyfs', 'ks1', 'lks2', 'uks2'], L = C.map((c, k) => ({ c, k, st:usualStage(c.n) })).sort((a, b) => (order.indexOf(a.st) + 9) % 9 - (order.indexOf(b.st) + 9) % 9);
    const card = x => { const p = planOf(x.c.n, wk), d = p.days[i], slot = SLOT[x.st] || SLOT.lks2, mn = slot[1], m = mainName(d), pr = pracName(d), any = m || pr || d.teach || d.c1 || d.c2;
      const b = (d.main || '').indexOf('b:') === 0 ? libAll().find(z => z.id === d.main.slice(2)) : null;
      const row = (t, v) => `<tr><th>${t}</th><td>${v}</td></tr>`;
      return `<div class="me-card tt-card" data-ttcls="${h(x.c.n)}"><h2>${h(x.c.n)} <small>${SLOT[x.st] ? h(slot[0]) : ''}${p.unit ? ' · ' + h(p.unit) : ''}</small></h2>
        ${any ? `<table class="st-table tt-table"><tbody>
          ${row('Connect (' + mn[0] + ')', 'Today’s Hello and Energy today, then the children choose: <b>' + h(d.c1 || 'a game') + '</b>' + (d.c2 ? ' or <b>' + h(d.c2) + '</b>' : ''))}
          ${row('I do, we do (' + mn[1] + ')', h(d.teach) || '<span class="bk-na">No note</span>')}
          ${row('You do (' + mn[2] + ')', m ? '<b>' + h(m) + '</b>' : '<span class="bk-na">Nothing set</span>')}
          ${row('Practise (' + mn[3] + ')', h(pr) || '<span class="bk-na">None</span>')}
          ${row('If you finish', h(d.fin) || '<span class="bk-na">Nothing set: a child who finishes has only the games</span>')}
          ${row('Low energy; where to stop', h(d.low) || '<span class="bk-na">No note</span>')}
          ${row('Goodbye (' + mn[4] + ')', 'Goodbye Circle: one thing I can do now. Children who handed in a lesson tap <b>📤 Send to my teacher</b>')}
          ${row('After the session', '<b>Gather the work</b>: paste the children’s work codes, then comment and reward in Work')}</tbody></table>
          <div class="st-row">${b && b.app ? `<button type="button" class="btn small leaf" data-ttlook="${h(b.id)}">Open the lesson to teach from</button>` : ''}<button type="button" class="btn small soft" data-ttplan="${x.k}">Change this plan</button><button type="button" class="btn small soft" data-tcview="gather">📥 Gather the work</button><button type="button" class="btn small ${T.tcatch === x.k ? 'leaf' : 'soft'}" data-ttcatch="${x.k}" aria-expanded="${T.tcatch === x.k}">📝 Catch-up note</button></div>${T.tcatch === x.k ? catchHTML(x, d, addDays(wk, i)) : ''}`
          : `<p class="hint">Nothing planned for ${DAYS[i]}. After a session, gather any work the children handed in.</p><div class="st-row"><button type="button" class="btn small leaf" data-ttplan="${x.k}">Plan this week</button><button type="button" class="btn small soft" data-tcview="gather">📥 Gather the work</button></div>`}${connectHTML(x.c.n, addDays(wk, i))}</div>`; };
    return `${guideHTML()}<div class="me-card" id="tcToday"><h2>${ic('sun', '☀️')} ${T.td < 0 && wd >= 1 && wd <= 5 ? 'Today' : DAYS[i]}: ${h(niceDay(addDays(wk, i)))}</h2>
      <div class="tc-chips" id="ttDays">${DAYS.map((n, k) => chip('data-ttday', k, n, k === i)).join('')}</div>
      <p class="hint">Every session: a third for connection, games and confidence, then the learning. Switch on <b>Look here</b> (Admin) to point on the carpet.</p></div>
      ${L.length ? L.map(card).join('') : '<div class="me-card"><p>Set up a class first.</p><div class="st-row"><button type="button" class="btn leaf" data-tcview="classes">Add a class</button></div></div>'}`;
  }

  /* ---------- the booklet library ---------- */
  function libraryHTML(){
    const st = T.st === 'auto' ? 'all' : T.st, b = libAll().find(x => x.id === T.lib), fold = T.lfold || (b && b.folder) || '';
    let L = lib().filter(x => (T.sub === 'all' || [].concat(x.sub).includes(T.sub)) && (st === 'all' || !x.st.length || x.st.includes(st)));
    const TL = fold ? null : topLevel(L, x => x); L = fold ? lib().filter(x => x.folder === fold) : TL.loose;
    return `<div class="me-card" id="tcLibrary"><h2>${ic('books', '📚')} Library</h2>
      <p><b>Units</b> hold a sequence of <b>lessons</b>, filed by subject. Each lesson is taught Watch me, Together, My turn, and is marked by the app when it is handed in. <b>Practice</b> (the flightpaths) is for fluency, gaps and recall. Children see the lesson’s own name in My tasks, not the unit.</p>
      <div class="tc-filter"><span>Subject</span><div class="tc-chips">${chip('data-tcsub', 'all', 'All', T.sub === 'all')}${SUBJECTS.map(x => chip('data-tcsub', x, x, T.sub === x)).join('')}</div></div>
      <div class="tc-filter"><span>Key stage</span><div class="tc-chips">${chip('data-tcst', 'all', 'All', st === 'all')}${STAGES.map(x => chip('data-tcst', x.k, x.n, st === x.k)).join('')}</div></div>
      ${fold ? foldHead(fold, true) : ''}
      ${L.length || (TL && TL.F.length) ? `<div class="tc-units" id="tcLibPicks">${TL ? bySubject(TL.F) : ''}${TL && L.length ? '<h3 class="tc-subh">Lessons on their own</h3>' : ''}<div class="tc-picks">${L.map(x => `<button type="button" class="tc-pick ${x.id === T.lib ? 'on' : ''}" data-tclib="${h(x.id)}" aria-pressed="${x.id === T.lib}"><span class="tc-pic" aria-hidden="true">${ic('books', '📚')}</span><b>${h(inF(x.t, fold))}</b><small>${h([[].concat(x.sub).filter(Boolean).join(' and '), x.st.map(stageName).join(', ')].filter(Boolean).join(' · '))}</small><i class="tc-tag ${x.app ? 'app' : ''}">${x.mine ? 'Made by a teacher' : x.app ? 'In the app' : 'On the board'}</i></button>`).join('')}</div></div>` : '<p class="hint">No lesson matches. Tap All.</p>'}
      ${b ? `<div class="tc-about" id="tcLibOne"><p><b>${h(b.t)}</b>${b.time ? ' · ' + h(b.time) : ''}. ${h(b.about)}</p>${b.care ? `<p><b>With care:</b> ${h(b.care)}</p>` : ''}
        <ol class="tc-pages">${(b.app ? b.pages.map(p => p.t) : b.parts).map(x => `<li>${h(x)}</li>`).join('')}</ol>${b.app && !b.folder && window.FabBooklets ? FabBooklets.unitHTML(b) + FabBooklets.notesHTML(b) : ''}
        <div class="st-row">${b.app ? '<button type="button" class="btn small soft" id="tcLibLook">Look inside</button>' : ''}<button type="button" class="btn small leaf" id="tcLibAssign">Assign this lesson</button>${b.mine ? `<label class="tc-unit">Unit folder <input id="tcLibUnit" maxlength="40" placeholder="e.g. Castles" value="${h(b.unitName || '')}"></label><button type="button" class="btn small soft" id="tcLibUnitGo">Save folder</button>` : ''}${b.mine ? `<button type="button" class="btn small soft" id="tcLibRm">${T.lrm === b.id ? 'Tap again to remove it' : 'Remove it from this browser'}</button>` : ''}</div></div>` : ''}</div>
      ${pathsLibHTML(st)}
      ${window.FabDays ? FabDays.libraryHTML() : ''}
      <div class="me-card" id="tcLibAdd"><h2>${ic('pencil', '✏️')} Add a lesson made with Claude</h2>
      <ol class="tc-how"><li><b>Copy the brief</b> and paste it into Claude (the Teaching Studio), with your year group, subject and goal. Describe the group, never a child.</li><li>Claude gives you a lesson file, or a unit file with several lessons. <b>Paste it below</b>, or choose the saved .json file.</li><li>The app <b>checks it</b> (every sum is worked out again) and adds it to your library. Look inside, then assign it.</li></ol>
      <div class="st-row"><button type="button" class="btn small leaf" id="tcBrief">Copy the brief for Claude</button><label class="btn small soft tc-file">Choose a lesson file<input type="file" id="tcLfile" accept=".json,application/json,text/plain" hidden></label></div>
      <label class="bw-note tc-paste"><span>Or paste the lesson here</span><textarea id="tcLtext" rows="5" spellcheck="false" placeholder='{ "t": "Fractions: halves and quarters", "sub": "Maths", "st": ["ks1"], "pages": [ … ] }'>${h(T.ltext)}</textarea></label>
      <div class="st-row"><button type="button" class="btn leaf" id="tcLadd">Check it and add it</button></div>
      ${T.lok ? `<p class="learn-msg good" id="tcLok" aria-live="polite">${h(T.lok)}</p>` : ''}${T.lmsg.length ? `<ul class="tc-errs" id="tcLerr" aria-live="polite">${T.lmsg.map(x => `<li>${h(x)}</li>`).join('')}</ul>` : ''}
      <p class="hint">A lesson you add is kept in this browser, and it travels inside each child’s link when you assign it. To put it in the library for every teacher, send the file to be published with the app. Claude cannot write lessons inside the app itself: that would need the app to have a server and a paid Claude connection.</p></div>`;
  }

  /* round 58: the flightpaths live in the same library as the lessons (they were on a separate "Flightpaths and lessons" card) */
  function pathsLibHTML(st){
    const P = B() ? B().paths().filter(p => (T.sub === 'all' || (p.subject || '') === T.sub) && (st === 'all' || !stagesOfPack(p).length || stagesOfPack(p).includes(st))) : [];
    return `<div class="me-card" id="tcLibPaths"><h2>${ic('map', '🗺️')} Practice: the flightpaths</h2>
      <p>Short steps for fluency, catching up on gaps and remembering earlier learning. Each child works at their own step. Set one as practice in Plan a week, or on its own.</p>
      ${P.length ? `<ul class="tc-pathlist">${P.map(p => `<li><span>${h(p.emoji || '📘')} <b>${h(p.title)}</b> <small>${h([p.subject, p.years].filter(Boolean).join(' · '))}</small></span><span class="st-row"><button type="button" class="btn small soft" data-tcplook="${h(p.id)}">Look inside</button><button type="button" class="btn small leaf" data-tcpset="${h(p.id)}">Set it</button></span></li>`).join('')}</ul>` : '<p class="hint">No flightpaths for this subject and key stage.</p>'}</div>`;
  }

  /* ---------- assessment profiles ---------- */
  function profileHTML(){
    if(!B() || !window.FabBooklets) return '';
    const P = knownCodes().map(c => FabBooklets.profile(c));
    return `<div class="me-card" id="tcProfile"><h2>${ic('compass', '🧭')} Assessment profiles on this device</h2>
      <p>Each lesson is marked by the app when it is handed in. The marks build a profile, strand by strand, so support or challenge can be set at the point of need.</p>
      ${P.length ? P.map(pf => `<div class="tc-kid on" data-tcprof="${h(pf.code)}"><div class="tc-kidtop"><b>${h(pf.code)}</b><span>${pf.books.length ? pf.books.map(b => `${h(b.t)}: ${b.got} of ${b.tried}${b.done ? '' : ' (not handed in yet)'}`).join(' · ') : 'No lessons yet'}</span></div>
        ${pf.rows.length ? `<div style="overflow-x:auto"><table class="st-table tc-ptable"><thead><tr><th>Subject</th><th>Strand</th><th>Marks</th><th>Where they are</th><th>Set next (a draft: you know the child)</th></tr></thead><tbody>${pf.rows.map(r => `<tr><td>${h(r.sub)}</td><td>${h(r.s)}</td><td>${r.got} of ${r.tried}</td><td>${r.band ? `<span class="bk-light ${r.band}">${r.bandName}</span>` : '<span class="bk-na">Not enough yet</span>'}</td><td>${r.next.map(n => `<button type="button" class="btn small soft" data-tcnext="${h(pf.code)}|${h(n.k)}">${h(n.l)}</button>`).join(' ') || '–'}</td></tr>`).join('')}</tbody></table></div>` : ''}</div>`).join('') : '<p>No child has used this browser yet.</p>'}
      ${classSignsHTML(P.map(pf => pf.code))}
      ${P.map(pf => assessHTML(pf.code) + writingSignsHTML(pf.code) + printProfileHTML(pf)).join('')}
      <p class="hint">Secure is 8 in 10 or more of the questions answered, Developing is 5 in 10 or more, and a strand needs two answers before it is judged. Questions left empty are not counted against a child. Open questions and confidence are for you to read under Work.</p>
      ${whereHint}</div>`;
  }

  /* across the children shown: which slips are shared, so they can be taught to the group (2 Dec) */
  function classSignsHTML(codes){
    if(codes.length < 2 || !window.FabBooklets) return ''; const tally = {};
    codes.forEach(c => { let g = null; try{ g = FabBooklets.signs(c); }catch(e){} if(!g) return;
      g.spelling.forEach(x => { const k = 'Spelling: ' + x.right; (tally[k] = tally[k] || new Set()).add(c); });
      g.punct.forEach(x => { (tally[x.what] = tally[x.what] || new Set()).add(c); });
      (g.maths || []).forEach(x => { (tally[x.what] = tally[x.what] || new Set()).add(c); }); });
    const L = Object.keys(tally).map(k => ({ k, n:tally[k].size, codes:[...tally[k]] })).filter(x => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 8);
    return `<div class="tc-kid on tc-class"><div class="tc-kidtop"><b>👥 Across these ${codes.length} children</b><span>What more than one child is doing: worth teaching to the group</span></div>
      ${L.length ? `<table class="st-table"><thead><tr><th>Pattern</th><th>Children</th><th>Fab codes</th></tr></thead><tbody>${L.map(x => `<tr><td>${h(x.k)}</td><td>${x.n} of ${codes.length}</td><td>${h(x.codes.join(', '))}</td></tr>`).join('')}</tbody></table>`
        : '<p>No shared patterns yet.</p>'}</div>`;
  }
  /* your own assessments (Work), by subject: teacher only */
  function assessHTML(code){
    let L = []; try{ L = FabStore.list(code).filter(r => r.assess && /^bk:/.test(r.item)); }catch(e){} if(!L.length) return '';
    const rows = L.map(r => { const b = FabBooklets.byId(r.item.slice(3)); return { sub:b ? [].concat(b.sub || '')[0] : '', unit:b ? ((FabBooklets.folderOf(b.id) || {}).n || '') : '', t:b ? b.short || b.t : r.item, a:FabStore.ASSESS[r.assess], k:r.assess }; });
    return `<div class="tc-kid on tc-assess" data-tcassess="${h(code)}"><div class="tc-kidtop"><b>📋 ${h(code)}: your assessments</b><span>From Work. Never shown to the child.</span></div>
      <div style="overflow-x:auto"><table class="st-table"><thead><tr><th>Subject</th><th>Unit</th><th>Lesson</th><th>Assessment</th></tr></thead><tbody>${rows.map(r => `<tr><td>${h(r.sub)}</td><td>${h(r.unit)}</td><td>${h(r.t)}</td><td><span class="tc-asb ${r.k}">${h(r.a)}</span></td></tr>`).join('')}</tbody></table></div></div>`;
  }
  /* one page to print for the school and family: strands, your assessments and what the app noticed */
  function printProfileHTML(pf){
    const id = 'tcPrint-' + pf.code; let g = null; try{ g = FabBooklets.signs(pf.code); }catch(e){}
    const note = g ? FabBooklets.signsNote(g) : '';
    return `<div class="st-row"><button type="button" class="btn small soft" data-bkprint="${h(id)}">🖨️ Print a profile for the school and family</button></div>
      <div class="tc-printprof" id="${h(id)}"><h2>BMF Virtual School: learning profile (${h(pf.code)})</h2><p>A draft from the teacher. Fab code only: the school or family knows which child it is.</p>
        ${pf.rows.length ? `<h3>What the marked questions show</h3><table class="st-table"><thead><tr><th>Subject</th><th>Strand</th><th>Marks</th><th>Where they are</th></tr></thead><tbody>${pf.rows.map(r => `<tr><td>${h(r.sub)}</td><td>${h(r.s)}</td><td>${r.got} of ${r.tried}</td><td>${h(r.bandName)}</td></tr>`).join('')}</tbody></table>` : ''}
        ${assessHTML(pf.code)}
        ${note ? `<h3>Things to practise next</h3><p style="white-space:pre-line">${h(note)}</p>` : ''}
        <p>Please read this alongside your own knowledge of the child. It is written to help plan next steps, not as a mark.</p></div>`;
  }
  /* what the app noticed in a child's own writing, quietly (teacher only) */
  function writingSignsHTML(code){
    let g = null; try{ g = FabBooklets.signs(code); }catch(e){} if(!g || (!g.words && !g.maths.length)) return '';
    const none = !g.spelling.length && !g.punct.length && !g.maths.length, note = FabBooklets.signsNote(g);
    return `<div class="tc-kid on tc-signs" data-tcsigns="${h(code)}"><div class="tc-kidtop"><b>✍️ ${h(code)}: what the app noticed in their writing</b><span>${g.words} words in ${g.pieces} ${g.pieces === 1 ? 'piece' : 'pieces'}${g.thin ? ' · early signs: there is not much writing yet' : ''}</span></div>
      ${none ? '<p>Nothing to flag yet.</p>' : ''}
      ${g.spelling.length ? `<h4>Spelling</h4><ul class="tc-slist">${g.spelling.slice(0, 12).map(x => `<li><b>${h(x.right)}</b> written as “${h(x.wrote.join('”, “'))}”${x.n > 1 ? ` (${x.n} times)` : ''}${x.later ? ` <span class="tc-better">✔ spelt right ${x.later === 1 ? 'once' : x.later + ' times'} since</span>` : ''}<small> · ${h(x.from.join(', '))}</small></li>`).join('')}</ul>` : ''}
      ${g.punct.length ? `<h4>Punctuation and sentences</h4><ul class="tc-slist">${g.punct.map(x => `<li><b>${h(x.what)}</b>${x.n > 1 ? ` (${x.n} times)` : ''}<ul>${x.ex.map(e => `<li>“${h(e.t)}”<small> · ${h(e.from)}</small></li>`).join('')}</ul></li>`).join('')}</ul>` : ''}
      ${g.maths.length ? `<h4>Maths: slips in written methods</h4><ul class="tc-slist">${g.maths.map(x => `<li><b>${h(x.what)}</b>${x.n > 1 ? ` (${x.n} times)` : ''}<ul>${x.ex.map(e => `<li>${h(e.t)}<small> · ${h(e.from)}</small></li>`).join('')}</ul></li>`).join('')}</ul>` : ''}
      ${note || g.spelling.length ? `<div class="st-row">${note ? `<button type="button" class="btn small soft" data-tcsnote="${h(code)}">Copy a note for the school and family</button>` : ''}${g.spelling.length ? `<button type="button" class="btn small leaf" data-tcspell="${h(code)}">✏️ Make a spelling practice and set it</button>` : ''}</div>` : ''}
      <p class="hint">Noticed quietly in the answers the child typed. Never shown to the child. These are signs for your check, not marks: read the examples before sharing. Spelling uses the National Curriculum word lists for Years 3 to 6 and common slips; homophones (there, their) are not checked.</p></div>`;
  }

  /* ---------- my classes ---------- */
  const b64e = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64d = s0 => { try{ let x = String(s0).trim().replace(/^FAB1-/, '').replace(/-/g, '+').replace(/_/g, '/'); while(x.length % 4) x += '='; return JSON.parse(decodeURIComponent(escape(atob(x)))); }catch(e){ return null; } };
  function moveCode(){ let pl = {}; try{ pl = JSON.parse(localStorage.getItem('fab-teach-plans') || '{}') || {}; }catch(e){} return 'FAB1-' + b64e({ c:classes(), p:pl }); }
  function moveIn(t){
    const o = b64d(t); if(!o || !Array.isArray(o.c)) return 'That code could not be read. Copy the whole code, starting FAB1-.';
    const C = o.c.filter(c => c && typeof c.n === 'string').map(c => ({ n:c.n.replace(/[<>]/g, '').slice(0, 24), codes:(Array.isArray(c.codes) ? c.codes : []).map(String).filter(x => /^[a-z]{2,12}-\d{3}$/.test(x)).slice(0, 40) })).slice(0, 12);
    const have = classes(), names = new Set(have.map(c => c.n)), added = C.filter(c => !names.has(c.n));
    try{ localStorage.setItem('fab-teach-classes', JSON.stringify(have.concat(added))); }catch(e){}
    let n = 0; if(o.p && typeof o.p === 'object'){ let pl = {}; try{ pl = JSON.parse(localStorage.getItem('fab-teach-plans') || '{}') || {}; }catch(e){} Object.keys(o.p).forEach(k => { if(/^[^|]{1,24}\|\d{4}-\d\d-\d\d$/.test(k) && !pl[k] && o.p[k] && Array.isArray(o.p[k].days)){ pl[k] = o.p[k]; n++; } }); try{ localStorage.setItem('fab-teach-plans', JSON.stringify(pl)); }catch(e){} }
    return `Brought in ${added.length === 1 ? '1 class' : added.length + ' classes'} and ${n === 1 ? '1 week plan' : n + ' week plans'}.` + (C.length > added.length ? ' Classes with the same name were kept as they were.' : '');
  }
  function classesHTML(){
    const C = classes();
    const form = () => `<div class="bw-row tc-edit"><label><span>Class name</span><input type="text" id="tcEn" maxlength="24" list="tcClsNames" value="${h(T.en)}" placeholder="Adventurers" autocomplete="off"></label>
      <datalist id="tcClsNames"><option value="Explorers"><option value="Voyagers"><option value="Adventurers"><option value="Pioneers"></datalist>
      <label class="bw-note"><span>Fab codes, one per line</span><textarea id="tcEc" rows="4" autocapitalize="none" spellcheck="false" placeholder="otter-482&#10;robin-317">${h(T.ec)}</textarea></label>
      <p class="bw-tiny"><button type="button" class="btn small leaf" id="tcMakeCodes">Make a new code</button> No codes yet? Make one for each child here. Keep the list of which child has which code on Beacon, never in the app.</p>
      <div class="st-row"><button type="button" class="btn small leaf" id="tcSave">Save this class</button><button type="button" class="btn small soft" id="tcCancel">Cancel</button></div>
      ${T.emsg ? `<p class="learn-msg" aria-live="polite">${h(T.emsg)}</p>` : ''}</div>`;
    return `<div class="me-card" id="tcClasses"><h2>${ic('paw', '🐾')} My classes</h2>
      <p>A class is a name and its children’s Fab codes. It is kept in this browser only, so set it up on the computer you plan from.</p>
      ${C.length ? `<ul class="tc-list">${C.map((c, i) => `<li><b>${h(c.n)}</b><span>${c.codes.length === 1 ? '1 child' : c.codes.length + ' children'}: ${c.codes.map(h).join(', ') || 'no codes yet'}${usualStage(c.n) ? ' · usually ' + stageName(usualStage(c.n)) : ''}</span>
        <button type="button" class="btn small soft" data-tcedit="${i}">Change</button><button type="button" class="btn small soft" data-tcrm="${i}">${T.rm === i ? 'Tap again to remove' : 'Remove'}</button></li>`).join('')}</ul>` : '<p class="hint">No classes yet.</p>'}
      ${T.edit == null ? `<div class="st-row"><button type="button" class="btn small leaf" id="tcNew">Add a class</button></div>` : form()}
      <details class="tc-move" ${T.move || T.mmsg ? 'open' : ''}><summary>Move my classes and plans to another computer</summary>
        <p>Make a code on this computer, copy it, and paste it here on the other one. The code carries class names, Fab codes and week plans only: no names, no marks.</p>
        <div class="st-row"><button type="button" class="btn small leaf" id="tcMoveMake">Make a code</button>${T.move ? '<button type="button" class="btn small soft" id="tcMoveCopy">Copy the code</button>' : ''}</div>
        ${T.move ? `<textarea readonly class="tc-movecode" aria-label="The code to move your classes and plans">${h(T.move)}</textarea>` : ''}
        <label class="bw-note"><span>On the other computer: paste the code here</span><textarea id="tcMoveTxt" rows="2" autocapitalize="none" spellcheck="false"></textarea></label>
        <div class="st-row"><button type="button" class="btn small soft" id="tcMoveIn">Bring them in</button></div>${T.mmsg ? `<p class="learn-msg" aria-live="polite">${h(T.mmsg)}</p>` : ''}</details>
      <p class="hint">Explorers are EYFS, Voyagers KS1, Adventurers lower KS2 and Pioneers upper KS2. That only sets which tasks are offered first: you can set any task for any class. Use a class name, never a child’s name. The list of which child has which code stays on Beacon.</p></div>`;
  }

  /* ---------- assign a task ---------- */
  const chip = (attr, v, label, onNow) => `<button type="button" class="btn small ${onNow ? 'leaf' : 'soft'} tc-chip" ${attr}="${h(v)}" aria-pressed="${onNow ? 'true' : 'false'}">${label}</button>`;
  function bookletFormHTML(){
    return `<div class="bw-row tc-edit tc-bform"><label class="bw-note"><span>Lesson title</span><input type="text" id="tcBt" maxlength="40" value="${h(T.bt)}" placeholder="Place value: Year 1" autocomplete="off"></label>
      <label><span>Subject</span><select id="tcBsub"><option value="">Any subject</option>${SUBJECTS.map(s => `<option ${T.bsub === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label><span>Key stage</span><select id="tcBst"><option value="">Any stage</option>${STAGES.map(s => `<option value="${s.k}" ${T.bst === s.k ? 'selected' : ''}>${s.n}</option>`).join('')}</select></label>
      <div class="st-row"><button type="button" class="btn small leaf" id="tcBsave">Add to my lessons</button><button type="button" class="btn small soft" id="tcBcancel">Cancel</button></div>
      ${T.bmsg ? `<p class="learn-msg" aria-live="polite">${h(T.bmsg)}</p>` : ''}</div>`;
  }
  function assignHTML(){
    let L = items();
    const C = classes(), p = picked(), st = stageNow(), usual = T.cls === 'one' || T.cls === 'all' ? '' : usualStage(clsName());
    const ideas0 = B() && B().themes[T.label] && T.kind !== 'k' ? B().themes[T.label] : null;
    if(T.cls !== 'one' && T.cls !== 'all' && !C[Number(T.cls)]) T.cls = C.length ? 0 : 'one';
    const K = KINDS.find(k => k.k === T.kind), filtered = T.kind === 'b' || T.kind === 'p' || T.kind === 't';
    const po = T.kind === 'p' && p ? B().pathOf(B().packById(p.id)) : null;
    const ready = T.kind === 'c' || T.kind === 'k' || !!p;
    const fold = T.kind === 'b' ? (T.afold || (p && p.lib && p.lib.folder) || '') : '', TL = T.kind === 'b' && !fold ? topLevel(L, x => x.lib) : null;
    if(T.kind === 'b'){ L = fold ? lib().filter(b => b.folder === fold).map(bookItem) : TL.loose; }
    const pickCard = x => `<button type="button" class="tc-pick ${x.id === T.pick ? 'on' : ''}" data-tcpick="${h(x.id)}" aria-pressed="${x.id === T.pick ? 'true' : 'false'}"><span class="tc-pic" aria-hidden="true">${x.i ? ic(x.i, x.e) : h(x.e)}</span><b>${h(inF(x.t, fold))}</b>${x.s ? `<small>${h(x.s)}</small>` : ''}${x.tag ? `<i class="tc-tag ${x.lib && x.lib.app ? 'app' : ''}">${x.tag}</i>` : ''}</button>`;
    /* round 59: special days in their own group, soonest first (a hidden Christmas stays hidden) */
    let dayCards = '';
    if(T.kind === 'a'){ const isDay = x => String(x.id).indexOf('day:') === 0; let D = L.filter(isDay); L = L.filter(x => !isDay(x));
      if(D.length && window.FabDays){ const ord = FabDays.ordered().map(o => 'day:' + o.d.id); D = D.filter(x => ord.includes(x.id)).sort((a, b) => ord.indexOf(a.id) - ord.indexOf(b.id)); }
      if(D.length) dayCards = `<h3 class="tc-subh">📅 Special days <small>soonest first</small></h3><div class="tc-picks" id="tcPicksDays">${D.map(pickCard).join('')}</div>`; }
    const cards = (TL ? TL.F.map(folderCard).join('') : '') + L.map(pickCard).join('');
    const none = T.kind === 'b' ? 'No lesson matches that subject and stage. Tap All, or add one of your own.'
      : 'Nothing matches that subject and stage. Tap All to see everything.';
    return `<div class="me-card tc-step" id="tcAssign">
      <h2><span class="tc-n">1</span> Who is it for?</h2>
      <div class="tc-chips" id="tcWho">${C.map((c, i) => chip('data-tccls', i, h(c.n) + ' (' + c.codes.length + ')', T.cls === i)).join('')}${C.length > 1 ? chip('data-tccls', 'all', 'Everyone (' + new Set([].concat(...C.map(c => c.codes))).size + ')', T.cls === 'all') : ''}${chip('data-tccls', 'one', 'One child', T.cls === 'one')}<button type="button" class="btn small soft" data-tcview="classes">${C.length ? 'Change my classes' : 'Add a class'}</button></div>
      ${T.cls === 'one' ? `<div class="bw-row"><label><span>Fab code</span><input type="text" id="tcOne" value="${h(T.one)}" placeholder="otter-482" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="20"></label></div>` : ''}
      ${T.cls === 'all' ? '<p class="hint">For something the whole school is doing, such as Children in Need, Anti-Bullying Week, National Coding Week or Make More FAB: choose the task, then type the theme under “Half term or theme” and it shows as a tag on every child’s card.</p>' : ''}
      <h2><span class="tc-n">2</span> What kind of task?</h2>
      <div class="tc-chips" id="tcKinds">${KINDS.map(k => chip('data-tckind', k.k, ic(k.ic, k.e) + ' ' + k.n, T.kind === k.k)).join('')}</div>
      ${K ? `<p class="hint tc-say">${h(K.say)}</p>` : ''}
      ${T.kind && T.kind !== 'c' && T.kind !== 'k' ? `<h2><span class="tc-n">3</span> Choose ${T.kind === 'b' ? 'the lesson' : T.kind === 'p' ? 'the flightpath' : T.kind === 't' ? 'the topic' : 'the activity'}</h2>
        ${filtered ? `<div class="tc-filter"><span>Subject</span><div class="tc-chips" id="tcSubs">${chip('data-tcsub', 'all', 'All', T.sub === 'all')}${SUBJECTS.map(s => chip('data-tcsub', s, s, T.sub === s)).join('')}</div></div>
        <div class="tc-filter"><span>Key stage</span><div class="tc-chips" id="tcStages">${chip('data-tcst', 'all', 'All', st === 'all')}${STAGES.map(s => chip('data-tcst', s.k, s.n, st === s.k)).join('')}</div></div>
        ${usual && st === usual && T.st === 'auto' ? `<p class="hint">${h(clsName())} usually work in ${stageName(usual)}, so that is shown first. For a child with gaps, tap another stage or All.</p>` : ''}` : ''}
        ${fold ? foldHead(fold, false) : ''}${cards ? `<div class="tc-picks" id="tcPicks">${cards}</div>` : `<p class="hint" id="tcNone">${none}</p>`}${dayCards}
        ${T.kind === 'b' ? (T.badd ? bookletFormHTML() : `<div class="st-row"><button type="button" class="btn small soft" id="tcBadd">Add a lesson to my list</button>${p && p.own ? `<button type="button" class="btn small soft" id="tcBrm">${T.brm === Number(p.id) ? 'Tap again to take it off my list' : 'Take this lesson off my list'}</button>` : ''}</div>`) : ''}` : ''}
      ${ready ? `<h2><span class="tc-n">${T.kind === 'c' || T.kind === 'k' ? 3 : 4}</span> ${T.kind === 'k' ? 'Your words' : 'The details'}</h2>
        <div class="bw-row">
        ${po ? `<label><span>Start at</span><select id="tcStep"><option value="own" ${T.step === 'own' ? 'selected' : ''}>Each child’s own step</option>${po.s.steps.map((s, i) => `<option value="${i}" ${String(T.step) === String(i) ? 'selected' : ''}>${i + 1}. ${h(s.name)}${s.year ? ' (' + h(s.year) + ')' : ''}</option>`).join('')}</select></label>` : ''}
        ${T.kind === 't' && p ? `<label><span>Which piece? (optional)</span><select id="tcPiece"><option value="">The whole world: the child chooses</option>${piecesOf(p.id).map(x => `<option value="${h(x[0])}" ${T.piece === x[0] ? 'selected' : ''}>${h(x[1])}</option>`).join('')}</select></label>` : ''}
        ${T.kind === 'b' && p.lib && p.lib.app ? `<label><span>Start at</span><select id="tcStep"><option value="own" ${T.step === 'own' ? 'selected' : ''}>Where each child left off</option>${p.lib.pages.map((pg, i) => { const ses = (p.lib.sessions || []).find(x => x[1] === i + 1); return `<option value="${i}" ${String(T.step) === String(i) ? 'selected' : ''}>${ses ? h(ses[0]) + ': ' : ''}Page ${i + 1}: ${h(pg.t)}</option>`; }).join('')}</select></label>` : ''}
        ${T.kind === 'b' && !(p.lib && p.lib.app) ? `<label class="bw-note"><span>Which part? (a page, a section or one activity)</span><input type="text" id="tcPart" maxlength="${p.lib ? 60 : 38}" list="tcParts" value="${h(T.part)}" placeholder="${p.lib ? h(p.lib.parts[0]) : 'Pages 4 and 5: tens and ones'}"></label><datalist id="tcParts">${(p.lib ? p.lib.parts : []).map(x => `<option value="${h(x)}">`).join('')}</datalist>` : ''}
        ${T.kind === 't' || T.kind === 'a' || T.kind === 'c' || T.kind === 'k' ? `<label class="bw-note"><span>${T.kind === 'k' ? 'What the well done is for' : T.kind === 'c' ? 'The challenge, in your own words' : 'A challenge to go with it (optional)'}</span><input type="text" id="tcText" maxlength="60" value="${h(T.text)}" placeholder="${T.kind === 'k' ? 'Super effort with your times tables' : 'Find three facts about Victorian schools'}"></label>` : ''}
        ${T.kind !== 'k' ? `<label><span>Half term or theme (optional)</span><input type="text" id="tcLabel" maxlength="30" list="tcLabels" value="${h(T.label)}" placeholder="Autumn 1"></label>
        <label><span>Shows from</span><input type="date" id="tcDay" value="${h(T.day || today())}"></label>
        <label><span>Until (optional)</span><input type="date" id="tcEnd" value="${h(T.end || '')}"></label>
        <label class="tc-check"><input type="checkbox" id="tcGentle" ${T.gentle ? 'checked' : ''}> Gentle moves only (no jumping or floor moves). The link never says why</label>
        <label class="bw-note"><span>Note for the children (optional)</span><input type="text" id="tcNote" maxlength="80" value="${h(T.note)}"></label>` : ''}</div>
        <datalist id="tcLabels">${TERMS.concat(B() ? Object.keys(B().themes) : []).map(t => `<option value="${h(t)}">`).join('')}</datalist>
        ${ideas0 ? `<div class="tc-ideas0"><span>Ideas for ${h(T.label)}:</span>${ideas0.map((x, k) => `<button type="button" class="btn small soft" data-tcidea="${k}">${h(x[1])}</button>`).join('')}</div>` : ''}
        ${T.kind === 'b' && p.lib ? `<div class="tc-about"><p><b>${h(p.lib.t)}</b>${p.lib.time ? ' · ' + h(p.lib.time) : ''}. ${h(p.lib.about)}</p>${p.lib.care ? `<p><b>With care:</b> ${h(p.lib.care)}</p>` : ''}
          ${p.lib.app ? `<p>This lesson is built into the app. The child works through it in their own viewer; nothing is marked in front of them. You read their answers, the hinge letters and draft next steps under <b>Work</b>.</p><div class="st-row"><button type="button" class="btn small soft" id="tcLook">Look inside</button></div>`
            : '<p>This lesson is opened <b>on the board</b> from your own files. The app lists the part in the child’s My tasks and they tap “I did it”. Set one part at a time: a part a child can finish in one sitting.</p>'}</div>`
          : T.kind === 'b' ? '<p class="hint">Set one part of a lesson at a time: a part a child can finish in one sitting, with a place to stop. The app lists it in the child’s My tasks; you open the lesson itself on the board.</p>' : ''}` : ''}
      <div class="st-row"><button type="button" class="btn leaf" id="tcMake">Make the links</button>${T.links.length > 1 ? '<button type="button" class="btn small soft" id="tcCopyAll">Copy all links</button>' : ''}</div>
      <p class="learn-msg" id="tcMsg" aria-live="polite">${h(T.msg)}</p>
      ${T.links.length ? `<div class="cl-links">${T.links.map(x => `<div><b>${h(x.c)}</b><input readonly value="${h(x.l)}" aria-label="Link for ${h(x.c)}"><button type="button" class="btn small soft" data-tccopy="${h(x.c)}">Copy link</button></div>`).join('')}</div>` : ''}
      <p class="hint">You get one link per child. Paste each link into that child’s viewer and the task is <b>added</b> to their Today: nothing they already have is taken away. Your words travel inside the link, so please keep names and personal details out of them.</p></div>`;
  }

  /* ---------- view task progress ---------- */
  function logHTML(){
    const log = arr(ls.json(LK, []));
    return log.length ? `<div class="me-card" id="tcLog"><h2>${ic('target', '📌')} Set from this browser</h2><div style="overflow-x:auto"><table class="st-table tc-log"><thead><tr><th>When</th><th>Who for</th><th>What</th><th>Half term or theme</th><th>Children</th></tr></thead><tbody>${log.map(r => `<tr><td>${h(new Date(r.t).toLocaleDateString('en-GB', { day:'numeric', month:'short' }))}</td><td>${h(r.c)}</td><td>${h(r.w)}</td><td>${h(r.l || '–')}</td><td>${Number(r.n) || 0}</td></tr>`).join('')}</tbody></table></div>
      <p class="hint">This is a list of what you set, not of what was done. It is kept in this browser only.</p></div>` : '';
  }
  const whereHint = '<p class="hint"><b>Each child’s progress is saved in their own viewer.</b> To see a child’s progress, open the Teachers’ area on their viewer. Seeing every child on one page needs progress saved online under the Fab code, which is a decision for BMF (privacy notice and DPIA first).</p>';
  /* ---------- Work: each child's lessons with Comment, Score, Assess and Reward (1 Dec) ----------
     Score is the app's own marking. Assess (Working towards / Working at / Greater depth) is for the teacher only. A comment and a
     reward are shown to the child in their Burrow. All of it goes through FabStore, which moves online with the Azure store. */
  /* quick comments: kind, specific, and a next step (2 Dec) */
  const CBANK = ['Brilliant effort today: you kept going!', 'Lovely careful drawing and labels.', 'Great use of describing words.', 'You remembered your capital letters and full stops.', 'Super maths working: I could follow every step.',
    'I loved your ideas. Thank you for sharing them.', 'Next time, try adding a reason with “because”.', 'Next time, check your spellings with the word bank.', 'Next time, try a fronted adverbial with a comma after it.'];
  function workCSV(){
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', A = FabStore.ASSESS;
    return ['Fab code,Unit,Lesson,Handed in,Score,Assess,Comment,Rewards'].concat((T.wrows || []).map(r => [r.code, (FabBooklets.folderOf(r.b.id) || {}).n || '', r.b.short || r.b.t, r.done ? new Date(r.done).toISOString().slice(0, 10) : 'started',
      r.m.tried ? r.m.got + ' of ' + r.m.tried : '', A[r.f.assess] || '', r.f.comment, (r.f.rewards || []).join(' ')].map(q).join(','))).join('\r\n');
  }
  function workHTML(){
    if(!window.FabBooklets || !window.FabStore) return '';
    const C = classes(), cls = C[T.wc] || null, codes = cls ? cls.codes : knownCodes();
    const all0 = []; codes.forEach(code => FabBooklets.known(code).forEach(x => { const m = FabBooklets.mark(x.b, x.d.a), it = 'bk:' + x.b.id, f = FabStore.get(code, it);
      all0.push({ code, b:x.b, it, m, f, done:x.d.a.done, page:x.d.p || 0, fresh:!!x.d.a.done && !(f.looked >= x.d.a.done) }); }));
    const nNew = all0.filter(r => r.fresh).length, rows = T.wf === 'new' ? all0.filter(r => r.fresh) : all0;
    T.wrows = all0;
    const A = FabStore.ASSESS, key = r => h(r.code + '|' + r.it);
    return `<div class="me-card" id="tcWork"><h2>${ic('map', '🗂️')} Work</h2>
      <div class="tc-chips" id="tcWcls">${chip('data-tcwc', -1, 'All on this device', !cls)}${C.map((c, i) => chip('data-tcwc', i, '📁 ' + c.n, T.wc === i)).join('')}</div>
      <div class="tc-chips" id="tcWf">${chip('data-tcwf', 'new', '🆕 To look at (' + nNew + ')', T.wf === 'new')}${chip('data-tcwf', 'all', 'Everything (' + all0.length + ')', T.wf !== 'new')}
        ${all0.length ? `<button type="button" class="btn small soft" id="tcWcsv">⬇️ Download as a spreadsheet</button>` : ''}</div>
      ${rows.length ? `<div style="overflow-x:auto"><table class="st-table tc-work"><thead><tr><th>Fab code</th><th>Lesson</th><th>Comment <small>(the child sees it)</small></th><th>Score</th><th>Assess <small>(only you)</small></th><th>Reward <small>(the child sees it)</small></th></tr></thead><tbody>
        ${rows.map(r => `<tr data-tcwrow="${key(r)}" class="${r.fresh ? 'tc-fresh' : ''}"><td><b>${h(r.code)}</b>${r.fresh ? '<br><i class="tc-new">New</i>' : ''}<br><button type="button" class="btn small soft tc-look" data-tclook="${key(r)}">${r.fresh ? '✓ Looked at' : 'Mark as new'}</button></td><td>${h(r.b.short || r.b.t)}<br><small>${r.done ? 'Handed in ' + h(new Date(r.done).toLocaleDateString('en-GB', { day:'numeric', month:'short' })) : 'Started'}</small>
            <details class="tc-wlook"><summary>Look at the answers</summary>${FabBooklets.teacherHTML(r.code, r.b.id)}</details></td>
          <td><label class="sr-only" for="tcCm${h(r.code + r.b.id)}">Comment</label><textarea id="tcCm${h(r.code + r.b.id)}" class="tc-cm" data-tccm="${key(r)}" rows="2" maxlength="400" placeholder="A kind, specific comment">${h(r.f.comment)}</textarea>
            <select class="tc-cb" data-tccb="${key(r)}" aria-label="Add a comment from the bank"><option value="">＋ From the comment bank</option>${CBANK.map(c => `<option>${h(c)}</option>`).join('')}</select></td>
          <td>${r.m.tried ? r.m.got + ' of ' + r.m.tried : '–'}</td>
          <td><select class="tc-as" data-tcas="${key(r)}" aria-label="Assess"><option value="">–</option>${Object.keys(A).map(k => `<option value="${k}" ${r.f.assess === k ? 'selected' : ''}>${A[k]}</option>`).join('')}</select></td>
          <td><div class="tc-rw">${FabStore.REWARDS.map(e => `<button type="button" class="tc-rwb ${r.f.rewards.includes(e) ? 'on' : ''}" data-tcrw="${key(r)}|${e}" aria-pressed="${r.f.rewards.includes(e)}" aria-label="Reward ${e}">${e}</button>`).join('')}</div></td></tr>`).join('')}</tbody></table></div>`
        : `<p>${T.wf === 'new' && all0.length ? 'Nothing new to look at. Tap Everything to see all the work.' : cls ? 'No lessons from this class on this device yet.' : 'No lessons on this device yet.'}</p>`}
      <p class="hint">Comments and rewards are saved as you go and appear in the child’s Burrow under “From my teacher”. Assess is never shown to the child. Today this works on the device where the child did the lesson; with online saving it will work from your own computer.</p></div>`;
  }
  function progressHTML(){
    if(!B()) return '';
    const L = knownCodes().map(look);
    const row = r => `<tr><td><b>${h(r.code)}</b></td><td>${r.set ? r.done + ' of ' + r.set + ' done' : '–'}</td><td>${r.paths.length ? r.paths.map(p => `${h(p.t)}: step ${p.step}, ${p.sec} of ${p.n} secure`).join('<br>') : '–'}</td><td>${r.stars}</td><td>${r.checks}</td><td>${r.made}</td><td>${r.last ? h(new Date(r.last).toLocaleDateString('en-GB', { day:'numeric', month:'short' })) : '–'}</td></tr>
      ${r.tasks.length ? `<tr class="tc-earned"><td colspan="7"><ul class="tc-tasks">${r.tasks.map(t => `<li><span>${t.th ? `<i class="bw-theme">${h(t.th)}</i> ` : ''}${h(t.t)}</span><b class="tc-s ${t.s === 'Done' ? 'done' : t.s === 'Started' ? 'go' : ''}">${t.s === 'Done' ? ic('star', '⭐') + ' ' : ''}${t.s}</b></li>`).join('')}</ul></td></tr>` : ''}`;
    return `${workHTML()}<div class="me-card" id="tcProgress"><h2>${ic('map', '🗺️')} Set tasks and practice on this device</h2>
      ${L.length ? `<div style="overflow-x:auto"><table class="st-table"><thead><tr><th>Fab code</th><th>Set tasks</th><th>Flightpaths</th><th>Berries</th><th>Checkpoints</th><th>Things made</th><th>Last seen</th></tr></thead><tbody>${L.map(row).join('')}</tbody></table></div>
        <div class="st-row"><button type="button" class="btn small soft" data-tcview="print">Print achievements</button></div>`
        : '<p>No child has used this browser yet.</p>'}
      ${whereHint}</div>${aflHTML(L)}${logHTML()}`;
  }

  /* booklets a child has worked on in the app: the teacher's reading of them (assessment for learning) */
  function aflHTML(L){
    let out = ''; try{ L.forEach(r => FabBooklets.known(r.code).forEach(x => { out += FabBooklets.teacherHTML(r.code, x.b.id); })); }catch(e){}
    return out ? `<div class="me-card" id="tcAfl"><h2>${ic('books', '📚')} Lessons: what the answers tell you</h2>${out}</div>` : '';
  }

  /* ---------- print achievements ---------- */
  function printHTML(){
    if(!B()) return '';
    const L = knownCodes().map(look); if(L.length === 1 && !T.open) T.open = L[0].code;
    return `<div class="me-card" id="tcPrint"><h2>${ic('star', '🏅')} Achievements on this device</h2>
      ${L.length ? L.map(r => `<div class="tc-kid ${T.open === r.code ? 'on' : ''}"><div class="tc-kidtop"><b>${h(r.code)}</b><span>${r.earned.length === 1 ? '1 thing earned' : r.earned.length + ' things earned'} · ${r.stars} ${r.stars === 1 ? 'berry' : 'berries'}</span>
          <button type="button" class="btn small ${T.open === r.code ? 'amber' : 'leaf'}" data-tcopen="${h(r.code)}">${T.open === r.code ? 'Close' : 'Celebrate'}</button></div>
        ${T.open === r.code ? `${r.earned.length ? `<ul class="tc-earnlist">${r.earned.map((e, i) => `<li><span>${ic('star', '⭐')} ${h(e.t)} <small>${h(e.s)}</small></span><button type="button" class="btn small soft" data-tccert="${h(r.code)}:${i}">Certificate</button></li>`).join('')}</ul>` : '<p class="hint">Nothing earned on this device yet. You can still make a certificate in your own words.</p>'}
          <div class="bw-row"><label class="bw-note"><span>A certificate in your own words: “for…”</span><input type="text" id="tcOwn" maxlength="60" value="${h(T.own)}" placeholder="super effort in every session this half term"></label><button type="button" class="btn small leaf" data-tcowncert="${h(r.code)}">Certificate</button></div>` : ''}</div>`).join('')
        : '<p>No child has used this browser yet.</p>'}
      <p class="hint">A certificate opens ready to print or save as a PDF. The child’s name is typed on the certificate or written by hand, and is never saved.</p>
      ${whereHint}</div>`;
  }

  /* ---------- round 68 (update 18): a catch-up note from the day's plan, to sit beside the session recording ---------- */
  function bookOf(d){ return (d.main || '').indexOf('b:') === 0 ? libAll().find(z => z.id === d.main.slice(2)) : null; }
  function sesNum(d, b){ const m = /session\s*(\d+)/i.exec(d.mt || ''); if(m) return Number(m[1]); if(b && Array.isArray(b.sessions) && b.sessions.length === 1){ const n = Number(String(b.sessions[0][0]).replace(/\D/g, '')); return n || 0; } return 0; }
  function catchText(cn, d, day){
    const b = bookOf(d), n = sesNum(d, b), cu = b && Array.isArray(b.catchup) && n ? b.catchup[n - 1] : null, m = mainName(d), pr = pracName(d), L = [];
    L.push('Catch-up note: ' + DAYS[new Date(day + 'T12:00:00').getDay() - 1] + ' ' + niceDay(day));
    if(cu){ L.push('', cu[0], 'What we did: ' + cu[1], 'To catch up: ' + cu[2]); }
    const did = [d.c1 || d.c2 ? 'The plan was to start with Today’s Hello, the energy check and a game (' + [d.c1, d.c2].filter(Boolean).join(' or ') + ').' : 'The plan was to start with Today’s Hello, the energy check and a game.'];
    if(d.teach) did.push('On the carpet: ' + d.teach + (/[.!?]$/.test(d.teach) ? '' : '.'));
    if(m) did.push('The main task: ' + m.replace(/^Lesson: /, '') + '. It is in your week link, under My tasks.');
    if(pr) did.push('Practice: ' + pr + '.');
    if(d.fin) did.push('If you finish: ' + d.fin + (/[.!?]$/.test(d.fin) ? '' : '.'));
    L.push('', 'In the session'); did.forEach(x => L.push('• ' + x));
    L.push('', (cu ? 'The recording is kept for 90 days.' : 'Watch the recording if you can: it is kept for 90 days.') + ' Do as much as feels right today. You can stop after any page, and your place is kept.');
    if(d.low) L.push('A shorter way in: ' + d.low + (/[.!?]$/.test(d.low) ? '' : '.'));
    return L.join('\n');
  }
  function catchHTML(x, d, day){
    const t = catchText(x.c.n, d, day), id = 'ttCatch' + x.k;
    return `<div class="tt-catch"><div class="bk-printme" id="${id}"><pre class="tt-note">${h(t)}</pre></div>
      <div class="st-row"><button type="button" class="btn small leaf" data-bkcopy="${h(t)}">Copy the note</button><button type="button" class="btn small soft" data-bkprint="${id}">🖨️ Print it</button></div>
      <p class="hint">A draft made from your plan: read it before it goes beside the recording. It names no child.</p></div>`;
  }
  /* ---------- round 68 (update 19): a short note for the child's own school, from the week's plan ---------- */
  function schoolText(c, p, wk){
    const st = usualStage(c.n), B0 = p.days.map(bookOf).filter(Boolean), f = B0.map(b => FabBooklets.folderOf ? FabBooklets.folderOf(b.id) : null).find(z => z && z.school);
    const base = (B0.find(b => b.school) || {}).school || (f && f.school) || '', L = [];
    L.push('Week beginning Monday ' + niceDay(wk) + ': BeMoreFab Primary Virtual School, ' + (stageName(st) || 'primary') + ' group');
    L.push('', base || ('This week our ' + (stageName(st) || 'primary') + ' group' + (p.unit ? ' is working on ' + p.unit : ' is carrying on with its learning') + '.'));
    const rows = p.days.map((d, i) => { const m = mainName(d).replace(/^Lesson: /, ''), pr = pracName(d).replace(/, each child’s own step$/, ''); return m || pr ? DAYS[i] + ': ' + [m, pr ? 'practice: ' + pr : ''].filter(Boolean).join('; ') : ''; }).filter(Boolean);
    if(rows.length){ L.push('', 'Planned this week:'); rows.forEach(r => L.push('• ' + r)); }
    L.push('', 'Sessions are live and online, taught by qualified primary teachers, and follow the National Curriculum for England. Each session starts with wellbeing and confidence, and children work at their own pace.');
    return L.join('\n');
  }
  function schoolHTML(c, p, wk){
    const t = schoolText(c, p, wk);
    return `<details class="tp-unit tp-school" id="tpSchool" ${T.sopen ? 'open' : ''}><summary>A note for the child’s own school</summary>
      <pre class="tt-note" id="tpSchoolTxt">${h(t)}</pre>
      <div class="st-row"><button type="button" class="btn small leaf" data-bkcopy="${h(t)}">Copy the note</button></div>
      <p class="hint">A draft made from this week’s plan. It names no child and no class: add your own cover note when you send it, and check it first.</p></details>`;
  }
  /* ---------- suggest a resource: the ideas bank ---------- */
  const IDEA_KINDS = ['A lesson', 'A flightpath', 'A topic world', 'A game or activity', 'Something else'];
  const cell = v => { v = String(v == null ? '' : v); if(/^[=+\-@]/.test(v)) v = '\'' + v; return v; };
  function ideaRows(){ return [['When', 'What would help', 'Kind', 'Subject', 'Key stage', 'Why or when']].concat(ideas().map(x => [new Date(x.t).toLocaleDateString('en-GB'), x.w, x.k, x.sub, x.st, x.y].map(cell))); }
  function ideasMail(){
    const I = ideas().slice(0, 12), body = ['Ideas bank from the Fab App', ''].concat(I.map((x, i) => `${i + 1}. ${x.w}\n   ${[x.k, x.sub, x.st].filter(Boolean).join(' · ')}${x.y ? '\n   Why or when: ' + x.y : ''}`)).join('\n');
    return 'mailto:' + IDEAS_TO + '?subject=' + encodeURIComponent('Fab App ideas bank: ' + I.length + (I.length === 1 ? ' idea' : ' ideas')) + '&body=' + encodeURIComponent(body);
  }
  /* round 68: the Suggest page also holds Drafts to check and Listen (checks.js) */
  function suggestPage(){ const C = window.FabChecks; if(!C) return suggestHTML(); const t = C.tab(); return C.tabsHTML() + (t === 'drafts' ? C.draftsHTML() : t === 'listen' ? C.listenHTML() : suggestHTML()); }
  function suggestHTML(){
    const I = ideas(), sel = (id, cur, opts, any) => `<select id="${id}">${any ? `<option value="">${any}</option>` : ''}${opts.map(o => `<option ${cur === o ? 'selected' : ''}>${h(o)}</option>`).join('')}</select>`;
    return `<div class="me-card" id="tcSuggest"><h2>${ic('pencil', '💡')} Suggest a resource</h2>
      <p>What would help your children? A lesson, a flightpath, a topic, a game: anything. It takes a minute, and every idea goes into the ideas bank for the team to look at together.</p>
      <div class="bw-row"><label class="bw-note"><span>What would help?</span><textarea id="tcIw" rows="3" maxlength="200" placeholder="A Year 1 place value lesson with tens frames and a short low-energy version">${h(T.iw)}</textarea></label>
        <label><span>Kind</span>${sel('tcIk', T.ik, IDEA_KINDS)}</label>
        <label><span>Subject</span>${sel('tcIsub', T.isub, SUBJECTS.concat(['Wellbeing', 'Computing', 'Art and music']), 'Any subject')}</label>
        <label><span>Key stage</span>${sel('tcIst', T.ist, STAGES.map(s => s.n), 'Any stage')}</label>
        <label class="bw-note"><span>Why, or when would you use it? (optional)</span><input type="text" id="tcIy" maxlength="200" value="${h(T.iy)}" placeholder="For children coming back after a long gap in maths"></label></div>
      <div class="st-row"><button type="button" class="btn leaf" id="tcIsave">Add to the ideas bank</button></div>
      <p class="learn-msg" id="tcImsg" aria-live="polite">${h(T.imsg)}</p>
      <p class="hint"><b>Please describe the need, never a child.</b> No names, initials, schools, health or treatment details.</p></div>
      <div class="me-card" id="tcBank"><h2>${ic('books', '📚')} The ideas bank on this browser (${I.length})</h2>
      ${I.length ? `<ul class="tc-ideas">${I.map((x, i) => `<li><span><b>${h(x.w)}</b><small>${h([x.k, x.sub, x.st].filter(Boolean).join(' · '))}${x.y ? ' · ' + h(x.y) : ''}</small></span><button type="button" class="btn small soft" data-tcirm="${i}">${T.irm === i ? 'Tap again to remove' : 'Remove'}</button></li>`).join('')}</ul>
        <div class="st-row">${IDEAS_FORM ? `<a class="btn small leaf" id="tcIform" href="${h(IDEAS_FORM)}" target="_blank" rel="noopener">Open the ideas form</a>` : ''}<a class="btn small leaf" id="tcImail" href="${h(ideasMail())}">Email the ideas bank</a><button type="button" class="btn small soft" id="tcIcsv">Download as a spreadsheet</button><button type="button" class="btn small soft" id="tcIcopy">Copy for a spreadsheet</button><button type="button" class="btn small soft" id="tcIclear">${T.iclear ? 'Tap again to empty the bank' : 'Empty the bank after sending'}</button></div>`
        : '<p class="hint">No ideas yet. The first one is the hardest.</p>'}
      <p class="hint">For now the bank is kept in this browser until you send it: “Email the ideas bank” opens a draft to ${h(IDEAS_TO)} in your own email, and you press send. A bank that collects every teacher’s ideas and emails a spreadsheet each week or month needs a short online form set up by someone with a BMF account. The steps are in the handover.</p></div>`;
  }

  /* ---------- marks are never put in front of a child (stress test, 28 Nov): in Pencil the Teachers' area is opened inside the child's own
     viewer, so the marks pages wait behind a deliberate second tap. The choice lasts until the page is reloaded. ---------- */
  function coverHTML(){
    return `<div class="me-card tc-cover" id="tcCover"><h2>${ic('compass', '🧭')} This page shows marks</h2>
      <p>Marks, bands and next steps are for you, not the child. Before you open them, check the child cannot see this screen.</p>
      <ul><li>In Pencil Spaces, the Teachers’ area opens inside the child’s own viewer, so the child may be looking at it. Read the marks after the session, or with the viewer hidden from the class.</li><li>Never share your screen while this page is open.</li></ul>
      <div class="st-row"><button type="button" class="btn leaf" id="tcSeeMarks">The child can’t see this: show the marks</button><button type="button" class="btn soft" data-tcgo="home">Not now</button></div></div>`;
  }
  /* ---------- the page ---------- */
  function render(){
    const box = document.getElementById('teachBody'); if(!box) return;
    if(!TITLES[T.view]) T.view = 'home';
    const ttl = document.querySelector('#screen-teach .screen-title'); if(ttl) ttl.textContent = TITLES[T.view];
    const bk = document.querySelector('#screen-teach .btn-back'); if(bk) bk.textContent = T.view === 'home' ? '← Back' : '← Teachers’ area';
    box.dataset.view = T.view;
    box.innerHTML = T.view === 'gather' ? (window.FabSend ? FabSend.gatherHTML() : '') : T.view === 'tourney' ? (window.FabTourney ? FabTourney.html() : '') : (T.view === 'profile' || T.view === 'progress') && !T.seeMarks ? coverHTML() : T.view === 'plan' ? planHTML() : T.view === 'today' ? todayHTML() : T.view === 'assign' ? assignHTML() : T.view === 'tasks' ? tasksHTML() : T.view === 'library' ? libraryHTML() : T.view === 'profile' ? profileHTML() : T.view === 'progress' ? progressHTML() : T.view === 'print' ? printHTML() : T.view === 'suggest' ? suggestPage() : T.view === 'classes' ? classesHTML() : homeHTML();
    wire(box);
  }
  function go(v){ if(window.FabChecks){ FabChecks.stop(); if(v !== 'suggest') FabChecks.setTab('idea'); } T.view = TITLES[v] ? v : 'home'; T.lmsg = []; T.lok = ''; T.lrm = ''; if(v === 'library' && T.st === 'auto') T.st = 'all'; T.rm = -1; T.irm = -1; T.iclear = 0; T.brm = -1; if(v !== 'classes'){ T.edit = null; T.emsg = ''; } render(); try{ window.scrollTo(0, 0); }catch(e){} }
  /* for tests and for links from other pages: FabTeach.choose('p:christmas-flightpath'), 'a:explore:victorian', 'a:studio', 'b:0', 'c', 'k' */
  function choose(v){
    v = String(v || ''); let k = v.slice(0, 1), id = v.slice(2);
    if(k === 'a' && id.indexOf('explore:') === 0){ k = 't'; id = id.slice(8); }
    T.view = 'assign'; T.kind = KINDS.some(x => x.k === k) ? k : ''; T.sub = 'all'; T.st = 'all'; T.pick = id; T.step = 'own'; T.piece = ''; T.text = ''; T.part = ''; T.links = []; T.msg = ''; render();
  }
  function wire(box){
    if(T.view === 'tourney' && window.FabTourney){ FabTourney.wire(box, render); }
    if(T.view === 'gather' && window.FabSend){ FabSend.gatherWire(box, render); }
    if(T.view === 'suggest' && window.FabChecks){ FabChecks.wire(box, render); }
    const $ = s => box.querySelector(s), on = (s, ev, f) => { const el = $(s); if(el) el.addEventListener(ev, f); };
    const all = (s, f) => box.querySelectorAll(s).forEach(el => el.addEventListener('click', () => f(el)));
    /* Work: comment, assess and reward go through FabStore */
    const kc = v => { const i = String(v).indexOf('|'); return [v.slice(0, i), v.slice(i + 1)]; };
    box.querySelectorAll('[data-tccm]').forEach(el => el.addEventListener('change', () => { const [c, it] = kc(el.dataset.tccm); FabStore.set(c, it, { comment:el.value }); snd('tick'); }));
    box.querySelectorAll('[data-tcas]').forEach(el => el.addEventListener('change', () => { const [c, it] = kc(el.dataset.tcas); FabStore.set(c, it, { assess:el.value }); snd('tick'); }));
    all('[data-tcrw]', b => { const v = b.dataset.tcrw, e = v.slice(v.lastIndexOf('|') + 1), [c, it] = kc(v.slice(0, v.lastIndexOf('|'))), f = FabStore.get(c, it);
      FabStore.set(c, it, { rewards:f.rewards.includes(e) ? f.rewards.filter(x => x !== e) : f.rewards.concat(e) }); snd('ding'); render(); });
    all('[data-tcwc]', b => { T.wc = Number(b.dataset.tcwc); snd('tick'); render(); });
    all('[data-tpday]', b => { const [id, i] = b.dataset.tpday.split('|'), c = classes()[T.pc], wk = week(); if(!c) return; const p = planOf(c.n, wk), d = p.days[Number(i)]; if(!d) return;
      d.main = 'a:day:' + id; d.mt = ''; savePlan(c.n, wk, p); snd('ding'); render(); });
    all('[data-tcwf]', b => { T.wf = b.dataset.tcwf; snd('tick'); render(); });
    all('[data-tclook]', b => { const [c, it] = kc(b.dataset.tclook), f = FabStore.get(c, it), d = (T.wrows || []).find(r => r.code === c && r.it === it); FabStore.set(c, it, { looked:!(d && d.fresh) ? false : true }); snd('tick'); render(); });
    box.querySelectorAll('[data-tccb]').forEach(el => el.addEventListener('change', () => { if(!el.value) return; const [c, it] = kc(el.dataset.tccb), ta = el.parentNode.querySelector('textarea');
      const v = ((ta ? ta.value : '') + (ta && ta.value ? ' ' : '') + el.value).slice(0, 400); if(ta) ta.value = v; FabStore.set(c, it, { comment:v }); el.value = ''; snd('tick'); }));
    on('#tcWcsv', 'click', e => { const csv = workCSV(); try{ const a = document.createElement('a'); a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent('\ufeff' + csv); a.download = 'fab-work-' + today() + '.csv'; document.body.appendChild(a); a.click(); a.remove(); e.target.textContent = 'Downloaded ✓'; }
      catch(err){ try{ navigator.clipboard.writeText(csv); e.target.textContent = 'Copied: paste it into a spreadsheet'; }catch(er2){} } });
    all('[data-tcspell]', b => { const code = b.dataset.tcspell, r = FabBooklets.spellingLesson(code); if(!r.ok){ b.textContent = r.errors[0]; return; }
      T.cls = 'one'; T.one = code; snd('ding'); choose('b:L:' + r.id); try{ window.scrollTo(0, 0); }catch(e){} });
    all('[data-tcsnote]', b => { const t = FabBooklets.signsNote(FabBooklets.signs(b.dataset.tcsnote)); try{ navigator.clipboard.writeText(t); }catch(e){} b.textContent = 'Copied. Read it and add your own words before sending.'; snd('tick'); });
    on('#tcSeeMarks', 'click', () => { T.seeMarks = true; snd('tick'); render(); });
    all('[data-tcfold]', b => { const k = b.dataset.tcfold; if(T.view === 'library'){ T.lfold = k; T.lib = ''; } else { T.afold = k; T.pick = ''; } snd('tick'); render(); try{ const el = document.getElementById(k ? 'tcFold' : (T.view === 'library' ? 'tcLibrary' : 'tcPicks')); el && el.scrollIntoView({ block:'start' }); }catch(e){} });
    try{ FabBooklets.notesWire(box); }catch(e){}
    all('[data-bkpraise]', b => { const [cd, bk] = b.dataset.bkpraise.split('|'); T.cls = 'one'; T.one = cd; choose('k'); T.text = ('working so hard on ' + bk).slice(0, 60); render(); try{ window.scrollTo(0, 0); }catch(e){} });
    all('[data-ttc]', b => { const L = connectLog(), k = b.dataset.ttc; L[k] = L[k] ? 0 : 1; if(!L[k]) delete L[k]; try{ localStorage.setItem('fab-teach-connect', JSON.stringify(L)); }catch(e){} snd('tick'); render(); });
    on('#tpUfill6', 'click', () => { const C = classes(), c = C[T.pc]; if(!c) return; const U = unitList(), u = U.find(x => x.k === T.uk) || U[0]; if(!u) return;
      T.uskip = 0; const put = fillWeeks(c, u, 6); T.un = 0; T.uopen = true; T.links = []; T.plinks = []; T.pmsg = (put ? `Put ${put === 1 ? '1 session' : put + ' sessions'} into the next six weeks. Make each week’s links at the start of that week.` : T.uskip ? 'Nothing was changed.' : 'That was the last session of the unit.') + skipNote(); snd('tick'); render(); });
    on('#tpUk', 'change', e => { T.uk = e.target.value; T.un = 0; T.uopen = true; render(); });
    on('#tpUn', 'change', e => { T.un = Number(e.target.value) || 1; T.uopen = true; });
    all('[data-tpud]', b => { const k = Number(b.dataset.tpud), D = unitDays().slice(), at = D.indexOf(k); if(at >= 0) D.splice(at, 1); else D.push(k); T.ud = D.sort(); T.uopen = true; render(); });
    const skipNote = () => T.uskip ? ` ${T.uskip === 1 ? 'One day' : T.uskip + ' days'} already had a different main task, so ${T.uskip === 1 ? 'it was' : 'they were'} left as ${T.uskip === 1 ? 'it was' : 'they were'}. Change the day yourself if you want the unit there.` : '';
    on('#tpUfill', 'click', () => { const C = classes(), c = C[T.pc]; if(!c) return; const wk = week(), p = planOf(c.n, wk), U = unitList(), u = U.find(x => x.k === T.uk) || U[0]; if(!u) return;
      T.uskip = 0; const put = fillWeeks(c, u, 1); T.un = 0; T.uopen = false; T.links = []; T.plinks = []; T.pmsg = (put ? `Put ${put === 1 ? '1 session' : put + ' sessions'} into the week. Make the links again for the children.` : T.uskip ? 'Nothing was changed.' : 'That was the last session of the unit.') + skipNote(); snd('tick'); render(); });
    on('#tcGuideHide', 'click', () => { try{ localStorage.setItem('fab-teach-guide', 'hide'); }catch(e){} render(); });
    on('#tcGuideShow', 'click', () => { try{ localStorage.removeItem('fab-teach-guide'); }catch(e){} render(); });
    on('#tcMoveMake', 'click', () => { T.move = moveCode(); T.mmsg = ''; render(); });
    on('#tcMoveCopy', 'click', () => { const ok = () => { T.mmsg = 'Copied. Paste it into the Teachers’ area on the other computer.'; render(); }; try{ navigator.clipboard.writeText(T.move).then(ok, ok); }catch(e){ ok(); } });
    on('#tcMoveIn', 'click', () => { const el = $('#tcMoveTxt'); T.mmsg = moveIn(el ? el.value : ''); render(); });
    all('[data-tcgo]', b => go(b.dataset.tcgo));
    all('[data-tcplook]', b => { const p = B() && B().packById(b.dataset.tcplook); if(p && typeof learnOpen === 'function'){ snd('tick'); learnOpen(p); } });
    all('[data-tcpset]', b => { snd('tick'); choose('p:' + b.dataset.tcpset); try{ window.scrollTo(0, 0); }catch(e){} });
    const redraw = () => render(), stale = () => { T.links = []; };
    all('[data-tcview]', b => { snd('tick'); go(b.dataset.tcview); });
    /* assign a task */
    all('[data-tccls]', b => { const v = b.dataset.tccls; T.cls = v === 'one' || v === 'all' ? v : Number(v); T.st = 'auto'; T.pick = T.kind === 'b' || T.kind === 'p' || T.kind === 't' ? '' : T.pick; T.links = []; T.msg = ''; snd('tick'); redraw(); });
    on('#tcOne', 'input', e => { T.one = String(e.target.value || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 20); stale(); });
    all('[data-tckind]', b => { T.kind = b.dataset.tckind; T.pick = ''; T.piece = ''; T.afold = ''; T.step = 'own'; T.text = ''; T.part = ''; T.sub = 'all'; T.badd = false; T.brm = -1; T.links = []; T.msg = ''; snd('tick'); redraw(); });
    all('[data-tcsub]', b => { T.sub = b.dataset.tcsub; T.pick = ''; T.links = []; snd('tick'); redraw(); });
    all('[data-tcst]', b => { T.st = b.dataset.tcst; T.pick = ''; T.links = []; snd('tick'); redraw(); });
    all('[data-tcpick]', b => { T.pick = T.pick === b.dataset.tcpick ? '' : b.dataset.tcpick; T.step = 'own'; T.piece = ''; T.brm = -1; T.links = []; T.msg = ''; snd('tick'); redraw(); });
    on('#tcStep', 'change', e => { T.step = e.target.value; stale(); });
    on('#tcPiece', 'change', e => { T.piece = e.target.value; stale(); });
    on('#tcLook', 'click', () => { const p = picked(); if(p && p.lib) FabBooklets.open(p.lib.id, T.step === 'own' ? 1 : Number(T.step) + 1, { teach:true, back:'screen-teach' }); });
    on('#tcText', 'input', e => { T.text = e.target.value.slice(0, 60); stale(); });
    on('#tcPart', 'input', e => { T.part = e.target.value.slice(0, 60); stale(); });
    on('#tcLabel', 'input', e => { T.label = e.target.value.slice(0, 30); stale(); });
    on('#tcDay', 'change', e => { T.day = e.target.value; stale(); });
    on('#tcEnd', 'change', e => { T.end = e.target.value; stale(); });
    on('#tcGentle', 'change', e => { T.gentle = e.target.checked; stale(); });
    on('#tcNote', 'input', e => { T.note = e.target.value.slice(0, 80); stale(); });
    on('#tcMake', 'click', () => { const err = makeLinks(); if(err){ T.links = []; T.msg = err; snd('gentle'); } else { T.msg = (T.links.length === 1 ? '1 link is ready.' : T.links.length + ' links are ready, one per child.') + ' Each holds the task and your words, and nothing else.'; snd('ding'); } redraw(); });
    on('#tcCopyAll', 'click', e => { const t = T.links.map(x => x.c + '\t' + x.l).join('\n'); try{ navigator.clipboard.writeText(t); e.target.textContent = 'Copied ✓'; }catch(err){ e.target.textContent = 'Copy each link below'; } });
    all('[data-tccopy]', b => { const x = T.links.find(l => l.c === b.dataset.tccopy); if(!x) return; try{ navigator.clipboard.writeText(x.l); b.textContent = 'Copied ✓'; }catch(err){ const i = b.parentNode.querySelector('input'); if(i) i.select(); b.textContent = 'Press Ctrl+C'; } });
    all('[data-tcidea]', b => { const x = B().themes[T.label] && B().themes[T.label][Number(b.dataset.tcidea)]; if(!x) return; const ex = x[0].indexOf('explore:') === 0;
      T.kind = !x[0] ? 'c' : ex ? 't' : 'a'; T.pick = ex ? x[0].slice(8) : x[0]; T.text = x[1]; T.sub = 'all'; T.st = 'all'; T.links = []; T.msg = ''; snd('tick'); redraw(); });
    /* plan a week; today's session */
    all('[data-tpcls]', b => { T.pc = Number(b.dataset.tpcls); T.plinks = []; T.pmsg = ''; snd('tick'); redraw(); });
    all('[data-tpwk]', b => { T.pw = addDays(week(), Number(b.dataset.tpwk)); T.plinks = []; T.pmsg = ''; snd('tick'); redraw(); });
    const planBox = $('#tcPlan'); if(planBox){ const keep = e => { const el = e.target, f = el && el.dataset ? el.dataset.tp : ''; if(!f) return; const c = classes()[T.pc]; if(!c) return; const p = planOf(c.n, week());
      if(f === 'unit') p.unit = words(el.value, 30); else { const d = p.days[Number(el.dataset.day)]; if(d){ d[f] = f === 'main' || f === 'prac' ? el.value : String(el.value || '').replace(/[<>]/g, '').slice(0, 160);
        /* a new main task clears the old “Which part”, so a child never sees one task with another task’s part (fresh-eyes review, 9 Dec) */
        if(f === 'main' && e.type === 'change'){ d.mt = ''; const mi = $('#tpMt' + el.dataset.day); if(mi) mi.value = ''; } } }
      savePlan(c.n, week(), p); T.plinks = []; }; planBox.addEventListener('input', keep); planBox.addEventListener('change', keep); }
    on('#tpMake', 'click', () => { const c = classes()[T.pc], p = c ? planOf(c.n, week()) : null, E = p ? planEntries(p, week()) : { out:[], mine:[] };
      if(!c || !c.codes.length){ T.pmsg = 'This class has no Fab codes yet (My classes).'; T.plinks = []; snd('gentle'); redraw(); return; }
      if(!E.out.length){ T.pmsg = 'Nothing is planned for the children yet. Choose a main task or a flightpath for at least one day.'; T.plinks = []; snd('gentle'); redraw(); return; }
      if(E.mine.length > 1){ T.pmsg = 'One lesson you made yourself can travel in a week’s link. This week has ' + E.mine.length + ': set the others with Assign a task.'; T.plinks = []; snd('gentle'); redraw(); return; }
      const tail = E.mine.length ? FabBooklets.hashFor(E.mine[0]) : '';
      T.plinks = c.codes.map(code => ({ c:code, l:B().linkFor(code, [], [], { cls:true, merge:true, week:true, extras:E.out, little:usualStage(c.n) === 'eyfs' }) + tail }));
      const days = new Set(E.out.map(x => x.d)).size, log = arr(ls.json(LK, [])); log.unshift({ t:Date.now(), c:c.n, w:'Week plan: ' + days + (days === 1 ? ' day' : ' days') + (p.unit ? ', ' + p.unit : ''), l:p.unit, n:c.codes.length, d:week(), k:'week plan', sub:'' }); ls.set(LK, log.slice(0, 60));
      T.pmsg = (T.plinks.length === 1 ? '1 link is ready' : T.plinks.length + ' links are ready, one per child') + ', for ' + days + (days === 1 ? ' day' : ' days') + ' of work.'; snd('ding'); redraw(); });
    on('#tpCopyAll', 'click', e => { try{ navigator.clipboard.writeText(T.plinks.map(x => x.c + '\t' + x.l).join('\n')); e.target.textContent = 'Copied ✓'; }catch(err){ e.target.textContent = 'Copy each link below'; } });
    all('[data-tpcopy]', b => { const x = T.plinks.find(l => l.c === b.dataset.tpcopy); if(!x) return; try{ navigator.clipboard.writeText(x.l); b.textContent = 'Copied ✓'; }catch(err){ const i = b.parentNode.querySelector('input'); if(i) i.select(); b.textContent = 'Press Ctrl+C'; } });
    all('[data-ttday]', b => { T.td = Number(b.dataset.ttday); snd('tick'); redraw(); });
    all('[data-ttplan]', b => { T.pc = Number(b.dataset.ttplan); T.pw = ''; T.plinks = []; T.pmsg = ''; go('plan'); });
    all('[data-ttcatch]', b => { const k = Number(b.dataset.ttcatch); T.tcatch = T.tcatch === k ? -1 : k; snd('tick'); redraw(); });
    on('#tpSchool', 'toggle', e => { T.sopen = e.target.open; });
    if(window.FabBooklets && FabBooklets.notesWire) FabBooklets.notesWire(box);
    all('[data-ttlook]', b => FabBooklets.open(b.dataset.ttlook, 1, { teach:true, back:'screen-teach' }));
    /* set tasks, the library and profiles */
    all('[data-tctv]', b => { T.tv = b.dataset.tctv; snd('tick'); redraw(); });
    all('[data-tclib]', b => { T.lib = T.lib === b.dataset.tclib ? '' : b.dataset.tclib; T.lrm = ''; snd('tick'); redraw(); });
    on('#tcLibLook', 'click', () => FabBooklets.open(T.lib, 1, { teach:true, back:'screen-teach' }));
    on('#tcLibAssign', 'click', () => choose('b:L:' + T.lib));
    on('#tcLibUnitGo', 'click', () => { const i = $('#tcLibUnit'); if(!i) return; FabBooklets.setUnit(T.lib.replace(/^L:/, ''), i.value); const f = FabBooklets.folderOf(T.lib.replace(/^L:/, '')); T.lfold = f ? f.k : ''; snd('tick'); redraw(); });
    on('#tcLibRm', 'click', () => { if(T.lrm !== T.lib){ T.lrm = T.lib; redraw(); return; } FabBooklets.remove(T.lib); T.lib = ''; T.lrm = ''; snd('tick'); redraw(); });
    on('#tcBrief', 'click', e => { try{ navigator.clipboard.writeText(FabBooklets.brief); e.target.textContent = 'Copied ✓ Paste it into Claude'; }catch(err){ e.target.textContent = 'Copying is blocked here'; } });
    on('#tcLtext', 'input', e => { T.ltext = e.target.value; });
    on('#tcLfile', 'change', e => { const f = e.target.files && e.target.files[0]; if(!f) return; const r = new FileReader(); r.onload = () => { T.ltext = String(r.result || '').slice(0, 60000); T.lmsg = []; T.lok = ''; redraw(); }; r.readAsText(f); });
    on('#tcLadd', 'click', () => { T.lok = ''; let d = null; const raw = String(T.ltext || '').replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
      try{ d = JSON.parse(raw); }catch(err){ T.lmsg = [raw ? 'This is not a whole lesson file yet: it should start with { and end with }. Ask Claude for “the JSON only”.' : 'Paste the lesson first, or choose its file.']; snd('gentle'); redraw(); return; }
      if(Array.isArray(d) || (d && Array.isArray(d.lessons))){ const u = FabBooklets.addUnit(d); if(!u.ok){ T.lmsg = u.errors; snd('gentle'); redraw(); return; }
        T.lmsg = []; T.ltext = ''; T.lib = ''; T.sub = 'all'; T.st = 'all'; const f = FabBooklets.folderOf(u.ids[0]); T.lfold = f ? f.k : '';
        T.lok = u.ids.length + ' lessons are in your library' + (u.unit ? ', in the unit “' + u.unit + '”' : '') + '. Look inside each one, then set them.'; snd('ding'); redraw(); return; }
      const r = FabBooklets.add(d); if(!r.ok){ T.lmsg = r.errors; snd('gentle'); redraw(); return; }
      T.lmsg = []; T.ltext = ''; T.lib = r.id; T.sub = 'all'; T.st = 'all'; T.lok = '“' + r.def.t + '” is in your library. Look inside, then assign it.'; snd('ding'); redraw(); });
    all('[data-tcnext]', b => { const i = b.dataset.tcnext.indexOf('|'); T.cls = 'one'; T.one = b.dataset.tcnext.slice(0, i); choose(b.dataset.tcnext.slice(i + 1)); try{ window.scrollTo(0, 0); }catch(e){} });
    /* my booklets */
    on('#tcBadd', 'click', () => { T.badd = true; T.bt = ''; T.bmsg = ''; T.bsub = T.sub === 'all' ? '' : T.sub; T.bst = T.st === 'auto' || T.st === 'all' ? '' : T.st; snd('tick'); redraw(); const i = document.getElementById('tcBt'); if(i) i.focus(); });
    on('#tcBt', 'input', e => { T.bt = e.target.value.slice(0, 40); });
    on('#tcBsub', 'change', e => { T.bsub = e.target.value; });
    on('#tcBst', 'change', e => { T.bst = e.target.value; });
    on('#tcBcancel', 'click', () => { T.badd = false; T.bmsg = ''; redraw(); });
    on('#tcBsave', 'click', () => { const t = words(T.bt, 40), L = booklets();
      if(!t){ T.bmsg = 'Type the lesson’s title first.'; snd('gentle'); redraw(); return; }
      if(L.some(b => b.t.toLowerCase() === t.toLowerCase())){ T.bmsg = 'That lesson is already on your list.'; snd('gentle'); redraw(); return; }
      L.push({ t, sub:T.bsub || subjectIn(t), st:T.bst || stageIn(t) }); ls.set(BK, L.slice(-40)); T.badd = false; T.bmsg = ''; T.sub = 'all'; T.st = 'all'; T.pick = String(Math.min(L.length, 40) - 1); T.links = []; snd('ding'); redraw(); });
    on('#tcBrm', 'click', () => { const i = Number(T.pick); if(T.brm !== i){ T.brm = i; redraw(); return; } const L = booklets(); L.splice(i, 1); ls.set(BK, L); T.brm = -1; T.pick = ''; T.links = []; snd('tick'); redraw(); });
    /* my classes */
    on('#tcNew', 'click', () => { T.edit = 'new'; T.en = ''; T.ec = ''; T.emsg = ''; snd('tick'); redraw(); });
    all('[data-tcedit]', b => { const i = Number(b.dataset.tcedit), c = classes()[i]; if(!c) return; T.edit = i; T.en = c.n; T.ec = c.codes.join('\n'); T.emsg = ''; snd('tick'); redraw(); });
    all('[data-tcrm]', b => { const i = Number(b.dataset.tcrm); if(T.rm !== i){ T.rm = i; redraw(); return; } const C = classes(); C.splice(i, 1); saveClasses(C); T.rm = -1; T.cls = 0; T.links = []; snd('tick'); redraw(); });
    on('#tcEn', 'input', e => { T.en = e.target.value.slice(0, 24); });
    on('#tcEc', 'input', e => { T.ec = e.target.value; });
    /* round 58: make Fab codes where they are needed, in the class form */
    on('#tcMakeCodes', 'click', () => { const n = typeof pupilMakeCodes === 'function' ? pupilMakeCodes(1) : []; if(!n.length) return; const have = (T.ec || '').trim(); T.ec = (have ? have + '\n' : '') + n.join('\n'); const ta = document.getElementById('tcEc'); if(ta) ta.value = T.ec; snd('tick'); });
    on('#tcCancel', 'click', () => { T.edit = null; T.emsg = ''; redraw(); });
    on('#tcSave', 'click', () => {
      const n = cleanName(T.en), list = parse(T.ec), good = list.filter(c => CODE_RE.test(c)), bad = list.filter(c => !CODE_RE.test(c));
      if(!n){ T.emsg = 'Give the class a name, such as Adventurers.'; snd('gentle'); redraw(); return; }
      if(bad.length){ T.emsg = 'Not a Fab code: ' + bad.join(', ') + '. Fab codes look like otter-482. Please never use a name.'; snd('gentle'); redraw(); return; }
      if(!good.length){ T.emsg = 'Add at least one Fab code.'; snd('gentle'); redraw(); return; }
      const C = classes(); if(T.edit === 'new'){ C.push({ n, codes:good.slice(0, 30) }); T.cls = C.length - 1; } else if(C[T.edit]) C[T.edit] = { n, codes:good.slice(0, 30) };
      saveClasses(C); T.edit = null; T.emsg = ''; T.links = []; T.st = 'auto'; snd('ding'); redraw(); });
    /* print achievements */
    all('[data-tcopen]', b => { T.open = T.open === b.dataset.tcopen ? ' ' : b.dataset.tcopen; T.own = ''; snd('tick'); redraw(); });
    all('[data-tccert]', b => { const [c, i] = b.dataset.tccert.split(':'); const e = look(c).earned[Number(i)]; if(e) showCert(c, e); });
    on('#tcOwn', 'input', e => { T.own = e.target.value.slice(0, 60); });
    all('[data-tcowncert]', b => { const t = words(T.own, 60); if(!t){ const i = $('#tcOwn'); if(i) i.focus(); snd('gentle'); return; } showCert(b.dataset.tcowncert, { did:'for', t, s:'' }); });
    /* suggest a resource */
    on('#tcIw', 'input', e => { T.iw = e.target.value.slice(0, 200); });
    on('#tcIk', 'change', e => { T.ik = e.target.value; });
    on('#tcIsub', 'change', e => { T.isub = e.target.value; });
    on('#tcIst', 'change', e => { T.ist = e.target.value; });
    on('#tcIy', 'input', e => { T.iy = e.target.value.slice(0, 200); });
    on('#tcIsave', 'click', () => { const w = words(T.iw, 200);
      if(!w){ T.imsg = 'Say what would help first, in a sentence or two.'; snd('gentle'); redraw(); const i = document.getElementById('tcIw'); if(i) i.focus(); return; }
      const I = ideas(); I.unshift({ t:Date.now(), w, k:T.ik, sub:T.isub, st:T.ist, y:words(T.iy, 200) }); ls.set(IK, I.slice(0, 50));
      T.iw = ''; T.iy = ''; T.imsg = 'Thank you. That is in the ideas bank.'; snd('ding'); redraw(); });
    all('[data-tcirm]', b => { const i = Number(b.dataset.tcirm); if(T.irm !== i){ T.irm = i; T.iclear = 0; redraw(); return; } const I = ideas(); I.splice(i, 1); ls.set(IK, I); T.irm = -1; snd('tick'); redraw(); });
    on('#tcIclear', 'click', () => { if(!T.iclear){ T.iclear = 1; T.irm = -1; redraw(); return; } ls.set(IK, []); T.iclear = 0; T.imsg = 'The ideas bank is empty again.'; snd('tick'); redraw(); });
    on('#tcIcopy', 'click', e => { const t = ideaRows().map(r => r.map(c => String(c).replace(/[\t\n]+/g, ' ')).join('\t')).join('\n'); try{ navigator.clipboard.writeText(t); e.target.textContent = 'Copied ✓ Paste into Excel'; }catch(err){ e.target.textContent = 'Copying is blocked here: use Download'; } });
    on('#tcIcsv', 'click', e => { try{ const csv = '﻿' + ideaRows().map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type:'text/csv' })); a.download = 'fab-app-ideas-bank-' + today() + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); e.target.textContent = 'Downloaded ✓'; }catch(err){ e.target.textContent = 'Downloading is blocked here: use Copy'; } });
    /* more */
    on('#tcStaff', 'click', () => { const bk = document.querySelector('#screen-staff .btn-back'); if(bk) bk.dataset.go = 'screen-teach'; showScreen('screen-staff'); });
    on('#tcPointer', 'click', () => { if(!window.FabSpot) return; FabSpot.show(!FabSpot.shown()); snd('ding'); redraw(); });
    on('#tcAll', 'click', () => { if(B()) B().openAll(); else showScreen('screen-learn'); });
    on('#tcMoveBoard', 'click', () => { window.fabWorldOpen = 'studioboard'; showScreen('screen-world'); window.fabWorldFrom = 'screen-teach'; });
  }

  /* ---------- the door on the landing page ---------- */
  let arm = 0;
  function open(){ T.view = 'home'; showScreen('screen-teach'); }
  function door(){
    const hub = document.getElementById('screen-hub'); if(!hub || document.getElementById('teachDoor')) return;
    const grid = hub.querySelector('.hub-grid'); if(!grid) return;
    grid.insertAdjacentHTML('afterend', `<p class="teach-door"><button type="button" class="btn small soft" id="teachDoor">${ic('door', '🚪')} <span>Teachers’ area</span></button></p>`);
    const b = document.getElementById('teachDoor'), lab = b.querySelector('span');
    b.addEventListener('click', () => { snd('tick');
      /* on a child's viewer: two taps, so a child does not land here by accident */
      if(me() && Date.now() - arm > 6000){ arm = Date.now(); lab.textContent = 'Teachers: tap again to open'; b.classList.add('amber'); setTimeout(() => { if(Date.now() - arm >= 6000){ lab.textContent = 'Teachers’ area'; b.classList.remove('amber'); } }, 6100); return; }
      arm = 0; lab.textContent = 'Teachers’ area'; b.classList.remove('amber'); open(); });
  }
  function build(){
    if(document.getElementById('screen-teach')) return;
    const hub = document.getElementById('screen-hub'); if(!hub) return;
    hub.parentNode.insertAdjacentHTML('beforeend', `<section id="screen-teach" class="screen" aria-label="Teachers’ area">
      <div class="screen-top"><button class="btn-back" data-go="screen-hub">← Back</button><h1 class="screen-title">Teachers’ area</h1></div>
      <div id="teachBody"></div></section>`);
    /* Back from a page inside the Teachers' area returns to its four cards, not to the app's landing page */
    document.querySelector('#screen-teach .btn-back').addEventListener('click', e => { if(T.view !== 'home'){ e.stopPropagation(); e.preventDefault(); snd('tick'); go('home'); } }, true);
    const st = document.createElement('style'); st.textContent = `
.teach-door{text-align:center;margin:14px 0 4px}
.teach-door .btn{display:inline-flex;align-items:center;gap:8px}.teach-door svg{width:1.3em;height:1.3em}
#screen-teach .me-card{text-align:left}#screen-teach .me-card h2{display:flex;align-items:center;gap:10px}#screen-teach .me-card h2 svg{width:1.4em;height:1.4em;flex:none}
.tc-top{text-align:center;margin:4px 0 12px}
.tc-home{grid-template-columns:repeat(3,minmax(0,1fr));max-width:980px;margin:0 auto;gap:14px}
@media (max-width:760px){.tc-home{grid-template-columns:1fr}}
.tc-sec{max-width:980px;margin:0 auto 16px}.tc-sech{font-size:1.2rem;margin:0 0 8px;text-align:left;color:#4A2A18;border-bottom:3px solid #2B1A12;padding-bottom:4px}
.tc-home .tc-tile{padding-top:16px;padding-bottom:16px}.tc-home .tc-tile h2{font-size:1.25rem}.tc-home .tc-tile p{font-size:.95rem}.tc-home .tc-tile .emoji{font-size:1.9rem}
.tp-special{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0;padding:10px 12px;background:#FFF4D6;border:3px solid #f1dfb8;border-radius:14px}.tp-sd{display:inline-flex;flex-wrap:wrap;gap:6px;align-items:center;background:#fff;border-radius:12px;padding:4px 8px}.tp-sd small{color:#6b5a4a}.tp-ok{font-weight:700;color:#2e6b1f}.tc-pathlist{list-style:none;margin:10px 0;padding:0;display:grid;gap:8px}.tc-pathlist li{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;background:#fff;border:3px solid #f1dfb8;border-radius:14px;padding:8px 12px}.tc-pathlist small{color:#6b5a4a}.tc-sech small{font-size:.75em;font-weight:600;color:#7a6550;margin-left:6px}
.tc-tasklist{list-style:none;margin:10px 0;padding:0;display:grid;gap:8px}.tc-tasklist li{background:#fff;border:3px solid #E3C9A0;border-radius:14px;padding:8px 14px}.tc-tasklist b{display:block;font-size:1.1rem}.tc-tasklist span{display:block}
.tc-tags i,.tc-ideas0 span{font-style:normal}.tc-tags i{display:inline-block;background:#CFE7F2;border:2px solid #2B1A12;border-radius:999px;padding:0 9px;margin:4px 6px 0 0;font-size:.85rem;font-weight:700}
.tc-ideas0{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}
.tp-week{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:12px 0 4px}.tp-slot{opacity:.8}
.tp-day{border:3px solid #E3C9A0;border-radius:16px;background:#fff;padding:10px 14px;margin:12px 0}.tp-day h3{margin:0 0 8px}.tp-day h3 small,.tt-card h2 small{font-weight:400;font-size:.75em;opacity:.8}
.tp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px}.tp-grid label{display:grid;gap:3px}.tp-grid label.wide{grid-column:1 / -1}.tp-grid span{font-weight:700;font-size:.92rem}
.tp-grid input,.tp-grid select{font:inherit;width:100%;box-sizing:border-box;border:2px solid #2B1A12;border-radius:10px;padding:6px 9px;background:#FFFDF6}
@media (max-width:700px){.tp-grid{grid-template-columns:1fr}}
.tt-table th{text-align:left;white-space:nowrap;vertical-align:top;width:13em}.tt-table td{text-align:left}
.tc-pages{margin:6px 0;padding-left:1.4em;columns:2}.tc-how{padding-left:1.3em;display:grid;gap:4px}.tc-file{cursor:pointer}.tc-paste{display:grid;gap:4px;margin:8px 0}.tc-paste textarea{width:100%;font:13px/1.4 ui-monospace,Menlo,Consolas,monospace;border:2px solid #2B1A12;border-radius:12px;padding:8px 10px;background:#fff;box-sizing:border-box}
.tc-fold{background:#FFF1CF}.tc-tag.fold{background:#F0B913;color:#2B1A12}.tc-foldhead{background:#FFFDF7;border:2.5px solid #E3C9A0;border-radius:16px;padding:10px 14px;margin:10px 0}.tc-foldhead h3{margin:6px 0}.tp-half td{font-size:.95rem}
.tt-note{white-space:pre-wrap;font:inherit;background:#FFFDF8;border:2px dashed #E3C9A0;border-radius:12px;padding:10px 12px;margin:8px 0}.tt-catch{margin-top:8px}
.tp-unit{background:#FFF6E6;border:2px dashed #E3C9A0;border-radius:14px;padding:8px 12px;margin:10px 0}.tp-unit summary{font-weight:700;cursor:pointer}
.tt-connect{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0}.tc-guide ol{margin:6px 0}.tc-move{margin:10px 0}.tc-move summary{font-weight:700;cursor:pointer}.tc-movecode{width:100%;box-sizing:border-box;font:12px/1.3 ui-monospace,Menlo,monospace;height:64px}
.tc-errs{background:#FFF1EC;border:2px solid #D8402B;border-radius:12px;padding:8px 12px 8px 28px;margin:8px 0}.tc-ptable td{vertical-align:middle}
.tc-tile .emoji svg,.tc-tile .emoji .fi{width:1.5em;height:1.5em}
.tc-foot{max-width:820px;margin:18px auto 0;background:transparent;border:0;box-shadow:none;padding:0}.tc-foot .st-row{justify-content:center}
.tc-foot .btn{display:inline-flex;align-items:center;gap:8px}.tc-foot .btn svg{width:1.2em;height:1.2em}
.tc-step h2{margin:18px 0 8px;font-size:1.25rem}.tc-step h2:first-child{margin-top:0}
.tc-n{display:inline-grid;place-items:center;width:1.7em;height:1.7em;flex:none;border-radius:50%;background:#FFD483;border:2.5px solid #2B1A12;font-size:.95em}
.tc-chips{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.tc-chip{display:inline-flex;align-items:center;gap:6px}.tc-chip svg{width:1.2em;height:1.2em}
.tc-chip[aria-pressed="true"]{box-shadow:0 0 0 3px #2B1A12}
.tc-filter{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:8px 0}.tc-filter > span{min-width:5.2em;font-weight:700}
.tc-say{margin:8px 0 0}
.tc-picks{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px;margin:12px 0}
.tc-pick{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;font:inherit;color:inherit;cursor:pointer;background:#fff;border:3px solid #E3C9A0;border-radius:16px;padding:12px 10px;min-height:112px}
.tc-pick:hover{border-color:#2B1A12}.tc-pick.on{border-color:#2B1A12;background:#DDF0CF;box-shadow:0 3px 0 #2B1A12}
.tc-pick b{font-weight:700;line-height:1.2}.tc-pick small{opacity:.8}
.tc-tag{font-style:normal;font-size:.8rem;font-weight:700;border:2px solid #2B1A12;border-radius:999px;padding:0 9px;background:#FFF6E6;margin-top:auto}.tc-tag.app{background:#CFE7F2}
.tc-about{background:#EAF3F1;border:2px dashed #2F5458;border-radius:14px;padding:8px 14px;margin:10px 0}.tc-about p{margin:6px 0}
.tc-pic{font-size:1.9rem;line-height:1}.tc-pic svg{width:44px;height:44px;display:block}
.tc-list{list-style:none;margin:8px 0;padding:0;display:grid;gap:8px}
.tc-list li{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;background:#FFF6E6;border:2px solid #E3C9A0;border-radius:14px;padding:8px 12px}
.tc-list li span{flex:1 1 240px;min-width:0;overflow-wrap:anywhere}
.tc-edit{align-items:end}.tc-edit textarea,#tcSuggest textarea{width:100%;min-height:84px;font:inherit;border:2px solid #2B1A12;border-radius:12px;padding:8px 10px;background:#fff;box-sizing:border-box}
.tc-bform{background:#FFF6E6;border:2px dashed #E3C9A0;border-radius:14px;padding:10px 12px;margin-top:8px}
.tc-earned td{background:#FFF6E6;text-align:left}
.tc-tasks,.tc-earnlist,.tc-ideas{list-style:none;margin:8px 0;padding:0;display:grid;gap:6px}
.tc-tasks li,.tc-earnlist li,.tc-ideas li{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px dashed #E3C9A0;padding:4px 0}
.tc-tasks li span,.tc-ideas li span{flex:1 1 260px;min-width:0;overflow-wrap:anywhere}
.tc-ideas small{display:block;opacity:.8}
.tc-tasks .bw-theme{font-style:normal;display:inline-block}
.tc-s{white-space:nowrap;border:2px solid #E3C9A0;border-radius:999px;padding:1px 10px;background:#fff;font-weight:700}
.tc-s.done{background:#DDF0CF;border-color:#2B1A12}.tc-s.go{background:#FFD483;border-color:#2B1A12}
.tc-s svg,.tc-earnlist li svg{width:1.1em;height:1.1em;vertical-align:-.15em}.tc-earnlist small{opacity:.75;margin-left:6px}
.tc-kid{border:2px solid #E3C9A0;border-radius:14px;padding:8px 12px;margin:8px 0;background:#fff}.tc-kid.on{background:#FFF6E6}
.tc-work td:nth-child(2){min-width:11em}.tc-work td:last-child,.tc-work th:last-child{min-width:196px}.tc-work td:nth-child(3){min-width:15em}.tc-fresh{background:#FFFBEA}.tc-new{font-style:normal;background:#E84432;color:#fff;border-radius:999px;padding:0 8px;font-size:.8rem}.tc-look{margin-top:6px;font-size:.8rem}.tc-cb{margin-top:4px;font:inherit;font-size:.85rem;max-width:100%}.tc-better{color:#2E6B2E;font-weight:700;font-size:.9rem}
.tc-printprof{display:none}.tc-asb{font-style:normal;font-weight:700;border-radius:8px;padding:1px 6px;margin-left:4px;font-size:.8rem;background:#eee}.tc-asb.wt{background:#FFE1CC}.tc-asb.wa{background:#DDF0CF}.tc-asb.gd{background:#CFE3FF}.tc-ugrid td{text-align:center}.tc-ugrid summary{cursor:pointer;font-weight:700;margin:6px 0}
@media print{.tc-printprof.bk-print-on{display:block!important}}
.tc-subh{margin:14px 0 6px;font-size:1.05rem}.tc-units>.tc-picks{margin-bottom:6px}.tc-work td{vertical-align:top}.tc-cm{width:100%;min-width:14em;font:inherit;border:2px solid #2B1A12;border-radius:10px;padding:6px}.tc-as{font:inherit;padding:4px;border-radius:8px}.tc-rw{display:flex;flex-wrap:wrap;gap:4px;max-width:200px}.tc-rwb{font-size:1.3rem;width:40px;height:40px;border:2px solid #ccc;border-radius:10px;background:#fff;cursor:pointer}.tc-rwb.on{border-color:#2B1A12;background:#FFD483}.tc-wlook summary{cursor:pointer;font-size:.9rem;margin-top:4px}.tc-signs h4{margin:8px 0 4px}.tc-slist{margin:0 0 6px;padding-left:1.2em}.tc-slist small{opacity:.7}
.tc-kidtop{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px}.tc-kidtop span{flex:1 1 200px}
#tcProgress .st-table td{vertical-align:top}
#tcBank a.btn{text-decoration:none;display:inline-block}`;
    document.head.appendChild(st);
    const base = window.showScreen;
    if(typeof base === 'function' && !base._tc){
      const w = function(id){ const r = base.apply(this, arguments); if(id === 'screen-teach'){ T.rm = -1; render(); } else if(id === 'screen-hub') door(); return r; };
      w._tc = true; window.showScreen = w;
    }
    /* the staff page's Back returns to wherever it was opened from */
    document.addEventListener('click', e => { if(e.target.closest('#staffLink')){ const bk = document.querySelector('#screen-staff .btn-back'); if(bk) bk.dataset.go = 'screen-learn'; } }, true);
    door();
  }
  window.FabTeach = { open, render, go, choose, classes, booklets, ideas, look, form:T, known:knownCodes, stages:STAGES };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
