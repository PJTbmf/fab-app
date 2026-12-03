/* ============ 📅 FabDays: Special days in the Learning Hub (round 58, 2 Dec 2026) ============
   Patrick (2 Dec): "Learning hub area to consider are the themed celebrations i.e remembrance day, christmas, easter, national coding
   week, children in need, anti bullying week and all the other important ones on the school calendar. The BBC and the official
   resources for these themed days are usually a good quality."
   Each day has: why we mark it (our own words, for children), things to try in the app (each with a gentle version), a "with care"
   note for the teacher where a day touches on loss, illness, hardship or worry, and links for grown-ups to the organiser's own
   resources and to BBC Teach / Bitesize. We link out; nothing is copied from those sites. Children never get the outside links,
   only the grown-up section does.
   Dates were checked on 2 Dec 2026 against the organisers' sites where they had announced them. Festivals that follow the moon can
   move by a day: the card says so. Every fact here is a draft for a teacher to check.
   Mother's Day and Father's Day are left out on purpose: for some children they are painful days. A teacher can still set work
   for them in their own words. */
(function(){
  'use strict';
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const snd = k => { try{ Sound[k](); }catch(e){} };
  const bbc = q => 'https://www.bbc.co.uk/search?q=' + encodeURIComponent(q);
  /* t: the things to try. a: studio | mixup | code | stem | sanct | world | music | wb:<tile> | bk:<lesson> | none (paper or talk) */
  const DAYS = [
    { id:'coding', e:'💻', n:'National Coding Week', when:{ usual:'Mid September (the organisers set the dates each year)' }, sub:'Computing',
      why:'A week for trying out coding. Code is a set of clear steps that tells a computer what to do.',
      t:[{ t:'Code Fab through a maze in Fox Blocks', a:'code' }, { t:'Gentle: tell a grown-up the steps to make toast, one at a time', a:'none' }],
      links:[['BBC Bitesize: coding for primary', bbc('Bitesize computing coding primary')]] },
    { id:'harvest', e:'🍎', n:'Harvest festival', when:{ usual:'Late September or early October' }, sub:'RE',
      why:'A time to say thank you for food, and to share with people who need it.',
      t:[{ t:'Draw a harvest basket in the Studio', a:'studio' }, { t:'Gentle: name five foods that grow in the ground', a:'none' }],
      links:[['BBC Teach and Bitesize: harvest', bbc('harvest festival primary')]] },
    { id:'bhm', e:'✊🏾', n:'Black History Month', when:{ f:'10-01', t:'10-31', note:'All of October in the UK' }, sub:'History',
      why:'A month for learning about Black people who have shaped Britain and the world, in science, art, sport and more.',
      t:[{ t:'Find out about one person and tell someone a thing they did', a:'none' }, { t:'Gentle: listen to a grown-up read about them', a:'none' }],
      links:[['BBC Teach and Bitesize: Black History Month', bbc('Black History Month primary')]] },
    { id:'diwali', e:'🪔', n:'Diwali', when:{ d:{ 2026:'2026-11-08', 2027:'2027-10-29' }, usual:'October or November', note:'The main day; Diwali lasts about five days. It follows the moon, so check locally' }, sub:'RE',
      why:'The Hindu, Sikh and Jain festival of light. Families light lamps called diyas and make patterns called rangoli.',
      t:[{ t:'Design a rangoli pattern in the Studio (try making both sides match)', a:'studio' }, { t:'Gentle: colour in a diya shape', a:'studio' }],
      links:[['BBC Teach and Bitesize: Diwali', bbc('Diwali primary')]] },
    { id:'bonfire', e:'🎆', n:'Bonfire Night', when:{ f:'11-05', t:'11-05' }, sub:'History',
      why:'Remembering the Gunpowder Plot of 1605, when a plan to blow up Parliament was stopped.',
      care:'Fireworks are loud. Some children find bangs frightening; keep it calm and offer quiet pictures instead of sounds.',
      t:[{ t:'Paint fireworks on a dark sky in the Studio', a:'studio' }, { t:'Gentle: make up three firework words (whoosh, crackle…)', a:'none' }],
      links:[['BBC Teach and Bitesize: Bonfire Night', bbc('Bonfire Night Guy Fawkes primary')]] },
    { id:'remembrance', e:'🕊️', n:'Remembrance Day', when:{ f:'11-11', t:'11-11', note:'Remembrance Sunday is the second Sunday in November' }, sub:'History',
      why:'A day to remember people who have died in wars, and to hope for peace. Many people wear a red poppy and keep a quiet moment.',
      care:'This day is about death and loss. Keep it gentle and give a choice: a quiet minute can be a calm breath together. Some children have family in the armed forces.',
      t:[{ t:'Make a poppy or a peace picture in the Studio', a:'studio' }, { t:'Gentle: a quiet minute with Bubble Breathing', a:'wb:breathe' }],
      links:[['Royal British Legion: Key Stage 1', 'https://www.britishlegion.org.uk/get-involved/remembrance/teaching-remembrance/key-stage-1'], ['Royal British Legion: Key Stage 2', 'https://www.britishlegion.org.uk/get-involved/remembrance/teaching-remembrance/ks2-lesson-plans'], ['BBC Teach: Remembrance', bbc('BBC Teach Remembrance primary')]] },
    { id:'cin', e:'🧸', n:'BBC Children in Need', when:{ d:{ 2026:'2026-11-13' }, usual:'A Friday in November' }, sub:'PSHE',
      why:'A day when people do fun things and raise money to help children across the UK who are having a hard time.',
      care:'The appeal talks about children facing hard times, including illness. Keep the focus on kindness and fun.',
      t:[{ t:'Design a spotty pattern in the Studio', a:'studio' }, { t:'Gentle: think of one kind thing to do today', a:'wb:compliment' }],
      links:[['BBC Children in Need', 'https://www.bbcchildreninneed.co.uk/']] },
    { id:'kindness', e:'💛', n:'World Kindness Day', when:{ f:'11-13', t:'11-13' }, sub:'PSHE',
      why:'A day to notice kindness and to pass some on.',
      t:[{ t:'Give some kind words with the Compliment Cart', a:'wb:compliment' }, { t:'Gentle: think of someone who was kind to you', a:'none' }],
      links:[['BBC Teach and Bitesize: kindness', bbc('kindness primary Bitesize')]] },
    { id:'abw', e:'🧦', n:'Anti-Bullying Week', when:{ d:{ 2026:['2026-11-16', '2026-11-20'] }, usual:'Mid November', note:'Odd Socks Day is the Monday. The 2026 theme is “Break the Silence”' }, sub:'PSHE',
      why:'A week about being kind, being yourself, and telling someone if anything feels wrong. Odd socks show that everyone is different, and that’s good.',
      care:'If a child tells you something worrying, follow BMF’s safeguarding policy and speak to the Designated Safeguarding Lead straight away.',
      t:[{ t:'Design a pair of odd socks in the Studio', a:'studio' }, { t:'Draw a hand with five people you could tell', a:'studio' }, { t:'Gentle: name one person you could talk to', a:'none' }],
      links:[['Anti-Bullying Alliance: Anti-Bullying Week', 'https://anti-bullyingalliance.org.uk/anti-bullying-week'], ['BBC Teach and Bitesize: anti-bullying', bbc('Anti-Bullying Week primary')]] },
    { id:'standrew', e:'💙', n:'St Andrew’s Day', when:{ f:'11-30', t:'11-30' }, sub:'Geography',
      why:'Scotland’s national day. St Andrew is Scotland’s patron saint, and his cross is on the Scottish flag.',
      t:[{ t:'Draw the Saltire (a white cross on blue) in the Studio', a:'studio' }, { t:'Gentle: find Scotland on a map with a grown-up', a:'none' }],
      links:[['BBC Bitesize: St Andrew’s Day', bbc('St Andrew’s Day primary')]] },
    { id:'hanukkah', e:'🕎', n:'Hanukkah', when:{ d:{ 2026:['2026-12-04', '2026-12-12'] }, usual:'December', note:'Starts at sunset; eight nights' }, sub:'RE',
      why:'The Jewish festival of lights. A candle is lit on the menorah each night for eight nights.',
      t:[{ t:'Count the candles: one more each night (how many by night eight?)', a:'none' }, { t:'Gentle: draw candle flames in the Studio', a:'studio' }],
      links:[['BBC Teach and Bitesize: Hanukkah', bbc('Hanukkah primary')]] },
    { id:'christmas', e:'🎄', n:'Christmas', when:{ f:'12-25', t:'12-25' }, sub:'RE',
      why:'Christians celebrate the birth of Jesus. Many families give presents, sing carols and eat together.',
      care:'Not every family celebrates Christmas, and some children will spend it in hospital. Let children share as much or as little as they like.',
      t:[{ t:'A Christmas Carol: our unit for Years 3 and 4', a:'bk:christmas-carol-y34' }, { t:'Make a card in the Studio', a:'studio' }, { t:'Gentle: listen to a carol in Music', a:'music' }],
      links:[['BBC Teach and Bitesize: Christmas', bbc('Christmas primary RE')]] },
    { id:'cmhw', e:'🌈', n:'Children’s Mental Health Week', when:{ d:{ 2027:['2027-02-01', '2027-02-07'] }, usual:'Early February', note:'The 2027 theme is “Step into our world”' }, sub:'PSHE',
      why:'A week about feelings: noticing them, talking about them, and looking after ourselves.',
      t:[{ t:'How are you feeling? (every feeling is welcome)', a:'wb:mood' }, { t:'Gentle: Bubble Breathing', a:'wb:breathe' }],
      links:[['Place2Be: Children’s Mental Health Week', 'https://www.place2be.org.uk/about-us/childrens-mental-health-week/']] },
    { id:'cny', e:'🐐', n:'Chinese New Year', when:{ d:{ 2027:'2027-02-06' }, usual:'January or February', note:'2027 is the Year of the Goat. It follows the moon' }, sub:'RE',
      why:'The start of the new year in the Chinese calendar. Each year has an animal; families share food and red is a lucky colour.',
      t:[{ t:'Draw a lantern or a goat in the Studio', a:'studio' }, { t:'Gentle: count to ten in Chinese with a grown-up', a:'none' }],
      links:[['BBC Teach and Bitesize: Chinese New Year', bbc('Chinese New Year primary')]] },
    { id:'sid', e:'🔒', n:'Safer Internet Day', when:{ d:{ 2027:'2027-02-09' }, usual:'The second Tuesday in February', note:'The UK theme for 2027 is about digital wellbeing and our relationship with technology' }, sub:'Computing',
      why:'A day for learning how to stay safe and kind online.',
      t:[{ t:'Fab’s three rules: keep private things private, tell a grown-up if something feels wrong, be kind online', a:'none' }, { t:'Gentle: draw yourself using a tablet safely', a:'studio' }],
      links:[['UK Safer Internet Centre: Safer Internet Day', 'https://saferinternet.org.uk/safer-internet-day'], ['BBC Bitesize: staying safe online', bbc('Bitesize staying safe online primary')]] },
    { id:'pancake', e:'🥞', n:'Pancake Day', when:{ d:{ 2027:'2027-02-09' }, usual:'February or March', note:'Shrove Tuesday, the day before Lent begins' }, sub:'RE',
      why:'The day before Lent. People used up rich foods like eggs and butter, so pancakes!',
      t:[{ t:'Put the pancake steps in order (crack, whisk, pour, flip)', a:'none' }, { t:'Gentle: draw your perfect pancake topping', a:'studio' }],
      links:[['BBC Teach and Bitesize: Shrove Tuesday', bbc('Shrove Tuesday pancake day primary')]] },
    { id:'ramadan', e:'🌙', n:'Ramadan and Eid al-Fitr', when:{ d:{ 2027:['2027-02-08', '2027-03-10'] }, usual:'Earlier each year (it follows the moon)', note:'Ramadan begins about 8 February 2027; Eid al-Fitr about 9 or 10 March. Both depend on the moon' }, sub:'RE',
      why:'Ramadan is a special month for Muslims, with fasting in daylight, prayer and giving. Eid al-Fitr celebrates its end.',
      t:[{ t:'Draw a crescent moon and stars in the Studio', a:'studio' }, { t:'Gentle: talk about a celebration you enjoy', a:'none' }],
      links:[['BBC Teach and Bitesize: Ramadan and Eid', bbc('Ramadan Eid primary')]] },
    { id:'stdavid', e:'🌼', n:'St David’s Day', when:{ f:'03-01', t:'03-01' }, sub:'Geography',
      why:'Wales’s national day. People wear daffodils or leeks.',
      t:[{ t:'Draw a daffodil in the Studio', a:'studio' }, { t:'Gentle: say “Bore da” (good morning in Welsh)', a:'none' }],
      links:[['BBC Bitesize: St David’s Day', bbc('St David’s Day primary')]] },
    { id:'wbd', e:'📚', n:'World Book Day', when:{ d:{ 2027:'2027-03-04' }, usual:'The first Thursday in March', note:'The first Thursday in March in the UK' }, sub:'English',
      why:'A day for loving books and stories, and choosing a book of your own.',
      t:[{ t:'Make a bookmark in the Studio', a:'studio' }, { t:'Invent your own book character and draw them', a:'studio' }, { t:'Gentle: tell someone about a book you like', a:'none' }],
      links:[['World Book Day: for educators', 'https://www.worldbookday.com/educators/'], ['BBC Teach: World Book Day', bbc('World Book Day primary BBC Teach')]] },
    { id:'bsw', e:'🔬', n:'British Science Week', when:{ d:{ 2027:['2027-03-05', '2027-03-14'] }, usual:'March', note:'Ten days. The 2027 theme is “Creativity”' }, sub:'Science',
      why:'Ten days of asking questions, trying things out and finding out how the world works.',
      t:[{ t:'Build and test something in the STEM Den', a:'stem' }, { t:'Gentle: which floats, which sinks? Guess first', a:'none' }],
      links:[['British Science Week: resource packs', 'https://www.britishscienceweek.org'], ['BBC Bitesize: science', bbc('Bitesize science primary experiments')]] },
    { id:'stpatrick', e:'☘️', n:'St Patrick’s Day', when:{ f:'03-17', t:'03-17' }, sub:'Geography',
      why:'Ireland’s national day, celebrated with green, music and parades.',
      t:[{ t:'Draw a shamrock in the Studio (how many leaves?)', a:'studio' }, { t:'Gentle: listen to a jig in Music', a:'music' }],
      links:[['BBC Bitesize: St Patrick’s Day', bbc('St Patrick’s Day primary')]] },
    { id:'rnd', e:'🔴', n:'Red Nose Day', when:{ usual:'A Friday in March', note:'Comic Relief hadn’t confirmed the 2027 date on 2 December 2026' }, sub:'PSHE',
      why:'A day for being funny for money, to help people having a hard time in the UK and around the world.',
      t:[{ t:'Make a funny face in the Picasso Mixed-up Faces', a:'mixup' }, { t:'Gentle: tell your best joke', a:'none' }],
      links:[['Comic Relief', 'https://www.comicrelief.com/']] },
    { id:'holi', e:'🌈', n:'Holi', when:{ d:{ 2027:'2027-03-22' }, usual:'February or March', note:'The Hindu festival of colours, at the March full moon (22 or 23 March in 2027)' }, sub:'RE',
      why:'The Hindu festival of colours and spring. People throw coloured powder and celebrate good winning over bad.',
      t:[{ t:'Splash colour with the Studio’s paints', a:'studio' }, { t:'Gentle: mix two colours. What do you get?', a:'studio' }],
      links:[['BBC Teach and Bitesize: Holi', bbc('Holi festival primary')]] },
    { id:'easter', e:'🐣', n:'Easter', when:{ d:{ 2027:'2027-03-28' }, usual:'March or April', note:'Easter Sunday. Good Friday is 26 March 2027' }, sub:'RE',
      why:'The most important Christian festival, celebrating Jesus coming back to life. Eggs stand for new life in spring.',
      t:[{ t:'Decorate an egg pattern in the Studio', a:'studio' }, { t:'Go on a spring hunt in Fab Fox World', a:'world' }],
      links:[['BBC Teach and Bitesize: Easter', bbc('Easter primary RE')]] },
    { id:'vaisakhi', e:'🌾', n:'Vaisakhi', when:{ f:'04-14', t:'04-14' }, sub:'RE',
      why:'A Sikh and Punjabi festival celebrating the harvest and the start of the Khalsa.',
      t:[{ t:'Draw a field of golden wheat in the Studio', a:'studio' }, { t:'Gentle: talk about a time you joined a celebration', a:'none' }],
      links:[['BBC Teach and Bitesize: Vaisakhi', bbc('Vaisakhi primary')]] },
    { id:'earth', e:'🌍', n:'Earth Day', when:{ f:'04-22', t:'04-22' }, sub:'Geography',
      why:'A day for looking after our planet: animals, plants, water and air.',
      t:[{ t:'Give an animal a home in Fab’s Sanctuary', a:'sanct' }, { t:'Gentle: name three things you could reuse', a:'none' }],
      links:[['BBC Teach and Bitesize: Earth Day', bbc('Earth Day primary')]] },
    { id:'stgeorge', e:'🐉', n:'St George’s Day', when:{ f:'04-23', t:'04-23' }, sub:'Geography',
      why:'England’s national day. St George is England’s patron saint, and stories tell of him and a dragon.',
      t:[{ t:'Draw a friendly dragon in the Studio', a:'studio' }, { t:'Gentle: draw the red cross of St George', a:'studio' }],
      links:[['BBC Bitesize: St George’s Day', bbc('St George’s Day primary')]] },
    { id:'mhaw', e:'🌱', n:'Mental Health Awareness Week', when:{ d:{ 2027:['2027-05-10', '2027-05-16'] }, usual:'May' }, sub:'PSHE',
      why:'A week about looking after our minds, just as we look after our bodies.',
      t:[{ t:'Three Sunny Things: three good things about today', a:'wb:grateful' }, { t:'Gentle: Take-It-Slow ideas', a:'wb:calm' }],
      links:[['Mental Health Foundation: Mental Health Awareness Week', 'https://www.mentalhealth.org.uk/campaigns/mental-health-awareness-week']] },
    { id:'eidadha', e:'🐑', n:'Eid al-Adha', when:{ d:{ 2027:'2027-05-16' }, usual:'Earlier each year (it follows the moon)', note:'About 16 May 2027. It depends on the moon' }, sub:'RE',
      why:'A Muslim festival remembering the Prophet Ibrahim’s faith. Families pray, share food and give to others.',
      t:[{ t:'Draw a picture of sharing a meal', a:'studio' }, { t:'Gentle: think of a time someone shared with you', a:'none' }],
      links:[['BBC Teach and Bitesize: Eid al-Adha', bbc('Eid al-Adha primary')]] },
    { id:'refugee', e:'🏡', n:'Refugee Week', when:{ usual:'June, around World Refugee Day on 20 June' }, sub:'PSHE',
      why:'A week for welcome: celebrating people who have had to leave their homes and made a new start here.',
      care:'Some children may have their own family stories of moving. Let them choose what to share.',
      t:[{ t:'Draw a welcome sign in the Studio', a:'studio' }, { t:'Gentle: what makes a place feel like home?', a:'none' }],
      links:[['BBC Teach and Bitesize: Refugee Week', bbc('Refugee Week primary')]] }
  ];

  /* ---- one Christmas switch (2 Dec 2026): Christmas pictures, carols and the Christmas special day show from 15 November to 31 December,
     and hide in January. A teacher can show them early with a link that ends ?xmas=1 (until 31 December that year), or hide them with ?xmas=0,
     for a child who doesn't celebrate Christmas. The choice is kept on this device only, for this year. ---- */
  function fabXmas(now){
    now = now || new Date(); const y = now.getFullYear();
    try{ const q = location.search || '';
      if(/[?&]xmas=1\b/.test(q)) localStorage.setItem('fab-xmas', 'on-' + y); else if(/[?&]xmas=0\b/.test(q)) localStorage.setItem('fab-xmas', 'off-' + y);
      const o = localStorage.getItem('fab-xmas') || ''; if(o === 'on-' + y) return true; if(o === 'off-' + y) return false; }catch(e){}
    const m = now.getMonth(), d = now.getDate(); return m === 11 || (m === 10 && d >= 15);
  }
  window.fabXmas = fabXmas;
  const hiddenXmas = () => { try{ return localStorage.getItem('fab-xmas') === 'off-' + new Date().getFullYear(); }catch(e){ return false; } };

  /* ---- dates ---- */
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const fromIso = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const nice = s => { const d = fromIso(s); return d ? d.toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' }) : ''; };
  const short = s => { const d = fromIso(s); return d ? d.toLocaleDateString('en-GB', { day:'numeric', month:'short' }) : ''; };
  /* the next time a day comes round, from `now` (a day stays "on" until its last date has passed) */
  function next(day, now){
    now = now || new Date(); const td = iso(now), w = day.when || {}, out = [];
    if(w.f){ [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].forEach(y => out.push([y + '-' + w.f, y + '-' + (w.t || w.f)])); }
    if(w.d) Object.keys(w.d).forEach(y => { const v = w.d[y]; out.push(Array.isArray(v) ? [v[0], v[1]] : [v, v]); });
    const up = out.filter(r => r[1] >= td).sort((a, b) => a[0] < b[0] ? -1 : 1)[0];
    return up ? { from:up[0], to:up[1], now:up[0] <= td, days:Math.round((fromIso(up[0]) - fromIso(td)) / 864e5) } : null;
  }
  function whenText(day, now){
    const n = next(day, now), w = day.when || {}; if(!n) return w.usual || w.note || 'Date to be confirmed';
    const a = fromIso(n.from), b = fromIso(n.to), yr = b.getFullYear(), range = a.getMonth() === b.getMonth() ? a.getDate() + ' to ' + b.getDate() + ' ' + b.toLocaleDateString('en-GB', { month:'long' }) + ' ' + yr : short(n.from) + ' to ' + short(n.to) + ' ' + yr;
    return (n.now ? 'On now · ' : '') + (n.from === n.to ? nice(n.from) : range);
  }
  /* in calendar order from today; days with no known next date go to the end */
  function ordered(now){ return DAYS.filter(d => d.id !== 'christmas' || !hiddenXmas()).map(d => ({ d, n:next(d, now) })).sort((a, b) => (a.n ? a.n.from : '9') < (b.n ? b.n.from : '9') ? -1 : 1); }
  const soon = (now, within) => ordered(now).filter(x => x.n && x.n.days <= (within || 21));

  /* ---- doing a thing to try ---- */
  const who = () => { try{ return (typeof fabLearnerCode === 'function' && fabLearnerCode()) || ''; }catch(e){ return ''; } };
  function go(a, back){
    back = back || 'screen-special';
    try{
      if(a === 'studio'){ window.fabWorldOpen = 'studio'; showScreen('screen-world'); }
      else if(a === 'mixup'){ window.fabWorldOpen = 'studiomixup'; showScreen('screen-world'); }
      else if(a === 'world'){ showScreen('screen-world'); }
      else if(a === 'code'){ if(typeof fabOpenCode === 'function') fabOpenCode(); else showScreen('screen-code'); }
      else if(a === 'stem'){ window.fabWorldOpen = 'stem'; showScreen('screen-world'); }
      else if(a === 'sanct'){ if(typeof fabOpenSanct === 'function'){ fabOpenSanct(); window.fabSanctFrom = back; } }
      else if(a === 'music'){ if(window.FabMusic) FabMusic.open(null, { back }); }
      else if(a.indexOf('wb:') === 0){ showScreen('screen-wellbeing'); setTimeout(() => { const t = document.querySelector('#screen-wellbeing [data-wb="' + a.slice(3) + '"]'); if(t) t.click(); }, 60); }
      else if(a.indexOf('bk:') === 0 && window.FabBooklets){ FabBooklets.open(a.slice(3), null, { code:who(), back }); }
    }catch(e){}
    try{ if(window.FabImpact) FabImpact.log('make', 'day'); }catch(e){}
  }

  /* ---- the page ---- */
  const CSS = `#screen-special .sd-intro{max-width:760px;margin:0 auto 12px;text-align:center}
    .sd-soon{display:grid;gap:12px;max-width:900px;margin:0 auto 16px}.sd-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;max-width:1100px;margin:0 auto}
    .sd-tile{display:flex;gap:10px;align-items:center;text-align:left;background:#fff;border:3px solid #2B1A12;border-radius:16px 18px 15px 19px;padding:10px 12px;font:inherit;cursor:pointer;min-height:64px}
    .sd-tile .sd-e{font-size:2rem;line-height:1}.sd-tile b{display:block}.sd-tile small{color:#6b5a4a}.sd-tile.on{background:#FFF1C9}
    .sd-card{background:#FFF9EE;border:3px solid #2B1A12;border-radius:20px 24px 18px 22px;padding:16px 18px;max-width:900px;margin:0 auto 14px}
    .sd-card h2{margin:0 0 4px;font-size:1.5rem}.sd-card .sd-when{font-weight:700;color:#8a4b12;margin:0 0 8px}.sd-card .sd-why{font-size:1.15rem;margin:6px 0 10px}
    .sd-try{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.sd-care{background:#EEF6FF;border-left:5px solid #3A86FF;border-radius:10px;padding:8px 12px;margin:10px 0}
    .sd-grown summary{cursor:pointer;font-weight:700}.sd-grown ul{margin:6px 0 0;padding-left:20px}.sd-grown li{margin:4px 0}
    .sd-strip{display:flex;align-items:center;gap:12px;width:100%;max-width:1180px;margin:0 auto 18px;box-sizing:border-box;text-align:left;background:#FFF9EE;border:3px solid #2B1A12;border-radius:18px 22px 16px 20px;padding:10px 16px;font:inherit;cursor:pointer;box-shadow:0 4px 0 rgba(43,26,18,.18)}
    .sd-today{display:flex;align-items:center;gap:10px;margin:10px auto 4px;max-width:520px;background:#FFF4D6;border:3px solid #2B1A12;border-radius:999px;padding:6px 16px 6px 10px;font:inherit;cursor:pointer;color:#2B1A12;box-shadow:0 3px 0 rgba(43,26,18,.2)}
    .sd-today i{font-style:normal;font-size:1.6rem}.sd-today span{color:#6b5a4a}.sd-today b{color:#2B1A12}.sd-today:focus-visible{outline:4px solid #FE4D02;outline-offset:3px}
    .sd-strip i{font-style:normal;font-size:1.9rem}.sd-strip b{font-size:1.15rem}.sd-strip span{color:#6b5a4a}
    .sd-burrow .sd-tile{width:100%}.sd-h{max-width:1100px;margin:16px auto 8px}`;
  let built = false, openId = '', backTo = 'screen-learn';
  function build(){
    if(built || document.getElementById('screen-special')) return; built = true;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const learn = document.getElementById('screen-learn') || document.getElementById('screen-hub'); if(!learn) return;
    learn.insertAdjacentHTML('afterend', `<section id="screen-special" class="screen" aria-label="Special days"><div class="screen-top"><button class="btn-back" id="sdBack">← Back</button><h1 class="screen-title">📅 Special days</h1></div><div id="sdBody"></div></section>`);
    document.getElementById('sdBack').addEventListener('click', () => { snd('tick'); if(openId){ openId = ''; render(); window.scrollTo(0, 0); } else showScreen(backTo); });
    document.getElementById('sdBody').addEventListener('click', e => {
      const t = e.target.closest('[data-sdopen]'); if(t){ openId = t.dataset.sdopen; snd('tick'); render(); window.scrollTo(0, 0); return; }
      const g = e.target.closest('[data-sdgo]'); if(g){ snd('tick'); go(g.dataset.sdgo); }
    });
  }
  const tile = (x, now) => `<button type="button" class="sd-tile ${x.n && x.n.now ? 'on' : ''}" data-sdopen="${h(x.d.id)}"><span class="sd-e" aria-hidden="true">${x.d.e}</span><span><b>${h(x.d.n)}</b><small>${h(whenText(x.d, now))}</small></span></button>`;
  function cardHTML(d, teacher){
    return `<div class="sd-card" id="sdCard"><h2><span aria-hidden="true">${d.e}</span> ${h(d.n)}</h2><p class="sd-when">${h(whenText(d))}${d.when && d.when.note ? ' · ' + h(d.when.note) : ''}</p>
      <p class="sd-why">${h(d.why)}</p><h3>Things to try</h3><div class="sd-try">${d.t.map(x => x.a === 'none' ? `<span class="btn soft" style="cursor:default">${h(x.t)}</span>` : `<button type="button" class="btn leaf" data-sdgo="${h(x.a)}">${h(x.t)}</button>`).join('')}</div>
      ${d.care ? `<p class="sd-care"><b>With care (for grown-ups):</b> ${h(d.care)}</p>` : ''}
      <details class="sd-grown" ${teacher ? 'open' : ''}><summary>For grown-ups: good resources</summary><ul>${d.links.map(l => `<li><a href="${h(l[1])}" target="_blank" rel="noopener noreferrer">${h(l[0])}</a></li>`).join('')}</ul>
        <p class="hint">These open other websites. Facts and dates here are a draft for a teacher to check; festivals that follow the moon can move by a day.</p></details></div>`;
  }
  function render(){
    const box = document.getElementById('sdBody'); if(!box) return; const now = new Date();
    if(openId){ const d = DAYS.find(x => x.id === openId); if(d){ box.innerHTML = cardHTML(d) + `<div class="st-row" style="justify-content:center"><button type="button" class="btn soft" data-sdopen="">← All special days</button></div>`; return; } }
    const S = soon(now, 21), all = ordered(now);
    box.innerHTML = `<p class="sd-intro">Days the whole country marks: festivals, awareness weeks and celebrations. Pick one to find out why, and something to try.</p>
      ${S.length ? `<h2 class="sd-h">Coming up</h2><div class="sd-list">${S.map(x => tile(x, now)).join('')}</div>` : ''}
      <h2 class="sd-h">The year</h2><div class="sd-list">${all.map(x => tile(x, now)).join('')}</div>`;
  }
  function open(id, back){ build(); openId = id || ''; backTo = back || (document.querySelector('.screen.active') || {}).id || 'screen-learn'; if(backTo === 'screen-special') backTo = 'screen-learn'; render(); showScreen('screen-special'); }

  /* ---- doors in: a card in the Learning Hub's tools, a card in the child's Burrow, and set-able tasks for teachers ---- */
  function hookLearn(){
    const tools = document.getElementById('learnTools'); if(!tools || document.getElementById('learnDaysBtn')) return;
    /* a strip under the tools: what's coming up, one tap to all the special days */
    const S = soon(new Date(), 21), nx = S[0];
    tools.insertAdjacentHTML('afterend', `<button type="button" class="sd-strip" id="learnDaysBtn"><i aria-hidden="true">📅</i><span><b>Special days</b> · ${nx ? 'Coming up: ' + h(nx.d.n) + ' (' + h(whenText(nx.d)) + ')' : 'Festivals and awareness days through the year'}</span></button>`);
    document.getElementById('learnDaysBtn').addEventListener('click', () => { snd('tick'); open('', 'screen-learn'); });
  }
  function burrowHTML(){
    const S = soon(new Date(), 21).slice(0, 3);
    return `<div class="me-card bw-shelf sd-burrow" id="bwDays"><h3 class="bw-h">📅 Special days</h3>${S.length ? `<div class="sd-list">${S.map(x => tile(x)).join('')}</div>` : '<p class="bw-none">Nothing in the next three weeks.</p>'}
      <div class="st-row"><button type="button" class="btn soft small" data-sdopen="">See the whole year</button></div></div>`;
  }
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('#bwDays [data-sdopen]'); if(t){ e.preventDefault(); snd('tick'); open(t.dataset.sdopen, 'screen-me'); } });
  /* a teacher can set a special day as a task (Set one task → An activity, or Plan a week); the child's card opens it */
  function act(id){ const d = DAYS.find(x => 'day:' + x.id === id); return d ? { id, n:'Special day: ' + d.n, ic:'', e:d.e } : null; }
  function addActs(){ try{ if(window.FabBurrow && Array.isArray(FabBurrow.acts) && !FabBurrow.acts.some(a => String(a.id).indexOf('day:') === 0)) DAYS.forEach(d => FabBurrow.acts.push({ id:'day:' + d.id, n:'Special day: ' + d.n, ic:'', e:d.e })); }catch(e){} }
  /* the teacher's Library lists them too */
  function xmasLink(on){ let u = location.href.split('#')[0].replace(/([?&])xmas=[01]&?/, '$1').replace(/[?&]$/, ''); return u + (u.indexOf('?') >= 0 ? '&' : '?') + 'xmas=' + (on ? 1 : 0); }
  function libraryHTML(){
    const now = new Date(), on = fabXmas(now);
    const xm = `<p class="sd-xmas" id="tcXmas">🎄 <b>Christmas things</b> (the Christmas colour by numbers, carols on the keyboard and the Christmas special day) ${on ? 'are showing now' : 'are hidden now'}. They show from 15 November to 31 December and hide in January.
      <span class="st-row"><button type="button" class="btn small soft" data-xmaslink="1">Copy a link that shows them early</button><button type="button" class="btn small soft" data-xmaslink="0">Copy a link that hides them</button></span>
      <small>Open the link in a child’s viewer once. It lasts until 31 December, on that device only. Hiding them suits a child who doesn’t celebrate Christmas.</small></p>`;
    return `<div class="me-card" id="tcLibDays"><h2>📅 Special days</h2><p>Festivals and awareness days through the year, each with something to try in the app, a gentle version, a “with care” note where it’s needed, and links to the organisers’ and the BBC’s own resources. Children see the same cards under Special days in the Learning Hub.</p>${xm}
      <ul class="tc-pathlist">${ordered(now).map(x => `<li><span>${x.d.e} <b>${h(x.d.n)}</b> <small>${h(whenText(x.d, now))}</small></span><span class="st-row"><button type="button" class="btn small soft" data-sdlook="${h(x.d.id)}">Look inside</button><button type="button" class="btn small leaf" data-sdset="${h(x.d.id)}">Set it</button></span></li>`).join('')}</ul></div>`;
  }
  document.addEventListener('click', e => {
    const l = e.target.closest && e.target.closest('[data-sdlook]'); if(l){ e.preventDefault(); snd('tick'); open(l.dataset.sdlook, 'screen-teach'); return; }
    const x = e.target.closest && e.target.closest('[data-xmaslink]'); if(x){ e.preventDefault(); const u = xmasLink(x.dataset.xmaslink === '1');
      const done = () => { x.textContent = '✓ Copied'; setTimeout(() => { x.textContent = x.dataset.xmaslink === '1' ? 'Copy a link that shows them early' : 'Copy a link that hides them'; }, 1800); };
      try{ navigator.clipboard.writeText(u).then(done, () => { window.prompt('Copy this link', u); }); }catch(err){ try{ window.prompt('Copy this link', u); }catch(e2){} } return; }
    const s = e.target.closest && e.target.closest('[data-sdset]'); if(s){ e.preventDefault(); snd('tick'); try{ FabTeach.choose('a:day:' + s.dataset.sdset); window.scrollTo(0, 0); }catch(err){} }
  });

  /* round 59: the landing page says "Today is…" on a special day (or "On now" for one that lasts a few days) */
  function hookHub(now){
    const bar = document.querySelector('#screen-hub .ritual-bar'); if(!bar) return; let el = document.getElementById('hubToday');
    const on = ordered(now).find(x => x.n && x.n.now); if(!on){ if(el) el.remove(); return; }
    if(!el){ el = document.createElement('button'); el.type = 'button'; el.id = 'hubToday'; el.className = 'sd-today'; bar.insertAdjacentElement('afterend', el);
      el.addEventListener('click', () => { snd('tick'); open(el.dataset.id, 'screen-hub'); }); }
    el.dataset.id = on.d.id; el.innerHTML = `<i aria-hidden="true">${on.d.e}</i><span><b>${on.n.from === on.n.to ? 'Today is ' + h(on.d.n) : 'On now: ' + h(on.d.n)}</b> · something to try</span>`;
  }
  function init(){ build(); hookLearn(); addActs(); hookHub(); }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.FabDays = { xmas:fabXmas, xmasLink, hookHub, list:DAYS, next, whenText, ordered, soon, open, go, act, burrowHTML, libraryHTML, render };
})();
