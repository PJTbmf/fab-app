/* The Fab App progress store's API: every route, as plain functions that the tests call directly.
   A request is { method, route, params, query, body, headers }; a reply is { status, body }.
   Phase 1 data only (from the decision paper): classes, codes, set work, the child's answers and marks, the teacher's
   comments, rewards and assessments. No drawings, photos or feelings check-ins. */
'use strict';
const R = require('./rules');
const A = require('./auth');

const ok = body => ({ status:200, body });
const no = (status, msg) => ({ status, body:{ error:msg } });
const now = () => Date.now();
async function audit(store, who, what, target){ await store.put('audit', new Date().toISOString().slice(0, 7), now() + '-' + Math.random().toString(36).slice(2, 8), { who, what, target, t:now() }); }

/* remember the day a child last used the app, so old records can be deleted on time (at most one write a day) */
async function used(store, code){ const ch = await store.get('children', 'child', code); if(ch && (!ch.opened || now() - (Number(ch.used) || 0) > 864e5)){ ch.used = now(); if(!ch.opened) ch.opened = now(); await store.put('children', 'child', code, ch); } }

/* ------------------------------ the child's side ------------------------------ */
async function childMe(store, req){
  const c = await A.child(store, req.headers); if(!c) return no(401, 'This link is not recognised.');
  await used(store, c.code);
  const t = now(), tasks = (await store.list('tasks', 'class:' + c.classId)).concat(await store.list('tasks', 'code:' + c.code))
    .filter(x => (!x.start || x.start <= t + 864e5 * 14) && (!x.end || x.end >= t - 864e5 * 28))
    .map(x => ({ id:x.rk, item:x.item, start:x.start || 0, end:x.end || 0, note:x.note || '' }));
  /* comments and rewards only: the assessment never leaves the staff side */
  const feedback = (await store.list('feedback', c.code)).filter(f => f.comment || (f.rewards || []).length)
    .map(f => ({ item:f.rk, comment:f.comment || '', rewards:f.rewards || [], t:f.t, seen:f.seen || 0 }));
  const progress = await store.get('progress', c.code, 'main');
  /* round 79: the child's own answers come back, so a part-finished lesson carries on where it stopped on a new device */
  const work = (await store.list('work', c.code)).filter(w => w.answers && typeof w.answers === 'object').map(w => ({ item:w.rk, answers:w.answers, page:w.page || 0, edited:w.edited || w.t, t:w.t }));
  return ok({ code:c.code, tasks, feedback, work, progress:progress ? progress.data : null });
}
/* round 79: two devices, one lesson. A device says which copy it last had ("base"). If that is still the newest, its answers replace
   the old ones. If not, the two are joined: nothing filled in is lost, and where both have an answer the later one wins.
   Pictures are taken out: drawings are not saved online. */
const plain = v => v && typeof v === 'object' && !Array.isArray(v);
const noPics = a => { if(!plain(a)) return a; const o = {}; Object.keys(a).slice(0, 600).forEach(k => { if(!(typeof a[k] === 'string' && /^data:/i.test(a[k]))) o[k] = a[k]; }); return o; };
const empty = v => v == null || v === '';
function join(a, b){ const o = Object.assign({}, a); Object.keys(b).forEach(k => { if(!empty(b[k]) || empty(o[k])) o[k] = b[k]; }); return o; }
async function childWork(store, req){
  const c = await A.child(store, req.headers); if(!c) return no(401, 'This link is not recognised.');
  const item = String(req.params.item || ''); if(!R.ITEM.test(item)) return no(400, 'That piece of work has no proper name.');
  const b = req.body || {}; let mine = noPics(b.answers); if(R.bytes(mine) > R.LIMITS.answersBytes) return no(413, 'That is too much to save at once.');
  const old = await store.get('work', c.code, item) || {}, edited = Math.min(now(), Math.max(0, Number(b.edited) || now())); let joined = false;
  if(plain(old.answers) && plain(mine) && Number(b.base) !== old.t){
    const both = edited >= (old.edited || old.t || 0) ? join(old.answers, mine) : join(mine, old.answers);
    joined = JSON.stringify(both) !== JSON.stringify(mine); if(R.bytes(both) > R.LIMITS.answersBytes) return no(413, 'That is too much to save at once.'); mine = both;
  }
  let t = now(); if(old.t && t <= old.t) t = old.t + 1;
  const rec = { answers:mine == null ? old.answers || null : mine, page:Math.max(0, Math.min(99, Number(b.page != null ? b.page : old.page) || 0)), edited:Math.max(edited, old.edited || 0),
    marks:{ got:Math.max(0, Math.min(999, Number(b.marks && b.marks.got) || 0)), tried:Math.max(0, Math.min(999, Number(b.marks && b.marks.tried) || 0)) },
    handedIn:b.handedIn ? (old.handedIn || now()) : (old.handedIn || 0), t };
  await store.put('work', c.code, item, rec); return ok(Object.assign({ saved:true, handedIn:rec.handedIn, t:rec.t }, joined ? { answers:rec.answers } : {}));
}
async function childProgress(store, req){
  const c = await A.child(store, req.headers); if(!c) return no(401, 'This link is not recognised.');
  let data = (req.body || {}).data; if(data == null || typeof data !== 'object') return no(400, 'Nothing to save.');
  /* a flightpath this device doesn't have, or has an older copy of, is kept */
  const had = await store.get('progress', c.code, 'main'), was = had && had.data && had.data.fp;
  if(plain(was) && plain(data.fp)){ const fp = Object.assign({}, was); Object.keys(data.fp).forEach(k => { if(!was[k] || (Number(data.fp[k] && data.fp[k].saved) || 0) >= (Number(was[k].saved) || 0)) fp[k] = data.fp[k]; }); data = Object.assign({}, data, { fp }); }
  if(R.bytes(data) > R.LIMITS.progressBytes) return no(413, 'That is too much to save at once.');
  await store.put('progress', c.code, 'main', { data, t:now() }); return ok({ saved:true });
}
async function childSeen(store, req){
  const c = await A.child(store, req.headers); if(!c) return no(401, 'This link is not recognised.');
  for(const f of await store.list('feedback', c.code)){ f.seen = now(); await store.put('feedback', c.code, f.rk, f); }
  return ok({ seen:true });
}

/* ------------------------------ the staff side ------------------------------ */
function staffOnly(fn){ return async (store, req) => { const s = A.staff(req.headers); if(!s) return no(403, 'Please sign in with your BMF account.'); return fn(store, req, s); }; }
const adminOnly = fn => staffOnly(async (store, req, s) => s.admin ? fn(store, req, s) : no(403, 'Only an administrator can do this.'));

/* Own classes only. A class carries the emails of the teachers who work with it; an administrator ("fabadmin") sees them all.
   A code belongs to its class. A code with no class belongs to whoever made it. Every refusal reads the same, so nobody can
   use it to find out which codes exist, and it is written to the log. */
const mineClass = (s, cls) => !!cls && (s.admin || (cls.teachers || []).includes(s.who));
async function mineCode(store, s, code){
  if(s.admin) return true; const ch = await store.get('children', 'child', code); if(!ch) return false;
  return ch.classId ? mineClass(s, await store.get('classes', 'class', ch.classId)) : ch.by === s.who;
}
async function mineFor(store, s, pk){ const id = pk.slice(pk.indexOf(':') + 1); return pk.startsWith('class:') ? mineClass(s, await store.get('classes', 'class', id)) : mineCode(store, s, id); }
async function notYours(store, s, target){ await audit(store, s.who, 'refused: not their class', target); return no(403, 'That is not in one of your classes.'); }

const listClasses = staffOnly(async (store, req, s) => ok({ classes:(await store.list('classes', 'class')).filter(c => mineClass(s, c)).map(c => ({ id:c.rk, name:c.name, stage:c.stage, codes:c.codes || [], teachers:c.teachers || [] })) }));
const putClass = staffOnly(async (store, req, s) => {
  const id = String(req.params.id || ''); if(!R.CLASS_ID.test(id)) return no(400, 'A class id is lower-case letters, numbers and dashes.');
  const b = req.body || {}, had = await store.get('classes', 'class', id), old = had || {};
  if(had && !mineClass(s, had)) return notYours(store, s, id);
  /* whoever makes a class is its first teacher; the list can never be left empty */
  let teachers = had ? old.teachers || [] : [s.who];
  if(b.teachers != null){ teachers = R.staffList(b.teachers); if(!teachers.length) return no(400, 'A class needs at least one teacher with a BMF email address.'); }
  const rec = { name:R.clean(b.name != null ? b.name : old.name, R.LIMITS.className) || id, stage:R.STAGES.includes(b.stage) ? b.stage : (old.stage || ''), codes:old.codes || [], teachers, t:now() };
  await store.put('classes', 'class', id, rec); await audit(store, s.who, 'class saved', id); return ok({ id, name:rec.name, stage:rec.stage, codes:rec.codes, teachers });
});
/* make a code (or a new key for one): the key is shown once, to go into the child's link, and is never stored */
const makeCode = staffOnly(async (store, req, s) => {
  const code = String(req.params.code || '').toLowerCase(), classId = String((req.body || {}).classId || '');
  if(!R.codeOk(code)) return no(400, R.testOnly() ? 'Only test codes (starting with "test") can be used until the DPIA is signed off.' : 'A Fab code is a word, a dash and three numbers.');
  const cls = classId ? await store.get('classes', 'class', classId) : null; if(classId && !mineClass(s, cls)) return cls ? notYours(store, s, classId) : no(404, 'No class with that id.');
  const key = R.newKey(), old = await store.get('children', 'child', code);
  if(old && !(await mineCode(store, s, code))) return notYours(store, s, code);
  if(cls && !(cls.codes || []).includes(code)){ if((cls.codes || []).length >= R.LIMITS.codesPerClass) return no(409, 'That class is full.'); cls.codes = (cls.codes || []).concat(code); await store.put('classes', 'class', classId, cls); }
  /* moving to a new class takes the code out of the old one, so its old teacher no longer sees it */
  if(old && old.classId && classId && old.classId !== classId){ const was = await store.get('classes', 'class', old.classId); if(was){ was.codes = (was.codes || []).filter(x => x !== code); await store.put('classes', 'class', old.classId, was); } }
  await store.put('children', 'child', code, { keyHash:R.hash(key), classId:classId || (old && old.classId) || '', by:(old && old.by) || s.who, used:(old && old.used) || 0, opened:0, t:now() });   /* opened: when this link was first used */
  await audit(store, s.who, old ? 'new key for code' : 'code made', code); return ok({ code, key, classId:classId || (old && old.classId) || '' });
});
/* move a child to another class. Their link stays the same (making a new key would stop it working) */
const moveCode = staffOnly(async (store, req, s) => {
  const code = String(req.params.code || '').toLowerCase(), classId = String((req.body || {}).classId || ''); if(!R.codeOk(code)) return no(400, 'That is not a Fab code.');
  if(!(await mineCode(store, s, code))) return notYours(store, s, code);
  const ch = await store.get('children', 'child', code), cls = await store.get('classes', 'class', classId); if(!ch) return no(404, 'No child with that code.'); if(!cls) return no(404, 'No class with that id.');
  if(!mineClass(s, cls)) return notYours(store, s, classId); if(ch.classId === classId) return ok({ code, classId });
  if(!(cls.codes || []).includes(code)){ if((cls.codes || []).length >= R.LIMITS.codesPerClass) return no(409, 'That class is full.'); cls.codes = (cls.codes || []).concat(code); await store.put('classes', 'class', classId, cls); }
  const was = ch.classId ? await store.get('classes', 'class', ch.classId) : null; if(was){ was.codes = (was.codes || []).filter(x => x !== code); await store.put('classes', 'class', ch.classId, was); }
  ch.classId = classId; await store.put('children', 'child', code, ch); await audit(store, s.who, 'moved class', code + ' to ' + classId); return ok({ code, classId });
});
/* erase everything held for one code (a family's request, or the retention period ending) */
async function eraseAll(store, code){
  let n = 0;
  for(const t of ['work', 'progress', 'feedback']) for(const r of await store.list(t, code)){ await store.del(t, code, r.rk); n++; }
  for(const r of await store.list('tasks', 'code:' + code)){ await store.del('tasks', 'code:' + code, r.rk); n++; }
  const ch = await store.get('children', 'child', code);
  if(ch){ if(ch.classId){ const cls = await store.get('classes', 'class', ch.classId); if(cls){ cls.codes = (cls.codes || []).filter(x => x !== code); await store.put('classes', 'class', ch.classId, cls); } } await store.del('children', 'child', code); n++; }
  return n;
}
const eraseCode = adminOnly(async (store, req, s) => {
  const code = String(req.params.code || '').toLowerCase(); if(!R.codeOk(code)) return no(400, 'That is not a Fab code.');
  const n = await eraseAll(store, code); await audit(store, s.who, 'code erased', code); return ok({ erased:n });
});
/* one child's work with the teacher's own notes beside it. "full" adds the answers */
async function workOf(store, code, full){
  const fb = {}; (await store.list('feedback', code)).forEach(f => { fb[f.rk] = f; });
  return (await store.list('work', code)).map(w => Object.assign({ item:w.rk, marks:w.marks, page:w.page || 0, handedIn:w.handedIn, t:w.t }, full ? { answers:w.answers } : {},
    fb[w.rk] ? { comment:fb[w.rk].comment, rewards:fb[w.rk].rewards, assess:fb[w.rk].assess, looked:fb[w.rk].looked, seen:fb[w.rk].seen || 0 } : {}));
}
const kidInfo = ch => ({ used:(ch && ch.used) || 0, opened:(ch && ch.opened) || 0, linkMade:(ch && ch.t) || 0 });
const listWork = staffOnly(async (store, req, s) => {
  const code = String(req.query.code || '').toLowerCase(); if(!R.codeOk(code)) return no(400, 'Which Fab code?');
  if(!(await mineCode(store, s, code))) return notYours(store, s, code);
  const ch = await store.get('children', 'child', code), pr = await store.get('progress', code, 'main');
  return ok(Object.assign({ code, classId:(ch && ch.classId) || '', work:await workOf(store, code, true), progress:pr ? pr.data : null }, kidInfo(ch)));
});
/* a whole class on one page: when each child last used the app, whether their link has been opened, and where their work is */
const seeClass = staffOnly(async (store, req, s) => {
  const id = String(req.params.id || ''), cls = R.CLASS_ID.test(id) ? await store.get('classes', 'class', id) : null; if(!mineClass(s, cls)) return notYours(store, s, id.slice(0, 40));
  const kids = await Promise.all((cls.codes || []).map(async code => Object.assign({ code, work:await workOf(store, code, false) }, kidInfo(await store.get('children', 'child', code)))));
  return ok({ id, name:cls.name, stage:cls.stage, teachers:cls.teachers || [], kids });
});
const putFeedback = staffOnly(async (store, req, s) => {
  const code = String(req.params.code || '').toLowerCase(), item = String(req.params.item || '');
  if(!R.codeOk(code) || !R.ITEM.test(item)) return no(400, 'Which child and which piece of work?');
  if(!(await mineCode(store, s, code))) return notYours(store, s, code);
  const b = req.body || {}, r = Object.assign({ comment:'', rewards:[], assess:'', seen:0, looked:0 }, await store.get('feedback', code, item) || {});
  if(b.comment != null) r.comment = R.clean(b.comment, R.LIMITS.comment);
  if(b.rewards != null) r.rewards = [].concat(b.rewards).filter(x => R.REWARDS.includes(x)).slice(0, 6);
  if(b.assess != null) r.assess = R.ASSESS.includes(b.assess) ? b.assess : '';
  if(b.comment != null || b.rewards != null) r.seen = 0;
  r.looked = b.looked === false ? 0 : now(); r.by = s.who; r.t = now();
  await store.put('feedback', code, item, r); await audit(store, s.who, 'feedback saved', code + ' ' + item);
  return ok({ code, item, comment:r.comment, rewards:r.rewards, assess:r.assess, looked:r.looked, t:r.t });
});
const addTask = staffOnly(async (store, req, s) => {
  const b = req.body || {}, item = String(b.item || ''); if(!R.ITEM.test(item)) return no(400, 'What is the task?');
  const forClass = b.classId ? String(b.classId) : '', forCode = b.code ? String(b.code).toLowerCase() : '';
  if(forClass ? !(await store.get('classes', 'class', forClass)) : !R.codeOk(forCode)) return no(400, 'Who is the task for?');
  const pk = forClass ? 'class:' + forClass : 'code:' + forCode; if(!(await mineFor(store, s, pk))) return notYours(store, s, pk);
  const id = now().toString(36) + Math.random().toString(36).slice(2, 6);
  const rec = { item, start:Number(b.start) || 0, end:Number(b.end) || 0, note:R.clean(b.note, R.LIMITS.note), by:s.who, t:now() };
  await store.put('tasks', pk, id, rec); await audit(store, s.who, 'task set', pk + ' ' + item); return ok(Object.assign({ id, for:pk }, rec));
});
const listTasks = staffOnly(async (store, req, s) => {
  const pk = req.query.classId ? 'class:' + req.query.classId : req.query.code ? 'code:' + String(req.query.code).toLowerCase() : null;
  if(!pk) return no(400, 'Which class or code?'); if(!(await mineFor(store, s, pk))) return notYours(store, s, pk);
  return ok({ tasks:(await store.list('tasks', pk)).map(x => ({ id:x.rk, item:x.item, start:x.start, end:x.end, note:x.note, by:x.by })) });
});
const delTask = staffOnly(async (store, req, s) => {
  const pk = String(req.query.for || ''); if(!/^(class|code):[a-z0-9-]{2,40}$/.test(pk)) return no(400, 'Which task?');
  if(!(await mineFor(store, s, pk))) return notYours(store, s, pk);
  const gone = await store.del('tasks', pk, String(req.params.id || '')); if(gone) await audit(store, s.who, 'task removed', pk); return ok({ removed:gone });
});
/* everything held for one code, for a family's subject access request */
const exportCode = adminOnly(async (store, req, s) => {
  const code = String(req.params.code || '').toLowerCase(); if(!R.codeOk(code)) return no(400, 'That is not a Fab code.');
  if(!(await mineCode(store, s, code))) return notYours(store, s, code);
  const out = { code, exported:new Date().toISOString() };
  for(const t of ['work', 'progress', 'feedback']) out[t] = await store.list(t, code);
  out.tasks = await store.list('tasks', 'code:' + code); const ch = await store.get('children', 'child', code); out.classId = ch ? ch.classId : '';
  await audit(store, s.who, 'code exported', code); return ok(out);
});
const whoAmI = async (store, req) => { const s = A.staff(req.headers); return ok({ staff:!!s, who:s ? s.who : '', admin:!!(s && s.admin), testCodesOnly:R.testOnly() }); };

/* ------------------------------ deleting on time ------------------------------
   FAB_KEEP_DAYS is how long a child's records stay after they last used the app (365 = 12 months). Unset, or under 30, and
   nothing is ever deleted by itself. The nightly timer (functions/sweep.js) and the administrator's route both come here. */
const DAY = 864e5;
const keepDays = () => { const n = Number(process.env.FAB_KEEP_DAYS); return Number.isFinite(n) && n >= 30 ? Math.floor(n) : 0; };
async function lastUsed(store, ch){
  let t = Math.max(Number(ch.used) || 0, Number(ch.t) || 0);
  for(const tb of ['work', 'progress']) for(const r of await store.list(tb, ch.rk)) t = Math.max(t, Number(r.t) || 0);
  return t;
}
/* really:false only looks. It stops, and deletes nothing, if more than 5 children and more than a quarter of them would go at
   once: that is far more likely to be a wrong setting than a real clear-out. An administrator can then say sure:true. */
async function sweep(store, { really = false, sure = false, who = 'nightly tidy' } = {}){
  const days = keepDays(); if(!days) return { on:false, days:0, due:[], soon:[], erased:0, logs:0 };
  const kids = await store.list('children', 'child'), due = [], soon = [], t = now();
  for(const ch of kids){ const age = Math.floor((t - await lastUsed(store, ch)) / DAY); if(age >= days) due.push(ch.rk); else if(age >= days - 30) soon.push(ch.rk); }
  const out = { on:true, days, due, soon, erased:0, logs:0 };
  if(!really) return out;
  if(due.length > 5 && due.length > kids.length / 4 && !sure){ out.stopped = 'Too many at once. Nothing was deleted.'; await audit(store, who, 'tidy stopped: too many', String(due.length)); return out; }
  for(const code of due){ await eraseAll(store, code); await audit(store, who, 'code erased: time is up', code); out.erased++; }
  /* the staff log and class tasks that ended are kept for the same time */
  const cut = t - days * DAY;
  for(const a of await store.list('audit')) if((Number(a.t) || 0) < cut){ await store.del('audit', a.pk, a.rk); out.logs++; }
  for(const k of await store.list('tasks')) if((Number(k.end) || Number(k.t) || 0) < cut) await store.del('tasks', k.pk, k.rk);
  return out;
}
const seeDue = adminOnly(async store => ok(await sweep(store)));
const doSweep = adminOnly(async (store, req, s) => ok(await sweep(store, { really:true, sure:!!(req.body || {}).sure, who:s.who })));

/* route table: [method, pattern, handler] */
const ROUTES = [
  ['GET', 'child/me', childMe], ['PUT', 'child/work/{item}', childWork], ['PUT', 'child/progress', childProgress], ['POST', 'child/seen', childSeen],
  ['GET', 'staff/me', whoAmI], ['GET', 'staff/classes', listClasses], ['GET', 'staff/classes/{id}', seeClass], ['PUT', 'staff/classes/{id}', putClass],
  ['POST', 'staff/codes/{code}', makeCode], ['PUT', 'staff/codes/{code}', moveCode], ['DELETE', 'staff/codes/{code}', eraseCode], ['GET', 'staff/codes/{code}/export', exportCode],
  ['GET', 'staff/work', listWork], ['PUT', 'staff/feedback/{code}/{item}', putFeedback],
  ['GET', 'staff/tasks', listTasks], ['POST', 'staff/tasks', addTask], ['DELETE', 'staff/tasks/{id}', delTask],
  ['GET', 'staff/tidy', seeDue], ['POST', 'staff/tidy', doSweep]
];
module.exports = { ROUTES, sweep };
