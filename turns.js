/* ============ ✋ Fair turns (3 Dec 2026) ============
   A child got upset when another child took their go on Connect 4 by mistake. In a shared Pencil Spaces screen everyone
   can tap the same board, and on a laggy device one tap can arrive twice.
   1. After each go in a two-player game, the board waits: "🟡 Golden’s go next. Golden, tap when you’re ready."
      Nothing on the board can be tapped until the next player presses their button. A teacher can switch the pause off.
   2. After every go, extra taps on the board are ignored for a moment, so a double tap can never play twice.
   3. Buttons that deal, call or spin (Bingo call, the wheel, Chatter Corner) ignore a second tap that comes too quickly.
   The games inside frames (Battleships, Shuffleboard) do the same in their own code, reading the same setting.
   Round 69 (8 Dec, Patrick: "most children do not like" the wait; "rather than removing, have this as an optional feature"): the wait is
   now OFF unless it is switched on, and each game has its own switch, remembered on that device (fab-turnpause-<game>). With it off, only
   a true double tap (within a third of a second) is ignored, so nothing feels slow. */
(function(){
  'use strict';
  const COOL = 900, QUICK = 350, ARM = 700;
  /* which game a screen is, for its own switch */
  const GID = { 'screen-c4':'c4', 'screen-ttt':'ttt', 'screen-checkers':'checkers', 'screen-pairs':'pairs', 'screen-shuffleboard':'shuffleboard', 'screen-battleships2':'battleships2' };
  const key = id => 'fab-turnpause-' + (GID[id] || id);
  /* Patrick, 9 Dec: Connect 4 and Noughts and Crosses start with the wait on; every other game starts with it off */
  const START_ON = { c4:1, ttt:1 };
  const pauseOn = id => { try{ const v = localStorage.getItem(key(id)); return v ? v === 'on' : !!START_ON[GID[id] || id]; }catch(e){ return !!START_ON[GID[id] || id]; } };
  const setPause = (id, on) => { try{ localStorage.setItem(key(id), on ? 'on' : 'off'); }catch(e){} paintToggles(); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
  const snd = k => { try{ Sound[k](); }catch(e){} };

  /* the games, the part of the page that is "the board", and whether two people take turns on it */
  const GAMES = {
    'screen-c4':       { board:'#c4Board', two:true },
    'screen-ttt':      { board:'#tttBoard', two:() => typeof TTT !== 'undefined' && TTT.mode !== 'robot' },
    'screen-checkers': { board:'#ckBoard', two:true },
    'screen-uno':      { board:'#unoHand, #unoDrawBtn, #unoDrawChoice, #unoColorPicker', two:false }
  };
  /* one tap only: a second tap on these within a moment is ignored */
  const ONCE = ['#bingoCall', '#fwSpin', '#chatNext', '#unoDrawBtn', '#unoPlayDrawn', '#unoKeepDrawn', '#cdWordSubmit'];
  const until = {}, lastTap = new WeakMap();

  /* the stop: every tap is checked before the game sees it */
  document.addEventListener('click', e => {
    const t = e.target; if(!t || !t.closest) return;
    const gate = t.closest('.ft-gate'); if(gate) return;
    const sec = t.closest('.screen'); const g = sec && GAMES[sec.id];
    if(g && t.closest(g.board)){
      const waiting = sec.querySelector('.ft-gate:not([hidden])');
      if(waiting || Date.now() < (until[sec.id] || 0)){ e.stopImmediatePropagation(); e.preventDefault(); if(waiting) nudge(waiting); return; }
    }
    const once = ONCE.map(s => t.closest(s)).find(Boolean);
    if(once){ const at = lastTap.get(once) || 0, now = Date.now(); if(now - at < COOL){ e.stopImmediatePropagation(); e.preventDefault(); return; } lastTap.set(once, now); }
  }, true);

  function nudge(el){ el.classList.remove('ft-nudge'); void el.offsetWidth; el.classList.add('ft-nudge'); }

  /* after a go: a short pause for everyone, then (in a two-player game) wait for the next player */
  function pass(id, who){
    until[id] = Date.now() + (pauseOn(id) ? COOL : QUICK);
    const g = GAMES[id]; const two = g && (typeof g.two === 'function' ? g.two() : g.two);
    if(!two || !pauseOn(id)) return;
    const sec = document.getElementById(id), board = sec && sec.querySelector(g.board.split(',')[0]); if(!board) return;
    let el = sec.querySelector('.ft-gate');
    if(!el){ el = document.createElement('div'); el.className = 'ft-gate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-live', 'polite');
      const host = board.parentNode; if(getComputedStyle(host).position === 'static') host.style.position = 'relative'; host.appendChild(el); }
    const nm = who.replace(/^\S+\s/, '');
    el.innerHTML = `<div class="ft-card"><p class="ft-who">${esc(/s$/i.test(nm) ? who + '’' : who + '’s')} go next</p>
      <button type="button" class="btn big ft-ready">✋ ${esc(nm)}, I’m ready</button>
      <p class="ft-why">The board waits, so nobody takes someone else’s go by mistake.</p></div>`;
    const r = board.getBoundingClientRect(), h = board.parentNode.getBoundingClientRect();
    Object.assign(el.style, { left:(r.left - h.left) + 'px', top:(r.top - h.top) + 'px', width:r.width + 'px', height:r.height + 'px' });
    el.hidden = false; el.dataset.armed = String(Date.now() + ARM);
    const b = el.querySelector('.ft-ready');
    b.addEventListener('click', () => { if(Date.now() < Number(el.dataset.armed)) return; el.hidden = true; until[id] = Date.now() + 250; snd('tick');
      try{ board.querySelector('button:not([disabled])').focus({ preventScroll:true }); }catch(e){} });
    setTimeout(() => { try{ if(!el.hidden && sec.classList.contains('active')) b.focus({ preventScroll:true }); }catch(e){} }, ARM);
  }
  function clear(id){ const sec = document.getElementById(id); const el = sec && sec.querySelector('.ft-gate'); if(el) el.hidden = true; until[id] = 0; }

  /* the switch for teachers, in each two-player game's top bar */
  function paintToggles(){ document.querySelectorAll('.ft-toggle').forEach(b => { const on = pauseOn(b.dataset.ft); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? '✋ Wait between goes: on' : '✋ Wait between goes: off'; }); }
  function addToggle(id){
    const top = document.querySelector('#' + id + ' .screen-top'); if(!top || top.querySelector('.ft-toggle')) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small soft ft-toggle'; b.dataset.ft = id;
    b.title = 'Optional. When on, after each go the board waits until the next player taps “I’m ready”, so nobody takes someone else’s go by mistake';
    b.addEventListener('click', () => { const on = !pauseOn(id); setPause(id, on); if(!on){ const s = document.getElementById(id), el = s && s.querySelector('.ft-gate'); if(el) el.hidden = true; } });
    top.appendChild(b);
  }

  /* the games tell us when a go has been played (their own functions are wrapped, so their rules are unchanged) */
  function wrap(name, before, after){
    const f = window[name]; if(typeof f !== 'function' || f.__ft) return;
    const w = function(){ const b = before(); const r = f.apply(this, arguments); try{ after(b, arguments); }catch(e){} return r; }; w.__ft = true; window[name] = w;
  }
  function hook(){
    if(typeof C4 !== 'undefined'){
      wrap('c4Drop', () => C4.turn, b => { if(C4.turn !== b && !C4.over) pass('screen-c4', C4.turn === 1 ? '🔴 Flame' : '🟡 Golden'); else if(C4.over) clear('screen-c4'); });
      wrap('c4Init', () => 0, () => clear('screen-c4'));
    }
    if(typeof TTT !== 'undefined'){
      wrap('tttPlace', () => TTT.turn, b => { if(TTT.turn !== b && !TTT.over && !(TTT.mode === 'robot' && TTT.turn === 'O')) pass('screen-ttt', TTT.turn === 'X' ? '❌ Crosses' : '⭕ Noughts'); else if(TTT.over) clear('screen-ttt'); });
      wrap('tttInit', () => 0, () => clear('screen-ttt'));
    }
    if(typeof CK !== 'undefined'){
      wrap('ckMakeMove', () => CK.turn, b => { if(CK.turn !== b && !CK.over) pass('screen-checkers', CK.turn === 1 ? '⚪ Player 1' : '⚫ Player 2'); else if(CK.over) clear('screen-checkers'); });
      wrap('ckInit', () => 0, () => clear('screen-checkers'));
    }
    if(typeof unoPlayCard === 'function') wrap('unoPlayCard', () => 0, (b, a) => { if(a[1] === 0) until['screen-uno'] = Date.now() + COOL; });
    Object.keys(GID).forEach(addToggle); paintToggles();
  }

  const css = document.createElement('style');
  css.textContent = `.ft-gate{position:absolute;z-index:5;display:flex;align-items:center;justify-content:center;background:rgba(255,246,230,.62);border-radius:16px}
    .ft-gate[hidden]{display:none}.ft-card{text-align:center;padding:14px 18px;max-width:92%}
    .ft-who{font:700 clamp(1.2rem,3.4vw,1.8rem) Aleo,Georgia,serif;margin:0 0 10px;color:#2B1A12}
    .ft-why{margin:10px 0 0;font-size:.95rem;color:#6b5a4a}
    .ft-gate.ft-nudge .ft-ready{animation:ftNudge .45s ease-in-out}
    @keyframes ftNudge{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
    @media (prefers-reduced-motion:reduce){.ft-gate.ft-nudge .ft-ready{animation:none;outline:4px solid #FE4D02}}
    .ft-toggle{margin-left:auto;white-space:nowrap}`;
  document.head.appendChild(css);
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook();
  window.FabTurns = { pass, clear, pauseOn, setPause, GAMES };
})();
