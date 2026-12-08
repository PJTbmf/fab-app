// Mr Elder's fixed sentences: his celebration bubbles, the Hall of Fame, and the kind thoughts and sunny prompts in the feel-good room.
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');const ROOT='/home/claude/fab-app';
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.mp3':'audio/mpeg','.webp':'image/webp'};
const strip=t=>String(t==null?'':t).replace(/[\p{Extended_Pictographic}️‍]/gu,'').replace(/\s+/g,' ').trim();
const split=t=>(strip(t).match(/[^.!?]+[.!?]+["’”)]*\s*|[^.!?]+$/g)||[]).map(x=>x.trim()).filter(Boolean);
const key=t=>{let n=5381;for(let j=0;j<t.length;j++)n=((n<<5)+n+t.charCodeAt(j))>>>0;return n.toString(36)+'-'+t.length.toString(36);};
const out=[],seen=new Set(),add=(t,src)=>split(t).forEach(s=>{const k=key(s);if(seen.has(k))return;seen.add(k);out.push({k,t:s,src});});
// 1. every { k:'win', ... } note in the code: all the words inside it
for(const f of ['timemachine.js','artists.js','explorer-make.js','explorer-worlds.js']){const src=fs.readFileSync(ROOT+'/'+f,'utf8');
  for(const m of src.matchAll(/\{\s*k:'win'[^}]*\}/g))for(const q of m[0].matchAll(/'((?:[^'\\]|\\.)*)'/g)){if(q[1]!=='win')add(q[1].replace(/\\'/g,"'"),f);}}
// 2. lines written straight into the pages
['All done for today. Brilliant!','Your berries are waiting in Fab Fox World.','The Hall of Fame','The best scores on this screen. The most important score is your own best: can you beat it?','Brilliant! Three in a row.',
 'You can spot the style!','You know what to look for. Now it is your turn to make something.','All three missions done.','A gem and your berries are waiting in Fab Fox World.','Well done!','You did it!','Lovely!','What a game!','Good game! Every game counts.'].forEach(t=>add(t,'pages'));
// 3. round 66: Fox Blocks and Fab's Sanctuary, where his bubbles were silent
{ const fc=fs.readFileSync(ROOT+'/code/fabcode.js','utf8');
  for(const m of fc.matchAll(/win:'((?:[^'\\]|\\.)*)'/g))add(m[1].replace(/\\'/g,"'"),'fox blocks');
  add('You did it! You earned a berry for Fab’s basket.','fox blocks');
  for(let n=1;n<=30;n++){const b=n+' block'+(n===1?'':'s');
    ['Fab reached the bramble bush with '+b+'.','Fab reached the bramble bush and picked every berry with '+b+'.','Goal! Fab scored with '+b+'.','Goal! Fab scored with '+b+', wherever things landed.','Your code waited, then ran: '+b+'.','Fab danced with '+b+'.'].forEach(t=>add(t,'fox blocks'));}
  const sn=fs.readFileSync(ROOT+'/sanctuary/sanct.js','utf8');const grab=n=>new Function('return ['+sn.match(new RegExp('const '+n+' = \\[([\\s\\S]*?)\\n  \\];'))[1]+']')();
  const HOMES=grab('HOMES'),EXTRAS=grab('EXTRAS');
  ['Your first day open! Visitors came, the animals were fed, and you looked after the money. That’s real enterprise.','Sharing is a kind thing to do. The Friends of the Sanctuary say thank you: your berries will help other animals find a home.','A whole week of running the sanctuary! Look at your week card: money in, money out and what’s left.','Every home has an animal in it. What a sanctuary!','Saving takes patience, and you did it.','Kind and careful: just what a sanctuary needs.','Your first fundraising day! People gave because they care about the animals. That’s how real charities raise money.'].forEach(t=>add(t,'sanctuary'));
  HOMES.concat(EXTRAS).forEach(x=>add('You saved enough for the '+x.n.replace(/^(A|The) /,'').toLowerCase()+'!','sanctuary'));
  HOMES.forEach(h=>{add(h.fact,'sanctuary');(h.names||[]).concat(['the '+h.a]).forEach(n=>{add('You looked after '+n+' all by yourself.','sanctuary');if(n.slice(0,4)!=='the ')add('Wonderful! '+n+' has a safe, cosy home because of you.','sanctuary');});}); }
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);const p=path.join(ROOT,u);if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){r.writeHead(404);r.end();return;}r.setHeader('Content-Type',MIME[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(r);}).listen(8796);
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const pg=await b.newPage();
await pg.goto('http://127.0.0.1:8796/index.html?learner=kestrel-650');await pg.waitForFunction(()=>typeof showScreen==='function'&&window.FabArt&&window.FabExplore);
const d=await pg.evaluate(()=>({aff:AFFIRMATIONS,gr:GRATEFUL_PROMPTS,spot:FabArt.rooms.flatMap(r=>(r.spot||[]).map(s=>s[2])),worlds:FabExplore.order.map(id=>FabExplore.worlds[id].n)}));
d.worlds.forEach(n=>add('All three missions done. You’ve earned your '+n.replace(/^The /,'')+' stamp!','worlds'));d.spot.forEach(t=>add(t,'gallery'));d.aff.forEach(t=>add(t,'kind thoughts'));d.gr.forEach(t=>add(t,'sunny prompts'));
fs.writeFileSync('elder_lines.json',JSON.stringify(out,null,1));const by={};out.forEach(o=>by[o.src]=(by[o.src]||0)+1);
console.log(out.length,'sentences',out.reduce((n,o)=>n+o.t.length,0),'chars',JSON.stringify(by),d.worlds.join(' | '));await b.close();srv.close();})();
