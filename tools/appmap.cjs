/* The app map (round 58, from the 2 Dec audit): one page that says what the app is made of, so its logic can be checked as it grows.
   Run: node tools/appmap.cjs  → writes APP_MAP.md. It reads the code itself, so it can't drift from what the app does.
   Lists: the house rules and the fit check, every screen, the Teachers' area pages, every kind of saved data (localStorage key
   prefix) with the files that use it, the Fab Fox World places, and the scripts the page loads. Nothing about any child is in it. */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const read = f => { try{ return fs.readFileSync(path.join(ROOT, f), 'utf8'); }catch(e){ return ''; } };
const html = read('index.html');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
const files = ['index.html'].concat(scripts.filter(s => fs.existsSync(path.join(ROOT, s))));
const text = Object.fromEntries(files.map(f => [f, read(f)]));

/* screens: in the page, and those the scripts add */
const screens = new Map();
for(const f of files){ for(const m of text[f].matchAll(/<section id="(screen-[a-z0-9-]+)"[^>]*?(?:aria-label="([^"]*)")?[^>]*>/g)){ if(!screens.has(m[1])) screens.set(m[1], { label:m[2] || '', file:f }); } }

/* saved data: every 'fab…' key prefix the code reads or writes */
const keys = new Map();
const KEY_RE = /['"`](fab(?:world|code|impact|sanct)?-[a-z0-9-]*?)(?:['"`]|\$\{|-\s*['"`]?\s*\+)/g;
for(const f of files.concat(['games.js'])){ const t = f === 'games.js' ? read('games.js') : text[f]; for(const m of t.matchAll(KEY_RE)){ const k = m[1].replace(/-$/, ''); if(k.length < 5) continue; if(!keys.has(k)) keys.set(k, new Set()); keys.get(k).add(f); } }

/* the Teachers' area pages */
const tj = read('teacher.js'), tm = /const TITLES = \{([^}]+)\}/.exec(tj), titles = tm ? [...tm[1].matchAll(/(\w+):'([^']+)'/g)].map(m => [m[1], m[2].replace(/’/g, '’')]) : [];
const stages = [...tj.matchAll(/sec\('(tcSec\w+)', '([^']+)'/g)].map(m => m[2].replace(/<[^>]+>/g, '').trim());

/* Fab Fox World places */
const world = read('games.js'), places = [...world.matchAll(/\{id:\\"(\w+)\\",z:\d[^}]*?,n:\\"([^"\\]+)\\"/g)].map(m => [m[1], m[2]]);

const RULES = `## House rules

Every new feature is checked against these before it is published.

1. **One name for each thing, everywhere.** The reward is **berries**. The child's own page is **My Burrow**. Fab's home is **Fab's den**.
2. **One way to do each teacher job.** A new feature extends the page that already does that job; it doesn't add a new card.
3. **A child never sees marks; a teacher never needs the child's screen to mark.** Work comes to the teacher through Gather the work.
4. **Every activity has a gentle (low-energy) version and a place to stop.**
5. **Nothing about a real child** in the code, the links or the files: Fab codes only. Which child has which code lives on Beacon.
6. **A new kind of saved data gets a line in this map** (run \`node tools/appmap.cjs\`).
7. **Sensitive days and topics carry a "with care" note** for the teacher, and children choose how much to share.

## The fit check (answered in every round's notes)

- Does this add a second way to do something? If so, why not extend the first?
- Does it bring a new name for something that already has one?
- Does it add a card, tile or button to a page that already has more than eight?
- Does it add saved data? Is it in this map?
- Does a journey test still pass: teacher plans → child does it → child sends → teacher gathers and marks → comment reaches the child?`;

const out = [`# Fab App map`, ``, `Made by \`tools/appmap.cjs\` from the code on ${new Date().toISOString().slice(0, 10)}. Don't edit by hand: run it again.`, ``, RULES, ``,
  `## The Teachers' area`, ``, `Four stages: ${stages.join(' → ')}.`, ``, `| Page key | Title |`, `| --- | --- |`, ...titles.map(([k, t]) => `| ${k} | ${t} |`), ``,
  `## Screens (${screens.size})`, ``, `| Screen | Label | Made in |`, `| --- | --- | --- |`, ...[...screens].sort().map(([id, s]) => `| ${id} | ${s.label} | ${s.file} |`), ``,
  `## Saved data in the browser (${keys.size} kinds)`, ``, `Each is kept in the browser of whoever uses the app (a child's Pencil viewer, or a teacher's computer). Online saving would replace these; the DPIA needs this list.`, ``,
  `| Key (prefix) | Used in |`, `| --- | --- |`, ...[...keys].sort().map(([k, f]) => `| \`${k}\` | ${[...f].sort().join(', ')} |`), ``,
  `## Fab Fox World places (${places.length})`, ``, places.map(([id, n]) => `${n} (\`${id}\`)`).join(' · '), ``,
  `## Scripts the page loads (${scripts.length})`, ``, scripts.join(' · '), ``];
fs.writeFileSync(path.join(ROOT, 'APP_MAP.md'), out.join('\n'));
console.log('APP_MAP.md:', screens.size, 'screens,', keys.size, 'saved-data keys,', titles.length, 'teacher pages,', places.length, 'places');
