/* ============ Fab Air (3 Dec 2026) ============
   A flight simulator for children aged 10 and over, purely for fun (Patrick, 3 Dec: "bring the whole world to children whether they are
   in hospital or at home recovering"). First slice: the UK and Ireland, two aircraft, six airports, free flight and five missions.
   - Real satellite pictures (Sentinel-2 cloudless 2016 by EOX, CC BY 4.0) and real hills (Mapzen terrain tiles) on a CesiumJS globe (Apache 2.0).
   - A UK and Ireland map pack ships with the app (fabair/pack). Sharper detail streams in when the internet allows; without it the pack is used.
   - Kind by design: Easy flying can't stall, the autopilot can fly any part, Pause is always there, and nothing ever shows a crash.
   - Nothing about a child leaves the device. Saved on this device only, under the Fab code: fabair-v1-<code>.
   The flying model (sim) is plain numbers with no drawing in it, so the tests can fly it without a screen.   window.FabAir */
(function(){
  'use strict';
  const Q = new URLSearchParams(location.search), EMBED = Q.get('embed') === '1';
  const CODE = /^[a-z]{2,14}-\d{2,4}$/.test((Q.get('learner') || '').toLowerCase()) ? Q.get('learner').toLowerCase() : '';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
  const PI = Math.PI, D2R = PI / 180, R2D = 180 / PI, RE = 6371000, G0 = 9.81, KT = 1.94384, FT = 3.28084;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrap = a => { a %= 2 * PI; return a < 0 ? a + 2 * PI : a; };
  const wrapPi = a => { a = wrap(a); return a > PI ? a - 2 * PI : a; };
  /* small-distance maths on the globe (radians in, metres and radians out) */
  const distM = (la1, lo1, la2, lo2) => { const x = (lo2 - lo1) * Math.cos((la1 + la2) / 2), y = la2 - la1; return Math.hypot(x, y) * RE; };
  const bearing = (la1, lo1, la2, lo2) => wrap(Math.atan2((lo2 - lo1) * Math.cos((la1 + la2) / 2), la2 - la1));
  const dest = (la, lo, brg, d) => [la + d * Math.cos(brg) / RE, lo + d * Math.sin(brg) / (RE * Math.cos(la))];
  const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

  /* ---------- the aircraft: our own designs, not real makes ---------- */
  const AC = {
    kestrel:{ id:'kestrel', n:'Kestrel', kind:'Trainer', blurb:'A friendly two-seat trainer. Easy to fly and happy on short runways.', vs:25, vsf:21, vc:50, A0:3.2, Pm:118, a:4.0e-4, b:600, roll:1.15, pitch:.42, gear:1.6, water:false, c1:'#FE4D02', c2:'#FFF6E6' },
    puffin:{ id:'puffin', n:'Puffin', kind:'Seaplane', blurb:'Floats and wheels: it lands on lochs, lakes, the sea and runways.', vs:27, vsf:23, vc:50, A0:3.0, Pm:122, a:4.6e-4, b:680, roll:.95, pitch:.38, gear:2.05, water:true, c1:'#F0B913', c2:'#FFF6E6' }
  };

  /* ---------- real places. Runway ends are from OurAirports (public domain); a draft for a teacher to check. ---------- */
  const AIRPORTS = [
    { id:'EGLC', n:'London City', where:'beside the River Thames', rw:[51.505576, 0.044333, 51.504894, 0.066026], w:30, ends:['09', '27'], from:1 },
    { id:'EGPH', n:'Edinburgh', where:'near the Forth bridges', rw:[55.944, -3.39014, 55.955898, -3.35506], w:45, ends:['06', '24'], from:0 },
    { id:'EGCC', n:'Manchester', where:'next to the Peak District', rw:[53.3451, -2.29274, 53.3624, -2.25714], w:45, ends:['05L', '23R'], from:0 },
    { id:'EGFF', n:'Cardiff', where:'on the South Wales coast', rw:[51.401501, -3.35868, 51.3918, -3.32799], w:45, ends:['12', '30'], from:1 },
    { id:'EGAC', n:'Belfast City', where:'on the shore of Belfast Lough', rw:[54.611401, -5.88072, 54.624901, -5.86443], w:45, ends:['04', '22'], from:0 },
    { id:'EIDW', n:'Dublin', where:'north of the city, near the Irish Sea', rw:[53.42243, -6.29007, 53.4203, -6.25058], w:45, ends:['10R', '28L'], from:1 }
  ];
  /* places to start on water (the seaplane). Checked against the height data: these points are open water. */
  const WATER = [
    { id:'lomond', n:'Loch Lomond', where:'Scotland', lat:56.208, lon:-4.695, hdg:172 },
    { id:'windermere', n:'Windermere', where:'the Lake District', lat:54.385, lon:-2.934, hdg:187 }
  ];
  /* big lakes, as circles, so a wheels-only aircraft isn't allowed to "land" on them */
  const LAKES = [[56.208, -4.695, 350], [56.072, -4.585, 2300], [56.033, -4.613, 900], [56.118, -4.62, 1500], [56.16, -4.657, 550], [56.2, -4.693, 500], [56.25, -4.7, 380], [54.383, -2.933, 550], [54.354, -2.935, 380], [54.325, -2.945, 330], [54.6, -6.4, 9000], [57.3, -4.45, 700]];
  const LABELS = [   /* names that float over the real place while you fly near it */
    ['Tower Bridge', 51.5055, -0.0754], ['The O2', 51.503, 0.0032], ['Canary Wharf', 51.5049, -0.0195], ['London Eye', 51.5033, -0.1195], ['Battersea Power Station', 51.482, -0.1446],
    ['Forth Bridge', 56.0006, -3.3886], ['Edinburgh Castle', 55.9486, -3.1999], ['Arthur’s Seat', 55.9441, -3.1618], ['Cramond Island', 55.992, -3.292],
    ['Luss', 56.101, -4.637], ['Ben Lomond', 56.19, -4.633], ['Balloch', 56.003, -4.584], ['Ambleside', 54.432, -2.962], ['Grasmere', 54.45, -3.02], ['Langdale Pikes', 54.456, -3.102],
    ['Scafell Pike', 54.4542, -3.2115], ['Wastwater', 54.439, -3.295], ['Belfast Lough', 54.68, -5.76], ['Snowdon (Yr Wyddfa)', 53.0685, -4.0763], ['Ben Nevis', 56.7969, -5.0036]
  ];
  /* ---------- missions: short, kind, and all of them can be flown by the autopilot (one star) ---------- */
  const MISSIONS = [
    { id:'first', n:'First flight', where:'Edinburgh', mins:9, ac:'kestrel', tod:'day', blurb:'Take off from Edinburgh, cross the Forth Bridge, then fly over the castle to Arthur’s Seat.',
      start:{ ap:'EGPH' }, end:'rings', rings:[[55.965, -3.327, 220], [56.0006, -3.3886, 380, 'Forth Bridge'], [55.992, -3.292, 380, 'Cramond Island'], [55.9486, -3.1999, 420, 'Edinburgh Castle'], [55.9441, -3.1618, 470, 'Arthur’s Seat']] },
    { id:'thames', n:'Thames tour', where:'London', mins:5, ac:'kestrel', tod:'evening', blurb:'Take off from London City and follow the river past Tower Bridge and the London Eye.',
      start:{ ap:'EGLC' }, end:'rings', rings:[[51.503, 0.0032, 260, 'The O2'], [51.5049, -0.0195, 360, 'Canary Wharf'], [51.5055, -0.0754, 320, 'Tower Bridge'], [51.5033, -0.1195, 320, 'London Eye'], [51.482, -0.1446, 320, 'Battersea Power Station']] },
    { id:'loch', n:'Loch Lomond delivery', where:'Scotland', mins:8, ac:'puffin', tod:'day', blurb:'Take the seaplane down the loch with the post, and land on the water by Balloch.',
      start:{ water:'lomond' }, end:'water', zone:[56.033, -4.613, 800, 'Balloch bay'], rings:[[56.16, -4.657, 260], [56.118, -4.62, 300, 'Luss'], [56.072, -4.585, 220]] },
    { id:'lakes', n:'Mountain run', where:'the Lake District', mins:10, ac:'kestrel', tod:'morning', blurb:'Start high over Windermere and climb past the Langdale Pikes to England’s highest mountain.',
      start:{ air:[54.36, -2.935, 650, 350] }, end:'rings', rings:[[54.42, -2.965, 560, 'Ambleside'], [54.45, -3.02, 650, 'Grasmere'], [54.456, -3.102, 980, 'Langdale Pikes'], [54.4542, -3.2115, 1230, 'Scafell Pike'], [54.439, -3.295, 700, 'Wastwater']] },
    { id:'belfast', n:'Landing challenge', where:'Belfast City', mins:4, ac:'kestrel', tod:'day', blurb:'You are lined up over Belfast Lough. Follow the rings down and land gently on the runway.',
      start:{ final:['EGAC', 1, 7000] }, end:'runway', target:['EGAC', 1], rings:'approach' }
  ];
  const TOD = { morning:['Morning', '2026-06-21T06:30:00Z'], day:['Midday', '2026-06-21T11:30:00Z'], evening:['Golden evening', '2026-06-21T18:30:00Z'] };

  /* ---------- saved on this device only ---------- */
  const KEY = 'fabair-v1-' + (CODE || 'guest');
  const SAVE = (() => { let s = null; try{ s = JSON.parse(localStorage.getItem(KEY) || 'null'); }catch(e){} s = s && s.v === 1 ? s : { v:1 };
    s.best = s.best || {}; s.log = s.log || { flights:0, secs:0, landings:0, km:0, places:{} }; s.set = Object.assign({ assist:'easy', stick:'simple', quality:'auto' }, s.set || {}); return s; })();
  const save = () => { try{ localStorage.setItem(KEY, JSON.stringify(SAVE)); }catch(e){} };
  const SET = SAVE.set;
  const totalPts = () => MISSIONS.reduce((t, m) => t + ((SAVE.best[m.id] || {}).pts || 0), 0);
  const starsOf = pts => pts >= 900 ? 3 : pts >= 600 ? 2 : pts > 0 ? 1 : 0;

  /* ---------- the map pack: hills (one picture per block, height in metres in the red and green channels) ---------- */
  const BASE = 'fabair/', PACKDIR = BASE + 'pack/';
  const PK = { bx0:30, bx1:32, by0:18, by1:21, img:{ 5:[15, 16, 9, 10], 6:[30, 32, 18, 21], 7:[60, 64, 37, 43], 8:[120, 129, 75, 87] } };
  const BLOCKS = {}, GN = 65536;      /* the world as a grid of 65,536 height samples each way (about 350 m apart over the UK) */
  let rcv = null;
  const pixels = (img, w, h) => { if(!rcv){ rcv = document.createElement('canvas'); } rcv.width = w; rcv.height = h; const g = rcv.getContext('2d', { willReadFrequently:true }); g.drawImage(img, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
  const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => rej(new Error('img ' + src)); im.src = src; });
  function loadBlock(bx, by){
    const k = bx + '_' + by; if(BLOCKS[k]) return BLOCKS[k].p;
    const inPack = bx >= PK.bx0 && bx <= PK.bx1 && by >= PK.by0 && by <= PK.by1, B = BLOCKS[k] = { a:null, p:null };
    B.p = !inPack ? Promise.resolve(null) : loadImg(PACKDIR + 't6_' + bx + '_' + by + '.png').then(im => { const d = pixels(im, 1024, 1024), a = new Uint16Array(1048576); for(let i = 0; i < 1048576; i++) a[i] = d[i * 4] * 256 + d[i * 4 + 1]; B.a = a; return a; }).catch(() => null);
    return B.p;
  }
  const samp = (gx, gy) => { const B = BLOCKS[(gx >> 10) + '_' + (gy >> 10)]; if(!B){ loadBlock(gx >> 10, gy >> 10); return undefined; } return B.a ? B.a[((gy & 1023) << 10) | (gx & 1023)] : (B.a === null && B.done ? 0 : 0); };
  const gxOf = lon => (lon + PI) / (2 * PI) * GN, gyOf = lat => (1 - Math.asinh(Math.tan(lat)) / PI) / 2 * GN;
  /* the pack's height at a place, smoothed between samples (0 where the pack has nothing: the sea, or beyond the UK and Ireland) */
  function packElev(lat, lon){
    const fx = gxOf(lon) - .5, fy = gyOf(lat) - .5, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const a = samp(x0, y0), b = samp(x0 + 1, y0), c = samp(x0, y0 + 1), d = samp(x0 + 1, y0 + 1);
    if(a === undefined || b === undefined || c === undefined || d === undefined) return 0;
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  }
  const preloadPack = (lat, lon) => { const bx = Math.floor(gxOf(lon)) >> 10, by = Math.floor(gyOf(lat)) >> 10, P = []; for(let i = -1; i <= 1; i++) for(let j = -1; j <= 1; j++) P.push(loadBlock(bx + i, by + j)); return Promise.all(P); };

  /* ---------- the flying model ---------- */
  const S = { spec:AC.kestrel, lat:0, lon:0, alt:0, V:0, psi:0, th:0, ph:0, gam:0, thr:0, flaps:0, brake:0, onGround:true, wet:false, gnd:0, t:0, km:0, vs:0, stall:false, boost:false, land:null, air:0 };
  const IN = { x:0, y:0, kx:0, ky:0, kthr:0, brake:false };      /* the stick: x right, y up (pull back); from keys, touch or a gamepad */
  const AP = { on:false, mode:'', stage:0, tgt:null, used:false };
  let W = null, C = null, CARTO = null;                           /* the Cesium widget, once there is one */
  const events = [];                                              /* things that happened this step, for the mission and the display */
  const emit = (k, d) => events.push([k, d || null]);
  function groundAt(lat, lon){
    if(W){ CARTO.latitude = lat; CARTO.longitude = lon; CARTO.height = 0; const h = W.scene.globe.getHeight(CARTO); if(h !== undefined) return h; }
    return packElev(lat, lon);
  }
  const rwInfo = (ap, end) => { const r = ap.rw, a = end ? [r[2], r[3]] : [r[0], r[1]], b = end ? [r[0], r[1]] : [r[2], r[3]];
    const la = a[0] * D2R, lo = a[1] * D2R, lb = b[0] * D2R, ob = b[1] * D2R; return { ap, end, lat:la, lon:lo, lat2:lb, lon2:ob, hdg:bearing(la, lo, lb, ob), len:distM(la, lo, lb, ob), w:ap.w, name:ap.n + ' runway ' + ap.ends[end] }; };
  /* what is under the aircraft: a runway, water, or land */
  function surface(lat, lon, gnd){
    for(const ap of AIRPORTS){ const r = rwInfo(ap, 0), d = distM(r.lat, r.lon, lat, lon); if(d > r.len + 400) continue;
      const b = wrapPi(bearing(r.lat, r.lon, lat, lon) - r.hdg), along = d * Math.cos(b), off = d * Math.sin(b);
      if(along > -30 && along < r.len + 30 && Math.abs(off) < r.w / 2 + 12) return { k:'runway', ap, off:Math.abs(off) }; }
    for(const L of LAKES) if(distM(L[0] * D2R, L[1] * D2R, lat, lon) < L[2]) return { k:'water' };
    if(gnd < .6 && packElev(lat, lon) < .6) return { k:'water' };
    return { k:'land' };
  }
  const thrust = (a, thr, V) => thr * Math.min(a.A0, a.Pm / Math.max(V, 1));
  function simStep(dt){
    const a = S.spec, easy = SET.assist === 'easy'; let sx = IN.x, sy = IN.y, brake = IN.brake;
    if(AP.on){ const c = apControl(dt); sx = c.x; sy = c.y; S.thr = c.thr; brake = c.brake; if(c.flaps !== undefined) S.flaps = c.flaps; }
    else S.thr = clamp(S.thr + IN.kthr * .6 * dt, 0, 1);
    const vsE = S.flaps ? a.vsf : a.vs, gnd = groundAt(S.lat, S.lon); S.gnd = gnd; S.t += dt;
    let V = S.V, thr = S.thr; S.boost = false;
    if(S.onGround){
      S.ph *= Math.max(0, 1 - 6 * dt); S.gam = 0;
      S.psi = wrap(S.psi + sx * .55 * clamp(V / 6, 0, 1) * (V < 25 ? 1 : 25 / V) * dt);
      const canRot = V > vsE * .9; S.th = clamp(S.th + (canRot ? sy * a.pitch : -S.th * 2.5) * dt, 0, 13 * D2R);
      const autoBrake = easy && S.land && thr < .1;
      let acc = thrust(a, thr, V) - a.a * (1 + .5 * S.flaps) * V * V - (V > .05 ? (S.wet ? .5 + .0012 * V * V : .28) : 0) - ((brake || autoBrake) && V > .05 ? (S.wet ? 2.2 : 4.5) : 0);
      V = Math.max(0, V + acc * dt);
      if(thr > .35 && !brake && ((V > vsE * 1.08 && S.th > 4 * D2R) || (easy && V > vsE * 1.3))){ S.onGround = false; S.wet = false; S.gam = 3 * D2R; S.th = Math.max(S.th, 7 * D2R); S.land = null; S.air = 0; emit('takeoff'); }
      S.alt = gnd + a.gear; S.stall = false;
      if(S.land && !S.land.done && V < .8){ S.land.done = true; S.land.lat = S.lat; S.land.lon = S.lon; emit('stopped', S.land); }
    } else {
      S.air += dt;
      const rollMax = (easy ? 45 : 70) * D2R, pitchMax = (easy ? 20 : 35) * D2R;
      let pr = sx * a.roll; if(Math.abs(sx) < .05) pr -= S.ph * (easy ? 1.3 : .25);
      S.ph = clamp(S.ph + pr * dt, -rollMax, rollMax);
      const n = 1 / Math.max(.35, Math.cos(S.ph)), vst = vsE * Math.sqrt(n);
      S.stall = !easy && V < vst;
      let th = S.th + (S.stall ? Math.min(sy, 0) : sy) * a.pitch * dt, slow = V < vst * 1.15;      /* stalled: pulling back does nothing until the speed returns */
      if(!easy && Math.abs(sy) < .05 && V < vst * 1.3 && th > 3 * D2R) th -= (th - 3 * D2R) * .9 * dt;      /* slow with the stick let go: the nose settles by itself, as a real trainer's does */
      if(easy && slow){ thr = Math.max(thr, .95); S.boost = true; th = Math.min(th, S.th > 3 * D2R ? S.th - 6 * D2R * dt : th); }     /* Easy: add power and ease the nose down; it can't stall */
      const alpha = Math.min(16 * D2R, 15 * D2R * (vsE / Math.max(V, 10)) * (vsE / Math.max(V, 10)) * n);
      let gamT = th - alpha;
      if(S.stall){ th -= 18 * D2R * dt; gamT = Math.min(gamT, -6 * D2R) - (1 - V / vst) * 45 * D2R; }
      S.th = clamp(th, -pitchMax, pitchMax);
      S.gam += (gamT - S.gam) * Math.min(1, 2.6 * dt);
      S.psi = wrap(S.psi + G0 * Math.tan(S.ph) / Math.max(V, 15) * dt);
      const drag = a.a * (1 + .5 * S.flaps) * V * V + a.b * n * n / Math.max(V * V, 100);
      V = Math.max(8, V + (thrust(a, thr, V) - drag - G0 * Math.sin(S.gam)) * dt);
      S.alt += V * Math.sin(S.gam) * dt;
      if(S.alt <= gnd + a.gear && S.air > .4){
        const ahead = dest(S.lat, S.lon, S.psi, 40), slope = Math.atan2(groundAt(ahead[0], ahead[1]) - gnd, 40), sink = V * Math.sin(slope - S.gam);
        const sf = surface(S.lat, S.lon, gnd), steep = S.th < -9 * D2R || Math.abs(S.ph) > 25 * D2R || slope > 12 * D2R;
        if(sf.k === 'water' && !a.water) emit('oops', 'water');
        else if(sink > 5.5 || steep) emit('oops', slope > 12 * D2R ? 'hill' : 'hard');
        else if(sink > 3.2){ S.alt = gnd + a.gear + .3; S.gam = 2.5 * D2R; V *= .97; emit('bounce'); }
        else { S.onGround = true; S.wet = sf.k === 'water'; S.gam = 0; S.ph = 0; S.th = clamp(S.th, 0, 3 * D2R); S.alt = gnd + a.gear;
          S.land = { sink, k:sf.k, ap:sf.ap ? sf.ap.id : '', off:sf.off || 0, done:false }; emit('touchdown', S.land); }
      }
    }
    S.vs = S.onGround ? 0 : V * Math.sin(S.gam); S.V = V;
    const d = V * Math.cos(S.gam) * dt; S.km += d / 1000;
    S.lat += d * Math.cos(S.psi) / RE; S.lon += d * Math.sin(S.psi) / (RE * Math.cos(S.lat));
  }
  /* the autopilot: flies to the next ring, lands on a runway or the mission's water, or just holds height and heading */
  const CMD = { x:0, y:0, thr:0, brake:false, flaps:undefined };
  function flyTo(tla, tlo, talt, vt, course){
    const a = S.spec, vsE = S.flaps ? a.vsf : a.vs, want = course === undefined ? bearing(S.lat, S.lon, tla, tlo) : course;
    const bank = clamp(wrapPi(want - S.psi) * 1.5, -.45, .45); CMD.x = clamp((bank - S.ph) * 2.6, -1, 1);
    const vsT = clamp((talt - S.alt) * .14, -5, 6), gamT = Math.asin(clamp(vsT / Math.max(S.V, 20), -.2, .2));
    const n = 1 / Math.max(.5, Math.cos(S.ph)), alpha = Math.min(16 * D2R, 15 * D2R * Math.pow(vsE / Math.max(S.V, 10), 2) * n);
    CMD.y = clamp((gamT + alpha - S.th) * 3.2, -1, 1); CMD.thr = clamp(.55 + (vt - S.V) * .08 + gamT * 4.5, 0, 1); CMD.brake = false; CMD.flaps = undefined;
  }
  function apControl(){
    const a = S.spec; CMD.flaps = undefined;
    if(S.onGround && AP.mode !== 'land'){ CMD.x = 0; CMD.y = S.V > a.vs * 1.02 ? .6 : 0; CMD.thr = 1; CMD.brake = false; return CMD; }      /* take off straight ahead */
    if(AP.mode === 'ring' && AP.tgt){ flyTo(AP.tgt[0], AP.tgt[1], AP.tgt[2], a.vc); return CMD; }
    if(AP.mode === 'land' && AP.tgt){
      const t = AP.tgt, d = distM(S.lat, S.lon, t.lat, t.lon), rel = wrapPi(bearing(t.lat, t.lon, S.lat, S.lon) - (t.hdg + PI)), along = d * Math.cos(rel), off = d * Math.sin(rel), agl = S.alt - a.gear - S.gnd;
      if(S.onGround){ CMD.x = clamp(wrapPi(t.hdg - S.psi) * 2, -1, 1); CMD.y = 0; CMD.thr = 0; CMD.brake = true; CMD.flaps = 1; return CMD; }
      if(AP.stage === 0){ const f = dest(t.lat, t.lon, t.hdg + PI, 4500); flyTo(f[0], f[1], t.elev + 300, a.vc);
        if(distM(S.lat, S.lon, f[0], f[1]) < 900 || (along > 800 && along < 6000 && Math.abs(off) < 400 && Math.abs(wrapPi(t.hdg - S.psi)) < .5)) AP.stage = 1; return CMD; }
      if(AP.stage === 1){ const alt = t.elev + a.gear + Math.max(0, along + 120) * Math.tan(3.2 * D2R);
        flyTo(t.lat, t.lon, alt, a.vsf * 1.3, t.hdg + clamp(off / 220, -.7, .7)); CMD.flaps = 1; if(agl < 5 && along < 500) AP.stage = 2; if(along < -400) AP.stage = 0; return CMD; }
      CMD.x = clamp((clamp(wrapPi(t.hdg - S.psi) * 1.5, -.2, .2) - S.ph) * 2.6, -1, 1); CMD.y = clamp((5 * D2R - S.th) * 3, -1, 1); CMD.thr = agl > 2.5 ? .25 : 0; CMD.brake = false; CMD.flaps = 1; return CMD;
    }
    flyTo(S.lat + Math.cos(AP.hold) * .01, S.lon + Math.sin(AP.hold) * .01 / Math.cos(S.lat), AP.alt, a.vc, AP.hold); return CMD;      /* hold height and heading */
  }
  function landTarget(){      /* where the autopilot would land: the mission's place, else the nearest runway end within 25 km */
    if(M && M.def.end === 'water'){ const z = M.def.zone, la = z[0] * D2R, lo = z[1] * D2R, h = bearing(S.lat, S.lon, la, lo), p = dest(la, lo, h + PI, 350); return { lat:p[0], lon:p[1], hdg:h, elev:groundAt(la, lo) }; }
    let best = null; const pick = (ap, end) => { const r = rwInfo(ap, end), p = dest(r.lat, r.lon, r.hdg, 150), d = distM(S.lat, S.lon, r.lat, r.lon) + Math.abs(wrapPi(r.hdg - bearing(S.lat, S.lon, r.lat, r.lon))) * 3000;
      if(!best || d < best.d) best = { d, lat:p[0], lon:p[1], hdg:r.hdg, elev:groundAt(p[0], p[1]) }; };
    if(M && M.def.end === 'runway'){ pick(AIRPORTS.find(x => x.id === M.def.target[0]), M.def.target[1]); return best; }
    AIRPORTS.forEach(ap => { if(distM(S.lat, S.lon, ap.rw[0] * D2R, ap.rw[1] * D2R) < 25000){ pick(ap, 0); pick(ap, 1); } }); return best;
  }
  function apSet(on){
    AP.on = !!on; if(!on){ AP.mode = ''; return; } AP.used = true; if(M) M.help = true; AP.stage = 0;
    if(M && !M.over && M.i < M.rings.length){ AP.mode = 'ring'; AP.tgt = M.rings[M.i].slice(0, 3).map((v, i) => i < 2 ? v * D2R : v); }
    else { const t = landTarget(); if(t && !(S.onGround && !S.land)){ AP.mode = 'land'; AP.tgt = t; } else { AP.mode = 'hold'; AP.hold = S.psi; AP.alt = Math.max(S.alt, S.gnd + 300); } }
  }

  /* ---------- a flight, and a mission ---------- */
  let M = null, FL = null;      /* the mission being flown (or null in free flight); the flight's own settings */
  function place(cfg){
    const a = AC[cfg.ac] || AC.kestrel; Object.assign(S, { spec:a, V:0, th:0, ph:0, gam:0, thr:0, flaps:0, onGround:true, wet:false, t:0, km:0, vs:0, stall:false, land:null, air:0 });
    AP.on = false; AP.mode = ''; AP.used = false; events.length = 0;
    const s = cfg.start;
    if(s.ap){ const ap = AIRPORTS.find(x => x.id === s.ap), r = rwInfo(ap, s.end === undefined ? ap.from : s.end), p = dest(r.lat, r.lon, r.hdg, 60); S.lat = p[0]; S.lon = p[1]; S.psi = r.hdg; }
    else if(s.water){ const w = WATER.find(x => x.id === s.water); S.lat = w.lat * D2R; S.lon = w.lon * D2R; S.psi = w.hdg * D2R; S.wet = true; }
    else if(s.final){ const ap = AIRPORTS.find(x => x.id === s.final[0]), r = rwInfo(ap, s.final[1]), p = dest(r.lat, r.lon, r.hdg + PI, s.final[2]); S.lat = p[0]; S.lon = p[1]; S.psi = r.hdg;
      S.onGround = false; S.alt = packElev(r.lat, r.lon) + s.final[2] * Math.tan(3.2 * D2R) + 10; S.V = a.vsf * 1.5; S.thr = .45; S.th = 2 * D2R; S.flaps = 1; S.air = 1; }
    else if(s.air){ S.lat = s.air[0] * D2R; S.lon = s.air[1] * D2R; S.alt = s.air[2]; S.psi = s.air[3] * D2R; S.onGround = false; S.V = a.vc; S.thr = .6; S.th = 4 * D2R; S.air = 1; }
    if(S.onGround){ S.gnd = groundAt(S.lat, S.lon); S.alt = S.gnd + a.gear; }
  }
  const RINGR = 75;
  function missionStart(def){
    let rings = def.rings;
    if(rings === 'approach'){ const ap = AIRPORTS.find(x => x.id === def.target[0]), r = rwInfo(ap, def.target[1]), e = packElev(r.lat, r.lon);
      rings = [5000, 3200, 1600].map(d => { const p = dest(r.lat, r.lon, r.hdg + PI, d); return [p[0] * R2D, p[1] * R2D, e + 8 + d * Math.tan(3.2 * D2R)]; }); }
    M = { def, rings, i:0, hit:0, help:false, oops:0, over:false, res:null, prev:[S.lat, S.lon] };
  }
  function missionStep(){
    if(!M || M.over) return;
    if(M.i < M.rings.length){
      const r = M.rings[M.i], la = r[0] * D2R, lo = r[1] * D2R, d = Math.hypot(distM(S.lat, S.lon, la, lo), S.alt - r[2]);
      const course = bearing(M.prev[0], M.prev[1], la, lo), past = distM(la, lo, S.lat, S.lon) * Math.cos(wrapPi(bearing(la, lo, S.lat, S.lon) - course));
      if(d < RINGR * 1.2){ M.hit++; M.i++; M.prev = [la, lo]; emit('ring', { hit:true, i:M.i, label:r[3] || '' }); }
      else if(past > 450){ M.i++; M.prev = [la, lo]; emit('ring', { hit:false, i:M.i }); }
      if(AP.on && AP.mode === 'ring') apSet(true);
      if(M.i >= M.rings.length && M.def.end === 'rings') missionEnd(null);
    }
  }
  function missionEnd(land){
    const def = M.def, n = M.rings.length, frac = n ? M.hit / n : 1; let pts, right = true, note = '';
    if(def.end === 'rings') pts = Math.round(1000 * frac);
    else {
      let acc = 40; right = false;
      if(def.end === 'runway'){ right = land.k === 'runway' && land.ap === def.target[0]; acc = land.off < 5 ? 150 : land.off < 12 ? 90 : 40; }
      else { const z = def.zone, dz = distM(z[0] * D2R, z[1] * D2R, land.lat, land.lon); right = land.k === 'water' && dz < z[2]; acc = dz < z[2] * .4 ? 150 : dz < z[2] * .75 ? 90 : 40; }
      const smooth = land.sink < 1.2 ? 250 : land.sink < 2 ? 170 : 90; note = land.sink < 1.2 ? 'A beautifully smooth landing.' : land.sink < 2 ? 'A good, firm landing.' : 'Down safely. A bit of a bump!';
      pts = Math.round(300 * frac) + (right ? 300 + smooth + acc : 0);
    }
    pts = Math.max(100, pts - 100 * M.oops); if(M.help) pts = Math.min(pts, 400);
    const stars = starsOf(pts), was = (SAVE.best[def.id] || {}).pts || 0;
    if(pts > was) SAVE.best[def.id] = { pts, stars };
    M.over = true; M.res = { pts, stars, right, note, best:pts > was, hit:M.hit, n, help:M.help }; AP.on = false; save(); report(); emit('missionEnd', M.res);
  }
  /* pilot points go to the Hall of Fame on this device (shared boards arrive with online saving) */
  function report(){ try{ const P = EMBED ? window.parent : null; if(P && P.FabScores && totalPts() > 0) P.FabScores.add('fabair', totalPts(), { level:MISSIONS.filter(m => SAVE.best[m.id]).length }); }catch(e){} }
  function logFlight(){ const L = SAVE.log; L.flights++; L.secs += Math.round(S.t); L.km += Math.round(S.km); save(); }

  /* ---------- the world: a CesiumJS globe, loaded only when the first flight starts ---------- */
  const QL = { lite:{ rs:.6, sse:5, msaa:1, maxT:12, clouds:8, cache:60 }, balanced:{ rs:.8, sse:3, msaa:1, maxT:13, clouds:20, cache:100 }, full:{ rs:1, sse:2, msaa:4, maxT:13, clouds:34, cache:160 } };
  let QN = SET.quality !== 'auto' && QL[SET.quality] ? SET.quality : ((navigator.maxTouchPoints > 0 || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4) ? 'balanced' : 'full');
  /* Sharper pictures stream from two outside map servers (EOX in Austria, Amazon's open data). That would be the first time the Fab App asks a
     child's device to contact anyone but the app itself, so it is OFF until BMF decides (data protection). A grown-up can switch it on for one
     device by opening the app once with ?sharpmaps=1 on the end of its address (or ?sharpmaps=0 to switch it off again). */
  const SHARP = (() => { try{ let q = Q.get('sharp'); if(q === null && EMBED) q = new URLSearchParams(window.parent.location.search).get('sharpmaps');
    if(q === '1') localStorage.setItem('fab-air-sharp', 'on'); else if(q === '0') localStorage.removeItem('fab-air-sharp'); return localStorage.getItem('fab-air-sharp') === 'on'; }catch(e){ return false; } })();
  const NET = { ok:SHARP && navigator.onLine !== false, fails:0, at:0 };
  const netFail = () => { if(++NET.fails >= 5 && NET.ok){ NET.ok = false; NET.at = Date.now(); } };
  const netOk = () => { NET.fails = 0; NET.ok = true; };
  const EOX = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/', AWS = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/';
  setInterval(() => { if(SHARP && !NET.ok && Date.now() - NET.at > 20000 && navigator.onLine !== false){ NET.at = Date.now(); fetch(EOX + '0/0/0.jpg', { cache:'no-store' }).then(r => { if(r.ok) netOk(); }).catch(() => {}); } }, 5000);
  let CES = null;
  function loadCesium(onStep){      /* the library is stored in two halves (each under the upload limit) and joined here */
    if(CES) return CES; window.CESIUM_BASE_URL = new URL(BASE + 'cesium/', location.href).href; let n = 0;
    CES = Promise.all(['a', 'b'].map(p => fetch(BASE + 'cesium/cesium.' + p + '.js').then(r => { if(!r.ok) throw new Error('library'); return r.arrayBuffer(); }).then(b => { onStep && onStep(++n); return b; })))
      .then(bufs => new Promise((res, rej) => { const s = document.createElement('script'); s.src = URL.createObjectURL(new Blob(bufs, { type:'text/javascript' })); s.onload = () => window.Cesium ? res(window.Cesium) : rej(new Error('library')); s.onerror = () => rej(new Error('library')); document.head.appendChild(s); }));
    CES.catch(() => { CES = null; }); return CES;
  }
  /* hills for one map square. Up to level 10 the pack answers; finer squares stream from the open terrain tiles, and fall back to the pack. */
  const FLAT = new Float32Array(65 * 65);
  const inPack = (x, y, L) => { if(L < 5) return false; const s = L - 6, bx0 = s >= 0 ? x >> s : x << -s, by0 = s >= 0 ? y >> s : y << -s, w = s >= 0 ? 0 : (1 << -s) - 1; return bx0 + w >= PK.bx0 && bx0 <= PK.bx1 && by0 + w >= PK.by0 && by0 <= PK.by1; };
  async function packTile(x, y, L){
    const out = new Float32Array(4225);
    if(L <= 10){ const s = 1 << (10 - L), gx0 = x * 64 * s, gy0 = y * 64 * s, P = [];
      for(let bx = gx0 >> 10; bx <= (gx0 + 64 * s - 1) >> 10; bx++) for(let by = gy0 >> 10; by <= (gy0 + 64 * s - 1) >> 10; by++) P.push(loadBlock(bx, by));
      await Promise.all(P); const mx = gx0 + 64 * s - 1, my = gy0 + 64 * s - 1;
      for(let j = 0; j < 65; j++) for(let i = 0; i < 65; i++) out[j * 65 + i] = samp(Math.min(gx0 + i * s, mx), Math.min(gy0 + j * s, my)) || 0;
    } else { const k = 1 / (1 << (L - 10)), fx0 = x * 64 * k, fy0 = y * 64 * k; await Promise.all([loadBlock(Math.floor(fx0) >> 10, Math.floor(fy0) >> 10), loadBlock(Math.floor(fx0 + 64 * k + 1) >> 10, Math.floor(fy0 + 64 * k + 1) >> 10)]);
      for(let j = 0; j < 65; j++) for(let i = 0; i < 65; i++){ const fx = fx0 + i * k, fy = fy0 + j * k, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
        out[j * 65 + i] = ((samp(x0, y0) || 0) * (1 - tx) + (samp(x0 + 1, y0) || 0) * tx) * (1 - ty) + ((samp(x0, y0 + 1) || 0) * (1 - tx) + (samp(x0 + 1, y0 + 1) || 0) * tx) * ty; } }
    return out;
  }
  async function liveTile(x, y, L){
    const r = await fetch(AWS + L + '/' + x + '/' + y + '.png'); if(!r.ok) throw new Error('terrain');
    const bmp = await createImageBitmap(await r.blob(), { premultiplyAlpha:'none', colorSpaceConversion:'none' }), d = pixels(bmp, 256, 256), out = new Float32Array(4225); bmp.close && bmp.close();
    for(let j = 0; j < 65; j++) for(let i = 0; i < 65; i++){ const p = (Math.round(j * 255 / 64) * 256 + Math.round(i * 255 / 64)) * 4; out[j * 65 + i] = Math.max(0, d[p] * 256 + d[p + 1] + d[p + 2] / 256 - 32768); }
    return out;
  }
  function terrain(x, y, L){
    const pk = inPack(x, y, L);
    if(L < 5 || (pk && L <= 10)) return L < 5 ? FLAT : packTile(x, y, L);
    if(!NET.ok) return pk ? packTile(x, y, L) : FLAT;
    return liveTile(x, y, L).then(a => { netOk(); return a; }, () => { netFail(); return pk ? packTile(x, y, L) : FLAT; });
  }
  /* satellite pictures for one map square: cut from the pack when it has them, else streamed */
  const PIMG = new Map();
  const packPic = src => { let p = PIMG.get(src); if(!p){ p = loadImg(src); PIMG.set(src, p); if(PIMG.size > 14) PIMG.delete(PIMG.keys().next().value); } return p; };
  function packImage(x, y, z){
    let src, d, px, py;
    if(z <= 4){ const pz = Math.max(0, z - 2); d = z - pz; px = x >> d; py = y >> d; src = 'w' + pz + '_' + px + '_' + py; }
    else if(z <= 10){ const pz = Math.max(5, z - 2), R = PK.img[pz]; d = z - pz; px = x >> d; py = y >> d; if(px < R[0] || px > R[1] || py < R[2] || py > R[3]) return null; src = 's' + pz + '_' + px + '_' + py; }
    else return null;
    const size = 1024 >> d, big = z < 2 ? 1024 : size;      /* levels 0 and 1 shrink a whole world picture */
    return packPic(PACKDIR + src + '.jpg').then(im => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently:true });
      if(z < 2 && d === 0) g.drawImage(im, 0, 0, 1024, 1024, 0, 0, 256, 256); else g.drawImage(im, (x - (px << d)) * size, (y - (py << d)) * size, size, size, 0, 0, 256, 256); return c; });
  }
  const V3 = () => new C.Cartesian3(), sENU = { m:null }, T = {};
  let plane = null, prop = null, ringEnts = [], zoneEnts = [], clouds = null, worldP = null;
  function world(onStep){
    if(worldP) return worldP;
    worldP = loadCesium(onStep).then(Ces => {
      C = Ces; CARTO = new C.Cartographic(); try{ C.CreditDisplay.cesiumCredit = new C.Credit('CesiumJS'); }catch(e){}
      const tp = new C.CustomHeightmapTerrainProvider({ width:65, height:65, tilingScheme:new C.WebMercatorTilingScheme(), callback:terrain });
      tp.getTileDataAvailable = (x, y, L) => L <= QL[QN].maxT;
      const q = QL[QN];
      W = new C.CesiumWidget('globe', { baseLayer:false, terrainProvider:tp, skyBox:false, skyAtmosphere:new C.SkyAtmosphere(), scene3DOnly:true, shouldAnimate:false, msaaSamples:q.msaa, creditContainer:$('cesCred'),
        contextOptions:{ webgl:{ powerPreference:'high-performance', alpha:false } } });
      const sc = W.scene; sc.screenSpaceCameraController.enableInputs = false; sc.globe.depthTestAgainstTerrain = true; sc.globe.enableLighting = true; sc.highDynamicRange = false;
      sc.globe.baseColor = C.Color.fromCssColorString('#16324f'); sc.backgroundColor = C.Color.fromCssColorString('#8fc3ea'); if(sc.moon) sc.moon.show = false; sc.fog.enabled = true;
      const live = new C.UrlTemplateImageryProvider({ url:EOX + '{z}/{y}/{x}.jpg', maximumLevel:14, credit:'Sentinel-2 cloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)' });
      const streamed = live.requestImage.bind(live);
      live.requestImage = function(x, y, z, req){ const p = packImage(x, y, z); if(p) return p; if(!NET.ok) return Promise.reject(new Error('offline'));
        const r = streamed(x, y, z, req); if(r) r.then(netOk, netFail); return r; };
      live.errorEvent.addEventListener(() => {});
      sc.imageryLayers.addImageryProvider(live);
      ['m', 'mm', 'a', 'b', 'c', 'd', 'e', 'f', 'g'].forEach(k => { T[k] = V3(); }); sENU.m = new C.Matrix4(); T.r3 = new C.Matrix3(); T.mod = new C.Matrix4();
      LABELS.forEach(L => W.entities.add({ position:C.Cartesian3.fromDegrees(L[2], L[1], packElev(L[1] * D2R, L[2] * D2R) + 120), label:{ text:L[0], font:'600 15px sans-serif', fillColor:C.Color.WHITE, outlineColor:C.Color.fromCssColorString('#2B1A12'), outlineWidth:4,
        style:C.LabelStyle.FILL_AND_OUTLINE, distanceDisplayCondition:new C.DistanceDisplayCondition(0, 14000), scaleByDistance:new C.NearFarScalar(1500, 1, 14000, .6), disableDepthTestDistance:Number.POSITIVE_INFINITY } }));
      applyQuality(); sc.preRender.addEventListener(frame);
      return W;
    });
    worldP.catch(() => { worldP = null; });
    return worldP;
  }
  function applyQuality(){ if(!W) return; const q = QL[QN], sc = W.scene; W.resolutionScale = q.rs; sc.globe.maximumScreenSpaceError = q.sse; sc.globe.tileCacheSize = q.cache; try{ sc.msaaSamples = q.msaa; }catch(e){} }
  /* the aircraft, made from simple shapes in Fab colours. x is forwards, y is left, z is up. */
  function buildPlane(a){
    const sc = W.scene; if(plane){ sc.primitives.remove(plane); sc.primitives.remove(prop); }
    const VF = C.PerInstanceColorAppearance.VERTEX_FORMAT, INK = '#2B1A12', L = [];
    const at = (x, y, z) => C.Matrix4.fromTranslation(new C.Cartesian3(x, y, z));
    const add = (geom, m, css) => L.push(new C.GeometryInstance({ geometry:geom, modelMatrix:m, attributes:{ color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(css)) } }));
    const ell = (rx, ry, rz) => new C.EllipsoidGeometry({ radii:new C.Cartesian3(rx, ry, rz), vertexFormat:VF, stackPartitions:14, slicePartitions:14 });
    const box = (dx, dy, dz) => C.BoxGeometry.fromDimensions({ dimensions:new C.Cartesian3(dx, dy, dz), vertexFormat:VF });
    add(ell(3.5, .62, .72), at(0, 0, 0), a.c1); add(ell(.75, .56, .6), at(2.95, 0, -.04), INK); add(ell(1.15, .6, .5), at(.95, 0, .36), '#27455f');
    add(box(1.55, 10.6, .16), at(.55, 0, .82), a.c2); add(box(1.56, 1.1, .17), at(.55, 4.9, .82), a.c1); add(box(1.56, 1.1, .17), at(.55, -4.9, .82), a.c1);
    add(box(.95, 3.5, .1), at(-3.05, 0, .18), a.c2); add(box(1.2, .1, 1.35), at(-3.0, 0, .8), a.c1); add(box(.5, .11, .5), at(-3.25, 0, 1.2), a.c2);
    if(a.water){ [1.35, -1.35].forEach(y => { add(ell(2.7, .36, .34), at(.45, y, -1.68), a.c2); add(box(.12, .12, 1.1), at(1.3, y, -1.0), INK); add(box(.12, .12, 1.1), at(-.5, y, -1.0), INK); }); }
    else { [.95, -.95].forEach(y => { add(box(.1, .1, .95), at(.8, y, -.85), INK); add(ell(.32, .13, .32), at(.8, y, -1.28), INK); }); add(box(.1, .1, .8), at(2.5, 0, -.9), INK); add(ell(.28, .12, .28), at(2.5, 0, -1.32), INK); }
    plane = sc.primitives.add(new C.Primitive({ geometryInstances:L, appearance:new C.PerInstanceColorAppearance({ translucent:false, closed:true }), asynchronous:false }));
    const pm = C.Matrix4.multiply(at(3.72, 0, -.04), C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationY(PI / 2)), new C.Matrix4());
    prop = sc.primitives.add(new C.Primitive({ geometryInstances:[new C.GeometryInstance({ geometry:new C.CylinderGeometry({ length:.04, topRadius:1.05, bottomRadius:1.05, vertexFormat:VF }), modelMatrix:pm,
      attributes:{ color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(INK).withAlpha(.22)) } })], appearance:new C.PerInstanceColorAppearance({ translucent:true, flat:true }), asynchronous:false }));
  }
  function circle(lat, lon, alt, rad, hdg, flat){      /* a ring across the flight path, or (flat) a circle lying on the water */
    const enu = C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromRadians(lon, lat, alt)), pts = [];
    for(let i = 0; i <= 40; i++){ const t = i / 40 * 2 * PI, h = Math.cos(t) * rad, v = Math.sin(t) * rad;
      const p = flat ? new C.Cartesian3(h, v, 0) : new C.Cartesian3(Math.cos(hdg) * h, -Math.sin(hdg) * h, v); pts.push(C.Matrix4.multiplyByPoint(enu, p, new C.Cartesian3())); }
    return pts;
  }
  const glow = (css, a) => new C.PolylineGlowMaterialProperty({ glowPower:.25, color:C.Color.fromCssColorString(css).withAlpha(a) });
  function buildMarks(){
    ringEnts.concat(zoneEnts).forEach(e => W.entities.remove(e)); ringEnts = []; zoneEnts = []; if(!M) return;
    let prev = [S.lat, S.lon];
    M.rings.forEach(r => { const la = r[0] * D2R, lo = r[1] * D2R; ringEnts.push(W.entities.add({ polyline:{ positions:circle(la, lo, r[2], RINGR, bearing(prev[0], prev[1], la, lo)), width:5, arcType:C.ArcType.NONE, material:glow('#F0B913', .7) } })); prev = [la, lo]; });
    const lab = (la, lo, h, text) => zoneEnts.push(W.entities.add({ position:C.Cartesian3.fromRadians(lo, la, h), label:{ text, font:'700 17px sans-serif', fillColor:C.Color.fromCssColorString('#FFD483'), outlineColor:C.Color.fromCssColorString('#2B1A12'), outlineWidth:4,
      style:C.LabelStyle.FILL_AND_OUTLINE, disableDepthTestDistance:Number.POSITIVE_INFINITY } }));
    if(M.def.end === 'water'){ const z = M.def.zone, la = z[0] * D2R, lo = z[1] * D2R, e = groundAt(la, lo);
      zoneEnts.push(W.entities.add({ polyline:{ positions:circle(la, lo, e + 3, z[2], 0, true), width:6, arcType:C.ArcType.NONE, material:glow('#FE4D02', .9) } })); lab(la, lo, e + 90, 'Land here: ' + z[3]); }
    if(M.def.end === 'runway'){ const r = rwInfo(AIRPORTS.find(x => x.id === M.def.target[0]), M.def.target[1]); lab(r.lat, r.lon, packElev(r.lat, r.lon) + 60, 'Land here: runway ' + r.ap.ends[r.end]); }
    paintRings();
  }
  function paintRings(){ if(!W || !M) return; ringEnts.forEach((e, i) => { e.show = i >= M.i; if(i === M.i){ e.polyline.width = 9; e.polyline.material = glow('#FE4D02', 1); } }); }
  function buildClouds(){
    try{ const sc = W.scene; if(clouds) sc.primitives.remove(clouds); clouds = sc.primitives.add(new C.CloudCollection({ noiseDetail:16 })); const n = QL[QN].clouds;
      for(let i = 0; i < n; i++){ const p = dest(S.lat, S.lon, Math.random() * 2 * PI, 4000 + Math.random() * 42000), w = 1800 + Math.random() * 2600;
        clouds.add({ position:C.Cartesian3.fromRadians(p[1], p[0], Math.max(S.gnd, 0) + 1500 + Math.random() * 1100), scale:new C.Cartesian2(w, w * .32), maximumSize:new C.Cartesian3(40 + Math.random() * 20, 12, 13), slice:.28 + Math.random() * .2 }); }
    }catch(e){ clouds = null; }
  }
  /* ---------- drawing a frame ---------- */
  let flying = false, paused = true, last = 0, accT = 0, view = 'chase', camPsi = 0, camGam = 0, hudT = 0, fpsN = 0, fpsT = 0, lowFps = 0;
  function frame(){
    const now = performance.now(), dt = Math.min(.1, (now - last) / 1000 || 0); last = now; pollPad(); readStick(dt);
    if(flying && !paused){ accT += dt; let n = 0; while(accT >= 1 / 60 && n++ < 8){ simStep(1 / 60); missionStep(); accT -= 1 / 60; } if(n >= 8) accT = 0; handle(); watchFps(dt); }
    if(flying) draw(dt);
  }
  function draw(dt){
    const pos = C.Cartesian3.fromRadians(S.lon, S.lat, S.alt, undefined, T.a), enu = C.Transforms.eastNorthUpToFixedFrame(pos, undefined, sENU.m);
    const sp = Math.sin(S.psi), cp = Math.cos(S.psi), ct = Math.cos(S.th), st = Math.sin(S.th), cr = Math.cos(S.ph), sr = Math.sin(S.ph);
    const f = [sp * ct, cp * ct, st], r0 = [cp, -sp, 0], u0 = [r0[1] * f[2] - r0[2] * f[1], r0[2] * f[0] - r0[0] * f[2], r0[0] * f[1] - r0[1] * f[0]];
    const r = [r0[0] * cr - u0[0] * sr, r0[1] * cr - u0[1] * sr, r0[2] * cr - u0[2] * sr], u = [u0[0] * cr + r0[0] * sr, u0[1] * cr + r0[1] * sr, u0[2] * cr + r0[2] * sr];
    if(plane){ const R = T.r3; R[0] = f[0]; R[1] = f[1]; R[2] = f[2]; R[3] = -r[0]; R[4] = -r[1]; R[5] = -r[2]; R[6] = u[0]; R[7] = u[1]; R[8] = u[2];
      C.Matrix4.multiplyByMatrix3(enu, R, T.mod); plane.modelMatrix = C.Matrix4.clone(T.mod, plane.modelMatrix); prop.modelMatrix = C.Matrix4.clone(T.mod, prop.modelMatrix); plane.show = prop.show = view === 'chase'; prop.show = prop.show && S.thr > .03; }
    const cam = W.camera, k = Math.min(1, 3.2 * dt); camPsi = wrap(camPsi + wrapPi(S.psi - camPsi) * k); camGam += ((S.onGround ? 0 : S.th * .3) - camGam) * k;
    let P, D, U;
    if(view === 'cockpit'){ P = new C.Cartesian3(f[0] * .4 + u[0] * .95, f[1] * .4 + u[1] * .95, f[2] * .4 + u[2] * .95); D = new C.Cartesian3(f[0], f[1], f[2]); U = new C.Cartesian3(u[0], u[1], u[2]); }
    else { const d = 24, cg = Math.cos(camGam), sg = Math.sin(camGam); P = new C.Cartesian3(-Math.sin(camPsi) * d * cg, -Math.cos(camPsi) * d * cg, Math.max(6.5 - d * sg, S.gnd - S.alt + 2.5));
      D = C.Cartesian3.normalize(new C.Cartesian3(f[0] * 30 - P.x, f[1] * 30 - P.y, f[2] * 12 + 2.5 - P.z), new C.Cartesian3()); U = new C.Cartesian3(0, 0, 1); }
    C.Matrix4.multiplyByPoint(enu, P, cam.position); C.Matrix4.multiplyByPointAsVector(enu, D, cam.direction); C.Cartesian3.normalize(cam.direction, cam.direction);
    C.Matrix4.multiplyByPointAsVector(enu, U, T.b); C.Cartesian3.cross(cam.direction, T.b, cam.right); C.Cartesian3.normalize(cam.right, cam.right); C.Cartesian3.cross(cam.right, cam.direction, cam.up);
    hudT += dt; if(hudT > .12){ hudT = 0; hud(); }
  }
  function watchFps(dt){      /* if the picture is slow for a few seconds, switch to a lighter one (once per step down) */
    fpsN++; fpsT += dt; if(fpsT < 4) return; const fps = fpsN / fpsT; fpsN = 0; fpsT = 0; if(SET.quality !== 'auto') return;
    lowFps = fps < 20 ? lowFps + 1 : 0; if(lowFps >= 2 && QN !== 'lite'){ QN = QN === 'full' ? 'balanced' : 'lite'; lowFps = 0; applyQuality(); toast('Switched to a lighter picture to keep the flying smooth.'); }
  }
  /* ---------- the flying display ---------- */
  let toastT = 0, nextT = 0, nearRw = null;
  function toast(msg, ms){ const t = $('toast'); if(!t) return; t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms || 2600); }
  function steerWords(la, lo, alt){ const rel = wrapPi(bearing(S.lat, S.lon, la, lo) - S.psi) * R2D, d = distM(S.lat, S.lon, la, lo), dz = alt - S.alt;
    return (d < 950 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km') + ' · ' + (Math.abs(rel) < 8 ? 'straight ahead' : Math.abs(rel) > 120 ? 'behind you: turn ' + (rel > 0 ? 'right' : 'left') : 'turn ' + (rel > 0 ? 'right' : 'left')) + (dz > 40 ? ' · climb' : dz < -40 ? ' · descend' : ''); }
  function hud(){
    $('hSpd').textContent = Math.round(S.V * KT); $('hAlt').textContent = (Math.round(S.alt * FT / 10) * 10).toLocaleString('en-GB');
    const fpm = Math.round(S.vs * FT * 60 / 50) * 50; $('hVs').textContent = S.onGround ? (S.wet ? 'on the water' : 'on the ground') : fpm > 100 ? '▲ climbing' : fpm < -100 ? '▼ descending' : 'level';
    const h = Math.round(S.psi * R2D) % 360; $('hHdg').textContent = String(h).padStart(3, '0') + '° ' + COMPASS[Math.round(h / 45) % 8];
    $('thrFill').style.height = Math.round(S.thr * 100) + '%'; $('bFlaps').setAttribute('aria-pressed', S.flaps ? 'true' : 'false'); $('bAuto').setAttribute('aria-pressed', AP.on ? 'true' : 'false');
    $('bBrake').hidden = !S.onGround; const agl = S.alt - S.spec.gear - S.gnd, w = $('hWarn');
    const warn = S.stall ? 'Too slow! Nose down and add power' : S.boost ? 'Easy flying: adding power for you' : (!S.onGround && agl < 70 && S.vs < -7) ? 'Pull up gently' : '';
    w.hidden = !warn; if(warn) w.textContent = warn;
    let nx = '';
    if(AP.on) nx = 'Autopilot is flying' + (AP.mode === 'land' ? ' the landing' : AP.mode === 'ring' ? ' to the next ring' : ': holding height and heading') + '. Move the stick to take over.';
    else if(M && !M.over && M.i < M.rings.length){ const r = M.rings[M.i]; nx = 'Ring ' + (M.i + 1) + ' of ' + M.rings.length + (r[3] ? ' (' + r[3] + ')' : '') + ' · ' + steerWords(r[0] * D2R, r[1] * D2R, r[2]); }
    else if(M && !M.over && M.def.end === 'water'){ const z = M.def.zone; nx = S.onGround && S.land ? 'Let it slow to a stop' : 'Land on the water at ' + z[3] + ' · ' + steerWords(z[0] * D2R, z[1] * D2R, S.alt); }
    else if(M && !M.over && M.def.end === 'runway'){ const t = landTarget(); nx = S.onGround && S.land ? 'Brakes on: slow to a stop' : 'Land on the runway · ' + steerWords(t.lat, t.lon, S.alt) + (S.flaps ? '' : ' · flaps down helps'); }
    else if(!M){ if((nextT += 1) % 8 === 1){ nearRw = S.onGround ? null : landTarget(); } if(S.onGround && !S.land) nx = S.V < 3 ? 'Power up to take off' + (S.thr > .5 ? '' : ' (drag Power up, or hold W)') : S.V > S.spec.vs ? 'Ease the stick back to lift off' : '';
      else if(nearRw && !S.onGround) nx = 'Nearest runway · ' + steerWords(nearRw.lat, nearRw.lon, S.alt); }
    $('hNext').textContent = nx;
  }
  /* things that happened in the flying model: say them kindly, and nothing ever shows a crash */
  function handle(){
    while(events.length){ const [k, d] = events.shift();
      if(k === 'takeoff'){ toast('Airborne!'); }
      else if(k === 'ring'){ toast(d.hit ? 'Ring ' + d.i + (d.label ? ': ' + d.label : '') + '. Lovely flying!' : 'Missed that one. On to the next.'); paintRings(); }
      else if(k === 'bounce'){ toast('A bit of a bump. Add power to go round again, or ease it down gently.', 3600); }
      else if(k === 'touchdown'){ SAVE.log.landings++; if(d.ap) SAVE.log.places[d.ap] = 1; else if(d.k === 'water') SAVE.log.places.water = 1; save();
        toast((d.sink < 1.2 ? 'Smooth as silk!' : d.sink < 2 ? 'Nice landing.' : 'Down safely.') + (d.k === 'runway' ? ' Brakes on.' : d.k === 'water' ? ' Splashdown!' : ' A field landing!')); }
      else if(k === 'stopped'){ if(M && !M.over && M.def.end !== 'rings') missionEnd(d); else if(!M){ const ap = AIRPORTS.find(x => x.id === d.ap); toast('You have landed' + (ap ? ' at ' + ap.n : d.k === 'water' ? ' on the water' : ' in a field') + '. Power up to fly again.', 4200); } }
      else if(k === 'oops'){ respawn(d); }
      else if(k === 'missionEnd'){ logFlight(); if(W) setTimeout(() => resultCard(d), 900); }
    }
  }
  function respawn(kind){
    if(M) M.oops++; const say = kind === 'water' ? 'This aircraft needs a runway, not water. Back up we go!' : kind === 'hill' ? 'The hill got in the way. Back up we go!' : 'That was a steep one. Let’s try that again.';
    const put = () => { if(M && M.def.end === 'runway' && M.i >= M.rings.length - 1){ const s = M.def.start.final; place({ ac:S.spec.id, start:{ final:[s[0], s[1], 4000] } }); }
      else { const hd = M && M.i < M.rings.length ? bearing(S.lat, S.lon, M.rings[M.i][0] * D2R, M.rings[M.i][1] * D2R) : S.psi; Object.assign(S, { onGround:false, wet:false, alt:Math.max(S.gnd, 0) + 380, V:S.spec.vc, th:4 * D2R, ph:0, gam:0, thr:.6, psi:hd, land:null, air:1, flaps:0 }); } AP.on = false; };
    if(!W){ put(); return; }
    paused = true; const fd = $('fade'); $('fadeIn').textContent = say; fd.hidden = false; requestAnimationFrame(() => fd.classList.add('on'));
    setTimeout(() => { put(); camPsi = S.psi; setTimeout(() => { fd.classList.remove('on'); paused = false; setTimeout(() => { fd.hidden = true; }, 400); }, 500); }, 1500);
  }

  /* ---------- controls: keys, touch, mouse and a gamepad ---------- */
  const KEYS = {}, TOUCH = { x:0, y:0, on:false }, PAD = { x:0, y:0, thr:0, brake:false, was:{} };
  function readStick(dt){
    const up = SET.stick === 'simple' ? 1 : -1;      /* simple: up climbs. pilot: pull back (down) climbs, like a real stick */
    const kx = (KEYS.ArrowRight ? 1 : 0) - (KEYS.ArrowLeft ? 1 : 0), ky = ((KEYS.ArrowUp ? 1 : 0) - (KEYS.ArrowDown ? 1 : 0)) * up;
    IN.kx += (kx - IN.kx) * Math.min(1, 7 * dt); IN.ky += (ky - IN.ky) * Math.min(1, 7 * dt);
    IN.x = clamp(IN.kx + TOUCH.x + PAD.x, -1, 1); IN.y = clamp(IN.ky + TOUCH.y * up + PAD.y, -1, 1);
    IN.kthr = clamp((KEYS.w || KEYS.PageUp || KEYS['='] ? 1 : 0) - (KEYS.s || KEYS.PageDown || KEYS['-'] ? 1 : 0) + PAD.thr, -1, 1); IN.brake = !!(KEYS.b || KEYS[' '] || PAD.brake || BRK);
    if(AP.on && (Math.abs(kx) + Math.abs(ky) + Math.abs(TOUCH.x) + Math.abs(TOUCH.y) + Math.abs(PAD.x) + Math.abs(PAD.y) > .6)){ apSet(false); toast('You have control.'); }
  }
  let BRK = false;
  function pollPad(){
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if(!g){ PAD.x = PAD.y = PAD.thr = 0; PAD.brake = false; return; }
    const dz = v => Math.abs(v) < .12 ? 0 : v, b = i => !!(g.buttons[i] && g.buttons[i].pressed), edge = (i, fn) => { const p = b(i); if(p && !PAD.was[i]) fn(); PAD.was[i] = p; };
    PAD.x = dz(g.axes[0] || 0); PAD.y = dz(g.axes[1] || 0) * (SET.stick === 'simple' ? -1 : 1); PAD.thr = (b(7) ? 1 : 0) - (b(6) ? 1 : 0); PAD.brake = b(0);
    edge(3, toggleView); edge(2, toggleFlaps); edge(9, () => flying && pause(!paused)); edge(1, () => flying && !paused && autoBtn());
  }
  const toggleView = () => { view = view === 'chase' ? 'cockpit' : 'chase'; toast(view === 'chase' ? 'Outside view' : 'Pilot’s view'); };
  const toggleFlaps = () => { S.flaps = S.flaps ? 0 : 1; toast(S.flaps ? 'Flaps down: slower and steadier for landing' : 'Flaps up'); };
  const autoBtn = () => { apSet(!AP.on); toast(AP.on ? (AP.mode === 'land' ? 'Autopilot: landing for you' : AP.mode === 'ring' ? 'Autopilot: flying to the next ring' : 'Autopilot: holding height and heading') : 'You have control.'); };
  document.addEventListener('keydown', e => {
    if(!flying || e.altKey || e.ctrlKey || e.metaKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if(k === 'Escape' || k === 'p'){ e.preventDefault(); pause(!paused); return; }
    if(paused) return; if(/^Arrow|^Page| /.test(k) || k === ' ') e.preventDefault(); if(KEYS[k]) return; KEYS[k] = true;
    if(k === 'f') toggleFlaps(); else if(k === 'c') toggleView(); else if(k === 'a') autoBtn();
  });
  document.addEventListener('keyup', e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; KEYS[k] = false; });
  window.addEventListener('blur', () => { Object.keys(KEYS).forEach(k => { KEYS[k] = false; }); });
  document.addEventListener('visibilitychange', () => { if(document.hidden && flying && !paused) pause(true); });
  function wireHud(){
    const st = $('stick'), kn = $('knob'); let id = null;
    const mv = e => { const r = st.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .75), y = (e.clientY - r.top - R) / (R * .75); const m = Math.hypot(x, y); if(m > 1){ x /= m; y /= m; }
      TOUCH.x = x; TOUCH.y = -y; kn.style.transform = 'translate(' + (x * 55) + '%,' + (y * 55) + '%)'; };
    const end = () => { id = null; TOUCH.x = TOUCH.y = 0; kn.style.transform = ''; };
    st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); mv(e); e.preventDefault(); }); st.addEventListener('pointermove', e => { if(e.pointerId === id) mv(e); });
    st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
    const th = $('thr'); let tid = null; const tv = e => { const r = th.getBoundingClientRect(); if(!AP.on) S.thr = clamp(1 - (e.clientY - r.top) / r.height, 0, 1); $('thrFill').style.height = Math.round(S.thr * 100) + '%'; };
    th.addEventListener('pointerdown', e => { tid = e.pointerId; th.setPointerCapture(tid); tv(e); e.preventDefault(); }); th.addEventListener('pointermove', e => { if(e.pointerId === tid) tv(e); });
    th.addEventListener('pointerup', () => { tid = null; }); th.addEventListener('pointercancel', () => { tid = null; });
    $('bPause').onclick = () => pause(true); $('bCam').onclick = toggleView; $('bFlaps').onclick = toggleFlaps; $('bAuto').onclick = autoBtn;
    const bb = $('bBrake'); bb.addEventListener('pointerdown', () => { BRK = true; bb.setAttribute('aria-pressed', 'true'); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => bb.addEventListener(n, () => { BRK = false; bb.setAttribute('aria-pressed', 'false'); }));
  }

  /* ---------- menus ---------- */
  const FF = { ac:'kestrel', place:'EGLC', how:'runway', tod:'day' };
  const menu = (html, over) => { const m = $('menu'); m.innerHTML = html; m.hidden = false; m.classList.toggle('over', !!over); const f = m.querySelector('[data-first]') || m.querySelector('button'); if(f) try{ f.focus({ preventScroll:true }); }catch(e){} };
  const stars = n => '<span class="stars" aria-label="' + n + ' of 3 stars">' + [1, 2, 3].map(i => i <= n ? '<i>★</i>' : '★').join('') + '</span>';
  const backBtn = (to, label) => '<button type="button" class="b soft" data-go="' + to + '">‹ ' + (label || 'Back') + '</button>';
  const assistRow = () => `<div class="m-set"><span>Flying</span><div class="m-row" style="margin:0">
      <button type="button" class="b" data-set="assist:easy" aria-pressed="${SET.assist === 'easy'}">Easy</button><button type="button" class="b" data-set="assist:normal" aria-pressed="${SET.assist === 'normal'}">Normal</button>
      <small class="m-note">${SET.assist === 'easy' ? 'Easy: the aircraft can’t stall, levels its own wings and lifts off by itself.' : 'Normal: you manage the power and speed. Too slow and the wings stop lifting.'}</small></div>
    <span>Stick</span><div class="m-row" style="margin:0"><button type="button" class="b" data-set="stick:simple" aria-pressed="${SET.stick === 'simple'}">Up climbs</button><button type="button" class="b" data-set="stick:pilot" aria-pressed="${SET.stick === 'pilot'}">Pilot style (pull back climbs)</button></div></div>`;
  const SCREENS = {
    home:() => `<div class="m-card"><div class="m-hero"><img src="code/fab.png" alt="Fab the fox, your co-pilot"><div><p class="m-tag">Fab Air</p><p><b>The whole world from your window seat.</b></p>
        <p>Real places, real hills, real flying. Starting with the UK and Ireland.</p><p class="m-note">${CODE ? 'Pilot ' + esc(CODE) : 'Guest pilot'} · ${totalPts()} pilot points · ${MISSIONS.reduce((t, m) => t + ((SAVE.best[m.id] || {}).stars || 0), 0)} of ${MISSIONS.length * 3} stars</p></div></div>
      <div class="m-row"><button type="button" class="b go big" data-go="missions" data-first>Missions</button><button type="button" class="b big" data-go="free">Free flight</button><button type="button" class="b" data-go="logbook">Logbook</button>
        <button type="button" class="b" data-go="help">How to fly</button><button type="button" class="b" data-go="settings">Settings</button><button type="button" class="b soft" data-go="credits">Credits</button><button type="button" class="b soft" data-leave="1">‹ Back to Games</button></div></div>`,
    missions:() => `<div class="m-card"><div class="m-head">${backBtn('home', 'Hangar')}<h2>Missions</h2></div>
      <div class="m-grid">${MISSIONS.map(m => { const b = SAVE.best[m.id] || {}; return `<button type="button" class="m-pick" data-mission="${m.id}"><b>${esc(m.n)}</b><small>${esc(m.where)} · ${AC[m.ac].kind} · about ${m.mins} minutes</small><span>${esc(m.blurb)}</span>${stars(b.stars || 0)}${b.pts ? '<small>Best: ' + b.pts + ' points</small>' : ''}</button>`; }).join('')}</div>
      ${assistRow()}<p class="m-note">Stuck or tired? Press <b>Autopilot</b> at any time and it flies the next part for you. A mission flown with the autopilot still counts, for one star.</p></div>`,
    free:() => { const places = AIRPORTS.map(a => ({ id:a.id, n:a.n, w:a.where })).concat(AC[FF.ac].water ? WATER.map(w => ({ id:w.id, n:w.n, w:w.where + ' (on the water)' })) : []); if(!places.some(p => p.id === FF.place)) FF.place = 'EGLC';
      const isW = WATER.some(w => w.id === FF.place);
      return `<div class="m-card"><div class="m-head">${backBtn('home', 'Hangar')}<h2>Free flight</h2></div>
      <div class="m-set"><span>Aircraft</span><div class="m-grid" style="margin:0">${Object.values(AC).map(a => `<button type="button" class="m-pick" data-ff="ac:${a.id}" aria-pressed="${FF.ac === a.id}"><b>${a.n}</b><small>${a.kind}</small><span>${esc(a.blurb)}</span></button>`).join('')}</div>
      <span>From</span><div class="m-row" style="margin:0">${places.map(p => `<button type="button" class="b" data-ff="place:${p.id}" aria-pressed="${FF.place === p.id}" title="${esc(p.w)}">${esc(p.n)}</button>`).join('')}</div>
      <span>Start</span><div class="m-row" style="margin:0"><button type="button" class="b" data-ff="how:runway" aria-pressed="${FF.how === 'runway'}">${isW ? 'On the water' : 'On the runway'}</button><button type="button" class="b" data-ff="how:air" aria-pressed="${FF.how === 'air'}">Already flying</button></div>
      <span>Time</span><div class="m-row" style="margin:0">${Object.keys(TOD).map(k => `<button type="button" class="b" data-ff="tod:${k}" aria-pressed="${FF.tod === k}">${TOD[k][0]}</button>`).join('')}</div></div>
      ${assistRow()}<div class="m-row"><button type="button" class="b go big" data-fly="free" data-first>Fly</button></div></div>`; },
    logbook:() => { const L = SAVE.log, pl = Object.keys(L.places); return `<div class="m-card"><div class="m-head">${backBtn('home', 'Hangar')}<h2>Logbook</h2></div>
      <table class="log"><tr><th>Flights</th><td>${L.flights}</td></tr><tr><th>Time in the air</th><td>${Math.floor(L.secs / 3600)} h ${Math.round(L.secs % 3600 / 60)} min</td></tr><tr><th>Distance flown</th><td>${L.km.toLocaleString('en-GB')} km</td></tr>
      <tr><th>Landings</th><td>${L.landings}</td></tr><tr><th>Places landed</th><td>${pl.length ? pl.map(id => { const a = AIRPORTS.find(x => x.id === id); return a ? esc(a.n) : 'on the water'; }).join(', ') : 'None yet'}</td></tr>
      <tr><th>Pilot points</th><td>${totalPts()}</td></tr></table>
      <table class="log">${MISSIONS.map(m => `<tr><th>${esc(m.n)}</th><td>${stars((SAVE.best[m.id] || {}).stars || 0)}</td><td>${(SAVE.best[m.id] || {}).pts || 0} points</td></tr>`).join('')}</table>
      <p class="m-note">Your logbook is kept on this device only.</p></div>`; },
    help:(back) => `<div class="m-card"><div class="m-head">${backBtn(back || 'home')}<h2>How to fly</h2></div>
      <div class="m-keys"><kbd>Stick</kbd><span>Drag the round stick, use the arrow keys, or use a gamepad. Left and right bank the wings to turn.</span>
      <kbd>Power</kbd><span>Drag the Power bar up, or hold <b>W</b> for more and <b>S</b> for less. More power to climb, less to come down.</span>
      <kbd>Take off</kbd><span>Full power, keep straight, and ease the stick back when the speed builds.</span>
      <kbd>Land</kbd><span>Line up early, power back, <b>Flaps</b> (F) down, and let it settle gently. Then <b>Brakes</b> (B).</span>
      <kbd>Autopilot</kbd><span><b>A</b>: flies to the next ring, or lands for you. Move the stick to take over again.</span>
      <kbd>View</kbd><span><b>C</b>: swap between the outside view and the pilot’s seat.</span><kbd>Pause</kbd><span><b>P</b> or Esc. You can stop at any time and nothing is lost.</span></div></div>`,
    settings:(back) => `<div class="m-card"><div class="m-head">${backBtn(back || 'home')}<h2>Settings</h2></div>${assistRow()}
      <div class="m-set"><span>Picture</span><div class="m-row" style="margin:0">${[['auto', 'Automatic'], ['lite', 'Lite'], ['balanced', 'Balanced'], ['full', 'Full']].map(q => `<button type="button" class="b" data-set="quality:${q[0]}" aria-pressed="${SET.quality === q[0]}">${q[1]}</button>`).join('')}
      <small class="m-note">Automatic picks what suits this device and gets lighter if the flying turns jerky. Now using: ${QN}.</small></div>
      <span>Map detail</span><div><b>${SHARP ? 'Sharper' : 'Standard'}</b> <small class="m-note">${SHARP ? 'Sharper satellite pictures and hills are streaming from the internet when it allows.' : 'Using the UK and Ireland map pack that comes with the app. Sharper pictures can be switched on by a grown-up.'}</small></div></div></div>`,
    credits:() => `<div class="m-card"><div class="m-head">${backBtn('home', 'Hangar')}<h2>Credits</h2></div>
      <p><b>Satellite pictures:</b> Sentinel-2 cloudless (https://s2maps.eu) by EOX IT Services GmbH. Contains modified Copernicus Sentinel data 2016 &amp; 2017. Licence: CC BY 4.0.</p>
      <p><b>Hills and mountains:</b> Mapzen terrain tiles on Amazon’s open data registry, built from open height data, including SRTM and GMTED2010 courtesy of the U.S. Geological Survey, EU-DEM produced using Copernicus data and information funded by the European Union, ETOPO1 from U.S. National Oceanic and Atmospheric Administration, and Environment Agency LIDAR © Environment Agency copyright and/or database right 2015.</p>
      <p><b>Airports and runways:</b> OurAirports (public domain). <b>3D globe:</b> CesiumJS (Apache 2.0).</p>
      <p class="m-note">The pictures were taken in 2016 and 2017, so newer buildings and runways may be missing. Fab Air is a game: please never use it to plan a real flight.</p></div>`
  };
  let SCREEN = 'home', BACKTO = 'home';
  function show(name, arg){ SCREEN = name; menu(SCREENS[name](arg), flying); }
  $('menu').addEventListener('click', e => {
    const b = e.target.closest('button'); if(!b) return; const d = b.dataset;
    if(d.go){ if(d.go === 'resume') return pause(false); if(d.go === 'pause') return pauseCard(); show(d.go, flying && (d.go === 'help' || d.go === 'settings') ? 'pause' : undefined); }
    else if(d.set){ const [k, v] = d.set.split(':'); SET[k] = v; save(); if(k === 'quality'){ if(v !== 'auto') QN = v; applyQuality(); } show(SCREEN, flying ? 'pause' : undefined); }
    else if(d.ff){ const [k, v] = d.ff.split(':'); FF[k] = v; show('free'); }
    else if(d.mission){ const m = MISSIONS.find(x => x.id === d.mission); fly({ ac:m.ac, start:m.start, tod:m.tod, mission:m }); }
    else if(d.fly === 'free'){ const w = WATER.find(x => x.id === FF.place), ap = AIRPORTS.find(x => x.id === FF.place);
      let start = w ? { water:w.id } : { ap:ap.id }; if(FF.how === 'air'){ const la = w ? w.lat : (ap.rw[0] + ap.rw[2]) / 2, lo = w ? w.lon : (ap.rw[1] + ap.rw[3]) / 2, h = w ? w.hdg : rwInfo(ap, ap.from).hdg * R2D; start = { air:[la, lo, packElev(la * D2R, lo * D2R) + 600, h] }; }
      fly({ ac:FF.ac, start, tod:FF.tod, mission:null }); }
    else if(d.again){ fly(FL); } else if(d.end){ endFlight(); if(d.end !== '1') show(d.end); } else if(d.leave){ leave(); }
  });
  function pauseCard(){ menu(`<div class="m-card small"><h2>Paused</h2><p>${M ? esc(M.def.n) : 'Free flight'}. Take as long as you like.</p>
    <div class="m-row" style="justify-content:center"><button type="button" class="b go big" data-go="resume" data-first>Carry on flying</button></div>
    <div class="m-row" style="justify-content:center"><button type="button" class="b" data-again="1">Start again</button><button type="button" class="b" data-go="help">How to fly</button><button type="button" class="b" data-go="settings">Settings</button><button type="button" class="b soft" data-end="1">Back to the hangar</button></div></div>`, true); }
  function pause(on){ if(!flying) return; paused = !!on; if(on) pauseCard(); else { $('menu').hidden = true; last = performance.now(); } }
  function resultCard(r){ paused = true; const d = M.def;
    menu(`<div class="m-card small"><h2>${r.stars === 3 ? 'Outstanding flying!' : r.stars === 2 ? 'Great flying!' : 'Mission complete!'}</h2><p style="font-size:2rem;margin:.2em 0">${stars(r.stars)}</p>
      <p><b>${r.pts} points</b>${r.best ? ' · a new best!' : ''}</p><p>${r.n ? 'Rings: ' + r.hit + ' of ' + r.n + '. ' : ''}${esc(r.note || '')}${d.end !== 'rings' && !r.right ? ' You landed safely, just not at the target this time.' : ''}</p>
      ${r.help ? '<p class="m-note">Flown with the autopilot’s help. Fly it all yourself for more stars, whenever you fancy.</p>' : ''}
      <div class="m-row" style="justify-content:center"><button type="button" class="b go" data-end="missions" data-first>More missions</button><button type="button" class="b" data-again="1">Fly it again</button><button type="button" class="b soft" data-end="1">Back to the hangar</button></div></div>`, true); }
  function endFlight(){ if(flying && !(M && M.over)) logFlight(); flying = false; paused = true; M = null; $('hud').hidden = true; if(W){ W.useDefaultRenderLoop = false; } show('home'); }
  function leave(){ try{ if(EMBED && window.parent.fabAirBack) return window.parent.fabAirBack(); }catch(e){} location.href = 'index.html'; }

  /* ---------- starting a flight ---------- */
  async function fly(cfg, opt){
    FL = cfg; const headless = opt && opt.headless; if(flying && !(M && M.over) && S.t > 5) logFlight();
    flying = false; paused = true; M = null; place(cfg); await preloadPack(S.lat, S.lon); place(cfg);
    if(!headless){
      $('hud').hidden = true; menu(`<div class="m-card small"><h2>Getting the world ready…</h2><div class="m-bar"><span id="ldBar"></span></div><p class="m-note" id="ldNote">Loading the globe. The first time takes a little longer.</p></div>`);
      const bar = p => { const b = $('ldBar'); if(b) b.style.width = p + '%'; };
      try{ await world(n => bar(15 + n * 20)); }
      catch(e){ W = null; menu(`<div class="m-card small"><h2>Sorry, the 3D world can’t start here</h2><p>This device or browser couldn’t open the 3D picture. Another browser or device may work.</p><div class="m-row" style="justify-content:center"><button type="button" class="b" data-go="home" data-first>Back to the hangar</button></div></div>`); return false; }
      bar(60); W.useDefaultRenderLoop = true; W.clock.currentTime = C.JulianDate.fromIso8601((TOD[cfg.tod] || TOD.day)[1]); place(cfg); buildPlane(S.spec); camPsi = S.psi; camGam = 0; view = 'chase';
    }
    if(cfg.mission) missionStart(cfg.mission); if(!headless){ buildMarks(); buildClouds(); }
    flying = true; SAVE.log.flights += 0;
    if(headless) { paused = false; return true; }
    /* wait for the scenery around the start (a few seconds at most), then hand over */
    const t0 = performance.now(); await new Promise(res => { const tick = () => { const done = W.scene.globe.tilesLoaded, el = performance.now() - t0; const b = $('ldBar'); if(b) b.style.width = Math.min(96, 60 + el / 250) + '%'; if((done && el > 1200) || el > 9000) res(); else setTimeout(tick, 200); }; tick(); });
    if(S.onGround){ S.gnd = groundAt(S.lat, S.lon); S.alt = S.gnd + S.spec.gear; } else S.alt = Math.max(S.alt, groundAt(S.lat, S.lon) + 150);
    if(cfg.mission) buildMarks();
    $('menu').hidden = true; $('hud').hidden = false; last = performance.now(); accT = 0; paused = false;
    $('hMsg').textContent = cfg.mission ? cfg.mission.blurb : 'Free flight: go wherever you like.'; setTimeout(() => { if($('hMsg').textContent) $('hMsg').textContent = ''; }, 9000);
    return true;
  }
  wireHud(); show('home');
  /* for the tests: fly the model without a screen */
  window.FabAir = { AC, AIRPORTS, MISSIONS, state:() => Object.assign({}, S, { ap:AP.on ? AP.mode : '', mission:M ? { id:M.def.id, i:M.i, hit:M.hit, over:M.over, res:M.res, rings:M.rings.length } : null }), set:(k, v) => { SET[k] = v; },
    start:(cfg, opt) => fly(cfg, opt), mission:(id, opt) => { const m = MISSIONS.find(x => x.id === id); return fly({ ac:m.ac, start:m.start, tod:m.tod, mission:m }, opt); },
    sim:(secs, inp) => { const n = Math.round(secs * 60); for(let i = 0; i < n; i++){ if(inp){ IN.x = inp.x || 0; IN.y = inp.y || 0; IN.kthr = 0; IN.brake = !!inp.brake; if(inp.thr !== undefined && !AP.on) S.thr = inp.thr; } simStep(1 / 60); missionStep(); handle(); } return window.FabAir.state(); },
    auto:on => apSet(on), poke:o => Object.assign(S, o), save:() => SAVE, packElev:(lat, lon) => packElev(lat * D2R, lon * D2R), surface:(lat, lon) => surface(lat * D2R, lon * D2R, packElev(lat * D2R, lon * D2R)).k,
    world:() => W, net:() => NET, sharp:() => SHARP, quality:() => QN, screen:() => SCREEN, flying:() => flying && !paused, show };
})();
