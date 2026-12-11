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
  await t('a family can have everything exported, then erased', async () => {
    const ex = (await call(store, 'GET staff/codes/{code}/export', { params:{ code:'testotter-101' }, headers:teacher() })).body;
    assert(ex.work.length === 1 && ex.feedback.length === 1 && ex.tasks.length === 1 && ex.classId === 'adventurers', JSON.stringify(ex).slice(0, 300));
    const er = await call(store, 'DELETE staff/codes/{code}', { params:{ code:'testotter-101' }, headers:teacher() });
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

(async () => {
  await suite('Memory store', new MemoryStore());
  if(process.env.TABLES) await suite('Azure Table Storage (Azurite)', new TableStore('UseDevelopmentStorage=true', 'test' + Date.now().toString(36)));
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
