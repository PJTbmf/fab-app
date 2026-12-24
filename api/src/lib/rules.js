/* Fab App progress store: the rules every request must pass (round 74, 11 Dec 2026).
   Keyed by Fab code only (word-number, e.g. "otter-482"). Never a name. Which child has which code lives only on Beacon.
   Until BMF signs off the DPIA and privacy notice, the store runs with ALLOW_ONLY_TEST_CODES=true, which refuses any code
   that does not start with "test" (e.g. "testotter-101"), so no real child's work can be saved by mistake. */
'use strict';
const crypto = require('crypto');

const REAL_CODE = /^[a-z]{2,12}-\d{3}$/;
const TEST_CODE = /^test[a-z]{0,8}-\d{3}$/;
const ITEM = /^[A-Za-z0-9:_.-]{1,90}$/;
const CLASS_ID = /^[a-z0-9-]{2,40}$/;
const ASSESS = ['', 'wt', 'wa', 'gd'];
const REWARDS = ['⭐', '🏅', '🌈', '🦊', '💡', '❤️', '🎉', '👏'];
const STAGES = ['eyfs', 'ks1', 'lks2', 'uks2', 'ks3', 'ks4'];
const LIMITS = { comment:400, note:300, className:40, answersBytes:20000, progressBytes:50000, codesPerClass:40 };

const testOnly = () => String(process.env.ALLOW_ONLY_TEST_CODES || 'true').toLowerCase() !== 'false';
function codeOk(code){ code = String(code || ''); return testOnly() ? TEST_CODE.test(code) : (REAL_CODE.test(code) || TEST_CODE.test(code)); }
const clean = (s, n) => String(s == null ? '' : s).replace(/[<>]/g, '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);
const bytes = v => Buffer.byteLength(JSON.stringify(v == null ? null : v), 'utf8');

/* the teachers of a class: BMF email addresses only, no repeats */
function staffList(v){
  const domain = '@' + String(process.env.STAFF_DOMAIN || 'bemorefab.co.uk').toLowerCase();
  return [...new Set([].concat(v || []).map(x => String(x || '').trim().toLowerCase()).filter(x => x.endsWith(domain) && /^[a-z0-9._+'-]{1,64}@[a-z0-9.-]{3,80}$/.test(x)))].slice(0, 12);
}

/* a child's link carries a long random key; the store keeps only its hash */
const newKey = () => crypto.randomBytes(24).toString('base64url');
const hash = k => crypto.createHash('sha256').update(String(k || ''), 'utf8').digest('hex');
function keyMatches(given, storedHash){
  if(!given || !storedHash) return false;
  const a = Buffer.from(hash(given), 'hex'), b = Buffer.from(String(storedHash), 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { REAL_CODE, TEST_CODE, ITEM, CLASS_ID, ASSESS, REWARDS, STAGES, LIMITS, testOnly, codeOk, clean, bytes, staffList, newKey, hash, keyMatches };
