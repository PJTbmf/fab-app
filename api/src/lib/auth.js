/* Who is asking?
   Staff: Azure Static Web Apps signs them in with their BMF Microsoft account and passes the API a header
   ("x-ms-client-principal"). Only people given the "teacher" role (an invitation in the Azure portal) get past this,
   and their email must end in the BMF domain. The browser cannot forge this header: Static Web Apps sets it.
   Children: no sign-in. Their link carries their Fab code and a long random key; the store keeps only the key's hash. */
'use strict';
const R = require('./rules');

function principal(headers){
  const raw = headers['x-ms-client-principal']; if(!raw) return null;
  try{ const p = JSON.parse(Buffer.from(String(raw), 'base64').toString('utf8')); return p && p.userId ? p : null; }catch(e){ return null; }
}
function staff(headers){
  const p = principal(headers); if(!p) return null;
  const roles = [].concat(p.userRoles || []), who = String(p.userDetails || '').toLowerCase();
  const domain = String(process.env.STAFF_DOMAIN || 'bemorefab.co.uk').toLowerCase();
  if(!roles.includes('teacher')) return null;
  if(domain && !who.endsWith('@' + domain)) return null;
  return { id:p.userId, who, admin:roles.includes('fabadmin') };
}
async function child(store, headers){
  const code = String(headers['x-fab-code'] || '').toLowerCase(), key = String(headers['x-fab-key'] || '');
  if(!R.codeOk(code) || !key) return null;
  const rec = await store.get('children', 'child', code);
  if(!rec || rec.off || !R.keyMatches(key, rec.keyHash)) return null;
  return { code, classId:rec.classId || '' };
}
module.exports = { principal, staff, child };
