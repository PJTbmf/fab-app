/* Round 68 (8 Dec 2026): two pages for staff, reached from the Teachers' area, 4. Review, "Suggest and check".
   Listen (update 16): every recorded voice, and the hard names, each with a play button and a "sounds wrong" tick. The ticks build a
   list to send back. Each clip in voice/listen/ was made with the same voice model, voice and pronunciation rules as the app's own lines.
   Drafts to check (update 17): everything in the app that is a draft for a teacher to check, ticked off on this computer.
   Nothing here is about a child. Ticks are kept in this browser only. */
(function(){
  'use strict';
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
  const LK = 'fab-teach-listen', CK = 'fab-teach-checks', TO = ['teacher', 'bemorefab.co.uk'].join('@');
  const get = (k, d) => { try{ const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : d; }catch(e){ return d; } };
  const put = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };

  /* who speaks: [name, the voice used, where you hear them] */
  const WHO = {
    bell:['Miss Bell', 'British woman’s voice (Kokoro “bf_emma”)', 'Reads the Learning Hub, lessons, answer choices and the Christmas Carol booklets'],
    elder:['Mr Elder', 'British man’s voice (Kokoro “bm_george”)', 'Fab Fox World, Fox Blocks and Fab’s Sanctuary'],
    marcus:['Marcus, the Roman baker', 'British man’s voice (“bm_george”)', 'Explorer Worlds: Rome'],
    nakht:['Nakht, the Egyptian scribe', 'British man’s voice (“bm_fable”)', 'Explorer Worlds: Egypt'],
    phoebe:['Phoebe, aged ten', 'A girl’s voice, made from “bf_alice”', 'Explorer Worlds: Ancient Greece'],
    ada:['Ada, aged nine', 'A girl’s voice, made from “bf_lily”', 'Explorer Worlds: the Victorians'],
    space:['Zara, on the space station', 'British woman’s voice (“bf_isabella”)', 'Explorer Worlds: Space'],
    wren:['Wren, aged nine', 'A girl’s voice, made from “bf_alice” (new on 9 Dec: please listen)', 'Explorer Worlds: Stone Age to Iron Age'],
    fab:['Fab, the co-pilot in Fab Air', 'A boy’s voice, made from “bm_daniel” (new on 8 Dec: please listen)', 'Fab Air: tips, warnings and well dones while flying']
  };
  /* [key, who, words on screen, where it is used, file] */
  const VOICES = [
    ['v-bell', 'bell', 'Hello, I’m Miss Bell. Let’s read the question together, then you choose.', 'A sample, made for this page', 'voice/listen/v-bell.mp3'],
    ['v-elder', 'elder', 'Hello there. I’m Mr Elder. Pip and I look after the animals here.', 'A sample, made for this page', 'voice/listen/v-elder.mp3'],
    ['v-marcus', 'marcus', 'Salve! That means hello. I am Marcus, the baker on this street.', 'His first line in Rome', 'explore/voice/rome-ans-hello.mp3'],
    ['v-nakht', 'nakht', 'Welcome, friend! I am Nakht, a scribe.', 'His first line in Egypt', 'explore/voice/egypt-ans-hello.mp3'],
    ['v-phoebe', 'phoebe', 'Chaire! That means hello. I’m Phoebe and I’m ten.', 'Her first line in Ancient Greece', 'explore/voice/greece-ans-hello.mp3'],
    ['v-ada', 'ada', 'Good morning! I’m Ada and I’m nine.', 'Her first line in the Victorians', 'explore/voice/victorian-ans-hello.mp3'],
    ['v-space', 'space', 'Hello from space! I’m Zara.', 'The first line in Space', 'explore/voice/space-ans-hello.mp3'],
    ['v-wren', 'wren', 'Hello! Come in out of the wind. I’m Wren and I’m nine.', 'Her first line in Stone Age to Iron Age (new in round 71)', 'explore/voice/stone-ans-hello.mp3'],
    ['v-fab', 'fab', 'Hi, Captain! I’m Fab, your co-pilot. Ready when you are!', 'His hello on the Fab Air hangar screen', 'fabair/snd/f_hello.mp3'],
    ['v-fab2', 'fab', 'Hard left! It’s behind us.', 'A tip while flying', 'fabair/snd/f_hard_l.mp3']
  ];
  const NAMES = [
    ['n-scrooge', 'bell', 'Ebenezer Scrooge, Bob Cratchit and Mr Fezziwig.', 'A Christmas Carol booklets'],
    ['n-marley', 'bell', 'Jacob Marley and the Ghost of Christmas Yet to Come.', 'A Christmas Carol booklets'],
    ['n-gaudi', 'bell', 'Antoni Gaudí designed Park Güell in Barcelona.', 'Featured Artists: Gaudí'],
    ['n-trencadis', 'bell', 'Trencadís is a mosaic made from broken tiles.', 'Featured Artists: Gaudí'],
    ['n-picasso', 'bell', 'Pablo Picasso painted faces from more than one side at once.', 'Featured Artists: Picasso'],
    ['n-kahlo', 'bell', 'Frida Kahlo painted many self-portraits.', 'Featured Artists: Kahlo'],
    ['n-acropolis', 'bell', 'The Parthenon stands on the Acropolis in Athens.', 'Explorer Worlds: Ancient Greece'],
    ['n-chaire', 'phoebe', 'Chaire! That is how we say hello in Athens.', 'Explorer Worlds: Ancient Greece'],
    ['n-chiton', 'phoebe', 'I wear a chiton, a long tunic pinned at the shoulders.', 'Explorer Worlds: Ancient Greece'],
    ['n-salve', 'marcus', 'Salve! Come and buy some bread.', 'Explorer Worlds: Rome'],
    ['n-shaduf', 'nakht', 'A shaduf lifts water from the River Nile.', 'Explorer Worlds: Egypt'],
    ['n-giza', 'bell', 'The pyramids of Khufu, Khafre and Menkaure stand at Giza.', 'Explorer Worlds: Egypt'],
    ['n-hiero', 'nakht', 'I write hieroglyphs on papyrus with a reed pen.', 'Explorer Worlds: Egypt'],
    ['n-skara', 'bell', 'Skara Brae, Creswell Crags, Stonehenge and Maiden Castle.', 'Explorer Worlds: Stone Age to Iron Age'],
    ['n-quern', 'wren', 'I grind grain on the quern stone, and my mother weaves on the loom.', 'Explorer Worlds: Stone Age to Iron Age'],
    ['n-scafell', 'bell', 'Scafell Pike is the highest mountain in England.', 'Fab Air and geography lessons'],
    ['n-wastwater', 'bell', 'Wastwater is the deepest lake in England.', 'Fab Air and geography lessons'],
    ['n-arete', 'bell', 'Striding Edge is a narrow arête on Helvellyn.', 'Fab Air and geography lessons'],
    ['n-cramond', 'bell', 'Cramond Island sits in the Firth of Forth, near Edinburgh.', 'Fab Air: Edinburgh'],
    ['n-belfast', 'bell', 'Samson and Goliath are the two yellow cranes in Belfast.', 'Fab Air: Belfast'],
    ['n-hedgehog', 'elder', 'Hedgehogs, red squirrels and barn owls all need a quiet place to rest.', 'Fab’s Sanctuary'],
    ['n-roman', 'bell', 'The Roman numeral IX means 9.', 'Maths: Roman numerals (the app reads I, X)'],
    ['n-fraction', 'bell', 'Three quarters of 12 is 9. 3/4 is the same as 6/8.', 'Maths: fractions'],
    ['n-money', 'bell', '£1.50 add 25p makes £1.75.', 'Maths: money'],
    ['n-temp', 'bell', 'Water freezes at 0 °C and boils at 100 °C.', 'Science and maths: temperature']
  ];
  const LINES = VOICES.map(v => ({ k:v[0], who:v[1], t:v[2], at:v[3], f:v[4], sample:1 })).concat(NAMES.map(n => ({ k:n[0], who:n[1], t:n[2], at:n[3], f:'voice/listen/' + n[0] + '.mp3' })));

  /* everything in the app that is a draft for a teacher to check: [key, area, what to check, where to find it, open] */
  const DRAFTS = [
    ['carol-nc', 'A Christmas Carol unit', 'The National Curriculum wording in the unit overview, and the order of the 12 sessions', 'Library, A Christmas Carol, any session: Teacher notes, the unit', 'bk:christmas-carol-y34-s1'],
    ['carol-care', 'A Christmas Carol unit', 'The care notes for Tiny Tim, illness, death and loss, and the gentler choices offered to children', 'Teacher notes in each session, “Take care”', 'bk:christmas-carol-y34-s1'],
    ['carol-notes', 'A Christmas Carol unit', 'The 12 catch-up notes and the note for the child’s own school', 'Teacher notes, the two notes at the end; Today’s session, Catch-up note', 'bk:christmas-carol-y34-s1'],
    ['carol-extracts', 'A Christmas Carol unit', 'The abridged Dickens extracts and the model texts (public domain; abridged by Claude)', 'The reading and writing pages in each session', 'bk:christmas-carol-y34-s1'],
    ['units', 'Other units and folders', 'The “about” text, the unit tables and the notes for the child’s school in each folder (Victorians and the others)', 'Library, each folder', ''],
    ['packs', 'Learning Hub practice', 'Questions, answers and the help ladder steps in each flightpath, especially maths wording and the Year 5/6 packs', 'Learning Hub, each subject', ''],
    ['special', 'Special days', 'The dates for 2027 (Red Nose Day was not confirmed on 2 December 2026; Refugee Week is in June) and the links', 'Teachers’ area, 2. Plan, Special days', ''],
    ['explore', 'Explorer Worlds', 'The facts in each world: Rome, Egypt, Ancient Greece (check this one first), the Victorians and Space', 'Explorer Worlds, each world’s “Spot it” and questions', ''],
    ['explore-people', 'Explorer Worlds', 'What Marcus, Nakht, Phoebe and Ada say about their lives, and whether it suits Year 1 to 6', 'Explorer Worlds, “Ask me”', ''],
    ['artists', 'Featured Artists', 'The facts about each artist and the “in the style of” tasks (nothing copied from living artists)', 'Learning Hub, Art Gallery, Featured Artists', ''],
    ['music', 'Music', 'The Silent Night melody: the notes and the timing', 'Music, Christmas songs', ''],
    ['sanct-care', 'Fab’s Sanctuary', 'How each animal is fed, housed and cared for', 'Fab’s Sanctuary, each animal', 'url:sanctuary.html'],
    ['sanct-season', 'Fab’s Sanctuary', 'The four seasons and their lines, Pip, and the three fundraising ideas (cakes, a sponsored walk, a raffle)', 'Fab’s Sanctuary, the gate', 'url:sanctuary.html'],
    ['blocks', 'Fox Blocks', 'The computing curriculum links and the level wording', 'Games, Fox Blocks', ''],
    ['air-places', 'Fab Air', 'Landmark names and where they sit on the map, and the radio wording', 'Games, Fab Air', 'url:fabair.html'],
    ['air-belfast', 'Fab Air', 'Belfast’s map comes from a 2006 survey: newer buildings are missing and some sheds that have gone still show', 'Games, Fab Air, Belfast', 'url:fabair.html'],
    ['air-fab', 'Fab Air', 'Fab’s spoken tips while flying (new 8 Dec): his voice, the wording, and whether they come too often (Settings has On, Fewer and Off)', 'Games, Fab Air, any mission', 'url:fabair.html'],
    ['voices', 'Voices', 'How each voice says the hard names: use the Listen page', 'Teachers’ area, 4. Review, Suggest and check, Listen', 'tab:listen'],
    ['notes', 'Notes made for you', 'Catch-up notes and school notes made from your week’s plan: read each one before it goes out', 'Today’s session and Plan a week', '']
  ];

  const S = { tab:'idea', play:null };
  function stop(){ try{ if(S.play){ S.play.pause(); S.play = null; } }catch(e){} document.querySelectorAll('[data-lsplay].on').forEach(b => { b.classList.remove('on'); b.textContent = '▶ Play'; }); }
  function play(btn){
    const L = LINES.find(x => x.k === btn.dataset.lsplay); if(!L) return; const was = btn.classList.contains('on'); stop(); if(was) return;
    try{ if(window.FabCast) FabCast.stop(); }catch(e){}
    const a = new Audio(L.f); S.play = a; btn.classList.add('on'); btn.textContent = '■ Stop';
    a.addEventListener('ended', stop); a.addEventListener('error', () => { stop(); btn.textContent = 'Not found'; });
    try{ const p = a.play(); if(p && p.catch) p.catch(() => stop()); }catch(e){ stop(); }
  }
  const wrong = () => get(LK, {}), checked = () => get(CK, {});
  function listText(){
    const W = wrong(), out = LINES.filter(x => W[x.k]).map((x, i) => `${i + 1}. ${WHO[x.who][0]}: “${x.t}” (${x.at})${W[x.k].n ? '\n   Should sound like: ' + W[x.k].n : ''}`);
    return out.length ? ['Voices that sound wrong, from the Fab App Listen page', ''].concat(out).join('\n') : '';
  }
  function listenHTML(){
    const W = wrong(), n = Object.keys(W).filter(k => LINES.some(x => x.k === k)).length;
    const row = x => { const w = W[x.k]; return `<li class="ls-row${w ? ' ls-bad' : ''}" data-ls="${x.k}"><button type="button" class="btn small leaf ls-play" data-lsplay="${x.k}">▶ Play</button>
      <span class="ls-what"><b>${h(x.sample ? WHO[x.who][0] + (x.k === 'v-fab2' ? ': a tip' : '') : x.t)}</b><small>${x.sample ? h(WHO[x.who][1]) + '. ' + h(WHO[x.who][2]) : h(WHO[x.who][0]) + ' · ' + h(x.at)}</small></span>
      <label class="ls-tick"><input type="checkbox" data-lswrong="${x.k}" ${w ? 'checked' : ''}> Sounds wrong</label>
      ${w ? `<input type="text" class="ls-how" data-lshow="${x.k}" maxlength="80" value="${h(w.n || '')}" placeholder="How should it sound? (optional)" aria-label="How should it sound?">` : ''}</li>`; };
    const txt = listText();
    return `<div class="me-card" id="tcListen"><h2>🎧 Listen to the voices</h2>
      <p>Every recorded voice in the app, then the hard names. Play each one. If a word sounds wrong, tick it and, if you like, write how it should sound. The ticks stay on this computer until you send the list.</p>
      <h3>The voices</h3><ul class="ls-list">${LINES.filter(x => x.sample).map(row).join('')}</ul>
      <h3>Hard names and tricky readings</h3><ul class="ls-list">${LINES.filter(x => !x.sample).map(row).join('')}</ul>
      <p class="learn-msg" id="lsMsg" aria-live="polite">${n ? n + (n === 1 ? ' line sounds' : ' lines sound') + ' wrong.' : 'Nothing ticked yet.'}</p>
      <div class="st-row">${n ? `<button type="button" class="btn small leaf" id="lsCopy">Copy the list</button><a class="btn small soft" id="lsMail" href="${h('mailto:' + TO + '?subject=' + encodeURIComponent('Fab App voices that sound wrong (' + n + ')') + '&body=' + encodeURIComponent(txt))}">Email the list</a><button type="button" class="btn small soft" id="lsClear">${S.clear ? 'Tap again to clear the ticks' : 'Clear the ticks'}</button>` : ''}</div>
      ${n ? `<textarea readonly class="ls-out" id="lsOut" rows="${Math.min(10, n * 2 + 2)}" aria-label="The list to send">${h(txt)}</textarea>` : ''}
      <p class="hint">Each clip was made with the same voice and the same pronunciation rules as the app. A fixed name is put right in the rules, then the lines are made again.</p></div>`;
  }
  function draftsHTML(){
    const C = checked(), n = DRAFTS.filter(d => C[d[0]]).length; let area = '';
    const rows = DRAFTS.map(d => { const c = C[d[0]], head = d[1] !== area ? (area = d[1], `<li class="dc-area">${h(d[1])}</li>`) : '';
      return head + `<li class="dc-row${c ? ' dc-done' : ''}"><label class="dc-tick"><input type="checkbox" data-dcck="${d[0]}" ${c ? 'checked' : ''}><span><b>${h(d[2])}</b><small>${h(d[3])}${c ? ' · checked ' + h(new Date(c).toLocaleDateString('en-GB')) : ''}</small></span></label>${d[4] ? `<button type="button" class="btn small soft" data-dcopen="${h(d[4])}">Open it</button>` : ''}</li>`; }).join('');
    return `<div class="me-card" id="tcDrafts"><h2>✅ Drafts for a teacher to check</h2>
      <p>Everything here was drafted for BMF and needs a teacher’s eye before children rely on it. Tick each one when you have checked it. The ticks are kept on this computer only.</p>
      <p class="dc-count"><b>${n} of ${DRAFTS.length} checked</b></p><ul class="dc-list">${rows}</ul>
      <p class="hint">Found something wrong? Add it to the ideas bank under “Suggest”, or tell the person who looks after the app.</p></div>`;
  }
  function tabsHTML(){
    const T = [['idea', '💡 Suggest'], ['drafts', '✅ Drafts to check'], ['listen', '🎧 Listen']];
    return `<div class="tc-chips" id="scTabs" role="tablist">${T.map(t => `<button type="button" role="tab" class="btn small ${S.tab === t[0] ? 'leaf' : 'soft'} tc-chip" data-sctab="${t[0]}" aria-selected="${S.tab === t[0]}">${t[1]}</button>`).join('')}</div>`;
  }
  function wire(box, redraw){
    const all = (s, ev, f) => box.querySelectorAll(s).forEach(el => el.addEventListener(ev, () => f(el)));
    all('[data-sctab]', 'click', b => { stop(); S.tab = b.dataset.sctab; S.clear = 0; redraw(); });
    all('[data-lsplay]', 'click', play);
    all('[data-lswrong]', 'change', el => { const W = wrong(); if(el.checked) W[el.dataset.lswrong] = { t:Date.now(), n:'' }; else delete W[el.dataset.lswrong]; put(LK, W); S.clear = 0; stop(); redraw(); });
    all('[data-lshow]', 'change', el => { const W = wrong(), w = W[el.dataset.lshow]; if(w){ w.n = String(el.value || '').replace(/[<>]/g, '').slice(0, 80); put(LK, W); } redraw(); });
    const c = box.querySelector('#lsCopy'); if(c) c.addEventListener('click', () => { const ok = () => { c.textContent = 'Copied'; }; try{ navigator.clipboard.writeText(listText()).then(ok, ok); }catch(e){ ok(); } });
    const cl = box.querySelector('#lsClear'); if(cl) cl.addEventListener('click', () => { if(!S.clear){ S.clear = 1; redraw(); return; } put(LK, {}); S.clear = 0; redraw(); });
    all('[data-dcck]', 'change', el => { const C = checked(); if(el.checked) C[el.dataset.dcck] = Date.now(); else delete C[el.dataset.dcck]; put(CK, C); redraw(); });
    all('[data-dcopen]', 'click', b => { const v = b.dataset.dcopen;
      if(v.indexOf('bk:') === 0 && window.FabBooklets) FabBooklets.open(v.slice(3), 1, { teach:true, back:'screen-teach' });
      else if(v.indexOf('url:') === 0) window.open(v.slice(4), '_blank', 'noopener');
      else if(v.indexOf('tab:') === 0){ S.tab = v.slice(4); redraw(); } });
  }
  const css = document.createElement('style');
  css.textContent = `.ls-list,.dc-list{list-style:none;padding:0;margin:6px 0}.ls-row,.dc-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 6px;border-bottom:1px solid #EFE3D0}
.ls-row.ls-bad{background:#FFF1EC}.ls-what{flex:1 1 220px;display:flex;flex-direction:column}.ls-what small,.dc-tick small{color:#6B5A48}.ls-play{min-width:84px}.ls-play.on{background:#E8743B}
.ls-tick{white-space:nowrap;font-weight:600}.ls-how{flex:1 1 100%;margin-left:92px;padding:6px 8px;border:2px solid #E3C9A0;border-radius:10px}.ls-out{width:100%;font:inherit;font-size:.9em;border:2px dashed #E3C9A0;border-radius:10px;padding:8px}
.dc-area{font-weight:800;margin-top:10px;color:#8A4B1E}.dc-tick{flex:1 1 260px;display:flex;gap:10px;align-items:flex-start;cursor:pointer}.dc-tick span{display:flex;flex-direction:column}.dc-tick input,.ls-tick input{width:22px;height:22px;flex:none}
.dc-row.dc-done b{text-decoration:line-through;text-decoration-color:#9BBF7A}.dc-count{margin:4px 0}`;
  document.head.appendChild(css);
  window.FabChecks = { tab:() => S.tab, setTab:t => { S.tab = t; }, tabsHTML, listenHTML, draftsHTML, wire, stop, lines:LINES, drafts:DRAFTS, listText };
})();
