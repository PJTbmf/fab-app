/* Tests for the progress store. Run: node test/run.cjs   (TABLES=1 also runs them against Azurite on 127.0.0.1:10002) */
'use strict';
const path = require('path');
module.paths.unshift(path.join(__dirname, '..', 'node_modules'));
const { ROUTES } = require('../src/lib/handlers');
const { MemoryStore, TableStore } = require('../src/lib/store');
const R = require('../src/lib/rules');

const H = {}; ROUTES.forEach(([m, r, f]) => { H[m + ' ' + r] = f; });
const teacher = (who = 'teacher.one@bemorefab.co.uk', roles = ['anonymous', 'authenticated', 'teacher']) => ({ 'x-ms-client-principal':Buffer.from(JSON.stringify({ identityProvider:'aad', userId:'u1', userDetails:who, userRoles:roles })).toString('base64') });
const call = (store, key, { params = {}, query = {}, body = null, headers = {} } = {}) => H[key](store, { params, query, body, headers });
let pass = 0, fail = 0;
const t = async (name, fn) => { try{ await fn(); pass++; console.log('  ✓ ' + name); }catch(e){ fail++; console.log('  ✗ ' + name + '\n      ' + e.message); } };
const assert = (c, m) => { if(!c) throw new Error(m); };

async function suite(label, store){
  console.log('\n' + label); await store.ready();
  process.env.ALLOW_ONLY_TEST_CODES = 'true';
  let key = '';
  await t('staff routes refuse anyone without the teacher role, or outside the BMF domain', async () => {
    assert((await call(store, 'GET staff/classes')).status === 403, 'no sign-in');
    assert((await call(store, 'GET staff/classes', { headers:teacher('someone@gmail.com') })).status === 403, 'wrong domain');
    assert((await call(store, 'GET staff/classes', { headers:teacher(undefined, ['authenticated']) })).status === 403, 'no teacher role');
    assert((await call(store, 'GET staff/classes', { headers:teacher() })).status === 200, 'a teacher gets in');
  });
  await t('until the DPIA is signed off, only test codes can be made', async () => {
    const r = await call(store, 'POST staff/codes/{code}', { params:{ code:'otter-482' }, headers:teacher() });
    assert(r.status === 400 && /test codes/.test(r.body.error), JSON.stringify(r));
  });
  await t('a class and a test code: the key is given once and only its hash is kept', async () => {
    assert((await call(store, 'PUT staff/classes/{id}', { params:{ id:'adventurers' }, body:{ name:'Adventurers', stage:'lks2' }, headers:teacher() })).status === 200, 'class');
    const r = await call(store, 'POST staff/codes/{code}', { params:{ code:'testotter-101' }, body:{ classId:'adventurers' }, headers:teacher() });
    assert(r.status === 200 && r.body.key.length >= 30, JSON.stringify(r)); key = r.body.key;
    const rec = await store.get('children', 'child', 'testotter-101');
    assert(rec.keyHash === R.hash(key) && !JSON.stringify(rec).includes(key), 'only the hash is stored');
    const cls = (await call(store, 'GET staff/classes', { headers:teacher() })).body.classes.find(c => c.id === 'adventurers');
    assert(cls.codes.join() === 'testotter-101' && cls.stage === 'lks2', JSON.stringify(cls));
  });
  const kid = () => ({ 'x-fab-code':'testotter-101', 'x-fab-key':key });
  await t('a child gets nothing without the right key', async () => {
    assert((await call(store, 'GET child/me', { headers:{ 'x-fab-code':'testotter-101', 'x-fab-key':'wrong' } })).status === 401, 'wrong key');
    assert((await call(store, 'GET child/me', { headers:kid() })).status === 200, 'right key');
  });
  await t('set work reaches the child, by class and by code', async () => {
    assert((await call(store, 'POST staff/tasks', { body:{ item:'bk:carol-1', classId:'adventurers', note:'Read the first part' }, headers:teacher() })).status === 200, 'class task');
    assert((await call(store, 'POST staff/tasks', { body:{ item:'fp:times-tables', code:'testotter-101' }, headers:teacher() })).status === 200, 'code task');
    const me = (await call(store, 'GET child/me', { headers:kid() })).body;
    assert(me.tasks.map(x => x.item).sort().join() === 'bk:carol-1,fp:times-tables', JSON.stringify(me.tasks));
  });
  await t('the child saves work and progress; size limits hold', async () => {
    assert((await call(store, 'PUT child/work/{item}', { params:{ item:'bk:carol-1' }, body:{ answers:{ q1:'Scrooge is mean' }, marks:{ got:3, tried:4 }, handedIn:true }, headers:kid() })).status === 200, 'work');
    assert((await call(store, 'PUT child/progress', { body:{ data:{ stars:12, steps:{ 'times-tables':4 } } }, headers:kid() })).status === 200, 'progress');
    assert((await call(store, 'PUT child/work/{item}', { params:{ item:'bk:x' }, body:{ answers:'x'.repeat(30000) }, headers:kid() })).status === 413, 'too big');
    assert((await call(store, 'PUT child/work/{item}', { params:{ item:'<script>' }, body:{}, headers:kid() })).status === 400, 'bad item');
  });
  await t('the teacher sees the work, and the assessment never reaches the child', async () => {
    const f = await call(store, 'PUT staff/feedback/{code}/{item}', { params:{ code:'testotter-101', item:'bk:carol-1' }, body:{ comment:'Lovely <b>describing</b> words!', rewards:['⭐', 'nope'], assess:'wa' }, headers:teacher() });
    assert(f.status === 200 && f.body.comment === 'Lovely bdescribing/b words!' && f.body.rewards.join() === '⭐', JSON.stringify(f.body));
    const w = (await call(store, 'GET staff/work', { query:{ code:'testotter-101' }, headers:teacher() })).body.work.find(x => x.item === 'bk:carol-1');
    assert(w.marks.got === 3 && w.assess === 'wa' && w.handedIn > 0, JSON.stringify(w));
    const me = (await call(store, 'GET child/me', { headers:kid() })).body;
    assert(me.feedback.length === 1 && !JSON.stringify(me).includes('"assess"') && !JSON.stringify(me).includes('"wa"'), JSON.stringify(me.feedback));
    assert(me.progress.stars === 12, 'progress comes back');
  });
  await t('every staff change is logged (who, what, when), with no work in the log', async () => {
    const log = await store.list('audit');
    assert(log.length >= 5 && log.every(x => x.who === 'teacher.one@bemorefab.co.uk' && x.t) && !JSON.stringify(log).includes('Scrooge'), JSON.stringify(log.slice(0, 2)));
  });
  await t('a family can have everything exported, then erased, by an administrator only', async () => {
    const boss = teacher('boss@bemorefab.co.uk', ['authenticated', 'teacher', 'fabadmin']);
    for(const k of ['GET staff/codes/{code}/export', 'DELETE staff/codes/{code}']) assert((await call(store, k, { params:{ code:'testotter-101' }, headers:teacher() })).status === 403, 'a teacher is refused: ' + k);
    const ex = (await call(store, 'GET staff/codes/{code}/export', { params:{ code:'testotter-101' }, headers:boss })).body;
    assert(ex.work.length === 1 && ex.feedback.length === 1 && ex.tasks.length === 1 && ex.classId === 'adventurers', JSON.stringify(ex).slice(0, 300));
    const er = await call(store, 'DELETE staff/codes/{code}', { params:{ code:'testotter-101' }, headers:boss });
    assert(er.status === 200 && er.body.erased >= 5, JSON.stringify(er));
    assert((await call(store, 'GET child/me', { headers:kid() })).status === 401, 'the old link stops working');
    for(const tb of ['work', 'progress', 'feedback']) assert((await store.list(tb, 'testotter-101')).length === 0, tb + ' left');
    const cls = (await call(store, 'GET staff/classes', { headers:teacher() })).body.classes.find(c => c.id === 'adventurers');
    assert(cls.codes.length === 0, 'removed from the class');
  });
  await t('a new key replaces the old one, so a lost link can be stopped', async () => {
    const a = (await call(store, 'POST staff/codes/{code}', { params:{ code:'testfox-202' }, headers:teacher() })).body.key;
    const b = (await call(store, 'POST staff/codes/{code}', { params:{ code:'testfox-202' }, headers:teacher() })).body.key;
    assert((await call(store, 'GET child/me', { headers:{ 'x-fab-code':'testfox-202', 'x-fab-key':a } })).status === 401, 'old key refused');
    assert((await call(store, 'GET child/me', { headers:{ 'x-fab-code':'testfox-202', 'x-fab-key':b } })).status === 200, 'new key works');
  });
}


/* round 77: own classes only, and deleting on time */
const { sweep } = require('../src/lib/handlers');
async function safety(label, store){
  console.log('\n' + label); await store.ready(); process.env.ALLOW_ONLY_TEST_CODES = 'true'; delete process.env.FAB_KEEP_DAYS;
  const ann = teacher('ann@bemorefab.co.uk'), bob = teacher('bob@bemorefab.co.uk'), boss = teacher('boss@bemorefab.co.uk', ['authenticated', 'teacher', 'fabadmin']);
  const mk = (id, h) => call(store, 'PUT staff/classes/{id}', { params:{ id }, body:{ name:id }, headers:h });
  await mk('voyagers', ann); await mk('pioneers', bob);
  const k = (await call(store, 'POST staff/codes/{code}', { params:{ code:'testfox-301' }, body:{ classId:'voyagers' }, headers:ann })).body.key;
  const kid = { 'x-fab-code':'testfox-301', 'x-fab-key':k };
  await call(store, 'PUT child/work/{item}', { params:{ item:'bk:one' }, body:{ answers:{ q:'a' } }, headers:kid });
  await t('a teacher sees only their own classes; an administrator sees them all', async () => {
    const ids = async h => (await call(store, 'GET staff/classes', { headers:h })).body.classes.map(c => c.id).sort().join();
    assert(await ids(ann) === 'voyagers' && await ids(bob) === 'pioneers' && await ids(boss) === 'pioneers,voyagers', await ids(boss));
  });
  await t('every route refuses a teacher from another class', async () => {
    const tries = [['GET staff/work', { query:{ code:'testfox-301' } }], ['PUT staff/feedback/{code}/{item}', { params:{ code:'testfox-301', item:'bk:one' }, body:{ comment:'hi' } }],
      ['GET staff/classes/{id}', { params:{ id:'voyagers' } }], ['PUT staff/codes/{code}', { params:{ code:'testfox-301' }, body:{ classId:'pioneers' } }], ['POST staff/codes/{code}', { params:{ code:'testfox-301' }, body:{ classId:'pioneers' } }],
      ['POST staff/codes/{code}', { params:{ code:'testfox-309' }, body:{ classId:'voyagers' } }], ['POST staff/tasks', { body:{ item:'bk:x', classId:'voyagers' } }], ['POST staff/tasks', { body:{ item:'bk:x', code:'testfox-301' } }],
      ['GET staff/tasks', { query:{ classId:'voyagers' } }], ['GET staff/tasks', { query:{ code:'testfox-301' } }], ['DELETE staff/tasks/{id}', { params:{ id:'x' }, query:{ for:'class:voyagers' } }], ['PUT staff/classes/{id}', { params:{ id:'voyagers' }, body:{ teachers:['bob@bemorefab.co.uk'] } }]];
    for(const [r, o] of tries){ const a = await call(store, r, Object.assign({ headers:bob }, o)); assert(a.status === 403, r + ' gave ' + a.status); }
    assert((await call(store, 'GET child/me', { headers:kid })).status === 200, 'the link still works');
    assert((await store.list('audit')).filter(x => /^refused/.test(x.what)).length === tries.length, 'every refusal is logged');
  });
  await t('a code that does not exist is refused in the same words as one in another class', async () => {
    const a = await call(store, 'GET staff/work', { query:{ code:'testfox-301' }, headers:bob }), b = await call(store, 'GET staff/work', { query:{ code:'testfox-999' }, headers:bob });
    assert(a.status === b.status && a.body.error === b.body.error, JSON.stringify([a, b]));
  });
  await t('a class can share teachers, only with BMF addresses, and never be left with none', async () => {
    const put = teachers => call(store, 'PUT staff/classes/{id}', { params:{ id:'voyagers' }, body:{ teachers }, headers:ann });
    assert((await put([])).status === 400 && (await put(['x@gmail.com'])).status === 400, 'empty or outside');
    assert((await put(['ann@bemorefab.co.uk', 'BOB@bemorefab.co.uk', 'x@gmail.com'])).body.teachers.join() === 'ann@bemorefab.co.uk,bob@bemorefab.co.uk', 'shared');
    assert((await call(store, 'GET staff/work', { query:{ code:'testfox-301' }, headers:bob })).status === 200, 'cover teacher gets in');
  });
  await t('moving a code to another class takes it out of the first', async () => {
    const r = await call(store, 'POST staff/codes/{code}', { params:{ code:'testfox-301' }, body:{ classId:'pioneers' }, headers:bob }); assert(r.status === 200, JSON.stringify(r));
    const all = (await call(store, 'GET staff/classes', { headers:boss })).body.classes; assert(all.find(c => c.id === 'voyagers').codes.length === 0 && all.find(c => c.id === 'pioneers').codes.join() === 'testfox-301', JSON.stringify(all));
    assert((await call(store, 'GET staff/work', { query:{ code:'testfox-301' }, headers:ann })).status === 403, 'the first teacher no longer sees it');
  });
  const age = async (code, days) => { const ago = Date.now() - days * 864e5, ch = await store.get('children', 'child', code); ch.t = ch.used = ago; await store.put('children', 'child', code, ch); for(const tb of ['work', 'progress']) for(const w of await store.list(tb, code)){ w.t = ago; await store.put(tb, code, w.rk, w); } };
  await t('with no keeping time set, nothing is ever deleted', async () => {
    await age('testfox-301', 4000); const r = await sweep(store, { really:true }); assert(!r.on && r.erased === 0 && await store.get('children', 'child', 'testfox-301'), JSON.stringify(r));
    process.env.FAB_KEEP_DAYS = '3'; assert(!(await sweep(store, { really:true })).on, 'a tiny number is treated as a mistake');
  });
  await t('records go when their time is up, not before, and only an administrator can start it', async () => {
    process.env.FAB_KEEP_DAYS = '365';
    for(const c of ['testfox-302', 'testfox-303']) await call(store, 'POST staff/codes/{code}', { params:{ code:c }, body:{ classId:'pioneers' }, headers:bob });
    await age('testfox-302', 340); await age('testfox-303', 364);
    assert((await call(store, 'GET staff/tidy', { headers:bob })).status === 403 && (await call(store, 'POST staff/tidy', { headers:bob })).status === 403, 'teachers refused');
    const look = (await call(store, 'GET staff/tidy', { headers:boss })).body; assert(look.due.join() === 'testfox-301' && look.soon.sort().join() === 'testfox-302,testfox-303' && look.erased === 0, JSON.stringify(look));
    assert(await store.get('children', 'child', 'testfox-301'), 'looking deletes nothing');
    const r = (await call(store, 'POST staff/tidy', { headers:boss })).body; assert(r.erased === 1, JSON.stringify(r));
    assert(!(await store.get('children', 'child', 'testfox-301')) && (await store.list('work', 'testfox-301')).length === 0 && await store.get('children', 'child', 'testfox-303'), 'the right one went');
  });
  await t('opening the app starts the time again', async () => {
    const key = (await call(store, 'POST staff/codes/{code}', { params:{ code:'testfox-302' }, headers:bob })).body.key; await age('testfox-302', 364.9);
    await call(store, 'GET child/me', { headers:{ 'x-fab-code':'testfox-302', 'x-fab-key':key } }); assert(!(await sweep(store)).soon.includes('testfox-302'), 'still counted as old');
  });
  await t('it stops rather than clear out many children at once', async () => {
    for(let i = 0; i < 6; i++){ const c = 'testowl-40' + i; await call(store, 'POST staff/codes/{code}', { params:{ code:c }, headers:bob }); await age(c, 900); }
    const r = await sweep(store, { really:true }); assert(r.stopped && r.erased === 0 && await store.get('children', 'child', 'testowl-400'), JSON.stringify(r));
    assert((await sweep(store, { really:true, sure:true })).erased === 6, 'an administrator can say yes');
  });
  await t('old log entries go too', async () => {
    await store.put('audit', '2024-01', '1', { who:'x', what:'y', target:'z', t:Date.now() - 500 * 864e5 }); const r = await sweep(store, { really:true }); assert(r.logs === 1 && !(await store.get('audit', '2024-01', '1')), JSON.stringify(r));
  });
  delete process.env.FAB_KEEP_DAYS;
}

/* round 79: ready for two devices and for the teacher screens */
async function devices(label, store){
  console.log('\n' + label); await store.ready(); process.env.ALLOW_ONLY_TEST_CODES = 'true'; delete process.env.FAB_KEEP_DAYS;
  const ann = teacher('ann@bemorefab.co.uk'), bob = teacher('bob@bemorefab.co.uk');
  for(const id of ['red', 'blue']) await call(store, 'PUT staff/classes/{id}', { params:{ id }, body:{ name:id }, headers:ann });
  await call(store, 'PUT staff/classes/{id}', { params:{ id:'green' }, body:{ name:'green' }, headers:bob });
  const key = (await call(store, 'POST staff/codes/{code}', { params:{ code:'testowl-501' }, body:{ classId:'red' }, headers:ann })).body.key, kid = { 'x-fab-code':'testowl-501', 'x-fab-key':key };
  const put = (body, item = 'bk:l1') => call(store, 'PUT child/work/{item}', { params:{ item }, body, headers:kid });
  const kept = async (item = 'bk:l1') => (await store.get('work', 'testowl-501', item)).answers;
  const look = async (id = 'red') => (await call(store, 'GET staff/classes/{id}', { params:{ id }, headers:ann })).body;
  await t('a new link shows as not opened yet, then as opened', async () => {
    const a = (await look()).kids[0]; assert(a.opened === 0 && a.used === 0 && a.linkMade > 0, JSON.stringify(a));
    await call(store, 'GET child/me', { headers:kid }); const b = (await look()).kids[0]; assert(b.opened > 0 && b.used > 0, JSON.stringify(b));
  });
  await t('a second device with less filled in never wipes the first', async () => {
    const T = Date.now() - 1e6; const one = await put({ answers:{ a:'1', b:'2' }, edited:T, page:3 }); assert(one.body.t > 0 && !one.body.answers, JSON.stringify(one.body));
    const two = await put({ answers:{ a:'new' }, edited:T + 1000 }); assert(two.body.answers.b === '2' && JSON.stringify(await kept()) === '{"a":"new","b":"2"}', JSON.stringify(two.body));
  });
  await t('an older copy arriving late does not beat a newer answer, but fills gaps', async () => {
    await put({ answers:{ a:'old', c:'3' }, edited:Date.now() - 9e6 }); const k = await kept(); assert(k.a === 'new' && k.b === '2' && k.c === '3', JSON.stringify(k));
  });
  await t('the device that has the newest copy can change, clear or start again', async () => {
    const r = await put({ answers:{ a:'x' }, edited:Date.now(), base:(await store.get('work', 'testowl-501', 'bk:l1')).t }); assert(!r.body.answers && JSON.stringify(await kept()) === '{"a":"x"}', JSON.stringify(await kept()));
  });
  await t('drawings are never kept online, and a lesson full of them still saves its words', async () => {
    const r = await put({ answers:{ w:'words', d:'data:image/png;base64,' + 'A'.repeat(90000) } }, 'bk:draw'); assert(r.status === 200 && JSON.stringify(await kept('bk:draw')) === '{"w":"words"}', JSON.stringify(r));
  });
  await t('the child gets their own answers back, and never the teacher’s judgement', async () => {
    await call(store, 'PUT staff/feedback/{code}/{item}', { params:{ code:'testowl-501', item:'bk:l1' }, body:{ comment:'Good', assess:'wa' }, headers:ann });
    const me = (await call(store, 'GET child/me', { headers:kid })).body, w = me.work.find(x => x.item === 'bk:l1'); assert(w.answers.a === 'x' && w.page === 3 && !/assess|"wa"/.test(JSON.stringify(me)), JSON.stringify(me));
  });
  await t('one older device does not lose another’s flightpath progress', async () => {
    const save = fp => call(store, 'PUT child/progress', { body:{ data:{ fp } }, headers:kid });
    await save({ maths:{ saved:200, s:'far' }, spell:{ saved:50, s:'some' } }); await save({ maths:{ saved:100, s:'near' } });
    const d = (await store.get('progress', 'testowl-501', 'main')).data.fp; assert(d.maths.s === 'far' && d.spell.s === 'some', JSON.stringify(d));
  });
  await t('a whole class comes in one go, without the answers; one child comes with answers and practice', async () => {
    const c = await look(), k = c.kids[0]; assert(c.name === 'red' && k.code === 'testowl-501' && k.work.length === 2 && !k.work.some(w => 'answers' in w) && k.work.find(w => w.item === 'bk:l1').comment === 'Good', JSON.stringify(c));
    const w = (await call(store, 'GET staff/work', { query:{ code:'testowl-501' }, headers:ann })).body; assert(w.progress.fp.maths && w.used > 0 && w.work.find(x => x.item === 'bk:l1').answers.a === 'x', JSON.stringify(w));
    assert((await call(store, 'GET staff/classes/{id}', { params:{ id:'red' }, headers:bob })).status === 403 && (await call(store, 'GET staff/classes/{id}', { params:{ id:'nope' }, headers:bob })).status === 403, 'not another teacher');
  });
  await t('moving class keeps the child’s link and work', async () => {
    const mv = (classId, h = ann) => call(store, 'PUT staff/codes/{code}', { params:{ code:'testowl-501' }, body:{ classId }, headers:h });
    assert((await mv('green')).status === 403 && (await mv('nope')).status === 404, 'only to a class of mine'); assert((await mv('blue')).status === 200, 'moved');
    assert((await call(store, 'GET child/me', { headers:kid })).status === 200 && (await look()).kids.length === 0 && (await look('blue')).kids[0].work.length === 2, 'same link, same work');
  });
}

(async () => {
  await devices('Two devices, and the teacher screens', new MemoryStore());
  await suite('Memory store', new MemoryStore()); await safety('Own classes and deleting on time', new MemoryStore());
  if(process.env.TABLES) await suite('Azure Table Storage (Azurite)', new TableStore('UseDevelopmentStorage=true', 'test' + Date.now().toString(36)));
  if(process.env.TABLES) await safety('Own classes and deleting on time (Azurite)', new TableStore('UseDevelopmentStorage=true', 'tesu' + Date.now().toString(36)));
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
