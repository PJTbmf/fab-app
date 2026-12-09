// new Explorer Worlds lines: all of Ancient Greece, and every guide's hello
global.window={};global.document={addEventListener(){},getElementById(){return null},createElement(){return {style:{},appendChild(){},setAttribute(){}}},head:{appendChild(){}},body:{appendChild(){}},querySelector(){return null},querySelectorAll(){return []}};global.localStorage={getItem(){return null},setItem(){}};
require('/home/claude/fab-app/timemachine.js');require('/home/claude/fab-app/explorer-worlds.js');require('/home/claude/fab-app/explorer-make.js');
const fs=require('fs');const X=window.FabExplore;const hash=t=>{let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))>>>0;return h.toString(36)};
eval(fs.readFileSync('/home/claude/fab-app/explorer-voices.js','utf8'));const HAVE=window.FAB_VOICE;
// the cast: adults keep an adult voice; a guide who is a child gets a child's smaller voice (Ada is nine, Phoebe is ten)
const VO={narr:{v:'bf_emma'},rome:{v:'bm_george'},egypt:{v:'bm_fable'},greece:{v:'bf_alice',child:[1.15,1.08]},victorian:{v:'bf_lily',child:[1.17,1.09]},space:{v:'bf_isabella'},stone:{v:'bf_alice',child:[1.18,1.1]}};
const DUNNO='What a good question! I do not know the answer to that one. Ask your teacher. They would love to find out with you.';
const all=[];
for(const id of X.order){const w=X.worlds[id];
  for(const s of w.spots)all.push({f:`${id}-spot-${s.id}`,...VO.narr,t:s.n+'. '+s.t+' '+s.k});
  for(const m of w.who.qs)all.push({f:`${id}-ans-${m.id}`,...VO[id],t:m.a});
  all.push({f:`${id}-ans-miss`,...VO[id],t:w.who.dunno||DUNNO});
  all.push({f:`${id}-ans-hello`,...VO[id],t:w.who.hello.h+' '+w.who.hello.t});
  const m=w.make.report.model;all.push({f:`${id}-mk-model`,...VO.narr,t:[m.title+'.',m.intro].concat(m.secs.map(x=>x[0]+'. '+x[1]),['Did you know? '+m.dyk]).join(' ')});
}
all.forEach(o=>o.h=hash(o.t));const need=all.filter(o=>HAVE[o.f]!==o.h);
fs.writeFileSync('ex_all.json',JSON.stringify(all));fs.writeFileSync('ex_lines.json',JSON.stringify(need,null,1));
console.log(X.order.join(),all.length,'lines in all;',need.length,'to make',need.reduce((a,o)=>a+o.t.length,0),'chars');
const by={};need.forEach(o=>{const k=o.f.split('-').slice(0,2).join('-')+' '+o.v;by[k]=(by[k]||0)+1});console.log(by);
const odd=/[A-Z][a-z]+(?:[íéāēō]|ai|oe|eus|os\b)|Chaire|agora|Acropolis|Parthenon|Athena|drachma|hoplite|amphora|chiton|Olympi|Zeus|Phoebe|Salve|Nakht/g;
need.forEach(o=>{const m=o.t.match(odd);if(m)console.log(o.f,'|',[...new Set(m)].join(','))});
console.log(need.filter(o=>/hello/.test(o.f)).map(o=>o.f+': '+o.t).join('\n'));
