/* ============ 🗄️ FabStore: the one place the teacher's side keeps its records ============
   1 Dec (Patrick): "tighten up the teacher side … and back end". Online saving will be Azure (UK region), with teachers signing in
   with BMF Microsoft accounts. Until then everything here is kept in this browser, exactly as before.
   Everything the teacher writes about a child's work goes through this file: a comment and a reward (the child sees these), and
   an assessment (Working towards / Working at / Greater depth: the teacher only, never the child). When the Azure store is ready,
   only this file changes: the screens stay the same.
   Records are keyed by Fab code (never a name) and by the item the child did, e.g. "bk:castle-defend". */
(function(){
  'use strict';
  const KEY = 'fab-store-feedback';
  const ASSESS = { wt:'Working towards', wa:'Working at', gd:'Greater depth' };
  const REWARDS = ['⭐', '🏅', '🌈', '🦊', '💡', '❤️', '🎉', '👏'];
  const CODE = /^[a-z]{2,12}-\d{3}$/;
  const read = () => { try{ const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }catch(e){ return {}; } };
  const write = v => { try{ localStorage.setItem(KEY, JSON.stringify(v)); }catch(e){} };
  const clean = (s, n) => String(s == null ? '' : s).replace(/[<>]/g, '').trim().slice(0, n);
  /* one record: { comment, rewards:[…], assess:'wt'|'wa'|'gd'|'', t, seen } */
  function get(code, item){ const D = read(); return Object.assign({ comment:'', rewards:[], assess:'', t:0, seen:0, looked:0 }, D[code] && D[code][item] || {}); }
  function set(code, item, patch){
    if(!CODE.test(code) || !item) return null; const D = read(), r = get(code, item);
    if(patch.comment != null) r.comment = clean(patch.comment, 400);
    if(patch.rewards != null) r.rewards = [].concat(patch.rewards).filter(x => REWARDS.includes(x)).slice(0, 6);
    if(patch.assess != null) r.assess = ASSESS[patch.assess] ? patch.assess : '';
    if(patch.comment != null || patch.rewards != null) r.seen = 0;
    /* the teacher has looked at this work: any comment, assessment or reward counts, or the Looked at tick */
    if(patch.looked === false) r.looked = 0; else r.looked = Date.now();
    r.t = Date.now(); (D[code] = D[code] || {})[item] = r; write(D); return r;
  }
  /* what the child may see: comments and rewards only, never the assessment */
  function forChild(code){ const D = read()[code] || {}; return Object.keys(D).map(item => ({ item, comment:D[item].comment || '', rewards:D[item].rewards || [], t:D[item].t, seen:D[item].seen }))
      .filter(x => x.comment || x.rewards.length).sort((a, b) => b.t - a.t); }
  /* every record for one child, for the teacher (assessment included) */
  function list(code){ const D = read()[code] || {}; return Object.keys(D).map(item => Object.assign({ item }, D[item])); }
  function seen(code){ const D = read(); if(!D[code]) return; Object.keys(D[code]).forEach(k => { D[code][k].seen = Date.now(); }); write(D); }
  /* the shape of the data the Azure store will hold (for the online saving work; nothing here is sent anywhere yet) */
  const SCHEMA = {
    classes:'{ id, name, stage (eyfs|ks1|lks2|uks2), teacherGroup, codes:[Fab code] }',
    tasks:'{ id, setBy (staff account), for:{ class | codes:[…] }, item (bk:<lesson>[:page] | fp:<flightpath> | an activity), start, end, note }',
    work:'{ code, item, answers (the app’s own keys), marks:{ got, tried }, handedIn, drawings (Phase 2, if the DPIA allows) }',
    feedback:'{ code, item, comment (child sees), rewards (child sees), assess (teacher only: wt|wa|gd), by, t }',
    observations:'{ code, kind (spelling|punctuation|maths), what, example, count, firstSeen, lastSeen } (teacher only)'
  };
  /* round 58: a comment and rewards from the teacher's own computer arrive inside the child's next link. Newer wins; the assessment never travels. */
  function merge(code, item, r){
    if(!CODE.test(code) || !/^[A-Za-z0-9:_.-]{1,90}$/.test(String(item || ''))) return false;
    const t = Number(r && r.t) || 0, D = read(), cur = get(code, item); if(!t || cur.t >= t) return false;
    cur.comment = clean(r.comment, 400); cur.rewards = [].concat(r.rewards || []).filter(x => REWARDS.includes(x)).slice(0, 6); cur.t = t; cur.seen = 0;
    (D[code] = D[code] || {})[item] = cur; write(D); return true;
  }
  window.FabStore = { where:'device', get, set, list, forChild, seen, merge, ASSESS, REWARDS, SCHEMA };
})();
