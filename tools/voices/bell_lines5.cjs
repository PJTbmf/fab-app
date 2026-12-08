/* Batch 5 (round 66): the answer choices of every fixed question, so Miss Bell's recording can carry on after the question
   ("Is it: unhappy, or mishappy, or nonhappy?"). Each choice is its own short clip, because the app shuffles their order. */
const fs=require('fs');const src=fs.readFileSync('/home/claude/fab-app/packs.js','utf8');
const BUILT=new Function(src+';return BUILT_IN_PACKS;')();
const norm=t=>String(t).replace(/\s+/g,' ').trim();
const key=t=>{let n=5381;for(let j=0;j<t.length;j++)n=((n<<5)+n+t.charCodeAt(j))>>>0;return n.toString(36)+'-'+t.length.toString(36);};
const have=new Set();for(const f of ['bell_lines.json','bell_lines2.json','bell_lines3.json','bell_lines4.json'])JSON.parse(fs.readFileSync(f,'utf8')).forEach(o=>have.add(o.k));
const ok=t=>!/[\u{1F000}-\u{1FFFF}☀-➿]/u.test(t);const out=[];let odd=0,already=0;
const add=(t,pack)=>{t=norm(t==null?'':t);if(!t)return;const k=key(t);if(have.has(k)){already++;return;}if(!ok(t)){odd++;return;}have.add(k);out.push({k,t,pack});};
add('Is it:','choices-words');add('or','choices-words');out[0].say='Is it,';out[1].say='or,';      /* the words to speak, so her voice stays up, ready for the next choice */
const subj=id=>'choices-'+(/^maths|number|fraction|times/.test(id)?'maths':/^english|spag|spelling|grammar|reading|writing/.test(id)?'english':/^science/.test(id)?'science':/^(history|geography|topic|world)/.test(id)?'topic':'more');
const ids={};
BUILT.forEach(p=>{if(/phonics/.test(p.id))return;(p.screens||[]).forEach(sc=>{(sc.steps||[]).forEach(st=>{if(st.kind!=='wordPick')return;(st.params.items||[]).forEach(it=>{if(!it||!it.ask||it.ans==null)return;const g=subj(p.id);ids[p.id]=g;add(it.ans,g);(it.wrong||[]).forEach(w=>add(w&&typeof w==='object'?w.v:w,g));});});});});
fs.writeFileSync('bell_lines5.json',JSON.stringify(out));const by={};out.forEach(o=>by[o.pack]=(by[o.pack]||0)+1);
console.log(out.length,'choices',out.reduce((n,o)=>n+o.t.length,0),'chars; skipped',odd,'already recorded',already,JSON.stringify(by));console.log(JSON.stringify(ids));
const tok=new Set();out.forEach(o=>(o.t.match(/[^\x00-\x7F’‘“”—–…]+|\b[A-Z]{2,}\b|\d+\s?[a-zA-Z°%]+\b/g)||[]).forEach(x=>tok.add(x)));console.log([...tok].slice(0,120).join(' | '));
