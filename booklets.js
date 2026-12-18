/* booklets.js — Booklets: a second kind of learning beside the flightpaths (first version, 27 Nov 2026, late evening).
   Patrick, 23:10, with twelve of BMF's own resources attached: "I would not like to lose the power of this kind of teaching and
   learning. It demonstrates excellent pedagogy from AfL strategies, scaffolding, adaptive teaching and using rich resources. So now is
   the time to ensure there is a place for this type of learning within or as well as the Flightpath model".
   What a booklet is here:
     - a short run of PAGES, each a different kind of thinking (rate your confidence, watch a model then try its twin, quick questions,
       a hinge question, spot the mistake, choose your challenge, always-sometimes-never, an exit ticket);
     - never marked in front of the child: no ticks, no crosses, no timer, no score. The child answers and moves on;
     - read by the TEACHER afterwards (Teachers' area, Work (in the Teachers’ area)): confidence before and after, which hinge letter was chosen and
       the misconception that letter points to, and draft next steps. That is the assessment for learning.
   Two booklets are rebuilt as pages in the app (the Four Operations Check-Ins). The others are listed in the library with their pages, so
   one part can be set as a task and opened on the board from the teacher's own files, until BMF decides the files can sit in the app.
   Everything a child types stays in their own viewer, under their Fab code. Fab codes only. Drafts for a teacher to check.
   The pupil who makes the mistakes on "Spot the Mistake" is Pip, from Fab Fox World, so it can never share a name with a child.
   Loaded before burrow.js. */
(function(){
  'use strict';
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const snd = k => { try{ Sound[k](); }catch(e){} };
  const ls = { json(k, f){ try{ const v = JSON.parse(localStorage.getItem(k)); return v == null ? f : v; }catch(e){ return f; } }, set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} } };
  const CODE_RE = /^[a-z]{2,12}-\d{3}$/;
  const ic = (name, emoji) => { try{ if(window.FabIcon && FabIcon.names.includes(name)) return FabIcon.svg(name); }catch(e){} return `<span aria-hidden="true">${emoji}</span>`; };
  const OPS = { add:{ s:'+', n:'Adding', c:'#3F7D3A' }, sub:{ s:'−', n:'Subtracting', c:'#3F8FC4' }, mul:{ s:'×', n:'Multiplying', c:'#D9772B' }, div:{ s:'÷', n:'Dividing', c:'#8A5FB0' } };
  const OPK = ['add', 'sub', 'mul', 'div'];
  const SCALE = ['Not yet', 'A bit', 'Getting there', 'Confident', 'I could teach it!'];
  const LINE = 'line';

  /* ---------- the pages of the two check-ins (BMF's own booklets, rebuilt as pages) ---------- */
  const conf = (k, t, strap) => ({ kind:k === 'c1' ? 'conf' : 'exit', k, t, strap });
  const quick = (strap, rows) => ({ kind:'quick', t:'Quick Fire', strap, items:rows.map(r => ({ id:r[0], op:r[1], q:r[2], a:r[3] })) });
  const hinge = (n, rows) => ({ kind:'hinge', t:'Which Is Right? (' + n + ')', strap:'Choose A, B, C or D. Be ready to explain why!', items:rows.map(r => ({ op:r[0], q:r[1], opts:r[2], ok:r[3], why:r[4] })) });
  const levels = (M, S, H) => ({ kind:'levels', t:'Choose Your Challenge', strap:'Pick the level that feels right. You can move up or down!', lv:{ Mild:M, Spicy:S, Hot:H } });
  const asn = rows => ({ kind:'asn', t:'Always, Sometimes or Never?', strap:'Decide, then prove it with an example.', items:rows.map(r => ({ q:r[0], a:r[1], why:r[2] })) });
  /* 1 Dec (Patrick): the modelling canvas is on the page, with success criteria the child can follow while they work */
  const MODEL_SC = { add:['I line up the digits by place value', 'I add the ones first, then tens, then hundreds', 'I carry 10 into the next column'], sub:['I line up the digits by place value', 'I subtract the ones first', 'I exchange when the top digit is smaller'],
    mul:['I estimate first', 'I multiply the ones, then the tens', 'I carry when the answer is 10 or more'], div:['I divide each digit, starting from the left', 'I carry the remainder to the next digit', 'I check by multiplying'] };
  const model = (op, t, ido, col, steps, you, a) => ({ kind:'model', t:'Watch Me: ' + t, strap:'Follow the steps. Then try the one on the right.', op, ido, col, steps, you, a, pad:true, padT:'Show me, then try it', sc:MODEL_SC[op] });
  const NEXT = [
    ['over', 'Confident at the start but not yet right', 'Over-confident: check understanding before speed; ask “prove it”.'],
    ['under', 'Right answers but low confidence', 'Under-confident: praise specifically; nudge up a challenge level.'],
    ['hard', 'Slips only on the harder questions', 'Secure facts; focus on written methods (exchanging, carrying).'],
    ['facts', 'Slips on × and ÷ facts', 'Times-table gap: target 2, 5, 10, then 3, 4, 8.'],
    ['found', 'Slips on the easier + and − questions', 'Go back to the foundations before column methods: the My Number Toolkit booklet (counting on and counting back first).'],
    ['hinge', 'A hinge letter that is not the right one', 'Look at what that letter tells you (above). The same letter from several children means re-teach that misconception as a group, with place value counters.']
  ];
  const Y34 = { afl:true, harder:'four-ops-y56', id:'four-ops-y34', t:'Four Operations Check-In: Year 3/4', short:'Four Operations Check-In (Y3/4)', sub:'Maths', st:['lks2'], app:true, time:'About 30 minutes',
    about:'Assessment for learning in eight short pages: confidence, quick questions, hinge questions, spot the mistake, choose your challenge and an exit ticket. Pages 1 and 8 bookend the session, so you can compare confidence before and after.',
    pages:[
      conf('c1', 'Four Operations Check-In', 'How confident do you feel? Tap a number for each one.'),
      quick('Have a go at all eight. It’s fine to leave one if you’re stuck!', [['A', 'add', '46 + 23', 69], ['B', 'add', '264 + 158', 422], ['C', 'sub', '85 − 32', 53], ['D', 'sub', '503 − 246', 257], ['E', 'mul', '6 × 4', 24], ['F', 'mul', '32 × 3', 96], ['G', 'div', '24 ÷ 3', 8], ['H', 'div', '96 ÷ 3', 32]]),
      hinge(1, [['add', '358 + 167', ['415', '525', '425', '625'], 'B', ['No carrying at all', 'Correct', 'Carried to tens, not to hundreds', 'Carried too much']],
        ['sub', '402 − 157', ['355', '345', '245', '255'], 'C', ['Smaller digit from larger in each column', 'Exchanged but didn’t reduce the hundreds', 'Correct', 'Exchanged for the ones but didn’t reduce the tens']]]),
      hinge(2, [['mul', '23 × 4', ['812', '82', '27', '92'], 'D', ['8 and 12 written side by side (place value)', 'Multiplied the tens, added the ones', 'Added instead of multiplied', 'Correct']],
        ['div', '84 ÷ 4', ['336', '21', '20', '80'], 'B', ['Multiplied instead of divided', 'Correct', 'Divided the tens, missed the ones', 'Subtracted instead of divided']]]),
      { kind:'mistake', t:'Spot the Mistake', strap:'Pip has made a mistake in each one. Can you find it and fix it?', items:[
        { id:'m1', head:'Pip’s working', col:[['', '2', '4', '7'], ['+', '1', '3', '5'], LINE, { bad:['', '3', '7', '2'] }], fix:'247 + 135 = 382 (Pip forgot to carry the 1 ten)' },
        { id:'m2', head:'Pip’s answers', lines:[['6 × 7 = ', '48'], ['56 ÷ 7 = ', '9']], fix:'6 × 7 = 42 (Pip did 6 × 8) · 56 ÷ 7 = 8' }] },
      levels([['34 + 25', 59], ['68 − 23', 45], ['5 × 3', 15], ['20 ÷ 5', 4]], [['368 + 145', 513], ['563 − 248', 315], ['7 × 8', 56], ['72 ÷ 6', 12]], [['2,476 + 1,385', 3861], ['5,003 − 1,267', 3736], ['46 × 7', 322], ['96 ÷ 4', 24]]),
      asn([['If you add two odd numbers, the answer is odd.', 'never', 'it is always even'], ['Multiplying makes a number bigger.', 'sometimes', 'not × 1 or × 0'], ['You can add numbers in any order.', 'always', ''], ['Half of an even number is even.', 'sometimes', 'half of 6 is 3']]),
      conf('c8', 'Exit Ticket', 'How do you feel now? Tap again, then answer the questions below.')
    ],
    run:{ head:['Page', 'Activity', 'Time', 'What it tells you', 'How to run it'], rows:[
      ['1', 'Confidence check-in', '2 min', 'Self-belief per operation', 'Private: in the app each child taps on their own viewer'],
      ['2', 'Quick Fire', '6 min', 'Accuracy, easy (A C E G) vs harder (B D F H)', 'Scan, don’t mark'],
      ['3–4', 'Which Is Right? (hinge questions)', '5 min', 'The exact misconception, from the letter chosen', 'All choose A–D at once on 3, 2, 1'],
      ['5', 'Spot the Mistake', '4 min', 'Can they reason, not just calculate?', 'Talk partners, then share'],
      ['6', 'Choose Your Challenge', '8 min', 'Where they place themselves; accuracy at that level', 'Let them choose; nudge up or down'],
      ['7', 'Always, Sometimes, Never', '3 min', 'Depth: reasoning and proof', 'Early finishers or whole-class talk'],
      ['8', 'Exit ticket', '2 min', 'Confidence change; what they want help with', 'Private; compare with page 1']] } };
  const Y56 = { afl:true, id:'four-ops-y56', t:'Four Operations Check-In: Year 5/6', short:'Four Operations Check-In (Y5/6)', sub:'Maths', st:['uks2'], app:true, time:'About 30 to 40 minutes',
    about:'The same check-in for older children, with four Watch Me pages (I do, we do, you do) for column addition and subtraction, long multiplication and short division. You won’t need every page: use the confidence check to choose which Watch Me pages to start with.',
    pages:[
      conf('c1', 'Four Operations Check-In', 'How confident do you feel? Tap a number for each one.'),
      model('add', 'Column Addition', '4,786 + 2,357', [['', '4', '7', '8', '6'], ['+', '2', '3', '5', '7'], LINE, { ans:['', '7', '1', '4', '3'] }, { small:['', '1', '1', '1', ''] }],
        ['Line up the digits: ones under ones.', 'Start with the ones: 6 + 7 = 13. Write 3, carry 1 under the tens.', 'Tens: 8 + 5 + 1 = 14. Write 4, carry 1.', 'Hundreds: 7 + 3 + 1 = 11. Write 1, carry 1.', 'Thousands: 4 + 2 + 1 = 7. Answer: 7,143'], '3,568 + 2,475', 6043),
      model('sub', 'Column Subtraction', '6,042 − 2,758', [{ small:['', '5', '9', '13', '12'] }, { strike:['', '6', '0', '4', '2'] }, ['−', '2', '7', '5', '8'], LINE, { ans:['', '3', '2', '8', '4'] }],
        ['Ones: 2 − 8? Not enough. Exchange 1 ten: 2 becomes 12, 4 tens becomes 3.', 'Tens: 3 − 5? Not enough. The hundreds is 0, so exchange from the thousands: 6 becomes 5, 0 hundreds becomes 10.', 'Exchange 1 hundred into tens: 10 becomes 9, 3 tens becomes 13.', 'Now subtract: 12 − 8 = 4, 13 − 5 = 8, 9 − 7 = 2, 5 − 2 = 3. Answer: 3,284'], '5,031 − 1,846', 3185),
      model('mul', 'Long Multiplication', '34 × 26', [['', '', '3', '4'], ['×', '', '2', '6'], LINE, ['', '2', '0', '4'], ['', '6', '8', '0'], LINE, { ans:['', '8', '8', '4'] }],
        ['Multiply by the ones (6): 34 × 6 = 204.', 'Multiply by the tens (20): put a 0 in the ones first, then 34 × 2 = 68. Row: 680.', 'Add the two rows: 204 + 680 = 884.', 'Check: 34 × 26 is about 30 × 30 = 900. Close!'], '43 × 25', 1075),
      model('div', 'Short Division', '1,365 ÷ 5', [{ ans:['', '0', '2', '7', '3'] }, { bus:['5', '1', ['1', '3'], ['3', '6'], ['1', '5']] }],
        ['How many 5s in 1? 0. Carry the 1 to the next digit: 13.', 'How many 5s in 13? 2 (10), remainder 3. Carry 3: 36.', 'How many 5s in 36? 7 (35), remainder 1. Carry 1: 15.', 'How many 5s in 15? 3. Answer: 273. Check: 273 × 5 = 1,365.'], '2,184 ÷ 6', 364),
      quick('Have a go at all eight. Use the Watch Me pages if you need them!', [['A', 'add', '3,456 + 2,138', 5594], ['B', 'add', '48,275 + 16,947', 65222], ['C', 'sub', '8,764 − 3,421', 5343], ['D', 'sub', '50,006 − 18,457', 31549], ['E', 'mul', '243 × 6', 1458], ['F', 'mul', '47 × 36', 1692], ['G', 'div', '852 ÷ 4', 213], ['H', 'div', '2,415 ÷ 7', 345]]),
      hinge(1, [['add', '6,758 + 3,476', ['9,124', '10,234', '10,134', '9,234'], 'B', ['No carrying at all', 'Correct', 'Missed the carry into the hundreds', 'Missed the carry into the thousands']],
        ['sub', '7,003 − 2,467', ['5,464', '4,536', '5,536', '4,646'], 'B', ['Smaller digit from larger in each column', 'Correct', 'Exchanged but didn’t reduce the thousands', 'Made each zero a 10, not a 9']]]),
      hinge(2, [['mul', '46 × 23', ['230', '1,058', '818', '69'], 'B', ['Missed the placeholder zero (138 + 92)', 'Correct', 'Tens × tens and ones × ones only', 'Added instead']],
        ['div', '1,365 ÷ 5', ['211', '6,825', '273', '1,360'], 'C', ['Dropped the remainders', 'Multiplied instead', 'Correct', 'Subtracted instead']]]),
      { kind:'mistake', t:'Spot the Mistake', strap:'Pip has made a mistake in each one. Can you find it and fix it?', items:[
        { id:'m1', head:'Pip’s working', col:[['', '', '3', '4'], ['×', '', '2', '6'], LINE, ['', '2', '0', '4'], { bad:['', '', '6', '8'] }, LINE, { bad:['', '2', '7', '2'] }], fix:'34 × 26: the second row should be 680 (Pip missed the zero), so 884' },
        { id:'m2', head:'Pip’s answers', lines:[['7,000 − 1 = ', '6,000'], ['0.5 × 10 = ', '0.50']], fix:'7,000 − 1 = 6,999 · 0.5 × 10 = 5' }] },
      levels([['2,345 + 1,432', 3777], ['5,678 − 2,345', 3333], ['34 × 5', 170], ['96 ÷ 4', 24]], [['37,486 + 25,768', 63254], ['40,005 − 16,738', 23267], ['324 × 7', 2268], ['1,728 ÷ 6', 288]], [['3.7 + 12.48', 16.18], ['10 − 3.46', 6.54], ['156 × 47', 7332], ['4,536 ÷ 12', 378]]),
      asn([['Odd number × odd number gives an odd answer.', 'always', ''], ['Multiplying by 10 just adds a zero.', 'sometimes', '0.5 × 10 = 5'], ['Dividing makes a number smaller.', 'sometimes', 'not ÷ 1 or ÷ 0.5'], ['Two odd numbers add to make an odd number.', 'never', '']]),
      conf('c8', 'Exit Ticket', 'How do you feel now? Tap again, then answer below.')
    ],
    run:{ head:['Page', 'Activity', 'Use it to…'], rows:[
      ['1', 'Confidence check-in', 'Spot any operation rated 1–2: start with that Watch Me page'],
      ['2–5', 'Watch Me models: column +, column −, long ×, short ÷', 'I do (talk through the steps) → We do (start the twin together) → You do (finish alone)'],
      ['6', 'Quick Fire', 'Check accuracy: A C E G easier, B D F H harder'],
      ['7–8', 'Which Is Right?', 'Diagnose the misconception from the letter chosen'],
      ['9', 'Spot the Mistake', 'Check reasoning: can they explain why Pip is wrong?'],
      ['10', 'Choose Your Challenge', 'See where they place themselves; Hot adds decimals'],
      ['11', 'Always, Sometimes, Never', 'Stretch and reasoning; good for confident moments'],
      ['12', 'Exit ticket', 'Compare confidence with page 1']],
      say:[['Estimate first, every time', '“Roughly how big will the answer be?” (gives them a way to check)'], ['Narrate your thinking on the Watch Me page', '“I always start with the ones. 6 add 7 is 13…”'], ['Do the first step of the twin together', '“You tell me the ones, I’ll write it.”'], ['Let them finish alone; praise the method, not just the answer', '“You exchanged really carefully there.”']] } };

  /* ---------- the library: BMF's booklets. Those not yet rebuilt as pages are opened on the board from the teacher's own files ---------- */
  const board = (id, t, sub, st, pages, about, care) => ({ id, t, short:t, sub, st, app:false, about, care:care || '', parts:pages });
  /* My Number Toolkit, rebuilt as pages (Patrick, 28 Nov: "Yes"). Watch me → Let's do it together → My turn, one strategy at a time. */
  const W = 'Watch me', G = 'Let’s do it together', M = 'My turn';
  const TOOLS = ['Ten frame', 'Count on', 'Count back', 'Part-whole', 'Count up'], FACES = ['Tricky', 'Getting there', 'Got it'];
  const TOOLKIT = { id:'number-toolkit', t:'My Number Toolkit: tools to add and take away', short:'My Number Toolkit', sub:'Maths', st:['ks1', 'lks2'], app:true, time:'Two or three pages a session',
    about:'Back to the foundations, one strategy at a time: Watch me → Let’s do it together → My turn. For any class where counting is not yet secure. Pages 3 and 4 (counting on and counting back) are the priority.',
    notes:['Watch me: you model and say every step aloud. Together: share the pen. My turn: they finish alone; one question is enough on a low-energy day.', 'Use real objects beside the screen: fingers, counters, bricks, coins.', 'Say teen numbers as “ten and two” for 12, so the 1 (the ten) is written first. Praise noticing and fixing a reversal.', 'Note which tool they choose on page 8: it shows the strategy they trust.', 'Next steps, only when secure: number bonds to 10 and 20 recalled, not counted; bridging through 10 (8 + 5 = 8 + 2 + 3); tens and ones; then column methods, with real objects first.'],
    pages:[
      { kind:'steps', t:'Counting Warm-Up', strap:'Say each number out loud as you point to it.', s:'Counting', parts:[
        { h:G, say:'Count forwards. Fill in the missing numbers.', seq:[0, 1, 2, 3, '_4', 5, 6, 7, '_8', 9, 10, '_11', 12, 13, 14, '_15', 16, 17, 18, '_19', 20] },
        { h:M, say:'Count backwards. Say them as you go: twenty, nineteen, eighteen…', seq:[20, 19, 18, '_17', 16, 15, 14, '_13', 12, 11, 10, '_9', 8, 7, '_6', 5, 4, 3, '_2', 1, 0] },
        { h:M, say:'Tap the right one. Read it out loud first!', items:[{ q:'twelve', a:'12', opts:['12', '21'] }, { q:'thirteen', a:'13', opts:['31', '13'] }, { q:'fifteen', a:'15', opts:['15', '51'] }] }] },
      { kind:'steps', t:'Ten Frames', strap:'How many dots? How many more to make 10?', s:'Number bonds to 10', parts:[
        { h:W, aid:{ type:'frame', n:7 }, say:'I can see 7 dots. There are 3 empty spaces. So 7 + 3 = 10. Say: “5 on the top row, and 2 more makes 7.”' },
        { h:G, aid:{ type:'frame', n:6 }, items:[{ q:'How many dots?', a:6 }, { q:'How many more to make 10?', a:4 }] },
        { h:G, aid:{ type:'frame', n:9 }, items:[{ q:'How many dots?', a:9 }, { q:'How many more to make 10?', a:1 }] },
        { h:M, say:'Finish the sums. You can draw the dots on paper first.', items:[{ q:'4 + ? = 10', a:6 }, { q:'8 + ? = 10', a:2 }] }] },
      { kind:'steps', t:'Counting On', strap:'Start at the bigger number. Hop forwards.', s:'Counting on', parts:[
        { h:W, aid:{ type:'line', from:0, to:10, at:5, hop:3 }, say:'5 + 3: I put 5 in my head, then hop on 3: 6, 7, 8. So 5 + 3 = 8' },
        { h:G, aid:{ type:'line', from:0, to:10, at:6, hop:1 }, say:'6 + 4: We start at 6. I’ve done the first hop. Can you do the rest?', items:[{ q:'6 + 4', a:10 }] },
        { h:M, aid:{ type:'line', from:0, to:12 }, items:[{ q:'7 + 2', a:9 }, { q:'9 + 3', a:12 }] }] },
      { kind:'steps', t:'Counting Back', strap:'Take away means hop backwards. Count the hops.', s:'Counting back', parts:[
        { h:W, aid:{ type:'line', from:0, to:10, at:9, hop:-3 }, say:'9 − 3: I start on 9. I hop back 3 times: 8, 7, 6. So 9 − 3 = 6' },
        { h:G, aid:{ type:'line', from:0, to:20 }, say:'12 − 3: Put your finger on 12. Hold up 3 fingers and fold one down for each hop.', items:[{ q:'12 − 3', a:9 }] },
        { h:M, aid:{ type:'line', from:0, to:17 }, items:[{ q:'10 − 3', a:7 }, { q:'7 − 3', a:4 }, { q:'15 − 3', a:12 }] }] },
      { kind:'steps', t:'Jumping Back in 3s', strap:'Every jump goes back 3. Use your fingers to help.', s:'Counting back', parts:[
        { h:W, aid:{ type:'line', from:0, to:20, at:20, hop:-3 }, say:'Start at 20. Count back 3 each time: 19, 18, 17. Land on 17! Then again from 17…' },
        { h:G, say:'Keep jumping back 3. Fill in where we land.', seq:[20, 17, 14, '_11', '_8', '_5', '_2'] },
        { h:M, say:'Which number is 3 less?', items:[{ q:'3 less than 6', a:3 }, { q:'3 less than 10', a:7 }, { q:'3 less than 13', a:10 }] },
        { h:'Ready for more?', say:'What do you notice? 20, 17, 14, 11… Can you see a pattern? Tell your teacher.' }] },
      { kind:'steps', t:'Part-Whole', strap:'Two parts make the whole. One picture, four number sentences!', s:'Part-whole', parts:[
        { h:W, aid:{ type:'pw', w:10, a:7, b:3 }, say:'7 + 3 = 10 · 3 + 7 = 10 · 10 − 3 = 7 · 10 − 7 = 3' },
        { h:G, aid:{ type:'pw', w:9, a:6, b:'?' }, say:'What is the missing part? Use your fingers: 6 and how many more make 9?', items:[{ q:'9 − 6', a:3 }] },
        { h:M, aid:{ type:'pw', w:8, a:5, b:'?' }, say:'Find the missing part. Then write the four number sentences.', items:[{ q:'The missing part', a:3 }, { q:'5 + 3', a:8 }, { q:'3 + 5', a:8 }, { q:'8 − 5', a:3 }, { q:'8 − 3', a:5 }] }] },
      { kind:'steps', t:'Counting Up', strap:'When the numbers are close together, count up from the smaller one.', s:'Counting up', parts:[
        { h:W, aid:{ type:'line', from:0, to:15, at:9, hop:2 }, say:'11 − 9: 9 and 11 are close! I start on 9 and count up to 11: 10, 11. That’s 2 hops. So 11 − 9 = 2' },
        { h:G, aid:{ type:'line', from:0, to:15 }, say:'13 − 10: Start on 10. Hop up until you reach 13. Count the hops together.', items:[{ q:'13 − 10', a:3 }] },
        { h:M, aid:{ type:'line', from:10, to:20 }, items:[{ q:'15 − 12', a:3 }, { q:'20 − 17', a:3 }] }] },
      { kind:'steps', t:'Choose Your Tool', strap:'Pick the tool that helps you most. There’s no wrong choice!', parts:[
        { h:'Warm', items:[{ q:'6 + 3', a:9 }, { q:'My tool for 6 + 3', opts:TOOLS }, { q:'8 − 3', a:5 }, { q:'My tool for 8 − 3', opts:TOOLS }] },
        { h:'Warmer', items:[{ q:'14 − 3', a:11 }, { q:'My tool for 14 − 3', opts:TOOLS }, { q:'7 + 5', a:12 }, { q:'My tool for 7 + 5', opts:TOOLS }] },
        { h:'Hot', items:[{ q:'16 − 13', a:3 }, { q:'My tool for 16 − 13', opts:TOOLS }, { q:'12 − 4', a:8 }, { q:'My tool for 12 − 4', opts:TOOLS }] }] },
      { kind:'steps', t:'How Did I Get On?', strap:'Tap the words that match how you feel.', parts:[
        { h:'How it felt', items:['Counting forwards and back', 'Ten frames', 'Counting on', 'Counting back', 'Part-whole', 'Counting up'].map(q => ({ q, opts:FACES })) },
        { h:'In my own words', items:[{ q:'My favourite tool is…' }, { q:'Something I want to practise again:' }] }] }
    ] };
  /* ---------- A Christmas Carol, Year 3/4 (Adventurers): sessions 1 and 2 of a 12-session unit. Patrick, 28 Nov: "imagine having a
     group of Y3/4s ... around 12 English sessions a half term ... a booklet on A Christmas Carol". The text is Dickens's own (1843, out
     of copyright), cut down but not rewritten. Kept gentle: these two sessions use only the description of Scrooge and the scene in the
     counting-house. Marley's death, the ghosts and Tiny Tim's illness come later in the unit and are flagged in the outline. ---------- */
  const CC_ROWS = ['Reading an old story', 'Finding answers in the text', 'Describing a character'];
  const CC_LOW = 'Tired? One sentence is plenty. Or say it aloud and your teacher will write it for you.';
  const CAROL = { id:'christmas-carol-y34', t:'A Christmas Carol: Meet Scrooge (sessions 1 and 2)', short:'A Christmas Carol: Meet Scrooge', sub:'English', st:['lks2'], app:true, time:'Two English sessions of about 25 minutes',
    about:'The first two of twelve sessions on A Christmas Carol for Year 3/4. Each session has a warm start, a short piece of Dickens’s own words with a word bank, questions at three levels that the child chooses, a short piece of writing with starters and a checklist, and a clear place to stop. The 12-session outline is in the teacher notes.',
    care:'These two sessions stay with Scrooge and his nephew. The famous opening line about Marley is left out of the child’s text. Later sessions meet ghosts, a lonely childhood and Tiny Tim’s illness: the outline flags each one and gives a gentler path.',
    notes:['Session 1 is pages 1 to 5 and session 2 is pages 6 to 10. Each session ends on a page that says it is a good place to stop.', 'Read the text aloud first (I do), read it again together (we do), then let each child choose their questions (you do). “Read it to me” reads the page for a child working alone.', 'The three question levels are Find it (facts in the text), Think about it (working things out) and Dig deeper (why Dickens wrote it that way). Any level is a good choice; children can change level.', 'Writing is never marked by the app. You read it under Work (in the Teachers’ area), with the checklist the child ticked.'],
    run:{ head:['Page', 'What it is', 'What to look for'], rows:[
      ['1', 'Confidence before', 'A child who marks 1 or 2 for reading an old story: read every extract aloud to them'],
      ['2', 'Old words before we read', 'Counting-house, clerk and humbug are needed for both sessions'],
      ['3', 'Read: Scrooge', 'Can they tell what Scrooge looks like (Find it) from what he is like (Think about it)?'],
      ['4', 'Write: describe Scrooge', 'One sentence is success. Look for a describing word lifted from Dickens'],
      ['5', 'What do we know so far?', 'End of session 1. The prediction is a guess: every answer is welcome'],
      ['6', 'Remember Scrooge?', 'A warm, easy start to session 2. Good for a child who missed session 1: read page 3 together first'],
      ['7', 'Read: in the counting-house', 'Do they see that Scrooge will not spend money even on coal?'],
      ['8', 'Say it like Scrooge', 'Reading aloud in two voices. A tired child can listen and choose'],
      ['9', 'Write: what is Scrooge thinking?', 'Does the thought sound like Scrooge? This is early inference of a character’s thoughts'],
      ['10', 'Confidence after', 'End of session 2. Compare with page 1'] ] },
    unit:{ head:['Session', 'What happens', 'Reading or writing focus (National Curriculum, Year 3/4: please check the wording)', 'A piece to keep', 'With care'], rows:[
      ['1', 'Meet Scrooge: Dickens’s description', 'Drawing inferences about characters; discussing words and phrases that capture the reader’s interest', 'Two or three sentences describing Scrooge', 'Opening line about Marley left out'],
      ['2', 'The counting-house: “Bah! Humbug!”', 'Inferring characters’ feelings, thoughts and motives from their actions; reading aloud with intonation', 'What Scrooge is thinking', '–'],
      ['3', 'The two gentlemen, and Bob Cratchit asks for Christmas Day', 'Justifying inferences with evidence', '“Scrooge at the start”: a character profile', 'Leave out Scrooge’s line about the “surplus population”'],
      ['4', 'A visit from Marley: a warning from an old friend', 'Predicting what might happen from details stated and implied', 'A prediction, and a paper chain of kind links (Studio: Kindness chain)', 'A ghost, and a friend who has died. Tell it as a warning given out of friendship; keep the chains, drop the wailing phantoms'],
      ['5', 'Christmas Past: young Scrooge, and Fezziwig’s party', 'Identifying main ideas and summarising', 'Three sentences: what Scrooge sees and how he feels', 'A boy left alone at school at Christmas may feel close to home. Move quickly to Fezziwig’s party'],
      ['6', 'Writing: Fezziwig’s party', 'Creating settings; expanded noun phrases; fronted adverbials', 'A setting description using the senses', '–'],
      ['7', 'Christmas Present: the Cratchits’ dinner', 'Inferring feelings; comparing characters', 'Same but different: Scrooge’s Christmas and the Cratchits’', 'Tiny Tim is unwell and uses a crutch. Tell the children early that Dickens says Tiny Tim “did NOT die”. Leave out Scrooge’s question about whether he will live'],
      ['8', 'Writing: talk at the Cratchits’ table', 'Using and punctuating direct speech with inverted commas', 'Four lines of conversation', '–'],
      ['9', 'Christmas Yet to Come: a future nobody wants', 'Predicting; discussing how a character feels', 'Scrooge’s promise, in one sentence', 'This part has a death in the family and a gravestone. Gentler path: you tell it in two sentences (“The last spirit shows Scrooge a sad future. He begs for the chance to change”) and go straight to the morning'],
      ['10', 'Christmas morning: Scrooge changes', 'Identifying how language contributes to meaning; evidence for how a character has changed', 'Then and now: a two-column chart of Scrooge', '–'],
      ['11', 'Outcome piece: plan and draft', 'Discussing similar writing; composing and rehearsing sentences orally; organising paragraphs around a theme', 'Choose one: Scrooge’s diary for Christmas morning; a letter to his nephew; or a before-and-after poster with captions (the low-energy choice)', '–'],
      ['12', 'Finish, check and share', 'Proofreading; assessing their own writing; reading their writing aloud', 'The finished outcome piece, read or shown to the group', 'Sharing is a choice. A child can ask you to read theirs'] ],
      note:'Twelve sessions is about two a week for a half term. A child who misses sessions still has a finished piece from every session they attend, and sessions 1, 2, 7 and 10 on their own tell the whole story. Only sessions 1 and 2 are built as pages so far.' },
    pages:[
      { kind:'conf', k:'c1', t:'How confident do you feel?', strap:'There are no wrong answers. Tap a number for each line.', rows:CC_ROWS },
      { kind:'steps', t:'Old words before we read', strap:'This story is nearly 200 years old, so some of its words are old too.', s:'Vocabulary', parts:[
        { h:W, say:'This story is called A Christmas Carol. Charles Dickens wrote it in 1843, in Victorian times. It is set in London, in a cold winter. Let’s meet three old words first.' },
        { h:G, say:'Choose what each word means.', items:[
          { q:'A counting-house is…', opts:['an office where money is counted', 'a house with lots of rooms', 'a shop that sells clocks'], a:'an office where money is counted' },
          { q:'A clerk is…', opts:['a kind of coat', 'someone who writes and keeps records in an office', 'a cold wind'], a:'someone who writes and keeps records in an office' },
          { q:'“Humbug!” means…', opts:['Nonsense!', 'Hooray!', 'Hello!'], a:'Nonsense!' } ] } ] },
      { kind:'read', t:'Read: Scrooge', strap:'Listen first, then read it together. What kind of man is Scrooge?', src:'From A Christmas Carol by Charles Dickens, 1843 (made shorter).',
        body:['Oh! But he was a tight-fisted hand at the grindstone, Scrooge! A squeezing, wrenching, grasping, scraping, clutching, covetous old sinner!', 'Hard and sharp as flint, secret, and self-contained, and solitary as an oyster.', 'The cold within him froze his old features, nipped his pointed nose, shrivelled his cheek, made his eyes red, his thin lips blue.', 'He carried his own low temperature always about with him, and didn’t thaw it one degree at Christmas.', 'Nobody ever stopped him in the street to say, with gladsome looks, “My dear Scrooge, how are you?”'],
        words:[['tight-fisted', 'mean with money'], ['covetous', 'always wanting more'], ['flint', 'a very hard stone'], ['solitary', 'alone'], ['shrivelled', 'dried up and wrinkled'], ['thaw', 'warm up and melt'], ['gladsome', 'cheerful']],
        lv:{ 'Find it':[ { q:'What colour were Scrooge’s thin lips?', opts:['red', 'blue', 'white'], a:'blue', s:'Reading: finding facts' }, { q:'Which creature is Scrooge compared to?', opts:['an oyster', 'a fox', 'a robin'], a:'an oyster', s:'Reading: finding facts' }, { q:'Did people stop Scrooge in the street to say hello?', opts:['Yes', 'No'], a:'No', s:'Reading: finding facts' } ],
          'Think about it':[ { q:'“Tight-fisted” tells us that Scrooge…', opts:['does not like to share his money', 'has strong hands', 'likes to fight'], a:'does not like to share his money', s:'Reading: working things out' }, { q:'Why does nobody stop to talk to Scrooge?', opts:['He is cold and unfriendly to people', 'He walks too fast', 'Nobody knows him'], a:'He is cold and unfriendly to people', s:'Reading: working things out' }, { q:'Which word tells us Scrooge likes to be alone?', opts:['solitary', 'gladsome', 'thaw'], a:'solitary', s:'Reading: working things out' } ],
          'Dig deeper':[ { q:'Dickens says the cold is “within” Scrooge. What is cold about him?', opts:['His feelings towards other people', 'His dinner', 'Only his house'], a:'His feelings towards other people', s:'Reading: the writer’s choices' }, { q:'Why do you think Dickens chose an oyster? Tell me your idea.' }, { q:'Which describing word is your favourite, and why?' } ] } },
      { kind:'write', t:'Write: describe Scrooge', strap:'Now you are the writer. A sentence is enough to begin.', task:'Write two or three sentences to describe Scrooge. What does he look like? What is he like inside?',
        model:['Scrooge is a cold, mean old man. His nose is pointed and his thin lips are blue. He is as solitary as an oyster because he does not want any friends.'],
        stems:['Scrooge is', 'He looks', 'His face is', 'He is as solitary as', 'Nobody talks to him because'], bank:['mean', 'cold', 'grumpy', 'solitary', 'tight-fisted', 'pointed nose', 'thin lips', 'unfriendly'],
        sc:['I wrote about how Scrooge looks', 'I wrote about what Scrooge is like', 'I used a word from the word bank', 'I checked my capital letters and full stops'], low:CC_LOW },
      { kind:'steps', t:'What do we know so far?', strap:'This is the end of session 1. A good place to stop.', s:'Reading: working things out', fin:'If you finish: open the Make More FAB Studio and draw Scrooge with his pointed nose and thin blue lips.', parts:[
        { h:M, say:'Two quick things, then you are done for today.', items:[ { q:'Which word best describes Scrooge so far?', opts:['kind', 'mean', 'jolly'], a:'mean' }, { q:'What do you think might happen to Scrooge? It is only a guess, so any idea is a good one.' } ] } ] },
      { kind:'steps', t:'Remember Scrooge?', strap:'Welcome back. Let’s warm up with what we already know.', s:'Remembering', parts:[
        { h:G, say:'Last time we met Scrooge. What do you remember?', items:[ { q:'Scrooge was as solitary as an…', opts:['oyster', 'owl', 'otter'], a:'oyster' }, { q:'Who wrote A Christmas Carol?', opts:['Charles Dickens', 'Queen Victoria', 'Fab Fox'], a:'Charles Dickens' }, { q:'Tell me one thing you remember about Scrooge.' } ] } ] },
      { kind:'read', t:'Read: in the counting-house', strap:'It is Christmas Eve. Listen for two very different voices.', src:'From A Christmas Carol by Charles Dickens, 1843 (made shorter).',
        body:['Once upon a time, of all the good days in the year, on Christmas Eve, old Scrooge sat busy in his counting-house. It was cold, bleak, biting weather.', 'The door of Scrooge’s counting-house was open that he might keep his eye upon his clerk, who in a dismal little cell beyond was copying letters. Scrooge had a very small fire, but the clerk’s fire was so very much smaller that it looked like one coal.', '“A merry Christmas, uncle!” cried a cheerful voice. It was the voice of Scrooge’s nephew.', '“Bah!” said Scrooge. “Humbug!”', '“Christmas a humbug, uncle!” said Scrooge’s nephew. “You don’t mean that, I am sure?”', '“I do,” said Scrooge. “Merry Christmas! What right have you to be merry? You’re poor enough.”', '“Come, then,” returned the nephew gaily. “What right have you to be dismal? You’re rich enough.”', '“Don’t be angry, uncle. Come! Dine with us to-morrow.”', '“Good afternoon,” said Scrooge.'],
        words:[['bleak', 'cold and miserable'], ['dismal', 'gloomy and sad'], ['cell', 'a tiny room'], ['nephew', 'the son of your brother or sister'], ['gaily', 'cheerfully'], ['dine', 'eat dinner']],
        lv:{ 'Find it':[ { q:'What day is it in the story?', opts:['Christmas Eve', 'Christmas Day', 'New Year’s Day'], a:'Christmas Eve', s:'Reading: finding facts' }, { q:'Who comes to visit Scrooge?', opts:['his nephew', 'his clerk', 'a robin'], a:'his nephew', s:'Reading: finding facts' }, { q:'What does Scrooge say about Christmas?', opts:['“Bah! Humbug!”', '“A merry Christmas!”', '“Dine with us!”'], a:'“Bah! Humbug!”', s:'Reading: finding facts' } ],
          'Think about it':[ { q:'The clerk’s fire looks like one coal. What does that tell us about Scrooge?', opts:['He will not spend money to keep his clerk warm', 'He likes small fires', 'He has run out of coal'], a:'He will not spend money to keep his clerk warm', s:'Reading: working things out' }, { q:'How does the nephew feel about Christmas?', opts:['He loves it', 'He does not like it', 'He has forgotten it'], a:'He loves it', s:'Reading: working things out' }, { q:'Scrooge says “Good afternoon.” What does he really mean?', opts:['Please go away', 'Please stay for tea', 'What a lovely day'], a:'Please go away', s:'Reading: working things out' } ],
          'Dig deeper':[ { q:'The nephew is poor but merry. Scrooge is rich but dismal. What is Dickens showing us?', opts:['Money does not make you happy', 'Rich people are always sad', 'Poor people are always happy'], a:'Money does not make you happy', s:'Reading: the writer’s choices' }, { q:'Why does Scrooge keep his door open? What does that tell you about him?' }, { q:'If you were the nephew, what would you say to Scrooge next?' } ] } },
      { kind:'steps', t:'Say it like Scrooge', strap:'Scrooge is low and grumpy. His nephew is bright and cheerful.', s:'Reading aloud', parts:[
        { h:W, say:'Listen to how your teacher reads Scrooge, low and grumpy, and then the nephew, bright and cheerful.' },
        { h:G, say:'Read each line aloud in the right voice. Then choose who said it. Tired? Listen, and just choose.', items:[ { q:'“What right have you to be merry?”', opts:['Scrooge', 'The nephew'], a:'Scrooge' }, { q:'“Don’t be angry, uncle. Come! Dine with us to-morrow.”', opts:['Scrooge', 'The nephew'], a:'The nephew' }, { q:'“Bah! Humbug!”', opts:['Scrooge', 'The nephew'], a:'Scrooge' } ] } ] },
      { kind:'write', t:'Write: what is Scrooge thinking?', strap:'Step inside Scrooge’s head for a moment.', task:'The nephew has just said “A merry Christmas, uncle!” Write what Scrooge might be thinking.',
        model:['“Christmas again!” thinks Scrooge. “Everybody wants a day off and a big dinner. What a waste of money! I wish they would all leave me alone with my work.”'],
        stems:['Scrooge thinks', '“Humbug!” thinks Scrooge.', 'He wishes', 'He does not like Christmas because'], bank:['humbug', 'waste of money', 'leave me alone', 'dismal', 'cross', 'nephew', 'work', 'cold'],
        sc:['I wrote what Scrooge is thinking', 'It sounds like grumpy Scrooge', 'I used a word from the word bank', 'I checked my capital letters and full stops'], low:CC_LOW },
      { kind:'exit', k:'c8', t:'How do you feel now?', strap:'This is the end of session 2. Tap a number for each line, then tell me two things.', rows:CC_ROWS, fin:'If you finish: write the nephew’s reply to Scrooge’s “Good afternoon.” What would he say?' }
    ] };
  /* ---------- A Christmas Carol, sessions 3 and 4: the two gentlemen, Bob Cratchit's Christmas Eve, and Marley's warning. Dickens's own
     words, cut down. With care: Scrooge's line about the "surplus population" is left out; Marley is met as an old friend with a warning,
     and the wailing phantoms at the window are left out. ---------- */
  const CAROL2 = { id:'christmas-carol-2-y34', t:'A Christmas Carol: Christmas Eve and Marley’s warning (sessions 3 and 4)', short:'A Christmas Carol: Marley’s warning', sub:'English', st:['lks2'], app:true, time:'Two English sessions of about 25 minutes',
    about:'Sessions 3 and 4 of the twelve. Session 3: two gentlemen ask Scrooge to give to the poor, and Bob Cratchit asks for Christmas Day; the piece to keep is a character profile of Scrooge. Session 4: Jacob Marley’s warning and his chain; the piece to keep is a prediction.',
    care:'Session 4 meets a ghost: Marley, Scrooge’s old business partner, who has died. The child’s page calls him a ghost who comes with a warning out of friendship, and leaves out the wailing phantoms. You may prefer to tell this part yourself in two sentences and go straight to the questions.',
    notes:['Session 3 is pages 1 to 5 and session 4 is pages 6 to 10.', 'A child who missed sessions 1 and 2 can start here: page 1 is a short recap of Scrooge.'],
    run:{ head:['Page', 'What it is', 'What to look for'], rows:[
      ['1', 'Remember Scrooge?', 'A warm, easy start. Good for a child who missed sessions 1 and 2'],
      ['2', 'Read: the two gentlemen', 'Do they see that Scrooge chooses to give nothing?'],
      ['3', 'Read: Bob’s Christmas Eve', 'Can they compare Bob and Scrooge using a detail from each?'],
      ['4', 'Write: Scrooge at the start', 'The character profile is the piece to keep. Three facts with evidence is success'],
      ['5', 'Before next time', 'End of session 3'],
      ['6', 'Old words', 'Knocker, ledger and forged are needed for the extract'],
      ['7', 'Read: Marley’s warning', 'Do they understand why the chain is made of cash-boxes and purses?'],
      ['8', 'Think about the chain', 'Early inference about a symbol. Every reasonable answer is welcome'],
      ['9', 'Write: what will happen?', 'The prediction is the piece to keep. Any idea that fits the story is a good one'],
      ['10', 'How do you feel now?', 'End of session 4. Compare with session 2’s answers'] ] },
    pages:[
      { kind:'steps', t:'Remember Scrooge?', strap:'Welcome back. Let’s warm up with what we know.', s:'Remembering', parts:[
        { h:G, say:'Scrooge is a mean old man who works in a counting-house in London. On Christmas Eve his nephew wished him a merry Christmas, and Scrooge said “Bah! Humbug!”', items:[
          { q:'What did Scrooge say about Christmas?', opts:['“Bah! Humbug!”', '“Hooray!”', '“Let’s have a party!”'], a:'“Bah! Humbug!”' },
          { q:'Scrooge’s clerk had a fire so small it looked like…', opts:['one coal', 'a bonfire', 'a candle'], a:'one coal' } ] } ] },
      { kind:'read', t:'Read: the two gentlemen', strap:'Two kind gentlemen are collecting money for people who are poor. What will Scrooge give?', src:'From A Christmas Carol by Charles Dickens, 1843 (made shorter).',
        body:['“At this festive season of the year, Mr. Scrooge,” said the gentleman, taking up a pen, “it is more than usually desirable that we should make some slight provision for the Poor and destitute, who suffer greatly at the present time.”', '“What shall I put you down for?”', '“Nothing!” Scrooge replied.', '“You wish to be anonymous?”', '“I wish to be left alone,” said Scrooge.'],
        words:[['festive', 'happy and full of celebration'], ['provision', 'help, such as food and warm things'], ['destitute', 'with no money or home'], ['anonymous', 'not giving your name']],
        lv:{ 'Find it':[ { q:'What are the gentlemen collecting for?', opts:['the poor', 'a new office', 'a party'], a:'the poor', s:'Reading: finding facts' }, { q:'How much does Scrooge give?', opts:['nothing', 'a little', 'a lot'], a:'nothing', s:'Reading: finding facts' } ],
          'Think about it':[ { q:'Scrooge says “I wish to be left alone.” How does he feel?', opts:['annoyed', 'excited', 'sleepy'], a:'annoyed', s:'Reading: working things out' }, { q:'What does this tell us about Scrooge?', opts:['He does not care about people who are poor', 'He has no money', 'He is very kind'], a:'He does not care about people who are poor', s:'Reading: working things out' } ],
          'Dig deeper':[ { q:'Why do you think Dickens put this scene at Christmas time?' }, { q:'What would you say to Scrooge if you were one of the gentlemen?' } ] } },
      { kind:'read', t:'Read: Bob’s Christmas Eve', strap:'Bob Cratchit is Scrooge’s clerk. Listen for how different he is.', src:'From A Christmas Carol by Charles Dickens, 1843 (made shorter).',
        body:['“You’ll want all day to-morrow, I suppose?” said Scrooge.', '“If quite convenient, sir.”', '“It’s not convenient,” said Scrooge, “and it’s not fair. But I suppose you must have the whole day. Be here all the earlier next morning.”', 'The clerk promised that he would; and Scrooge walked out with a growl.', 'The clerk, with the long ends of his white comforter dangling below his waist (for he boasted no great-coat), went down a slide twenty times, in honour of its being Christmas Eve, and then ran home to Camden Town as hard as he could pelt, to play at blindman’s-buff.'],
        words:[['convenient', 'easy for you, causing no trouble'], ['comforter', 'a long woolly scarf'], ['pelt', 'run very fast'], ['blindman’s-buff', 'a game where one person wears a blindfold and tries to catch the others']],
        lv:{ 'Find it':[ { q:'What does Bob ask for?', opts:['Christmas Day off', 'more coal', 'a new coat'], a:'Christmas Day off', s:'Reading: finding facts' }, { q:'What game does Bob run home to play?', opts:['blindman’s-buff', 'hide and seek', 'football'], a:'blindman’s-buff', s:'Reading: finding facts' } ],
          'Think about it':[ { q:'Bob has no great-coat. What does that tell us?', opts:['He does not have much money', 'He likes the cold', 'He lost it'], a:'He does not have much money', s:'Reading: working things out' }, { q:'Bob goes down a slide twenty times. How does he feel about Christmas?', opts:['happy and excited', 'grumpy', 'worried'], a:'happy and excited', s:'Reading: working things out' } ],
          'Dig deeper':[ { q:'Bob is poor but joyful. Scrooge is rich but grumpy. Why do you think Dickens shows us both?' }, { q:'Find one word that shows Scrooge is cross. Why did you choose it?' } ] } },
      { kind:'write', t:'Write: Scrooge at the start', strap:'A character profile tells the reader what someone is like, with evidence.', task:'Write three facts about Scrooge. For each one, say how you know.',
        model:['Scrooge is mean. I know because he gives nothing to the poor.', 'Scrooge is unfriendly. I know because he tells the gentlemen to leave him alone.'],
        stems:['Scrooge is', 'I know because', 'He does not', 'This shows that'], bank:['mean', 'grumpy', 'unfriendly', 'selfish', 'cold', 'gives nothing', 'growl', 'left alone'],
        sc:['I wrote three facts about Scrooge', 'I said how I know for each one', 'I used “because”', 'I checked my capital letters and full stops'], low:'Tired? One fact and how you know is plenty. Or say it and your teacher will write it.' },
      { kind:'steps', t:'Before next time', strap:'This is the end of session 3. A good place to stop.', s:'Reading: working things out', parts:[
        { h:M, items:[ { q:'Who is kinder?', opts:['Bob Cratchit', 'Scrooge'], a:'Bob Cratchit' }, { q:'Next time, Scrooge has a surprise visitor. Who do you think it might be?' } ] } ], fin:'If you finish: open the Make More FAB Studio and draw Bob sliding home in his long white scarf.' },
      { kind:'steps', t:'Old words', strap:'Three old words to know before we read.', s:'Vocabulary', parts:[
        { h:W, say:'Tonight Scrooge goes home alone. Something strange happens at his front door.' },
        { h:G, say:'Choose what each word means.', items:[
          { q:'A door knocker is…', opts:['a metal handle you bang to knock on a door', 'a person who knocks things over', 'a kind of bell'], a:'a metal handle you bang to knock on a door' },
          { q:'A ledger is…', opts:['a book where money is written down', 'a ladder', 'a coat'], a:'a book where money is written down' },
          { q:'Forged means…', opts:['made by hammering metal', 'forgotten', 'found'], a:'made by hammering metal' } ] } ] },
      { kind:'read', t:'Read: Marley’s warning', strap:'Scrooge’s old business partner, Jacob Marley, comes back as a ghost with a warning.', src:'From A Christmas Carol by Charles Dickens, 1843 (made shorter).',
        body:['Scrooge, having his key in the lock of the door, saw in the knocker Marley’s face. It had a dismal light about it, like a bad lobster in a dark cellar.', 'Later that night, the ghost of Marley came in. The chain he drew was clasped about his middle. It was long, and wound about him like a tail; and it was made of cash-boxes, keys, padlocks, ledgers, deeds, and heavy purses wrought in steel.', '“I wear the chain I forged in life,” replied the Ghost. “I made it link by link, and yard by yard.”', '“I am here to-night to warn you, that you have yet a chance and hope of escaping my fate. A chance and hope of my procuring, Ebenezer.”', '“You will be haunted,” resumed the Ghost, “by Three Spirits.”'],
        words:[['dismal', 'gloomy'], ['cash-box', 'a metal box for keeping money'], ['wrought', 'made, shaped'], ['fate', 'what will happen to you'], ['procuring', 'getting something for someone'], ['Ebenezer', 'Scrooge’s first name']],
        lv:{ 'Find it':[ { q:'Where does Scrooge first see Marley’s face?', opts:['in the door knocker', 'in the window', 'in a mirror'], a:'in the door knocker', s:'Reading: finding facts' }, { q:'How many spirits will visit Scrooge?', opts:['three', 'one', 'ten'], a:'three', s:'Reading: finding facts' } ],
          'Think about it':[ { q:'Marley says Scrooge has “a chance and hope”. A chance to do what?', opts:['to change and be kinder', 'to earn more money', 'to move house'], a:'to change and be kinder', s:'Reading: working things out' }, { q:'Is Marley trying to help Scrooge or frighten him?', opts:['help him', 'frighten him'], a:'help him', s:'Reading: working things out' } ],
          'Dig deeper':[ { q:'Dickens compares the face to “a bad lobster in a dark cellar”. What picture does that put in your head?' }, { q:'Why do you think Marley came back to warn his old friend?' } ] } },
      { kind:'steps', t:'Think about the chain', strap:'Marley’s chain is made of things. What do they tell us?', s:'Reading: the writer’s choices', parts:[
        { h:W, say:'Marley’s chain is made of cash-boxes, keys, padlocks, ledgers and purses. These are all things to do with money. Marley says he made the chain himself, link by link, while he was alive.' },
        { h:G, items:[ { q:'All the things on the chain are about…', opts:['money', 'food', 'toys'], a:'money' }, { q:'What do you think each link stands for?', opts:['a time he chose money over people', 'a present he gave', 'a friend he made'], a:'a time he chose money over people' } ] },
        { h:M, items:[ { q:'If Scrooge does not change, what might happen to his chain? Tell me your idea.' } ] } ] },
      { kind:'write', t:'Write: what will happen?', strap:'Make a prediction. Any idea that fits the story is a good one.', task:'Three spirits are coming. Write what you think will happen, and why.',
        model:['I think the spirits will show Scrooge how unkind he has been, because Marley wants him to change before it is too late.'],
        stems:['I think', 'because', 'The spirits might', 'Maybe Scrooge will'], bank:['spirits', 'change', 'kinder', 'warning', 'chain', 'Christmas', 'chance', 'hope'],
        sc:['I wrote what I think will happen', 'I gave a reason with “because”', 'I used a word from the word bank', 'I checked my capital letters and full stops'], low:'Tired? One sentence is plenty. Or say it and your teacher will write it.' },
      { kind:'exit', k:'c8', t:'How do you feel now?', strap:'This is the end of session 4. Tap a number for each line, then tell me two things.', rows:CC_ROWS }
    ] };
  /* catch-up notes to sit beside each session's recording, and a short note for the child's own school (no child's details: the
     teacher sends it with their own cover note) */
  CAROL.catchup = [
    ['Session 1: Meet Scrooge', 'We met Ebenezer Scrooge, a mean, cold old man in Victorian London, from Charles Dickens’s own description. We learned three old words (counting-house, clerk, humbug) and wrote sentences describing Scrooge.', 'Watch the first part of the recording, read page 3 of the booklet with “Read it to me”, then write one sentence: “Scrooge is…”.'],
    ['Session 2: The counting-house', 'On Christmas Eve, Scrooge’s nephew wished him a merry Christmas and Scrooge said “Bah! Humbug!”. We read it in two voices and wrote what Scrooge might be thinking.', 'Read page 7 with “Read it to me”, then try the “Say it like Scrooge” page.'],
    ['Session 3: Two gentlemen and Bob Cratchit', 'Scrooge gave nothing to two gentlemen collecting for the poor, then grudgingly gave Bob Cratchit Christmas Day off. Bob ran home happily. We wrote a character profile of Scrooge with evidence.', 'Read the two short extracts, then write one fact about Scrooge and how you know.'],
    ['Session 4: Marley’s warning', 'Scrooge’s old business partner, Jacob Marley, came back as a ghost wearing a chain made of cash-boxes and purses, to warn Scrooge to change. Three spirits will visit. We wrote predictions.', 'Read the extract (or ask a grown-up to tell this part), then write one prediction with “because”.']
  ];
  CAROL.school = 'This half term in English our Year 3/4 group is reading A Christmas Carol by Charles Dickens, in short extracts of Dickens’s own words. The unit covers drawing inferences about characters’ feelings and motives, justifying them with evidence from the text, predicting, discussing words and phrases that capture the reader’s interest, and reading aloud with intonation. In writing, children are describing a character, writing a character’s thoughts, a character profile and a prediction, working towards a longer outcome piece (a diary, a letter or a before-and-after poster). Sessions are short and recorded, with three levels of questions so each child can work at a level that suits them.';
  CAROL2.unit = CAROL.unit; CAROL2.catchup = CAROL.catchup; CAROL2.school = CAROL.school;

  /* ---------- Victorian Schools (Adventurers): the teacher's two-page history sheet, rebuilt as pages in the app ---------- */
  const VSCHOOL = { id:'victorian-schools-app', t:'Victorian Schools: what was it like to go to school? (in the app)', short:'Victorian Schools', sub:'Topic', st:['lks2'], app:true, time:'About 25 minutes',
    about:'History, two parts. A starter ranking six things from a Victorian school day, who went to school and when, then classroom facts with a same-or-different chart and sentences at three levels. Goes with the Victorians Explorer World, which has a same-but-different chart of a school day.',
    notes:['The ranking has no right answer: it is for talk. “Talk about it” on page 2 is for you to lead.', 'The sentences at three levels are open: you read them under Work (in the Teachers’ area).'],
    pages:[
      { kind:'rank', t:'A Victorian school day', strap:'Tap them in order: the one you would enjoy least first, the one you would enjoy most last.', items:[['Slate writing', 'Copying letters and words with chalk on a small slate board.'], ['Washing clothes', 'Girls learned to wash clothes, while boys did woodwork or drawing.'], ['Nature drawing', 'Carefully drawing leaves, flowers and other things from nature.'], ['Arithmetic', 'Counting with an abacus and chanting times tables out loud.'], ['Drill', 'Strict exercises, standing in neat rows and moving all together.'], ['Poems and prayers', 'Learning poems and prayers off by heart, word for word.']] },
      { kind:'read', t:'Who went to school?', strap:'Read how it changed during Queen Victoria’s time.', body:['Early Victorian times: only children from richer families could afford school. Many poor children worked instead.', 'Middle Victorian times: new laws helped more children learn. Ragged Schools were set up for poorer children.', '1880: a new law said all children aged 5 to 10 had to go to school.'],
        lv:{ 'Find it':[ { q:'In 1880, who had to go to school?', opts:['all children aged 5 to 10', 'only rich children', 'only boys'], a:'all children aged 5 to 10', s:'History: finding facts' } ], 'Think about it':[ { q:'Why did many poor children not go to school in early Victorian times?', opts:['They had to work', 'They did not like school', 'There were no teachers'], a:'They had to work', s:'History: working things out' } ], 'Dig deeper':[ { q:'Talk about it: is anything here surprising? Which part would you find hardest?' } ] } },
      { kind:'write', t:'In the Classroom: same or different?', strap:'Read the facts, then write or draw one thing in each box.', task:'Classes were big, sometimes more than 50 children. Children sat in long rows facing the teacher, practised writing on slates, and learned reading, writing and arithmetic. Teachers were very strict. Now write one thing in each box.', boxes:['Victorian school', 'Both', 'My school'], low:'Tired? Fill in just one box.' },
      { kind:'read', t:'Finish the sentences', strap:'Choose your challenge. Every level is a good choice.', body:['Boys and girls were often taught some things separately. Teachers were very strict, and children had to sit still and stay quiet.'],
        lv:{ 'Mild':[ { q:'One lesson Victorian children had was…' }, { q:'Classrooms were different because…' } ], 'Spicy':[ { q:'One lesson Victorian children had was…' }, { q:'Classrooms were different because…' }, { q:'Boys and girls did some things separately, such as…' } ], 'Hot':[ { q:'Would you rather go to a Victorian school or your school? Give two reasons using the facts.' } ] } }
    ] };
  /* ---------- A Christmas Carol, sessions 5 to 12. Dickens's own words, cut down (1843, out of copyright). Each booklet is two sessions.
     With care: the lonely boy at school is met briefly and the page moves on to Fezziwig's party; Tiny Tim's illness is named gently and the
     children are told early that he gets better; Christmas Yet to Come is told without the graveyard or a death in the family. ---------- */
  const CC_SW = 'Tired? One sentence is plenty. Or say it aloud and your teacher will write it for you.';
  const CAROL3 = { id:'christmas-carol-3-y34', t:'A Christmas Carol: Christmas Past and Fezziwig’s party (sessions 5 and 6)', short:'A Christmas Carol: Fezziwig’s party', sub:'English', st:['lks2'], app:true, time:'Two English sessions of about 25 minutes',
    sessions:[['Session 5', 1], ['Session 6', 5]],
    about:'Session 5: the Ghost of Christmas Past shows Scrooge his school days and his old master, Mr Fezziwig; the piece to keep is a short summary. Session 6: writing a setting, Fezziwig’s warehouse turned into a ballroom, with the senses, expanded noun phrases and fronted adverbials.',
    care:'Christmas Past shows young Scrooge left alone at school at Christmas. For some children this may feel close to home: the page mentions it in one line and moves straight on to Fezziwig’s party. You can skip that line.',
    notes:['Session 5 is pages 1 to 4 and session 6 is pages 5 to 9.', 'Session 6 is a writing session: read the model aloud first and build the word bank together.'],
    pages:[
      { kind:'conf', k:'c1', t:'How confident do you feel?', strap:'There are no wrong answers. Tap a number for each line.', rows:['Reading an old story', 'Summing up what happened', 'Writing a setting'] },
      { kind:'read', t:'Read: the first spirit', strap:'The first of the three spirits arrives. What is it like?', src:'From A Christmas Carol by Charles Dickens, 1843 (made shorter).',
        body:['It was a strange figure, like a child: yet not so like a child as like an old man. From the crown of its head there sprung a bright clear jet of light.', '“I am the Ghost of Christmas Past.”', '“Long Past?” inquired Scrooge.', '“No. Your past.”', 'The Spirit took Scrooge back to the school where he had been a boy. A lonely boy was reading near a feeble fire, and Scrooge remembered him. Then the Spirit took him somewhere much happier.'],
        words:[['inquired', 'asked'], ['crown', 'the top of the head'], ['jet', 'a stream shooting upwards'], ['feeble', 'weak']],
        lv:{ 'Find it':[ { q:'What shines from the Ghost’s head?', opts:['a bright light', 'a crown of holly', 'a candle'], a:'a bright light', s:'Reading: finding facts' }, { q:'Whose past does the Ghost show?', opts:['Scrooge’s', 'Bob’s', 'Marley’s'], a:'Scrooge’s', s:'Reading: finding facts' } ],
          'Think about it':[ { q:'Why do you think the Ghost shows Scrooge his past?', opts:['to remind him of who he used to be', 'to frighten him', 'to show him a map'], a:'to remind him of who he used to be', s:'Reading: working things out' }, { q:'The Ghost looks like a child and an old man. What might that tell us?', opts:['The past is both young and long ago', 'It is wearing a costume', 'It is lost'], a:'The past is both young and long ago', s:'Reading: working things out' } ],
          'Dig deeper':[ { q:'Why do you think Dickens made the Ghost glow with light?' } ] } },
      { kind:'read', t:'Read: Mr Fezziwig', strap:'Young Scrooge once worked for a very jolly man. Listen to how Dickens describes him.', src:'From A Christmas Carol by Charles Dickens, 1843 (made shorter).',
        body:['Old Fezziwig laid down his pen, and looked up at the clock, which pointed to the hour of seven. He rubbed his hands; adjusted his capacious waistcoat; laughed all over himself, from his shoes to his organ of benevolence; and called out in a comfortable, oily, rich, fat, jovial voice:', '“Yo ho, there! Ebenezer! Dick!”', 'In came a fiddler with a music-book, and tuned like fifty stomach-aches. In came Mrs. Fezziwig, one vast substantial smile. In came the three Miss Fezziwigs, beaming and lovable.'],
        words:[['capacious', 'big and roomy'], ['benevolence', 'kindness'], ['jovial', 'cheerful and friendly'], ['fiddler', 'someone who plays the violin'], ['substantial', 'big and solid']],
        lv:{ 'Find it':[ { q:'What time is it when Fezziwig stops work?', opts:['seven o’clock', 'midnight', 'noon'], a:'seven o’clock', s:'Reading: finding facts' }, { q:'Who plays the music?', opts:['a fiddler', 'Scrooge', 'Mrs Fezziwig'], a:'a fiddler', s:'Reading: finding facts' } ],
          'Think about it':[ { q:'How is Fezziwig different from old Scrooge?', opts:['He is jolly and generous', 'He is mean', 'He is quiet and shy'], a:'He is jolly and generous', s:'Reading: working things out' }, { q:'“Tuned like fifty stomach-aches.” What does the fiddle sound like?', opts:['squeaky and groaning', 'soft and sweet', 'silent'], a:'squeaky and groaning', s:'Reading: working things out' } ],
          'Dig deeper':[ { q:'Mrs Fezziwig is “one vast substantial smile”. What picture does that give you, and why is it funny?' } ] } },
      { kind:'write', t:'Write: what did Scrooge see?', strap:'Sum it up in three sentences. This is the end of session 5.', task:'Write three sentences: what the Ghost showed Scrooge, and how he felt.', model:['The Ghost of Christmas Past took Scrooge back in time. He saw himself as a lonely boy at school. Then he saw Mr Fezziwig’s party and he felt happy again.'],
        stems:['The Ghost showed Scrooge', 'First,', 'Then', 'He felt'], bank:['Ghost of Christmas Past', 'school', 'lonely', 'Fezziwig', 'party', 'happy', 'remembered', 'jolly'],
        sc:['I said what Scrooge saw', 'I said how he felt', 'I used “First” or “Then”', 'I checked my capital letters and full stops'], low:CC_SW, fin:'If you finish: draw the Ghost of Christmas Past with light shining from its head.' },
      { kind:'steps', t:'Remember Fezziwig?', strap:'Welcome back. Today we write a setting.', s:'Remembering', parts:[
        { h:G, items:[ { q:'Who was Scrooge’s jolly old master?', opts:['Mr Fezziwig', 'Bob Cratchit', 'Jacob Marley'], a:'Mr Fezziwig' }, { q:'Which spirit showed Scrooge the party?', opts:['Christmas Past', 'Christmas Present', 'Christmas Yet to Come'], a:'Christmas Past' } ] } ] },
      { kind:'read', t:'Read: the warehouse becomes a ballroom', strap:'Listen for what you could see, hear and feel.', src:'From A Christmas Carol by Charles Dickens, 1843 (made shorter).',
        body:['“Clear away!” There was nothing they wouldn’t have cleared away, with old Fezziwig looking on.', 'The floor was swept and watered, the lamps were trimmed, fuel was heaped upon the fire; and the warehouse was as snug, and warm, and dry, and bright a ball-room, as you would desire to see upon a winter’s night.'],
        words:[['warehouse', 'a big building for storing goods'], ['trimmed', 'made tidy so they burn brightly'], ['fuel', 'coal or wood to burn'], ['snug', 'cosy and warm']],
        lv:{ 'Find it':[ { q:'What was heaped upon the fire?', opts:['fuel', 'snow', 'presents'], a:'fuel', s:'Reading: finding facts' } ], 'Think about it':[ { q:'Dickens lists four words: snug, warm, dry, bright. Why use so many?', opts:['To make the room feel really cosy', 'He forgot one', 'To make it sound cold'], a:'To make the room feel really cosy', s:'Reading: the writer’s choices' } ], 'Dig deeper':[ { q:'Which of your senses does this paragraph use? Give an example.' } ] } },
      { kind:'steps', t:'Tools for a setting', strap:'Two writer’s tools. Watch, then try.', s:'Writing: grammar', parts:[
        { h:W, say:'An expanded noun phrase adds detail to a noun: “the fire” becomes “the crackling orange fire”. A fronted adverbial comes at the start of a sentence and tells when, where or how, followed by a comma: “In the corner of the room, a fiddler tuned his fiddle.”' },
        { h:G, items:[ { q:'Which is an expanded noun phrase?', opts:['the bright, snug ballroom', 'the room', 'room'], a:'the bright, snug ballroom' }, { q:'Which sentence starts with a fronted adverbial?', opts:['Across the shining floor, the dancers twirled.', 'The dancers twirled.', 'Twirl!'], a:'Across the shining floor, the dancers twirled.' } ] },
        { h:M, items:[ { q:'Make “the lamps” more interesting. Write your own noun phrase.' } ] } ] },
      { kind:'write', t:'Write: Fezziwig’s ballroom', strap:'Now you are the writer. Help your reader see, hear and feel the party.', task:'Describe Fezziwig’s warehouse on the night of the party. Use your senses, an expanded noun phrase and a fronted adverbial.',
        model:['In Fezziwig’s warehouse, the crackling fire glowed orange and gold. Bright lamps shone on the swept floor. Near the old desk, a fiddler squeaked a jolly tune, and everybody laughed as they danced.'],
        stems:['In Fezziwig’s warehouse,', 'Near the fire,', 'I could hear', 'Across the floor,', 'The air smelled of'], bank:['crackling fire', 'bright lamps', 'jolly fiddler', 'snug', 'swept floor', 'laughter', 'twirling dancers', 'warm'],
        sc:['I described what I could see and hear', 'I used an expanded noun phrase', 'I started a sentence with a fronted adverbial and a comma', 'I checked my capital letters and full stops'], low:CC_SW },
      { kind:'exit', k:'c8', t:'How do you feel now?', strap:'This is the end of session 6. Tap a number for each line, then tell me two things.', rows:['Reading an old story', 'Summing up what happened', 'Writing a setting'], fin:'If you finish: draw Fezziwig’s ballroom and label three things you could see, hear or smell.' }
    ] };

  const CAROL4 = { id:'christmas-carol-4-y34', t:'A Christmas Carol: Christmas Present and the Cratchits (sessions 7 and 8)', short:'A Christmas Carol: the Cratchits’ Christmas', sub:'English', st:['lks2'], app:true, time:'Two English sessions of about 25 minutes',
    sessions:[['Session 7', 1], ['Session 8', 5]],
    about:'Session 7: the Ghost of Christmas Present and the Cratchit family’s Christmas dinner; the piece to keep is a same-but-different chart of Scrooge’s Christmas and the Cratchits’. Session 8: direct speech, writing a conversation at the Cratchits’ table.',
    care:'Tiny Tim, Bob’s youngest son, is unwell and uses a crutch. The child’s page says so gently and tells the children early that Tiny Tim gets better. Leave out Scrooge’s question to the Spirit about whether Tiny Tim will live.',
    notes:['Session 7 is pages 1 to 4 and session 8 is pages 5 to 9.', 'Direct speech: model the inverted commas on the board before page 8.'],
    pages:[
      { kind:'conf', k:'c1', t:'How confident do you feel?', strap:'There are no wrong answers. Tap a number for each line.', rows:['Reading an old story', 'Comparing two characters', 'Writing speech'] },
      { kind:'read', t:'Read: the second spirit', strap:'The Ghost of Christmas Present is a jolly giant. Listen for the feast.', src:'From A Christmas Carol by Charles Dickens, 1843 (made shorter).',
        body:['There sat a jolly Giant, glorious to see; who bore a glowing torch.', '“I am the Ghost of Christmas Present,” said the Spirit. “Look upon me!”', 'Heaped up on the floor, to form a kind of throne, were turkeys, geese, great joints of meat, long wreaths of sausages, mince-pies, plum-puddings, barrels of oysters, red-hot chestnuts, cherry-cheeked apples, juicy oranges, luscious pears and immense twelfth-cakes.'],
        words:[['glorious', 'wonderful to look at'], ['bore', 'carried'], ['throne', 'a special chair for a king or queen'], ['luscious', 'very tasty'], ['twelfth-cake', 'a big fruit cake eaten after Christmas']],
        lv:{ 'Find it':[ { q:'What does the Giant carry?', opts:['a glowing torch', 'a sack', 'a sword'], a:'a glowing torch', s:'Reading: finding facts' }, { q:'Which fruit is “cherry-cheeked”?', opts:['apples', 'oranges', 'pears'], a:'apples', s:'Reading: finding facts' } ],
          'Think about it':[ { q:'Why is the food piled up like a throne?', opts:['The Spirit is like a king of plenty', 'There was no table', 'To keep it cold'], a:'The Spirit is like a king of plenty', s:'Reading: working things out' } ],
          'Dig deeper':[ { q:'Dickens gives a very long list of food. What effect does that have on you as a reader?' } ] } },
      { kind:'read', t:'Read: the Cratchits’ pudding', strap:'The Spirit takes Scrooge to Bob Cratchit’s small house. Tiny Tim is Bob’s youngest son. He is unwell and walks with a little crutch, but he gets better in the end.', src:'From A Christmas Carol by Charles Dickens, 1843 (made shorter).',
        body:['Then up rose Mrs. Cratchit, dressed out but poorly in a twice-turned gown, but brave in ribbons, which are cheap and make a goodly show for sixpence.', 'In half a minute Mrs. Cratchit entered, flushed, but smiling proudly, with the pudding, like a speckled cannon-ball, so hard and firm, with Christmas holly stuck into the top.', 'Oh, a wonderful pudding!', '“A Merry Christmas to us all, my dears. God bless us!” said Bob, which all the family re-echoed.', '“God bless us every one!” said Tiny Tim, the last of all.'],
        words:[['twice-turned gown', 'an old dress that has been mended and remade'], ['sixpence', 'a small coin'], ['flushed', 'pink in the face'], ['speckled', 'covered in little spots'], ['re-echoed', 'said it again together']],
        lv:{ 'Find it':[ { q:'What is the pudding compared to?', opts:['a speckled cannon-ball', 'a snowball', 'a football'], a:'a speckled cannon-ball', s:'Reading: finding facts' }, { q:'What does Tiny Tim say?', opts:['“God bless us every one!”', '“Bah! Humbug!”', '“Clear away!”'], a:'“God bless us every one!”', s:'Reading: finding facts' } ],
          'Think about it':[ { q:'The Cratchits are poor. How do they feel at Christmas?', opts:['happy and thankful', 'cross', 'bored'], a:'happy and thankful', s:'Reading: working things out' }, { q:'Mrs Cratchit wears cheap ribbons. What does that show?', opts:['She makes the most of what she has', 'She is rich', 'She dislikes ribbons'], a:'She makes the most of what she has', s:'Reading: working things out' } ],
          'Dig deeper':[ { q:'Why do you think Scrooge is watching this family? What might he be learning?' } ] } },
      { kind:'write', t:'Same but different: two Christmases', strap:'Compare Scrooge’s Christmas with the Cratchits’. This is the end of session 7.', task:'Write or draw one thing in each box.', boxes:['Scrooge’s Christmas', 'Both', 'The Cratchits’ Christmas'], low:'Tired? Fill in just one box.', fin:'If you finish: draw the Cratchits’ pudding, “like a speckled cannon-ball”, with holly on top.' },
      { kind:'steps', t:'Remember the Cratchits?', strap:'Welcome back. Today we write speech.', s:'Remembering', parts:[
        { h:G, items:[ { q:'Who said “God bless us every one!”?', opts:['Tiny Tim', 'Scrooge', 'the Ghost'], a:'Tiny Tim' }, { q:'Which spirit took Scrooge to the Cratchits’ house?', opts:['Christmas Present', 'Christmas Past', 'Marley'], a:'Christmas Present' } ] } ] },
      { kind:'steps', t:'Speech marks', strap:'Inverted commas go round the words someone says.', s:'Writing: punctuation', parts:[
        { h:W, say:'The words that are spoken go inside the inverted commas. The punctuation at the end of the speech goes inside them too. Then say who spoke: “What a wonderful pudding!” said Bob.' },
        { h:G, items:[ { q:'Which is punctuated correctly?', opts:['“Pass the gravy, please,” said Martha.', 'Pass the gravy, please, said Martha.', '“Pass the gravy, please, said Martha.”'], a:'“Pass the gravy, please,” said Martha.' }, { q:'Which word could replace “said” to show Tiny Tim is excited?', opts:['cried', 'mumbled', 'sighed'], a:'cried' } ] } ] },
      { kind:'write', t:'Write: talk at the table', strap:'Write what the Cratchits say to each other at dinner.', task:'Write four lines of conversation at the Cratchits’ Christmas dinner. Put inverted commas round the spoken words.',
        model:['“Look at that pudding!” cried Tiny Tim.', '“It smells like a washing-day,” laughed Martha.', '“It is the best pudding we have ever had,” said Bob proudly.', '“Merry Christmas, everyone!” said Mrs Cratchit.'],
        stems:['“', '” said Bob.', '” cried Tiny Tim.', '” laughed Martha.', '” asked Mrs Cratchit.'], bank:['pudding', 'goose', 'Merry Christmas', 'holly', 'delicious', 'cried', 'laughed', 'asked'],
        sc:['I wrote four lines of speech', 'I put inverted commas round the spoken words', 'I said who was speaking', 'I used a word other than “said”'], low:'Tired? Two lines are plenty. Or say them aloud and your teacher will write them.' },
      { kind:'exit', k:'c8', t:'How do you feel now?', strap:'This is the end of session 8. Tap a number for each line, then tell me two things.', rows:['Reading an old story', 'Comparing two characters', 'Writing speech'] }
    ] };

  const CAROL5 = { id:'christmas-carol-5-y34', t:'A Christmas Carol: the last spirit and Christmas morning (sessions 9 and 10)', short:'A Christmas Carol: Christmas morning', sub:'English', st:['lks2'], app:true, time:'Two English sessions of about 25 minutes',
    sessions:[['Session 9', 1], ['Session 10', 5]],
    about:'Session 9: the Ghost of Christmas Yet to Come and Scrooge’s promise; the piece to keep is Scrooge’s promise in one sentence. Session 10: Christmas morning, when Scrooge has changed; the piece to keep is a then-and-now chart of Scrooge.',
    care:'In the book, the last spirit shows Scrooge a sad future, with a death in the Cratchit family and a gravestone. This booklet tells it in two sentences and goes straight to Scrooge’s promise. The child’s page says Tiny Tim “did NOT die”, in Dickens’s own words.',
    notes:['Session 9 is pages 1 to 4 and session 10 is pages 5 to 9.'],
    pages:[
      { kind:'conf', k:'c1', t:'How confident do you feel?', strap:'There are no wrong answers. Tap a number for each line.', rows:['Reading an old story', 'Explaining how a character changes', 'Writing my ideas'] },
      { kind:'read', t:'Read: the last spirit', strap:'The last spirit shows Scrooge a sad future that nobody wants. Scrooge begs for the chance to change.', src:'From A Christmas Carol by Charles Dickens, 1843 (made shorter).',
        body:['The Phantom slowly, gravely, silently, approached. It was shrouded in a deep black garment, which concealed its head, its face, its form, and left nothing of it visible save one outstretched hand.', 'The Spirit showed Scrooge a future where nobody missed him. Scrooge was frightened, and he begged for the chance to change.', '“I will honour Christmas in my heart, and try to keep it all the year. I will live in the Past, the Present, and the Future. The Spirits of all Three shall strive within me. I will not shut out the lessons that they teach.”'],
        words:[['phantom', 'a ghost'], ['gravely', 'very seriously'], ['shrouded', 'covered up'], ['concealed', 'hid'], ['honour', 'treat with respect'], ['strive', 'try very hard']],
        lv:{ 'Find it':[ { q:'Which part of the Phantom can Scrooge see?', opts:['one hand', 'its face', 'its feet'], a:'one hand', s:'Reading: finding facts' }, { q:'Scrooge promises to keep Christmas…', opts:['all the year', 'for one day', 'never'], a:'all the year', s:'Reading: finding facts' } ],
          'Think about it':[ { q:'Why does this spirit not speak?', opts:['To make it feel serious and mysterious', 'It has a cold', 'It is shy'], a:'To make it feel serious and mysterious', s:'Reading: working things out' }, { q:'What has Scrooge learned?', opts:['to be kind all year', 'to save more money', 'to sleep more'], a:'to be kind all year', s:'Reading: working things out' } ],
          'Dig deeper':[ { q:'“Slowly, gravely, silently.” Why do you think Dickens used three words ending in -ly?' } ] } },
      { kind:'steps', t:'Three spirits, three lessons', strap:'What did each spirit teach Scrooge?', s:'Reading: working things out', parts:[
        { h:G, items:[ { q:'Christmas Past reminded Scrooge…', opts:['how kind Fezziwig had been', 'to buy a turkey', 'to lock the door'], a:'how kind Fezziwig had been' }, { q:'Christmas Present showed him…', opts:['the Cratchits’ happy Christmas', 'his school', 'a snowman'], a:'the Cratchits’ happy Christmas' }, { q:'Christmas Yet to Come showed him…', opts:['a future nobody wants', 'a party', 'a pudding'], a:'a future nobody wants' } ] } ] },
      { kind:'write', t:'Write: Scrooge’s promise', strap:'In one sentence, what does Scrooge promise? This is the end of session 9.', task:'Write Scrooge’s promise in your own words, in one or two sentences.', model:['I promise to be kind to everyone, and to keep Christmas in my heart all year long.'],
        stems:['I promise', 'From now on, I will', 'I will never'], bank:['kind', 'generous', 'Christmas', 'all year', 'share', 'help', 'Bob', 'Tiny Tim'], sc:['I wrote a promise', 'It sounds like Scrooge speaking', 'I checked my capital letters and full stops'], low:CC_SW },
      { kind:'read', t:'Read: Christmas morning', strap:'Scrooge wakes up in his own bed. Listen for how he has changed.', src:'From A Christmas Carol by Charles Dickens, 1843 (made shorter).',
        body:['“I don’t know what to do!” cried Scrooge, laughing and crying in the same breath. “I am as light as a feather, I am as happy as an angel, I am as merry as a schoolboy. A merry Christmas to everybody! A happy New Year to all the world!”', '“What’s to-day, my fine fellow?” said Scrooge to a boy in the street.', '“To-day!” replied the boy. “Why, CHRISTMAS DAY.”', 'Scrooge sent the prize turkey to Bob Cratchit’s house.', 'Scrooge was better than his word. He did it all, and infinitely more; and to Tiny Tim, who did NOT die, he was a second father. He became as good a friend, as good a master, and as good a man, as the good old city knew.'],
        words:[['merry', 'happy and cheerful'], ['prize turkey', 'the biggest, best turkey in the shop'], ['infinitely', 'more than you can count'], ['master', 'a boss']],
        lv:{ 'Find it':[ { q:'What day is it when Scrooge wakes up?', opts:['Christmas Day', 'Christmas Eve', 'New Year’s Day'], a:'Christmas Day', s:'Reading: finding facts' }, { q:'What does Scrooge send to Bob’s house?', opts:['the prize turkey', 'a letter', 'a ghost'], a:'the prize turkey', s:'Reading: finding facts' } ],
          'Think about it':[ { q:'“As light as a feather.” How does Scrooge feel?', opts:['happy and free', 'heavy and tired', 'cold'], a:'happy and free', s:'Reading: working things out' }, { q:'What does “a second father” to Tiny Tim mean?', opts:['Scrooge looks after him and cares for him', 'Scrooge adopts the whole family', 'Scrooge becomes his teacher'], a:'Scrooge looks after him and cares for him', s:'Reading: working things out' } ],
          'Dig deeper':[ { q:'Scrooge is “laughing and crying in the same breath”. How can someone do both at once?' } ] } },
      { kind:'write', t:'Then and now: Scrooge', strap:'How has Scrooge changed? Write or draw in each box.', task:'Show Scrooge at the start of the story and at the end.', boxes:['Scrooge at the start', 'What changed him', 'Scrooge at the end'], low:'Tired? Fill in the first and last boxes only.' },
      { kind:'steps', t:'Which words fit?', strap:'Sort the words: Scrooge at the start or at the end?', s:'Reading: words and phrases', parts:[
        { h:M, items:[ { q:'“tight-fisted”', opts:['At the start', 'At the end'], a:'At the start' }, { q:'“as merry as a schoolboy”', opts:['At the start', 'At the end'], a:'At the end' }, { q:'“solitary as an oyster”', opts:['At the start', 'At the end'], a:'At the start' }, { q:'“as good a friend … as the good old city knew”', opts:['At the start', 'At the end'], a:'At the end' } ] } ] },
      { kind:'exit', k:'c8', t:'How do you feel now?', strap:'This is the end of session 10. Tap a number for each line, then tell me two things.', rows:['Reading an old story', 'Explaining how a character changes', 'Writing my ideas'], fin:'If you finish: draw Scrooge on Christmas morning, as light as a feather.' }
    ] };

  const CAROL6 = { id:'christmas-carol-6-y34', t:'A Christmas Carol: my outcome piece (sessions 11 and 12)', short:'A Christmas Carol: my outcome piece', sub:'English', st:['lks2'], app:true, time:'Two English sessions of about 25 minutes',
    sessions:[['Session 11', 1], ['Session 12', 5]],
    about:'The outcome piece. Session 11: choose a piece (Scrooge’s diary for Christmas morning, a letter from Scrooge to his nephew, or a before-and-after poster as the low-energy choice), plan it and write a first draft. Session 12: check and improve it, write the best copy, and share it if the child chooses.',
    care:'Sharing is a choice. A child can ask you to read their piece, or keep it to show another day.',
    notes:['Session 11 is pages 1 to 4 and session 12 is pages 5 to 8.', 'The poster choice is a full outcome piece, not a lesser one: it suits a child with low energy or one who prefers to draw.'],
    pages:[
      { kind:'steps', t:'Choose your piece', strap:'Every choice is a good one. Choose the one that feels right today.', s:'Writing: planning', parts:[
        { h:W, say:'You know the whole story now. Your last piece of writing tells it from Scrooge’s side. You can write Scrooge’s diary for Christmas morning, a letter from Scrooge to his nephew, or make a before-and-after poster with captions.' },
        { h:M, items:[ { q:'I choose…', opts:['Scrooge’s diary', 'A letter to his nephew', 'A before-and-after poster'] } ] } ] },
      { kind:'write', t:'Plan it', strap:'A plan is just notes. Short words are fine.', task:'Note what goes at the beginning, the middle and the end. For a poster: what goes on the “before” side and the “after” side.', boxes:['Beginning (or Before)', 'Middle', 'End (or After)'], low:'Tired? Say your plan to your teacher instead.' },
      { kind:'write', t:'Read the models', strap:'Three short models, one for each choice. Read the one you chose.', task:'Read the model for your choice. Write one sentence you would like to borrow an idea from.',
        model:['Diary: Christmas Day. Dear Diary, I woke up today and I am a changed man! The spirits showed me my past, my present and my future, and I do not like the man I was. I sent the biggest turkey to Bob Cratchit and laughed out loud.', 'Letter: My dear nephew, I am sorry I said “Humbug!” to you. If you will have me, I would love to come to dinner today. Your loving uncle, Ebenezer Scrooge.', 'Poster: BEFORE: mean, cold and alone, counting his money. AFTER: kind, merry and generous, sharing Christmas with everyone.'],
        stems:['I like how', 'I will borrow', 'My piece will start with'], low:'Tired? Listen to one model read aloud. That is enough for today.' },
      { kind:'write', t:'My first draft', strap:'A first draft can be messy. This is the end of session 11.', task:'Write your piece. Use your plan. It is fine to cross out and change things.',
        stems:['Dear Diary,', 'My dear nephew,', 'Before the spirits came,', 'Now I am', 'I am sorry that', 'From now on,'], bank:['humbug', 'spirits', 'changed', 'generous', 'merry', 'Christmas', 'Bob Cratchit', 'Tiny Tim', 'Fezziwig', 'promise'],
        sc:['I followed my plan', 'I wrote as Scrooge (or made clear captions)', 'I used a word from the story'], low:CC_SW },
      { kind:'steps', t:'Check and improve', strap:'Welcome back. Writers always read their work again.', s:'Writing: editing', parts:[
        { h:W, say:'Read your draft aloud, or ask your teacher to read it to you. Listen for anything that does not make sense, then add one improvement: a better word, a fronted adverbial, or a detail from the story.' },
        { h:M, items:[ { q:'One thing I will improve is…' }, { q:'Which of these is a good improvement?', opts:['changing “nice” to “generous”', 'deleting the ending', 'writing it all in capitals'], a:'changing “nice” to “generous”' } ] } ] },
      { kind:'write', t:'My best copy', strap:'Copy it out with your improvements. Take your time.', task:'Write your best copy here.',
        sc:['I made at least one improvement', 'I checked my capital letters and full stops', 'I checked my spellings of the names', 'I am proud of it'], low:'Tired? Your draft can be your best copy. Tick “I am proud of it” and stop here.' },
      { kind:'steps', t:'Share it', strap:'Sharing is a choice.', s:'Speaking', parts:[
        { h:M, items:[ { q:'How would you like to share your piece?', opts:['I will read it aloud', 'Please read it for me', 'I will keep it for another day'] }, { q:'What is your favourite part of your piece?' } ] } ] },
      { kind:'exit', k:'c8', t:'How do you feel now?', strap:'You finished A Christmas Carol! Tap a number for each line, then tell me two things.', rows:['Reading an old story', 'Writing as a character', 'Checking and improving my writing'] }
    ] };
  CAROL.unit.note = 'Twelve sessions is about two a week for a half term. A child who misses sessions still has a finished piece from every session they attend, and sessions 1, 2, 7 and 10 on their own tell the whole story. All twelve sessions are built as pages: twelve lessons, one per session.';
  CAROL.unitId = 'carol'; CAROL.sessions = [['Session 1', 1], ['Session 2', 6]]; CAROL2.unitId = 'carol'; CAROL2.sessions = [['Session 3', 1], ['Session 4', 6]];
  [CAROL3, CAROL4, CAROL5, CAROL6].forEach(b => { b.unitId = 'carol'; b.unit = CAROL.unit; b.catchup = CAROL.catchup; b.school = CAROL.school; });
  CAROL.catchup.push(
    ['Session 5: Christmas Past', 'The Ghost of Christmas Past showed Scrooge his school days and his jolly old master, Mr Fezziwig. We summed up what Scrooge saw in three sentences.', 'Read the Fezziwig extract with “Read it to me”, then write one sentence about what Scrooge saw.'],
    ['Session 6: Fezziwig’s ballroom', 'We read how Fezziwig’s warehouse became a cosy ballroom, learned about expanded noun phrases and fronted adverbials, and wrote a setting description.', 'Try the “Tools for a setting” page, then write two sentences about the party.'],
    ['Session 7: Christmas Present and the Cratchits', 'The Ghost of Christmas Present showed Scrooge a feast and the Cratchit family’s happy dinner, with Tiny Tim’s “God bless us every one!”. We compared Scrooge’s Christmas with the Cratchits’.', 'Read the pudding extract, then fill in one box of the same-but-different chart.'],
    ['Session 8: Talk at the table', 'We learned to punctuate speech with inverted commas and wrote a conversation at the Cratchits’ table.', 'Try the “Speech marks” page, then write two lines of speech.'],
    ['Session 9: The last spirit', 'The last spirit showed Scrooge a sad future, and Scrooge promised to change. We wrote Scrooge’s promise in our own words.', 'Read the extract, then write Scrooge’s promise in one sentence.'],
    ['Session 10: Christmas morning', 'Scrooge woke on Christmas Day a changed man and sent the prize turkey to the Cratchits. Tiny Tim “did NOT die”. We made a then-and-now chart of Scrooge.', 'Read the Christmas morning extract, then fill in the first and last boxes of the chart.'],
    ['Session 11: Plan and draft', 'We each chose an outcome piece (a diary, a letter or a before-and-after poster), planned it and wrote a first draft.', 'Choose your piece, read its model, and write the first two sentences.'],
    ['Session 12: Finish and share', 'We checked and improved our drafts, wrote best copies and shared them if we wanted to.', 'Read your draft aloud, make one improvement, and copy it out.']);

  /* ---------- Victorian Children at Work (Pioneers): the teacher's two-page history sheet, rebuilt as pages in the app. With care: hard
     and dangerous work for children; the booklet ends on how laws made things better. ---------- */
  const VWORK = { id:'victorian-work-app', t:'Victorian Children at Work: what was life like? (in the app)', short:'Victorian Children at Work', sub:'Topic', st:['uks2'], app:true, time:'About 25 minutes',
    about:'History, two parts: five jobs Victorian children did, a ranking with a reason, then the laws that changed things, Dickens’s own factory work, a then-and-now chart and a choice of challenge. Goes with A Christmas Carol and the Victorians Explorer World.',
    care:'This is about hard and dangerous work for children. The pages describe the jobs plainly without injuries, and end on how new laws made life better. Choose it with care for a child for whom it may feel close to home.',
    notes:['The ranking has no right answer; the reason is what matters.', 'Hot links to A Christmas Carol: Dickens worked in a factory at 12.'],
    pages:[
      { kind:'rank', t:'Victorian children at work', strap:'Many children from poor families had to work. Tap the jobs from the hardest first to the easiest last.', items:[['Mill worker', 'Swept up fluff and tied broken threads under huge spinning machines. Loud, hot and long days.'], ['Trapper in a mine', 'Sat alone in the dark underground, opening and shutting wooden doors for air and coal carts.'], ['Chimney sweep', 'Climbed inside narrow chimneys to brush out the soot. Dirty, cramped work.'], ['Farm worker', 'Scared birds off crops, picked stones from fields and helped at harvest, in all weathers.'], ['Street seller', 'Sold matches, flowers or newspapers on busy streets to earn a few pennies.']] },
      { kind:'write', t:'Explain your choice', strap:'Why did you put that job first?', task:'Finish the sentences about the job you thought was hardest.', stems:['I think the hardest job was', 'because', 'It must have felt'], bank:['dark', 'dangerous', 'tiring', 'lonely', 'cold', 'loud', 'cramped', 'long hours'], sc:['I named a job', 'I gave a reason with “because”'], low:'Tired? Say your reason aloud and your teacher will write it.' },
      { kind:'read', t:'Things begin to change', strap:'New laws made life better for working children.', body:['1833, the Factory Act: no children under 9 could work in textile mills.', '1842, the Mines Act: no children under 10 could work underground in mines.', '1880, the Education Act: all children aged 5 to 10 had to go to school.', 'Did you know? When Charles Dickens, who wrote A Christmas Carol, was 12, he worked in a factory sticking labels on pots of boot polish. He never forgot it, and he wrote about poor children in many of his stories.'],
        lv:{ 'Find it':[ { q:'Which law said all children aged 5 to 10 had to go to school?', opts:['the 1880 Education Act', 'the 1842 Mines Act', 'the 1833 Factory Act'], a:'the 1880 Education Act', s:'History: finding facts' } ], 'Think about it':[ { q:'Put the laws in order: which came first?', opts:['the Factory Act', 'the Mines Act', 'the Education Act'], a:'the Factory Act', s:'History: chronology' } ] } },
      { kind:'write', t:'Then and now', strap:'Compare a Victorian working child with you today.', task:'Write one thing in each box: my day is spent…, I learn by…, for fun I…', boxes:['A Victorian working child', 'Me today'], low:'Tired? Fill in one box.' },
      { kind:'read', t:'Choose your challenge', strap:'Every level is a good choice.', body:['Many Victorian children worked long, hard days. New laws slowly changed that, and school became for everyone.'],
        lv:{ 'Mild':[ { q:'Say or write one word to describe how a Victorian working child might have felt.' } ], 'Spicy':[ { q:'Why do you think people decided children should go to school instead of work?' } ], 'Hot':[ { q:'Dickens never forgot his time in the factory. How do you think it shaped A Christmas Carol?' } ] } }
    ] };
  /* ---------- Year 4 Challenge (Adventurers): the teacher's 10-page challenge booklet, rebuilt as pages in the app. Maths and English
     are two booklets in one folder. Every page keeps its Quick start, Challenge and Stretch: each box is a place to stop. Answers are
     the teacher's own (from the booklet's answer page). ---------- */
  const QS = 'Quick start', CH = 'Challenge', SR = 'Stretch';
  const Y4M = { id:'y4-challenge-maths', folder:'year4', t:'Year 4 Challenge: maths', short:'Year 4 Challenge: maths', sub:'Maths', st:['lks2'], app:true, time:'One or more sessions: go as far as you like',
    about:'Five maths pages, each with a Quick start, a Challenge and a Stretch: place value, rounding and Roman numerals; missing digits and factors; fractions and decimals; area and perimeter; logic puzzles. Stretch boxes go beyond Year 4 (Year 5/6 reasoning). Each box is a natural stopping point, and the maths ends with a planned break.',
    notes:['Ask “How do you know?” and “Can you prove it another way?” more than checking answers.', 'Open questions (investigations, “prove it”) are for you to read under Work (in the Teachers’ area).'],
    pages:[
      { kind:'conf', k:'c1', t:'How confident do you feel?', strap:'There are no wrong answers. Tap a number for each line.', rows:['Place value and Roman numerals', 'Multiplying and factors', 'Fractions and decimals', 'Area and perimeter', 'Logic puzzles'] },
      { kind:'steps', t:'Number Detective', strap:'Your digit cards: 3 7 0 5 9 1. Use each card once.', s:'Place value', parts:[
        { h:QS, say:'Use all six cards once each.', items:[ { q:'The largest 6-digit number', a:'975310' }, { q:'The smallest 6-digit number (it can’t start with 0!)', a:'103579' } ] },
        { h:CH, items:[ { q:'The 6-digit number closest to 500,000', a:'501379' }, { q:'Round your largest number to the nearest 10,000', a:'980000' }, { q:'Round it to the nearest 100,000', a:'1000000' } ] },
        { h:'Roman numerals', items:[ { q:'XLIV =', a:'44' }, { q:'XCIX =', a:'99' }, { q:'Write 76 in Roman numerals', a:'LXXVI' } ] },
        { h:SR, say:'Be the teacher. Sam says: “In 975,310 the 7 is worth 7,000.”', items:[ { q:'Is Sam right?', opts:['Yes', 'No'], a:'No' }, { q:'What is the 7 really worth?', a:'70000' }, { q:'How would you help Sam check?' }, { q:'Charles Dickens published A Christmas Carol in MDCCCXLIII. Which year was that?', a:'1843' } ] } ] },
      { kind:'steps', t:'Multiplication Masters', strap:'Missing digits, factors and an investigation.', s:'Multiplying', parts:[
        { h:QS, say:'Fill in the missing digit. Check by multiplying!', items:[ { q:'□4 × 6 = 264. The missing digit is', a:'4' }, { q:'5□ × 7 = 371. The missing digit is', a:'3' } ] },
        { h:CH, say:'Factor pairs: two numbers that multiply to make the number.', items:[ { q:'How many factor pairs does 36 have? (6 × 6 counts once)', a:'5' }, { q:'How many factor pairs does 48 have?', a:'5' }, { q:'Which is the largest common factor of 36 and 48?', opts:['12', '9', '16'], a:'12' } ] },
        { h:'Investigation', say:'4 has exactly 3 factors: 1, 2 and 4.', items:[ { q:'Find three more numbers under 50 with exactly 3 factors.' }, { q:'What do you notice about them? Can you predict the next one?' } ] },
        { h:SR, say:'Use the digits 2, 3, 4 and 5 once each to make [ ][ ] × [ ][ ].', items:[ { q:'Which arrangement gives the largest answer?', opts:['52 × 43', '53 × 42', '54 × 32'], a:'52 × 43' }, { q:'Prove it! Show the answers.' } ] } ] },
      { kind:'steps', t:'Fraction and Decimal Challenge', strap:'Equivalence, ordering and a story problem.', s:'Fractions', parts:[
        { h:QS, say:'Make them equal.', items:[ { q:'2/5 = □/10', a:'4' }, { q:'2/5 as a decimal', a:'0.4' }, { q:'3/4 = □/100', a:'75' }, { q:'3/4 as a decimal', a:'0.75' } ] },
        { h:CH, say:'Put these in order, smallest to largest: 0.7, 3/4, 0.65, 7/10, 0.07', items:[ { q:'Which is the smallest?', opts:['0.07', '0.65', '0.7'], a:'0.07' }, { q:'Which is the largest?', opts:['3/4', '0.7', '0.65'], a:'3/4' }, { q:'Which two are equal?', opts:['0.7 and 7/10', '0.65 and 3/4', '0.07 and 0.7'], a:'0.7 and 7/10' }, { q:'Did anything surprise you?' } ] },
        { h:SR, say:'The mince pies: Scrooge’s nephew Fred bakes 24 mince pies. He gives 1/3 of them to the Cratchit family. Then he gives 1/4 of the pies he has left to Scrooge.', items:[ { q:'How many pies go to the Cratchits?', a:'8' }, { q:'How many go to Scrooge?', a:'4' }, { q:'How many pies does Fred keep?', a:'12' } ] } ] },
      { kind:'steps', t:'Shape Investigator', strap:'Perimeter and area. Use the working-out space to draw.', s:'Area and perimeter', parts:[
        { h:QS, say:'Every rectangle with an area of 24 cm² and whole-number sides. Find each perimeter.', items:[ { q:'1 cm by 24 cm: perimeter (cm)', a:'50' }, { q:'2 cm by 12 cm: perimeter (cm)', a:'28' }, { q:'3 cm by 8 cm: perimeter (cm)', a:'22' }, { q:'4 cm by 6 cm: perimeter (cm)', a:'20' } ] },
        { h:CH, items:[ { q:'Which rectangle with an area of 36 cm² has the smallest perimeter?', opts:['6 cm by 6 cm', '4 cm by 9 cm', '2 cm by 18 cm'], a:'6 cm by 6 cm' }, { q:'Its perimeter (cm)', a:'24' } ] },
        { h:SR, say:'An L-shape: an 8 cm by 6 cm rectangle with a 3 cm by 2 cm piece cut from one corner.', items:[ { q:'Its area (cm²)', a:'42' }, { q:'Its perimeter (cm)', a:'28' }, { q:'Compare with the 8 cm by 6 cm rectangle. What do you notice? Why does that happen?' } ] },
        { h:'Explain it', items:[ { q:'True or false? “If two rectangles have the same area, they must have the same perimeter.”', opts:['True', 'False'], a:'False' }, { q:'Use your rectangles to prove your answer.' } ] } ] },
      { kind:'steps', t:'Logic Lab', strap:'Puzzles that need careful thinking.', s:'Reasoning', parts:[
        { h:QS, say:'I am a 2-digit number. I am a multiple of 7. My digits add up to 10. I am less than 50.', items:[ { q:'What number am I?', a:'28' }, { q:'Write your own mystery number clues.' } ] },
        { h:CH, say:'A magic square: use 1 to 9 once each. Every row, column and diagonal adds up to 15. The top row starts 2, 7 and the centre is 5.', items:[ { q:'The top right corner is', a:'6' }, { q:'The bottom left corner is', a:'4' }, { q:'The middle of the bottom row is', a:'3' } ] },
        { h:SR, say:'Always, sometimes or never? Give an example to prove it.', items:[ { q:'A multiple of 4 is also a multiple of 2.', opts:['Always', 'Sometimes', 'Never'], a:'Always' }, { q:'Adding two even numbers gives a multiple of 4.', opts:['Always', 'Sometimes', 'Never'], a:'Sometimes' }, { q:'A square number is odd.', opts:['Always', 'Sometimes', 'Never'], a:'Sometimes' }, { q:'Adding three odd numbers gives an even answer.', opts:['Always', 'Sometimes', 'Never'], a:'Never' } ] } ] },
      { kind:'exit', k:'c8', t:'Brilliant! That’s the end of the maths', strap:'A great place to stop and have a break. Tap a number for each line, then tell me two things.', rows:['Place value and Roman numerals', 'Multiplying and factors', 'Fractions and decimals', 'Area and perimeter', 'Logic puzzles'] }
    ] };
  const Y4E = { id:'y4-challenge-english', folder:'year4', t:'Year 4 Challenge: English', short:'Year 4 Challenge: English', sub:'English', st:['lks2'], app:true, time:'One or more sessions: go as far as you like',
    about:'Dickens’s foggy street from A Christmas Carol (Stave One): reading at three levels, a grammar workshop (fronted adverbials, expanded noun phrases, up-levelling, relative clauses as a stretch) and a writer’s challenge describing a foggy Victorian street on Christmas Eve.',
    notes:['Relative clauses are Year 5 content, so treat them as a stretch.', 'In the writing, look for vocabulary borrowed from the extract, and for ambitious choices used correctly rather than lots of them.'],
    pages:[
      { kind:'conf', k:'c1', t:'How confident do you feel?', strap:'There are no wrong answers. Tap a number for each line.', rows:['Reading an old story', 'Answering questions about it', 'Making my sentences powerful'] },
      { kind:'read', t:'Dickens’ foggy street', strap:'Christmas Eve, in Scrooge’s counting-house. Read it twice: once for the story, once in your best Victorian narrator voice!', src:'From A Christmas Carol by Charles Dickens, 1843 (lightly abridged).',
        body:['It was cold, bleak, biting weather; foggy withal; and Scrooge could hear the people in the court outside go wheezing up and down, beating their hands upon their breasts, and stamping their feet upon the pavement stones to warm them.', 'The City clocks had only just gone three, but it was quite dark already: it had not been light all day. Candles were flaring in the windows of the neighbouring offices, like ruddy smears upon the palpable brown air.', 'The fog came pouring in at every chink and keyhole, and was so dense without, that although the court was of the narrowest, the houses opposite were mere phantoms.'],
        words:[['bleak', 'cold, grey and miserable'], ['withal', 'as well'], ['court', 'a small yard between buildings'], ['wheezing', 'breathing noisily'], ['ruddy', 'reddish'], ['palpable', 'so thick you could feel it'], ['chink', 'a tiny gap'], ['dense', 'thick'], ['without', 'outside'], ['phantoms', 'ghosts']],
        lv:{ 'Find it':[ { q:'What time had the City clocks struck?', opts:['three o’clock', 'five o’clock', 'midnight'], a:'three o’clock', s:'Reading: finding facts' }, { q:'What was coming in through every chink and keyhole?', opts:['the fog', 'the snow', 'the wind'], a:'the fog', s:'Reading: finding facts' }, { q:'What were the people outside doing to keep warm?' } ],
          'Think about it':[ { q:'“It had not been light all day.” What does this tell you about the weather?', opts:['It was very foggy and dark', 'It was sunny', 'It was night-time'], a:'It was very foggy and dark', s:'Reading: working things out' }, { q:'Why do you think the candles were already lit?' }, { q:'How would it feel to walk down this street? Use the text.' } ],
          'Dig deeper':[ { q:'Find the simile. What picture does it create?' }, { q:'Why might Dickens describe the houses as “mere phantoms” in a ghost story?' }, { q:'Which three words build the feeling of cold? Explain one.' } ] } },
      { kind:'steps', t:'Grammar Workshop', strap:'Make your sentences as powerful as Dickens’s.', s:'Writing: grammar', parts:[
        { h:QS, say:'Fronted adverbials: add a “when, where or how” to the start, then a comma. For example: As the clocks struck three, the fog crept in.', items:[ { q:'Write the whole sentence: ____, Scrooge counted his coins.' }, { q:'Write the whole sentence: ____, the candles flickered.' } ] },
        { h:CH, say:'Expanded noun phrases: build up the noun. For example: the street → the narrow, fog-filled street with flickering lamps.', items:[ { q:'the door →' }, { q:'the clock →' }, { q:'Up-level it: rewrite “It was cold. Scrooge walked home. The fog was thick.” with a better verb, a description and a simile.' } ] },
        { h:SR, say:'Relative clauses: add extra information with who, which or where, with commas on both sides. For example: Scrooge, who never smiled, locked the door.', items:[ { q:'Write the whole sentence: The fog, ____, filled the room.' }, { q:'Write the whole sentence: Bob Cratchit, ____, warmed his hands.' } ] } ] },
      { kind:'write', t:'Plan it', strap:'Plan a foggy Victorian street on Christmas Eve. Short notes are fine.', task:'Write a few words in each box.', boxes:['I see…', 'I hear…', 'I feel and smell…'], low:'Tired? Fill in one box, or say your ideas aloud.' },
      { kind:'write', t:'Writer’s Challenge', strap:'Describe a foggy Victorian street on Christmas Eve.', task:'Write a paragraph (or more!). Start with “The fog rolled in like…” or choose your own opening.',
        model:['As the clocks struck three, the fog rolled in like a grey wolf, swallowing the narrow street. Candles glowed like ruddy smears in the windows, and the people, who were wheezing in the cold, stamped their frozen feet.'],
        stems:['The fog rolled in like', 'As the clocks struck three,', 'Down the narrow street,', 'I could hear', 'who'], bank:['bleak', 'biting', 'wheezing', 'ruddy', 'dense', 'phantoms', 'crept', 'swirled', 'flickering', 'frozen'],
        sc:['Mild: a fronted adverbial', 'Mild: an expanded noun phrase', 'Spicy: a simile', 'Spicy: a powerful verb', 'Hot: a relative clause', 'Hot: personification (the fog crept…)'], low:'Tired? Two sentences are plenty. Or say them aloud and your teacher will write them.' },
      { kind:'exit', k:'c8', t:'How do you feel now?', strap:'Tap a number for each line, then tell me two things.', rows:['Reading an old story', 'Answering questions about it', 'Making my sentences powerful'] }
    ] };

  /* ---------- Rex and the Duck (EYFS and Year 1): the teacher's warm-up cards, Weekly Reader 2 and maths cards, rebuilt as big,
     picture-led pages. Two booklets in one folder: reading and counting. Reading pages have no read-aloud button: the child decodes. ---------- */
  const REXR = { id:'rex-duck-reading', folder:'rexduck', t:'Rex and the Duck: sounds, words and the story', short:'Rex and the Duck: reading', sub:'Phonics', st:['eyfs', 'ks1'], app:true, big:true, time:'A short reading session, or a few minutes a day for a week',
    about:'Warm-up cards (say the sounds, tricky words, read sentences), then Weekly Reader 2, “Rex and the Duck”, a short decodable story to read three times, and three picture questions.',
    notes:['The sound and word cards are not marked: tap each one when the child says it. You read the ticks under Work (in the Teachers’ area).', 'Read the story three times across the week: first for the words, then for fluency, then for expression.', 'There is no “Read it to me” on the reading pages, on purpose: the child decodes.'],
    pages:[
      { kind:'sounds', t:'Sound Spotter', strap:'Say the sound. Tap it when you have said it.', groups:[['', ['sh', 'ck', 'qu', 's', 'a', 't', 'p', 'i', 'n', 'm', 'd', 'g', 'o', 'e', 'u', 'r', 'h', 'b']]] },
      { kind:'sounds', t:'Tricky Words', strap:'Read the word. Can you spot the tricky bit?', groups:[['New this week', ['to', 'no', 'I']], ['Words we know', ['go', 'the', 'is', 'and']]] },
      { kind:'sounds', t:'Read It!', strap:'Use your sounds and tricky words. Tap each one when you have read it.', wide:true, groups:[['', ['I am Sam.', 'Rex ran to the duck.', 'No, Rex! No!', 'I can go on the ship.']]] },
      { kind:'text', t:'Rex and the Duck', strap:'Weekly Reader 2. Read it to your teacher.', noSay:true, big:true, pic:'🚢 🐕', alt:'A ship and a dog', body:['Sam and Rex go on a ship.', 'The ship is big.'] },
      { kind:'text', t:'Rex and the Duck', strap:'Keep reading.', noSay:true, big:true, pic:'🦆 🐕', alt:'A duck and a dog', body:['A duck is on the deck.', 'Rex ran at the duck.', 'Quack! Quack!'] },
      { kind:'text', t:'Rex and the Duck', strap:'The end of the story.', noSay:true, big:true, pic:'🦆 🐕 💤', alt:'A duck and a dog asleep', body:['The duck sat on Rex!', 'Hush!', 'Rex and the duck nap.'] },
      { kind:'steps', t:'What happened?', strap:'Tap the answer.', s:'Reading: the story', parts:[
        { items:[ { q:'Where did Sam and Rex go?', pic:'🚢', opts:['on a ship', 'to the park', 'to bed'], a:'on a ship' }, { q:'What did the duck say?', pic:'🦆', opts:['Quack! Quack!', 'Woof!', 'Hush!'], a:'Quack! Quack!' }, { q:'Who sat on Rex?', pic:'🐕', opts:['the duck', 'Sam', 'the ship'], a:'the duck' } ] } ], fin:'If you finish: draw Rex and the duck having their nap.' }
    ] };
  const REXC = { id:'rex-duck-counting', folder:'rexduck', t:'Rex and the Duck: counting', short:'Rex and the Duck: counting', sub:'Maths', st:['eyfs', 'ks1'], app:true, big:true, time:'About 10 minutes',
    about:'Maths Cards 3: count with me (touch each one; the last number tells you how many), count and match, give Rex the right number of bones, and “Did Rex count right?”.',
    notes:['Model touching each object once as you count, and stress the last number.', 'In “Give me”, the child taps bones from the pile into the bowl; tapping the bowl takes one back.'],
    pages:[
      { kind:'steps', t:'Count with Me', strap:'Touch each one as you count. The last number tells you how many!', s:'Counting', parts:[
        { items:[ { q:'How many bones?', pic:'🦴🦴🦴🦴', opts:['3', '4', '5'], a:'4' }, { q:'How many ducks?', pic:'🦆🦆🦆🦆🦆🦆', opts:['5', '6', '7'], a:'6' }, { q:'How many fish?', pic:'🐟🐟🐟', opts:['2', '3', '4'], a:'3' }, { q:'How many stars?', pic:'⭐⭐⭐⭐⭐⭐⭐⭐', opts:['7', '8', '9'], a:'8' } ] } ] },
      { kind:'steps', t:'Count and Match', strap:'Count each group. Tap the right number.', s:'Counting', parts:[
        { items:[ { q:'Count the apples.', pic:'🍎🍎🍎🍎🍎', opts:['2', '3', '5', '7', '10'], a:'5' }, { q:'Count the bones.', pic:'🦴🦴', opts:['2', '3', '5', '7', '10'], a:'2' }, { q:'Count the ducks.', pic:'🦆🦆🦆🦆🦆🦆🦆', opts:['2', '3', '5', '7', '10'], a:'7' }, { q:'Count the fish.', pic:'🐟🐟🐟', opts:['2', '3', '5', '7', '10'], a:'3' }, { q:'Count the stars.', pic:'⭐⭐⭐⭐⭐⭐⭐⭐⭐⭐', opts:['2', '3', '5', '7', '10'], a:'10' } ] } ] },
      { kind:'steps', t:'Give Me…', strap:'Tap the bones in the pile to give them to Rex. Tap the bowl to take one back.', s:'Counting out', parts:[
        { items:[ { q:'Give Rex 4 bones.', give:'🦴', a:'4' }, { q:'Give Rex 6 bones.', give:'🦴', a:'6' }, { q:'Give the duck 3 bones.', give:'🦴', a:'3' } ] } ] },
      { kind:'steps', t:'Did Rex Count Right?', strap:'Count to check. Is Rex right or wrong?', s:'Counting', parts:[
        { items:[ { q:'Rex says: “There are 6!”', pic:'🦆🦆🦆🦆🦆🦆', opts:['right', 'wrong'], a:'right' }, { q:'Rex says: “There are 7!”', pic:'🍎🍎🍎🍎🍎🍎🍎🍎', opts:['right', 'wrong'], a:'wrong' }, { q:'How many apples are there really?', pic:'🍎🍎🍎🍎🍎🍎🍎🍎', opts:['6', '7', '8'], a:'8' } ] } ], fin:'If you finish: count the toys near you, touching each one.' }
    ] };


  /* ---------- Week 5 try-out (1 Dec): three resources Patrick made with Claude, rebuilt as app pages with the lesson shape.
     Drafts for a teacher to check: the label answers and the rich/poor answers are BMF's reading of the sheets. ---------- */
  const CASTLE = { id:'castle-defend', folder:'castles', t:'Defend the Castle! (Voyagers)', short:'Defend the Castle!', sub:'Topic', st:['ks1'], app:true, time:'About 20 minutes',
    about:'History (castles), two pages for Voyagers. Label the parts of a castle from a word bank, then design a castle that keeps everyone safe, at Mild, Spicy or Hot.',
    notes:['Model on the canvas: draw a simple castle and say each part as you add it.', 'The labels are marked by the app; the design and the sentence are for you to read.'],
    pages:[
      { kind:'label', t:'Defend the Castle!', strap:'How did a castle keep the people inside safe? Label the parts.', img:'castle', s:'Castles',
        watch:'Watch me. I look at the very top of the castle. Something is flying there, so number 1 is the flag. I tap 1, then I tap the word flag.',
        together:'Let’s do it together. Which part is full of water, all the way round the castle? Point to it on the picture.',
        bank:['moat', 'drawbridge', 'tower', 'battlements', 'arrow slit', 'flag'],
        pins:[{ x:55, y:17, a:'flag' }, { x:19, y:52, a:'tower' }, { x:36, y:55, a:'battlements' }, { x:78, y:47, a:'arrow slit' }, { x:50, y:90, a:'drawbridge' }, { x:22, y:92, a:'moat' }],
        pad:true, padT:'Show me, then try it', sc:['I read each word', 'I matched each word to a part of the castle', 'I can say how one part kept people safe'],
        fin:'If you finish: choose one part and tell your teacher how it kept the people inside safe.' },
      { kind:'draw', t:'Design Your Castle Defence', strap:'Draw a castle that would keep everyone inside safe.',
        watch:'Watch me. I draw the walls first, then a tower at each end. Next I draw a moat all the way round, and a drawbridge that can go up.',
        canvases:['My castle'], low:'Tired? Draw just the moat and the drawbridge. That is plenty.',
        lv:{ Mild:{ task:'Draw a castle with a moat and a drawbridge.' },
          Spicy:{ task:'Add three defences to your castle and label them.', bank:['moat', 'drawbridge', 'tower', 'battlements', 'arrow slit', 'flag'] },
          Hot:{ task:'Finish the sentence.', frame:['The moat keeps the castle safe because ___.'], bank:['enemies', 'water', 'cannot', 'swim', 'across', 'walls'] } },
        sc:['My castle has a moat and a drawbridge', 'I added labels', 'I can explain how one defence works'] }
    ] };
  const TOYBOX = { id:'victorian-toy-box', folder:'victorians', t:'Victorian Toy Box (Adventurers, lesson 4)', short:'Victorian Toy Box', sub:'Topic', st:['lks2'], app:true, time:'About 25 minutes',
    about:'History (Victorians), two pages for Adventurers. Sort six Victorian toys: rich child or poor child? Then draw and write about a rich child and a poor child, at Mild, Spicy or Hot.',
    notes:['Some toys were played with by both: the spinning top is accepted as either. Ask “What is it made of? Who could make one at home?”', 'Keep talk about poverty matter-of-fact and kind: both groups of children played, had families and enjoyed Christmas.'],
    pages:[
      { kind:'sort', t:'Rich Child or Poor Child?', strap:'Look at each Victorian toy. Did it belong to a rich child or a poor child?', s:'Victorians', bins:['Rich', 'Poor'],
        watch:'Watch me. A rocking horse is big, carved and painted. It needs lots of space in a nursery, and it cost a lot of money. So I think it belonged to a rich child.',
        together:'Let’s do it together. A peg doll was made from a wooden clothes peg and a scrap of cloth. Who could make one from things at home?',
        items:[{ t:'rocking horse', img:'rocking-horse', a:'Rich' }, { t:'dolls’ house', img:'dolls-house', a:'Rich' }, { t:'tin soldier', img:'tin-soldier', a:'Rich' },
          { t:'spinning top', img:'spinning-top', a:['Rich', 'Poor'] }, { t:'peg doll', img:'peg-doll', a:'Poor' }, { t:'hoop and stick', img:'hoop', a:'Poor' }],
        note:'Rich families had big houses, servants and a nursery full of toys. Poor families often lived in one or two rooms; children helped at home and made toys from what they could find. Both played games, had families and enjoyed Christmas.',
        sc:['I looked at what each toy was made of', 'I chose Rich or Poor for every toy', 'I can give a reason for one choice'] },
      { kind:'draw', t:'A Rich Child and a Poor Child', strap:'Draw their homes and favourite toys, then choose your challenge.',
        watch:'Watch me. On the rich side I draw a big house with lots of windows and a rocking horse. On the poor side I draw one small room and a peg doll. I add a label to each.',
        canvases:['Rich child: home and favourite toy', 'Poor child: home and favourite toy'], low:'Tired? Draw one child’s toy. That is plenty.',
        lv:{ Mild:{ task:'Draw both children’s homes and toys. Add one label to each.', bank:['nursery', 'servant', 'one room', 'peg doll', 'rocking horse'] },
          Spicy:{ task:'Write two sentences.', frame:['A rich child had ___.', 'A poor child had ___.'], bank:['a nursery', 'servants', 'a rocking horse', 'one room', 'a peg doll', 'jobs at home'] },
          Hot:{ task:'What was the same for both children? Use both or because.', stems:['Both children', 'They were the same because'], box:true } },
        sc:['I drew both homes', 'I added labels', 'I used a fact from today'] }
    ] };
  const MIDWINTER = { id:'bleak-midwinter', folder:'winter', t:'In the Bleak Midwinter (Adventurers and Pioneers)', short:'In the Bleak Midwinter', sub:'English', st:['lks2', 'uks2'], app:true, time:'About 25 minutes',
    about:'The weekly text: verse 1 of Christina Rossetti’s poem (1872, public domain). Read it, find the cold words, questions at Mild, Spicy and Hot, then draw the scene or write a winter verse in the same pattern.',
    notes:['Adventurers mostly draw; Pioneers write the verse. Both are offered on the same page.', 'Mild questions are marked (iron; a stone). Spicy and Hot are for you to read.'],
    pages:[
      { kind:'read', t:'In the Bleak Midwinter', strap:'Read it aloud slowly. Which words make you feel the cold?', s:'Poetry', poem:true,
        watch:'Watch me. I read it slowly, one line at a time. When I read “Earth stood hard as iron”, I imagine the ground frozen so hard you could not dig it.',
        together:'Let’s do it together. Read it again with me. Which words make you feel the cold? Say one each.',
        body:['In the bleak mid-winter', '  Frosty wind made moan,', 'Earth stood hard as iron,', '  Water like a stone;', 'Snow had fallen, snow on snow,', '  Snow on snow,', 'In the bleak mid-winter', '  Long ago.'],
        src:'Christina Rossetti, first published in 1872 (verse 1)', words:[['bleak', 'cold, bare, gloomy'], ['mid-winter', 'the middle of winter'], ['moan', 'a long, low sound'], ['iron', 'a very hard metal']],
        lv:{ 'Mild':[{ q:'What was the earth as hard as?', a:['iron', 'as hard as iron', 'hard as iron'] }, { q:'What was the water like?', a:['a stone', 'stone', 'like a stone'] }],
          'Spicy':[{ q:'Why does the wind “moan”?' }, { q:'Why do you think the poet repeats “snow on snow”?' }],
          'Hot':[{ q:'Find two similes in the verse.' }, { q:'What do the similes tell you about the cold?' }] },
        sc:['I read the verse aloud', 'I found words that make me feel cold', 'I answered my level of questions'] },
      { kind:'draw', t:'Your Winter Verse', strap:'Adventurers: draw it. Pioneers: write a verse in the same pattern.',
        watch:'Watch me. I keep the poem’s pattern and change the words: “In the frosty morning, icy wind did blow…”. I count that each line still fits.',
        canvases:['The scene the poem describes'], low:'Tired? Draw the snow, or fill in just one line.',
        lv:{ Mild:{ task:'Fill in some of the gaps with winter words.', frame:['In the ___ ___,', '___ wind ___,', '___ stood ___ as ___,', '___ like a ___;', '___ had fallen, ___ on ___,', '___ on ___,', 'In the ___ ___', '___ ___.'], bank:['frosty', 'icy', 'bitter', 'silver', 'frozen', 'still', 'glass', 'snow', 'frost', 'whistled'] },
          Spicy:{ task:'Fill every gap with your own winter words.', frame:['In the ___ ___,', '___ wind ___,', '___ stood ___ as ___,', '___ like a ___;', '___ had fallen, ___ on ___,', '___ on ___,', 'In the ___ ___', '___ ___.'] },
          Hot:{ task:'Write your own verse with a simile and a repeated line.', stems:['In the', 'as hard as', 'like a'], box:true } },
        sc:['I used winter words', 'I kept the pattern of the poem', 'Hot: I wrote a simile and a repeated line'] }
    ] };
  /* ---------- folders: a unit or a set of booklets that belong together, so they sit in one place in the library ---------- */
  const FOLDERS = {
    carol:{ n:'A Christmas Carol', e:'🎄', sub:'English', area:'English', about:'A 12-session English unit for Year 3/4 (Adventurers), about two sessions a week for a half term, in twelve lessons, one per session. Dickens’s own words, cut down, with questions at three levels and a piece of writing to keep from every session.' },
    victorians:{ n:'The Victorians', e:'🎩', sub:'Topic', area:'History', about:'History lessons for the Victorians theme: Victorian Schools (Adventurers), the Victorian Toy Box (Adventurers) and Victorian Children at Work (Pioneers). They go with A Christmas Carol and the Victorians Explorer World.',
      school:'This half term our group has been learning about the Victorians in history: what school was like for Victorian children and how it compares with school today, the hard jobs many poor children did, and the laws that changed things (the Factory Act 1833, the Mines Act 1842 and the Education Act 1880). Children have compared then and now, and explained their ideas using facts.' },
    year4:{ n:'Year 4 Challenge', e:'🏔️', sub:['Maths', 'English'], area:'Maths and English', about:'A challenge booklet for Year 4 in two parts: maths (place value, Roman numerals, factors, fractions and decimals, area and perimeter, logic) and English (Dickens’s foggy street, grammar and a writer’s challenge). Every page has a Quick start, a Challenge and a Stretch.' },
    castles:{ n:'Castles', e:'🏰', sub:'Topic', area:'History', about:'History for Voyagers (Year 1/2): what made a castle safe. Label the parts of a castle, then design a castle defence at Mild, Spicy or Hot.' },
    winter:{ n:'Winter poems', e:'❄️', sub:'English', area:'English', about:'Poetry for Adventurers and Pioneers: In the Bleak Midwinter (Christina Rossetti, 1872). Read it aloud, find the cold words, then draw the scene or write a winter verse in the same pattern.' },
    placevalue:{ n:'Tens and ones', e:'🌰', sub:'Maths', area:'Maths', about:'Maths for Voyagers (Year 1/2), Spring 1: two-digit numbers as tens and ones, with Fab’s acorn store. The Number and place value flightpath gives extra practice.' },
    fractions:{ n:'Fractions', e:'🍰', sub:'Maths', area:'Maths', about:'Maths for Spring 1: What Is a Fraction? for Adventurers (Year 3/4) and Equivalent Fractions for Pioneers (Year 5/6). Each lesson is watch, together, then Mild, Spicy or Hot. The Fractions flightpath gives extra practice.' },
    reports:{ n:'Reports', e:'📰', sub:'English', area:'English', about:'English for Spring 1: what a report is and how it is built. All About Polar Bears for Voyagers and All About Roman Roads for Adventurers and Pioneers, both BMF’s own model texts.' },
    romans:{ n:'Romans in Britain', e:'🏛️', sub:'Topic', area:'History', about:'History for Adventurers and Pioneers, Spring 1: who the Romans were, when they came to Britain and what they left behind. It goes with the Ancient Rome Explorer World.',
      school:'This half term our group has been learning about the Romans in Britain in history: where the Romans came from, when they arrived in Britain, the roads, towns and baths they built, and what they left behind. Children have placed events on a timeline using BC and AD.' },
    materials:{ n:'Materials', e:'🧪', sub:'Science', area:'Science', about:'Science for Spring 1: Object or Material? for Voyagers, Solid, Liquid or Gas? for Adventurers and Properties of Materials for Pioneers. Each lesson has a sort the app marks.' },
    funnypoems:{ n:'Funny poems', e:'🦉', sub:'English', area:'English', about:'The weekly text for Adventurers and Pioneers, Spring 1: nonsense poems to hear, say and play with, starting with The Owl and the Pussy-cat (Edward Lear, 1871).' },
    winterstories:{ n:'Winter stories', e:'⛄', sub:'English', area:'English', about:'The weekly text for Voyagers, Spring 1: BMF’s own winter stories with Fab and friends, starting with Fab and the Frosty Morning.' },
    seurat:{ n:'Dot pictures (Seurat)', e:'🎨', sub:'Topic', area:'Art', about:'Art for Spring 1: Georges Seurat and pointillism. Meet the artist, then make a first picture using only dots.' },
    rexduck:{ n:'Rex and the Duck', e:'🦆', sub:['Phonics', 'Maths'], area:'Early Years and Year 1', about:'For EYFS and Year 1: warm-up cards, Weekly Reader 2 and maths cards, with Rex the dog and a duck. Big, picture-led pages.' }
  };
  [CAROL, CAROL2, CAROL3, CAROL4, CAROL5, CAROL6].forEach(b => { b.folder = 'carol'; }); VSCHOOL.folder = 'victorians'; VWORK.folder = 'victorians';
  /* 18 Dec 2026: Spring 1, week 1 (Tue 5 to Fri 8 January 2027). Twelve lessons that match the week's resources on the boards:
     maths, English, science, history, art and the weekly text for Voyagers, Adventurers and Pioneers. Written as lesson files
     and passed through check(). Drafts: a teacher checks every fact. The poem is Edward Lear's (1871, out of copyright);
     every other text is BMF's own. */
  const SPRING1 = [
    {"id": "tens-and-ones", "folder": "placevalue", "t": "Tens and Ones (Voyagers)", "short": "Tens and Ones", "sub": "Maths", "st": ["ks1"], "app": true, "time": "About 15 minutes", "about": "Maths for Voyagers (Year 1/2), Spring 1 week 1: two-digit numbers as tens and ones, with Fab’s acorn store. Watch, try together, then choose Mild, Spicy or Hot.", "notes": ["Ten acorns fill one row. Ask “Why do we write 40 with a zero? What is the zero for?”", "Watch out for children reading 24 as “2 and 4”. National Curriculum: Year 1 count, read and write numbers to 100; Year 2 recognise the place value of each digit in a two-digit number."], "pages": [{"kind": "steps", "t": "Fab’s Acorn Store", "strap": "Ten acorns fill one row. How many tens? How many ones?", "s": "Place value", "parts": [{"h": "Watch me", "say": "Fab has 24 acorns. Ten acorns fill a row. I can fill 2 rows, and 4 are left over. 2 tens and 4 ones make 24.", "aid": {"type": "pw", "w": 24, "a": 20, "b": 4}}, {"h": "Let’s do it together", "say": "Now there are 35 acorns. How many full rows of ten? How many are left over?", "items": [{"q": "How many tens are in 35?", "a": 3}, {"q": "How many ones are in 35?", "a": 5}]}, {"h": "My turn", "items": [{"q": "1 ten and 3 ones make…", "a": 13}, {"q": "2 tens and 6 ones make…", "a": 26}, {"q": "How many tens are in 47?", "a": 4}, {"q": "Tell me how you know."}]}], "sc": ["I can say how many tens", "I can say how many ones", "I can say the whole number"]}, {"kind": "levels", "t": "Choose Your Challenge", "strap": "Mild, Spicy or Hot? You can change your mind.", "lv": {"Mild": [["1 ten and 5 ones", 15], ["2 tens and 0 ones", 20], ["3 tens and 2 ones", 32]], "Spicy": [["5 tens and 2 ones", 52], ["How many ones are in 47?", 7], ["One more than 29", 30]], "Hot": [["9 tens and 0 ones", 90], ["How many tens are in 68?", 6], ["Ten more than 35", 45], ["7 tens and 7 ones", 77]]}, "fin": "If you finish: make up a clue for Fab. “I have __ tens and __ ones. Who am I?”"}]},
    {"id": "what-is-a-fraction", "folder": "fractions", "t": "What Is a Fraction? (Adventurers)", "short": "What Is a Fraction?", "sub": "Maths", "st": ["lks2"], "app": true, "time": "About 25 minutes", "about": "Maths for Adventurers (Year 3/4), Spring 1 week 1: a fraction is equal parts of one whole. Unit and non-unit fractions, the numerator and the denominator, then a fraction bar to draw at Mild, Spicy or Hot.", "notes": ["Ask “Ben says any shape cut into four pieces shows quarters. Do you agree? Show me why.”", "Watch out for children counting parts that are not equal. National Curriculum, Year 3: recognise and use fractions as numbers: unit fractions and non-unit fractions with small denominators.", "The stopping point is after the first page. The Fractions flightpath gives extra practice."], "pages": [{"kind": "steps", "t": "What Is a Fraction?", "strap": "A fraction is equal parts of one whole.", "s": "Fractions", "pad": true, "padT": "Draw a bar and shade it", "parts": [{"h": "Watch me", "say": "I cut a bar into 4 equal parts and shade 1. One out of four equal parts is one quarter. The bottom number, the denominator, says how many equal parts make the whole. The top number, the numerator, says how many parts we have."}, {"h": "Let’s do it together", "say": "A bar is cut into 3 equal parts. 2 parts are shaded.", "items": [{"q": "How many equal parts make the whole?", "a": 3}, {"q": "How many parts are shaded?", "a": 2}, {"q": "Which fraction is shaded?", "a": "2/3", "opts": ["2/3", "3/2", "1/3"]}]}, {"h": "My turn", "items": [{"q": "A bar has 2 equal parts. 1 is shaded. Which fraction?", "a": "1/2", "opts": ["1/2", "2/1", "1/3"]}, {"q": "A bar has 5 equal parts. 2 are shaded. Which fraction?", "a": "2/5", "opts": ["2/5", "5/2", "2/3"]}, {"q": "A circle has 4 equal parts. 3 are shaded. Which fraction?", "a": "3/4", "opts": ["3/4", "4/3", "1/4"]}, {"q": "In 3/8, what is the denominator?", "a": 8}, {"q": "Tell me what the denominator means."}]}], "sc": ["I checked the parts are equal", "I can say the denominator", "I can name the fraction"]}, {"kind": "hinge", "t": "Which Is Right?", "strap": "Look carefully. Are the parts equal?", "items": [{"q": "A square is cut into 4 parts. Is each part one quarter?", "opts": ["Yes, always", "Only if the 4 parts are equal", "No, never"], "ok": "B", "why": ["Four parts must be equal parts to be quarters", "Correct", "They are quarters when the parts are equal"], "id": "i1n0"}, {"q": "Which is bigger: 1/3 or 1/5 of the same bar?", "opts": ["1/5, because 5 is bigger than 3", "1/3, because fewer parts means bigger parts", "They are the same"], "ok": "B", "why": ["More parts means each part is smaller", "Correct", "Thirds and fifths are different sizes"], "id": "i1n1"}]}, {"kind": "draw", "t": "Make Your Own Fractions", "strap": "Draw a bar, cut it into equal parts and shade some.", "canvases": ["My fraction bar"], "low": "Tired? Draw one bar with two equal parts and shade one. That is one half.", "watch": "Watch me. I draw a long bar. I split it into 4 equal parts. I shade 1 part and write 1/4.", "lv": {"Mild": {"task": "Draw a bar with 2 equal parts. Shade 1. Write the fraction.", "bank": ["1/2", "one half"], "frame": [], "stems": [], "box": false}, "Spicy": {"task": "Draw a bar with 5 equal parts. Shade 2. Finish the sentence.", "frame": ["___ out of ___ equal parts are shaded."], "bank": ["2", "5", "2/5"], "stems": [], "box": false}, "Hot": {"task": "Draw a square cut into 4 parts that are not quarters. Explain why.", "stems": ["These are not quarters because"], "box": true, "frame": [], "bank": []}}, "sc": ["My parts are equal", "I shaded the right number of parts", "I wrote the fraction"]}]},
    {"id": "equivalent-fractions", "folder": "fractions", "t": "Equivalent Fractions (Pioneers)", "short": "Equivalent Fractions", "sub": "Maths", "st": ["uks2"], "app": true, "time": "About 25 minutes", "about": "Maths for Pioneers (Year 5/6), Spring 1 week 1: equivalent fractions and simplifying. Watch, try together, choose Mild, Spicy or Hot, then Always, Sometimes or Never.", "notes": ["Ask “Is four eighths bigger than one half because its numbers are bigger? Convince me with a drawing.”", "Watch out for adding the same number to the top and bottom (one half is not two thirds). National Curriculum: Year 5 identify, name and write equivalent fractions of a given fraction, represented visually; Year 6 use common factors to simplify fractions.", "The stopping point is after the first page. The Fractions flightpath gives extra practice."], "pages": [{"kind": "steps", "t": "Equivalent Fractions", "strap": "Different numbers, same amount.", "s": "Fractions", "pad": true, "padT": "Draw bars to check", "parts": [{"h": "Watch me", "say": "One half, two quarters and four eighths all shade the same amount of a bar. They are equivalent fractions. To make one, multiply or divide the numerator and the denominator by the same number. 3/4 = 6/8, because I doubled the top and the bottom."}, {"h": "Let’s do it together", "say": "To simplify, divide the top and the bottom by the same number until you cannot go any further.", "items": [{"q": "2/3 = ?/12. What is the missing numerator?", "a": 8}, {"q": "Simplify 10/15.", "a": "2/3", "opts": ["2/3", "5/10", "1/5"]}, {"q": "True or false? 3/5 = 6/10", "a": "True", "opts": ["True", "False"]}]}, {"h": "My turn", "items": [{"q": "1/2 = ?/6. What is the missing numerator?", "a": 3}, {"q": "3/4 = ?/12. What is the missing numerator?", "a": 9}, {"q": "Simplify 4/8.", "a": "1/2", "opts": ["1/2", "2/6", "1/4"]}, {"q": "Simplify 6/9.", "a": "2/3", "opts": ["2/3", "3/6", "1/3"]}, {"q": "Tell me what you multiplied or divided by."}]}], "sc": ["I multiplied or divided the top and the bottom by the same number", "I can find an equivalent fraction", "I can simplify a fraction"]}, {"kind": "levels", "t": "Choose Your Challenge", "strap": "Find the missing number. Mild, Spicy or Hot?", "lv": {"Mild": [["1/2 = ?/6", 3], ["1/3 = ?/9", 3], ["2/5 = ?/10", 4], ["3/4 = ?/12", 9]], "Spicy": [["4/8 = 1/?", 2], ["6/9 = 2/?", 3], ["15/20 = 3/?", 4], ["8/12 = 2/?", 3]], "Hot": [["18/24 = ?/4", 3], ["28/42 = 2/?", 3], ["3/5 = ?/25", 15], ["10/15 = 4/?", 6]]}}, {"kind": "asn", "t": "Always, Sometimes or Never?", "strap": "Talk it through. Can you find an example?", "items": [{"q": "Multiplying the numerator and the denominator by the same number changes the size of a fraction.", "a": "never", "why": "the new fraction is equivalent: 1/2 = 2/4"}, {"q": "A fraction with bigger numbers is a bigger fraction.", "a": "sometimes", "why": "4/8 equals 1/2, but 3/4 is bigger than 1/2"}, {"q": "A fraction can be simplified.", "a": "sometimes", "why": "4/8 simplifies to 1/2, but 3/5 is already in its simplest form"}]}]},
    {"id": "polar-bears-report", "folder": "reports", "t": "All About Polar Bears (Voyagers)", "short": "All About Polar Bears", "sub": "English", "st": ["ks1"], "app": true, "time": "About 15 minutes", "about": "English for Voyagers (Year 1/2), Spring 1 week 1: what is a report? Our own short model report, with questions at three levels, then a polar bear to draw and a fact to write.", "notes": ["This is our own model text for the unit. Next lesson the class collects penguin facts.", "Ask “What would change if this were a story about a polar bear?” Mild and Spicy questions are marked; Dig deeper is for you to read."], "pages": [{"kind": "read", "t": "All About Polar Bears", "strap": "A report tells us true things. Listen, then read.", "s": "Reports", "watch": "Watch me. I read the title first. It tells me what the report is about. Then I look for the headings.", "together": "Let’s do it together. Put your thumb up each time you hear a fact.", "body": ["Polar bears are big bears. They live in the Arctic, where it is very cold.", "What do they look like? Polar bears have thick fur that looks white. They have big paws to help them walk on snow.", "What do they eat? Polar bears are good swimmers. They catch and eat seals.", "Did you know? A baby polar bear is called a cub."], "src": "A BMF model report", "words": [["Arctic", "the very cold land and sea at the top of the world"], ["fur", "thick hair that keeps an animal warm"], ["cub", "a baby bear"]], "lv": {"Find it": [{"q": "Where do polar bears live?", "opts": ["The Arctic", "The jungle", "The desert"], "a": "The Arctic"}, {"q": "What is a baby polar bear called?", "opts": ["a pup", "a cub", "a kit"], "a": "a cub"}], "Think about it": [{"q": "Why do polar bears have big paws?", "opts": ["To help them walk on snow", "To help them climb trees"], "a": "To help them walk on snow"}, {"q": "Is this a story or a report?", "opts": ["A story", "A report"], "a": "A report"}], "Dig deeper": [{"q": "How do you know this is a report and not a story?"}]}, "sc": ["I found the title", "I found a fact", "I can say what a report is for"]}, {"kind": "draw", "t": "My Polar Bear Fact", "strap": "Draw a polar bear, then choose your challenge.", "canvases": ["My polar bear"], "low": "Tired? Draw the bear and tell your teacher one fact.", "lv": {"Mild": {"task": "Draw a polar bear. Add one label.", "bank": ["fur", "paw", "snow", "cub"], "frame": [], "stems": [], "box": false}, "Spicy": {"task": "Finish the sentences.", "frame": ["Polar bears live in ___.", "Polar bears have ___ fur."], "bank": ["the Arctic", "thick", "white"], "stems": [], "box": false}, "Hot": {"task": "Write your own fact about polar bears.", "stems": ["Polar bears", "Did you know"], "box": true, "frame": [], "bank": []}}, "sc": ["I drew a polar bear", "I added a label or a fact", "My fact is true"]}]},
    {"id": "roman-roads-report", "folder": "reports", "t": "All About Roman Roads (Adventurers and Pioneers)", "short": "All About Roman Roads", "sub": "English", "st": ["lks2", "uks2"], "app": true, "time": "About 25 minutes", "about": "English for Adventurers and Pioneers, Spring 1 week 1: what makes a report? Our own model report on Roman roads, with questions at three levels, then a sort of what belongs in a report. It starts the unit “A guide to Roman Britain”.", "notes": ["Our own text, written for this unit; the facts are a draft for you to check. Ask “Why do you think the writer used headings instead of one long piece of writing?”", "The stopping point is after the Find it questions. Pioneers start at Dig deeper: tense (present for things still true, past for things that happened) and formal phrases such as “are known for”.", "National Curriculum: Years 3 and 4 discuss writing similar to that which they are planning to write, to learn from its structure, vocabulary and grammar; Years 5 and 6 use similar writing as models for their own."], "pages": [{"kind": "read", "t": "All About Roman Roads", "strap": "Our model report. Read it, then look at how it is built.", "s": "Reports", "watch": "Watch me. I read the title, then each heading. The headings tell me what each section is about before I read it.", "together": "Let’s do it together. Which heading would you look under to find out how a road was made?", "body": ["Introduction. Roman roads are some of the most famous roads in history. The Romans built them across Britain nearly 2,000 years ago, and parts of them can still be seen today.", "Why were they built? The Roman army needed to travel quickly between its forts and towns. Messengers, traders and carts also used the roads to carry letters, food and goods.", "How were they made? First, builders dug a wide trench. Next, they filled it with layers of large stones, smaller stones and gravel. Finally, they laid flat paving stones on top. The road was higher in the middle (this curve is called a camber), so that rain ran off into ditches at the sides.", "Where did they go? Roman roads are known for being straight, because a straight road is the shortest way between two places. Watling Street ran from the coast of Kent, through London (Londinium), to Wroxeter, near Wales.", "Did you know? Some modern roads, such as parts of the A5, follow the line of Watling Street."], "src": "A BMF model report. The facts are a draft for the teacher to check.", "words": [["trench", "a long, narrow hole dug in the ground"], ["gravel", "lots of very small stones"], ["camber", "the gentle curve that makes a road higher in the middle"], ["goods", "things that are bought and sold"]], "lv": {"Find it": [{"q": "What did the builders dig first?", "opts": ["A wide trench", "A deep well", "A tunnel"], "a": "A wide trench"}, {"q": "What is the curve of the road called?", "opts": ["A camber", "A ditch", "A trench"], "a": "A camber"}, {"q": "Which section tells us how the roads were made?", "opts": ["Introduction", "How were they made?", "Where did they go?"], "a": "How were they made?"}], "Think about it": [{"q": "Why were Roman roads straight?", "opts": ["A straight road is the shortest way", "Straight roads look smart", "The Romans had no maps"], "a": "A straight road is the shortest way"}, {"q": "Which three words show the order things happened?", "opts": ["First, Next, Finally", "Why, How, Where", "Large, smaller, flat"], "a": "First, Next, Finally"}, {"q": "Why did the rain run off the road?", "opts": ["The road was higher in the middle", "The road was made of sand"], "a": "The road was higher in the middle"}], "Dig deeper": [{"q": "Find one sentence in the present tense and one in the past tense. Why does the writer use both?"}, {"q": "Find a phrase that sounds formal. How would you say it to a friend?"}]}, "sc": ["I found the title and the headings", "I found a technical word and its meaning", "I can say what a report is for"]}, {"kind": "sort", "t": "What Makes a Report?", "strap": "Does it belong in a report? Sort each card.", "bins": ["In a report", "Not in a report"], "items": [{"t": "a title", "a": "In a report"}, {"t": "“Once upon a time”", "a": "Not in a report"}, {"t": "headings", "a": "In a report"}, {"t": "facts", "a": "In a report"}, {"t": "made-up characters", "a": "Not in a report"}, {"t": "technical words", "a": "In a report"}, {"t": "a labelled diagram", "a": "In a report"}, {"t": "the writer’s opinions", "a": "Not in a report"}], "note": "A report gives true information about one subject. It is organised under headings, uses facts and technical words, and often has a diagram and a “Did you know?” box.", "sc": ["I sorted every card", "I can name three things a report has"]}]},
    {"id": "who-were-the-romans", "folder": "romans", "t": "Who Were the Romans? (Adventurers and Pioneers)", "short": "Who Were the Romans?", "sub": "Topic", "st": ["lks2", "uks2"], "app": true, "time": "About 15 minutes", "about": "History for Adventurers and Pioneers, Spring 1 week 1: where the Romans came from, the Roman Empire and when they came to Britain, then six events to put in order on a timeline. Goes with the Ancient Rome Explorer World.", "notes": ["With care: this unit stays with everyday life and what the Romans built. The arrival in Britain is told as an arrival, without battle detail.", "Order for the timeline: First Olympic Games (776 BC), Rome begins (753 BC, legend), Romans arrive in Britain (AD 43), Hadrian’s Wall is begun (AD 122), Roman rule in Britain ends (AD 410), Victoria becomes queen (1837). Roman rule lasted 367 years.", "National Curriculum, Key Stage 2: the Roman Empire and its impact on Britain."], "pages": [{"kind": "read", "t": "Who Were the Romans?", "strap": "A city that grew into an empire.", "s": "Romans", "together": "Let’s do it together. Find Rome and Britain on the map on the board. Which sea would a Roman ship cross first?", "body": ["The Romans came from the city of Rome, in the country we now call Italy.", "Over hundreds of years they came to rule lands all around the Mediterranean Sea. This was the Roman Empire.", "In AD 43 the Romans came to Britain. They stayed for more than 350 years.", "They built towns, roads and baths, and brought new foods and new words."], "src": "A BMF text. The facts are a draft for the teacher to check.", "words": [["empire", "many lands ruled by one ruler"], ["emperor", "the ruler of an empire"], ["AD", "years counted forwards from year 1"], ["BC", "years counted backwards before year 1"]], "lv": {"Find it": [{"q": "Which city did the Romans come from?", "opts": ["Rome", "London", "Athens"], "a": "Rome"}, {"q": "When did the Romans come to Britain?", "opts": ["AD 43", "AD 410", "753 BC"], "a": "AD 43"}], "Think about it": [{"q": "Which came first?", "opts": ["The Romans arriving in Britain", "Queen Victoria"], "a": "The Romans arriving in Britain"}, {"q": "Hadrian’s Wall was begun in AD 122. Was that before or after the Romans arrived in Britain?", "opts": ["Before", "After"], "a": "After"}], "Dig deeper": [{"q": "Roman rule in Britain lasted from AD 43 to AD 410. How many years is that?"}, {"q": "Why might people far from Rome have wanted Roman roads, baths and towns? Why might they not?"}]}, "sc": ["I can say where the Romans came from", "I can say when they came to Britain"]}, {"kind": "rank", "timeline": true, "t": "The Romans on a Timeline", "strap": "Tap the events in order, earliest first. BC years count backwards!", "items": [["Victoria becomes queen", "1837"], ["Romans arrive in Britain", "AD 43"], ["First Olympic Games", "776 BC, in Ancient Greece"], ["Roman rule in Britain ends", "AD 410"], ["Rome begins", "753 BC, in the legend"], ["Hadrian’s Wall is begun", "AD 122"]], "fin": "If you finish: choose one event and make a timeline card with its date and a small picture.", "sc": ["I put BC before AD", "I can say one thing that happened before the Romans came"]}]},
    {"id": "object-or-material", "folder": "materials", "t": "Object or Material? (Voyagers)", "short": "Object or Material?", "sub": "Science", "st": ["ks1"], "app": true, "time": "About 15 minutes", "about": "Science for Voyagers (Year 1/2), Spring 1 week 1: an object is a thing; a material is what it is made from. Sort eight everyday objects by material, then draw something made of two materials.", "notes": ["Ask “Could a window be made of wood? What would go wrong?” The ruler is accepted as plastic or wood.", "National Curriculum, Year 1: distinguish between an object and the material from which it is made; identify and name a variety of everyday materials, including wood, plastic, glass, metal, water and rock."], "pages": [{"kind": "sort", "t": "What Is It Made From?", "strap": "An object is a thing. A material is what it is made from.", "s": "Materials", "bins": ["Wood", "Metal", "Glass", "Plastic"], "watch": "Watch me. Here are two spoons. The object is a spoon. One is made of metal and one is made of wood. Metal and wood are materials.", "together": "Let’s do it together. Hold up one thing near you. What is it? What is it made from?", "items": [{"t": "door", "pic": "🚪", "a": "Wood"}, {"t": "key", "pic": "🔑", "a": "Metal"}, {"t": "window", "a": "Glass"}, {"t": "pencil", "pic": "✏️", "a": "Wood"}, {"t": "spoon", "pic": "🥄", "a": "Metal"}, {"t": "drinking glass", "a": "Glass"}, {"t": "squeezy bottle", "pic": "🧴", "a": "Plastic"}, {"t": "ruler", "pic": "📏", "a": ["Plastic", "Wood"]}], "note": "The object is the thing. The material is what it is made from. Some objects can be made from more than one material: a ruler can be plastic or wood.", "sc": ["I said the name of each object", "I chose a material for each one", "I can name one object and its material"]}, {"kind": "draw", "t": "Two Materials", "strap": "Find something at home made of two materials.", "canvases": ["My object"], "low": "Tired? Hold up one thing and tell us what it is made from.", "lv": {"Mild": {"task": "Draw your object. Say what it is.", "bank": ["wood", "metal", "glass", "plastic"], "frame": [], "stems": [], "box": false}, "Spicy": {"task": "Draw your object and label its two materials.", "bank": ["wood", "metal", "glass", "plastic", "wool", "rock"], "frame": [], "stems": [], "box": false}, "Hot": {"task": "Finish the sentence.", "frame": ["My ___ is made of ___ and ___."], "bank": ["wood", "metal", "glass", "plastic", "wool", "rock"], "stems": [], "box": false}}, "sc": ["I drew an object", "I named a material"]}]},
    {"id": "solid-liquid-gas", "folder": "materials", "t": "Solid, Liquid or Gas? (Adventurers)", "short": "Solid, Liquid or Gas?", "sub": "Science", "st": ["lks2"], "app": true, "time": "About 15 minutes", "about": "Science for Adventurers (Year 3/4), Spring 1 week 1: states of matter. Sort nine everyday things into solid, liquid or gas, then decide about a tricky one: sand.", "notes": ["Teacher demonstration only: water, a glass, a bowl and a balloon. Ask “Is ketchup a solid or a liquid? How could we find out?”", "Sand: each grain is a tiny solid that keeps its own shape; a pile of grains can be poured. National Curriculum, Year 4: compare and group materials together, according to whether they are solids, liquids or gases."], "pages": [{"kind": "sort", "t": "Solid, Liquid or Gas?", "strap": "Everything around us is a solid, a liquid or a gas.", "s": "States of matter", "bins": ["Solid", "Liquid", "Gas"], "watch": "Watch me. I pour water from a tall glass into a wide bowl. The shape changes. The amount stays the same. Water is a liquid. I blow up a balloon. The air fills all the space inside. Air is a gas.", "together": "Let’s do it together. An ice cube keeps its shape. Solid, liquid or gas? What will it be in ten minutes? Why?", "items": [{"t": "ice cube", "a": "Solid"}, {"t": "water", "pic": "💧", "a": "Liquid"}, {"t": "brick", "a": "Solid"}, {"t": "air in a balloon", "pic": "🎈", "a": "Gas"}, {"t": "milk", "pic": "🥛", "a": "Liquid"}, {"t": "wooden spoon", "pic": "🥄", "a": "Solid"}, {"t": "honey", "pic": "🍯", "a": "Liquid"}, {"t": "the air we breathe", "a": "Gas"}, {"t": "sand", "a": "Solid"}], "note": "A solid keeps its own shape. A liquid flows, can be poured and takes the shape of its container. A gas spreads out to fill any space and can be squashed.", "sc": ["I sorted every card", "I can say one thing about solids, liquids and gases"]}, {"kind": "hinge", "t": "The Tricky One", "strap": "Sand can be poured, like a liquid. So what is it?", "items": [{"q": "Sand can be poured. Is sand a liquid?", "opts": ["Yes. It pours, so it is a liquid", "No. Each grain is a tiny solid", "It is a gas"], "ok": "B", "why": ["A pile of grains pours, but each grain keeps its own shape", "Correct", "A gas spreads out to fill any space. Sand does not"], "id": "i1n0"}], "fin": "If you finish: find a solid, a liquid and a gas in a kitchen."}]},
    {"id": "properties-of-materials", "folder": "materials", "t": "Properties of Materials (Pioneers)", "short": "Properties of Materials", "sub": "Science", "st": ["uks2"], "app": true, "time": "About 15 minutes", "about": "Science for Pioneers (Year 5/6), Spring 1 week 1: properties of materials. Sort eight objects by whether a magnet pulls them, test three statements, then choose the best material for a job and say which property makes it right.", "notes": ["Teacher demonstration only, with household objects and a fridge magnet. Ask “Which property matters most for a raincoat? What would happen if we chose the wrong material?”", "Watch out for “all metals are magnetic”: iron, steel, nickel and cobalt are, but aluminium, copper and gold are not.", "National Curriculum, Year 5: compare and group together everyday materials on the basis of their properties, including their hardness, solubility, transparency, conductivity (electrical and thermal), and response to magnets."], "pages": [{"kind": "sort", "t": "Does a Magnet Pull It?", "strap": "A property is what a material is like. Is each one magnetic?", "s": "Properties of materials", "bins": ["Magnetic", "Not magnetic"], "watch": "Watch me. I test a steel paperclip with a magnet. The magnet pulls it, so steel is magnetic. I test a wooden spoon. Nothing happens, so wood is not magnetic.", "together": "Let’s do it together. Lena says all metals are magnetic. How could she test this?", "items": [{"t": "steel paperclip", "pic": "📎", "a": "Magnetic"}, {"t": "aluminium foil", "a": "Not magnetic"}, {"t": "iron nail", "a": "Magnetic"}, {"t": "copper wire", "a": "Not magnetic"}, {"t": "wooden spoon", "pic": "🥄", "a": "Not magnetic"}, {"t": "glass jar", "a": "Not magnetic"}, {"t": "gold ring", "pic": "💍", "a": "Not magnetic"}, {"t": "plastic ruler", "pic": "📏", "a": "Not magnetic"}], "note": "Iron, steel, nickel and cobalt are magnetic. Most other metals, such as aluminium, copper and gold, are not. Wood, glass and plastic are not magnetic.", "sc": ["I sorted every card", "I can name a metal that is not magnetic"]}, {"kind": "asn", "t": "Always, Sometimes or Never?", "strap": "Talk it through. Can you find an example?", "items": [{"q": "Metals are magnetic.", "a": "sometimes", "why": "iron and steel are; aluminium, copper and gold are not"}, {"q": "A transparent material lets you see through it.", "a": "always", "why": "that is what transparent means"}, {"q": "A thermal insulator lets heat pass through easily.", "a": "never", "why": "an insulator slows heat down; a conductor lets it pass"}]}, {"kind": "write", "t": "The Right Material for the Job", "strap": "Choose the best material and say which property makes it right.", "task": "Choose the best material for a window, a saucepan and a raincoat. Say which property makes it the right choice.", "stems": ["The best material for a window is", "A saucepan is made of metal because", "A raincoat needs to be"], "bank": ["glass", "metal", "plastic", "transparent", "waterproof", "hard", "flexible", "a thermal conductor", "a thermal insulator"], "sc": ["I named a material for each job", "I used a property word", "I used because"], "low": "Tired? Choose one object near you and tell us two of its properties.", "fin": "If you finish: why is a saucepan made of metal, but its handle made of wood or plastic?", "model": [], "boxes": []}]},
    {"id": "owl-and-pussy-cat", "folder": "funnypoems", "t": "The Owl and the Pussy-cat (Adventurers and Pioneers)", "short": "The Owl and the Pussy-cat", "sub": "English", "st": ["lks2", "uks2"], "app": true, "time": "About 15 minutes", "about": "The weekly text for Adventurers and Pioneers, Spring 1 week 1: Edward Lear’s nonsense poem (1871, out of copyright), one verse to a page with questions at three levels, then a verse or a nonsense word of the child’s own.", "notes": ["Read with expression first. Join in with the lines that repeat, and choose an action for the boat, the ring and the dance.", "Rhymes inside one line: honey and money, Owl and fowl, married and tarried, away and day, willing and shilling, mince and quince, hand and sand. Find it and Think about it are marked; Dig deeper is for you to read.", "National Curriculum, Years 3 and 4: prepare poems to read aloud and to perform, showing understanding through intonation, tone, volume and action."], "pages": [{"kind": "read", "t": "The Owl and the Pussy-cat", "strap": "Hear it, then say it. Join in with the lines that repeat.", "s": "Poetry", "poem": true, "body": ["The Owl and the Pussy-cat went to sea", "  In a beautiful pea-green boat,", "They took some honey, and plenty of money,", "  Wrapped up in a five-pound note.", "The Owl looked up to the stars above,", "  And sang to a small guitar,", "“O lovely Pussy! O Pussy, my love,", "  What a beautiful Pussy you are,", "    You are,", "    You are!", "What a beautiful Pussy you are!”"], "src": "The Owl and the Pussy-cat by Edward Lear, from his book of 1871 (out of copyright)", "watch": "Watch me. I read it slowly, one line at a time. When a line repeats, I say it a little more quietly, like an echo.", "together": "Let’s do it together. Join in with “You are, you are!”", "lv": {"Find it": [{"q": "What colour was the boat?", "opts": ["pea-green", "sky-blue", "bright red"], "a": "pea-green"}, {"q": "What did the Owl sing to?", "opts": ["a small guitar", "a big drum"], "a": "a small guitar"}], "Think about it": [{"q": "Which word rhymes with honey in the same line?", "opts": ["money", "boat", "note"], "a": "money"}], "Dig deeper": [{"q": "Which lines repeat? Why do you think Lear repeats them?"}]}, "sc": ["I joined in with the lines that repeat", "I found a rhyme"], "words": []}, {"kind": "read", "t": "The Land Where the Bong-Tree Grows", "strap": "Verse two. What do they need?", "s": "Poetry", "poem": true, "body": ["Pussy said to the Owl, “You elegant fowl!", "  How charmingly sweet you sing!", "O let us be married! too long we have tarried:", "  But what shall we do for a ring?”", "They sailed away, for a year and a day,", "  To the land where the Bong-Tree grows", "And there in a wood a Piggy-wig stood", "  With a ring at the end of his nose,", "    His nose,", "    His nose,", "With a ring at the end of his nose."], "src": "The Owl and the Pussy-cat by Edward Lear, from his book of 1871 (out of copyright)", "words": [["fowl", "a bird"], ["tarried", "waited"]], "lv": {"Find it": [{"q": "How long did they sail?", "opts": ["A year and a day", "A week", "Ten years"], "a": "A year and a day"}, {"q": "Who had a ring at the end of his nose?", "opts": ["The Piggy-wig", "The Turkey", "The Owl"], "a": "The Piggy-wig"}], "Think about it": [{"q": "What does tarried mean?", "opts": ["waited", "hurried", "sang"], "a": "waited"}], "Dig deeper": [{"q": "The Bong-Tree is made up. What might it look like?"}]}}, {"kind": "read", "t": "The Wedding", "strap": "The last verse. What do you think will happen?", "s": "Poetry", "poem": true, "body": ["“Dear Pig, are you willing to sell for one shilling", "  Your ring?” Said the Piggy, “I will.”", "So they took it away, and were married next day", "  By the Turkey who lives on the hill.", "They dined on mince, and slices of quince,", "  Which they ate with a runcible spoon;", "And hand in hand, on the edge of the sand,", "  They danced by the light of the moon,", "    The moon,", "    The moon,", "They danced by the light of the moon."], "src": "The Owl and the Pussy-cat by Edward Lear, from his book of 1871 (out of copyright)", "words": [["shilling", "an old coin"], ["quince", "a fruit like a hard pear"], ["mince", "food chopped very small"], ["runcible", "a word Edward Lear made up!"]], "lv": {"Find it": [{"q": "How much did the ring cost?", "opts": ["One shilling", "Five pounds", "Nothing"], "a": "One shilling"}, {"q": "Who married them?", "opts": ["The Turkey", "The Piggy", "The moon"], "a": "The Turkey"}], "Think about it": [{"q": "Which word did Edward Lear invent?", "opts": ["runcible", "quince", "mince"], "a": "runcible"}], "Dig deeper": [{"q": "Why do you think Lear invented words instead of using real ones?"}]}}, {"kind": "write", "t": "Play With the Poem", "strap": "Hear it, say it, then make it your own.", "task": "Invent a new verse about the next part of their journey, or invent a nonsense word of your own and say what it means.", "stems": ["They sailed away to", "My nonsense word is", "It means"], "bank": ["pea-green", "moon", "danced", "sailed", "beautiful", "runcible"], "sc": ["I kept the pattern or invented a word", "I read my lines aloud"], "low": "Tired? Close your eyes and listen. Which picture from the poem can you see most clearly?", "model": [], "boxes": []}]},
    {"id": "fab-frosty-morning", "folder": "winterstories", "t": "Fab and the Frosty Morning (Voyagers)", "short": "Fab and the Frosty Morning", "sub": "English", "st": ["ks1"], "app": true, "time": "About 15 minutes", "about": "The weekly text for Voyagers (Year 1/2), Spring 1 week 1: our own winter story with Fab, Mum, Bramble and Moss, with questions at three levels and a frosty morning to draw. It links to science (melting).", "notes": ["Our own story, with the characters as they are in the books. There are no wrong answers when we talk about a story.", "Say the sound words together (crunch, crunch, crunch; drip, drip, drip) and make an action for each. National Curriculum, Years 1 and 2: discuss the sequence of events and answer questions about stories."], "pages": [{"kind": "read", "t": "Fab and the Frosty Morning", "strap": "A winter story to share.", "s": "Stories", "watch": "Watch me. I read the story aloud. When I read “crunch, crunch, crunch”, I make my voice crunchy.", "together": "Let’s do it together. Say the sound words with me. Can you make an action for each?", "body": ["One cold morning, Fab looked out of the den. Everything was white!", "“It is frost,” said Mum.", "Fab put on a red hat and went outside. Crunch, crunch, crunch went the grass.", "Bramble was by a puddle. “Look! The puddle is hard, like glass,” said Bramble.", "Moss came with a flask of warm milk. The three friends sat on a log and watched the sun come up.", "Slowly, the frost began to melt. Drip, drip, drip.", "“Where did the white go?” asked Fab.", "“The sun warmed it,” said Moss. “It turned back into water.”", "Fab smiled. “I like frost,” said Fab, “but I like warm milk more.”"], "src": "A BMF story", "words": [["frost", "tiny bits of ice on cold things"], ["den", "Fab’s home"], ["flask", "a bottle that keeps a drink warm"], ["melt", "to turn from ice into water"]], "lv": {"Find it": [{"q": "What colour was everything?", "opts": ["white", "green", "red"], "a": "white"}, {"q": "Who was by the puddle?", "opts": ["Bramble", "Moss", "Mum"], "a": "Bramble"}, {"q": "What did Moss bring?", "opts": ["a flask of warm milk", "a red hat", "a log"], "a": "a flask of warm milk"}], "Think about it": [{"q": "Why did the frost melt?", "opts": ["The sun warmed it", "Fab ate it", "The wind blew it away"], "a": "The sun warmed it"}, {"q": "What sound did the grass make?", "opts": ["crunch", "drip", "splash"], "a": "crunch"}], "Dig deeper": [{"q": "Where did the white go? Explain it to Fab in your own words."}, {"q": "How do you think Fab felt at the end?"}]}, "sc": ["I listened to the story", "I joined in with the sound words", "I answered a question"]}, {"kind": "draw", "t": "Draw Fab’s Frosty Morning", "strap": "What is white? What is warm?", "canvases": ["Fab’s frosty morning"], "low": "Tired? Listen to the story again and do the actions for crunch and drip.", "lv": {"Mild": {"task": "Draw the frosty morning. Add one label.", "bank": ["frost", "hat", "sun", "puddle"], "frame": [], "stems": [], "box": false}, "Spicy": {"task": "Finish the sentences.", "frame": ["The frost was ___.", "The milk was ___."], "bank": ["white", "cold", "warm"], "stems": [], "box": false}, "Hot": {"task": "What do you like best on a cold day? Tell us, or write it.", "stems": ["On a cold day I like"], "box": true, "frame": [], "bank": []}}, "sc": ["I drew something white", "I drew something warm"]}]},
    {"id": "seurat-first-dots", "folder": "seurat", "t": "Your First Dots: Georges Seurat (all classes)", "short": "Your First Dots (Seurat)", "sub": "Topic", "st": ["ks1", "lks2", "uks2"], "app": true, "time": "About 15 minutes", "about": "Art for Voyagers, Adventurers and Pioneers, Spring 1 week 1: meet Georges Seurat and pointillism, then make a first picture using only dots at Mild, Spicy or Hot. The dots are this week’s mini outcome.", "notes": ["Look together at A Sunday on La Grande Jatte on the Art Institute of Chicago’s website, far away and then zoomed in. Voyagers say Seurat’s name (“Sur-ah”) and spot the dots; older classes use the word pointillism.", "Ask “Why might an artist choose dots instead of brush strokes?” Keep the dots: next week we mix colours from dots. Dots can be made on screen, or with a cotton bud and paint, or with felt tips.", "National Curriculum: Key Stage 1 learn about the work of a range of artists; Key Stage 2 learn about great artists in history."], "pages": [{"kind": "text", "t": "Meet Georges Seurat", "strap": "He painted with thousands of tiny dots.", "s": "Art", "pic": "🎨", "body": ["Georges Seurat was a French painter, born in Paris in 1859.", "He put tiny dots of colour side by side. From far away, our eyes mix the dots into a picture. This way of painting is called pointillism.", "His most famous painting, A Sunday on La Grande Jatte, shows people relaxing in a park by a river in Paris. It took him about two years. It is huge: about 2 metres tall and 3 metres wide."], "words": [["pointillism", "painting with lots of tiny dots of colour"]], "together": "Let’s do it together. Look at the painting from far away. What can you see? Now zoom in. What changes?"}, {"kind": "draw", "t": "Your First Dots", "strap": "No lines today. Only dots!", "canvases": ["My dot picture"], "low": "Tired? Fill one small circle with dots of one colour. That is plenty.", "watch": "Watch me. I do not draw a line. I tap dots close together to fill a shape. Close dots look dark. Dots far apart look light.", "lv": {"Mild": {"task": "Fill a circle with dots of one colour. Try dots close together, then far apart.", "frame": [], "stems": [], "bank": [], "box": false}, "Spicy": {"task": "Put yellow dots and blue dots side by side. Step back. What colour do you see?", "stems": ["From far away I can see"], "frame": [], "bank": [], "box": false}, "Hot": {"task": "Make a small picture using only dots: an apple, a sun or a leaf. Use two or three colours and no outline.", "stems": ["I used dots of", "From far away it looks"], "box": true, "frame": [], "bank": []}}, "sc": ["I used only dots", "I tried dots close together and far apart", "I looked at my picture from far away"]}]}
  ];
  const LIB = [Y34, Y56, CAROL, CAROL2, CAROL3, CAROL4, CAROL5, CAROL6, VSCHOOL, TOYBOX, VWORK, Y4M, Y4E, REXR, REXC, CASTLE, MIDWINTER, ...SPRING1,
    TOOLKIT,
  ];
  /* 1 Dec (Patrick): a lesson is one session. A two-session lesson is kept (hidden) so links already sent and work already saved
     still open; the library, Set a task and Plan a week show each session as its own lesson. */
  const sesTitle = (b, label) => { const n = String(label).replace(/\D/g, ''), c = (b.catchup || []).find(x => String(x[0]).indexOf('Session ' + n + ':') === 0); return c ? c[0].replace(/^Session \d+:\s*/, '') : label; };
  LIB.slice().forEach(b => { if(!b.unitId || !Array.isArray(b.sessions) || b.sessions.length < 2) return; b.hide = true;
    const un = (FOLDERS[b.folder] || {}).n || '', kids = b.sessions.map((x, k) => { const from = Number(x[1]) - 1, to = k + 1 < b.sessions.length ? Number(b.sessions[k + 1][1]) - 1 : b.pages.length, n = String(x[0]).replace(/\D/g, ''), nm = sesTitle(b, x[0]);
      return Object.assign({}, b, { id:b.id + '-s' + n, t:(un ? un + ' ' : 'Lesson ') + n + ': ' + nm, short:(un ? un + ' ' : 'Lesson ') + n + ': ' + nm, time:'About 25 minutes', pages:b.pages.slice(from, to), sessions:[[x[0], 1]], hide:false, parent:b.id,
        notes:(b.notes || []).filter(t => !/pages? \d/.test(t)) }); });
    LIB.splice(LIB.indexOf(b) + 1, 0, ...kids); });
  /* 9 Dec (update 20): draft units made from lessons already in the Library, so Plan a week can fill a week from more than A Christmas Carol.
     A session is a whole lesson [id, name], or a run of pages from a longer one [id, first page, last page, name]. Runs of pages become their own
     session lessons, hidden from the Library list (the long lesson still shows there as one lesson), reached through the unit. Drafts: a
     teacher checks the order. */
  const DRAFT_UNITS = {
    victorians:{ n:'The Victorians (draft unit)', s:[['victorian-schools-app', 'Going to school'], ['victorian-toy-box', 'Rich child or poor child?'], ['victorian-work-app', 'Children at work']] },
    fourops34:{ n:'Four Operations, Year 3/4 (draft unit)', s:[['four-ops-y34', 1, 4, 'Quick Fire and Which Is Right?'], ['four-ops-y34', 5, 6, 'Spot the Mistake and Choose Your Challenge'], ['four-ops-y34', 7, 8, 'Always, Sometimes or Never?']] },
    fourops56:{ n:'Four Operations, Year 5/6 (draft unit)', s:[['four-ops-y56', 1, 5, 'Watch Me: the written methods'], ['four-ops-y56', 6, 9, 'Quick Fire, Which Is Right? and Spot the Mistake'], ['four-ops-y56', 10, 12, 'Choose Your Challenge']] },
    year4:{ n:'Year 4 Challenge (draft unit)', s:[['y4-challenge-maths', 1, 2, 'Number Detective'], ['y4-challenge-english', 1, 2, 'Dickens’ foggy street'], ['y4-challenge-maths', 3, 3, 'Multiplication Masters'], ['y4-challenge-english', 3, 3, 'Grammar Workshop'],
      ['y4-challenge-maths', 4, 4, 'Fractions and decimals'], ['y4-challenge-english', 4, 6, 'Plan it and write'], ['y4-challenge-maths', 5, 5, 'Shape Investigator'], ['y4-challenge-maths', 6, 7, 'Logic Lab']] },
    toolkit:{ n:'My Number Toolkit (draft unit)', s:[['number-toolkit', 1, 3, 'Counting on'], ['number-toolkit', 4, 5, 'Counting back'], ['number-toolkit', 6, 7, 'Part-whole and counting up'], ['number-toolkit', 8, 9, 'Choose your tool']] },
    rexduck:{ n:'Rex and the Duck (draft unit)', s:[['rex-duck-reading', 1, 2, 'Sounds and tricky words'], ['rex-duck-counting', 'Counting with Rex'], ['rex-duck-reading', 3, 6, 'Read the story'], ['rex-duck-reading', 7, 7, 'What happened?']] }
  };
  const DRAFT_SES = {};
  Object.keys(DRAFT_UNITS).forEach(k => { const U = DRAFT_UNITS[k], short = U.n.replace(/ \(draft unit\)$/, '').replace(/, Year .*$/, ''); DRAFT_SES[k] = [];
    U.s.forEach((x, i) => { const b = LIB.find(z => z.id === x[0]); if(!b) return; const n = i + 1;
      if(x.length < 3){ DRAFT_SES[k].push({ n, label:'Session ' + n + ': ' + (x[1] || b.short || b.t), id:b.id, page:1 }); return; }
      const id = b.id + '-' + k + n, kid = Object.assign({}, b, { id, t:short + ' ' + n + ': ' + x[3], short:short + ' ' + n + ': ' + x[3], time:'About 25 minutes', pages:b.pages.slice(x[1] - 1, x[2]), hide:true, parent:b.id, draftUnit:k,
        notes:(b.notes || []).filter(t => !/pages? \d/.test(t)) });
      if(!LIB.some(z => z.id === id)) LIB.push(kid); DRAFT_SES[k].push({ n, label:'Session ' + n + ': ' + x[3], id, page:1 }); }); });
  /* booklets a teacher has added in this browser, or that arrived in a child's link (made with Claude from the booklet brief) */
  const DK = 'fab-booklet-defs';
  const mine = () => { const v = ls.json(DK, []); return Array.isArray(v) ? v.filter(d => d && d.id && Array.isArray(d.pages)) : []; };
  const every = () => LIB.concat(mine()), all = () => every().filter(b => !b.hide);
  const byId = id => every().find(b => b.id === id) || null;
  /* how the Burrow sees a booklet task: 'bk:<id>' or 'bk:<id>:<page number>' */
  function act(actId){ const b = byId(String(actId || '').split(':')[1]); return b ? { id:'bk:' + b.id, n:(b.short || b.t), ic:'books', e:'📚', show:b.app ? '' : 'Your teacher will open this lesson with you.' } : null; }

  /* ---------- answers: kept in the child's own viewer, under their Fab code ---------- */
  const KEY = (id, code) => 'fab-booklet-' + id + '-' + code;
  const read = (id, code) => { const v = CODE_RE.test(code) ? ls.json(KEY(id, code), null) : null; return v && typeof v === 'object' && v.a ? v : { a:{}, p:0, t:0 }; };
  const S = { b:null, i:0, code:'', back:'screen-hub', teach:false, A:{}, lv:'', pad:{}, padOpen:false, part:0, lsel:{}, pen:null, gap:'' };
  function save(){ if(S.b && CODE_RE.test(S.code)) ls.set(KEY(S.b.id, S.code), { a:S.A, p:S.i, t:Date.now(), n:S.b.pages.length }); }
  function known(code){ return every().filter(b => b.app).map(b => ({ b, d:read(b.id, code) })).filter(x => x.d.t); }
  function codes(){ const out = new Set(); try{ for(let i = 0; i < localStorage.length; i++){ const m = /^fab-booklet-.+-([a-z]{2,12}-\d{3})$/.exec(localStorage.key(i) || ''); if(m) out.add(m[1]); } }catch(e){} return [...out]; }
  const num = v => { const s = String(v == null ? '' : v).replace(/[\s,]/g, ''); return s === '' || isNaN(Number(s)) ? null : Number(s); };
  const right = (v, a) => { const n = num(v); return n == null ? null : Math.abs(n - a) < 1e-9; };

  /* ---------- drawing a page ---------- */
  const opDot = op => `<span class="bk-op" style="background:${OPS[op].c}" aria-hidden="true">${OPS[op].s}</span>`;
  const box = (k, label, wide) => `<input class="bk-in ${wide ? 'wide' : ''}" type="text" ${wide ? '' : 'inputmode="decimal"'} autocomplete="off" data-k="${h(k)}" value="${h(S.A[k] || '')}" aria-label="${h(label)}" maxlength="${wide ? 120 : 12}">`;
  function colHTML(rows){
    const cell = c => Array.isArray(c) ? `<td><sup>${h(c[0])}</sup>${h(c[1])}</td>` : `<td>${h(c)}</td>`;
    return `<table class="bk-col" role="img" aria-label="The written working">${rows.map(r => r === LINE ? '<tr class="rule"><td colspan="9"></td></tr>' : Array.isArray(r) ? `<tr>${r.map(cell).join('')}</tr>` : `<tr class="${Object.keys(r)[0]}">${r[Object.keys(r)[0]].map(cell).join('')}</tr>`).join('')}</table>`;
  }
  /* ---------- "How confident do you feel?" asks about what the booklet is about (it used to ask every booklet about the four operations) ---------- */
  const ENG_ROWS = ['Reading the text', 'Answering questions about it', 'Writing my own sentences'];
  function confRows(p, b){
    b = b || S.b || {};
    if(Array.isArray(p.rows) && p.rows.length) return p.rows.slice(0, 6).map((t, n) => ({ k:p.k + '.r' + n, n:String(t), dot:'' }));
    const sub = [].concat(b.sub || '')[0] || '';
    if(b.afl || sub === 'Maths') return OPK.map(o => ({ k:p.k + '.' + o, n:OPS[o].n, dot:opDot(o) }));
    return (sub === 'English' ? ENG_ROWS : ['The work in this lesson']).map((t, n) => ({ k:p.k + '.r' + n, n:t, dot:'' }));
  }
  function confHTML(p){
    return `<div class="bk-card"><table class="bk-conf"><thead><tr><th></th>${SCALE.map(s => `<th>${s}</th>`).join('')}</tr></thead><tbody>${confRows(p).map(r => `<tr><th>${r.dot} ${h(r.n)}</th>${SCALE.map((s, i) => { const k = r.k, on = String(S.A[k]) === String(i + 1);
      return `<td><button type="button" class="bk-num ${on ? 'on' : ''}" data-k="${h(k)}" data-v="${i + 1}" aria-pressed="${on}" aria-label="${h(r.n)}: ${i + 1}, ${s}">${i + 1}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
      ${p.kind === 'exit' ? `<div class="bk-card bk-lines"><label><span>One thing I can do now:</span>${box('x.can', 'One thing I can do now', true)}</label><label><span>One thing I’d like help with:</span>${box('x.help', 'One thing I would like help with', true)}</label></div>` : ''}`;
  }
  /* ---------- read it to me: Miss Bell's recording if there is one for these words, otherwise the device's voice. Tap again to stop. ---------- */
  let saying = '';
  function sayStop(){ try{ window.speechSynthesis && speechSynthesis.cancel(); }catch(e){} try{ window.FabVoice && FabVoice.bellStop(); }catch(e){} saying = ''; }
  const sayBtn = text => text && window.fabReadAloud ? `<button type="button" class="btn small soft bk-sayb" data-bksay="${h(text)}">${saying === text ? '⏹ Stop reading' : '🔊 Read it to me'}</button>` : '';
  /* one question: choices to tap, a number box, or a line to write on */
  function itemHTML(q, k){
    const pic = q.pic ? `<div class="bk-pic" role="img" aria-label="${h(q.alt || q.q)}">${h(q.pic)}</div>` : '';
    if(q.give){ const n = Math.max(0, Math.min(10, Number(S.A[k]) || 0));
      return `<div class="bk-item bk-give"><p>${h(q.q)}</p><div class="bk-givebox"><div class="bk-pile" role="group" aria-label="The pile">${Array.from({ length:10 - n }, () => `<button type="button" class="bk-gv" data-bkgive="${h(k)}" data-d="1" aria-label="Give one">${h(q.give)}</button>`).join('')}</div>
        <button type="button" class="bk-bowl" data-bkgive="${h(k)}" data-d="-1" aria-label="The bowl: ${n}. Tap to take one back"><span>${h(q.give).repeat(n) || '&nbsp;'}</span><b>${n}</b></button></div></div>`; }
    if(q.opts) return `<div class="bk-item"><p>${h(q.q)}</p>${pic}<div class="bk-opts many">${q.opts.map(o => { const on = S.A[k] === String(o); return `<button type="button" class="bk-opt ${on ? 'on' : ''}" data-k="${h(k)}" data-v="${h(o)}" aria-pressed="${on}">${h(o)}</button>`; }).join('')}</div></div>`;
    if(pic) return `<div class="bk-item"><p>${h(q.q)}</p>${pic}${box(k, q.q, !(q.a != null && num(q.a) != null))}</div>`;
    if(q.opts) return `<div class="bk-item"><p>${h(q.q)}</p><div class="bk-opts many">${q.opts.map(o => { const on = S.A[k] === String(o); return `<button type="button" class="bk-opt ${on ? 'on' : ''}" data-k="${h(k)}" data-v="${h(o)}" aria-pressed="${on}">${h(o)}</button>`; }).join('')}</div></div>`;
    const numeric = q.a != null && !Array.isArray(q.a) && num(q.a) != null;
    return `<div class="bk-item bk-q"><span class="bk-sum ${numeric ? '' : 'words'}">${h(q.q)}${isSum(q.q) ? ' =' : ''}</span>${box(k, q.q, !numeric)}</div>`;
  }
  const wordsHTML = p => (p.words || []).length ? `<div class="bk-words"><b>Word bank</b>${p.words.map(w => `<span><i>${h(w[0])}</i> ${h(w[1])}</span>`).join('')}</div>` : '';
  /* ---------- a reading page: a short text, a word bank, then questions at up to three levels. The child chooses the level. ---------- */
  function readHTML(p, i){
    const L = Object.keys(p.lv || {}), lk = 'r' + i + '.lv', cur = S.A[lk] || '';
    return `<div class="bk-card bk-text bk-read bk-seg">${mt(p)}${sayBtn((p.body || []).join(' '))}${p.poem ? `<div class="bk-poem">${(p.body || []).map(x => `<span class="${/^\s/.test(x) ? 'ind' : ''}">${h(x.trim())}</span>`).join('')}</div>` : (p.body || []).map(x => `<p>${h(x)}</p>`).join('')}${p.src ? `<p class="bk-src">${h(p.src)}</p>` : ''}${wordsHTML(p)}</div>
      ${L.length ? `<div class="bk-seg"><p class="bk-soft bk-pick">Now choose your questions. Every level is a good choice.</p><div class="bk-levels">${L.map((k, n) => `<button type="button" class="bk-lv ${['mild', 'spicy', 'hot'][n] || ''} ${cur === k ? 'on' : ''}" data-k="${h(lk)}" data-v="${h(k)}" aria-pressed="${cur === k}">${h(k)}</button>`).join('')}</div>
        ${cur && p.lv[cur] ? `<div class="bk-card bk-lvq bk-rq">${p.lv[cur].map((q, n) => itemHTML(q, 'r' + i + '.' + cur + '.' + n)).join('')}</div><p class="bk-soft">Want a change? Tap another level at any time.</p>` : ''}</div>` : ''}`;
  }
  /* ---------- a writing page: a model to read first, the task, sentence starters and a word bank to tap in, a box to write in, and a
     checklist the child ticks for themselves. The writing is never marked by the app: the teacher reads it. ---------- */
  function writeHTML(p, i){
    const k = 'w' + i;
    return `${(p.model || []).length ? `<div class="bk-card bk-part w bk-seg"><h3>Read mine first</h3>${sayBtn(p.model.join(' '))}${p.model.map(x => `<p class="bk-model">${h(x)}</p>`).join('')}</div>` : ''}
      <div class="bk-card bk-part m bk-write bk-seg"><h3>${M}</h3><p class="bk-say">${h(p.task)}</p>
        ${(p.stems || []).length ? `<div class="bk-chips" role="group" aria-label="Sentence starters"><b>Sentence starters</b>${p.stems.map(s => `<button type="button" class="bk-chip" data-bkins="${h(s)}" data-for="bkW${i}">${h(s)}</button>`).join('')}</div>` : ''}
        ${(p.bank || []).length ? `<div class="bk-chips bank" role="group" aria-label="Word bank"><b>Word bank</b>${p.bank.map(s => `<button type="button" class="bk-chip" data-bkins="${h(s)}" data-for="bkW${i}">${h(s)}</button>`).join('')}</div>` : ''}
        ${(p.boxes || []).length ? `<div class="bk-boxes">${p.boxes.map((bx, n) => `<label><span>${h(bx)}</span><textarea class="bk-ta small" data-kt="${k}.b${n}" rows="4" maxlength="300">${h(S.A[k + '.b' + n] || '')}</textarea></label>`).join('')}</div>`
          : `<label class="sr-only" for="bkW${i}">My writing</label><textarea id="bkW${i}" class="bk-ta" data-kt="${k}.text" rows="5" maxlength="700" placeholder="Write here. One sentence is enough to begin.">${h(S.A[k + '.text'] || '')}</textarea>`}
        ${p.low ? `<p class="bk-soft">🌱 ${h(p.low)}</p>` : ''}</div>
      ${(p.sc || []).length ? `<div class="bk-card bk-sc bk-seg"><h3>Check my writing</h3><p class="bk-soft">Tick what you did. This is just for you and your teacher.</p>${p.sc.map((s, n) => { const kk = k + '.sc' + n, on = S.A[kk] === '1';
        return `<button type="button" class="bk-opt bk-tickb ${on ? 'on' : ''}" data-k="${kk}" data-v="1" aria-pressed="${on}"><b>${on ? '✓' : '○'}</b> ${h(s)}</button>`; }).join('')}</div>` : ''}`;
  }
  /* ---------- sound and word cards (EYFS and Year 1): big cards to say or read; the child or teacher taps each one when it is said. Not marked. ---------- */
  const saidOf = i => String(S.A['s' + i] || '').split(',').filter(x => x !== '').map(Number);
  function soundsHTML(p, i){
    const D = saidOf(i); let n = 0;
    const cards = (p.groups || []).map(g => `${g[0] ? `<h3 class="bk-sgh">${h(g[0])}</h3>` : ''}<div class="bk-sounds ${p.wide ? 'wide' : ''}">${g[1].map(c => { const m = n++, on = D.includes(m); return `<button type="button" class="bk-snd ${on ? 'on' : ''}" data-bksnd="${m}" aria-pressed="${on}">${h(c)}</button>`; }).join('')}</div>`).join('');
    return `<div class="bk-card">${cards}</div><p class="bk-soft">${D.length ? `${D.length} of ${n} said. ` : ''}Tap a card when it is said. Tap again to untick it.</p>`;
  }
  /* ---------- a ranking with no right answer: tap the cards in order; tap one again to take it out ---------- */
  const rankOf = i => String(S.A['k' + i] || '').split(',').filter(x => x !== '').map(Number);
  function rankHTML(p, i){
    const R = rankOf(i);
    return `<div class="bk-rank">${p.items.map((it, n) => { const at = R.indexOf(n); return `<button type="button" class="bk-rankc ${at >= 0 ? 'on' : ''}" data-bkrank="${n}" aria-pressed="${at >= 0}"><span class="bk-rankn">${at >= 0 ? at + 1 : ''}</span><b>${h(it[0])}</b><small>${h(it[1])}</small></button>`; }).join('')}</div>
      <p class="bk-soft">${R.length === p.items.length ? (p.timeline ? 'All in order. Read the dates aloud to check.' : 'All in order. There is no right answer: be ready to say why.') : R.length ? 'Keep going. Tap a card again to take it out.' : p.timeline ? 'Tap the earliest one first.' : 'Tap the one you would enjoy least first.'}</p>`;
  }
  /* ---------- a space to work things out, beside the questions (maths pages). It is for the child and the teacher to see while the
     booklet is open; it is not kept afterwards. ---------- */
  const wantsPad = p => ['quick', 'hinge', 'levels', 'model', 'steps', 'mistake'].includes(p.kind) && [].concat((S.b && S.b.sub) || '')[0] === 'Maths';
  const padHTML = () => `<details class="bk-pad" id="bkPadBox" ${S.padOpen ? 'open' : ''}><summary>✏️ Working out</summary><canvas id="bkPad" width="1000" height="320" aria-label="A space to work things out. Draw with a finger, a pen or the mouse."></canvas>
    <div class="st-row"><button type="button" class="btn small soft" id="bkPadClear">Rub it all out</button><span class="bk-soft">For you and your teacher to see. It is not kept when you close the lesson.</span></div></details>`;
  function padWire(box){
    const dt = box.querySelector('#bkPadBox'), cv = box.querySelector('#bkPad'); if(!dt || !cv) return;
    dt.addEventListener('toggle', () => { S.padOpen = dt.open; });
    const ctx = cv.getContext('2d'); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2B1A12';
    const keep = S.pad[S.i]; if(keep){ const im = new Image(); im.onload = () => { try{ ctx.drawImage(im, 0, 0); }catch(e){} }; im.src = keep; }
    let down = false; const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.addEventListener('pointerdown', e => { down = true; try{ cv.setPointerCapture(e.pointerId); }catch(err){} const [x, y] = at(e); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + .1, y + .1); ctx.stroke(); e.preventDefault(); });
    cv.addEventListener('pointermove', e => { if(!down) return; const [x, y] = at(e); ctx.lineTo(x, y); ctx.stroke(); });
    const up = () => { if(!down) return; down = false; try{ S.pad[S.i] = cv.toDataURL('image/png'); }catch(e){} };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', up);
    box.querySelector('#bkPadClear').addEventListener('click', () => { ctx.clearRect(0, 0, cv.width, cv.height); delete S.pad[S.i]; snd('tick'); });
  }
  /* ---------- folders: booklets that belong together (a unit, a theme, a set) sit in one place ---------- */
  const inFolder = key => all().filter(b => b.folder === key);
  /* 1 Dec: a teacher-made booklet with "unit": "Castles" goes into its own folder ("u-castles"), beside the built-in ones */
  const unitKey = n => 'u-' + (String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'unit');
  function fo(key){ if(FOLDERS[key]) return FOLDERS[key]; if(String(key).indexOf('u-') !== 0) return null; const B0 = inFolder(key); if(!B0.length) return null;
    const subs = [...new Set(B0.map(b => b.sub).filter(Boolean))];
    return { n:B0[0].unitName || key.slice(2), e:'📝', sub:subs.length > 1 ? subs : subs[0] || '', about:'Booklets a BMF teacher added for this unit (made with Claude). They live in this browser.', mine:true }; }
  const folders = () => Object.keys(FOLDERS).concat([...new Set(mine().map(b => b.folder).filter(k => k && !FOLDERS[k]))]).map(k => Object.assign({ k, books:inFolder(k) }, fo(k) || {})).filter(f => f.books.length && f.n);
  /* the words from every word bank in a folder, in order, without repeats: a word mat */
  function wordsOf(key){ if(!key) return []; const seen = new Set(), out = []; inFolder(key).forEach(b => b.pages.forEach(p => (p.words || []).forEach(w => { const k = String(w[0]).toLowerCase(); if(!seen.has(k)){ seen.add(k); out.push(w); } }))); return out; }
  function wordMatHTML(key){ const W = wordsOf(key), f = fo(key); if(!W.length || !f) return '';
    return `<details class="bk-run bk-wmat"><summary>Word mat: ${W.length} words from the unit</summary><div class="bk-printme" id="bkWM-${h(key)}"><h3>${h(f.n)}: word mat</h3><div class="bk-wmgrid">${W.map(w => `<span><b>${h(w[0])}</b> ${h(w[1])}</span>`).join('')}</div></div>
      <div class="st-row"><button type="button" class="btn small soft" data-bkprint="bkWM-${h(key)}">🖨️ Print the word mat</button></div><p class="hint">Children see the same word mat at the top of each booklet in the unit.</p></details>`; }
  /* the top of a folder in the library: what it is, the whole unit, catch-up notes, a note for the child's school and the word mat, once */
  function folderHTML(key){ const f = fo(key), B0 = inFolder(key); if(!f || !B0.length) return '';
    const withUnit = B0.find(b => b.unit), withNotes = B0.find(b => b.catchup || b.school), school = (withNotes && withNotes.school) || f.school;
    return `<p>${h(f.about)}</p>${withUnit ? unitHTML(withUnit) : ''}${withNotes ? notesHTML(Object.assign({}, withNotes, { school })) : f.school ? notesHTML({ id:key, short:f.n, school:f.school }) : ''}${wordMatHTML(key)}`; }
  /* a unit's sessions in order, across its booklets: [{ n:1, label:'Session 1', id, page }] */
  const UNITS = Object.assign({ carol:'A Christmas Carol' }, ...Object.keys(DRAFT_UNITS).map(k => ({ [k]:DRAFT_UNITS[k].n })));
  function sessionsOf(unitId){ if(DRAFT_SES[unitId]) return DRAFT_SES[unitId].slice(); const out = []; all().filter(b => b.unitId === unitId && Array.isArray(b.sessions)).forEach(b => b.sessions.forEach(x => { const n = Number(String(x[0]).replace(/\D/g, '')) || out.length + 1; out.push({ n, label:x[0], id:b.id, page:x[1] }); })); return out.sort((a, b) => a.n - b.n); }
  /* the child's own writing in a booklet: the pieces to keep, for Things I made */
  function writingOf(b, A){ const out = []; b.pages.forEach((p, i) => { if(p.kind !== 'write') return; const k = 'w' + i, t = String(A[k + '.text'] || '').trim(), bx = (p.boxes || []).map((x, n) => [x, String(A[k + '.b' + n] || '').trim()]).filter(x => x[1]);
      if(t || bx.length) out.push({ i, h:p.t.replace(/^Write: /, ''), text:t, boxes:bx }); }); return out; }
  function writing(code){ return known(code).map(x => ({ b:x.b, w:writingOf(x.b, x.d.a), done:x.d.a.done })).filter(x => x.w.length).map(x => ({ id:x.b.id, t:x.b.short || x.b.t, n:x.w.length, done:x.done })); }
  /* text size and letters for this viewer (2 Dec) */
  function txt(){ const v = ls.json('fab-bk-text', {}); return { size:[0, 1, 2].includes(v && v.size) ? v.size : 0, easy:!!(v && v.easy) }; }
  function txtClass(){ const t = txt(); return ' bk-size' + t.size + (t.easy ? ' bk-easy' : ''); }
  /* 10. My work: one lesson's drawings, writing and gap-fills on one page, with the teacher's comment and stickers, to print for home or school */
  function showWork(id, code, back){
    const b = byId(id); if(!b || !window.FabProud) return false; build(); const A = read(id, code).a || {}, O = openItems(b, A).filter(o => !/^Ticked for themselves|: chose$/.test(o.label));
    const W = writingOf(b, A); let fb = null; try{ fb = window.FabStore ? FabStore.forChild(code).find(x => x.item === 'bk:' + id) : null; }catch(e){}
    const cards = [];
    O.filter(o => o.img).forEach(o => cards.push({ h:o.label.replace(/^Drawing: /, ''), html:`<img class="bk-wimg" src="${h(o.img)}" alt="${h(o.label)}">` }));
    W.forEach(w => cards.push(w.boxes.length ? { h:w.h, html:`<div class="bk-boxes">${w.boxes.map(x => `<div><b>${h(x[0])}</b><p>${h(x[1])}</p></div>`).join('')}</div>` } : { h:w.h, html:`<p>${h(w.text)}</p>` }));
    O.filter(o => !o.img && o.label === 'Gap-fill').forEach(o => cards.push({ h:'My words', html:`<p>${h(o.v.replace(/\[|\]/g, ''))}</p>` }));
    if(fb) cards.push({ h:'From my teacher', html:`<p>${fb.rewards.map(h).join(' ')} ${h(fb.comment)}</p>` });
    if(!cards.length) cards.push({ h:'My work', html:'<p>Nothing here yet. Your drawings and writing will show here.</p>' });
    S.b = b; S.teach = false; S.code = code; S.back = back || 'screen-me'; const bk = document.querySelector('#screen-booklet .btn-back'); if(bk) bk.dataset.go = S.back;
    showScreen('screen-booklet'); document.querySelector('#screen-booklet .screen-title').textContent = 'My work';
    const box = document.getElementById('bookletBody');
    box.innerHTML = FabProud.page({ theme:b.sub === 'English' ? 'english' : 'fab', cls:'mk-paper mk-final bk-mywriting', kicker:'My work', title:b.short || b.t, lead:A.done ? 'Handed in ' + new Date(A.done).toLocaleDateString('en-GB', { day:'numeric', month:'long' }) : '', cards })
      + `<div class="st-row bk-nav"><button type="button" class="btn small leaf" data-bkprint="bkMyWork">🖨️ Print my work</button><button type="button" class="btn small soft" data-bkopen>Open the lesson</button><button type="button" class="btn small soft" data-bkstop>Back to my Burrow</button></div>`;
    const pg = box.querySelector('.mk-paper'); if(pg) pg.id = 'bkMyWork';
    notesWire(box); box.querySelectorAll('[data-bkstop]').forEach(x => x.addEventListener('click', () => close()));
    box.querySelectorAll('[data-bkopen]').forEach(x => x.addEventListener('click', () => open(id, 1, { code, back:S.back }))); return true;
  }
  function showWriting(id, code, back){
    const b = byId(id); if(!b || !window.FabProud) return false; build(); const W = writingOf(b, read(id, code).a); if(!W.length) return false;
    S.b = b; S.teach = false; S.code = code; S.back = back || 'screen-me'; const bk = document.querySelector('#screen-booklet .btn-back'); if(bk) bk.dataset.go = S.back;
    showScreen('screen-booklet'); document.querySelector('#screen-booklet .screen-title').textContent = 'My writing';
    const box = document.getElementById('bookletBody');
    box.innerHTML = FabProud.page({ theme:b.sub === 'English' ? 'english' : 'fab', cls:'mk-paper mk-final bk-mywriting', kicker:'My writing', title:b.short || b.t, lead:'', cards:W.map(w => w.boxes.length ? { h:w.h, html:`<div class="bk-boxes">${w.boxes.map(x => `<div><b>${h(x[0])}</b><p>${h(x[1])}</p></div>`).join('')}</div>`, wide:true } : { h:w.h, text:w.text, wide:w.text.length > 160 }), when:read(id, code).t || undefined, seal:'Finished!' })
      + `<div class="st-row bk-nav"><button type="button" class="btn small leaf" data-bkprint="bkMyW">🖨️ Print my writing</button><button type="button" class="btn small soft" data-bkstop>Back to my Burrow</button></div>`;
    const pg = box.querySelector('.mk-paper'); if(pg) pg.id = 'bkMyW';
    notesWire(box); box.querySelectorAll('[data-bkstop]').forEach(x => x.addEventListener('click', () => close())); return true;
  }
  /* catch-up notes to sit beside the recordings, and a short note for the child's own school */
  function notesHTML(b){
    if(!b || (!b.catchup && !b.school)) return '';
    return `${b.catchup ? `<details class="bk-run bk-catch"><summary>Catch-up notes: one per session, to sit beside the recording</summary><div class="bk-printme" id="bkCatch-${h(b.id)}"><h3>${h(b.short)}: catch-up notes</h3>${b.catchup.map(c => `<div class="bk-cnote"><b>${h(c[0])}</b><p>${h(c[1])}</p><p><i>To catch up:</i> ${h(c[2])}</p></div>`).join('')}<p class="bk-soft">Sessions are recorded and kept for 90 days.</p></div>
      <div class="st-row"><button type="button" class="btn small soft" data-bkprint="bkCatch-${h(b.id)}">🖨️ Print the catch-up notes</button></div></details>` : ''}
      ${b.school ? `<details class="bk-run bk-school"><summary>A short note for the child’s own school</summary><p class="bk-schooltxt">${h(b.school)}</p><div class="st-row"><button type="button" class="btn small soft" data-bkcopy="${h(b.school)}">Copy the note</button></div><p class="hint">It names no child. Add your own cover note when you send it.</p></details>` : ''}`;
  }
  /* print one part of the page, or copy a note (wired wherever these notes appear) */
  function notesWire(root){
    (root || document).querySelectorAll('[data-bkprint]').forEach(b => { if(b._bk) return; b._bk = 1; b.addEventListener('click', () => { const el = document.getElementById(b.dataset.bkprint); if(!el) return;
      el.classList.add('bk-print-on'); document.body.classList.add('bk-printing'); const done = () => { el.classList.remove('bk-print-on'); document.body.classList.remove('bk-printing'); window.removeEventListener('afterprint', done); }; window.addEventListener('afterprint', done); try{ window.print(); }catch(e){ done(); } setTimeout(done, 60000); }); });
    (root || document).querySelectorAll('[data-bkcopy]').forEach(b => { if(b._bk) return; b._bk = 1; b.addEventListener('click', () => { const ok = () => { b.textContent = 'Copied'; }; try{ navigator.clipboard.writeText(b.dataset.bkcopy).then(ok, ok); }catch(e){ ok(); } }); });
  }
  /* a well done for this booklet, from the marks (Patrick's stress test: "nothing comes back to the child after handing in") */
  const praiseBtn = (code, b) => `<div class="st-row"><button type="button" class="btn small leaf" data-bkpraise="${h(code)}|${h(b.short || b.t)}">⭐ Send a well done for this lesson</button></div>`;
  /* the unit a booklet belongs to, session by session, for the teacher */
  const unitHTML = b => b && b.unit ? `<details class="bk-run bk-unit"><summary>The whole unit: ${b.unit.rows.length} sessions</summary><div style="overflow-x:auto"><table class="st-table"><thead><tr>${b.unit.head.map(c => `<th>${h(c)}</th>`).join('')}</tr></thead><tbody>${b.unit.rows.map(r => `<tr>${r.map(c => `<td>${h(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${b.unit.note ? `<p>${h(b.unit.note)}</p>` : ''}<p class="hint">A draft for a teacher to check and adapt. The curriculum wording needs checking against the National Curriculum programme of study.</p></details>` : '';
  const EXTRA_CSS = `
.bk-size1{font-size:1.15em}.bk-size2{font-size:1.32em}.bk-size1 .bk-say,.bk-size2 .bk-say{line-height:1.55}
.bk-easy{font-family:Verdana,Tahoma,'Trebuchet MS',sans-serif!important;letter-spacing:.03em;word-spacing:.12em}.bk-easy *{font-family:inherit!important}.bk-easy .bk-poem{line-height:1.8}
.bk-wimg{display:block;max-width:100%;border:2px solid #2B1A12;border-radius:12px}
.bk-mt{display:inline-block;background:#FFD483;border:2px solid #2B1A12;border-radius:999px;padding:2px 14px;font-weight:700;margin:0 0 8px}
.bk-try .bk-trygrid{display:grid;grid-template-columns:2fr 1fr;gap:14px;align-items:start}.bk-try .bk-trygrid.one{grid-template-columns:1fr}
@media (max-width:760px){.bk-try .bk-trygrid{grid-template-columns:1fr}}
.bk-cvwrap{display:flex;flex-direction:column;gap:6px}.bk-cv{width:100%;height:auto;aspect-ratio:900/520;background:#fff;border:3px solid #2B1A12;border-radius:14px;touch-action:none;cursor:crosshair}
.bk-pens{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.bk-pen{width:40px;height:40px;border:2px solid #2B1A12;border-radius:50%;background:#fff;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;font-size:1rem}
.bk-pen span{display:block;width:22px;height:22px;border-radius:50%;border:1px solid #999}.bk-pen.on{outline:4px solid #F3BB17;outline-offset:1px}.bk-pen[aria-label="Rubber"] span{display:none}
.bk-scbox{background:#F1F8EA;border:2px dashed #437039;border-radius:14px;padding:10px}.bk-scbox h3{margin:0 0 4px}.bk-scbox .bk-tickb{display:block;width:100%;text-align:left;margin:6px 0}
.bk-lgrid{display:grid;grid-template-columns:3fr 2fr;gap:14px;align-items:start}@media (max-width:760px){.bk-lgrid{grid-template-columns:1fr}}
.bk-lpic{position:relative;background:#FFF6E6;border:2px solid #2B1A12;border-radius:14px;padding:6px}.bk-lpic svg{display:block;width:100%;height:auto}
.bk-pin{position:absolute;transform:translate(-50%,-50%);width:40px;height:40px;border-radius:50%;border:3px solid #2B1A12;background:#F3BB17;font:inherit;font-weight:800;font-size:1.1rem;cursor:pointer}
.bk-pin.set{background:#DDF0CF}
.bk-tick{font-style:normal;margin-left:auto;color:#3B7A2A;font-weight:900;font-size:1.3rem}.bk-look{font-style:normal;margin-left:auto;font-size:1.1rem}.bk-scard b .bk-tick,.bk-scard b .bk-look{margin-left:6px}.bk-checkrow{margin:10px 0 0;text-align:center}.bk-checkmsg{font-weight:700}.bk-pin.on{outline:4px solid #E84432;outline-offset:2px}
.bk-lslots{list-style:none;padding:0;margin:8px 0;display:grid;gap:6px}.bk-lslot{display:flex;gap:10px;align-items:center;width:100%;font:inherit;font-size:1.1rem;border:2px solid #2B1A12;border-radius:12px;background:#fff;padding:6px 10px;cursor:pointer;text-align:left}
.bk-lslot b{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;background:#F3BB17;border:2px solid #2B1A12}.bk-lslot.on{outline:4px solid #E84432}
.bk-chip.used{opacity:.55;text-decoration:line-through}
.bk-sgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px}.bk-scard{background:#fff;border:2px solid #2B1A12;border-radius:14px;padding:10px;text-align:center;display:flex;flex-direction:column;gap:6px;align-items:center}
.bk-spic svg{width:110px;height:88px}.bk-emoji{font-size:3.2rem}.bk-sbins{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.bk-bin{min-width:76px}.bk-bin.b0.on{background:#FFD483}.bk-bin.b1.on{background:#CFE8C3}
.bk-fact{background:#FFF1C9;border-color:#F3BB17}
.bk-dgrid{display:grid;gap:12px}.bk-dgrid.two{grid-template-columns:1fr 1fr}@media (max-width:760px){.bk-dgrid.two{grid-template-columns:1fr}}.bk-dgrid h3{margin:4px 0}
.bk-frames{display:grid;gap:4px;margin:8px 0}.bk-frame{margin:0;font-size:1.15rem;line-height:2.4}.bk-frame .bk-in.bk-gapw{display:inline-block;width:8.5em;margin:0 4px;padding:4px 8px;font-size:1.05rem;vertical-align:baseline}.bk-frame .bk-in.bk-gapw.long{width:min(24em,90%)}
.bk-poem{display:flex;flex-direction:column;font-size:1.3rem;line-height:1.55;margin:8px 0 8px 10px}.bk-poem .ind{padding-left:2em}
.bk-dimg{display:block;max-width:320px;width:100%;border:2px solid #2B1A12;border-radius:10px;margin:4px 0}
.bk-carpet .bk-cv{border-width:4px}

.bk-sayb{float:right;margin:0 0 6px 10px}.bk-src{font-size:.95rem;font-style:italic;opacity:.85}.bk-read p{font-size:1.25rem;line-height:1.6}.bk-pick{margin:12px 0 6px}
.bk-rq .bk-item p{font-size:1.15rem;margin:0 0 4px}.bk-opts.many{grid-template-columns:repeat(auto-fit,minmax(180px,1fr))}
.bk-model{font-size:1.2rem;line-height:1.55;background:#fff;border-left:6px solid #3F8FC4;border-radius:8px;padding:8px 12px;margin:6px 0}
.bk-chips{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.bk-chips b{font-size:1rem;margin-right:2px}
.bk-chip{font:inherit;font-size:1.05rem;background:#FFF6E6;border:2.5px solid #2B1A12;border-radius:999px;padding:6px 14px;min-height:42px;cursor:pointer}.bk-chips.bank .bk-chip{background:#DDF0CF;border-radius:12px}
.bk-ta{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:1.25rem;line-height:1.6;border:3px solid #2B1A12;border-radius:14px;padding:10px 14px;background:#fff;margin-top:6px}
.bk-sc{display:grid;gap:8px}.bk-sc h3{margin:0}.bk-tickb{text-align:left}.bk-tickb b{display:inline-block;width:1.4em}
.bk-pad{background:#FFFDF7;border:2.5px dashed #2F5458;border-radius:14px;padding:8px 12px;margin:12px 0}.bk-pad summary{font-weight:700;cursor:pointer}
#bkPad{display:block;width:100%;height:auto;background:#fff;border:2.5px solid #2B1A12;border-radius:10px;margin:8px 0;touch-action:none;cursor:crosshair}
.bk-unit td{font-size:.95rem;vertical-align:top}
.bk-rank{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
.bk-rankc{position:relative;display:grid;gap:4px;text-align:left;font:inherit;background:#fff;border:3px solid #2F5458;border-radius:16px;padding:12px 14px 12px 58px;min-height:96px;cursor:pointer}
.bk-rankc b{font-size:1.2rem}.bk-rankc small{font-size:1rem;line-height:1.35}.bk-rankc.on{background:#EAF4EC}
.bk-rankn{position:absolute;left:10px;top:12px;width:36px;height:36px;border-radius:50%;border:3px solid #2B1A12;background:#fff;display:grid;place-items:center;font-weight:700;font-size:1.2rem}.bk-rankc.on .bk-rankn{background:#F0B913}
.bk-boxes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:8px}.bk-boxes label{display:grid;gap:4px}.bk-boxes span{font-weight:700;text-align:center}.bk-ta.small{font-size:1.1rem;min-height:110px}
@media (max-width:700px){.bk-boxes{grid-template-columns:1fr}}
.bk-fin{background:#FFF1CF;border-color:#E8B64C}
.bk-pic{font-size:2.6rem;line-height:1.2;letter-spacing:.12em;margin:4px 0 8px;word-break:break-all}.bk-pic.big{font-size:4rem;text-align:center}
.bk-bigtext p{font-size:2rem!important;line-height:1.5;text-align:center}
.bk-sounds{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:12px;margin:8px 0}.bk-sounds.wide{grid-template-columns:1fr}
.bk-snd{font:inherit;font-size:2.4rem;font-weight:700;background:#fff;border:3px solid #2F5458;border-radius:18px;min-height:96px;cursor:pointer}.bk-sounds.wide .bk-snd{font-size:2rem;text-align:left;padding:10px 18px}
.bk-snd.on{background:#DDF0CF;border-color:#3E7B3A}.bk-snd.on::after{content:" ✓";font-size:1.2rem;color:#3E7B3A}.bk-sgh{margin:10px 0 4px}
.bk-givebox{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:12px;align-items:stretch}
.bk-pile{display:flex;flex-wrap:wrap;gap:6px;background:#FFF6E6;border:2.5px dashed #C9A97A;border-radius:14px;padding:8px;min-height:80px}.bk-gv{font-size:2.2rem;background:none;border:0;cursor:pointer;padding:2px 4px}
.bk-bowl{font:inherit;display:grid;gap:4px;place-items:center;background:#CFE7F2;border:3px solid #2F5458;border-radius:0 0 60px 60px;padding:10px;cursor:pointer}.bk-bowl span{font-size:1.6rem;word-break:break-all}.bk-bowl b{font-size:2rem}
.bk-big .bk-band h2{font-size:2rem}.bk-big .bk-strap{font-size:1.3rem}.bk-big .bk-opt{font-size:1.5rem;min-height:64px}.bk-big .bk-item p{font-size:1.4rem}
.bk-wordmat{background:#FFFDF7;border:2px solid #E3C9A0;border-radius:12px;padding:6px 12px;margin:0 0 10px}.bk-wordmat summary{font-weight:700;cursor:pointer}
.bk-wmgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px 14px;margin:8px 0}.bk-wmgrid span{font-size:1.05rem;line-height:1.35}.bk-wmgrid b{display:block}
.bk-carpetbar{margin:0 0 8px}.bk-carpet .bk-band h2{font-size:2.4rem}.bk-carpet .bk-strap,.bk-carpet .bk-say,.bk-carpet .bk-read p,.bk-carpet .bk-model,.bk-carpet .bk-item p,.bk-carpet .bk-sum{font-size:1.7rem!important;line-height:1.5}.bk-carpet .bk-opt{font-size:1.4rem}.bk-carpet .bk-rest{display:none}.bk-fin b{margin-right:4px}
.bk-cnote{border-top:2px dashed #cbbfa8;padding-top:8px;margin-top:8px}.bk-cnote p{margin:4px 0}.bk-schooltxt{background:#fff;border-radius:10px;padding:10px 12px;line-height:1.5}
body.bk-printing *{visibility:hidden!important}body.bk-printing .bk-print-on,body.bk-printing .bk-print-on *{visibility:visible!important}body.bk-printing .bk-print-on{position:absolute;left:0;top:0;width:100%}`;

  /* =====================================================================================================================
     1 Dec (Patrick): booklets lead the curriculum, with a true I do, we do, you do. Any page can now have:
       "watch"    Watch me: what the teacher models first (read aloud on a tap)
       "together" Let's do it together: one shared question for the carpet
       "pad"      a canvas on the page (not tucked away) to model on, then to try on
       "sc"       success criteria the child ticks for themselves, beside the canvas
     and three new page kinds, from the Week 5 resources made with Claude:
       "label"  a picture with numbered pins and a word bank (marked by the app)
       "sort"   cards to sort, e.g. Rich or Poor (marked when there is an answer, otherwise for talk)
       "draw"   one or two canvases to draw on, then Mild, Spicy or Hot: a task, a gap-fill frame, sentence starters, a word bank
     ===================================================================================================================== */
  const arr = v => Array.isArray(v) ? v : [];
  const PICS = {
    castle:`<svg viewBox="0 0 400 262" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="20" y="214" width="360" height="10" fill="#8BC34A"/><rect x="40" y="222" width="320" height="34" rx="4" fill="#5DA9E9"/>
      <path d="M60 238q10-6 20 0M120 242q10-6 20 0M250 242q10-6 20 0M310 238q10-6 20 0" stroke="#fff" stroke-width="3" fill="none"/>
      <rect x="115" y="148" width="170" height="74" fill="#A8A29A" stroke="#2B1A12" stroke-width="2"/>${[120, 143, 166, 189, 212, 235, 258].map(x => `<rect x="${x}" y="136" width="14" height="13" fill="#A8A29A" stroke="#2B1A12" stroke-width="2"/>`).join('')}
      <rect x="152" y="92" width="96" height="57" fill="#B9B3AB" stroke="#2B1A12" stroke-width="2"/>${[156, 178, 200, 222].map(x => `<rect x="${x}" y="80" width="14" height="13" fill="#B9B3AB" stroke="#2B1A12" stroke-width="2"/>`).join('')}
      <rect x="196" y="104" width="6" height="18" fill="#2B1A12"/>
      ${[[58, 'L'], [287, 'R']].map(([x]) => `<rect x="${x}" y="92" width="56" height="130" fill="#8A8580" stroke="#2B1A12" stroke-width="2"/>${[0, 16, 32, 44].map(d => `<rect x="${x + d}" y="80" width="12" height="13" fill="#8A8580" stroke="#2B1A12" stroke-width="2"/>`).join('')}<rect x="${x + 25}" y="112" width="6" height="20" fill="#2B1A12"/><rect x="${x + 25}" y="160" width="6" height="20" fill="#2B1A12"/>`).join('')}
      <path d="M178 222v-38a22 22 0 0 1 44 0v38z" fill="#3B2A1E"/><rect x="180" y="222" width="40" height="32" fill="#8B5A2B" stroke="#2B1A12" stroke-width="2"/><path d="M180 190l-4 32M220 190l4 32" stroke="#555" stroke-width="2"/>
      <line x1="200" y1="36" x2="200" y2="80" stroke="#2B1A12" stroke-width="3"/><path d="M201 36l30 9-30 9z" fill="#E84432" stroke="#2B1A12" stroke-width="2"/></svg>`,
    'rocking-horse':`<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M8 66q42 22 84 0" stroke="#7A4A22" stroke-width="5" fill="none"/><path d="M26 64l6-22M44 66l2-22M58 66l-2-22M76 64l-6-22" stroke="#7A4A22" stroke-width="4"/><ellipse cx="50" cy="38" rx="27" ry="10" fill="#F6E7C8" stroke="#2B1A12" stroke-width="2"/><path d="M72 34l10-20 7 4-6 16z" fill="#F6E7C8" stroke="#2B1A12" stroke-width="2"/><path d="M78 15l-6 14" stroke="#B5452B" stroke-width="4"/><circle cx="84" cy="18" r="1.6"/><path d="M23 36q-10 4-12 14" stroke="#7A4A22" stroke-width="4" fill="none"/><rect x="42" y="28" width="12" height="6" fill="#E84432"/></svg>`,
    'dolls-house':`<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M12 34L50 8l38 26z" fill="#E84432" stroke="#2B1A12" stroke-width="2"/><rect x="18" y="34" width="64" height="42" fill="#F3D9B1" stroke="#2B1A12" stroke-width="2"/>${[[24, 40], [62, 40], [24, 58], [62, 58]].map(([x, y]) => `<rect x="${x}" y="${y}" width="14" height="11" fill="#BFE3F5" stroke="#2B1A12" stroke-width="2"/>`).join('')}<rect x="44" y="58" width="12" height="18" fill="#7A4A22"/></svg>`,
    'tin-soldier':`<svg viewBox="0 0 100 80" aria-hidden="true"><rect x="41" y="2" width="18" height="20" rx="4" fill="#1E1E1E"/><circle cx="50" cy="26" r="7" fill="#F6D2B5"/><rect x="40" y="33" width="20" height="22" fill="#D7263D" stroke="#2B1A12" stroke-width="1.5"/><rect x="43" y="40" width="14" height="2" fill="#F3BB17"/><rect x="41" y="55" width="8" height="22" fill="#1F3A68"/><rect x="51" y="55" width="8" height="22" fill="#1F3A68"/></svg>`,
    'spinning-top':`<svg viewBox="0 0 100 80" aria-hidden="true"><rect x="47" y="4" width="6" height="14" fill="#7A4A22"/><path d="M22 20h56L50 74z" fill="#EF915E" stroke="#2B1A12" stroke-width="2"/><path d="M30 32h40l-6 12H36z" fill="#F3BB17"/></svg>`,
    'peg-doll':`<svg viewBox="0 0 100 80" aria-hidden="true"><circle cx="50" cy="15" r="10" fill="#D9A877" stroke="#2B1A12" stroke-width="2"/><path d="M44 10q6-6 12 0" stroke="#5A3A1E" stroke-width="3" fill="none"/><rect x="45" y="24" width="10" height="50" rx="4" fill="#D9A877" stroke="#2B1A12" stroke-width="2"/><path d="M38 30h24l6 34H32z" fill="#4F8DC9" stroke="#2B1A12" stroke-width="2"/></svg>`,
    hoop:`<svg viewBox="0 0 100 80" aria-hidden="true"><circle cx="40" cy="44" r="28" fill="none" stroke="#8B5A2B" stroke-width="5"/><path d="M60 24L90 4" stroke="#7A4A22" stroke-width="4"/></svg>`
  };
  const picOf = (name, emoji) => PICS[name] || (emoji ? `<span class="bk-emoji">${h(emoji)}</span>` : '');
  const mt = p => p.watch || p.together ? `<p class="bk-mt">✋ ${M}</p>` : '';
  function shapeTop(p){
    return `${p.watch ? `<div class="bk-card bk-part w bk-seg"><h3>👀 ${W}</h3>${sayBtn(p.watch)}<p class="bk-say">${h(p.watch)}</p>${p.pad ? '<p class="bk-soft">Your teacher shows you on the canvas below.</p>' : ''}</div>` : ''}
      ${p.together ? `<div class="bk-card bk-part g bk-seg"><h3>🤝 ${G}</h3>${sayBtn(p.together)}<p class="bk-say">${h(p.together)}</p></div>` : ''}`;
  }
  /* success criteria: the child ticks them; the teacher reads them under Work (in the Teachers’ area) */
  function scList(p, i){
    return `<div class="bk-scbox"><h3>✅ Success criteria</h3><p class="bk-soft">Tick each one when you have done it.</p>${p.sc.map((x, n) => { const k = 'c' + i + '.' + n, on = S.A[k] === '1';
      return `<button type="button" class="bk-opt bk-tickb ${on ? 'on' : ''}" data-k="${k}" data-v="1" aria-pressed="${on}"><b>${on ? '✓' : '○'}</b> ${h(x)}</button>`; }).join('')}</div>`;
  }
  /* a drawing space: colours, a rubber and "rub it all out". keep: the drawing is the child's work and is kept with their answers */
  /* 1 Dec (Patrick): My turn uses the Make More FAB Studio pad (artpad.js): its brushes, stamps, a picture or words, undo, paper */
  function canvasHTML(k, label, keep){
    return `<div class="bk-ap" data-ap="${h(k)}" ${keep ? 'data-keep="1"' : ''} data-label="${h(label)}"></div>`;
  }
  function tryHTML(p, i){
    return `<div class="bk-card bk-try bk-seg"><div class="bk-trygrid ${p.sc ? '' : 'one'}"><div><h3>✏️ ${h(p.padT || 'Show me, then try it')}</h3>${canvasHTML('t' + i, p.padT || 'A space to show and try', false)}
      <p class="bk-soft">For you and your teacher to see. It is not kept when you close the lesson.</p></div>${p.sc ? scList(p, i) : ''}</div></div>`;
  }
  /* label: tap a number, then its word */
  function labelSel(p, i){ const v = S.lsel[i]; if(v != null) return v; const n = p.pins.findIndex((x, m) => !S.A['l' + i + '.' + m]); return n < 0 ? 0 : n; }
  /* ticks on label and sort pages (Patrick, 2 Dec: "yes children can see ticks"). After "Check my answers", a right answer gets a
     green tick and the others a gentle "have another look", never a cross. Not shown in the carpet view. */
  const okAns = (v, a) => !!v && [].concat(a).some(x => norm(x) === norm(v));
  const checked = i => S.A['ck' + i] === '1' && !S.carpet;
  const markOf = (i, v, a) => !checked(i) || a == null || !v ? '' : okAns(v, a) ? '<i class="bk-tick" aria-label="Right">✓</i>' : '<i class="bk-look" aria-label="Have another look">🔍</i>';
  function checkHTML(i, filled, total, right, any){
    if(S.carpet || !any) return '';
    if(!checked(i)) return `<p class="bk-checkrow"><button type="button" class="btn small leaf" data-bkcheck="${i}" ${filled ? '' : 'disabled'}>✔ Check my answers</button>${filled ? '' : '<span class="bk-soft"> Fill them all in first.</span>'}</p>`;
    return `<p class="bk-checkrow bk-checkmsg" aria-live="polite">${right === total ? '⭐ All right! Brilliant.' : `${right} of ${total} right. Lovely work: have another look at the ones with 🔍.`}</p>`;
  }
  function labelHTML(p, i){
    const sel = labelSel(p, i), used = p.pins.map((x, n) => S.A['l' + i + '.' + n] || '');
    const total = p.pins.length, right = p.pins.filter((pn, n) => okAns(used[n], pn.a)).length;
    return `<div class="bk-card bk-label bk-seg">${mt(p)}<div class="bk-lgrid"><div class="bk-lpic">${picOf(p.img, p.pic)}${p.pins.map((pn, n) => `<button type="button" class="bk-pin ${sel === n ? 'on' : ''} ${used[n] ? 'set' : ''}" style="left:${pn.x}%;top:${pn.y}%" data-bklsel="${n}" aria-label="Label ${n + 1}${used[n] ? ': ' + h(used[n]) : ''}">${n + 1}</button>`).join('')}</div>
      <div><div class="bk-chips bank bk-lbank" role="group" aria-label="Word bank"><b>Word bank</b>${p.bank.map(w => `<button type="button" class="bk-chip ${used.includes(w) ? 'used' : ''}" data-bklw="${h(w)}">${h(w)}</button>`).join('')}</div>
      <ol class="bk-lslots">${p.pins.map((pn, n) => `<li><button type="button" class="bk-lslot ${sel === n ? 'on' : ''}" data-bklsel="${n}" aria-pressed="${sel === n}"><b>${n + 1}</b><span>${used[n] ? h(used[n]) : '…'}</span>${markOf(i, used[n], pn.a)}</button></li>`).join('')}</ol>
      <p class="bk-soft">Tap a number, then tap its word. Tap a number again to change it.</p>${checkHTML(i, used.every(Boolean), total, right, true)}</div></div></div>`;
  }
  /* sort: each card goes in one group */
  function sortHTML(p, i){
    const marked = p.items.filter(it => it.a != null), vals = p.items.map((it, n) => S.A['o' + i + '.' + n] || ''), right = p.items.filter((it, n) => it.a != null && okAns(vals[n], it.a)).length;
    return `<div class="bk-card bk-sort bk-seg">${mt(p)}<div class="bk-sgrid">${p.items.map((it, n) => { const k = 'o' + i + '.' + n;
      return `<div class="bk-scard"><div class="bk-spic">${picOf(it.img, it.pic)}</div><b>${h(it.t)}${markOf(i, vals[n], it.a)}</b><div class="bk-sbins">${p.bins.map((b, m) => { const on = S.A[k] === b; return `<button type="button" class="bk-opt bk-bin b${m} ${on ? 'on' : ''}" data-k="${k}" data-v="${h(b)}" aria-pressed="${on}">${h(b)}</button>`; }).join('')}</div></div>`; }).join('')}</div>${checkHTML(i, p.items.every((it, n) => it.a == null || vals[n]), marked.length, right, marked.length > 0)}</div>
      ${p.note ? `<div class="bk-card bk-fact bk-seg">${sayBtn(p.note)}<p>${h(p.note)}</p></div>` : ''}`;
  }
  /* draw: canvases first, then the child chooses Mild, Spicy or Hot */
  const gapLine = (line, base, start) => { let g = start; const one = (line.match(/_{3,}/g) || []).length === 1; return { html:h(line).split(/_{3,}/).map((part, n, A) => part + (n < A.length - 1 ? `<input class="bk-in wide bk-gapw ${one ? 'long' : ''}" type="text" autocomplete="off" data-k="${base}.g${g}" data-gap="1" value="${h(S.A[base + '.g' + g] || '')}" aria-label="Gap ${(g++) + 1}" maxlength="${one ? 60 : 30}">` : '')).join(''), next:g }; };
  function drawHTML(p, i){
    const cv = arr(p.canvases).length ? p.canvases : ['My drawing'], L = Object.keys(p.lv || {}), lk = 'd' + i + '.lv', cur = S.A[lk] || '';
    let lvHTML = '';
    if(cur && p.lv[cur]){ const v = p.lv[cur], base = 'd' + i + '.' + cur; let g = 0;
      const lines = arr(v.frame).map(l => { const r = gapLine(l, base, g); g = r.next; return `<p class="bk-frame">${r.html}</p>`; }).join('');
      lvHTML = `<div class="bk-card bk-part m"><h3>${h(cur)}</h3>${sayBtn(v.task)}<p class="bk-say">${h(v.task)}</p>
        ${arr(v.bank).length ? `<div class="bk-chips bank" role="group" aria-label="Word bank"><b>Word bank</b>${v.bank.map(w => `<button type="button" class="bk-chip" ${v.frame ? `data-bkgapw="${h(w)}" data-base="${base}"` : v.box ? `data-bkins="${h(w)}" data-for="bkD${i}"` : 'disabled'}>${h(w)}</button>`).join('')}</div>` : ''}
        ${lines ? `<div class="bk-frames">${lines}</div>` : ''}
        ${arr(v.stems).length ? `<div class="bk-chips" role="group" aria-label="Sentence starters"><b>Sentence starters</b>${v.stems.map(x => `<button type="button" class="bk-chip" data-bkins="${h(x)}" data-for="bkD${i}">${h(x)}</button>`).join('')}</div>` : ''}
        ${v.box ? `<label class="sr-only" for="bkD${i}">My writing</label><textarea id="bkD${i}" class="bk-ta" data-kt="${base}.text" rows="4" maxlength="700" placeholder="Write here. One sentence is enough to begin.">${h(S.A[base + '.text'] || '')}</textarea>` : ''}</div>`; }
    return `<div class="bk-card bk-draw bk-seg">${mt(p)}<div class="bk-dgrid ${cv.length > 1 ? 'two' : ''}">${cv.map((c, n) => `<div><h3>🖍️ ${h(c)}</h3>${canvasHTML('d' + i + '.c' + n, c, true)}</div>`).join('')}</div>
      ${p.low ? `<p class="bk-soft">🌱 ${h(p.low)}</p>` : ''}</div>
      ${L.length ? `<div class="bk-seg"><p class="bk-soft bk-pick">Now choose your challenge. Every level is a good choice.</p><div class="bk-levels">${L.map((k, n) => `<button type="button" class="bk-lv ${['mild', 'spicy', 'hot'][n] || ''} ${cur === k ? 'on' : ''}" data-k="${lk}" data-v="${h(k)}" aria-pressed="${cur === k}">${h(k)}</button>`).join('')}</div>
        ${lvHTML}${cur ? '<p class="bk-soft">Want a change? Tap another level at any time.</p>' : ''}</div>` : ''}
      ${arr(p.sc).length ? `<div class="bk-card bk-seg">${scList(p, i)}</div>` : ''}`;
  }
  function cvWire(box){
    box.querySelectorAll('[data-ap]').forEach(el => {
      const k = el.dataset.ap, keep = el.dataset.keep === '1';
      if(!window.FabArtPad){ el.innerHTML = '<p class="bk-soft">The drawing pad could not load. Use paper or the board.</p>'; return; }
      FabArtPad.mount(el, { label:el.dataset.label, pics:PICS, load:keep ? S.A[k] : S.pad[k], onSave:url => { if(keep){ S.A[k] = url; save(); } else S.pad[k] = url; } });
    });
    /* label: choose a number, then a word */
    box.querySelectorAll('[data-bklsel]').forEach(b => b.addEventListener('click', () => { S.lsel[S.i] = Number(b.dataset.bklsel); snd('tick'); render(); }));
    box.querySelectorAll('[data-bklw]').forEach(b => b.addEventListener('click', () => { const p = S.b.pages[S.i], n = labelSel(p, S.i), w = b.dataset.bklw;
      p.pins.forEach((x, m) => { if(m !== n && S.A['l' + S.i + '.' + m] === w) S.A['l' + S.i + '.' + m] = ''; });
      S.A['l' + S.i + '.' + n] = w; save(); snd('ding');
      const nx = p.pins.findIndex((x, m) => !S.A['l' + S.i + '.' + m]); S.lsel[S.i] = nx < 0 ? n : nx; render(); }));
    /* a word from the bank goes into the gap the child last tapped, or the first empty one */
    box.querySelectorAll('input[data-gap]').forEach(el => el.addEventListener('focus', () => { S.gap = el.dataset.k; }));
    box.querySelectorAll('[data-bkgapw]').forEach(b => b.addEventListener('click', () => { const ins = [...box.querySelectorAll('input[data-gap]')].filter(x => x.dataset.k.indexOf(b.dataset.base + '.g') === 0);
      let el = ins.find(x => x.dataset.k === S.gap && (!x.value || x.classList.contains('long'))) || ins.find(x => !x.value) || ins.find(x => x.dataset.k === S.gap) || ins.find(x => x.classList.contains('long')); if(!el) return;
      el.value = el.classList.contains('long') && el.value ? (el.value + ' ' + b.dataset.bkgapw).slice(0, 60) : b.dataset.bkgapw; S.A[el.dataset.k] = el.value; save(); snd('tick'); const nx = ins.find(x => !x.value); S.gap = nx ? nx.dataset.k : ''; if(nx) try{ nx.focus(); }catch(e){} }));
  }
  function pageHTML(p){
    if(p.kind === 'conf' || p.kind === 'exit') return confHTML(p);
    if(p.kind === 'quick') return `<div class="bk-grid2">${p.items.map(q => `<div class="bk-card bk-q"><b class="bk-letter">${h(q.id)}</b>${q.op ? opDot(q.op) : ''}<span class="bk-sum">${h(q.q)} =</span>${box('q.' + q.id, q.q)}</div>`).join('')}</div>`;
    if(p.kind === 'hinge') return `<div class="bk-grid2">${p.items.map(q => `<div class="bk-card bk-h"><p class="bk-sum">${q.op ? opDot(q.op) + ' ' : ''}${h(q.q)}${q.op ? ' = ?' : ''}</p><div class="bk-opts">${q.opts.map((o, i) => { const L = 'ABCD'[i], k = 'h.' + (q.id || q.op), on = S.A[k] === L;
      return `<button type="button" class="bk-opt ${on ? 'on' : ''}" data-k="${k}" data-v="${L}" aria-pressed="${on}"><b>${L}</b> ${h(o)}</button>`; }).join('')}</div></div>`).join('')}</div>`;
    if(p.kind === 'mistake') return `<div class="bk-grid2">${p.items.map(m => `<div class="bk-card"><h3>${h(m.head)}:</h3>${m.col ? colHTML(m.col) : `<div class="bk-wrong">${m.lines.map(l => `<p>${h(l[0])}<b>${h(l[1])}</b></p>`).join('')}</div>`}
      <label class="bk-lines"><span>Pip’s mistake was…</span>${box(m.id, 'Pip’s mistake was', true)}</label></div>`).join('')}</div>`;
    if(p.kind === 'levels'){ const cur = S.A.lv || '';
      return `<div class="bk-levels">${Object.keys(p.lv).map(L => `<button type="button" class="bk-lv ${L.toLowerCase()} ${cur === L ? 'on' : ''}" data-k="lv" data-v="${L}" aria-pressed="${cur === L}">${L}</button>`).join('')}</div>
        ${cur ? `<div class="bk-card bk-lvq">${p.lv[cur].map((q, i) => `<div class="bk-q"><span class="bk-sum">${h(q[0])} =</span>${box('lv.' + cur + '.' + i, q[0])}</div>`).join('')}</div><p class="bk-soft">Want a change? Tap another level at any time.</p>` : '<p class="bk-soft">Tap a level to see its four questions.</p>'}`; }
    if(p.kind === 'asn') return `<div class="bk-card bk-asn">${p.items.map((q, i) => `<div class="bk-asnrow"><p>${h(q.q)}</p><div class="bk-opts three">${['always', 'sometimes', 'never'].map(v => { const k = 'asn.' + i, on = S.A[k] === v;
      return `<button type="button" class="bk-opt ${on ? 'on' : ''}" data-k="${k}" data-v="${v}" aria-pressed="${on}">${v}</button>`; }).join('')}</div>${box('asn.' + i + '.why', 'Prove it with an example', true).replace('<input', '<input placeholder="Prove it with an example"')}</div>`).join('')}</div>`;
    if(p.kind === 'model') return `<div class="bk-watch"><div class="bk-card"><h3>${opDot(p.op)} I do: ${h(p.ido)}</h3><div class="bk-ido">${colHTML(p.col)}<ol>${p.steps.map(s => `<li>${h(s)}</li>`).join('')}</ol></div></div>
      <div class="bk-card bk-you"><h3>You do:</h3><p class="bk-sum">${h(p.you)} =</p>${box('m.' + p.op, p.you)}<p class="bk-soft">${p.pad ? 'Work it out on the canvas below. Your teacher can start it with you.' : 'Use paper or the board for your working. Your teacher can start it with you.'}</p></div></div>`;
    if(p.kind === 'steps') return stepsHTML(p, S.i);
    if(p.kind === 'read') return readHTML(p, S.i);
    if(p.kind === 'write') return writeHTML(p, S.i);
    if(p.kind === 'rank') return rankHTML(p, S.i);
    if(p.kind === 'sounds') return soundsHTML(p, S.i);
    if(p.kind === 'label') return labelHTML(p, S.i);
    if(p.kind === 'sort') return sortHTML(p, S.i);
    if(p.kind === 'draw') return drawHTML(p, S.i);
    if(p.kind === 'text') return `<div class="bk-card bk-text ${p.big ? 'bk-bigtext' : ''}">${p.pic ? `<div class="bk-pic big" role="img" aria-label="${h(p.alt || '')}">${h(p.pic)}</div>` : ''}${p.noSay ? '' : sayBtn((p.body || []).join(' '))}${(p.body || []).map(x => `<p>${h(x)}</p>`).join('')}${(p.words || []).length ? `<div class="bk-words"><b>Word bank</b>${p.words.map(w => `<span><i>${h(w[0])}</i> ${h(w[1])}</span>`).join('')}</div>` : ''}</div>`;
    return '';
  }
  function tnoteHTML(i){
    const r = S.b.run || { rows:[], head:[] }, p = S.b.pages[i], n = i + 1;
    const row = r.rows.find(x => { const m = String(x[0]).split('–').map(Number); return m.length === 1 ? m[0] === n : n >= m[0] && n <= m[1]; });
    let extra = '';
    if(p.kind === 'hinge') extra = p.items.map(q => `<p><b>${h(q.q)}</b>: ${q.opts.map((o, k) => `${'ABCD'[k]} ${h(o)}: ${h(q.why[k])}`).join(' · ')}</p>`).join('');
    else if(p.kind === 'quick') extra = `<p>Answers: ${p.items.map(q => q.id + ' ' + q.a.toLocaleString('en-GB')).join(' · ')}</p>`;
    else if(p.kind === 'mistake') extra = p.items.map(m => `<p>${h(m.fix)}</p>`).join('');
    else if(p.kind === 'levels') extra = `<p>Answers: ${Object.keys(p.lv).map(L => L + ' ' + p.lv[L].map(q => q[1].toLocaleString('en-GB')).join(' · ')).join(' | ')}</p>`;
    else if(p.kind === 'asn') extra = `<p>${p.items.map(q => h(q.q) + ' <b>' + q.a + '</b>' + (q.why ? ' (' + h(q.why) + ')' : '')).join(' · ')}</p>`;
    else if(p.kind === 'model') extra = `<p>You do: ${h(p.you)} = ${p.a.toLocaleString('en-GB')}</p>`;
    else if(p.kind === 'steps') extra = `<p>Answers: ${markItems({ pages:[p] }, {}).map(x => h(x.label === 'gap' ? '' : x.label + ' ') + '<b>' + h([].concat(x.a).join(' or ')) + '</b>').join(' · ') || 'nothing on this page is marked'}</p>${i === 0 && S.b.notes ? S.b.notes.map(x => `<p>${h(x)}</p>`).join('') : ''}`;
    else if(p.kind === 'read') extra = `<p>Answers: ${Object.keys(p.lv || {}).map(L => '<b>' + h(L) + '</b> ' + p.lv[L].map(q => q.a != null ? h(String(q.a)) : '(for you to read)').join(' · ')).join(' | ')}</p>`;
    else if(p.kind === 'label') extra = `<p>Answers: ${p.pins.map((pn, n) => (n + 1) + ' <b>' + h(pn.a) + '</b>').join(' · ')}</p>`;
    else if(p.kind === 'sort') extra = `<p>${p.items.map(it => h(it.t) + (it.a != null ? ': <b>' + h([].concat(it.a).join(' or ')) + '</b>' : ': for talk')).join(' · ')}</p>`;
    else if(p.kind === 'draw') extra = '<p>The drawings, the gap-fills and the writing are for you to read under Work (in the Teachers’ area). The app does not mark them.</p>';
    if(p.watch || p.together) extra = `<p><b>Lesson shape:</b> ${p.watch ? 'Watch me (you model' + (p.pad ? ' on the canvas' : '') + '), ' : ''}${p.together ? 'Let’s do it together, ' : ''}then My turn.${arr(p.sc).length ? ' The success criteria are ticked by the child.' : ''}</p>` + extra;
    if(p.kind === 'write') extra = '<p>The writing and the ticked checklist are for you to read, under Work (in the Teachers’ area). The app does not mark writing.</p>';
    if(i === 0) extra += (p.kind !== 'steps' && S.b.notes ? S.b.notes.map(x => `<p>${h(x)}</p>`).join('') : '') + unitHTML(S.b) + notesHTML(S.b);
    return `<details class="bk-tnote"><summary>For the teacher: this page</summary>${row ? `<p>${row.slice(1).map((c, k) => `<b>${h(r.head[k + 1].replace(/…$/, ''))}:</b> ${h(c)}`).join(' · ')}</p>` : ''}${extra}<p>Nothing on these pages is marked in front of the child. Their answers are read in the Teachers’ area, under Work (in the Teachers’ area).</p></details>`;
  }
  function render(){
    const box = document.getElementById('bookletBody'); if(!box || !S.b) return;
    box.className = (box.className || '').replace(/\s*bk-size\d|\s*bk-easy/g, '') + txtClass();
    const N = S.b.pages.length; S.i = Math.max(0, Math.min(N, S.i));
    document.querySelector('#screen-booklet .screen-title').textContent = S.b.short;
    if(S.i === N){ box.innerHTML = `<div class="bk-page"><div class="bk-band"><h2>All done!</h2></div><div class="fab-say"><span class="fab-char fab" role="img" aria-label="Fab"></span><div class="bubble"><b>Handed in. Brilliant thinking!</b>That is the whole lesson. Your teacher will look at it with you.</div></div>${S.b.fin ? `<div class="bk-card bk-fin"><b>⭐ If you finish</b> ${h(S.b.fin)}</div>` : ''}
      <div class="st-row bk-nav"><button type="button" class="btn soft" data-bkgo="${N - 1}">◀ Look back</button>${!S.teach && window.FabSend ? FabSend.button(S.code) : ''}<button type="button" class="btn leaf" data-bkstop>${S.teach ? 'Back to the Teachers’ area' : 'Back to my Burrow'}</button></div></div>`; wire(box); return; }
    const p = S.b.pages[S.i], wm = wordsOf(S.b.folder);
    box.classList.toggle('bk-big', !!S.b.big); box.classList.toggle('bk-carpet', !!(S.teach && S.carpet));
    box.innerHTML = `<div class="bk-page" data-kind="${p.kind}">${S.teach ? `<div class="bk-carpetbar"><button type="button" class="btn small ${S.carpet ? 'leaf' : 'soft'}" data-bkcarpet aria-pressed="${!!S.carpet}">${S.carpet ? '✓ Carpet view: big print, no answers' : '🧑‍🏫 Show on the carpet'}</button></div>` : ''}<div class="bk-band"><h2>${h(p.t)}</h2></div><p class="bk-strap">${h(p.strap)}</p>
      ${wm.length ? `<details class="bk-wordmat"><summary>📖 Word mat</summary><div class="bk-wmgrid">${wm.map(w => `<span><b>${h(w[0])}</b> ${h(w[1])}</span>`).join('')}</div></details>` : ''}
      ${shapeTop(p)}
      ${pageHTML(p)}
      ${p.pad && p.kind !== 'draw' ? tryHTML(p, S.i) : arr(p.sc).length && !['write', 'draw'].includes(p.kind) ? `<div class="bk-card bk-seg">${scList(p, S.i)}</div>` : ''}
      ${wantsPad(p) && !p.pad ? padHTML() : ''}
      ${p.fin ? `<div class="bk-card bk-fin"><b>⭐ If you finish</b> ${h(p.fin)}</div>` : ''}
      ${S.teach && !S.carpet ? tnoteHTML(S.i) : ''}
      <div class="st-row bk-nav">${S.i ? `<button type="button" class="btn soft" data-bkgo="${S.i - 1}">◀ Back a page</button>` : ''}<span class="bk-count">Page ${S.i + 1} of ${N}</span><button type="button" class="btn leaf" data-bkgo="${S.i + 1}">${S.i === N - 1 ? 'Hand it in ⭐' : 'Next page ▶'}</button></div>
      <p class="bk-rest"><button type="button" class="btn small soft" data-bkstop>Stop here for today</button> <button type="button" class="btn small soft" data-bkmove>🤸 Move break</button> <button type="button" class="btn small soft" data-bkone aria-pressed="${oneOn()}">${oneOn() ? 'Show the whole page' : 'One part at a time'}</button> <button type="button" class="btn small soft" data-bktext aria-label="Text size">Aa ${['', '+', '++'][txt().size]}</button> <button type="button" class="btn small soft" data-bkeasy aria-pressed="${txt().easy}">${txt().easy ? 'Usual letters' : 'Easier letters'}</button> ${!S.teach && CODE_RE.test(S.code) && Object.keys(S.A).length ? '<button type="button" class="btn small soft" data-bkwork>🖨️ My work</button>' : ''} <span>It is fine to stop after any page. Your place is kept${CODE_RE.test(S.code) ? '' : ' only while this page is open'}.</span></p></div>`;
    wire(box);
  }
  /* a move break inside a lesson (round 54): sit, move or watch first, then three short moves, then back to the same page.
     "Gentle moves only" (the Studio's switch for this Fab code, or ?gentle=1) leaves out jumping. No timer, no score. */
  const MB = { s:[['🙌', 'Reach your arms up high'], ['🌀', 'Roll your shoulders'], ['👐', 'Wiggle your fingers'], ['🦶', 'Tap your feet on the floor'], ['🐦', 'Flap your arms like a bird'], ['↔️', 'Stretch to one side, then the other'], ['😮‍💨', 'Take one big breath out'], ['🦋', 'Cross your arms and tap your shoulders']],
    m:[['🚶', 'March on the spot'], ['⭐', 'Make a big star shape'], ['🩰', 'Walk on tiptoes'], ['🍮', 'Wobble like a jelly'], ['🙆', 'Reach up and touch the sky']], j:[['🐸', 'Jump like a frog'], ['🦘', 'Do three star jumps']] };
  function moveBreak(){
    const old = document.getElementById('bkMove'); if(old) old.remove();
    let gentle = /[?&]gentle=1/.test(location.search); try{ gentle = gentle || localStorage.getItem('fab-gentle-' + String(S.code || 'local').toLowerCase()) === '1'; }catch(e){}
    const el = document.createElement('div'); el.id = 'bkMove'; el.className = 'bk-move'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Move break'); document.body.appendChild(el);
    const close = () => { el.remove(); snd('tick'); const f = document.querySelector('#screen-booklet [data-bkmove]'); if(f) f.focus(); };
    const ask = () => { el.innerHTML = `<div class="bk-movecard"><h2>🤸 Move break</h2><p>Would you like to sit or move for this one?</p><div class="st-row"><button type="button" class="btn leaf" data-mbway="s">🪑 Sitting</button><button type="button" class="btn leaf" data-mbway="m">🤸 Moving</button><button type="button" class="btn soft" data-mbway="w">👀 Just watching</button></div><p><button type="button" class="btn small soft" data-mbclose>← Back to my lesson</button></p></div>`;
      el.querySelectorAll('[data-mbway]').forEach(b => b.addEventListener('click', () => go(b.dataset.mbway))); el.querySelector('[data-mbclose]').addEventListener('click', close); const f = el.querySelector('[data-mbway]'); if(f) f.focus(); };
    const go = way => { const pool = MB.s.concat(way === 's' ? [] : MB.m).concat(way === 'm' && !gentle ? MB.j : []), pick = []; while(pick.length < 3){ const x = pool[Math.floor(Math.random() * pool.length)]; if(!pick.includes(x)) pick.push(x); }
      let i = 0; const show = () => { if(i >= 3){ el.innerHTML = `<div class="bk-movecard"><h2>Brilliant! 🌟</h2><p>Now one slow breath… and back to your lesson.</p><p><button type="button" class="btn leaf" data-mbclose>Back to my lesson ▶</button></p></div>`; el.querySelector('[data-mbclose]').addEventListener('click', close); el.querySelector('[data-mbclose]').focus(); try{ FabImpact.log('move', 'lesson-break', { q:way }); }catch(e){} return; }
        const m = pick[i]; el.innerHTML = `<div class="bk-movecard"><p class="bk-movei">Move ${i + 1} of 3</p><div class="bk-movee" aria-hidden="true">${m[0]}</div><p class="bk-movet">${way === 'w' ? 'Watch, or just imagine: ' + h(m[1].toLowerCase()) : h(m[1])}.</p>
          <div class="st-row"><button type="button" class="btn leaf" data-mbnext>${way === 'w' ? '👀 I watched' : '✅ I did it'}</button><button type="button" class="btn soft" data-mbrest>😌 I need a rest</button></div></div>`;
        el.querySelector('[data-mbnext]').addEventListener('click', () => { i++; snd('ding'); show(); }); el.querySelector('[data-mbnext]').focus();
        el.querySelector('[data-mbrest]').addEventListener('click', () => { el.innerHTML = `<div class="bk-movecard"><h2>Resting is always OK. 💛</h2><p><button type="button" class="btn leaf" data-mbclose>Back to my lesson ▶</button></p></div>`; el.querySelector('[data-mbclose]').addEventListener('click', close); }); };
      show(); };
    el.addEventListener('keydown', e => { if(e.key === 'Escape') close(); });
    ask();
  }
  /* one part at a time: a long page in a small viewer shows one part, with "Next part" (stress test: "one part per screen") */
  const oneOn = () => { const v = ls.json('fab-bk-one', null); return v == null ? (window.innerHeight < 720 || window.innerWidth < 900) : !!v; };
  function oneApply(box){
    const segs = [...box.querySelectorAll('.bk-seg')], nx = box.querySelector('.bk-nav [data-bkgo]:last-child'), bk = box.querySelector('.bk-nav [data-bkgo]:first-child');
    if(!oneOn() || segs.length < 2){ S.part = 0; return; }
    S.part = Math.max(0, Math.min(segs.length - 1, S.part || 0)); segs.forEach((el, n) => { el.hidden = n !== S.part; });
    const cnt = box.querySelector('.bk-count'); if(cnt) cnt.textContent += ` · part ${S.part + 1} of ${segs.length}`;
    if(nx && S.part < segs.length - 1){ nx.removeAttribute('data-bkgo'); nx.dataset.bkpart = S.part + 1; nx.textContent = 'Next part ▶'; }
    if(bk && bk !== nx && S.part > 0){ bk.removeAttribute('data-bkgo'); bk.dataset.bkpart = S.part - 1; bk.textContent = '◀ Back a part'; }
  }
  function wire(box){
    oneApply(box);
    box.querySelectorAll('[data-bkpart]').forEach(b => b.addEventListener('click', () => { S.part = Number(b.dataset.bkpart); snd('tick'); sayStop(); render(); try{ window.scrollTo(0, 0); }catch(e){} }));
    box.querySelectorAll('[data-bkone]').forEach(b => b.addEventListener('click', () => { ls.set('fab-bk-one', !oneOn()); S.part = 0; snd('tick'); render(); }));
    box.querySelectorAll('[data-bktext]').forEach(b => b.addEventListener('click', () => { const t = txt(); t.size = (t.size + 1) % 3; ls.set('fab-bk-text', t); snd('tick'); render(); }));
    box.querySelectorAll('[data-bkcheck]').forEach(b => b.addEventListener('click', () => { S.A['ck' + b.dataset.bkcheck] = '1'; save(); snd('ding'); render(); }));
    box.querySelectorAll('[data-bkmove]').forEach(b => b.addEventListener('click', () => { snd('tick'); moveBreak(); }));
    box.querySelectorAll('[data-bkeasy]').forEach(b => b.addEventListener('click', () => { const t = txt(); t.easy = !t.easy; ls.set('fab-bk-text', t); snd('tick'); render(); }));
    box.querySelectorAll('[data-bkwork]').forEach(b => b.addEventListener('click', () => { showWork(S.b.id, S.code, S.back); }));
    box.querySelectorAll('[data-bksnd]').forEach(b => b.addEventListener('click', () => { const D = saidOf(S.i), n = Number(b.dataset.bksnd), at = D.indexOf(n); if(at >= 0) D.splice(at, 1); else D.push(n); S.A['s' + S.i] = D.sort((x, y) => x - y).join(','); snd(at >= 0 ? 'tick' : 'ding'); save(); render(); }));
    box.querySelectorAll('[data-bkgive]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.bkgive, v = Math.max(0, Math.min(10, (Number(S.A[k]) || 0) + Number(b.dataset.d))); S.A[k] = String(v); snd('tick'); save(); render(); }));
    box.querySelectorAll('[data-bkcarpet]').forEach(b => b.addEventListener('click', () => { S.carpet = !S.carpet; snd('tick'); render(); if(S.carpet){ try{ window.FabSpot && FabSpot.show(true); }catch(e){} } }));
    box.querySelectorAll('[data-bkrank]').forEach(b => b.addEventListener('click', () => { const R = rankOf(S.i), n = Number(b.dataset.bkrank), at = R.indexOf(n); if(at >= 0) R.splice(at, 1); else R.push(n); S.A['k' + S.i] = R.join(','); snd('tick'); save(); render(); }));
    box.querySelectorAll('textarea[data-kt]').forEach(el => el.addEventListener('input', () => { S.A[el.dataset.kt] = el.value.slice(0, 700); save(); }));
    box.querySelectorAll('[data-bkins]').forEach(b => b.addEventListener('click', () => { const el = document.getElementById(b.dataset.for); if(!el) return; const v = el.value;
      el.value = (v + (v && !/\s$/.test(v) ? ' ' : '') + b.dataset.bkins + ' ').slice(0, 700); S.A[el.dataset.kt] = el.value; save(); snd('tick'); try{ el.focus(); el.setSelectionRange(el.value.length, el.value.length); }catch(e){} }));
    box.querySelectorAll('[data-bksay]').forEach(b => b.addEventListener('click', () => { const t = b.dataset.bksay, was = saying === t; sayStop(); if(!was){ saying = t; try{ window.fabReadAloud(t); }catch(e){} }
      box.querySelectorAll('[data-bksay]').forEach(x => { x.textContent = saying && x.dataset.bksay === saying ? '⏹ Stop reading' : '🔊 Read it to me'; }); }));
    padWire(box); notesWire(box); cvWire(box);
    box.querySelectorAll('input[data-k]').forEach(el => el.addEventListener('input', () => { S.A[el.dataset.k] = el.value.slice(0, 120); save(); }));
    box.querySelectorAll('button[data-k]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.k; S.A[k] = S.A[k] === b.dataset.v && k !== 'lv' ? '' : b.dataset.v; snd('tick'); save(); render(); }));
    box.querySelectorAll('[data-bkgo]').forEach(b => b.addEventListener('click', () => { const to = Number(b.dataset.bkgo), N = S.b.pages.length; S.part = to < S.i ? 99 : 0; S.i = to; save(); sayStop();
      if(to === N){ snd('jingle'); if(!S.teach && CODE_RE.test(S.code)){ S.A.done = Date.now(); save(); try{ FabBurrow.actDone(S.code, 'bk:' + S.b.id); }catch(e){} } } else snd('tick');
      render(); try{ window.scrollTo(0, 0); }catch(e){} }));
    box.querySelectorAll('[data-bkstop]').forEach(b => b.addEventListener('click', () => { save(); snd('tick'); close(); }));
  }
  function close(){ sayStop(); const back = S.back; try{ showScreen(back); }catch(e){} }
  /* open a booklet: for a child from their Burrow (answers kept), or for a teacher to look inside (nothing kept) */
  function open(id, page, opt){
    const b = byId(id); if(!b || !b.app) return false; opt = opt || {}; build();
    S.pad = {}; S.padOpen = false; S.part = 0; S.carpet = false; S.lsel = {}; S.gap = ''; sayStop();
    S.b = b; S.teach = !!opt.teach; S.code = S.teach ? '' : String(opt.code || ''); S.back = opt.back || 'screen-hub';
    const d = read(b.id, S.code); S.A = S.teach ? {} : d.a;
    S.i = page != null && page !== '' && !isNaN(Number(page)) ? Number(page) - 1 : (d.p >= b.pages.length ? 0 : d.p || 0);
    const bk = document.querySelector('#screen-booklet .btn-back'); if(bk) bk.dataset.go = S.back;
    showScreen('screen-booklet'); render(); return true;
  }

  /* ---------- the teacher's reading of a booklet: assessment for learning ---------- */
  function afl(b, A){
    const quickP = b.pages.find(p => p.kind === 'quick'), hinges = [].concat(...b.pages.filter(p => p.kind === 'hinge').map(p => p.items)), models = b.pages.filter(p => p.kind === 'model');
    const ops = OPK.map(o => { const qs = quickP.items.filter(q => q.op === o), hq = hinges.find(x => x.op === o), mp = models.find(m => m.op === o);
      const easy = right(A['q.' + qs[0].id], qs[0].a), hard = right(A['q.' + qs[1].id], qs[1].a), L = A['h.' + o] || '', hOK = L ? L === hq.ok : null, twin = mp ? right(A['m.' + o], mp.a) : null;
      const ev = [easy, hard, hOK, twin].filter(v => v != null), c1 = Number(A['c1.' + o]) || 0, c8 = Number(A['c8.' + o]) || 0;
      const light = ev.length < 2 ? '' : ev.every(Boolean) ? 'G' : (easy === false && !ev.some(Boolean)) ? 'R' : 'A';
      return { o, c1, c8, easy, hard, L, hOK, why:L ? hq.why['ABCD'.indexOf(L)] : '', twin, hasTwin:!!mp, ev, light }; });
    const steps = new Set();
    ops.forEach(x => { if(x.c1 >= 4 && x.ev.some(v => v === false)) steps.add('over'); if(x.c1 && x.c1 <= 2 && x.ev.length >= 2 && x.ev.every(Boolean)) steps.add('under');
      if(x.easy === true && x.hard === false) steps.add('hard'); if(x.hOK === false) steps.add('hinge'); });
    if(ops[2].easy === false || ops[3].easy === false) steps.add('facts');
    if(ops[0].easy === false && ops[1].easy === false) steps.add('found');
    const lvP = b.pages.find(p => p.kind === 'levels'), lv = A.lv || '', lvQ = lv ? lvP.lv[lv].map((q, i) => right(A['lv.' + lv + '.' + i], q[1])) : [];
    const asnP = b.pages.find(p => p.kind === 'asn'), an = asnP.items.map((q, i) => ({ q:q.q, a:q.a, v:A['asn.' + i] || '', why:A['asn.' + i + '.why'] || '' }));
    const mk = b.pages.find(p => p.kind === 'mistake').items.map(m => ({ head:m.head, v:A[m.id] || '', fix:m.fix }));
    return { ops, steps:NEXT.filter(n => steps.has(n[0])), lv, lvOK:lvQ.filter(v => v === true).length, lvDone:lvQ.filter(v => v != null).length, an, mk, can:A['x.can'] || '', help:A['x.help'] || '' };
  }
  const tick = v => v == null ? '<span class="bk-na">–</span>' : v ? '<b class="bk-yes">✓</b>' : '<b class="bk-no">✗</b>';
  function teacherHTML(code, id){
    const b = byId(id), d = read(id, code); if(!b || !b.app) return '';
    if(!b.afl) return marksHTML(code, b, d);
    const R = afl(b, d.a), LIGHT = { G:'Secure', A:'Developing', R:'Needs support' };
    return `<div class="bk-afl" data-bkafl="${h(id)}"><h3>${ic('books', '📚')} ${h(b.t)} <small>${h(code)}${d.t ? ' · last opened ' + h(new Date(d.t).toLocaleDateString('en-GB', { day:'numeric', month:'short' })) + ' · reached page ' + Math.min(b.pages.length, (d.p || 0) + 1) + ' of ' + b.pages.length : ' · not opened yet'}</small></h3>
      ${marksLine(b, d)}
      <div style="overflow-x:auto"><table class="st-table bk-atable"><thead><tr><th>Operation</th><th>Confidence before</th>${R.ops[0].hasTwin ? '<th>You do (after the model)</th>' : ''}<th>Quick Fire, easier</th><th>Quick Fire, harder</th><th>Hinge letter and what it tells you</th><th>Confidence after</th><th>Draft traffic light</th></tr></thead><tbody>
      ${R.ops.map(x => `<tr><td class="bk-opn">${opDot(x.o)} ${OPS[x.o].n}</td><td>${x.c1 || '–'}</td>${x.hasTwin ? `<td>${tick(x.twin)}</td>` : ''}<td>${tick(x.easy)}</td><td>${tick(x.hard)}</td><td>${x.L ? `<b>${x.L}</b> ${x.hOK ? '<b class="bk-yes">✓</b> ' : ''}${h(x.why)}` : '–'}</td><td>${x.c8 ? x.c8 + (x.c1 ? (x.c8 > x.c1 ? ' ▲' : x.c8 < x.c1 ? ' ▼' : ' =') : '') : '–'}</td><td>${x.light ? `<span class="bk-light ${x.light}">${LIGHT[x.light]}</span>` : '–'}</td></tr>`).join('')}</tbody></table></div>
      <div class="bk-two"><div><b>Spot the Mistake</b> (can they reason, not just calculate?)${R.mk.map(m => `<p>${h(m.head)}: ${m.v ? '“' + h(m.v) + '”' : '<span class="bk-na">nothing written</span>'}<br><small>${h(m.fix)}</small></p>`).join('')}</div>
        <div><b>Choose Your Challenge</b><p>${R.lv ? `Chose <b>${R.lv}</b>: ${R.lvDone ? R.lvOK + ' right of ' + R.lvDone + ' answered.' : 'no answers yet.'}` : '<span class="bk-na">No level chosen yet.</span>'}</p>
        <b>Always, Sometimes, Never</b>${R.an.map(q => `<p>${h(q.q)} ${q.v ? `<b>${q.v}</b> ${q.v === q.a ? '✓' : '(it is ' + q.a + ')'}` : '<span class="bk-na">–</span>'}${q.why ? '<br><small>“' + h(q.why) + '”</small>' : ''}</p>`).join('')}</div></div>
      <p><b>One thing I can do now:</b> ${R.can ? '“' + h(R.can) + '”' : '<span class="bk-na">–</span>'} &nbsp; <b>One thing I’d like help with:</b> ${R.help ? '“' + h(R.help) + '”' : '<span class="bk-na">–</span>'}</p>
      <div class="bk-next"><b>Turning it into next steps</b> (drafts: you know the child)${R.steps.length ? `<ul>${R.steps.map(s => `<li><i>${h(s[1])}.</i> ${h(s[2])}</li>`).join('')}</ul>` : '<p class="bk-na">Nothing flagged yet. More answers will give a clearer picture.</p>'}</div>
      <details class="bk-run"><summary>How to run this lesson</summary><div style="overflow-x:auto"><table class="st-table"><thead><tr>${b.run.head.map(c => `<th>${h(c)}</th>`).join('')}</tr></thead><tbody>${b.run.rows.map(r => `<tr>${r.map(c => `<td>${h(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        ${b.run.say ? `<p><b>Modelling for a child with low confidence</b></p><ul>${b.run.say.map(r => `<li>${h(r[0])}: ${h(r[1])}</li>`).join('')}</ul>` : ''}</details>
      ${praiseBtn(code, b)}<p class="hint">The traffic light and next steps are worked out from the answers on this device only, as a starting point for your own judgement. Nothing here is shown to the child.</p></div>`;
  }

  /* ---------- pages made of parts: Watch me, together, my turn (the shape a teacher-made booklet uses most) ---------- */
  function aidHTML(a){
    if(!a) return '';
    if(a.type === 'frame'){ const n = Math.max(0, Math.min(10, Number(a.n) || 0)); let g = '';
      for(let i = 0; i < 10; i++){ const x = 6 + (i % 5) * 44, y = 6 + Math.floor(i / 5) * 44; g += `<rect x="${x}" y="${y}" width="44" height="44" fill="#fff" stroke="#2B1A12" stroke-width="2.5"/>${i < n ? `<circle cx="${x + 22}" cy="${y + 22}" r="15" fill="#E8432D" stroke="#2B1A12" stroke-width="2"/>` : ''}`; }
      return `<svg class="bk-aid frame" viewBox="0 0 232 100" role="img" aria-label="A ten frame with ${n} dots">${g}</svg>`; }
    if(a.type === 'line'){ const f = Number(a.from) || 0, t = Math.max(f + 1, Math.min(f + 30, Number(a.to) || 10)), n = t - f, w = 640, x = v => 20 + (v - f) * (w - 40) / n; let g = `<line x1="14" y1="54" x2="${w - 14}" y2="54" stroke="#2B1A12" stroke-width="3"/>`;
      for(let v = f; v <= t; v++) g += `<line x1="${x(v)}" y1="46" x2="${x(v)}" y2="62" stroke="#2B1A12" stroke-width="2.5"/><text x="${x(v)}" y="82" text-anchor="middle" font-size="${n > 16 ? 15 : 18}" fill="#2B1A12">${v}</text>`;
      const hop = Number(a.hop) || 0, at = Number(a.at);
      for(let k = 0; k < Math.abs(hop) && !isNaN(at); k++){ const v0 = at + Math.sign(hop) * k, v1 = v0 + Math.sign(hop); if(v0 < f || v0 > t || v1 < f || v1 > t) break; g += `<path d="M${x(v0)},44 Q${(x(v0) + x(v1)) / 2},8 ${x(v1)},44" fill="none" stroke="#E8432D" stroke-width="3"/>`; }
      if(!isNaN(at) && at >= f && at <= t) g += `<circle cx="${x(at)}" cy="54" r="8" fill="#FFD483" stroke="#2B1A12" stroke-width="2.5"/>`;
      return `<svg class="bk-aid line" viewBox="0 0 ${w} 92" role="img" aria-label="A number line from ${f} to ${t}">${g}</svg>`; }
    if(a.type === 'pw'){ const c = (cx, cy, v) => `<circle cx="${cx}" cy="${cy}" r="30" fill="#fff" stroke="#2F5458" stroke-width="3.5"/><text x="${cx}" y="${cy + 8}" text-anchor="middle" font-size="24" font-weight="700" fill="#2B1A12">${h(v)}</text>`;
      return `<svg class="bk-aid pw" viewBox="0 0 220 170" role="img" aria-label="A part-whole picture: the whole is ${h(a.w)}, the parts are ${h(a.a)} and ${h(a.b)}"><line x1="110" y1="40" x2="52" y2="128" stroke="#2F5458" stroke-width="3.5"/><line x1="110" y1="40" x2="168" y2="128" stroke="#2F5458" stroke-width="3.5"/>${c(110, 38, a.w)}${c(52, 130, a.a)}${c(168, 130, a.b)}</svg>`; }
    return '';
  }
  const isSum = q => /^[\d.,]+ [+−×÷] [\d.,]+$/.test(q);
  function stepsHTML(p, i){
    let n = 0; const tone = hd => hd === W ? 'w' : hd === G ? 'g' : hd === M ? 'm' : '';
    return (p.parts || []).map(pt => `<div class="bk-card bk-part bk-seg ${tone(pt.h)}">${pt.h ? `<h3>${h(pt.h)}</h3>` : ''}${pt.say ? sayBtn(pt.say) + `<p class="bk-say">${h(pt.say)}</p>` : ''}${aidHTML(pt.aid)}
      ${pt.seq ? `<div class="bk-seq">${pt.seq.map(x => typeof x === 'string' && x[0] === '_' ? box('p' + i + '.' + (n++), 'A missing number').replace('class="bk-in ', 'class="bk-in gap ') : `<span>${h(x)}</span>`).join('')}</div>` : ''}
      ${(pt.items || []).map(q => itemHTML(q, 'p' + i + '.' + (n++))).join('')}</div>`).join('');
  }

  /* ---------- marking: done when the booklet is handed in or opened by the teacher, never in front of the child ---------- */
  const strandOf = q => q.op && OPS[q.op] ? OPS[q.op].n : (m => m ? { '+':'Adding', '−':'Subtracting', '×':'Multiplying', '÷':'Dividing' }[m[1]] : '')(/^[\d.,]+ ([+−×÷]) [\d.,]+$/.exec(q.q || ''));
  const norm = v => String(v == null ? '' : v).toLowerCase().replace(/[\s,]+/g, ' ').trim();
  const same = (v, a) => [].concat(a).some(x => num(x) != null && num(v) != null ? Math.abs(num(v) - num(x)) < 1e-9 : norm(v) === norm(x));
  function markItems(b, A){
    const out = [], sub = [].concat(b.sub || '')[0] || '';
    b.pages.forEach((p, i) => { const add = (k, label, a, s) => out.push({ i, k, label, a, s:s || '', v:A[k] == null ? '' : String(A[k]) });
      if(p.kind === 'quick') p.items.forEach(q => add('q.' + q.id, q.q, q.a, q.s || strandOf(q)));
      else if(p.kind === 'model') add('m.' + p.op, p.you, p.a, OPS[p.op].n);
      else if(p.kind === 'hinge') p.items.forEach(q => add('h.' + (q.id || q.op), q.q, q.ok, q.s || strandOf(q)));
      else if(p.kind === 'levels'){ const L = A.lv; if(L && p.lv[L]) p.lv[L].forEach((q, n) => add('lv.' + L + '.' + n, q[0], q[1], strandOf({ q:q[0] }))); }
      else if(p.kind === 'asn') p.items.forEach((q, n) => add('asn.' + n, q.q, q.a, 'Reasoning'));
      else if(p.kind === 'read'){ const L = A['r' + i + '.lv']; if(L && p.lv && p.lv[L]) p.lv[L].forEach((q, n) => { if(q.a != null) add('r' + i + '.' + L + '.' + n, q.q, q.a, q.s || p.s || 'Reading'); }); }
      else if(p.kind === 'label') p.pins.forEach((pn, n) => add('l' + i + '.' + n, 'Label ' + (n + 1), pn.a, p.s || 'Labelling'));
      else if(p.kind === 'sort') p.items.forEach((it, n) => { if(it.a != null) add('o' + i + '.' + n, it.t, it.a, p.s || 'Sorting'); });
      else if(p.kind === 'steps'){ let n = 0; (p.parts || []).forEach(pt => { (pt.seq || []).forEach(x => { if(typeof x === 'string' && x[0] === '_') add('p' + i + '.' + (n++), 'gap', x.slice(1), pt.s || p.s); });
        (pt.items || []).forEach(q => { const k = 'p' + i + '.' + (n++); if(q.a != null) add(k, q.q, q.a, q.s || pt.s || p.s || strandOf(q)); }); }); } });
    return out.map(it => Object.assign(it, { s:it.s || sub, ok:it.v === '' ? null : same(it.v, it.a) }));
  }
  /* what a child wrote that only a person can read (open questions and choices with no right answer) */
  function openItems(b, A){
    const out = []; b.pages.forEach((p, i) => {
      if(p.kind === 'sort') p.items.forEach((it, n) => { const v = A['o' + i + '.' + n]; if(it.a == null && v) out.push({ i, label:it.t, v:String(v) }); });
      if(p.kind === 'draw'){ (arr(p.canvases).length ? p.canvases : ['My drawing']).forEach((c, n) => { const v = A['d' + i + '.c' + n]; if(v) out.push({ i, label:'Drawing: ' + c, v:'', img:v }); });
        const L = A['d' + i + '.lv'], v = L && p.lv && p.lv[L]; if(v){ out.push({ i, label:p.t + ': chose', v:L }); const base = 'd' + i + '.' + L; let g = 0;
          arr(v.frame).forEach(line => { let any = false; const t = line.replace(/_{3,}/g, () => { const x = A[base + '.g' + (g++)]; if(x) any = true; return x ? '[' + x + ']' : '___'; }); if(any) out.push({ i, label:'Gap-fill', v:t }); });
          if(A[base + '.text']) out.push({ i, label:v.task, v:String(A[base + '.text']) }); } }
      if(arr(p.sc).length && p.kind !== 'write'){ const t = p.sc.filter((x, n) => A['c' + i + '.' + n] === '1'); if(t.length) out.push({ i, label:'Ticked for themselves (' + p.t + ')', v:t.join(' · ') }); }
      if(p.kind === 'steps'){ let n = 0; (p.parts || []).forEach(pt => { (pt.seq || []).forEach(x => { if(typeof x === 'string' && x[0] === '_') n++; });
        (pt.items || []).forEach(q => { const k = 'p' + i + '.' + (n++); if(q.a == null && A[k]) out.push({ i, label:q.q, v:String(A[k]) }); }); }); }
      else if(p.kind === 'read'){ const L = A['r' + i + '.lv']; if(L && p.lv && p.lv[L]){ out.push({ i, label:p.t + ': chose the questions', v:L }); p.lv[L].forEach((q, n) => { const k = 'r' + i + '.' + L + '.' + n; if(q.a == null && A[k]) out.push({ i, label:q.q, v:String(A[k]) }); }); } }
      else if(p.kind === 'sounds'){ const all = [].concat(...(p.groups || []).map(g => g[1])), D = String(A['s' + i] || '').split(',').filter(x => x !== '').map(Number); if(D.length) out.push({ i, label:p.t, v:D.length + ' of ' + all.length + ' said' + (D.length < all.length ? '. Not yet: ' + all.filter((x, n) => !D.includes(n)).join(', ') : '') }); }
      else if(p.kind === 'rank'){ const R = String(A['k' + i] || '').split(',').filter(x => x !== '').map(Number); if(R.length) out.push({ i, label:p.t + ' (least to most enjoyable)', v:R.map(n => (p.items[n] || [])[0]).join(' → ') }); }
      else if(p.kind === 'write'){ const t = A['w' + i + '.text']; if(t) out.push({ i, label:p.t, v:String(t) }); (p.boxes || []).forEach((bx, n) => { const v = A['w' + i + '.b' + n]; if(v) out.push({ i, label:bx, v:String(v) }); }); const ticks = (p.sc || []).filter((x, n) => A['w' + i + '.sc' + n] === '1'); if(ticks.length) out.push({ i, label:'Ticked for themselves', v:ticks.join(' · ') }); }
      else if((p.kind === 'conf' || p.kind === 'exit') && !b.afl){ const v = confRows(p, b).filter(r => A[r.k]).map(r => r.n + ' ' + A[r.k] + ' of 5'); if(v.length) out.push({ i, label:p.kind === 'conf' ? 'Confidence before' : 'Confidence after', v:v.join(' · ') });
        if(p.kind === 'exit'){ if(A['x.can']) out.push({ i, label:'One thing I can do now', v:String(A['x.can']) }); if(A['x.help']) out.push({ i, label:'One thing I’d like help with', v:String(A['x.help']) }); } } });
    return out;
  }
  function mark(b, A){
    const items = markItems(b, A), strands = {}, pages = {};
    items.forEach(it => { const S1 = strands[it.s] = strands[it.s] || { got:0, tried:0, of:0 }, P = pages[it.i] = pages[it.i] || { got:0, tried:0, of:0 };
      [S1, P].forEach(x => { x.of++; if(it.ok != null) x.tried++; if(it.ok) x.got++; }); });
    return { items, strands, pages, of:items.length, tried:items.filter(x => x.ok != null).length, got:items.filter(x => x.ok).length };
  }
  const BANDS = { G:'Secure', A:'Developing', R:'Needs support' }, THIN = 6;
  const band = x => x.tried < 2 ? '' : x.got / x.tried >= .8 ? 'G' : x.got / x.tried >= .5 ? 'A' : 'R';
  const when = t => new Date(t).toLocaleDateString('en-GB', { day:'numeric', month:'short' });
  function marksLine(b, d){ const m = mark(b, d.a); return `<p class="bk-marks"><b>Marks: ${m.got} of ${m.tried} answered</b> (${m.of} questions are marked by the app) · ${d.a.done ? 'handed in ' + h(when(d.a.done)) : 'not handed in yet'}</p>`; }
  function marksHTML(code, b, d){
    const m = mark(b, d.a), open = openItems(b, d.a);
    return `<div class="bk-afl" data-bkafl="${h(b.id)}"><h3>${ic('books', '📚')} ${h(b.t)} <small>${h(code)}${d.t ? ' · last opened ' + h(when(d.t)) + ' · reached page ' + Math.min(b.pages.length, (d.p || 0) + 1) + ' of ' + b.pages.length : ' · not opened yet'}</small></h3>
      ${marksLine(b, d)}
      <div style="overflow-x:auto"><table class="st-table bk-atable"><thead><tr><th>Page</th><th>Marks</th><th>Answers (the child’s answer, then the right one where it differs)</th></tr></thead><tbody>
      ${b.pages.map((p, i) => { const P = m.pages[i], its = m.items.filter(x => x.i === i); return P ? `<tr><td>${i + 1}. ${h(p.t)}</td><td>${P.got} of ${P.tried}${P.tried < P.of ? ' <small>(' + (P.of - P.tried) + ' left)</small>' : ''}</td><td>${its.filter(x => x.ok != null).map(x => `<span class="bk-ans">${x.label === 'gap' ? '' : h(x.label) + ': '}<b>${h(x.v)}</b> ${x.ok ? '<b class="bk-yes">✓</b>' : '<b class="bk-no">✗</b> <small>(' + h([].concat(x.a).join(' or ')) + ')</small>'}</span>`).join(' ') || '<span class="bk-na">–</span>'}</td></tr>` : ''; }).join('')}</tbody></table></div>
      ${open.length ? `<div class="bk-next"><b>In the child’s own words and choices</b> (for you to read)<ul>${open.map(o => `<li>${h(o.label)} ${o.img ? `<img class="bk-dimg" src="${h(o.img)}" alt="${h(o.label)}">` : `<b>${h(o.v)}</b>`}</li>`).join('')}</ul></div>` : ''}
      ${b.run ? `<details class="bk-run"><summary>How to run this lesson</summary><div style="overflow-x:auto"><table class="st-table"><thead><tr>${b.run.head.map(c => `<th>${h(c)}</th>`).join('')}</tr></thead><tbody>${b.run.rows.map(r => `<tr>${r.map(c => `<td>${h(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>` : ''}${unitHTML(b)}${notesHTML(b)}${praiseBtn(code, b)}
      <p class="hint">Marks are worked out on this device from the answers kept in this viewer. Writing and open answers are never marked by the app.</p></div>`;
  }
  /* an assessment profile for one Fab code: every booklet on this device, strand by strand, with a draft next step */
  const NEXTFOR = { Adding:'maths-flightpath-addition-subtraction', Subtracting:'maths-flightpath-addition-subtraction', Multiplying:'maths-flightpath-multiplication-division', Dividing:'maths-flightpath-multiplication-division',
    Counting:'maths-flightpath-place-value', 'Number bonds to 10':'maths-flightpath-addition-subtraction', 'Counting on':'maths-flightpath-addition-subtraction', 'Counting back':'maths-flightpath-addition-subtraction', 'Part-whole':'maths-flightpath-addition-subtraction', 'Counting up':'maths-flightpath-addition-subtraction' };

  /* ---------- 1 Dec (Patrick): the app quietly notices patterns in a child's own writing ----------
     "if a child makes consistent spelling errors of belive instead of believe or if they cannot punctuate a fronted adverbial, this
     would begin to create an assessment profile and better support the school and family by providing forensic information."
     Read from every typed answer in every lesson on this device. Teacher only; never shown to the child. Each pattern keeps its
     examples, so the teacher can judge it: these are signs for a teacher's check, not marks. */
  const MISS = { belive:'believe', beleive:'believe', recieve:'receive', becuase:'because', becase:'because', becos:'because', beacuse:'because', bcause:'because', wich:'which', whitch:'which', freind:'friend', frend:'friend',
    thier:'their', untill:'until', definately:'definitely', definatly:'definitely', alot:'a lot', peice:'piece', wierd:'weird', goverment:'government', seperate:'separate', seperately:'separately', tommorow:'tomorrow', tomorow:'tomorrow',
    begining:'beginning', suprise:'surprise', surprize:'surprise', intresting:'interesting', diffrent:'different', diferent:'different', libary:'library', probly:'probably', probaly:'probably', realy:'really', sudenly:'suddenly', suddenley:'suddenly',
    finaly:'finally', beautifull:'beautiful', beutiful:'beautiful', butiful:'beautiful', carefull:'careful', wen:'when', wos:'was', woz:'was', sed:'said', siad:'said', thay:'they', whent:'went', becaus:'because', wer:'were', wher:'where',
    peple:'people', poeple:'people', pepole:'people', coud:'could', woud:'would', shoud:'should', favorite:'favourite', favrite:'favourite', fevourite:'favourite', grammer:'grammar', calender:'calendar', caugth:'caught',
    hight:'height', heigth:'height', imediately:'immediately', immediatly:'immediately', neccessary:'necessary', necesary:'necessary', occured:'occurred', embarass:'embarrass', enviroment:'environment', rythm:'rhythm',
    stomache:'stomach', vegtable:'vegetable', choclate:'chocolate', chocolat:'chocolate', diffrently:'differently', actualy:'actually', usualy:'usually', specialy:'especially', thru:'through',
    brokan:'broken', climed:'climbed', wached:'watched', stoped:'stopped', runing:'running', swiming:'swimming', hopeing:'hoping', makeing:'making', moveing:'moving', happend:'happened', tryed:'tried', cryed:'cried', babys:'babies' };
  const STATUTORY = ('accident accidentally actual actually address answer appear arrive believe bicycle breath breathe build busy business calendar caught centre century certain circle complete consider continue decide describe different difficult disappear early earth eight eighth enough exercise experience experiment extreme famous favourite february forward forwards fruit grammar group guard guide heard heart height history imagine increase important interest island knowledge learn length library material medicine mention minute natural naughty notice occasion occasionally often opposite ordinary particular peculiar perhaps popular position possess possession possible potatoes pressure probably promise purpose quarter question recent regular reign remember sentence separate special straight strange strength suppose surprise therefore though although thought through various weight woman women '
    + 'accommodate accompany according achieve aggressive amateur ancient apparent appreciate attached available average awkward bargain bruise category cemetery committee communicate community competition conscience conscious controversy convenience correspond criticise curiosity definite desperate determined develop dictionary disastrous embarrass environment equipment especially exaggerate excellent existence explanation familiar foreign forty frequently government guarantee harass hindrance identity immediate immediately individual interfere interrupt language leisure lightning marvellous mischievous muscle necessary neighbour nuisance occupy occur opportunity parliament persuade physical prejudice privilege profession programme pronunciation queue recognise recommend relevant restaurant rhyme rhythm sacrifice secretary shoulder signature sincere sincerely soldier stomach sufficient suggest symbol system temperature thorough twelfth variety vegetable vehicle yacht '
    + 'because friend people beautiful really until suddenly finally tomorrow interesting usually different everybody something').split(' ').filter(Boolean);
  const STAT = new Set(STATUTORY);
  const OPEN_SUB = new Set('after before when while as although though if since until once during in on at under over through without across behind beneath inside outside near later soon meanwhile eventually afterwards earlier yesterday tomorrow outside lastly next first'.split(' '));
  const lev = (a, b) => { if(Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({ length:b.length + 1 }, (x, i) => i); for(let i = 1; i <= a.length; i++){ let pr = d[0]; d[0] = i; for(let j = 1; j <= b.length; j++){ const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, pr + (a[i - 1] === b[j - 1] ? 0 : 1)); pr = t; } } return d[b.length]; };
  function textsOf(code){
    const out = []; known(code).forEach(x => { const A = x.d.a || {}; Object.keys(A).forEach(k => { const v = A[k]; if(typeof v !== 'string' || /^data:/.test(v) || v.length < 3 || !/[a-z]/i.test(v)) return;
      if(/\.lv$|^c\d+\./.test(k)) return; out.push({ t:v, from:x.b.short || x.b.t, at:Number(x.d.t) || 0 }); }); });
    return out;
  }
  function signs(code){
    const T = textsOf(code), sp = {}, pu = {}; let words = 0, pieces = 0;
    const addP = (k, what, ex, from) => { const r = pu[k] = pu[k] || { what, n:0, ex:[] }; r.n++; if(r.ex.length < 3) r.ex.push({ t:ex.slice(0, 120), from }); };
    T.forEach(({ t, from, at }) => {
      const W = t.match(/[A-Za-z’']+/g) || []; words += W.length; if(W.length >= 4) pieces++;
      W.forEach(w0 => { const w = w0.toLowerCase().replace(/[’']/g, ''); if(w.length < 3) return; let right = MISS[w];
        if(!right && w.length >= 7 && !STAT.has(w) && !/(ed|ing|s|ly|er|est)$/.test(w)){ const t2 = STATUTORY.find(z => z[0] === w[0] && lev(w, z) <= (z.length >= 10 ? 2 : 1)); if(t2) right = t2; }
        /* the same with an ending: apeared → appeared, belived → believed (but not centred, which is centre + d) */
        if(!right){ const m = /^(.{4,}?)(ed|ing|s|ly)$/.exec(w); const mm = m && (MISS[m[1]] || MISS[m[1] + 'e']); if(mm && /^[a-z]+$/.test(mm)) right = mm + (m[2] === 'ed' ? (/e$/.test(mm) ? 'd' : 'ed') : m[2] === 'ing' ? '' : m[2]); if(mm && m[2] === 'ing') right = (/e$/.test(mm) ? mm.slice(0, -1) : mm) + 'ing';
          if(!right && m && m[1].length >= 5 && !STAT.has(m[1]) && !STAT.has(w)){ const t3 = STATUTORY.find(z => z[0] === w[0] && w.indexOf(z) !== 0 && z.indexOf(m[1]) !== 0 && lev(m[1], z) === 1); if(t3) right = t3 + (m[2] === 'ed' ? (/e$/.test(t3) ? 'd' : 'ed') : m[2] === 'ing' ? '' : m[2]); if(t3 && m[2] === 'ing') right = (/e$/.test(t3) ? t3.slice(0, -1) : t3) + 'ing'; } }
        if(right){ const r = sp[right] = sp[right] || { right, wrote:{}, n:0, from:new Set(), first:Infinity }; r.n++; r.wrote[w] = (r.wrote[w] || 0) + 1; r.from.add(from); r.first = Math.min(r.first, at || 0); } });
      if(W.length < 4) return;
      /* sentences: capitals, I, fronted adverbials with no comma */
      const S = t.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(x => (x.match(/[A-Za-z]+/g) || []).length >= 3);
      S.forEach(x => { const first = (x.match(/[A-Za-z’']+/) || [''])[0], fw = first.toLowerCase();
        if(/^[a-z]/.test(x)) addP('cap', 'A sentence starts without a capital letter', x, from);
        if(/(^|\s)i(\s|’|'|$)/.test(x)) addP('i', 'Writes “i” for “I”', x, from);
        const nW = (x.match(/[A-Za-z’']+/g) || []).length, head = x.split(/\s+/).slice(0, 9).join(' ');
        if(nW >= 6 && !/\?$/.test(x) && (OPEN_SUB.has(fw) || (/ly$/.test(fw) && fw.length >= 6 && fw !== 'only' && fw !== 'family')) && head.indexOf(',') < 0) addP('fa', 'A fronted adverbial with no comma after it', x, from); });
      if(W.length >= 25 && !/[.!?]/.test(t)) addP('stop', 'A long piece with no full stops', t, from);
    });
    /* 5. grammar slips that are reliable to spot */
    T.forEach(({ t, from }) => { const L = t.replace(/\s+/g, ' ');
      (L.match(/[^.!?]*\b(could|should|would|must|might) of\b[^.!?]*/gi) || []).forEach(x => addP('of', 'Writes “could of” for “could have”', x.trim(), from));
      (L.match(/[^.!?]*\btheir (is|are|was|were)\b[^.!?]*/gi) || []).forEach(x => addP('their', 'Writes “their is” for “there is”', x.trim(), from));
      (L.match(/[^.!?]*\bthere (own|house|home|mum|dad|friends?|teacher|family|toys?)\b[^.!?]*/gi) || []).forEach(x => addP('there', 'Writes “there” for “their” (belonging)', x.trim(), from)); });
    /* 4. maths: wrong answers that match a known slip in a written method */
    const ma = {}, addM = (k, what, q, v, a, from) => { const r = ma[k] = ma[k] || { k, what, n:0, ex:[] }; r.n++; if(r.ex.length < 3) r.ex.push({ t:q + ' = ' + v + ' (not ' + a + ')', from }); };
    known(code).forEach(x => { const from = x.b.short || x.b.t; mark(x.b, x.d.a).items.forEach(it => { if(it.ok !== false) return;
      const m = /^([\d,]+) ([+−×÷]) ([\d,]+)$/.exec(String(it.label || '').trim()), v = Number(String(it.v).replace(/[,\s]/g, '')), a = Number(String(it.a).replace(/[,\s]/g, '')); if(!m || !isFinite(v) || !isFinite(a)) return;
      const A = m[1].replace(/,/g, ''), B = m[3].replace(/,/g, ''), op = m[2], q = m[1] + ' ' + op + ' ' + m[3], w = Math.max(A.length, B.length), pa = A.padStart(w, '0'), pb = B.padStart(w, '0');
      const digits = f => Number([...pa].map((d, i) => f(Number(d), Number(pb[i]))).join(''));
      if(op === '−' && v === digits((x0, y0) => Math.abs(x0 - y0))) addM('ms', 'Subtraction: takes the smaller digit from the larger instead of exchanging', q, it.v, it.a, from);
      else if(op === '+' && v === digits((x0, y0) => (x0 + y0) % 10)) addM('mc', 'Addition: forgets to carry into the next column', q, it.v, it.a, from);
      else if(op === '×' && B.length === 2 && v === Number(A) * Number(B[1]) + Number(A) * Number(B[0])) addM('mz', 'Long multiplication: forgets the place-holder zero', q, it.v, it.a, from);
      else if(/0/.test(String(a)) && v === Number(String(a).replace(/0/g, '')) && v !== a) addM('m0', 'Leaves a zero out of the answer', q, it.v, it.a, from);
      else if(a && [10, 100, 1000].some(t => v === a * t || v * t === a)) addM('mp', 'Answer out by a power of ten (place value)', q, it.v, it.a, from);
      else if(String(v).length === String(a).length && String(v).split('').sort().join('') === String(a).split('').sort().join('')) addM('mr', 'The right digits in the wrong order', q, it.v, it.a, from); }); });
    const maths = Object.keys(ma).map(k => ma[k]).sort((x0, y0) => y0.n - x0.n);
    /* written right later on: the slip may be closing (a sign, not proof) */
    const rightLater = k => T.filter(x => x.at > sp[k].first).reduce((n, x) => n + ((x.t.toLowerCase().match(new RegExp('\\b' + k.replace(/[^a-z ]/g, '') + '\\b', 'g')) || []).length), 0);
    const spelling = Object.keys(sp).map(k => ({ right:k, n:sp[k].n, wrote:Object.keys(sp[k].wrote), from:[...sp[k].from], later:rightLater(k) })).sort((a, b) => b.n - a.n);
    const punct = Object.keys(pu).map(k => Object.assign({ k }, pu[k])).sort((a, b) => b.n - a.n);
    return { code, words, pieces, spelling, punct, maths, thin:words < 80 };
  }
  /* 2 Dec: practice for the gaps (Patrick: flightpaths and practice close gaps). Look, say, cover, write, check, with the letters
     the child found tricky taken out. Kept in the teacher's library like any lesson made with Claude, then set with Set a task. */
  function clueOf(right, wrote){ let a = 0, z = 0; while(a < right.length && right[a] === wrote[a]) a++; while(z < right.length - a && right[right.length - 1 - z] === wrote[wrote.length - 1 - z]) z++;
    if(a + z >= right.length) { a = Math.max(1, Math.floor(right.length / 2) - 1); z = right.length - a - 2; }
    return right.slice(0, a) + ' ' + '_ '.repeat(right.length - a - z).trim() + ' ' + right.slice(right.length - z); }
  function spellingLesson(code){
    const g = signs(code), W = g.spelling.filter(x => /^[a-z]+$/.test(x.right)).slice(0, 8); if(!W.length) return { ok:false, errors:['There are no spellings to practise yet.'] };
    const items = W.map(x => ({ q:'Write the word: ' + clueOf(x.right, x.wrote[0]).replace(/\s+/g, ' '), a:x.right }));
    return add({ t:'My spellings (' + code + ')', unit:'Spelling practice', sub:'English', st:['ks1', 'lks2', 'uks2'], time:'About 10 minutes',
      about:'Practice made from the spellings this child found tricky in their own writing. Look, say, cover, write, check.',
      notes:['Made by the app from the writing profile. Check the words before you set it.'],
      pages:[
        { kind:'text', t:'My spellings', strap:'Look, say, cover, write, check.', watch:'Watch me. I look at the word, say it, cover it, write it, then check it letter by letter.', together:'Let’s do the first one together: say it slowly and clap the parts.',
          body:['These are your words to practise: ' + W.map(x => x.right).join(', ') + '.', 'Look at each word. Say it out loud. Cover it. Write it. Then check it.'], sc:['I said each word out loud', 'I checked each letter'] },
        { kind:'steps', t:'Write the words', strap:'Fill in the missing letters to write each word.', s:'Spelling', parts:[{ h:'My turn', items }], fin:'If you finish: use two of your words in a sentence.' }
      ] });
  }
  /* a short note for the school and family, in plain words: the teacher reads and edits it before sending */
  function signsNote(sg){
    const L = [];
    if(sg.spelling.length) L.push('Spelling to practise: ' + sg.spelling.slice(0, 8).map(x => x.right + (x.n > 1 ? ' (seen ' + x.n + ' times)' : '')).join(', ') + '.');
    sg.punct.slice(0, 4).forEach(x => L.push(x.what + (x.n > 1 ? ' (seen ' + x.n + ' times)' : '') + '.'));
    (sg.maths || []).slice(0, 4).forEach(x => L.push(x.what + (x.n > 1 ? ' (seen ' + x.n + ' times)' : '') + '.'));
    return L.length ? 'From the work in BMF’s Virtual School so far (' + sg.words + ' words of writing, and the maths answered):\n' + L.map(x => '• ' + x).join('\n') + '\nThese are things to practise next, noticed in the child’s own work.' : '';
  }
  function profile(code){
    const rows = {}, books = [];
    known(code).forEach(x => { const m = mark(x.b, x.d.a), sub = [].concat(x.b.sub || '')[0] || 'Other';
      books.push({ id:x.b.id, t:x.b.short || x.b.t, got:m.got, tried:m.tried, of:m.of, done:x.d.a.done || 0, last:x.d.t });
      Object.keys(m.strands).forEach(s => { const key = sub + '|' + s, r = rows[key] = rows[key] || { sub, s, got:0, tried:0, of:0, from:[], harder:'' }; const v = m.strands[s];
        r.got += v.got; r.tried += v.tried; r.of += v.of; if(v.tried) r.from.push(x.b.short || x.b.t); if(x.b.harder && byId(x.b.harder)) r.harder = x.b.harder; }); });
    const fpName = id => { try{ const pk = window.FabBurrow.packById(id); return pk && pk.title ? pk.title : ''; }catch(e){ return ''; } };
    const list = Object.keys(rows).map(k => { const r = rows[k], bd = band(r), fp = NEXTFOR[r.s] || '', nm = fp ? (fpName(fp) || 'the flightpath') : '', next = [];
      if(bd === 'R'){ if(fp) next.push({ k:'p:' + fp, l:'Support: ' + nm + ', from an earlier step' }); if(/^(Adding|Subtracting)$/.test(r.s)) next.push({ k:'b:L:number-toolkit', l:'Support: My Number Toolkit' }); }
      else if(bd === 'A'){ if(fp) next.push({ k:'p:' + fp, l:'Practice: ' + nm }); }
      else if(bd === 'G'){ if(r.harder) next.push({ k:'b:L:' + r.harder, l:'Challenge: ' + byId(r.harder).short }); else if(fp) next.push({ k:'p:' + fp, l:'Challenge: ' + nm + ', from a later step' }); }
      /* a band from a handful of answers is a first impression, not a judgement (stress test, 28 Nov: "a label from four questions is a guess") */
      const thin = !!bd && r.tried < THIN;
      return Object.assign(r, { band:bd, thin, bandName:bd ? (thin ? 'Early signs: ' + BANDS[bd].toLowerCase() : BANDS[bd]) : 'Not enough yet', next }); });
    /* the same next step is offered once per child, on the first strand that calls for it */
    const seen = new Set(); list.forEach(r => { const n0 = r.next.length; r.next = r.next.filter(n => !seen.has(n.k) && seen.add(n.k)); r.above = n0 > 0 && !r.next.length; });
    return { code, rows:list, books };
  }

  /* ---------- booklets made by teachers with Claude: checked here before they are kept ---------- */
  const IMPORT_KINDS = ['conf', 'exit', 'quick', 'hinge', 'levels', 'asn', 'steps', 'text', 'read', 'write', 'rank', 'label', 'sort', 'draw'];
  const calc = q => { const m = /^([\d.,]+) ([+−×÷]) ([\d.,]+)$/.exec(String(q || '')); if(!m) return null; const a = Number(m[1].replace(/,/g, '')), b = Number(m[3].replace(/,/g, '')); return Math.round((m[2] === '+' ? a + b : m[2] === '−' ? a - b : m[2] === '×' ? a * b : a / b) * 1000) / 1000; };
  function check(d){
    const E = [], str = (v, n) => typeof v === 'string' && v.trim().length > 0 && v.length <= n, arr = v => Array.isArray(v) ? v : [];
    if(!d || typeof d !== 'object' || Array.isArray(d)) return { ok:false, errors:['This is not a lesson file. It should start with { and have a title and pages.'] };
    if(!str(d.t, 80)) E.push('The lesson needs a title ("t"), up to 80 letters.');
    if(!Array.isArray(d.pages) || !d.pages.length || d.pages.length > 24) E.push('The lesson needs between 1 and 24 pages.');
    let big = 0; try{ big = JSON.stringify(d).length; }catch(e){ big = 1e9; } if(big > 40000) E.push('The lesson is too big to keep. Split it into two shorter lessons.');
    const sum = (q, a, where) => { const c = calc(q); if(c != null && num(a) != null && Math.abs(c - num(a)) > 1e-9) E.push(`${where}: “${q}” is ${c}, not ${a}.`); };
    arr(d.pages).forEach((p, i) => { const at = 'Page ' + (i + 1);
      if(!p || typeof p !== 'object'){ E.push(at + ' is empty.'); return; }
      if(!IMPORT_KINDS.includes(p.kind)){ E.push(`${at}: the kind “${String(p.kind).slice(0, 20)}” is not one the app knows. Use ${IMPORT_KINDS.join(', ')}.`); return; }
      if(!str(p.t, 60)) E.push(at + ' needs a title ("t"), up to 60 letters.');
      if(p.kind === 'conf' || p.kind === 'exit'){ p.k = p.kind === 'conf' ? 'c1' : 'c8'; if(p.rows != null){ p.rows = arr(p.rows).filter(x => str(x, 40)).slice(0, 6); if(!p.rows.length) delete p.rows; } }
      if(p.kind === 'quick'){ if(!arr(p.items).length || p.items.length > 12) E.push(at + ' needs 1 to 12 questions.'); arr(p.items).forEach((q, n) => { if(!q || !str(q.q, 60) || num(q.a) == null) E.push(`${at}, question ${n + 1} needs words ("q") and a number answer ("a").`); else { q.id = 'ABCDEFGHIJKL'[n]; q.a = num(q.a); if(q.op && !OPS[q.op]) delete q.op; sum(q.q, q.a, at); } }); }
      if(p.kind === 'hinge'){ if(!arr(p.items).length || p.items.length > 4) E.push(at + ' needs 1 to 4 questions.'); arr(p.items).forEach((q, n) => { const o = arr(q && q.opts).map(String), ok = 'ABCD'.indexOf(q && q.ok);
        if(!q || !str(q.q, 120) || o.length < 2 || o.length > 4 || ok < 0 || ok >= o.length) E.push(`${at}, question ${n + 1} needs words, 2 to 4 options and the right letter ("ok").`); else { q.opts = o; q.id = 'i' + i + 'n' + n; if(q.op && !OPS[q.op]) delete q.op; q.why = o.map((x, k) => k === ok ? 'Correct' : String(arr(q.why)[k] || 'Not yet right').slice(0, 120)); const c = calc(q.q); if(c != null && num(o[ok]) != null && Math.abs(c - num(o[ok])) > 1e-9) E.push(`${at}: “${q.q}” is ${c}, but option ${q.ok} says ${o[ok]}.`); } }); }
      if(p.kind === 'levels'){ const L = p.lv && typeof p.lv === 'object' ? Object.keys(p.lv) : []; if(L.length < 2 || L.length > 3) E.push(at + ' needs two or three levels.'); L.forEach(k => { if(!/^[A-Za-z ]{1,12}$/.test(k) || !arr(p.lv[k]).length || p.lv[k].length > 6) E.push(`${at}: the level “${k}” needs a short name and 1 to 6 questions.`); arr(p.lv[k]).forEach(q => { if(!Array.isArray(q) || !str(q[0], 60) || num(q[1]) == null) E.push(`${at}, level ${k}: each question is ["words", number].`); else { q[1] = num(q[1]); sum(q[0], q[1], at); } }); }); }
      if(p.kind === 'asn'){ if(!arr(p.items).length || p.items.length > 6) E.push(at + ' needs 1 to 6 statements.'); arr(p.items).forEach((q, n) => { if(!q || !str(q.q, 140) || !['always', 'sometimes', 'never'].includes(q.a)) E.push(`${at}, statement ${n + 1} needs words and an answer: always, sometimes or never.`); }); }
      if(p.kind === 'read'){ if(!arr(p.body).length || p.body.length > (p.poem ? 14 : 10) || !arr(p.body).every(x => str(x, 900))) E.push(at + ' needs 1 to 10 paragraphs to read ("body"), or up to 14 lines for a poem.'); p.words = arr(p.words).filter(w => Array.isArray(w) && str(w[0], 40) && str(w[1], 120)).slice(0, 14); if(p.src != null && !str(p.src, 160)) delete p.src;
        const L = p.lv && typeof p.lv === 'object' && !Array.isArray(p.lv) ? Object.keys(p.lv) : []; if(L.length > 3) E.push(at + ' can have up to three levels of questions.');
        L.forEach(k => { if(!/^[A-Za-z ]{1,16}$/.test(k) || !arr(p.lv[k]).length || p.lv[k].length > 5) E.push(`${at}: the level “${k}” needs a short name and 1 to 5 questions.`);
          arr(p.lv[k]).forEach((q, n) => { if(!q || !str(q.q, 160)){ E.push(`${at}, level ${k}, question ${n + 1} needs words ("q").`); return; }
            if(q.opts != null){ q.opts = arr(q.opts).map(String).slice(0, 4); if(q.opts.length < 2) E.push(`${at}, level ${k}, question ${n + 1}: choices need at least two options.`); else if(q.a != null && !q.opts.includes(String(q.a))) E.push(`${at}, level ${k}, question ${n + 1}: the answer must be one of the options.`); } }); }); }
      if(p.kind === 'rank'){ if(p.timeline != null) p.timeline = !!p.timeline; p.items = arr(p.items).map(x => typeof x === 'string' ? [x, ''] : x).filter(x => Array.isArray(x) && str(x[0], 40)).map(x => [x[0], String(x[1] || '').slice(0, 140)]).slice(0, 8); if(p.items.length < 2) E.push(at + ' needs 2 to 8 things to put in order ("items").'); }
      if(p.fin != null && !str(p.fin, 200)) delete p.fin;
      ['watch', 'together'].forEach(f => { if(p[f] != null && !str(p[f], 400)) E.push(`${at}: “${f}” is too long or empty (up to 400 letters).`); });
      if(p.sc != null){ p.sc = arr(p.sc).filter(x => str(x, 80)).slice(0, 6); if(!p.sc.length) delete p.sc; }
      if(p.pad != null) p.pad = !!p.pad; if(p.padT != null && !str(p.padT, 40)) delete p.padT;
      if(p.kind === 'label'){ p.bank = arr(p.bank).filter(x => str(x, 30)).slice(0, 12); if(p.img != null && !PICS[p.img]) E.push(`${at}: the picture “${String(p.img).slice(0, 20)}” is not one the app draws. Use ${Object.keys(PICS).join(', ')}, or "pic" with an emoji.`);
        if(!arr(p.pins).length || p.pins.length > 10) E.push(at + ' needs 1 to 10 pins.'); arr(p.pins).forEach((pn, n) => { if(!pn || !(Number(pn.x) >= 0 && Number(pn.x) <= 100 && Number(pn.y) >= 0 && Number(pn.y) <= 100)) E.push(`${at}, pin ${n + 1} needs "x" and "y" from 0 to 100.`); else if(!p.bank.includes(pn.a)) E.push(`${at}, pin ${n + 1}: the answer must be a word in the bank.`); }); }
      if(p.kind === 'sort'){ p.bins = arr(p.bins).filter(x => str(x, 20)).slice(0, 4); if(p.bins.length < 2) E.push(at + ' needs 2 to 4 groups ("bins").'); if(!arr(p.items).length || p.items.length > 12) E.push(at + ' needs 1 to 12 cards.');
        arr(p.items).forEach((it, n) => { if(!it || !str(it.t, 40)) E.push(`${at}, card ${n + 1} needs words ("t").`); else if(it.a != null && ![].concat(it.a).every(a => p.bins.includes(a))) E.push(`${at}, card ${n + 1}: the answer must be one of the groups.`); if(it && it.img != null && !PICS[it.img]) delete it.img; });
        if(p.note != null && !str(p.note, 500)) delete p.note; }
      if(p.kind === 'draw'){ p.canvases = arr(p.canvases).filter(x => str(x, 50)).slice(0, 2); const L = p.lv && typeof p.lv === 'object' && !Array.isArray(p.lv) ? Object.keys(p.lv) : [];
        if(L.length > 3) E.push(at + ' can have up to three levels.'); L.forEach(k => { const v = p.lv[k]; if(!/^[A-Za-z ]{1,16}$/.test(k) || !v || !str(v.task, 300)) { E.push(`${at}: the level “${k}” needs a short name and a task.`); return; }
          v.frame = arr(v.frame).filter(x => str(x, 120)).slice(0, 10); v.stems = arr(v.stems).filter(x => str(x, 60)).slice(0, 8); v.bank = arr(v.bank).filter(x => str(x, 30)).slice(0, 16); v.box = !!v.box; });
        if(p.low != null && !str(p.low, 160)) delete p.low; }
      if(p.kind === 'write'){ if(!str(p.task, 400)) E.push(at + ' needs the writing task ("task").'); const list = (f, n, len) => { p[f] = arr(p[f]).filter(x => str(x, len)).slice(0, n); };
        list('model', 4, 600); list('stems', 8, 60); list('bank', 16, 30); list('sc', 6, 80); list('boxes', 3, 30); if(p.low != null && !str(p.low, 160)) delete p.low; }
      if(p.kind === 'text'){ if(!arr(p.body).length || !arr(p.body).every(x => str(x, 900))) E.push(at + ' needs one or more paragraphs ("body").'); p.words = arr(p.words).filter(w => Array.isArray(w) && str(w[0], 40) && str(w[1], 120)).slice(0, 14); }
      if(p.kind === 'steps'){ if(!arr(p.parts).length || p.parts.length > 8) E.push(at + ' needs 1 to 8 parts.'); arr(p.parts).forEach((pt, n) => { const w = `${at}, part ${n + 1}`;
        if(!pt || typeof pt !== 'object'){ E.push(w + ' is empty.'); return; }
        ['h', 'say', 's'].forEach(f => { if(pt[f] != null && !str(pt[f], f === 'say' ? 400 : 40)) E.push(`${w}: “${f}” is too long or empty.`); });
        if(pt.aid != null && !(pt.aid && ['frame', 'line', 'pw'].includes(pt.aid.type))) E.push(w + ': a picture ("aid") is a frame, a line or pw.');
        if(pt.seq != null && !(Array.isArray(pt.seq) && pt.seq.length <= 24 && pt.seq.every(x => typeof x === 'number' || /^_-?[\d.]+$/.test(x)))) E.push(w + ': a sequence is numbers, with "_7" for a gap whose answer is 7.');
        arr(pt.items).forEach((q, k) => { if(!q || !str(q.q, 140)){ E.push(`${w}, question ${k + 1} needs words ("q").`); return; }
          if(q.opts != null){ q.opts = arr(q.opts).map(String).slice(0, 6); if(q.opts.length < 2) E.push(`${w}, question ${k + 1}: choices need at least two options.`); else if(q.a != null && !q.opts.includes(String(q.a))) E.push(`${w}, question ${k + 1}: the answer must be one of the options.`); }
          if(q.a != null && !Array.isArray(q.a)) sum(q.q, q.a, w); });
        if(arr(pt.items).length > 10) E.push(w + ' has more than 10 questions.'); }); } });
    return { ok:!E.length, errors:E.slice(0, 12) };
  }
  const STK = ['eyfs', 'ks1', 'lks2', 'uks2'], SUBS = ['Maths', 'English', 'Phonics', 'Science', 'Topic'];
  function add(d){
    let v; try{ v = JSON.parse(JSON.stringify(d)); }catch(e){ return { ok:false, errors:['This file could not be read.'] }; }
    const c = check(v); if(!c.ok) return c;
    const t = String(v.t).replace(/[<>]/g, '').trim(), id = 't-' + (t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'booklet');
    if(LIB.some(b => b.id === id)) return { ok:false, errors:['A lesson with that name is already built into the app.'] };
    const def = { id, t, short:t.slice(0, 42), sub:SUBS.includes(v.sub) ? v.sub : '', st:(Array.isArray(v.st) ? v.st : []).filter(x => STK.includes(x)), app:true, mine:true, time:String(v.time || '').slice(0, 40), about:String(v.about || 'A lesson made by a BMF teacher.').slice(0, 400), care:String(v.care || '').slice(0, 200), notes:(Array.isArray(v.notes) ? v.notes : []).filter(x => typeof x === 'string').map(x => x.slice(0, 400)).slice(0, 8), pages:v.pages };
    const un = String(v.unit || '').replace(/[<>]/g, '').trim().slice(0, 40); if(un){ def.folder = unitKey(un); def.unitName = un; }
    const L = mine().filter(b => b.id !== id); L.push(def); ls.set(DK, L.slice(-40)); return { ok:true, id, def };
  }
  /* 2 Dec: a whole unit in one file: { "unit": "Castles", "sub": "History", "st": ["ks1"], "lessons": [ {…}, {…} ] } (or a list of lessons).
     Every lesson is checked first; nothing is added unless they all pass. */
  function addUnit(d){
    const list = Array.isArray(d) ? d : d && Array.isArray(d.lessons) ? d.lessons : null;
    if(!list || !list.length) return { ok:false, errors:['A unit file needs "lessons": [ … ] with at least one lesson.'] };
    if(list.length > 12) return { ok:false, errors:['A unit file can hold up to 12 lessons. Split it into two files.'] };
    const base = Array.isArray(d) ? {} : d, E = [], L2 = list.map((x, i) => { const v = Object.assign({}, x); ['unit', 'sub', 'st', 'time'].forEach(k => { if(v[k] == null && base[k] != null) v[k] = base[k]; });
      const c = check(JSON.parse(JSON.stringify(v))); if(!c.ok) c.errors.forEach(e => E.push('Lesson ' + (i + 1) + (v.t ? ' (“' + String(v.t).slice(0, 40) + '”)' : '') + ': ' + e)); return v; });
    if(E.length) return { ok:false, errors:E.slice(0, 12) };
    const R = L2.map(v => add(v)), bad = R.filter(r => !r.ok); if(bad.length) return { ok:false, errors:[].concat(...bad.map(r => r.errors)) };
    return { ok:true, ids:R.map(r => r.id), defs:R.map(r => r.def), unit:R[0].def.unitName || '' };
  }
  function remove(id){ ls.set(DK, mine().filter(b => b.id !== id)); }
  /* put a teacher-made booklet into a unit folder, or take it out (an empty name) */
  function setUnit(id, name){ const un = String(name || '').replace(/[<>]/g, '').trim().slice(0, 40), L = mine(), b = L.find(x => x.id === id); if(!b) return false;
    if(un){ b.folder = unitKey(un); b.unitName = un; } else { delete b.folder; delete b.unitName; } ls.set(DK, L); return true; }
  /* a teacher-made booklet is not on the app's site, so it travels to the child after the # in their link (never sent to any server) */
  const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const dec = s0 => { try{ let x = String(s0).replace(/-/g, '+').replace(/_/g, '/'); while(x.length % 4) x += '='; return JSON.parse(decodeURIComponent(escape(atob(x)))); }catch(e){ return null; } };
  function hashFor(id){ const b = mine().find(x => x.id === id); return b ? '#bk=' + enc({ t:b.t, sub:b.sub, st:b.st, time:b.time, about:b.about, care:b.care, notes:b.notes, pages:b.pages, unit:b.unitName || undefined }) : ''; }
  function fromHash(){ try{ const m = /[#&]bk=([A-Za-z0-9_-]+)/.exec(location.hash || ''); if(!m) return; const d = dec(m[1]); if(d) add(d); history.replaceState(null, '', location.pathname + location.search); }catch(e){} }
  /* what a teacher gives Claude (in the Teaching Studio) to get a booklet file back */
  const BRIEF = `Please write a BMF lesson as a JSON file for the Fab App.

Who it is for: [year group or class], [subject], [the gap or goal]. Describe the group only, never a child.

BMF rules: wellbeing first; short pages a tired child can finish; British English; no timers or scores in the wording; start with early success; every sum checked.

The file is one JSON object:
{ "t": "Title", "unit": "Castles (optional: lessons with the same unit share a folder)", "sub": "Maths | English | Phonics | Science | Topic", "st": ["eyfs" | "ks1" | "lks2" | "uks2"], "time": "About 20 minutes", "about": "One or two sentences for the teacher", "notes": ["How to run it", "What to look for"], "pages": [ ... up to 12 pages ... ] }

Page kinds (each page has "kind", "t" (title) and "strap" (one line for the child)):
- "conf": How confident do you feel? (first page). Give "rows": ["Reading the text", "Finding answers in it"] to say what the child rates (up to 6 lines). "exit": the same again plus two sentences (last page).
- "steps": { "s": "strand name, e.g. Fractions", "parts": [ { "h": "Watch me", "say": "the model, step by step" }, { "h": "Let’s do it together", "say": "...", "items": [ { "q": "6 + 4", "a": 10 } ] }, { "h": "My turn", "items": [ { "q": "7 + 2", "a": 9 }, { "q": "Which is a noun?", "a": "fox", "opts": ["ran", "fox", "quickly"] }, { "q": "Tell me how you know." } ] } ] }
  A part may also have "seq": [20, 17, 14, "_11", "_8"] (a gap is "_answer") or "aid": { "type": "line", "from": 0, "to": 10, "at": 5, "hop": 3 } | { "type": "frame", "n": 7 } | { "type": "pw", "w": 10, "a": 7, "b": "?" }.
  A question with "a" is marked by the app; with no "a" it is for the teacher to read. "a" may be a list of accepted answers.
- "quick": { "items": [ { "q": "46 + 23", "a": 69 } ] } up to 12 quick questions with number answers.
- "hinge": { "items": [ { "q": "358 + 167", "opts": ["415", "525", "425", "625"], "ok": "B", "why": ["No carrying at all", "Correct", "Carried to tens, not hundreds", "Carried too much"] } ] } each wrong option stands for one misconception.
- "levels": { "lv": { "Mild": [["34 + 25", 59]], "Spicy": [["368 + 145", 513]], "Hot": [["2,476 + 1,385", 3861]] } } the child chooses.
- "asn": { "items": [ { "q": "Multiplying makes a number bigger.", "a": "sometimes", "why": "not × 1 or × 0" } ] } always, sometimes or never.
- "read": { "body": ["A short paragraph."], "src": "From … by …", "words": [["bleak", "cold and miserable"]], "lv": { "Find it": [ { "q": "What day is it?", "opts": ["Monday", "Friday"], "a": "Friday" } ], "Think about it": [ { "q": "…", "opts": ["…", "…"], "a": "…" } ], "Dig deeper": [ { "q": "An open question for the teacher to read." } ] } } a text with questions at up to three levels; the child chooses the level. Public-domain texts only.
- "write": { "task": "What to write", "model": ["A model text to read first."], "stems": ["Scrooge is"], "bank": ["mean", "cold"], "sc": ["I checked my capital letters and full stops"], "low": "Tired? One sentence is plenty." } never marked by the app; the teacher reads it.
- "rank": { "items": [["Slate writing", "Copying letters on a slate"], ["Drill", "Strict exercises in rows"]] } the child taps them in order; no right answer. Add "timeline": true when the order is by date (earliest first).
- Any page may have "fin": "If you finish: …" for a child who finishes first. A "write" page may have "boxes": ["Then", "Both", "Now"] instead of one writing box.
- "text": { "body": ["A paragraph to read."], "words": [["bleak", "cold, grey and miserable"]] } for reading; public-domain texts only.
- "label": { "img": "castle", "bank": ["moat", "flag"], "pins": [ { "x": 53, "y": 17, "a": "flag" } ] } a picture with numbered pins (x and y are % across and down); the child taps a number, then its word; marked by the app. Pictures the app draws: castle, rocking-horse, dolls-house, tin-soldier, spinning-top, peg-doll, hoop; or "pic": "🏰".
- "sort": { "bins": ["Rich", "Poor"], "items": [ { "t": "rocking horse", "img": "rocking-horse", "a": "Rich" }, { "t": "spinning top", "a": ["Rich", "Poor"] } ], "note": "A short fact box." } each card goes in a group; with "a" it is marked, without it is for talk.
- "draw": { "canvases": ["Rich child", "Poor child"], "low": "Tired? Draw one.", "lv": { "Mild": { "task": "Draw both homes.", "bank": ["nursery"] }, "Spicy": { "task": "Write two sentences.", "frame": ["A rich child had ___."], "bank": ["servants"] }, "Hot": { "task": "What was the same?", "stems": ["Both children"], "box": true } } } one or two canvases to draw on, then a challenge the child chooses: "frame" lines with ___ gaps, "stems", a "bank" and a writing "box". Not marked.
The lesson shape (any page): "watch": "what you model first", "together": "one shared question", "pad": true (a canvas on the page to model on and try on), "sc": ["I can …"] (success criteria the child ticks). Use these to give every page I do, we do, you do.

For a whole unit, give one file: { "unit": "Castles", "sub": "Topic", "st": ["ks1"], "lessons": [ { lesson 1 }, { lesson 2 } ] }, one lesson per session, in teaching order (up to 12).

Write sums with spaces and these signs: + − × ÷. Give me the JSON only, in a code block, so I can save it as a .json file.`;

  /* ---------- the screen ---------- */
  function build(){
    if(document.getElementById('screen-booklet')) return true;
    const hub = document.getElementById('screen-hub'); if(!hub) return false;
    hub.parentNode.insertAdjacentHTML('beforeend', `<section id="screen-booklet" class="screen" aria-label="Booklet"><div class="screen-top"><button class="btn-back" data-go="screen-hub">← Back</button><h1 class="screen-title">Booklet</h1></div><div id="bookletBody"></div></section>`);
    const st2 = document.createElement('style'); st2.textContent = EXTRA_CSS; document.head.appendChild(st2);
    const st = document.createElement('style'); st.textContent = `
.bk-page{max-width:900px;margin:0 auto;text-align:left}
.bk-band{background:#2F5458;border-radius:16px;padding:10px 18px;text-align:center}.bk-band h2{margin:0;color:#fff;font-size:1.7rem}
.bk-strap{text-align:center;margin:10px 0 14px;font-size:1.1rem}
.bk-card{background:#fff;border:3px solid #2F5458;border-radius:16px;padding:14px 16px;margin:0 0 14px}.bk-card h3{margin:0 0 8px;color:#2F5458;display:flex;align-items:center;gap:8px}
.bk-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.bk-grid2 .bk-card{margin:0}
@media (max-width:640px){.bk-grid2,.bk-watch{grid-template-columns:1fr !important}}
.bk-op{display:inline-grid;place-items:center;width:1.7em;height:1.7em;flex:none;border-radius:50%;color:#fff;font-weight:700}
.bk-q{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.bk-letter{font-size:1.2rem;color:#2F5458}.bk-sum{font-size:1.35rem;font-variant-numeric:tabular-nums;margin:0}
.bk-in{font:inherit;font-size:1.3rem;width:6.2em;border:2.5px solid #2F5458;border-radius:10px;padding:6px 10px;background:#FFFDF6;box-sizing:border-box}.bk-in.wide{width:100%;font-size:1.05rem}
.bk-lines{display:grid;gap:10px}.bk-lines label,label.bk-lines{display:grid;gap:4px}.bk-lines span{font-weight:700;color:#2F5458}
.bk-conf{width:100%;border-collapse:collapse}.bk-conf th{font-weight:700;font-size:.9rem;padding:6px 4px;text-align:center}.bk-conf tbody th{text-align:left;font-size:1.1rem;white-space:nowrap}
.bk-conf td{text-align:center;padding:5px 2px}
.bk-num{font:inherit;font-size:1.2rem;width:2.4em;height:2.4em;border-radius:50%;border:2.5px solid #2F5458;background:#fff;cursor:pointer}.bk-num.on{background:#2F5458;color:#fff;box-shadow:0 0 0 3px #FFD483}
.bk-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.bk-opts.three{grid-template-columns:repeat(3,1fr);margin:4px 0 8px}
.bk-opt{font:inherit;font-size:1.15rem;text-align:left;border:2.5px solid #2F5458;border-radius:12px;background:#fff;padding:8px 12px;cursor:pointer}.bk-opts.three .bk-opt{text-align:center}
.bk-opt.on{background:#2F5458;color:#fff;box-shadow:0 0 0 3px #FFD483}.bk-opt b{margin-right:8px}
.bk-col{border-collapse:collapse;margin:4px 0 10px;font-size:1.45rem;font-variant-numeric:tabular-nums}.bk-col td{width:1.5em;height:1.5em;text-align:center;border:1px solid #D7E3E1;padding:0}
.bk-col tr.rule td{height:0;border:0;border-top:3px solid #2B1A12}.bk-col tr.ans td{color:#3F7D3A;font-weight:700}.bk-col tr.bad td,.bk-wrong b{color:#D8402B}
.bk-col tr.small td{font-size:.6em;color:#D8402B;height:1.6em}.bk-col tr.strike td{text-decoration:line-through;text-decoration-color:#D8402B}.bk-col tr.strike td:first-child{text-decoration:none}
.bk-col tr.bus td{border-top:3px solid #2B1A12}.bk-col tr.bus td:first-child{border-top:1px solid #D7E3E1;border-right:3px solid #2B1A12}.bk-col sup{font-size:.5em;color:#D8402B;margin-right:1px}
.bk-wrong p{font-size:1.5rem;margin:6px 0}
.bk-watch{display:grid;grid-template-columns:2fr 1fr;gap:14px}.bk-watch .bk-card{margin:0}.bk-ido{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:flex-start}.bk-ido ol{flex:1 1 240px;margin:0;padding-left:1.3em;display:grid;gap:6px}
.bk-you{background:#FFF1D6}
.bk-levels{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-bottom:12px}
.bk-lv{font:inherit;font-size:1.3rem;font-weight:700;border:3px solid #2B1A12;border-radius:14px;padding:10px 26px;cursor:pointer;background:#DDF0CF}.bk-lv.spicy{background:#FFD483}.bk-lv.hot{background:#F6B6A6}.bk-lv.on{box-shadow:0 4px 0 #2B1A12;transform:translateY(-2px)}
.bk-lvq{display:grid;gap:12px}.bk-soft{opacity:.85;font-style:italic;margin:6px 0;text-align:center}.bk-you .bk-soft{text-align:left}
.bk-asnrow{border-bottom:1px dashed #C9D9D6;padding:8px 0}.bk-asnrow:last-child{border:0}.bk-asnrow p{margin:0;font-size:1.15rem}
.bk-nav{justify-content:center;align-items:center;margin-top:16px}.bk-count{font-weight:700;padding:0 8px}
.bk-rest{text-align:center;margin:12px 0 0;font-size:.95rem}
.bk-move{position:fixed;inset:0;z-index:9000;background:rgba(43,26,18,.45);display:flex;align-items:center;justify-content:center;padding:16px}
.bk-movecard{background:#FFF6E6;border:3px solid #2B1A12;border-radius:22px;padding:22px 26px;max-width:640px;width:100%;text-align:center;box-shadow:0 6px 0 rgba(43,26,18,.25)}
.bk-movecard h2{margin:0 0 8px}.bk-movecard .st-row{justify-content:center;flex-wrap:wrap}.bk-movecard .btn{min-height:48px}
.bk-movee{font-size:clamp(3.5rem,12vw,6rem);line-height:1.1}.bk-movet{font-size:clamp(1.3rem,3.6vw,1.9rem);margin:6px 0 14px}.bk-movei{margin:0;font-weight:700;opacity:.75}
.bk-tnote,.bk-run{background:#EAF3F1;border:2px dashed #2F5458;border-radius:12px;padding:8px 12px;margin:12px 0}.bk-tnote summary,.bk-run summary{cursor:pointer;font-weight:700}
.bk-afl{border:3px solid #2F5458;border-radius:16px;background:#fff;padding:12px 14px;margin:10px 0;text-align:left}.bk-afl h3{margin:0 0 8px;color:#2F5458;display:flex;flex-wrap:wrap;align-items:center;gap:8px}.bk-afl h3 svg{width:1.3em;height:1.3em}.bk-afl h3 small{font-weight:400;color:#4A2A18}
.bk-atable td{vertical-align:middle}.bk-opn{white-space:nowrap}.bk-atable .bk-op{font-size:.85em}.bk-yes{color:#3F7D3A}.bk-no{color:#D8402B}.bk-na{opacity:.6}
.bk-light{border:2px solid #2B1A12;border-radius:999px;padding:1px 10px;font-weight:700;white-space:nowrap}.bk-light.G{background:#BFE3A8}.bk-light.A{background:#FFD483}.bk-light.R{background:#F6B6A6}
.bk-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:6px 22px;margin:10px 0}.bk-two p{margin:4px 0}

.bk-part h3{display:inline-block;background:#DDF0CF;border:2px solid #2F5458;border-radius:999px;padding:1px 14px;font-size:1rem}.bk-part.w h3{background:#CFE7F2}.bk-part.g h3{background:#FFE7B0}
.bk-say{font-size:1.15rem;margin:6px 0 8px}.bk-aid{display:block;max-width:100%;margin:6px 0 10px}.bk-aid.frame{width:232px}.bk-aid.line{width:640px}.bk-aid.pw{width:200px}
.bk-seq{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0 10px}.bk-seq span{display:grid;place-items:center;min-width:2.3em;height:2.3em;border:2px solid #C9D9D6;border-radius:8px;background:#F4F8F7;font-size:1.2rem;font-variant-numeric:tabular-nums}
.bk-in.gap{width:2.9em;padding:4px 4px;text-align:center;font-size:1.2rem;height:2.3em}
.bk-item{margin:8px 0}.bk-item p{margin:0 0 4px;font-size:1.15rem}.bk-sum.words{font-size:1.15rem;flex:1 1 100%}.bk-opts.many{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}.bk-opts.many .bk-opt{text-align:center}
.bk-text p{font-size:1.2rem;line-height:1.55;margin:0 0 10px}.bk-words{display:grid;gap:4px;background:#EAF3F1;border-radius:12px;padding:8px 12px}.bk-words span i{font-weight:700;font-style:normal;margin-right:6px}
.bk-marks{margin:4px 0 8px}.bk-ans{display:inline-block;margin:0 10px 2px 0;white-space:nowrap}
.bk-next{background:#FFF6E6;border:2px solid #E3C9A0;border-radius:12px;padding:8px 12px}.bk-next ul{margin:6px 0 0;padding-left:1.2em}`;
    document.head.appendChild(st); return true;
  }
  fromHash();
  window.FabBooklets = { all, every, byId, addUnit, spellingLesson, showWork, txt, act, open, read, known, codes, afl, teacherHTML, state:S, render, mark, profile, signs, signsNote, check, add, remove, mine, hashFor, brief:BRIEF, bands:BANDS, unitHTML, confRows, sayStop, notesHTML, notesWire, folders, folderHTML, inFolder, wordsOf, wordMatHTML, setUnit, folderOf:id => { const b = byId(id), f = b && b.folder ? fo(b.folder) : null; return f ? Object.assign({ k:b.folder }, f) : null; }, unitKey, sessionsOf, units:UNITS, writing, showWriting, started:(id, code) => { const d = read(id, code); return !!(d.t && !d.a.done && (d.p > 0 || Object.keys(d.a).length)); } };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
