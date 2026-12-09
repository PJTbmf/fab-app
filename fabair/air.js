/* ============ Fab Air (3 Dec 2026) ============
   A flight simulator for children aged 10 and over, purely for fun (Patrick, 3 Dec: "bring the whole world to children whether they are
   in hospital or at home recovering"). First slice: the UK and Ireland, two aircraft, six airports, free flight and five missions.
   - Real satellite pictures (Sentinel-2 cloudless 2016 by EOX, CC BY 4.0) and real hills (Mapzen terrain tiles) on a CesiumJS globe (Apache 2.0).
   - A UK and Ireland map pack ships with the app (fabair/pack). Sharper detail streams in when the internet allows; without it the pack is used.
   - Kind by design: Easy flying can't stall, the autopilot can fly any part, Pause is always there, and nothing ever shows a crash.
   - Nothing about a child leaves the device. Saved on this device only, under the Fab code: fabair-v1-<code>.
   The flying model (sim) is plain numbers with no drawing in it, so the tests can fly it without a screen.   window.FabAir
   Round 62 (3 Dec, after Patrick's first flight): sharper pictures for the mission areas inside the pack, landmarks in 3D, the Pyramids of Giza,
   a BeMoreFab livery, a long-haul airliner of our own design, sound (engine, wind, radio and cabin voices), and a clearer sense of speed.
   Round 63 (3 Dec, "search high and low and improve the mapping"): England has open 1 m laser-survey heights (Environment Agency LIDAR, Open Government
   Licence). From them the pack now carries pictures at about 1.5 m a dot for the hero areas, in which every building, tree and bridge is drawn from
   real measurements over the satellite's colour, and the real tall buildings stand up in 3D. All map pictures are also brightened and the haze thinned.
   Round 64 (3 Dec): the same for Manchester Airport, Cardiff Airport (Welsh LiDAR) and, at 3 m, the central Lake District.
   Round 67 (8 Dec): Belfast (Belfast City LIDAR, 2006) and central Edinburgh at 1.5 m.
   Round 69 (8 Dec, Patrick: "a bit more like a game... more spoken elements to encourage the player or give them tips, i.e. bear right, hard left,
   warning, continue as you are"): the hangar screen is now a game title screen, and Fab rides along as co-pilot, saying short tips and
   well dones in a boy's voice (Settings: Fab's tips, on, fewer or off).
   Round 70 (9 Dec): Snowdon (Yr Wyddfa) and its ridges at about 3 m a dot, drawn from the all-Wales 1 m LiDAR. Belfast's newer landmarks, which the
   2006 survey missed, as drawn shapes: Titanic Belfast and the two Harland and Wolff cranes, Samson and Goliath, placed and sized from the survey. */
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
    puffin:{ id:'puffin', n:'Puffin', kind:'Seaplane', blurb:'Floats and wheels: it lands on lochs, lakes, the sea and runways.', vs:27, vsf:23, vc:50, A0:3.0, Pm:122, a:4.6e-4, b:680, roll:.95, pitch:.38, gear:2.05, water:true, c1:'#F0B913', c2:'#FFF6E6' },
    /* a twin-engine wide-body airliner of our own design (not a real make or model). big scales the autopilot's distances; cam the camera's. */
    skyliner:{ id:'skyliner', n:'Skyliner', kind:'Long-haul airliner', blurb:'A big twin-engine jet in BeMoreFab colours. Fast and smooth. It needs a long runway and wide turns.', vs:60, vsf:50, vc:120, A0:2.4, Pm:220, a:5e-5, b:3000, roll:.5, pitch:.2, gear:5.2, water:false, jet:true, big:2.5, cam:5.5, eye:[25.5, 2.3], sinkB:4.2, sinkO:6.5, c1:'#FE4D02', c2:'#FFF6E6' }
  };

  /* ---------- real places. Runway ends are from OurAirports (public domain); a draft for a teacher to check. ---------- */
  const AIRPORTS = [
    { id:'EGLC', n:'London City', where:'beside the River Thames', rw:[51.505576, 0.044333, 51.504894, 0.066026], w:30, ends:['09', '27'], from:1, short:true },
    { id:'EGPH', n:'Edinburgh', where:'near the Forth bridges', rw:[55.944, -3.39014, 55.955898, -3.35506], w:45, ends:['06', '24'], from:0 },
    { id:'EGCC', n:'Manchester', where:'next to the Peak District', rw:[53.3451, -2.29274, 53.3624, -2.25714], w:45, ends:['05L', '23R'], from:0 },
    { id:'EGFF', n:'Cardiff', where:'on the South Wales coast', rw:[51.401501, -3.35868, 51.3918, -3.32799], w:45, ends:['12', '30'], from:1 },
    { id:'EGAC', n:'Belfast City', where:'on the shore of Belfast Lough', rw:[54.611401, -5.88072, 54.624901, -5.86443], w:45, ends:['04', '22'], from:0, short:true },
    { id:'EIDW', n:'Dublin', where:'north of the city, near the Irish Sea', rw:[53.42243, -6.29007, 53.4203, -6.25058], w:45, ends:['10R', '28L'], from:1 }
  ];
  /* places to start on water (the seaplane). Checked against the height data: these points are open water. */
  const WATER = [
    { id:'lomond', n:'Loch Lomond', where:'Scotland', lat:56.208, lon:-4.695, hdg:172 },
    { id:'windermere', n:'Windermere', where:'the Lake District', lat:54.385, lon:-2.934, hdg:187 }
  ];
  /* places further afield, where a free flight starts already in the air */
  const AIR = [{ id:'giza', n:'Pyramids of Giza', where:'Egypt', lat:30.01, lon:31.175, alt:420, hdg:228 }, { id:'snowdon', n:'Snowdon (Yr Wyddfa)', where:'Eryri, Wales', lat:53.035, lon:-4.115, alt:1250, hdg:40 }];      /* round 70: Snowdon, drawn from the Welsh laser survey */
  /* big lakes, as circles, so a wheels-only aircraft isn't allowed to "land" on them */
  const LAKES = [[56.208, -4.695, 350], [56.072, -4.585, 2300], [56.033, -4.613, 900], [56.118, -4.62, 1500], [56.16, -4.657, 550], [56.2, -4.693, 500], [56.25, -4.7, 380], [54.383, -2.933, 550], [54.354, -2.935, 380], [54.325, -2.945, 330], [54.6, -6.4, 9000], [57.3, -4.45, 700]];
  const LABELS = [   /* names that float over the real place while you fly near it */
    ['Arthur’s Seat', 55.9441, -3.1618], ['Cramond Island', 55.992, -3.292], ['River Thames', 51.5065, -0.045], ['River Nile', 29.99, 31.222],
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
    { id:'lakes', n:'Mountain run', where:'the Lake District', mins:10, ac:'kestrel', tod:'morning', station:'windermere', blurb:'Start high over Windermere and climb past the Langdale Pikes to England’s highest mountain.',
      start:{ air:[54.36, -2.935, 650, 350] }, end:'rings', rings:[[54.42, -2.965, 560, 'Ambleside'], [54.45, -3.02, 650, 'Grasmere'], [54.456, -3.102, 980, 'Langdale Pikes'], [54.4542, -3.2115, 1230, 'Scafell Pike'], [54.439, -3.295, 700, 'Wastwater']] },
    { id:'belfast', n:'Landing challenge', where:'Belfast City', mins:4, ac:'kestrel', tod:'day', blurb:'You are lined up over Belfast Lough. Follow the rings down and land gently on the runway.',
      start:{ final:['EGAC', 1, 7000] }, end:'runway', target:['EGAC', 1], rings:'approach' },
    { id:'giza', n:'Pyramids of Giza', where:'Egypt', mins:5, ac:'kestrel', tod:'morning', station:'giza', blurb:'Fly in over the edge of Cairo, along the line of the three great pyramids, then circle back to the Sphinx.',
      start:{ air:[30.01, 31.175, 420, 228] }, end:'rings', rings:[[29.9925, 31.1525, 360], [29.9792, 31.1342, 300, 'Great Pyramid of Giza'], [29.9761, 31.1308, 300, 'Pyramid of Khafre'], [29.9725, 31.1283, 250, 'Pyramid of Menkaure'], [29.96, 31.112, 280], [29.957, 31.137, 260], [29.9753, 31.1376, 190, 'Great Sphinx']] },
    { id:'jet', n:'Skyliner climb-out', where:'Edinburgh', mins:5, ac:'skyliner', tod:'evening', rr:180, blurb:'Take the big jet off from Edinburgh, climb out over the Firth of Forth and turn back past the Forth Bridge.',
      start:{ ap:'EGPH' }, end:'rings', rings:[[55.981, -3.28, 450], [56.035, -3.26, 800], [56.02, -3.4, 1000, 'Forth Bridge'], [55.99, -3.56, 1200]] }
  ];
  const TOD = { morning:['Morning', 7.2], day:['Midday', 11.4], evening:['Golden evening', 17.3] };      /* hours by the sun at the place being flown, on a June day */

  /* ---------- saved on this device only ---------- */
  const KEY = 'fabair-v1-' + (CODE || 'guest');
  const SAVE = (() => { let s = null; try{ s = JSON.parse(localStorage.getItem(KEY) || 'null'); }catch(e){} s = s && s.v === 1 ? s : { v:1 };
    s.best = s.best || {}; s.log = s.log || { flights:0, secs:0, landings:0, km:0, places:{} }; s.set = Object.assign({ assist:'easy', stick:'simple', quality:'auto', sound:'on', radio:'on', copilot:'on' }, s.set || {}); return s; })();
  const save = () => { try{ localStorage.setItem(KEY, JSON.stringify(SAVE)); }catch(e){} };
  const SET = SAVE.set;
  if(Q.get('quiet') === '1') SET.sound = 'off';      /* opened from a muted app: start silent; the child can turn sound on (fresh-eyes review, 9 Dec) */
  const totalPts = () => MISSIONS.reduce((t, m) => t + ((SAVE.best[m.id] || {}).pts || 0), 0);
  const starsOf = pts => pts >= 900 ? 3 : pts >= 600 ? 2 : pts > 0 ? 1 : 0;

  /* ---------- the map pack: hills (one picture per block, height in metres in the red and green channels) ---------- */
  const BASE = 'fabair/', PACKDIR = BASE + 'pack/';
  /* height blocks: the UK and Ireland, and one for Giza */
  const hasBlock = (bx, by) => (bx >= 30 && bx <= 32 && by >= 18 && by <= 21) || (bx === 37 && by === 26);
  /* picture mosaics by level (each holds the detail of two levels finer), as [x from, x to, y from, y to]. Levels 5 to 8 cover the UK and Ireland
     at about 88 m a dot; level 11 holds 10 m detail for the mission and airport areas; levels 6 to 12 near the end are Giza. */
  const MOS = { 5:[[15, 16, 9, 10]], 6:[[30, 32, 18, 21], [37, 37, 26, 26]], 7:[[60, 64, 37, 43]], 8:[[120, 129, 75, 87], [149, 150, 105, 105]], 10:[[600, 601, 421, 422]],
    11:[[1022, 1024, 680, 681], [1004, 1006, 637, 638], [996, 998, 634, 638], [1004, 1007, 652, 654], [989, 991, 650, 652], [1010, 1011, 663, 664], [1004, 1005, 681, 682], [987, 988, 662, 663]],
    /* levels 13 and 14 hold 3 m and 1.5 m detail drawn from laser-survey heights (13: Edinburgh and the Lake District; 14: London, Manchester Airport, Cardiff Airport, central Edinburgh, Belfast); level 12 is the level-14 areas again at 6 m, for looking across them (the first rectangle of level 12 is Giza) */
    12:[[2401,  2403,  1689,  1690],  [2045,  2049,  1361,  1362],  [2021,  2022,  1327,  1328],  [2009,  2010,  1363,  1364],  [1980,  1981,  1302,  1303]], 13:[[4018,  4024,  2550,  2553],  [4020,  4030,  2611,  2617],  [4002,  4003,  2665,  2666]], 14:[[8183,  8196,  5447,  5450],  [8086,  8091,  5308,  5312],  [8037,  8042,  5454,  5457],  [8044,  8048,  5103,  5107],  [7921,  7925,  5211,  5214]] };
  const MAXP = 14;
  const hasMos = (P, px, py) => { const R = MOS[P]; if(R) for(const r of R) if(px >= r[0] && px <= r[1] && py >= r[2] && py <= r[3]) return true; return false; };
  /* the best mosaic for one map square: one with enough detail if there is one, else the most detailed coarser one (0 = none) */
  function mosFor(x, y, z){
    if(z === 13 && hasMos(12, x >> 1, y >> 1)) return 12;      /* level 12 may be drawn from the laser survey, which beats the satellite's own level-13 detail */
    for(let P = Math.max(5, z - 2); P <= Math.min(MAXP, z); P++) if(hasMos(P, x >> (z - P), y >> (z - P))) return P;
    for(let P = Math.min(MAXP, z - 3); P >= 5; P--) if(hasMos(P, x >> (z - P), y >> (z - P))) return P; return 0;
  }
  const BLOCKS = {}, GN = 65536;      /* the world as a grid of 65,536 height samples each way (about 350 m apart over the UK) */
  let rcv = null;
  const pixels = (img, w, h) => { if(!rcv){ rcv = document.createElement('canvas'); } rcv.width = w; rcv.height = h; const g = rcv.getContext('2d', { willReadFrequently:true }); g.drawImage(img, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };
  const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => rej(new Error('img ' + src)); im.src = src; });
  function loadBlock(bx, by){
    const k = bx + '_' + by; if(BLOCKS[k]) return BLOCKS[k].p;
    const inPack = hasBlock(bx, by), B = BLOCKS[k] = { a:null, p:null };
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
    if(W){ CARTO.latitude = lat; CARTO.longitude = lon; CARTO.height = 0; const h = W.scene.globe.getHeight(CARTO), p = packElev(lat, lon); if(h !== undefined && h > -40 && !(p > 0 && Math.abs(h - p) > 160)) return h; return p; }      /* before the nearby ground has loaded, the globe can only answer from a very coarse shape that dips far below the real surface: trust the pack then */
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
      if(S.air < (easy ? 6 : 2.5) && thr > .35 && sy > -.15 && !S.stall) gamT = Math.max(gamT, 2.5 * D2R);      /* just after lift-off the aircraft keeps climbing away, so it never skips back onto the runway */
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
        else if(sink > (a.sinkO || 5.5) || steep) emit('oops', slope > 12 * D2R ? 'hill' : 'hard');
        else if(sink > (a.sinkB || 3.2)){ S.alt = gnd + a.gear + .3; S.gam = 2.5 * D2R; V *= .97; emit('bounce'); }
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
    const J = a.big || 1, vsT = clamp((talt - S.alt) * .14, -5 * J, 6 * J), gamT = Math.asin(clamp(vsT / Math.max(S.V, 20), -.2, .2));
    const n = 1 / Math.max(.5, Math.cos(S.ph)), alpha = Math.min(16 * D2R, 15 * D2R * Math.pow(vsE / Math.max(S.V, 10), 2) * n);
    CMD.y = clamp((gamT + alpha - S.th) * 3.2, -1, 1); CMD.thr = clamp(.55 + (vt - S.V) * .08 + gamT * 4.5, 0, 1); CMD.brake = false; CMD.flaps = undefined;
  }
  function apControl(){
    const a = S.spec, J = a.big || 1; CMD.flaps = undefined;
    if(S.onGround && AP.mode !== 'land'){ CMD.x = 0; CMD.y = S.V > a.vs * 1.02 ? .6 : 0; CMD.thr = 1; CMD.brake = false; return CMD; }      /* take off straight ahead */
    if(AP.mode === 'ring' && AP.tgt){ flyTo(AP.tgt[0], AP.tgt[1], AP.tgt[2], a.vc); return CMD; }
    if(AP.mode === 'land' && AP.tgt){
      const t = AP.tgt, d = distM(S.lat, S.lon, t.lat, t.lon), rel = wrapPi(bearing(t.lat, t.lon, S.lat, S.lon) - (t.hdg + PI)), along = d * Math.cos(rel), off = d * Math.sin(rel), agl = S.alt - a.gear - S.gnd;
      if(S.onGround){ CMD.x = clamp(wrapPi(t.hdg - S.psi) * 2, -1, 1); CMD.y = 0; CMD.thr = 0; CMD.brake = true; CMD.flaps = 1; return CMD; }
      if(AP.stage === 0){ const f = dest(t.lat, t.lon, t.hdg + PI, 4500 * J); flyTo(f[0], f[1], t.elev + (J > 1 ? 4500 * J * Math.tan(3.2 * D2R) : 300), J > 1 ? a.vc * .8 : a.vc);
        if(distM(S.lat, S.lon, f[0], f[1]) < 900 * J || (along > 800 * J && along < 6000 * J && Math.abs(off) < 400 * J && Math.abs(wrapPi(t.hdg - S.psi)) < .5)) AP.stage = 1; return CMD; }
      if(AP.stage === 1){ const alt = t.elev + a.gear + Math.max(0, along + 120) * Math.tan(3.2 * D2R);
        flyTo(t.lat, t.lon, alt, a.vsf * 1.3, t.hdg + clamp(off / (220 * J), -.7, .7)); CMD.flaps = 1; if(agl < (a.jet ? 14 : 5) && along < 500 * J) AP.stage = 2; if(along < -400 * J) AP.stage = 0; return CMD; }
      const flare = a.jet ? Math.min(16 * D2R, 15 * D2R * Math.pow(a.vsf / Math.max(S.V, 10), 2)) - 1.1 * D2R : 5 * D2R;      /* the big jet eases its sink to about a metre a second */
      CMD.x = clamp((clamp(wrapPi(t.hdg - S.psi) * 1.5, -.2, .2) - S.ph) * 2.6, -1, 1); CMD.y = clamp((flare - S.th) * 3, -1, 1); CMD.thr = agl > (a.jet ? 4 : 2.5) ? (a.jet ? .3 : .25) : 0; CMD.brake = false; CMD.flaps = 1; return CMD;
    }
    flyTo(S.lat + Math.cos(AP.hold) * .01, S.lon + Math.sin(AP.hold) * .01 / Math.cos(S.lat), AP.alt, a.vc, AP.hold); return CMD;      /* hold height and heading */
  }
  function landTarget(){      /* where the autopilot would land: the mission's place, else the nearest runway end within 25 km */
    if(M && M.def.end === 'water'){ const z = M.def.zone, la = z[0] * D2R, lo = z[1] * D2R, h = bearing(S.lat, S.lon, la, lo), p = dest(la, lo, h + PI, 350); return { lat:p[0], lon:p[1], hdg:h, elev:groundAt(la, lo) }; }
    let best = null; const pick = (ap, end) => { const r = rwInfo(ap, end), p = dest(r.lat, r.lon, r.hdg, 150 * (S.spec.big || 1)), d = distM(S.lat, S.lon, r.lat, r.lon) + Math.abs(wrapPi(r.hdg - bearing(S.lat, S.lon, r.lat, r.lon))) * 3000;
      if(!best || d < best.d) best = { d, lat:p[0], lon:p[1], hdg:r.hdg, elev:groundAt(p[0], p[1]) }; };
    if(M && M.def.end === 'runway'){ pick(AIRPORTS.find(x => x.id === M.def.target[0]), M.def.target[1]); return best; }
    AIRPORTS.forEach(ap => { if(distM(S.lat, S.lon, ap.rw[0] * D2R, ap.rw[1] * D2R) < 25000 * (S.spec.big || 1)){ pick(ap, 0); pick(ap, 1); } }); return best;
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
    M = { def, rings, rr:def.rr || RINGR, i:0, hit:0, help:false, oops:0, over:false, res:null, prev:[S.lat, S.lon] };
  }
  function missionStep(){
    if(!M || M.over) return;
    if(M.i < M.rings.length){
      const r = M.rings[M.i], la = r[0] * D2R, lo = r[1] * D2R, d = Math.hypot(distM(S.lat, S.lon, la, lo), S.alt - r[2]);
      const course = bearing(M.prev[0], M.prev[1], la, lo), past = distM(la, lo, S.lat, S.lon) * Math.cos(wrapPi(bearing(la, lo, S.lat, S.lon) - course));
      if(d < M.rr * 1.2){ M.hit++; M.i++; M.prev = [la, lo]; emit('ring', { hit:true, i:M.i, label:r[3] || '' }); }
      else if(past > 6 * M.rr){ M.i++; M.prev = [la, lo]; emit('ring', { hit:false, i:M.i }); }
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
  const QL = { lite:{ rs:.6, cap:1, sse:5, msaa:1, maxT:12, clouds:8, cache:60, motes:24 }, balanced:{ rs:.85, cap:1.25, sse:3, msaa:1, maxT:13, clouds:20, cache:100, motes:48 }, full:{ rs:1, cap:1.5, sse:2, msaa:4, maxT:13, clouds:34, cache:160, motes:70 },
    /* a shared screen (a browser in the cloud, like a co-browsing Web Viewer, with no graphics chip): the simplest picture, drawn at most 30 times a second */
    shared:{ rs:.38, cap:1, sse:12, msaa:1, maxT:11, clouds:0, cache:40, motes:0 } };
  let SHARED = Q.get('shared') === '1';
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
  const inPack = (x, y, L) => { if(L < 5) return false; const s = L - 6; if(s >= 0) return hasBlock(x >> s, y >> s); const w = 1 << -s; for(let i = 0; i < w; i++) for(let j = 0; j < w; j++) if(hasBlock((x << -s) + i, (y << -s) + j)) return true; return false; };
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
  const packPic = src => { let p = PIMG.get(src); if(!p){ p = loadImg(src); PIMG.set(src, p); if(PIMG.size > 30) PIMG.delete(PIMG.keys().next().value); } return p; };
  /* a fine grain laid over ground that has been enlarged, so low flying has texture to rush past instead of a smooth blur */
  let NZ = null;
  function grainTex(){ if(NZ) return NZ; NZ = document.createElement('canvas'); NZ.width = NZ.height = 512; const g = NZ.getContext('2d'), d = g.createImageData(512, 512), a = d.data; let sd = 12345;
    const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296, co = new Float32Array(16384); for(let i = 0; i < 16384; i++) co[i] = rnd();
    for(let y = 0; y < 512; y++) for(let x = 0; x < 512; x++){ const v = 128 + (rnd() - .5) * 64 + (co[(y >> 2) * 128 + (x >> 2)] - .5) * 56, i = (y * 512 + x) * 4; a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255; }
    g.putImageData(d, 0, 0); return NZ; }
  /* cut one 256-dot square out of a bigger picture. d is how many levels it is being enlarged by, counting from the picture's own size. */
  function cut(im, sx, sy, size, d, x, y){
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    const m = d >= 3 && size >= 4 ? 1 : 0, k = 256 * m / size; g.drawImage(im, sx - m, sy - m, size + 2 * m, size + 2 * m, -k, -k, 256 + 2 * k, 256 + 2 * k);
    if(d >= 3 && QN !== 'lite'){ try{ g.globalAlpha = Math.min(.62, .2 * (d - 2)); g.globalCompositeOperation = 'overlay'; g.drawImage(grainTex(), (x * 97 + y * 57) & 255, (x * 31 + y * 71) & 255, 256, 256, 0, 0, 256, 256); }catch(e){} g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    return c;
  }
  function packImage(x, y, z, P){
    let src, d, px, py;
    if(z <= 4){ const pz = Math.max(0, z - 2); d = z - pz; px = x >> d; py = y >> d; src = 'w' + pz + '_' + px + '_' + py; }
    else { if(!P) return null; d = z - P; px = x >> d; py = y >> d; src = 's' + P + '_' + px + '_' + py; }
    const size = 1024 / (1 << d);
    return packPic(PACKDIR + src + '.jpg').then(im => cut(im, (x - (px << d)) * size, (y - (py << d)) * size, size, d, x, y));
  }
  /* sharper maps only: below the streamed pictures' finest level, enlarge the finest one and add the grain */
  function liveUp(x, y, z){ const d = z - 14, px = x >> d, py = y >> d, size = 256 / (1 << d); return packPic(EOX + '14/' + py + '/' + px + '.jpg').then(im => cut(im, (x - (px << d)) * size, (y - (py << d)) * size, size, d + 2, x, y)); }
  const V3 = () => new C.Cartesian3(), sENU = { m:null }, T = {};
  let plane = null, prop = null, ringEnts = [], zoneEnts = [], clouds = null, worldP = null, fovS = 1.047;
  function world(onStep){
    if(worldP) return worldP;
    worldP = loadCesium(onStep).then(Ces => {
      C = Ces; CARTO = new C.Cartographic(); try{ C.CreditDisplay.cesiumCredit = new C.Credit('CesiumJS'); }catch(e){}
      const tp = new C.CustomHeightmapTerrainProvider({ width:65, height:65, tilingScheme:new C.WebMercatorTilingScheme(), callback:terrain });
      tp.getTileDataAvailable = (x, y, L) => L <= QL[QN].maxT;
      const q = QL[QN];
      W = new C.CesiumWidget('globe', { baseLayer:false, terrainProvider:tp, skyBox:false, skyAtmosphere:new C.SkyAtmosphere(), scene3DOnly:true, shouldAnimate:false, msaaSamples:q.msaa, creditContainer:$('cesCred'),
        contextOptions:{ webgl:{ powerPreference:'high-performance', alpha:false } } });
      if(SET.quality === 'auto' && (SHARED || softGL())){ SHARED = true; QN = 'shared'; setTimeout(() => toast('This looks like a shared screen, so Fab Air is using its simplest picture. It flies most smoothly on your own device.', 6000), 2500); }      /* round 72: a shared screen starts on the simplest picture straight away */
      const sc = W.scene; sc.screenSpaceCameraController.enableInputs = false; sc.globe.depthTestAgainstTerrain = true; sc.globe.enableLighting = true; sc.highDynamicRange = false;
      sc.globe.baseColor = C.Color.fromCssColorString('#16324f'); sc.backgroundColor = C.Color.fromCssColorString('#8fc3ea'); if(sc.moon) sc.moon.show = false; sc.fog.enabled = true;
      const live = new C.UrlTemplateImageryProvider({ url:EOX + '{z}/{y}/{x}.jpg', maximumLevel:18, credit:'Sentinel-2 cloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)' });
      const streamed = live.requestImage.bind(live);
      live.requestImage = function(x, y, z, req){
        const P = z >= 5 ? mosFor(x, y, z) : 0;
        if(z <= 4 || (P && P >= z - 2) || (!NET.ok && P)) return packImage(x, y, z, P);      /* the pack has it (or is all there is) */
        if(!NET.ok) return Promise.reject(new Error('offline'));
        if(z > 14) return liveUp(x, y, z).then(c => { netOk(); return c; }, e => { netFail(); if(P) return packImage(x, y, z, P); throw e; });
        const r = streamed(x, y, z, req); if(r) r.then(netOk, netFail); return r; };
      live.errorEvent.addEventListener(() => {});
      const lay = sc.imageryLayers.addImageryProvider(live);
      /* the satellite's pictures are dark and flat, above all over towns: lift them so the ground and the landmarks on it can be seen */
      lay.brightness = 1.22; lay.contrast = 1.14; lay.saturation = 1.3; lay.gamma = 1.06;
      try{ sc.fog.density *= .45; if('visualDensityScalar' in sc.fog) sc.fog.visualDensityScalar *= .5; sc.globe.atmosphereLightIntensity = 12; }catch(e){}      /* thinner haze, so distant landmarks stand out */
      ['m', 'mm', 'a', 'b', 'c', 'd', 'e', 'f', 'g'].forEach(k => { T[k] = V3(); }); sENU.m = new C.Matrix4(); T.r3 = new C.Matrix3(); T.mod = new C.Matrix4();
      LABELS.forEach(L => W.entities.add({ position:C.Cartesian3.fromDegrees(L[2], L[1], packElev(L[1] * D2R, L[2] * D2R) + 120), label:{ text:L[0], font:'600 15px sans-serif', fillColor:C.Color.WHITE, outlineColor:C.Color.fromCssColorString('#2B1A12'), outlineWidth:4,
        style:C.LabelStyle.FILL_AND_OUTLINE, distanceDisplayCondition:new C.DistanceDisplayCondition(0, 14000), scaleByDistance:new C.NearFarScalar(1500, 1, 14000, .6), disableDepthTestDistance:Number.POSITIVE_INFINITY } }));
      applyQuality(); buildRunways(); sc.preRender.addEventListener(frame);
      return W;
    });
    worldP.catch(() => { worldP = null; });
    return worldP;
  }
  /* a browser drawing 3D without a graphics chip (software WebGL) is almost always a shared cloud browser, or a very old device */
  function softGL(){ try{ const gl = W.scene.context._gl, ext = gl.getExtension('WEBGL_debug_renderer_info'), r = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(r); }catch(e){ return false; } }
  function goShared(why){ SHARED = true; if(SET.quality === 'auto') QN = 'shared'; applyQuality(); buildClouds(); buildMotes(); if(why) toast(why, 6000); }
  function applyQuality(){ if(!W) return; const q = QL[QN], sc = W.scene; W.targetFrameRate = QN === 'shared' ? 30 : undefined; try{ const lo = QN === 'shared'; sc.globe.enableLighting = !lo; sc.fog.enabled = !lo; if(sc.skyAtmosphere) sc.skyAtmosphere.show = !lo; sc.globe.showGroundAtmosphere = !lo; }catch(e){}      /* the sky and haze cost most without a graphics chip; the plain blue sky stays */ W.useBrowserRecommendedResolution = false; W.resolutionScale = q.rs * Math.min(1, q.cap / (window.devicePixelRatio || 1)); sc.globe.maximumScreenSpaceError = q.sse; sc.globe.tileCacheSize = q.cache; try{ sc.msaaSamples = q.msaa; }catch(e){} }
  /* the aircraft, made from simple shapes in BeMoreFab colours, with #bemorefab lettering and Fab on the tail. x is forwards, y is left, z is up. */
  let FOX = null, decals = [];
  function textTex(txt, css){ const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const g = c.getContext('2d'); g.font = '900 148px "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = css; g.fillText(txt, 512, 102, 1000); return c; }
  function buildPlane(a){
    const sc = W.scene; if(plane){ sc.primitives.remove(plane); plane = null; } if(prop){ sc.primitives.remove(prop); prop = null; } decals.forEach(d => sc.primitives.remove(d)); decals = [];
    const VF = C.PerInstanceColorAppearance.VERTEX_FORMAT, INK = '#2B1A12', GLASS = '#27455f', L = [];
    const at = (x, y, z) => C.Matrix4.fromTranslation(new C.Cartesian3(x, y, z)), mul = (...m) => m.reduce((p, q) => C.Matrix4.multiply(p, q, new C.Matrix4()));
    const RX = d => C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationX(d * D2R)), RY = d => C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationY(d * D2R)), RZ = d => C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationZ(d * D2R));
    const add = (geom, m, css) => L.push(new C.GeometryInstance({ geometry:geom, modelMatrix:m, attributes:{ color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(css)) } }));
    const ell = (rx, ry, rz) => new C.EllipsoidGeometry({ radii:new C.Cartesian3(rx, ry, rz), vertexFormat:VF, stackPartitions:14, slicePartitions:14 });
    const box = (dx, dy, dz) => C.BoxGeometry.fromDimensions({ dimensions:new C.Cartesian3(dx, dy, dz), vertexFormat:VF });
    const cyl = (len, rt, rb) => new C.CylinderGeometry({ length:len, topRadius:rt, bottomRadius:rb, slices:28, vertexFormat:VF });
    /* a flat picture (lettering or Fab) fixed to the aircraft: xa is the way the picture's left-to-right runs, ya its bottom-to-top */
    const decal = (img, w, h, xa, ya, p) => { if(!img) return; try{ const za = [xa[1] * ya[2] - xa[2] * ya[1], xa[2] * ya[0] - xa[0] * ya[2], xa[0] * ya[1] - xa[1] * ya[0]];
      const m = new C.Matrix4(xa[0] * w, ya[0] * h, za[0], p[0], xa[1] * w, ya[1] * h, za[1], p[1], xa[2] * w, ya[2] * h, za[2], p[2], 0, 0, 0, 1);
      const pr = sc.primitives.add(new C.Primitive({ geometryInstances:new C.GeometryInstance({ geometry:new C.PlaneGeometry({ vertexFormat:C.VertexFormat.POSITION_NORMAL_AND_ST }) }),
        appearance:new C.MaterialAppearance({ material:new C.Material({ fabric:{ type:'Image', uniforms:{ image:img } }, translucent:true }), translucent:true, closed:false, flat:true }), asynchronous:false })); pr.fabLocal = m; decals.push(pr); }catch(e){} };      /* fabLocal: where it sits on the aircraft (a one-piece shape must be placed by its own matrix each frame) */
    const sides = (img, w, h, x, y, z) => { decal(img, w, h, [-1, 0, 0], [0, 0, 1], [x, y, z]); decal(img, w, h, [1, 0, 0], [0, 0, 1], [x, -y, z]); };
    if(a.jet){      /* the Skyliner: a twin-engine wide-body of our own design */
      add(cyl(44, 2.9, 2.9), mul(at(0, 0, 0), RY(90)), a.c2); add(ell(7.5, 2.9, 2.9), at(22, 0, 0), a.c2); add(cyl(11, 2.9, .9), mul(at(-27.5, 0, .3), RY(90)), a.c1); add(ell(1.9, 2.25, .75), at(25.6, 0, 1.55), GLASS);
      [1, -1].forEach(s => { add(box(7.5, 27, .55), mul(at(1.5, 0, -1.3), RZ(28 * s), RX(5 * s), at(0, 13.5 * s, 0)), a.c2); add(box(3.4, 3.2, .5), mul(at(1.5, 0, -1.3), RZ(28 * s), RX(5 * s), at(-1.2, 28.2 * s, .1)), a.c1);
        add(cyl(5.6, 1.75, 1.6), mul(at(2.2, 9.3 * s, -3.0), RY(90)), a.c1); add(cyl(.3, 1.45, 1.45), mul(at(5.0, 9.3 * s, -3.0), RY(90)), INK); add(cyl(2, 1.05, .5), mul(at(-1.5, 9.3 * s, -3.0), RY(90)), '#8d949b'); add(box(4, .5, 1.7), at(.4, 9.3 * s, -1.6), a.c2);
        add(box(4.2, 10, .4), mul(at(-24.5, 0, 1.0), RZ(33 * s), RX(6 * s), at(0, 5 * s, 0)), a.c2); add(box(36, .08, .42), at(3, 2.76 * s, 1.0), GLASS);
        add(box(.5, .5, 2.6), at(-1.5, 4.8 * s, -3.4), INK); add(ell(.78, .4, .78), at(-.7, 4.8 * s, -4.42), INK); add(ell(.78, .4, .78), at(-2.4, 4.8 * s, -4.42), INK); });
      add(box(7.5, .5, 10), mul(at(-24.5, 0, 7.2), RY(-33)), a.c2); add(box(2.2, .52, 2.4), mul(at(-24.5, 0, 7.2), RY(-33), at(-2.6, 0, 3.8)), a.c1);
      add(box(.35, .35, 2.6), at(19.5, 0, -3.5), INK); add(ell(.62, .3, .62), at(19.5, 0, -4.58), INK);
      sides(textTex('#bemorefab', a.c1), 10, 1.9, 12, 2.93, -.6); sides(FOX, 4.3, 6, -24.9, .3, 7.5);
    } else {
      add(ell(3.5, .62, .72), at(0, 0, 0), a.c1); add(ell(.75, .56, .6), at(2.95, 0, -.04), INK); add(ell(1.15, .6, .5), at(.95, 0, .36), GLASS);
      add(box(1.55, 10.6, .16), at(.55, 0, .82), a.c2); add(box(1.56, 1.1, .17), at(.55, 4.9, .82), a.c1); add(box(1.56, 1.1, .17), at(.55, -4.9, .82), a.c1);
      add(box(.95, 3.5, .1), at(-3.05, 0, .18), a.c2); add(box(1.2, .1, 1.35), at(-3.0, 0, .8), a.c2); add(box(.5, .11, .5), at(-3.25, 0, 1.2), a.c1);
      if(a.water){ [1.35, -1.35].forEach(y => { add(ell(2.7, .36, .34), at(.45, y, -1.68), a.c2); add(box(.12, .12, 1.1), at(1.3, y, -1.0), INK); add(box(.12, .12, 1.1), at(-.5, y, -1.0), INK); }); }
      else { [.95, -.95].forEach(y => { add(box(.1, .1, .95), at(.8, y, -.85), INK); add(ell(.32, .13, .32), at(.8, y, -1.28), INK); }); add(box(.1, .1, .8), at(2.5, 0, -.9), INK); add(ell(.28, .12, .28), at(2.5, 0, -1.32), INK); }
      decal(textTex('#bemorefab', INK), 5.4, 1.0, [0, -1, 0], [1, 0, 0], [.55, 0, .915]); sides(textTex('#bemorefab', a.water ? INK : a.c2), 2.3, .43, -1.0, .63, .02); sides(FOX, .82, 1.15, -3.0, .07, .82);
      const pm = mul(at(3.72, 0, -.04), RY(90));
      prop = sc.primitives.add(new C.Primitive({ geometryInstances:[new C.GeometryInstance({ geometry:new C.CylinderGeometry({ length:.04, topRadius:1.05, bottomRadius:1.05, vertexFormat:VF }),
        attributes:{ color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(INK).withAlpha(.22)) } })], appearance:new C.PerInstanceColorAppearance({ translucent:true, flat:true }), asynchronous:false })); prop.fabLocal = pm;
    }
    plane = sc.primitives.add(new C.Primitive({ geometryInstances:L, appearance:new C.PerInstanceColorAppearance({ translucent:false, closed:true }), asynchronous:false }));
  }
  /* specks of dust and mist that stream past, so speed can be seen as well as read */
  let motes = null; const MO = [];
  function buildMotes(){
    try{ const sc = W.scene; if(motes) sc.primitives.remove(motes); motes = sc.primitives.add(new C.PointPrimitiveCollection()); MO.length = 0; const n = QL[QN].motes, cs = S.spec.cam || 1, B = 130 * cs;
      for(let i = 0; i < n; i++){ MO.push([(Math.random() * 2 - 1) * B, (Math.random() * 2 - 1) * B, (Math.random() * 2 - 1) * B * .5]);
        motes.add({ position:new C.Cartesian3(), pixelSize:2.2, color:C.Color.WHITE.withAlpha(.6), scaleByDistance:new C.NearFarScalar(5 * cs, 2.2, 150 * cs, .5), translucencyByDistance:new C.NearFarScalar(18 * cs, .7, 140 * cs, 0) }); }
    }catch(e){ motes = null; }
  }
  function moveMotes(enu, dt){
    if(!motes) return; motes.show = S.V > 6; if(!motes.show) return; const B = 130 * (S.spec.cam || 1), cg = Math.cos(S.gam), de = S.V * cg * Math.sin(S.psi) * dt, dn = S.V * cg * Math.cos(S.psi) * dt, du = S.V * Math.sin(S.gam) * dt;
    const wrapB = (v, b) => v < -b ? v + 2 * b : v > b ? v - 2 * b : v;
    for(let i = 0; i < MO.length; i++){ const o = MO[i]; o[0] = wrapB(o[0] - de, B); o[1] = wrapB(o[1] - dn, B); o[2] = wrapB(o[2] - du, B * .5); T.c.x = o[0]; T.c.y = o[1]; T.c.z = o[2]; motes.get(i).position = C.Matrix4.multiplyByPoint(enu, T.c, T.d); }
  }
  /* ---------- landmarks (round 62): simple 3D models of famous places, made from plain shapes and set on the real ground.
     Each is [name, latitude, longitude, compass bearing of its long side, label height, builder]. In a builder, x runs along the bearing,
     y to its left and z up, in metres. Positions, sizes and colours are a draft for a teacher to check. ---------- */
  const STONE = '#b8a98c', SAND = '#d8b77a';
  /* a Harland and Wolff gantry crane: two pairs of legs, a long beam across the dock and the trolley on top (yellow, as in Belfast) */
  const CRANE = (K, top) => { const y = '#f2c230', z = top - 18;
    [-64, 64].forEach(x => { K.beam([x, -16, 0], [x, -5, z], 4.5, y); K.beam([x, 16, 0], [x, 5, z], 4.5, y); K.box(x, 0, 2, 8, 36, 4, y); K.box(x, 0, z * .5, 4, 22, 3, y); });
    K.box(0, 0, z + 4, 152, 11, 9, y); K.box(-8, 0, z + 13, 22, 13, 10, y); K.box(46, 0, z + 11, 10, 11, 6, '#d9a91c'); };
  const LMS = [
    ['Tower Bridge', 51.5055, -0.0754, 352, 80, K => { const bl = '#5f9fc6'; K.box(0, 0, 9, 244, 18, 2.5, '#6b6f76');
      [-30.5, 30.5].forEach(x => { K.box(x, 0, 24, 14, 14, 52, STONE); K.pyr(x, 0, 50, 16, 15, '#5b6470'); K.box(x * 3.75, 0, 10, 12, 20, 24, STONE);
        [-8, 8].forEach(y => K.beam([x * 1.2, y, 40], [x * 3.6, y, 14], 1.6, bl)); });
      K.box(0, 4.5, 43, 61, 3, 3.5, bl); K.box(0, -4.5, 43, 61, 3, 3.5, bl); }],
    ['London Eye', 51.5033, -0.1195, 25, 150, K => { const w = '#f2f4f6', R = 60, H = 68;
      for(let i = 0; i < 32; i++){ const a0 = i / 32 * 2 * PI, a1 = (i + 1) / 32 * 2 * PI, p = [R * Math.cos(a0), 0, H + R * Math.sin(a0)]; K.beam(p, [R * Math.cos(a1), 0, H + R * Math.sin(a1)], 1.3, w);
        if(i % 2 === 0){ K.beam([0, 0, H], p, .4, w); K.ell((R + 2.6) * Math.cos(a0), 0, H + (R + 2.6) * Math.sin(a0), 2.5, 1.9, 1.9, '#cfe3ee'); } }
      K.ell(0, 0, H, 2.6, 4.5, 2.6, w); K.beam([0, -4, H], [-21, -27, -3], 2.3, w); K.beam([0, -4, H], [21, -27, -3], 2.3, w); }],
    ['The O2', 51.503, 0.0032, 90, 120, K => { K.ell(0, 0, 0, 182, 182, 50, '#f1efe6'); for(let i = 0; i < 12; i++){ const a = (i + .5) / 12 * 2 * PI, c = Math.cos(a), s = Math.sin(a); K.beam([104 * c, 104 * s, 24], [132 * c, 132 * s, 98], 2.4, '#f2c230'); } }],
    ['Big Ben', 51.5007, -0.1246, 5, 115, K => { K.box(0, 0, 29, 12, 12, 66, '#c9b88f'); K.box(0, 0, 68, 13.5, 13.5, 12, '#e8d9a0'); K.pyr(0, 0, 74, 13.5, 22, '#565c66');
      K.box(-125, -12, 9, 230, 42, 28, '#c9b88f'); K.box(-248, -14, 45, 22, 22, 100, '#c9b88f'); K.pyr(-125, -12, 23, 12, 62, '#565c66'); }],
    ['The Shard', 51.5045, -0.0865, 0, 330, K => { K.pyr(0, 0, -6, 62, 316, '#9fc4d8'); }],
    ['Canary Wharf', 51.5049, -0.0195, 90, 260, K => { K.box(0, 0, 98, 54, 54, 204, '#c9ced3'); K.pyr(0, 0, 200, 54, 35, '#aeb6bd');      /* the towers around it now come from the laser survey */
      }],
    ['Battersea Power Station', 51.482, -0.1446, 350, 125, K => { const br = '#8c4a36'; K.box(0, 0, 18, 165, 155, 48, br); [-62, 62].forEach(x => [-50, 50].forEach(y => { K.box(x, y, 26, 24, 24, 58, br); K.cyl(x, y, 79, 50, 4.5, 6, '#efe9da'); })); }],
    ['St Paul’s Cathedral', 51.5138, -0.0984, 75, 130, K => { const s = '#d6d2c4'; K.box(0, 0, 13, 155, 36, 34, s); K.box(8, 0, 13, 36, 76, 34, s); K.cyl(8, 0, 42, 26, 17, 17, s); K.ell(8, 0, 55, 17, 17, 22, '#93a3a6'); K.cyl(8, 0, 88, 24, 1.5, 3.5, s);
      [-13, 13].forEach(y => K.box(-70, y, 30, 10, 10, 68, s)); }],
    ['Forth Bridge', 56.0006, -3.3886, 344, 150, K => { const r = '#8a2a1f', t = 3.2; K.box(0, 0, 47, 2460, 9, 3, r);
      [-600, 0, 600].forEach(x0 => { [-9, 9].forEach(y => { [-1, 1].forEach(d => { const X = k => x0 + d * k;
          K.beam([X(40), y, -4], [X(40), y, 104], t, r); K.beam([X(40), y, 104], [X(247), y, 52], t, r); K.beam([X(40), y, 4], [X(247), y, 44], t, r);
          K.beam([X(109), y, 86.5], [X(109), y, 17.5], 2, r); K.beam([X(178), y, 69], [X(178), y, 31], 2, r);
          K.beam([X(40), y, 104], [X(109), y, 17.5], 2, r); K.beam([X(109), y, 86.5], [X(178), y, 31], 2, r); K.beam([X(178), y, 69], [X(247), y, 44], 2, r); });
          K.beam([x0 - 40, y, 4], [x0 + 40, y, 104], 2.2, r); K.beam([x0 + 40, y, 4], [x0 - 40, y, 104], 2.2, r); K.beam([x0 - 40, y, 104], [x0 + 40, y, 104], t, r); });
        [-40, 40].forEach(dx => K.beam([x0 + dx, -9, 104], [x0 + dx, 9, 104], 2.2, r)); });
      [-300, 300].forEach(x => [-9, 9].forEach(y => K.box(x, y, 50, 106, t, 8, r))); }],
    ['Edinburgh Castle', 55.9486, -3.1999, 80, 60, K => { K.box(0, 0, 6, 120, 60, 26, '#8f8a80'); K.box(-15, 5, 26, 34, 26, 16, '#9c968a'); K.cyl(40, -8, 22, 14, 17, 17, '#8f8a80'); K.box(-45, -10, 24, 22, 14, 12, '#9c968a'); }],
    ['Great Pyramid of Giza', 29.9792, 31.1342, 90, 170, K => { K.pyr(0, 0, -8, 230.3, 146.5, SAND); }],
    ['Pyramid of Khafre', 29.9761, 31.1308, 90, 170, K => { K.pyr(0, 0, -8, 215.3, 144.4, '#d2b074'); K.pyr(0, 0, 91.4, 73.2, 45.6, '#efe3c4'); }],
    ['Pyramid of Menkaure', 29.9725, 31.1283, 90, 95, K => { K.pyr(0, 0, -6, 104, 71, '#cfa56c'); [-60, 0, 60].forEach(x => K.pyr(x, -105, -3, 36, 25, '#cfa56c')); }],
    ['Titanic Belfast', 54.6081, -5.9099, 0, 50, K => { const al = '#b9c3c9', dk = '#8e9aa2'; K.box(0, 0, 14, 44, 44, 28, dk);
      [45, 135, 225, 315].forEach(b => { const a = (90 - b) * D2R, c = Math.cos(a), s2 = Math.sin(a); K.beam([6 * c, 6 * s2, 12], [46 * c, 46 * s2, 30], 26, al); K.beam([10 * c, 10 * s2, 2], [40 * c, 40 * s2, 6], 18, dk); }); }],
    ['Samson', 54.60957, -5.89783, 133, 112, K => { CRANE(K, 92); }],
    ['Goliath', 54.60468, -5.90486, 133, 104, K => { CRANE(K, 84); }],
    ['Great Sphinx', 29.9753, 31.1376, 90, 50, K => { const c = '#cfae74'; K.box(-12, 0, 5, 57, 13, 14, c); K.box(20, 0, 13, 11, 10, 14, c); K.box(27, 0, 1, 20, 13, 5, c); }]
  ];
  function pyramid(base, h){      /* four flat faces, so each side of a pyramid catches the sun differently */
    const b = base / 2, P = [[-b, -b, 0], [b, -b, 0], [b, b, 0], [-b, b, 0]], pos = [], nor = [];
    for(let i = 0; i < 4; i++){ const p = P[i], q = P[(i + 1) % 4], e1 = [q[0] - p[0], q[1] - p[1], 0], e2 = [-p[0], -p[1], h];
      let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(n[0], n[1], n[2]); n = n.map(v => v / l);
      [p, q, [0, 0, h]].forEach(v => { pos.push(v[0], v[1], v[2]); nor.push(n[0], n[1], n[2]); }); }
    return new C.Geometry({ attributes:{ position:new C.GeometryAttribute({ componentDatatype:C.ComponentDatatype.DOUBLE, componentsPerAttribute:3, values:new Float64Array(pos) }),
      normal:new C.GeometryAttribute({ componentDatatype:C.ComponentDatatype.FLOAT, componentsPerAttribute:3, values:new Float32Array(nor) }) },
      indices:new Uint16Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), primitiveType:C.PrimitiveType.TRIANGLES, boundingSphere:C.BoundingSphere.fromVertices(pos) });
  }
  function makeLandmark(L){
    const VF = C.PerInstanceColorAppearance.VERTEX_FORMAT, inst = [], g = packElev(L[1] * D2R, L[2] * D2R);
    const Tm = (x, y, z) => C.Matrix4.fromTranslation(new C.Cartesian3(x, y, z));
    const push = (geometry, modelMatrix, css) => inst.push(new C.GeometryInstance({ geometry, modelMatrix, attributes:{ color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(css)) } }));
    const K = {
      box:(cx, cy, cz, dx, dy, dz, css) => push(C.BoxGeometry.fromDimensions({ dimensions:new C.Cartesian3(dx, dy, dz), vertexFormat:VF }), Tm(cx, cy, cz), css),
      cyl:(cx, cy, cz, len, rt, rb, css) => push(new C.CylinderGeometry({ length:len, topRadius:rt, bottomRadius:rb, slices:24, vertexFormat:VF }), Tm(cx, cy, cz), css),
      ell:(cx, cy, cz, rx, ry, rz, css) => push(new C.EllipsoidGeometry({ radii:new C.Cartesian3(rx, ry, rz), vertexFormat:VF, stackPartitions:16, slicePartitions:24 }), Tm(cx, cy, cz), css),
      pyr:(cx, cy, z0, base, h, css) => push(pyramid(base, h), Tm(cx, cy, z0), css),
      beam:(p, q, t, css) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], len = Math.hypot(d[0], d[1], d[2]), x = d.map(v => v / len), up = Math.abs(x[2]) > .95 ? [0, 1, 0] : [0, 0, 1];
        let y = [up[1] * x[2] - up[2] * x[1], up[2] * x[0] - up[0] * x[2], up[0] * x[1] - up[1] * x[0]]; const yl = Math.hypot(y[0], y[1], y[2]); y = y.map(v => v / yl);
        const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
        push(C.BoxGeometry.fromDimensions({ dimensions:new C.Cartesian3(len, t, t), vertexFormat:VF }), new C.Matrix4(x[0], y[0], z[0], (p[0] + q[0]) / 2, x[1], y[1], z[1], (p[1] + q[1]) / 2, x[2], y[2], z[2], (p[2] + q[2]) / 2, 0, 0, 0, 1), css); }
    };
    L[5](K);
    const enu = C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(L[2], L[1], g)), mm = C.Matrix4.multiply(enu, C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationZ((90 - L[3]) * D2R)), new C.Matrix4());
    W.scene.primitives.add(new C.Primitive({ geometryInstances:inst, modelMatrix:mm, appearance:new C.PerInstanceColorAppearance({ translucent:false, closed:true }), asynchronous:false }));
    W.entities.add({ position:C.Cartesian3.fromDegrees(L[2], L[1], g + L[4]), label:{ text:L[0], font:'600 15px sans-serif', fillColor:C.Color.WHITE, outlineColor:C.Color.fromCssColorString('#2B1A12'), outlineWidth:4,
      style:C.LabelStyle.FILL_AND_OUTLINE, distanceDisplayCondition:new C.DistanceDisplayCondition(0, 9000), scaleByDistance:new C.NearFarScalar(1500, 1, 9000, .6), disableDepthTestDistance:Number.POSITIVE_INFINITY } });
  }
  /* build the landmarks near this flight, once each (their ground height comes from the map pack, which is loaded by then) */
  async function buildLandmarks(){
    if(!W) return; for(const L of LMS){ if(L.done || distM(S.lat, S.lon, L[1] * D2R, L[2] * D2R) > 90000) continue; L.done = true; try{ await preloadPack(L[1] * D2R, L[2] * D2R); makeLandmark(L); }catch(e){ L.done = false; } }
  }

  /* the real tall buildings of a city, as plain boxes with their measured heights (from the laser survey; made by towers.py). One file per city. */
  const CITIES = [{"id": "london", "lat": 51.5055, "lon": -0.045}, {"id": "edinburgh", "lat": 55.955, "lon": -3.25}, {"id": "manchester", "lat": 53.355, "lon": -2.27}, {"id": "cardiff", "lat": 51.397, "lon": -3.34}, {"id": "belfast", "lat": 54.607, "lon": -5.905}];
  const TOWERCOL = ['#9fb4c4', '#b9c5cd', '#8ea5b8', '#c8cdd0', '#a9b3ad', '#b3a999', '#96a9bf'];
  async function buildTowers(){
    if(!W) return; for(const c of CITIES){ if(c.done || distM(S.lat, S.lon, c.lat * D2R, c.lon * D2R) > 60000) continue; c.done = true;
      try{ const r = await fetch(PACKDIR + 'towers_' + c.id + '.json'); if(!r.ok) throw new Error('towers'); const d = await r.json(); await preloadPack(c.lat * D2R, c.lon * D2R);
        const VF = C.PerInstanceColorAppearance.VERTEX_FORMAT, inst = [], la0 = c.lat * D2R, lo0 = c.lon * D2R, g0 = packElev(la0, lo0), cl = Math.cos(la0);
        d.t.forEach((t, i) => { const la = t[0] * D2R, lo = t[1] * D2R, e = (lo - lo0) * cl * RE, n = (la - la0) * RE, g = packElev(la, lo) - g0 - (e * e + n * n) / (2 * RE), h = t[5] + 10;      /* the Earth curves away a few metres across a city */
          const m = C.Matrix4.multiply(C.Matrix4.fromTranslation(new C.Cartesian3(e, n, g + h / 2 - 10)), C.Matrix4.fromRotationTranslation(C.Matrix3.fromRotationZ((90 - t[4]) * D2R)), new C.Matrix4());
          inst.push(new C.GeometryInstance({ geometry:C.BoxGeometry.fromDimensions({ dimensions:new C.Cartesian3(t[2], t[3], h), vertexFormat:VF }), modelMatrix:m,
            attributes:{ color:C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(TOWERCOL[(i * 7 + Math.round(t[5])) % TOWERCOL.length])) } })); });
        if(inst.length) W.scene.primitives.add(new C.Primitive({ geometryInstances:inst, modelMatrix:C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromRadians(lo0, la0, g0)), appearance:new C.PerInstanceColorAppearance({ translucent:false, closed:true }), asynchronous:false }));
        c.n = inst.length;
      }catch(e){ c.done = false; } }
  }
  /* runways painted sharply on the ground: close up, the satellite picture of a runway is only a pale smudge */
  function runwayTex(ap){
    const H = 4096, c = document.createElement('canvas'); c.width = 128; c.height = H; const g = c.getContext('2d'), L = rwInfo(ap, 0).len, k = H / L, kx = 128 / ap.w;
    g.fillStyle = '#3b3e44'; g.fillRect(0, 0, 128, H); g.fillStyle = '#eef0ee'; g.fillRect(4, 0, 3, H); g.fillRect(121, 0, 3, H);
    for(let m = 160; m < L - 160; m += 60) g.fillRect(62, m * k, 4, 30 * k);
    [0, 1].forEach(e => { const y0 = e ? 8 * k : H - 38 * k; for(let i = 0; i < 8; i++) g.fillRect(14 + i * 13 + (i > 3 ? 5 : 0), y0, 7, 30 * k);      /* threshold stripes; end 0 is at the bottom of the picture */
      [300, 450].forEach(d => { const y = e ? d * k : H - (d + 24) * k; g.fillRect(28, y, 16, 24 * k); g.fillRect(84, y, 16, 24 * k); });
      g.save(); g.translate(64, e ? 60 * k : H - 60 * k); if(e) g.rotate(PI); g.scale(1, k / kx); g.font = '900 38px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ap.ends[e], 0, 0); g.restore(); });
    return c;
  }
  function buildRunways(){
    const sc = W.scene, aniso = !!(sc.context && sc.context.textureFilterAnisotropic);
    AIRPORTS.forEach(ap => { try{ const r = rwInfo(ap, 0), hw = ap.w / 2, P = [dest(r.lat, r.lon, r.hdg - PI / 2, hw), dest(r.lat, r.lon, r.hdg + PI / 2, hw), dest(r.lat2, r.lon2, r.hdg + PI / 2, hw), dest(r.lat2, r.lon2, r.hdg - PI / 2, hw)];
      /* our own texture, so a runway seen at a shallow angle keeps its markings crisp instead of smearing into grey */
      const cv = runwayTex(ap), tex = new C.Texture({ context:sc.context, source:cv, sampler:new C.Sampler({ minificationFilter:aniso ? C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR : C.TextureMinificationFilter.LINEAR, magnificationFilter:C.TextureMagnificationFilter.LINEAR, maximumAnisotropy:aniso ? 16 : 1 }) });
      if(aniso) tex.generateMipmap();
      /* the ground gives each point its place in the runway's box of longitude and latitude (0 to 1 each way); turn that into "across" and "along" the runway */
      const lons = P.map(p => p[1]), lats = P.map(p => p[0]), w0 = Math.min(...lons), s0 = Math.min(...lats), dLo = (Math.max(...lons) - w0) * RE * Math.cos(r.lat), dLa = (Math.max(...lats) - s0) * RE;
      const e0 = (w0 - r.lon) * RE * Math.cos(r.lat), n0 = (s0 - r.lat) * RE, sh = Math.sin(r.hdg), ch = Math.cos(r.hdg);
      const mat = new C.Material({ fabric:{ uniforms:{ image:cv, ua:new C.Cartesian3(dLo * ch / ap.w, -dLa * sh / ap.w, (e0 * ch - n0 * sh) / ap.w + .5), va:new C.Cartesian3(dLo * sh / r.len, dLa * ch / r.len, (e0 * sh + n0 * ch) / r.len) },
        source:'czm_material czm_getMaterial(czm_materialInput m){ czm_material o = czm_getDefaultMaterial(m); vec2 uv = vec2(dot(ua.xy, m.st) + ua.z, dot(va.xy, m.st) + va.z); o.diffuse = texture(image, clamp(uv, 0.0, 1.0)).rgb; o.alpha = 1.0; return o; }' }, translucent:false });
      mat.uniforms.image = tex;
      sc.groundPrimitives.add(new C.GroundPrimitive({ geometryInstances:new C.GeometryInstance({ geometry:new C.PolygonGeometry({ polygonHierarchy:new C.PolygonHierarchy(P.map(p => C.Cartesian3.fromRadians(p[1], p[0]))) }) }),
        appearance:new C.MaterialAppearance({ material:mat, flat:true }), classificationType:C.ClassificationType.TERRAIN, asynchronous:false }));
    }catch(e){} });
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
    M.rings.forEach(r => { const la = r[0] * D2R, lo = r[1] * D2R; ringEnts.push(W.entities.add({ polyline:{ positions:circle(la, lo, r[2], M.rr, bearing(prev[0], prev[1], la, lo)), width:5, arcType:C.ArcType.NONE, material:glow('#F0B913', .7) } })); prev = [la, lo]; });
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
  let flying = false, paused = true, last = 0, accT = 0, view = 'chase', camPsi = 0, camGam = 0, hudT = 0, fpsN = 0, fpsT = 0, lowFps = 0, hiFps = 0;
  function frame(){
    const now = performance.now(), dt = Math.min(.1, (now - last) / 1000 || 0); last = now; pollPad(); readStick(dt);
    if(flying && !paused){ accT += dt; let n = 0; while(accT >= 1 / 60 && n++ < 8){ simStep(1 / 60); missionStep(); accT -= 1 / 60; } if(n >= 8) accT = 0; handle(); watchFps(dt); sndTick(); fabStep(dt); }
    if(flying) draw(dt);
  }
  function draw(dt){
    const pos = C.Cartesian3.fromRadians(S.lon, S.lat, S.alt, undefined, T.a), enu = C.Transforms.eastNorthUpToFixedFrame(pos, undefined, sENU.m);
    const sp = Math.sin(S.psi), cp = Math.cos(S.psi), ct = Math.cos(S.th), st = Math.sin(S.th), cr = Math.cos(S.ph), sr = Math.sin(S.ph);
    const f = [sp * ct, cp * ct, st], r0 = [cp, -sp, 0], u0 = [r0[1] * f[2] - r0[2] * f[1], r0[2] * f[0] - r0[0] * f[2], r0[0] * f[1] - r0[1] * f[0]];
    const r = [r0[0] * cr - u0[0] * sr, r0[1] * cr - u0[1] * sr, r0[2] * cr - u0[2] * sr], u = [u0[0] * cr + r0[0] * sr, u0[1] * cr + r0[1] * sr, u0[2] * cr + r0[2] * sr];
    if(plane){ const R = T.r3; R[0] = f[0]; R[1] = f[1]; R[2] = f[2]; R[3] = -r[0]; R[4] = -r[1]; R[5] = -r[2]; R[6] = u[0]; R[7] = u[1]; R[8] = u[2];
      C.Matrix4.multiplyByMatrix3(enu, R, T.mod); plane.modelMatrix = C.Matrix4.clone(T.mod, plane.modelMatrix); plane.show = view !== 'cockpit';
      if(prop){ C.Matrix4.multiply(T.mod, prop.fabLocal, prop.modelMatrix); prop.show = plane.show && S.thr > .03; }
      for(let i = 0; i < decals.length; i++){ C.Matrix4.multiply(T.mod, decals[i].fabLocal, decals[i].modelMatrix); decals[i].show = plane.show; } }
    if(!paused) moveMotes(enu, dt);
    const cam = W.camera, k = Math.min(1, 3.2 * dt); camPsi = wrap(camPsi + wrapPi(S.psi - camPsi) * k); camGam += ((S.onGround ? 0 : S.th * .3) - camGam) * k;
    let P, D, U; const a = S.spec, cs = a.cam || 1;
    if(view === 'cockpit'){ const e = a.eye || [.4, .95]; P = new C.Cartesian3(f[0] * e[0] + u[0] * e[1], f[1] * e[0] + u[1] * e[1], f[2] * e[0] + u[2] * e[1]); D = new C.Cartesian3(f[0], f[1], f[2]); U = new C.Cartesian3(u[0], u[1], u[2]); }
    else if(view === 'show'){ const b = S.psi - .9, d = 17 * cs; P = new C.Cartesian3(Math.sin(b) * d, Math.cos(b) * d, Math.max(3.2 * cs, S.gnd - S.alt + 2.5));      /* from ahead and to the left, to admire the aircraft */
      D = C.Cartesian3.normalize(new C.Cartesian3(-P.x, -P.y, .4 * cs - P.z), new C.Cartesian3()); U = new C.Cartesian3(0, 0, 1); }
    else { const d = 24 * cs, cg = Math.cos(camGam), sg = Math.sin(camGam); P = new C.Cartesian3(-Math.sin(camPsi) * d * cg, -Math.cos(camPsi) * d * cg, Math.max(6.5 * cs - d * sg, S.gnd - S.alt + 2.5));
      D = C.Cartesian3.normalize(new C.Cartesian3(f[0] * 30 * cs - P.x, f[1] * 30 * cs - P.y, (f[2] * 12 + 2.5) * cs - P.z), new C.Cartesian3()); U = new C.Cartesian3(0, 0, 1); }
    /* speed you can see: the view widens as the aircraft goes faster, and the camera trembles a little on the ground roll and at speed */
    const fv = (60 + 20 * clamp((S.V - a.vs * .7) / (a.vc * 1.05), 0, 1)) * D2R; fovS += (fv - fovS) * Math.min(1, 1.6 * dt); try{ cam.frustum.fov = fovS; }catch(e){}
    if(!paused && view !== 'show' && QN !== 'shared'){ const sh = (S.onGround ? .05 * clamp(S.V / a.vs, 0, 1) : .022 * Math.pow(S.V / a.vc, 2)) * Math.sqrt(cs); P.x += (Math.random() - .5) * sh; P.y += (Math.random() - .5) * sh; P.z += (Math.random() - .5) * sh; }
    C.Matrix4.multiplyByPoint(enu, P, cam.position); C.Matrix4.multiplyByPointAsVector(enu, D, cam.direction); C.Cartesian3.normalize(cam.direction, cam.direction);
    C.Matrix4.multiplyByPointAsVector(enu, U, T.b); C.Cartesian3.cross(cam.direction, T.b, cam.right); C.Cartesian3.normalize(cam.right, cam.right); C.Cartesian3.cross(cam.right, cam.direction, cam.up);
    hudT += dt; if(hudT > .12){ hudT = 0; hud(); }
  }
  function watchFps(dt){      /* if the picture is slow for a few seconds, switch to a lighter one (once per step down) */
    fpsN++; fpsT += dt; if(fpsT < 4) return; const fps = fpsN / fpsT; fpsN = 0; fpsT = 0; if(SET.quality !== 'auto') return;
    if(QN === 'lite' && fps < 12){ lowFps++; if(lowFps >= 2){ lowFps = 0; hiFps = -99; goShared('The picture is still slow, so Fab Air is using its simplest one. Flying is smoothest on your own device.'); } return; }
    lowFps = fps < 20 ? lowFps + 1 : 0; if(lowFps >= 2 && QN !== 'lite' && QN !== 'shared'){ QN = QN === 'full' ? 'balanced' : 'lite'; lowFps = 0; hiFps = -99; applyQuality(); toast('Switched to a lighter picture to keep the flying smooth.'); }
    if(QN === 'shared') return;
    hiFps = fps > 50 ? hiFps + 1 : Math.min(hiFps, 0); if(hiFps >= 2 && QN === 'balanced'){ QN = 'full'; hiFps = -99; applyQuality(); }      /* a fast device gets the sharpest picture (once; it steps back down if that proves too much) */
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
      if(k === 'takeoff'){ toast('Airborne!'); say('Radio', ['r_air']); }
      else if(k === 'ring'){ toast(d.hit ? 'Ring ' + d.i + (d.label ? ': ' + d.label : '') + '. Lovely flying!' : 'Missed that one. On to the next.'); paintRings(); fx(d.hit ? 'ring' : 'soft');
        if(d.hit && d.label && VO['look_' + slug(d.label)]) say('Cabin', ['look_' + slug(d.label)]); else if(M && d.i === Math.ceil(M.rings.length / 2) && d.i < M.rings.length) say('Radio', ['r_half'], 'half'); else if(d.hit && M && d.i < M.rings.length) fab('f_ring_hit', 20);
        if(M && d.i >= M.rings.length && M.def.end !== 'rings') say('Cabin', ['c_land'], 'land'); }
      else if(k === 'bounce'){ fx('thump'); toast('A bit of a bump. Add power to go round again, or ease it down gently.', 3600); }
      else if(k === 'touchdown'){ fx(d.k === 'water' ? 'splash' : 'thump'); say('Radio', [d.k === 'water' ? 'r_splash' : 'r_land']); if(d.sink < 2) say('Fab', ['f_landed'], 'landed'); SAVE.log.landings++; if(d.ap) SAVE.log.places[d.ap] = 1; else if(d.k === 'water') SAVE.log.places.water = 1; save();
        toast((d.sink < 1.2 ? 'Smooth as silk!' : d.sink < 2 ? 'Nice landing.' : 'Down safely.') + (d.k === 'runway' ? ' Brakes on.' : d.k === 'water' ? ' Splashdown!' : ' A field landing!')); }
      else if(k === 'stopped'){ if(S.spec.jet) say('Cabin', ['c_bye'], 'bye'); if(M && !M.over && M.def.end !== 'rings') missionEnd(d); else if(!M){ const ap = AIRPORTS.find(x => x.id === d.ap); toast('You have landed' + (ap ? ' at ' + ap.n : d.k === 'water' ? ' on the water' : ' in a field') + '. Power up to fly again.', 4200); } }
      else if(k === 'oops'){ respawn(d); say('Fab', ['f_again']); }
      else if(k === 'missionEnd'){ logFlight(); say('Radio', ['r_done']); if(W) setTimeout(() => resultCard(d), 900); }
    }
  }
  function respawn(kind){
    say('Radio', ['r_again']); if(M) M.oops++; const words = kind === 'water' ? 'This aircraft needs a runway, not water. Back up we go!' : kind === 'hill' ? 'The hill got in the way. Back up we go!' : 'That was a steep one. Let’s try that again.';
    const put = () => { if(M && M.def.end === 'runway' && M.i >= M.rings.length - 1){ const s = M.def.start.final; place({ ac:S.spec.id, start:{ final:[s[0], s[1], 4000] } }); }
      else { const hd = M && M.i < M.rings.length ? bearing(S.lat, S.lon, M.rings[M.i][0] * D2R, M.rings[M.i][1] * D2R) : S.psi; Object.assign(S, { onGround:false, wet:false, alt:Math.max(S.gnd, 0) + 380, V:S.spec.vc, th:4 * D2R, ph:0, gam:0, thr:.6, psi:hd, land:null, air:1, flaps:0 }); } AP.on = false; };
    if(!W){ put(); return; }
    paused = true; const fd = $('fade'); $('fadeIn').textContent = words; fd.hidden = false; requestAnimationFrame(() => fd.classList.add('on'));
    setTimeout(() => { put(); camPsi = S.psi; setTimeout(() => { fd.classList.remove('on'); paused = false; setTimeout(() => { fd.hidden = true; }, 400); }, 500); }, 1500);
  }

  /* ---------- sound (round 62). The engine, the wind and the small effects are made on the device, so nothing is downloaded for them.
     The radio and cabin voices are short recordings made once with the open-source Kokoro voice model (Apache 2.0), kept in fabair/snd.
     Every spoken line is also shown as words on screen. Calm by design: no alarms, no emergencies. ---------- */
  const VO = {"r_to":["Fab Air One, the runway is clear. Cleared for take-off. Have a lovely flight.",5.59],"r_tow":["Fab Air One, the water is clear. Take off whenever you are ready.",4.61],"r_air":["Fab Air One, airborne. Looking good.",2.88],"r_free":["Fab Air One, the sky is yours. Fly wherever you like.",4.22],"r_app":["Fab Air One, runway ahead. Cleared to land. Take your time.",4.65],"r_land":["Fab Air One, welcome down. Lovely landing.",3.56],"r_splash":["Fab Air One, splashdown confirmed. Nicely done.",3.84],"r_again":["Fab Air One, no problem at all. Climb away, and try again whenever you are ready.",5.7],"r_done":["Fab Air One, mission complete. Thank you, and well flown.",3.99],"r_half":["Fab Air One, you are halfway there. Lovely flying.",3.71],"r_auto":["Fab Air One, autopilot is flying. Sit back for a moment.",4.56],"p_EGLC":["London City Tower",1.98],"p_EGPH":["Edinburgh Tower",1.79],"p_EGCC":["Manchester Tower",1.86],"p_EGFF":["Cardiff Tower",1.51],"p_EGAC":["Belfast City Tower",2.09],"p_EIDW":["Dublin Tower",1.56],"p_lomond":["Loch Lomond Radio",2.15],"p_windermere":["Windermere Radio",1.96],"p_giza":["Giza Radio",1.66],"c_welcome":["Hello everyone, and welcome aboard this Fab Air flight. Sit back, relax, and enjoy the view.",5.82],"c_land":["We will be landing soon. Please make sure your seatbelt is fastened.",4.16],"c_bye":["Welcome back to the ground. Thank you for flying with Fab Air. We hope to see you again soon.",5.57],"look_the-o2":["If you look out of the window, you can see the O2.",3.07],"look_canary-wharf":["If you look out of the window, you can see Canary Wharf.",3.33],"look_tower-bridge":["If you look out of the window, you can see Tower Bridge.",3.18],"look_london-eye":["If you look out of the window, you can see the London Eye.",3.22],"look_battersea-power-station":["If you look out of the window, you can see Battersea Power Station.",3.84],"look_forth-bridge":["If you look out of the window, you can see the Forth Bridge.",3.24],"look_cramond-island":["If you look out of the window, you can see Cramond Island.",3.33],"look_edinburgh-castle":["If you look out of the window, you can see Edinburgh Castle.",3.39],"look_arthurs-seat":["If you look out of the window, you can see Arthur’s Seat.",3.24],"look_luss":["If you look out of the window, you can see the village of Luss.",3.37],"look_ambleside":["If you look out of the window, you can see Ambleside.",3.16],"look_grasmere":["If you look out of the window, you can see Grasmere.",2.96],"look_langdale-pikes":["If you look out of the window, you can see the Langdale Pikes.",3.48],"look_wastwater":["If you look out of the window, you can see Wastwater.",3.2],"look_great-pyramid-of-giza":["If you look out of the window, you can see the Great Pyramid of Giza.",3.95],"look_pyramid-of-khafre":["If you look out of the window, you can see the Pyramid of Khafre.",3.63],"look_pyramid-of-menkaure":["If you look out of the window, you can see the Pyramid of Menkaure.",3.9],"look_great-sphinx":["If you look out of the window, you can see the Great Sphinx.",3.31],"look_forth-bridges":["If you look out of the window, you can see the three Forth bridges.",3.67],"look_scafell-pike":["We are passing Scafell Pike, the highest mountain in England.",3.86]};
  Object.assign(VO, {"f_hello": ["Hi, Captain! I’m Fab, your co-pilot. Ready when you are!", 3.77], "f_bear_r": ["Bear right a little.", 1.78], "f_bear_l": ["Bear left a little.", 1.8], "f_turn_r": ["Turn right.", 1.44], "f_turn_l": ["Turn left.", 1.46], "f_hard_r": ["Hard right! It’s behind us.", 2.18], "f_hard_l": ["Hard left! It’s behind us.", 2.26], "f_on": ["Spot on. Continue as you are.", 2.5], "f_on2": ["That’s it! Keep going straight.", 2.21], "f_up": ["Climb a little.", 1.58], "f_down": ["Down a little.", 1.54], "f_ring": ["Fly through the middle of the ring!", 2.4], "f_w_low": ["Warning! We’re getting low. Pull up gently.", 2.78], "f_w_slow": ["Warning! We’re too slow. Nose down and add some power.", 3.48], "f_w_steep": ["Whoa, that’s a steep turn. Level the wings a bit.", 3.19], "f_go": ["Full power, and keep it straight!", 2.47], "f_lift": ["Now ease the stick back. Up we go!", 2.71], "f_line": ["Line up with the runway.", 2.04], "f_flaps": ["Flaps down will help us slow down.", 2.52], "f_flare": ["Nose up a touch. Gently does it.", 2.52], "f_brakes": ["Brakes on!", 1.42], "f_water": ["Aim for the orange circle on the water.", 2.9], "f_g1": ["Great flying!", 1.63], "f_g2": ["Wow, you’re a natural!", 2.02], "f_g3": ["Smooth as anything!", 1.92], "f_g4": ["I love this view!", 1.85], "f_nearly": ["Nearly there! Keep going.", 2.11], "f_ring_hit": ["Got it! On to the next one.", 2.09], "f_landed": ["We did it! Brilliant landing!", 2.23], "f_again": ["Don’t worry. Let’s try again.", 2.3]});      /* round 69: Fab, the co-pilot (bm_daniel raised to a boy's voice) */
  const AU = { ctx:null, out:null, eng:null, noise:null, vbuf:{}, q:[], busy:false, tok:0, timer:0, said:{}, log:[], live:[], ch:{} };
  const vol = () => SET.sound === 'off' ? 0 : SET.sound === 'quiet' ? .2 : .55;
  const slug = s => String(s).toLowerCase().replace(/’/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  /* make the sound system inside a tap or key press (tablets only allow sound to begin that way) */
  function sndPrime(){
    if(SET.sound === 'off') return false; const A = window.AudioContext || window.webkitAudioContext; if(!A) return false;
    try{
      if(!AU.ctx){ const c = AU.ctx = new A(); AU.out = c.createGain(); AU.out.gain.value = vol(); AU.out.connect(c.destination);
        const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); let low = 0; for(let i = 0; i < d.length; i++){ const w = Math.random() * 2 - 1; low = (low + .04 * w) / 1.04; d[i] = low * 6 + w * .25; } AU.noise = nb; }
      AU.out.gain.value = vol(); if(AU.ctx.state === 'suspended') AU.ctx.resume(); return true;
    }catch(e){ AU.ctx = null; return false; }
  }
  function sndStart(){ if(sndPrime()) try{ engBuild(); }catch(e){} }
  ['pointerdown', 'keydown'].forEach(n => document.addEventListener(n, () => { if(AU.ctx && AU.ctx.state === 'suspended' && flying && !paused && SET.sound !== 'off') try{ AU.ctx.resume(); }catch(e){} }, true));
  function engStop(){ const E = AU.eng; if(!E) return; E.nodes.forEach(n => { try{ n.stop(); }catch(e){} try{ n.disconnect(); }catch(e){} }); try{ E.g.disconnect(); E.wg.disconnect(); }catch(e){} AU.eng = null; }
  function engBuild(){
    const c = AU.ctx; if(!c) return; engStop(); const E = AU.eng = { jet:!!S.spec.jet, nodes:[] }, g = c.createGain(); g.gain.value = 0; g.connect(AU.out); E.g = g;
    const noise = () => { const s = c.createBufferSource(); s.buffer = AU.noise; s.loop = true; s.start(0, Math.random()); E.nodes.push(s); return s; };
    if(E.jet){ const n = noise(), bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .7; n.connect(bp); bp.connect(g); E.f = bp;
      const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; og.gain.value = .025; o.connect(og); og.connect(g); o.start(); E.nodes.push(o); E.o = o; }
    else { const o1 = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g2 = c.createGain(); o1.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.Q.value = 1.2; g2.gain.value = .3;
      o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); o1.start(); o2.start(); E.nodes.push(o1, o2); E.o = o1; E.o2 = o2; E.f = lp; }
    const w = noise(), wl = c.createBiquadFilter(), wg = c.createGain(); wl.type = 'lowpass'; wg.gain.value = 0; w.connect(wl); wl.connect(wg); wg.connect(AU.out); E.wl = wl; E.wg = wg;
  }
  /* each frame: the engine follows the power, the wind follows the speed, and both are softer from the pilot's seat or under a voice */
  function sndTick(){
    const E = AU.eng, c = AU.ctx; if(!E || !c) return; const t = c.currentTime, a = S.spec, thr = S.thr, sp = clamp(S.V / a.vc, 0, 1.6), inside = view === 'cockpit', duck = AU.busy ? .5 : 1;
    if(E.jet){ E.f.frequency.setTargetAtTime(450 + 1500 * thr + 300 * sp, t, .25); E.o.frequency.setTargetAtTime(700 + 1700 * thr, t, .4); E.g.gain.setTargetAtTime((.09 + .3 * thr) * (inside ? .55 : 1) * duck, t, .2); }
    else { const f = 38 + 58 * thr + 10 * sp; E.o.frequency.setTargetAtTime(f, t, .15); E.o2.frequency.setTargetAtTime(f * 2.01, t, .15); E.f.frequency.setTargetAtTime((inside ? 260 : 420) + 700 * thr, t, .2); E.g.gain.setTargetAtTime((.05 + .16 * thr) * duck, t, .15); }
    E.wl.frequency.setTargetAtTime(300 + 900 * sp, t, .3); E.wg.gain.setTargetAtTime(Math.min(.5, .28 * sp * sp) * (inside ? .6 : 1) * duck, t, .3);
  }
  function sndIdle(){ const E = AU.eng, c = AU.ctx; if(!E || !c) return; E.g.gain.setTargetAtTime(0, c.currentTime, .4); E.wg.gain.setTargetAtTime(0, c.currentTime, .4); }
  function fx(kind){
    const c = AU.ctx; if(!c || SET.sound === 'off' || c.state !== 'running') return; const t = c.currentTime;
    const tone = (f, t0, dur, v, type) => { const o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t + t0); g.gain.linearRampToValueAtTime(v, t + t0 + .02); g.gain.exponentialRampToValueAtTime(.0008, t + t0 + dur); o.connect(g); g.connect(AU.out); o.start(t + t0); o.stop(t + t0 + dur + .05); };
    const burst = (type, f, q, t0, dur, v) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = AU.noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(v, t + t0); g.gain.exponentialRampToValueAtTime(.0008, t + t0 + dur); s.connect(fl); fl.connect(g); g.connect(AU.out); s.start(t + t0, Math.random()); s.stop(t + t0 + dur + .05); };
    if(kind === 'ring'){ tone(784, 0, .5, .15); tone(1047, .12, .7, .13); }
    else if(kind === 'chime'){ tone(659, 0, .9, .15); tone(523, .45, 1.1, .15); }
    else if(kind === 'click'){ burst('bandpass', 1800, 1, 0, .07, .2); }
    else if(kind === 'thump'){ burst('lowpass', 160, .7, 0, .35, .9); burst('bandpass', 2400, 3, .02, .16, .1); }
    else if(kind === 'splash'){ burst('bandpass', 1300, .6, 0, 1.1, .45); burst('lowpass', 200, .7, 0, .5, .6); }
    else if(kind === 'soft'){ tone(392, 0, .5, .09); }
    else if(kind === 'flaps'){ const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(175, t + .9); lp.type = 'lowpass'; lp.frequency.value = 900;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .08); g.gain.setValueAtTime(.05, t + .8); g.gain.linearRampToValueAtTime(0, t + 1); o.connect(lp); lp.connect(g); g.connect(AU.out); o.start(t); o.stop(t + 1.05); }
  }
  let capT = 0;
  function cap(text, ms){ const e = $('hCap'); if(!e) return; clearTimeout(capT); e.textContent = text || ''; e.hidden = !text; if(text) capT = setTimeout(() => { e.hidden = true; }, ms || 4000); }
  const vget = k => AU.vbuf[k] || (AU.vbuf[k] = fetch(BASE + 'snd/' + k + '.mp3').then(r => { if(!r.ok) throw new Error('clip'); return r.arrayBuffer(); }).then(b => new Promise((res, rej) => AU.ctx.decodeAudioData(b, res, rej))).catch(() => null));
  function voiceChain(who){ const c = AU.ctx; if(AU.ch[who]) return AU.ch[who]; const g = c.createGain();
    if(who === 'Radio'){ const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 420; lp.type = 'lowpass'; lp.frequency.value = 2900; g.gain.value = 1.5; g.connect(hp); hp.connect(lp); lp.connect(AU.out); }
    else { g.gain.value = 1.15; g.connect(AU.out); } return (AU.ch[who] = g); }
  /* say a line. who is 'Radio' (the tower) or 'Cabin' (the cabin crew); keys are short clips played one after another. */
  function say(who, keys, once){
    if((who === 'Fab' ? SET.copilot === 'off' : SET.radio === 'off') || !flying) return; keys = keys.filter(k => VO[k]); if(!keys.length) return; if(once){ if(AU.said[once]) return; AU.said[once] = 1; }
    AU.log.push(who + ':' + keys.join('+')); if(AU.log.length > 60) AU.log.shift(); if(AU.q.length >= 2) return;
    AU.q.push({ who, keys }); if(!AU.busy) sayNext();
  }
  async function sayNext(){
    const it = AU.q.shift(); if(!it){ AU.busy = false; return; } AU.busy = true; const my = ++AU.tok, c = AU.ctx;
    const words = it.keys.map(k => VO[k][0]), secs = it.keys.reduce((t, k) => t + VO[k][1], 0);
    cap(it.who + ' · ' + (it.keys[0][0] === 'p' && words.length > 1 ? words[0] + ': ' + words.slice(1).join(' ') : words.join(' ')), secs * 1000 + (it.who === 'Cabin' ? 3200 : 1700));
    let waitMs = Math.max(2400, secs * 1000 + 600);
    if(c && SET.sound !== 'off' && c.state === 'running'){
      const bufs = await Promise.all(it.keys.map(vget)); if(my !== AU.tok) return;
      if(bufs.every(Boolean)){ let t = c.currentTime + .2; if(it.who !== 'Fab') fx(it.who === 'Cabin' ? 'chime' : 'click'); if(it.who === 'Cabin') t += 1.5; const ch = voiceChain(it.who);
        bufs.forEach(b => { const s = c.createBufferSource(); s.buffer = b; s.connect(ch); s.start(t); t += b.duration + .05; AU.live.push(s); }); waitMs = (t - c.currentTime) * 1000 + 400; } }
    const go = () => { if(my !== AU.tok) return; if(flying && paused && M && !M.over){ AU.timer = setTimeout(go, 400); return; } AU.live.length = 0; sayNext(); };
    AU.timer = setTimeout(go, waitMs);
  }
  function sndQuiet(){ AU.tok++; AU.q.length = 0; AU.busy = false; clearTimeout(AU.timer); AU.live.forEach(s => { try{ s.stop(); }catch(e){} }); AU.live.length = 0; cap(''); }
  function sndSet(v){ SET.sound = v; save(); if(v === 'off'){ sndQuiet(); engStop(); if(AU.ctx) try{ AU.ctx.suspend(); }catch(e){} } else if(flying){ sndStart(); } if(AU.out) AU.out.gain.value = vol(); sndLabel(); }
  function sndLabel(){ const b = $('bSnd'); if(b){ b.textContent = SET.sound === 'off' ? 'Sound: off' : SET.sound === 'quiet' ? 'Sound: quiet' : 'Sound: on'; b.setAttribute('aria-pressed', SET.sound === 'off' ? 'false' : 'true'); } }
  /* the first radio call of a flight */
  function opening(cfg){
    AU.said = {}; cpReset(); const s = cfg.start; if(S.spec.jet) say('Cabin', ['c_welcome']);
    if(s.ap) say('Radio', ['p_' + s.ap, 'r_to']); else if(s.water) say('Radio', ['p_' + s.water, 'r_tow']); else if(s.final) say('Radio', ['p_' + s.final[0], 'r_app']); else say('Radio', ['p_' + (cfg.station || ''), 'r_free']);
  }

  /* ---------- Fab, your co-pilot (round 69). A few times a second Fab looks at the flying and, when there is something useful to say and
     nobody else is speaking, says one short line: which way to turn (bear, turn, hard left or right), "continue as you are" once back on
     course, climb or come down for a ring, a calm warning (low, slow, a steep turn), take-off and landing help, and a well done now and then.
     Each line is also shown as words, and a big arrow shows the way for a moment. Never while the autopilot flies. ---------- */
  const CP = { t:0, gap:3, cool:{}, steer:'', onT:0, goodT:0, idleT:0, acc:0, once:{} };
  function cpReset(){ Object.assign(CP, { t:0, gap:3, cool:{}, steer:'', onT:0, goodT:0, idleT:0, acc:0, once:{} }); }
  let cueT = 0;
  function cue(text, dir){ const e = $('hCue'); if(!e) return; e.textContent = text; e.className = 'h-cue' + (dir ? ' ' + dir : ''); e.hidden = false; clearTimeout(cueT); cueT = setTimeout(() => { e.hidden = true; }, 2300); }
  function fab(key, cool, show, dir){
    if(SET.copilot === 'off' || AU.busy || AU.q.length || CP.gap > 0 || (CP.cool[key] || 0) > CP.t) return false; const few = SET.copilot === 'fewer';
    CP.cool[key] = CP.t + (cool || 14) * (few ? 2 : 1); CP.gap = few ? 10 : 4.5; say('Fab', [key]); if(show) cue(show, dir); return true;
  }
  function fabStep(dt){
    CP.t += dt; CP.gap -= dt; if(SET.copilot === 'off' || AP.on) return; CP.acc += dt; if(CP.acc < .4) return; const st = CP.acc; CP.acc = 0;
    const a = S.spec, agl = S.alt - a.gear - S.gnd;
    if(S.stall && !S.onGround){ CP.goodT = 0; fab('f_w_slow', 8, '⚠ Too slow: nose down, more power', 'warn'); return; }
    if(!S.onGround && agl < 70 && S.vs < -7){ CP.goodT = 0; fab('f_w_low', 8, '⚠ Low: pull up gently', 'warn'); return; }
    if(!S.onGround && Math.abs(S.ph) > 55 * D2R){ fab('f_w_steep', 15, 'Level the wings a bit', 'warn'); return; }
    if(S.onGround){
      if(S.land){ if(S.V > 4 && !CP.once.brk && fab('f_brakes', 30, 'Brakes on', '')) CP.once.brk = 1; return; }
      if(S.V < 3){ CP.idleT += st; if(CP.idleT > 5 && S.thr < .5) fab('f_go', 20, '▲ Full power', ''); }
      else if(S.V > a.vs * .95 && S.V < a.vs * 1.6) fab('f_lift', 12, 'Ease the stick back', '');
      return;
    }
    CP.idleT = 0; let tg = null, kind = '';
    if(M && !M.over && M.i < M.rings.length){ const r = M.rings[M.i]; tg = [r[0] * D2R, r[1] * D2R, r[2]]; kind = 'ring'; }
    else if(M && !M.over && M.def.end === 'water'){ const z = M.def.zone; tg = [z[0] * D2R, z[1] * D2R, null]; kind = 'water'; }
    else if(M && !M.over && M.def.end === 'runway'){ const t = landTarget(); if(t){ tg = [t.lat, t.lon, null]; kind = 'runway'; } }
    if(tg){
      const rel = wrapPi(bearing(S.lat, S.lon, tg[0], tg[1]) - S.psi) * R2D, d = distM(S.lat, S.lon, tg[0], tg[1]), R = rel > 0, ar = Math.abs(rel);
      if(kind === 'water' && !CP.once.water && fab('f_water', 60)){ CP.once.water = 1; return; }
      if(kind === 'runway' && d < 6000){
        if(!S.flaps && !CP.once.flaps && d < 5000 && fab('f_flaps', 40, 'Flaps down', '')){ CP.once.flaps = 1; return; }
        if(agl < 18 && S.vs < -1.5 && !CP.once.flare && fab('f_flare', 30, 'Nose up a touch', '')){ CP.once.flare = 1; return; }
        if(ar > 8 && ar <= 40 && d < 4000 && !CP.once.line && fab('f_line', 30, R ? 'Line up: bear right ›' : '‹ Line up: bear left', R ? 'r' : 'l')){ CP.once.line = 1; CP.steer = 'b'; return; }
      }
      if(ar > 110){ CP.onT = 0; if(fab(R ? 'f_hard_r' : 'f_hard_l', 7, R ? 'HARD RIGHT ▶▶' : '◀◀ HARD LEFT', R ? 'r' : 'l')) CP.steer = 'h'; return; }
      if(ar > 30){ CP.onT = 0; if(fab(R ? 'f_turn_r' : 'f_turn_l', 8, R ? 'Turn right ▶' : '◀ Turn left', R ? 'r' : 'l')) CP.steer = 't'; return; }
      if(ar > 8){ CP.onT = 0; if(fab(R ? 'f_bear_r' : 'f_bear_l', 9, R ? 'Bear right ›' : '‹ Bear left', R ? 'r' : 'l')) CP.steer = 'b'; return; }
      CP.onT += st;
      if(CP.steer && CP.onT > 1.2 && fab(CP.t % 2 < 1 ? 'f_on' : 'f_on2', 10, '✓ Continue as you are', 'ok')){ CP.steer = ''; return; }
      if(kind === 'ring'){ const dz = tg[2] - S.alt;
        if(d < 2500 && dz > 60 && fab('f_up', 10, '▲ Climb a little', '')) return;
        if(d < 2500 && dz < -60 && fab('f_down', 10, '▼ Down a little', '')) return;
        if(d < 700 && fab('f_ring', 25)) return;
        if(M.i === M.rings.length - 1 && d < 2000 && !CP.once.nearly && fab('f_nearly', 60)){ CP.once.nearly = 1; return; } }
    }
    CP.goodT += st; if(CP.goodT > (SET.copilot === 'fewer' ? 90 : 45) && fab(['f_g1', 'f_g2', 'f_g3', 'f_g4'][Math.floor(CP.t) % 4], 30)) CP.goodT = 0;
  }
  /* Fab says hello on the hangar screen, after a tap (tablets only allow sound to start from a tap) */
  function fabHello(){
    if(!sndPrime()) return false;
    vget('f_hello').then(b => { if(!b || !AU.ctx) return; const s = AU.ctx.createBufferSource(); s.buffer = b; s.connect(voiceChain('Fab')); s.start(); }); return true;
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
  const toggleView = () => { view = view === 'chase' ? 'cockpit' : view === 'cockpit' ? 'show' : 'chase'; toast(view === 'chase' ? 'Outside view' : view === 'cockpit' ? 'Pilot’s view' : 'Admiring view: see the BeMoreFab colours'); };
  const toggleFlaps = () => { S.flaps = S.flaps ? 0 : 1; fx('flaps'); toast(S.flaps ? 'Flaps down: slower and steadier for landing' : 'Flaps up'); };
  const autoBtn = () => { apSet(!AP.on); if(AP.on){ say('Radio', ['r_auto'], 'auto'); if(AP.mode === 'land') say('Cabin', ['c_land'], 'land'); } toast(AP.on ? (AP.mode === 'land' ? 'Autopilot: landing for you' : AP.mode === 'ring' ? 'Autopilot: flying to the next ring' : 'Autopilot: holding height and heading') : 'You have control.'); };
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
    $('bPause').onclick = () => pause(true); $('bSnd').onclick = () => sndSet(SET.sound === 'on' ? 'quiet' : SET.sound === 'quiet' ? 'off' : 'on'); sndLabel(); $('bCam').onclick = toggleView; $('bFlaps').onclick = toggleFlaps; $('bAuto').onclick = autoBtn;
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
    home:() => { const st = MISSIONS.reduce((t, m) => t + ((SAVE.best[m.id] || {}).stars || 0), 0), max = MISSIONS.length * 3, rk = rank(st), nx = MISSIONS.find(m => ((SAVE.best[m.id] || {}).stars || 0) < 3) || MISSIONS[0], nb = (SAVE.best[nx.id] || {}).stars || 0, ni = MISSIONS.indexOf(nx);
      return `<div class="fa">
      <header class="fa-top"><div class="fa-logo" aria-label="Fab Air">${PLANEMARK}<b>Fab Air</b></div>
        <nav class="fa-nav" aria-label="Fab Air"><button type="button" data-hztab="missions" aria-pressed="${HZ.tab === 'missions'}">Missions</button><button type="button" data-hztab="free" aria-pressed="${HZ.tab === 'free'}">Free flight</button><button type="button" data-go="logbook">My logbook</button><button type="button" data-go="help">How to fly</button><button type="button" data-go="settings">Settings</button></nav>
        <div class="fa-pilot" title="${st} of ${max} stars"><span class="fa-wings">${WINGS}</span><span><b>${rk[0]}</b><small>${CODE ? esc(CODE) : 'Guest pilot'} · ★ ${st}</small></span></div></header>
      <section class="fa-hero">${hangarSky()}<div class="fa-hero-in"><h1>Where would you like to fly today?</h1><p>Real places, real hills, real flying. Your co-pilot Fab comes too.</p>
        <div class="fa-search" role="region" aria-label="Find a flight"><div class="fa-tabs" role="tablist"><button type="button" role="tab" data-hztab="missions" aria-selected="${HZ.tab === 'missions'}">${ICO.map} Missions</button><button type="button" role="tab" data-hztab="free" aria-selected="${HZ.tab === 'free'}">${ICO.cloud} Free flight</button></div>
        ${HZ.tab === 'free' ? freeSearch() : missionSearch()}</div></div></section>
      <main class="fa-main">
        <div class="fa-two"><div class="fa-pass" aria-label="Your boarding pass"><div class="fa-pass-l"><p class="fa-k">Boarding pass</p><p class="fa-route"><b>${code3(nx, 0)}</b>${PLANEMARK}<b>${code3(nx, 1)}</b></p>
            <dl><div><dt>Pilot</dt><dd>${CODE ? esc(CODE) : 'Guest'}</dd></div><div><dt>Flight</dt><dd>FA ${101 + ni}</dd></div><div><dt>Seat</dt><dd>1A, the cockpit</dd></div><div><dt>Time</dt><dd>${TOD[nx.tod][0]}</dd></div></dl>
            <p class="fa-pn">${esc(nx.n)}: ${esc(nx.where)} · about ${nx.mins} minutes ${stars(nb)}</p></div>
          <div class="fa-pass-r"><button type="button" class="b go big" data-mission="${nx.id}" data-first>${nb ? 'Fly again' : 'Board now'}</button><small>${nb ? 'Go for three stars' : st ? 'Your next mission' : 'Your first mission'}</small></div></div>
          <div class="fa-fab"><img src="code/fab.png" alt="Fab the fox, your co-pilot"><div class="hz-bub"><p id="hzTip">${esc(HZTIPS[Math.floor(Date.now() / 6e4) % HZTIPS.length])}</p><button type="button" class="hz-hear" data-hello="1">${SPK} Hear Fab</button></div></div></div>
        <h2 class="fa-h">Departures</h2>
        <div class="fa-board" id="faBoard" role="table" aria-label="Today’s departures"><div class="fa-row fa-head" role="row"><span role="columnheader">Time</span><span role="columnheader">Flight</span><span role="columnheader">To</span><span role="columnheader">Aircraft</span><span role="columnheader">Your stars</span><span role="columnheader"></span></div>
          ${MISSIONS.map((m, k) => [m, k]).sort((p, q) => DEP[p[0].tod].localeCompare(DEP[q[0].tod]) || p[1] - q[1]).map(([m, k]) => { const b = SAVE.best[m.id] || {}; return `<div class="fa-row${m === nx ? ' fa-next' : ''}" role="row"><span role="cell" class="fa-t">${DEP[m.tod]}</span><span role="cell">FA ${101 + k}</span><span role="cell"><b>${esc(m.n)}</b><small>${esc(m.where)} · about ${m.mins} min</small></span><span role="cell">${AC[m.ac].n}</span><span role="cell">${stars(b.stars || 0)}</span><span role="cell"><button type="button" class="b ${m === nx ? 'go' : ''} fa-fly" data-mission="${m.id}">${m === nx ? 'Boarding' : b.stars ? 'Fly again' : 'Fly'}</button></span></div>`; }).join('')}</div>
        <h2 class="fa-h">Popular destinations</h2>
        <div class="fa-dest">${DEST.map(x => `<button type="button" class="fa-card" ${x[2] ? `data-mission="${x[2]}"` : `data-ffgo="${x[3]}"`}><span class="fa-pic" style="--a:${x[4]};--b:${x[5]}">${x[6]}</span><b>${x[0]}</b><small>${x[1]}</small></button>`).join('')}</div>
        <footer class="fa-foot"><p>${totalPts()} pilot points · ${rk[1]}</p><p><button type="button" class="b" data-go="missions">All missions</button><button type="button" class="b" data-go="logbook">My logbook</button><button type="button" class="b" data-go="help">How to fly</button><button type="button" class="b" data-go="settings">Settings</button><button type="button" class="b soft" data-go="credits">Credits</button><button type="button" class="b soft" data-leave="1">‹ Back to Games</button></p><p class="m-note">Fab Air is a pretend airline in the Fab App. No real flights, no tickets, no money.</p></footer>
      </main></div>`; },
    missions:() => `<div class="m-card"><div class="m-head">${backBtn('home', 'Hangar')}<h2>Missions</h2></div>
      <div class="m-grid">${MISSIONS.map(m => { const b = SAVE.best[m.id] || {}; return `<button type="button" class="m-pick" data-mission="${m.id}"><b>${esc(m.n)}</b><small>${esc(m.where)} · ${AC[m.ac].kind} · about ${m.mins} minutes</small><span>${esc(m.blurb)}</span>${stars(b.stars || 0)}${b.pts ? '<small>Best: ' + b.pts + ' points</small>' : ''}</button>`; }).join('')}</div>
      ${assistRow()}<p class="m-note">Stuck or tired? Press <b>Autopilot</b> at any time and it flies the next part for you. A mission flown with the autopilot still counts, for one star.</p></div>`,
    free:() => { const jet = !!AC[FF.ac].jet, places = AIRPORTS.filter(a => !(jet && a.short)).map(a => ({ id:a.id, n:a.n, w:a.where })).concat(AC[FF.ac].water ? WATER.map(w => ({ id:w.id, n:w.n, w:w.where + ' (on the water)' })) : []).concat(AIR.map(p => ({ id:p.id, n:p.n, w:p.where + ' (starts in the air)' })));
      if(!places.some(p => p.id === FF.place)) FF.place = jet ? 'EGPH' : 'EGLC';
      const isW = WATER.some(w => w.id === FF.place), isA = AIR.some(p => p.id === FF.place); if(isA) FF.how = 'air';
      return `<div class="m-card"><div class="m-head">${backBtn('home', 'Hangar')}<h2>Free flight</h2></div>
      <div class="m-set"><span>Aircraft</span><div class="m-grid" style="margin:0">${Object.values(AC).map(a => `<button type="button" class="m-pick" data-ff="ac:${a.id}" aria-pressed="${FF.ac === a.id}"><b>${a.n}</b><small>${a.kind}</small><span>${esc(a.blurb)}</span></button>`).join('')}</div>
      <span>From</span><div class="m-row" style="margin:0">${places.map(p => `<button type="button" class="b" data-ff="place:${p.id}" aria-pressed="${FF.place === p.id}" title="${esc(p.w)}">${esc(p.n)}</button>`).join('')}</div>
      <span>Start</span><div class="m-row" style="margin:0">${isA ? '' : `<button type="button" class="b" data-ff="how:runway" aria-pressed="${FF.how === 'runway'}">${isW ? 'On the water' : 'On the runway'}</button>`}<button type="button" class="b" data-ff="how:air" aria-pressed="${FF.how === 'air'}">Already flying</button>${jet ? '<small class="m-note">The Skyliner needs a long runway, so London City and Belfast City are left out.</small>' : ''}</div>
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
      <div class="m-set"><span>Picture</span><div class="m-row" style="margin:0">${[['auto', 'Automatic'], ['shared', 'Shared screen'], ['lite', 'Lite'], ['balanced', 'Balanced'], ['full', 'Full']].map(q => `<button type="button" class="b" data-set="quality:${q[0]}" aria-pressed="${SET.quality === q[0]}">${q[1]}</button>`).join('')}
      <small class="m-note">Automatic picks what suits this device and gets lighter if the flying turns jerky. Shared screen is the simplest picture, for a shared browser such as a Pencil Spaces Web Viewer. Now using: ${QN === 'shared' ? 'shared screen' : QN}.</small></div>
      <span>Sound</span><div class="m-row" style="margin:0">${[['on', 'On'], ['quiet', 'Quiet'], ['off', 'Off']].map(q => `<button type="button" class="b" data-set="sound:${q[0]}" aria-pressed="${SET.sound === q[0]}">${q[1]}</button>`).join('')}<small class="m-note">The engine, the wind and small sounds.</small></div>
      <span>Radio and cabin voices</span><div class="m-row" style="margin:0"><button type="button" class="b" data-set="radio:on" aria-pressed="${SET.radio === 'on'}">On</button><button type="button" class="b" data-set="radio:off" aria-pressed="${SET.radio === 'off'}">Off</button><small class="m-note">The tower and the cabin crew speak, and their words are always shown on screen too.</small></div>
      <span>Fab’s tips</span><div class="m-row" style="margin:0">${[['on', 'On'], ['fewer', 'Fewer'], ['off', 'Off']].map(q => `<button type="button" class="b" data-set="copilot:${q[0]}" aria-pressed="${SET.copilot === q[0]}">${q[1]}</button>`).join('')}<small class="m-note">Fab, your co-pilot, says which way to turn, warns you kindly when you are low or slow, and cheers you on.</small></div>
      <span>Map detail</span><div><b>${SHARP ? 'Sharper everywhere' : 'Standard'}</b> <small class="m-note">${SHARP ? 'Sharper satellite pictures and hills are streaming from the internet when it allows.' : 'Using the map pack that comes with the app: sharp around the missions and airports, softer in between. Sharper pictures everywhere can be switched on by a grown-up.'}</small></div></div></div>`,
    credits:() => `<div class="m-card"><div class="m-head">${backBtn('home', 'Hangar')}<h2>Credits</h2></div>
      <p><b>Satellite pictures:</b> Sentinel-2 cloudless (https://s2maps.eu) by EOX IT Services GmbH. Contains modified Copernicus Sentinel data 2016 &amp; 2017. Licence: CC BY 4.0.</p>
      <p><b>Hills and mountains:</b> Mapzen terrain tiles on Amazon’s open data registry, built from open height data, including SRTM and GMTED2010 courtesy of the U.S. Geological Survey, EU-DEM produced using Copernicus data and information funded by the European Union, ETOPO1 from U.S. National Oceanic and Atmospheric Administration, and Environment Agency LIDAR © Environment Agency copyright and/or database right 2015.</p>
      <p><b>Airports and runways:</b> OurAirports (public domain). <b>3D globe:</b> CesiumJS (Apache 2.0).</p>
      <p><b>Buildings, trees and bridges in the sharpest areas:</b> drawn from open laser-survey (LiDAR) heights. London, Manchester and the Lake District: the Environment Agency’s LIDAR Composite surface and terrain models (1 m), © Environment Agency copyright and/or database right 2022. All rights reserved. Edinburgh and the Forth: Scottish Public Sector LiDAR Phase 5, Crown copyright Scottish Government and Fugro (2020). Cardiff and Snowdon: the Welsh 1 m LiDAR surface and terrain models from DataMapWales. Contains Natural Resources Wales information © Natural Resources Wales and Database Right. All rights reserved. Belfast: Belfast City LIDAR is provided by the Department for Infrastructure (Rivers) with the permission of the copyright owner, Cyient Europe Limited, and licensed under the Open Government Licence v3.0. It was flown in 2006, so newer buildings are missing. All under the Open Government Licence v3.0.</p><p> <b>Radio and cabin voices:</b> made with the Kokoro voice model (Apache 2.0).</p>
      <p><b>Aircraft and landmarks:</b> our own simple designs. The Skyliner is not a real make or model.</p>
      <p class="m-note">The pictures were taken in 2016 and 2017, so newer buildings and runways may be missing. Fab Air is a game: please never use it to plan a real flight.</p></div>`
  };
  /* the hangar's pictures: our own drawings (a Fab Air plane in BMF colours, hills, a runway), nothing copied */
  const HZTIPS = ['Ready when you are, Captain!', 'I’ll call out which way to turn while we fly.', 'Tired? Press Autopilot and I’ll sit back with you.', 'Try Free flight and look for places you know.', 'Can you get three stars on every mission?', 'Go through the middle of each ring.'];
  const SPK = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5c1.5 1.8 1.5 5.2 0 7M18.5 6c2.8 3.3 2.8 8.7 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
  const WINGS = '<svg viewBox="0 0 120 44" width="110" height="40" aria-hidden="true"><path d="M60 22C46 10 24 7 4 9c8 4 14 7 20 9-6 1-11 2-16 4 9 2 17 3 25 3-4 2-7 4-10 6 13 0 25-3 37-9zM60 22c14-12 36-15 56-13-8 4-14 7-20 9 6 1 11 2 16 4-9 2-17 3-25 3 4 2 7 4 10 6-13 0-25-3-37-9z" fill="#F0B913" stroke="#2B1A12" stroke-width="2.5" stroke-linejoin="round"/><circle cx="60" cy="22" r="10" fill="#FE4D02" stroke="#2B1A12" stroke-width="2.5"/><path d="M60 16l1.8 3.8 4.2.5-3.1 2.9.8 4.1-3.7-2-3.7 2 .8-4.1-3.1-2.9 4.2-.5z" fill="#FFF6E6"/></svg>';
  const ICO = { map:'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="#FFF6E6" stroke="#2B1A12" stroke-width="2" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" stroke="#2B1A12" stroke-width="2"/></svg>',
    cloud:'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 18z" fill="#FFF6E6" stroke="#2B1A12" stroke-width="2" stroke-linejoin="round"/></svg>' };
  const HZ = { tab:'missions' };
  const DEP = { morning:'08:15', day:'12:30', evening:'17:45' };
  const PLANEMARK = '<svg class="fa-mark" viewBox="0 0 40 24" width="34" height="20" aria-hidden="true"><path d="M2 14c6-1 12-1 18-1l8-9h4l-4 9h6c2 0 4 1 4 2s-2 2-4 2h-6l4 7h-4l-8-7c-6 0-12 0-18-1z" fill="currentColor"/></svg>';
  /* a destination card: name, line, mission (or a free-flight start), two colours and a drawing */
  const DSVG = { castle:'<svg viewBox="0 0 64 40"><path d="M8 38V18h6v-5h5v5h6v-8h6v8h6v-5h5v5h6v20z" fill="#FFF6E6" stroke="#2B1A12" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    bridge:'<svg viewBox="0 0 64 40"><path d="M2 30h60M8 30c6-14 12-14 18 0M26 30c6-14 12-14 18 0M44 30c6-14 12-14 18 0" fill="none" stroke="#FFF6E6" stroke-width="4" stroke-linecap="round"/></svg>',
    hill:'<svg viewBox="0 0 64 40"><path d="M2 38l18-26 10 12 8-10 24 24z" fill="#FFF6E6" stroke="#2B1A12" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 12l-5 7h10z" fill="#fff"/></svg>',
    lake:'<svg viewBox="0 0 64 40"><path d="M4 30l14-18 10 10 8-8 24 16z" fill="#FFF6E6" stroke="#2B1A12" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="32" cy="34" rx="24" ry="4" fill="#8fc3ea" stroke="#2B1A12" stroke-width="2"/></svg>',
    pyramid:'<svg viewBox="0 0 64 40"><path d="M6 38l20-28 20 28zM34 38l14-18 14 18z" fill="#FFF6E6" stroke="#2B1A12" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    runway:'<svg viewBox="0 0 64 40"><path d="M22 38l6-34h8l6 34z" fill="#FFF6E6" stroke="#2B1A12" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 10v4M32 20v4M32 30v4" stroke="#2B1A12" stroke-width="2"/></svg>' };
  const DEST = [['Edinburgh', 'Castle, bridges and Arthur’s Seat', 'first', '', '#E85D2A', '#F0B913', DSVG.castle], ['London', 'Along the Thames', 'thames', '', '#3C78B8', '#8fc3ea', DSVG.bridge],
    ['The Lake District', 'England’s highest mountain', 'lakes', '', '#5C9A4A', '#A6D182', DSVG.hill], ['Snowdon', 'Yr Wyddfa, from the air', '', 'snowdon', '#6E7FA8', '#B8C5E2', DSVG.hill],
    ['Loch Lomond', 'By seaplane, onto the water', 'loch', '', '#2E8B8B', '#8fd0c9', DSVG.lake], ['Belfast', 'Land on the runway', 'belfast', '', '#B8452A', '#F29B6B', DSVG.runway], ['Giza', 'The three great pyramids', 'giza', '', '#C98A2B', '#F2CF80', DSVG.pyramid]];
  /* airport-style codes for the boarding pass */
  function code3(m, end){ if(!end){ const st = m.start || {}; if(st.ap) return ({ EGPH:'EDI', EGLC:'LCY', EGCC:'MAN', EGFF:'CWL', EGAC:'BHD', EIDW:'DUB' })[st.ap] || 'FAB'; if(st.final) return 'BHD'; if(st.water) return 'H2O'; return 'SKY'; }
    const rg = Array.isArray(m.rings) ? m.rings[m.rings.length - 1] : null, t = m.end === 'water' ? m.zone[3] : m.end === 'runway' ? 'BHD' : rg && rg[3] ? rg[3] : m.where;
    return t.length === 3 ? t : t.replace(/^the /i, '').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase(); }
  function missionSearch(){ return `<div class="fa-sform"><label><span>From</span><b>Any airport</b></label><label><span>To</span><b>All ${MISSIONS.length} missions</b></label><label><span>Help</span><b>${SET.assist === 'easy' ? 'Easy flying' : 'Normal flying'}</b></label>
      <button type="button" class="b go big fa-sbtn" data-hzjump="1">Show flights</button></div><p class="fa-tip">Stuck or tired? Press <b>Autopilot</b> at any time, and it flies the next part for you.</p>`; }
  function freeSearch(){ const jet = !!AC[FF.ac].jet, places = AIRPORTS.filter(a => !(jet && a.short)).map(a => ({ id:a.id, n:a.n })).concat(AC[FF.ac].water ? WATER.map(w => ({ id:w.id, n:w.n + ' (water)' })) : []).concat(AIR.map(p => ({ id:p.id, n:p.n + ' (in the air)' })));
    if(!places.some(p => p.id === FF.place)) FF.place = jet ? 'EGPH' : 'EGLC'; if(AIR.some(p => p.id === FF.place)) FF.how = 'air';
    const chip = (k, v, t) => `<button type="button" class="fa-chip" data-ff="${k}:${v}" aria-pressed="${FF[k] === v}">${esc(t)}</button>`;
    return `<div class="fa-free"><div><span>From</span><div class="fa-chips">${places.map(p => chip('place', p.id, p.n)).join('')}</div></div>
      <div><span>Aircraft</span><div class="fa-chips">${Object.values(AC).map(a => chip('ac', a.id, a.n)).join('')}</div></div>
      <div><span>Time of day</span><div class="fa-chips">${Object.keys(TOD).map(k => chip('tod', k, TOD[k][0])).join('')}</div></div>
      <button type="button" class="b go big fa-sbtn" data-fly="free">Take off</button></div>`; }
  function rank(st){ const R = [[0, 'Cadet'], [3, 'Junior Pilot'], [8, 'First Officer'], [14, 'Captain'], [20, 'Ace Captain']];
    let i = 0; R.forEach((r, k) => { if(st >= r[0]) i = k; }); const nx = R[i + 1]; return [R[i][1], nx ? (nx[0] - st) + ' more ' + (nx[0] - st === 1 ? 'star' : 'stars') + ' to ' + nx[1] : 'The top rank. Well flown!']; }
  function hangarSky(){
    return `<div class="hz-sky" aria-hidden="true"><i class="cl c1"></i><i class="cl c2"></i><i class="cl c3"></i><i class="cl c4"></i><i class="cl c5"></i>
      <div class="hz-flight"><svg class="hz-plane" viewBox="0 0 220 90"><path d="M8 50c30-4 70-4 96-3" stroke="#FFF6E6" stroke-width="5" stroke-dasharray="10 9" stroke-linecap="round" opacity=".8" fill="none"/>
        <path d="M100 52c4-12 18-16 40-16h40c14 0 22 6 26 14 2 4-1 8-6 9-22 4-62 5-88 3-8-1-13-5-12-10z" fill="#FFF6E6" stroke="#2B1A12" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M104 52c26 3 66 2 98-2" stroke="#FE4D02" stroke-width="7" fill="none"/><path d="M110 40l-6-20h12l14 18z" fill="#FE4D02" stroke="#2B1A12" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M140 56l-14 22h16l22-22z" fill="#F0B913" stroke="#2B1A12" stroke-width="3.5" stroke-linejoin="round"/><path d="M186 40c6 0 10 3 12 8h-14z" fill="#8fc3ea" stroke="#2B1A12" stroke-width="3"/>
        <circle cx="152" cy="45" r="3" fill="#8fc3ea" stroke="#2B1A12" stroke-width="2"/><circle cx="165" cy="45" r="3" fill="#8fc3ea" stroke="#2B1A12" stroke-width="2"/><circle cx="139" cy="45" r="3" fill="#8fc3ea" stroke="#2B1A12" stroke-width="2"/>
        <g class="hz-prop"><ellipse cx="210" cy="50" rx="3" ry="15" fill="#2B1A12" opacity=".55"/></g></svg></div>
      <svg class="hz-land" viewBox="0 0 1200 160" preserveAspectRatio="none"><path d="M0 92c120-42 230-50 360-22s220 8 330-26 250-30 330 6 130 30 180 22v88H0z" fill="#9BBF7A" stroke="#2B1A12" stroke-width="4"/>
        <path d="M0 122c160-30 330-26 480-6s330 10 460-14 200-6 260 8v50H0z" fill="#7FA95F" stroke="#2B1A12" stroke-width="4"/><path d="M380 160l70-34h300l70 34z" fill="#8a8178" stroke="#2B1A12" stroke-width="4" stroke-linejoin="round"/>
        <path d="M600 132v6M600 146v8" stroke="#FFF6E6" stroke-width="5" stroke-linecap="round"/></svg></div>`;
  }
  let SCREEN = 'home', BACKTO = 'home';
  function show(name, arg){ SCREEN = name; menu(SCREENS[name](arg), flying); }
  $('menu').addEventListener('click', e => {
    const b = e.target.closest('button'); if(!b) return; const d = b.dataset; if(d.mission || d.fly || d.again) sndPrime();
    if(d.go){ if(d.go === 'resume') return pause(false); if(d.go === 'pause') return pauseCard(); show(d.go, flying && (d.go === 'help' || d.go === 'settings') ? 'pause' : undefined); }
    else if(d.set){ const [k, v] = d.set.split(':'); if(k === 'sound') sndSet(v); else { SET[k] = v; save(); } if((k === 'radio' || k === 'copilot') && v === 'off') sndQuiet(); if(k === 'quality'){ if(v !== 'auto') QN = v; else if(SHARED) QN = 'shared'; applyQuality(); buildClouds(); buildMotes(); } show(SCREEN, flying ? 'pause' : undefined); }
    else if(d.ff){ const [k, v] = d.ff.split(':'); FF[k] = v; show(SCREEN === 'home' ? 'home' : 'free'); }
    else if(d.hztab){ HZ.tab = d.hztab; show('home'); }
    else if(d.hzjump){ const bd = $('faBoard'); if(bd) bd.scrollIntoView({ behavior:'smooth', block:'start' }); }
    else if(d.ffgo){ FF.place = d.ffgo; FF.how = 'air'; HZ.tab = 'free'; show('home'); }
    else if(d.mission){ const m = MISSIONS.find(x => x.id === d.mission); fly({ ac:m.ac, start:m.start, tod:m.tod, mission:m, station:m.station }); }
    else if(d.fly === 'free'){ const w = WATER.find(x => x.id === FF.place), ap = AIRPORTS.find(x => x.id === FF.place), ar = AIR.find(x => x.id === FF.place);
      let start = ar ? { air:[ar.lat, ar.lon, ar.alt, ar.hdg] } : w ? { water:w.id } : { ap:ap.id };
      if(!ar && FF.how === 'air'){ const la = w ? w.lat : (ap.rw[0] + ap.rw[2]) / 2, lo = w ? w.lon : (ap.rw[1] + ap.rw[3]) / 2, h = w ? w.hdg : rwInfo(ap, ap.from).hdg * R2D; start = { air:[la, lo, packElev(la * D2R, lo * D2R) + (AC[FF.ac].jet ? 1000 : 600), h] }; }
      fly({ ac:FF.ac, start, tod:FF.tod, mission:null, station:FF.place }); }
    else if(d.hello){ if(!fabHello()) b.textContent = 'Sound is off in Settings'; }
    else if(d.again){ fly(FL); } else if(d.end){ endFlight(); if(d.end !== '1') show(d.end); } else if(d.leave){ leave(); }
  });
  function pauseCard(){ menu(`<div class="m-card small"><h2>Paused</h2><p>${M ? esc(M.def.n) : 'Free flight'}. Take as long as you like.</p>
    <div class="m-row" style="justify-content:center"><button type="button" class="b go big" data-go="resume" data-first>Carry on flying</button></div>
    <div class="m-row" style="justify-content:center"><button type="button" class="b" data-again="1">Start again</button><button type="button" class="b" data-go="help">How to fly</button><button type="button" class="b" data-go="settings">Settings</button><button type="button" class="b soft" data-end="1">Back to the hangar</button></div></div>`, true); }
  function pause(on){ if(!flying) return; paused = !!on; if(AU.ctx && SET.sound !== 'off') try{ on ? AU.ctx.suspend() : AU.ctx.resume(); }catch(e){} if(on) pauseCard(); else { $('menu').hidden = true; last = performance.now(); } }
  function resultCard(r){ paused = true; sndIdle(); const d = M.def;
    menu(`<div class="m-card small"><h2>${r.stars === 3 ? 'Outstanding flying!' : r.stars === 2 ? 'Great flying!' : 'Mission complete!'}</h2><p style="font-size:2rem;margin:.2em 0">${stars(r.stars)}</p>
      <p><b>${r.pts} points</b>${r.best ? ' · a new best!' : ''}</p><p>${r.n ? 'Rings: ' + r.hit + ' of ' + r.n + '. ' : ''}${esc(r.note || '')}${d.end !== 'rings' && !r.right ? ' You landed safely, just not at the target this time.' : ''}</p>
      ${r.help ? '<p class="m-note">Flown with the autopilot’s help. Fly it all yourself for more stars, whenever you fancy.</p>' : ''}
      <div class="m-row" style="justify-content:center"><button type="button" class="b go" data-end="missions" data-first>More missions</button><button type="button" class="b" data-again="1">Fly it again</button><button type="button" class="b soft" data-end="1">Back to the hangar</button></div></div>`, true); }
  function endFlight(){ if(flying && !(M && M.over)) logFlight(); flying = false; paused = true; M = null; sndQuiet(); engStop(); $('hud').hidden = true; if(W){ W.useDefaultRenderLoop = false; } show('home'); }
  function leave(){ try{ if(EMBED && window.parent.fabAirBack) return window.parent.fabAirBack(); }catch(e){} location.href = 'index.html'; }

  /* ---------- starting a flight ---------- */
  async function fly(cfg, opt){
    FL = cfg; const headless = opt && opt.headless; if(flying && !(M && M.over) && S.t > 5) logFlight();
    flying = false; paused = true; M = null; sndQuiet(); place(cfg); await preloadPack(S.lat, S.lon); place(cfg);
    if(!headless){
      $('hud').hidden = true; menu(`<div class="m-card small"><h2>Getting the world ready…</h2><div class="m-bar"><span id="ldBar"></span></div><p class="m-note" id="ldNote">Loading the globe. The first time takes a little longer.</p></div>`);
      const bar = p => { const b = $('ldBar'); if(b) b.style.width = p + '%'; };
      try{ await world(n => bar(15 + n * 20)); }
      catch(e){ W = null; menu(`<div class="m-card small"><h2>Sorry, the 3D world can’t start here</h2><p>This device or browser couldn’t open the 3D picture. Another browser or device may work.</p><div class="m-row" style="justify-content:center"><button type="button" class="b" data-go="home" data-first>Back to the hangar</button></div></div>`); return false; }
      bar(60); W.useDefaultRenderLoop = true; if(FOX === null) FOX = await loadImg('code/fab.png').catch(() => false);
      const hr = (cfg.tod === 'evening' && S.lat * R2D < 45 ? 16.6 : (TOD[cfg.tod] || TOD.day)[1]) - S.lon * R2D / 15, jd = C.JulianDate.fromIso8601('2026-06-21T00:00:00Z'); C.JulianDate.addSeconds(jd, hr * 3600, jd); W.clock.currentTime = jd;
      place(cfg); buildPlane(S.spec); buildMotes(); await buildLandmarks(); await buildTowers(); camPsi = S.psi; camGam = 0; view = 'chase';
    }
    if(cfg.mission) missionStart(cfg.mission); if(!headless){ buildMarks(); buildClouds(); }
    flying = true; SAVE.log.flights += 0;
    if(headless) { paused = false; opening(cfg); return true; }
    /* wait for the scenery around the start (a few seconds at most), then hand over */
    const t0 = performance.now(); await new Promise(res => { const tick = () => { const done = W.scene.globe.tilesLoaded, el = performance.now() - t0; const b = $('ldBar'); if(b) b.style.width = Math.min(96, 60 + el / 250) + '%'; if((done && el > 1200) || el > 9000) res(); else setTimeout(tick, 200); }; tick(); });
    if(S.onGround){ S.gnd = groundAt(S.lat, S.lon); S.alt = S.gnd + S.spec.gear; } else S.alt = Math.max(S.alt, groundAt(S.lat, S.lon) + 150);
    if(cfg.mission) buildMarks();
    $('menu').hidden = true; $('hud').hidden = false; last = performance.now(); accT = 0; paused = false; sndStart(); opening(cfg);
    $('hMsg').textContent = cfg.mission ? cfg.mission.blurb : 'Free flight: go wherever you like.'; setTimeout(() => { if($('hMsg').textContent) $('hMsg').textContent = ''; }, 9000);
    return true;
  }
  wireHud(); show('home');
  /* for the tests: fly the model without a screen */
  window.FabAir = { AC, AIRPORTS, MISSIONS, state:() => Object.assign({}, S, { ap:AP.on ? AP.mode : '', mission:M ? { id:M.def.id, i:M.i, hit:M.hit, over:M.over, res:M.res, rings:M.rings.length } : null }), set:(k, v) => { SET[k] = v; },
    start:(cfg, opt) => fly(cfg, opt), mission:(id, opt) => { const m = MISSIONS.find(x => x.id === id); return fly({ ac:m.ac, start:m.start, tod:m.tod, mission:m, station:m.station }, opt); },
    sim:(secs, inp) => { const n = Math.round(secs * 60); for(let i = 0; i < n; i++){ if(inp){ IN.x = inp.x || 0; IN.y = inp.y || 0; IN.kthr = 0; IN.brake = !!inp.brake; if(inp.thr !== undefined && !AP.on) S.thr = inp.thr; } simStep(1 / 60); missionStep(); handle(); } return window.FabAir.state(); },
    auto:on => apSet(on), poke:o => Object.assign(S, o), save:() => SAVE, packElev:(lat, lon) => packElev(lat * D2R, lon * D2R), surface:(lat, lon) => surface(lat * D2R, lon * D2R, packElev(lat * D2R, lon * D2R)).k,
    world:() => W, net:() => NET, sharp:() => SHARP, AIR, cities:() => CITIES.map(c => c.id + ':' + (c.n || 0)), mos:mosFor, voices:VO, landmarks:() => LMS.map(L => L[0] + (L.done ? '*' : '')), snd:() => ({ sound:SET.sound, radio:SET.radio, ctx:AU.ctx ? AU.ctx.state : '', eng:AU.eng ? (AU.eng.jet ? 'jet' : 'prop') : '', log:AU.log.slice() }), view:() => view, fov:() => fovS, quality:() => QN, screen:() => SCREEN, flying:() => flying && !paused, show, cop:{ step:dt => fabStep(dt), reset:cpReset, quiet:sndQuiet, CP } };
})();
