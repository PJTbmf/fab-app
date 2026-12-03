/* ============ 🏆 Scores, the Hall of Fame and tournaments ============
   Patrick, 1 Dec: "Can we make tournaments and leaderboards for games that feel like they would fit, i.e. pinball, shuffleboard."

   1. FabScores: games that keep a score (Pinball, Shuffleboard, Space Mission) send each finished game here. Each Fab code keeps its
      personal best, and this device keeps a top ten per game. Fab codes only, never names. Nothing leaves the device.
   2. The Hall of Fame (screen-scores, from the Games hub): the best scores on this device, game by game, with each child's own best.
      On a shared carpet viewer, where children take turns, it is the class's leaderboard.
   3. Tournaments (Teachers' area): a teacher runs a tournament for a class across several rounds or days. Each child plays on their
      own viewer and tells the teacher their score (or the teacher fills it in from this device). The table shows places with medals,
      everyone's personal best, and a big-print view for the carpet. A teacher can turn places off and celebrate personal bests instead.
   window.FabScores, window.FabTourney */
(() => {
  'use strict';
  const q1 = s => document.querySelector(s);
  const h = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const J = (k, d) => { try{ const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; }catch(e){ return d; } };
  const P = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
  const codeRe = /^[a-z]{2,12}-\d{3}$/;
  const me = () => { try{ const c = fabLearnerCode(); return codeRe.test(c || '') ? c : ''; }catch(e){ return ''; } };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const nice = n => Number(n || 0).toLocaleString('en-GB');
  const MEDAL = ['🥇', '🥈', '🥉'];

  /* the games that keep a score, and what a score means in each */
  const GAMES = {
    pinball:{ n:'Fab Fox Pinball', e:'🦊', unit:'points', how:'One player, three balls. Spell F-A-B to go up a level: the table gets a little faster and every point counts more.' },
    shuffleboard:{ n:'Fab Fox Shuffleboard', e:'🥌', unit:'points', how:'One player, four pucks. The level ladder gets a little harder each level.' },
    invaders:{ n:'Fab Fox Space Mission', e:'🚀', unit:'rainbows', how:'Rainbows made before you stop. Each wave is a little faster than the last.' },
    pairs:{ n:'Fab Fox Pairs: memory ladder', e:'🃏', unit:'points', how:'One player, eight levels, more cards each time. Points for good remembering, never for speed.' },
    battleships:{ n:'Fab Fox Battleships', e:'⚓', unit:'points', how:'Us vs the computer. Win to score: trickier seas score more, and every shot you did not need is a bonus.' },
    fabair:{ n:'Fab Air', e:'✈️', unit:'pilot points', how:'One pilot, seven missions. Your best score in each mission adds up. Points are for rings and gentle landings, never for speed.' },
    other:{ n:'Another game', e:'🎲', unit:'points', how:'Any game with a score, kept by the teacher.' }
  };
  const KEY = 'fab-scores';

  /* ---------- FabScores ---------- */
  function add(game, score, info){
    const c = me(), s = Math.max(0, Math.round(Number(score) || 0)); if(!GAMES[game] || !s) return { best:false, top:board(game, 5), mine:c ? bestOf(game, c) : 0 };
    const D = J(KEY, {}), L = Array.isArray(D[game]) ? D[game] : [], prev = c ? bestOf(game, c) : 0;
    L.push({ c:c || 'guest', s, t:today(), lv:info && info.level ? Number(info.level) || 0 : 0 });
    L.sort((a, b) => b.s - a.s); const cut = since('month'); D[game] = L.filter((x, i) => i < 40 || x.t >= cut).slice(0, 300); P(KEY, D);
    const top = board(game, 10, 'week'), at = top.findIndex(x => x.c === (c || 'guest') && x.s === s);
    return { best:!!c && s > prev, prev, top:top.slice(0, 5), place:at >= 0 ? at + 1 : 0, mine:c ? bestOf(game, c) : s, period:'this week' };
  }
  /* each Fab code's best only, so one keen player cannot fill the whole board */
  /* the start of this week (Monday) and this month, as YYYY-MM-DD, so boards can be weekly, monthly or all time (Patrick, 1 Dec:
     "Weekly and monthly might help keep things active and alive") */
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const since = p => { const d = new Date(); if(p === 'week'){ d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); } if(p === 'month'){ d.setDate(1); return ymd(d); } return ''; };
  const PERIODS = { week:'This week', month:'This month', all:'All time' };
  function board(game, n, period){
    const from = since(period), L = (J(KEY, {})[game] || []).filter(x => !from || x.t >= from).sort((a, b) => b.s - a.s), seen = new Set(), out = [];
    L.forEach(x => { if(x.c !== 'guest' && seen.has(x.c)) return; seen.add(x.c); out.push(x); }); return out.slice(0, n || 10);
  }
  const bestOf = (game, c) => ((J(KEY, {})[game] || []).filter(x => x.c === c).sort((a, b) => b.s - a.s)[0] || {}).s || 0;
  function clear(game){ const D = J(KEY, {}); if(game) delete D[game]; else Object.keys(D).forEach(k => delete D[k]); P(KEY, D); }

  /* ---------- the Hall of Fame (children) ---------- */
  let PER = 'week';
  function hallHTML(){
    const c = me();
    const card = g => { const B = board(g, 5, PER), G = GAMES[g], mine = c ? bestOf(g, c) : 0;
      return `<section class="hof-card" data-hof="${g}"><h2><span aria-hidden="true">${G.e}</span> ${h(G.n)}</h2>
        ${B.length ? `<ol class="hof-list">${B.map((x, i) => `<li class="${x.c === c ? 'me' : ''}"><span class="hof-m" aria-hidden="true">${MEDAL[i] || '⭐'}</span><b>${h(x.c === 'guest' ? 'A visitor' : x.c)}</b><span>${nice(x.s)} ${h(G.unit)}${x.lv ? ` · level ${x.lv}` : ''}</span></li>`).join('')}</ol>` : `<p class="hof-none">${PER === 'all' ? 'No scores yet. Be the first!' : 'No scores ' + PERIODS[PER].toLowerCase() + ' yet. Be the first!'}</p>`}
        <p class="hof-mine">${c ? (mine ? `Your best: <b>${nice(mine)}</b> ${h(G.unit)}` : 'Play to set your first best score.') : ''}</p>
        <button type="button" class="btn small leaf" data-go="${g === 'invaders' ? 'screen-invaders' : 'screen-' + g}">Play ${h(G.n.replace('Fab Fox ', ''))} ➡️</button></section>`; };
    const T = tourneys().filter(t => !t.done && (!c || t.codes.includes(c)));
    return `<div class="fab-say"><span class="fab-char elder" role="img" aria-label="Mr Elder"></span><div class="bubble"><b>The Hall of Fame</b>The best scores on this screen. The most important score is your own best: can you beat it?</div></div>
      ${T.length ? `<div class="hof-tour"><b>🏆 Tournament on now:</b> ${T.map(t => `${h(t.n)} (${h((GAMES[t.game] || GAMES.other).n)})`).join(' · ')}. Play, then tell your teacher your score.</div>` : ''}
      <div class="hof-tabs" role="group" aria-label="Which leaderboard">${Object.keys(PERIODS).map(k => `<button type="button" class="btn small ${PER === k ? 'leaf' : 'soft'}" data-hofp="${k}" aria-pressed="${PER === k}">${PERIODS[k]}</button>`).join('')}</div>
      <div class="hof-grid">${['pinball', 'shuffleboard', 'invaders', 'pairs', 'battleships'].map(card).join('')}</div>
      <p class="hint">${PER === 'week' ? 'A new week starts every Monday, so everyone gets a fresh chance at the top.' : PER === 'month' ? 'A new month, a fresh board.' : 'The best scores ever on this screen.'}</p>
      <p class="hint">Scores stay on this screen only, with Fab codes and no names.</p>`;
  }

  /* ---------- tournaments (teachers) ---------- */
  const TK = 'fab-teach-tourneys';
  const tourneys = () => { const L = J(TK, []); return Array.isArray(L) ? L : []; };
  const saveT = L => P(TK, L.slice(0, 20));
  const classes = () => { const L = J('fab-teach-classes', []); return Array.isArray(L) ? L : []; };
  const U = { open:'', msg:'', form:{ n:'', game:'pinball', cls:0, rounds:3, score:'best', places:true }, carpet:false };
  function standings(t){
    const rows = t.codes.map(c => { const R = (t.scores[c] || []).map(v => v === '' || v == null ? null : Number(v)), got = R.filter(v => v != null && !isNaN(v));
      const total = got.reduce((a, b) => a + b, 0), best = got.length ? Math.max(...got) : 0, last = got.length > 1 ? got[got.length - 1] : null, pb = last != null && last >= Math.max(...got.slice(0, -1)) && last > 0;
      return { c, R, n:got.length, v:t.score === 'total' ? total : best, pb }; });
    rows.sort((a, b) => b.v - a.v || b.n - a.n);
    let place = 0, prev = null; rows.forEach((r, i) => { if(r.v !== prev){ place = i + 1; prev = r.v; } r.place = r.n ? place : 0; });
    return rows;
  }
  function tourHTML(){
    const L = tourneys(), C = classes(), t = L.find(x => x.id === U.open), F = U.form;
    if(t) return oneHTML(t);
    return `<div class="me-card" id="tcTour"><h2>🏆 Tournaments</h2>
      <p>Run a friendly tournament for a class over a few rounds or days. Each child plays on their own viewer and tells you their score. You fill in the table here, and it shows on the carpet in big print.</p>
      ${L.length ? `<div class="tc-tasks">${L.map(x => `<button type="button" class="tc-pick" data-tuopen="${h(x.id)}"><span class="tc-pic" aria-hidden="true">${(GAMES[x.game] || GAMES.other).e}</span><b>${h(x.n)}</b><small>${h((GAMES[x.game] || GAMES.other).n)} · ${x.codes.length} players · ${x.rounds} ${x.rounds === 1 ? 'round' : 'rounds'}${x.done ? ' · finished' : ''}</small></button>`).join('')}</div>` : ''}
      <h3>Start a tournament</h3>
      ${C.length ? `<div class="bw-row">
        <label><span>Name</span><input id="tuName" maxlength="40" value="${h(F.n)}" placeholder="December Pinball Cup"></label>
        <label><span>Game</span><select id="tuGame">${Object.keys(GAMES).map(g => `<option value="${g}" ${F.game === g ? 'selected' : ''}>${h(GAMES[g].n)}</option>`).join('')}</select></label>
        <label><span>Class</span><select id="tuCls">${C.map((c, i) => `<option value="${i}" ${F.cls === i ? 'selected' : ''}>${h(c.n)} (${(c.codes || []).length})</option>`).join('')}</select></label>
        <label><span>Rounds</span><select id="tuRounds">${[1, 2, 3, 4, 5].map(n => `<option ${F.rounds === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label><span>Winner by</span><select id="tuScore"><option value="best" ${F.score === 'best' ? 'selected' : ''}>Best single round</option><option value="total" ${F.score === 'total' ? 'selected' : ''}>All rounds added up</option></select></label></div>
        <label class="tu-check"><input type="checkbox" id="tuPlaces" ${F.places ? 'checked' : ''}> Show places and medals (untick to celebrate personal bests only)</label>
        <p class="hint">${h((GAMES[F.game] || GAMES.other).how)} “Best single round” is kinder to a child who misses a day.</p>
        <div class="st-row"><button type="button" class="btn leaf" id="tuMake">Start the tournament</button></div>` : '<p>Set up a class of Fab codes first, under <i>My classes</i>.</p>'}
      ${U.msg ? `<p class="learn-msg" aria-live="polite">${h(U.msg)}</p>` : ''}</div>`;
  }
  function oneHTML(t){
    const G = GAMES[t.game] || GAMES.other, S = standings(t), R = Array.from({ length:t.rounds }, (x, i) => i);
    const table = `<table class="st-table tu-table"><thead><tr>${t.places ? '<th>Place</th>' : ''}<th>Player</th>${R.map(i => `<th>Round ${i + 1}</th>`).join('')}<th>${t.score === 'total' ? 'Total' : 'Best'}</th></tr></thead><tbody>
      ${S.map(r => `<tr class="${r.pb ? 'pb' : ''}">${t.places ? `<td class="tu-place">${r.place ? (MEDAL[r.place - 1] || r.place) : '–'}</td>` : ''}<th>${h(r.c)}${r.pb ? ' <span class="tu-pb">⭐ Personal best!</span>' : ''}</th>
        ${R.map(i => `<td>${U.carpet || t.done ? h(r.R[i] == null || isNaN(r.R[i]) ? '' : nice(r.R[i])) : `<input type="number" min="0" inputmode="numeric" class="tu-in" data-tuc="${h(r.c)}" data-tur="${i}" value="${r.R[i] == null || isNaN(r.R[i]) ? '' : r.R[i]}" aria-label="${h(r.c)}, round ${i + 1}">`}</td>`).join('')}
        <td class="tu-v">${r.n ? nice(r.v) : ''}</td></tr>`).join('')}</tbody></table>`;
    if(U.carpet) return `<div class="tu-carpet" id="tuCarpet"><h2>🏆 ${h(t.n)}</h2><p>${h(G.n)} · ${t.score === 'total' ? 'all rounds added up' : 'best round counts'}</p>${table}
      <p class="tu-cheer">Every score here is somebody’s hard work. Well played, everyone!</p><div class="st-row"><button type="button" class="btn soft" id="tuCarpetOff">Back to the scores</button></div></div>`;
    return `<div class="me-card" id="tcTour"><div class="st-row"><button type="button" class="btn small soft" id="tuBack">← All tournaments</button></div>
      <h2>🏆 ${h(t.n)}</h2><p>${h(G.n)} · ${t.codes.length} players · ${t.rounds} ${t.rounds === 1 ? 'round' : 'rounds'} · ${t.score === 'total' ? 'all rounds added up' : 'best single round counts'}${t.places ? '' : ' · personal bests only, no places'}</p>
      <p class="hint">Type each child’s score as they tell you. A blank is fine: a child who misses a round is not out.</p>
      <div style="overflow-x:auto">${table}</div>
      <div class="st-row"><button type="button" class="btn leaf" id="tuCarpetOn">🧑‍🏫 Show on the carpet</button>${GAMES[t.game] && t.game !== 'other' ? '<button type="button" class="btn small soft" id="tuFill">Fill in from this screen’s scores</button>' : ''}<button type="button" class="btn small soft" id="tuCopy">Copy the results</button>
        <button type="button" class="btn small soft" id="tuDone">${t.done ? 'Open it again' : 'Finish the tournament'}</button><button type="button" class="btn small soft" id="tuDel">Delete</button></div>
      ${U.msg ? `<p class="learn-msg" aria-live="polite">${h(U.msg)}</p>` : ''}</div>`;
  }
  function tourWire(box, render){
    const $ = s => box.querySelector(s), on = (s, ev, f) => { const el = $(s); if(el) el.addEventListener(ev, f); }, L = tourneys(), t = L.find(x => x.id === U.open), F = U.form;
    box.querySelectorAll('[data-tuopen]').forEach(b => b.addEventListener('click', () => { U.open = b.dataset.tuopen; U.msg = ''; U.carpet = false; render(); }));
    on('#tuName', 'input', e => { F.n = e.target.value; }); on('#tuGame', 'change', e => { F.game = e.target.value; render(); }); on('#tuCls', 'change', e => { F.cls = Number(e.target.value) || 0; });
    on('#tuRounds', 'change', e => { F.rounds = Number(e.target.value) || 3; }); on('#tuScore', 'change', e => { F.score = e.target.value; }); on('#tuPlaces', 'change', e => { F.places = e.target.checked; });
    on('#tuMake', 'click', () => { const c = classes()[F.cls]; if(!c || !(c.codes || []).length){ U.msg = 'That class has no Fab codes yet.'; return render(); }
      const n = String(F.n || '').replace(/[<>]/g, '').trim().slice(0, 40) || (GAMES[F.game].n.replace('Fab Fox ', '') + ' tournament');
      const x = { id:'t' + Date.now().toString(36), n, game:F.game, cls:c.n, codes:c.codes.slice(0, 40), rounds:F.rounds, score:F.score, places:!!F.places, scores:{}, made:today(), done:false };
      L.unshift(x); saveT(L); U.open = x.id; U.msg = 'Tournament started. Fill in scores as the children tell you.'; F.n = ''; render(); });
    if(!t) return;
    const put = () => { const i = L.findIndex(x => x.id === t.id); if(i >= 0){ L[i] = t; saveT(L); } };
    box.querySelectorAll('.tu-in').forEach(el => el.addEventListener('change', () => { const c = el.dataset.tuc, r = Number(el.dataset.tur), v = el.value === '' ? null : Math.max(0, Math.round(Number(el.value) || 0));
      t.scores[c] = (t.scores[c] || []).slice(0, t.rounds); while(t.scores[c].length < t.rounds) t.scores[c].push(null); t.scores[c][r] = v; put(); U.msg = ''; render();
      const nx = box.querySelector(`.tu-in[data-tuc="${CSS.escape(c)}"][data-tur="${r}"]`); if(nx){ const all = [...box.querySelectorAll('.tu-in')], k = all.indexOf(nx); if(all[k + 1]) all[k + 1].focus(); } }));
    on('#tuBack', 'click', () => { U.open = ''; U.msg = ''; render(); });
    on('#tuCarpetOn', 'click', () => { U.carpet = true; render(); try{ window.FabSpot && FabSpot.show(true); }catch(e){} });
    on('#tuCarpetOff', 'click', () => { U.carpet = false; render(); });
    on('#tuDone', 'click', () => { t.done = !t.done; put(); U.msg = t.done ? 'Finished. The table is kept so you can show it again.' : ''; render(); });
    on('#tuDel', 'click', () => { if(U.del !== t.id){ U.del = t.id; U.msg = 'Tap Delete again to delete this tournament.'; return render(); } saveT(L.filter(x => x.id !== t.id)); U.open = ''; U.del = ''; U.msg = 'Deleted.'; render(); });
    on('#tuFill', 'click', () => { let n = 0; const B = (J(KEY, {})[t.game] || []).filter(x => x.t >= t.made);
      t.codes.forEach(c => { const mine = B.filter(x => x.c === c).sort((a, b) => b.s - a.s)[0]; if(!mine) return; t.scores[c] = (t.scores[c] || []).slice(0, t.rounds); while(t.scores[c].length < t.rounds) t.scores[c].push(null);
        const r = t.scores[c].findIndex(v => v == null); if(r >= 0 && !t.scores[c].includes(mine.s)){ t.scores[c][r] = mine.s; n++; } });
      put(); U.msg = n ? `Filled in ${n} ${n === 1 ? 'score' : 'scores'} from games played on this screen since the tournament started.` : 'No new scores on this screen. Children on their own viewers tell you their score.'; render(); });
    on('#tuCopy', 'click', () => { const S = standings(t), txt = `${t.n} (${(GAMES[t.game] || GAMES.other).n})\n` + S.map(r => `${t.places && r.place ? r.place + '. ' : ''}${r.c}: ${r.n ? r.v : '-'}`).join('\n');
      const ok = () => { U.msg = 'Copied.'; render(); }; try{ navigator.clipboard.writeText(txt).then(ok, ok); }catch(e){ ok(); } });
  }

  const STYLE = `
.hof-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin:12px 0}
.hof-card{background:#FFFDF7;border:3px solid #2B1A12;border-radius:18px 24px 20px 26px / 24px 18px 26px 20px;padding:12px 16px}.hof-card h2{margin:0 0 8px;font-size:1.3rem}
.hof-list{list-style:none;margin:0;padding:0;display:grid;gap:6px}.hof-list li{display:grid;grid-template-columns:2em 1fr auto;gap:8px;align-items:center;background:#fff;border:2px solid #E3C9A0;border-radius:12px;padding:6px 10px;font-size:1.1rem}
.hof-list li.me{background:#FFF1CF;border-color:#F0B913}.hof-list b{white-space:nowrap}.hof-m{font-size:1.4rem}.hof-none,.hof-mine{margin:8px 0}
.hof-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
.hof-tour{background:#FFF1CF;border:2.5px solid #F0B913;border-radius:14px;padding:8px 14px;margin:10px 0}
.tu-check{display:flex;gap:8px;align-items:center;margin:8px 0}.tu-in{width:6.5em;font:inherit;font-size:1.05rem;padding:4px 6px;border:2px solid #2F5458;border-radius:8px}
.tu-table td,.tu-table th{vertical-align:middle}.tu-place{font-size:1.4rem;text-align:center}.tu-v{font-weight:700}.tu-pb{background:#FFF1CF;border-radius:999px;padding:1px 8px;font-size:.85rem;white-space:nowrap}
.tu-carpet{background:#FFFDF7;border:4px solid #2B1A12;border-radius:22px;padding:18px 22px}.tu-carpet h2{font-size:2.4rem;margin:0}.tu-carpet p{font-size:1.3rem}
.tu-carpet .tu-table th,.tu-carpet .tu-table td{font-size:1.6rem;padding:8px 12px}.tu-carpet .tu-place{font-size:2.2rem}.tu-cheer{font-weight:700}`;
  function init(){
    const main = q1('main'); if(!main || q1('#screen-scores')) return;
    const st = document.createElement('style'); st.textContent = STYLE; document.head.appendChild(st);
    main.insertAdjacentHTML('beforeend', `<section id="screen-scores" class="screen" aria-label="The Hall of Fame"><div class="screen-top"><button class="btn-back" data-go="screen-games">← Back</button><h1 class="screen-title">🏆 Hall of Fame</h1></div><div id="hofBody"></div></section>`);
    const scr = q1('#screen-scores'), draw = () => { q1('#hofBody').innerHTML = hallHTML(); };
    scr.addEventListener('click', e => { const b = e.target.closest('[data-hofp]'); if(!b) return; PER = b.dataset.hofp; draw(); });
    try{ new MutationObserver(() => { if(scr.classList.contains('active')) draw(); }).observe(scr, { attributes:true, attributeFilter:['class'] }); }catch(e){}
    draw();
  }
  window.FabScores = { add, board, best:bestOf, clear, games:GAMES, hallHTML, since, periods:PERIODS };
  window.FabTourney = { html:tourHTML, wire:tourWire, list:tourneys, standings, state:U };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
