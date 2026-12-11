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

/* ------------------------------ the child's side ------------------------------ */
async function childMe(store, req){
  const c = await A.child(store, req.headers); if(!c) return no(401, 'This link is not recognised.');
  const t = now(), tasks = (await store.list('tasks', 'class:' + c.classId)).concat(await store.list('tasks', 'code:' + c.code))
    .filter(x => (!x.start || x.start <= t + 864e5 * 14) && (!x.end || x.end >= t - 864e5 * 28))
    .map(x => ({ id:x.rk, item:x.item, start:x.start || 0, end:x.end || 0, note:x.note || '' }));
  /* comments and rewards only: the assessment never leaves the staff side */
  const feedback = (await store.list('feedback', c.code)).filter(f => f.comment || (f.rewards || []).length)
    .map(f => ({ item:f.rk, comment:f.comment || '', rewards:f.rewards || [], t:f.t, seen:f.seen || 0 }));
  const progress = await store.get('progress', c.code, 'main');
  return ok({ code:c.code, tasks, feedback, progress:progress ? progress.data : null });
}
async function childWork(store, req){
  const c = await A.child(store, req.headers); if(!c) return no(401, 'This link is not recognised.');
  const item = String(req.params.item || ''); if(!R.ITEM.test(item)) return no(400, 'That piece of work has no proper name.');
  const b = req.body || {}; if(R.bytes(b.answers) > R.LIMITS.answersBytes) return no(413, 'That is too much to save at once.');
  const old = await store.get('work', c.code, item) || {};
  const rec = { answers:b.answers == null ? old.answers || null : b.answers,
    marks:{ got:Math.max(0, Math.min(999, Number(b.marks && b.marks.got) || 0)), tried:Math.max(0, Math.min(999, Number(b.marks && b.marks.tried) || 0)) },
    handedIn:b.handedIn ? (old.handedIn || now()) : (old.handedIn || 0), t:now() };
  await store.put('work', c.code, item, rec); return ok({ saved:true, handedIn:rec.handedIn });
}
async function childProgress(store, req){
  const c = await A.child(store, req.headers); if(!c) return no(401, 'This link is not recognised.');
  const data = (req.body || {}).data; if(data == null || typeof data !== 'object') return no(400, 'Nothing to save.');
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

const listClasses = staffOnly(async store => ok({ classes:(await store.list('classes', 'class')).map(c => ({ id:c.rk, name:c.name, stage:c.stage, codes:c.codes || [] })) }));
const putClass = staffOnly(async (store, req, s) => {
  const id = String(req.params.id || ''); if(!R.CLASS_ID.test(id)) return no(400, 'A class id is lower-case letters, numbers and dashes.');
  const b = req.body || {}, old = await store.get('classes', 'class', id) || {};
  const rec = { name:R.clean(b.name != null ? b.name : old.name, R.LIMITS.className) || id, stage:R.STAGES.includes(b.stage) ? b.stage : (old.stage || ''), codes:old.codes || [], t:now() };
  await store.put('classes', 'class', id, rec); await audit(store, s.who, 'class saved', id); return ok({ id, name:rec.name, stage:rec.stage, codes:rec.codes });
});
/* make a code (or a new key for one): the key is shown once, to go into the child's link, and is never stored */
const makeCode = staffOnly(async (store, req, s) => {
  const code = String(req.params.code || '').toLowerCase(), classId = String((req.body || {}).classId || '');
  if(!R.codeOk(code)) return no(400, R.testOnly() ? 'Only test codes (starting with "test") can be used until the DPIA is signed off.' : 'A Fab code is a word, a dash and three numbers.');
  const cls = classId ? await store.get('classes', 'class', classId) : null; if(classId && !cls) return no(404, 'No class with that id.');
  const key = R.newKey(), old = await store.get('children', 'child', code);
  await store.put('children', 'child', code, { keyHash:R.hash(key), classId:classId || (old && old.classId) || '', t:now() });
  if(cls && !(cls.codes || []).includes(code)){ if((cls.codes || []).length >= R.LIMITS.codesPerClass) return no(409, 'That class is full.'); cls.codes = (cls.codes || []).concat(code); await store.put('classes', 'class', classId, cls); }
  await audit(store, s.who, old ? 'new key for code' : 'code made', code); return ok({ code, key, classId:classId || (old && old.classId) || '' });
});
/* erase everything held for one code (a family's request, or the retention period ending) */
const eraseCode = staffOnly(async (store, req, s) => {
  const code = String(req.params.code || '').toLowerCase(); if(!R.codeOk(code)) return no(400, 'That is not a Fab code.');
  let n = 0;
  for(const t of ['work', 'progress', 'feedback']) for(const r of await store.list(t, code)){ await store.del(t, code, r.rk); n++; }
  for(const r of await store.list('tasks', 'code:' + code)){ await store.del('tasks', 'code:' + code, r.rk); n++; }
  const ch = await store.get('children', 'child', code);
  if(ch){ if(ch.classId){ const cls = await store.get('classes', 'class', ch.classId); if(cls){ cls.codes = (cls.codes || []).filter(x => x !== code); await store.put('classes', 'class', ch.classId, cls); } } await store.del('children', 'child', code); n++; }
  await audit(store, s.who, 'code erased', code); return ok({ erased:n });
});
const listWork = staffOnly(async (store, req) => {
  const code = String(req.query.code || '').toLowerCase(); if(!R.codeOk(code)) return no(400, 'Which Fab code?');
  const fb = {}; (await store.list('feedback', code)).forEach(f => { fb[f.rk] = f; });
  return ok({ code, work:(await store.list('work', code)).map(w => Object.assign({ item:w.rk, answers:w.answers, marks:w.marks, handedIn:w.handedIn, t:w.t }, fb[w.rk] ? { comment:fb[w.rk].comment, rewards:fb[w.rk].rewards, assess:fb[w.rk].assess, looked:fb[w.rk].looked } : {})) });
});
const putFeedback = staffOnly(async (store, req, s) => {
  const code = String(req.params.code || '').toLowerCase(), item = String(req.params.item || '');
  if(!R.codeOk(code) || !R.ITEM.test(item)) return no(400, 'Which child and which piece of work?');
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
  const pk = forClass ? 'class:' + forClass : 'code:' + forCode, id = now().toString(36) + Math.random().toString(36).slice(2, 6);
  const rec = { item, start:Number(b.start) || 0, end:Number(b.end) || 0, note:R.clean(b.note, R.LIMITS.note), by:s.who, t:now() };
  await store.put('tasks', pk, id, rec); await audit(store, s.who, 'task set', pk + ' ' + item); return ok(Object.assign({ id, for:pk }, rec));
});
const listTasks = staffOnly(async (store, req) => {
  const pk = req.query.classId ? 'class:' + req.query.classId : req.query.code ? 'code:' + String(req.query.code).toLowerCase() : null;
  if(!pk) return no(400, 'Which class or code?'); return ok({ tasks:(await store.list('tasks', pk)).map(x => ({ id:x.rk, item:x.item, start:x.start, end:x.end, note:x.note, by:x.by })) });
});
const delTask = staffOnly(async (store, req, s) => {
  const pk = String(req.query.for || ''); if(!/^(class|code):[a-z0-9-]{2,40}$/.test(pk)) return no(400, 'Which task?');
  const gone = await store.del('tasks', pk, String(req.params.id || '')); if(gone) await audit(store, s.who, 'task removed', pk); return ok({ removed:gone });
});
/* everything held for one code, for a family's subject access request */
const exportCode = staffOnly(async (store, req, s) => {
  const code = String(req.params.code || '').toLowerCase(); if(!R.codeOk(code)) return no(400, 'That is not a Fab code.');
  const out = { code, exported:new Date().toISOString() };
  for(const t of ['work', 'progress', 'feedback']) out[t] = await store.list(t, code);
  out.tasks = await store.list('tasks', 'code:' + code); const ch = await store.get('children', 'child', code); out.classId = ch ? ch.classId : '';
  await audit(store, s.who, 'code exported', code); return ok(out);
});
const whoAmI = async (store, req) => { const s = A.staff(req.headers); return ok({ staff:!!s, who:s ? s.who : '', testCodesOnly:R.testOnly() }); };

/* route table: [method, pattern, handler] */
const ROUTES = [
  ['GET', 'child/me', childMe], ['PUT', 'child/work/{item}', childWork], ['PUT', 'child/progress', childProgress], ['POST', 'child/seen', childSeen],
  ['GET', 'staff/me', whoAmI], ['GET', 'staff/classes', listClasses], ['PUT', 'staff/classes/{id}', putClass],
  ['POST', 'staff/codes/{code}', makeCode], ['DELETE', 'staff/codes/{code}', eraseCode], ['GET', 'staff/codes/{code}/export', exportCode],
  ['GET', 'staff/work', listWork], ['PUT', 'staff/feedback/{code}/{item}', putFeedback],
  ['GET', 'staff/tasks', listTasks], ['POST', 'staff/tasks', addTask], ['DELETE', 'staff/tasks/{id}', delTask]
];
module.exports = { ROUTES };
