# Fab App map

Made by `tools/appmap.cjs` from the code on 2026-12-08. Don't edit by hand: run it again.

## House rules

Every new feature is checked against these before it is published.

1. **One name for each thing, everywhere.** The reward is **berries**. The child's own page is **My Burrow**. Fab's home is **Fab's den**.
2. **One way to do each teacher job.** A new feature extends the page that already does that job; it doesn't add a new card.
3. **A child never sees marks; a teacher never needs the child's screen to mark.** Work comes to the teacher through Gather the work.
4. **Every activity has a gentle (low-energy) version and a place to stop.**
5. **Nothing about a real child** in the code, the links or the files: Fab codes only. Which child has which code lives on Beacon.
6. **A new kind of saved data gets a line in this map** (run `node tools/appmap.cjs`).
7. **Sensitive days and topics carry a "with care" note** for the teacher, and children choose how much to share.

## The fit check (answered in every round's notes)

- Does this add a second way to do something? If so, why not extend the first?
- Does it bring a new name for something that already has one?
- Does it add a card, tile or button to a page that already has more than eight?
- Does it add saved data? Is it in this map?
- Does a journey test still pass: teacher plans → child does it → child sends → teacher gathers and marks → comment reaches the child?

## The Teachers' area

Four stages: 1. Set up once a term → 2. Plan once a week → 3. Teach every session → 4. Review after the session.

| Page key | Title |
| --- | --- |
| home | Teachers’ area |
| plan | Plan a week |
| today | Today’s session |
| assign | Set one task |
| tasks | What I’ve set |
| library | Library |
| gather | Gather the work |
| progress | Work |
| profile | Assessment profiles |
| suggest | Suggest a resource |
| print | Print achievements |
| classes | My classes |
| tourney | Tournaments |

## Screens (41)

| Screen | Label | Made in |
| --- | --- | --- |
| screen-art |  | artists.js |
| screen-battleships |  | index.html |
| screen-battleships2 |  | index.html |
| screen-bingo |  | index.html |
| screen-board |  | index.html |
| screen-booklet |  | booklets.js |
| screen-c4 |  | index.html |
| screen-charades |  | index.html |
| screen-chat |  | index.html |
| screen-checkers |  | index.html |
| screen-code |  | index.html |
| screen-countdown |  | index.html |
| screen-eyfs |  | index.html |
| screen-fabair |  | index.html |
| screen-fabfaves |  | index.html |
| screen-games |  | index.html |
| screen-goodbye |  | index.html |
| screen-hello |  | index.html |
| screen-hub |  | index.html |
| screen-invaders |  | index.html |
| screen-learn |  | index.html |
| screen-lesson |  | index.html |
| screen-me |  | me.js |
| screen-music |  | index.html |
| screen-pairs |  | index.html |
| screen-pinball |  | index.html |
| screen-rainbow |  | index.html |
| screen-sanct |  | index.html |
| screen-scores |  | scores.js |
| screen-shuffleboard |  | index.html |
| screen-special |  | specialdays.js |
| screen-spot |  | index.html |
| screen-staff |  | me.js |
| screen-stem |  | index.html |
| screen-teach |  | teacher.js, checks.js (Suggest and check: drafts to check, Listen) |
| screen-time |  | timemachine.js |
| screen-ttt |  | index.html |
| screen-uno |  | index.html |
| screen-wellbeing |  | index.html |
| screen-wordle |  | index.html |
| screen-world |  | index.html |

## Saved data in the browser (80 kinds)

Each is kept in the browser of whoever uses the app (a child's Pencil viewer, or a teacher's computer). Online saving would replace these; the DPIA needs this list.

| Key (prefix) | Used in |
| --- | --- |
| `fab-air-sharp` | fabair/air.js |
| `fab-app-ideas-bank` | teacher.js |
| `fab-teach-checks` | checks.js (drafts ticked as checked, this computer only) |
| `fab-teach-listen` | checks.js (voices ticked as sounding wrong) |
| `fab-cloud-forgot` | cloud.js (this device was told to forget a child's private key) |
| `fab-hs-asked` | homescreen.js (the day a grown-up was last asked for the private link) |
| `fab-art` | artists.js, burrow.js |
| `fab-bk-one` | booklets.js |
| `fab-bk-text` | booklets.js |
| `fab-board` | board.js |
| `fab-booklet` | booklets.js, send.js |
| `fab-booklet-defs` | booklets.js |
| `fab-burrow` | burrow.js, teacher.js |
| `fab-class` | classroom.js |
| `fab-classmode` | classroom.js |
| `fab-colour` | me.js |
| `fab-coview-recent` | coview.js |
| `fab-coview-side` | coview.js |
| `fab-dark` | theme.js |
| `fab-energy` | classroom.js |
| `fab-explore-real` | timemachine.js |
| `fab-explore-roam` | timemachine.js |
| `fab-family` | index.html |
| `fab-full-frame` | index.html |
| `fab-gamecast` | gamecast.js |
| `fab-gathered` | send.js |
| `fab-gentle` | booklets.js |
| `fab-guest` | me.js |
| `fab-handins` | checkpoint.js |
| `fab-hello` | index.html |
| `fab-help` | classroom.js |
| `fab-home` | burrow.js |
| `fab-last` | index.html, me.js |
| `fab-likes` | me.js |
| `fab-little` | burrow.js |
| `fab-make` | burrow.js, explorer-make.js |
| `fab-me` | classroom.js, index.html, me.js, paws.js |
| `fab-media` | index.html |
| `fab-music` | music.js |
| `fab-music-certificate` | music.js |
| `fab-music-opts` | music.js |
| `fab-music-v1` | music.js |
| `fab-passport` | burrow.js, timemachine.js |
| `fab-paws` | paws.js |
| `fab-pointer` | spotlight.js |
| `fab-quiet-set` | classroom.js |
| `fab-say` | artists.js, booklets.js, burrow.js, checkpoint.js, explorer-make.js, helpladder.js, index.html, scores.js, timemachine.js |
| `fab-scores` | scores.js |
| `fab-sent` | send.js |
| `fab-soft-impact` | me.js |
| `fab-spot-bar` | spotlight.js |
| `fab-store-feedback` | store.js |
| `fab-teach-booklets` | teacher.js |
| `fab-teach-classes` | scores.js, teacher.js |
| `fab-teach-connect` | teacher.js |
| `fab-teach-guide` | teacher.js |
| `fab-teach-ideas` | teacher.js |
| `fab-teach-log` | teacher.js |
| `fab-teach-plans` | teacher.js |
| `fab-teach-tourneys` | scores.js |
| `fab-theme` | theme.js |
| `fab-turnpause-<game>` | turns.js and the framed games (c4, ttt, checkers, pairs, shuffleboard, battleships2: "on" switches the wait between goes on; off unless set) |
| `fab-upright` | index.html |
| `fab-voice` | me.js |
| `fab-wellbeing` | wellbeing.js |
| `fab-work` | send.js, teacher.js |
| `fab-world-full` | index.html |
| `fab-xmas` | specialdays.js |
| `fabair-v1` | fabair/air.js |
| `fabcode-makes` | burrow.js |
| `fabimpact` | me.js, teacher.js |
| `fabsanct-v1` | burrow.js |
| `fabworld-fs-exit` | index.html |
| `fabworld-open` | artists.js, index.html |
| `fabworld-pending` | home.js, index.html |
| `fabworld-refresh` | artists.js, index.html, timemachine.js |
| `fabworld-sleep` | artists.js, index.html, timemachine.js |
| `fabworld-spend` | home.js |
| `fabworld-treasure` | index.html |
| `fabworld-v2` | artists.js, burrow.js, home.js, index.html, me.js |
| `fabworld-v2-local` | index.html |
| `fabworld-wake` | artists.js, index.html, music.js, timemachine.js |

## Fab Fox World places (17)

Fab’s den (`treehouse`) · Doctor McPhee’s Fix-it Shed (`shed`) · Nurse Willow’s Cosy Corner (`corner`) · Fox’s Den (`den`) · Mum’s Kitchen Garden (`garden`) · Dad’s Workshop (`workshop`) · Fab Says Field (`move`) · The Music Hut (`music`) · The Wobbly Sign (`sign`) · Bramble’s Playground (`playground`) · Moss’s Story Tent (`tent`) · The Little Harbour (`harbour`) · The Sliding Lane (`lane`) · Make More FAB Studio (`studio`) · Explorer Station (`time`) · The STEM Den (`stem`) · Fab’s Sanctuary (`sanct`)

## Scripts the page loads (45)

packs.js · maps.js · vis.js · vis-dia.js · vis-math.js · treasure.js · kinds.js · bell-voices.js · me.js · cast-clips.js · cast-voices.js · coview.js · board.js · modelkit.js · learnboard-hooks.js · music.js · gamecast.js · turns.js · home.js · wellbeing.js · checkpoint.js · lessontimer.js · helpladder.js · store.js · artpad.js · booklets.js · artists.js · burrow.js · timemachine.js · explorer-worlds.js · proud.js · flightposter.js · explorer-make.js · explorer-voices.js · icons.js · bigscreen.js · theme.js · paws.js · classroom.js · teacher.js · send.js · specialdays.js · spotlight.js · scores.js · homescreen.js

## Round 75 (18 December 2026): Spring 1, week 1

- **Twelve lessons built into the Library** (`SPRING1` in `booklets.js`), in eight new unit folders: Tens and ones, Fractions, Reports, Romans in Britain, Materials, Funny poems, Winter stories, Dot pictures (Seurat). They match the Week 1 resources on the Pencil boards (Tue 5 to Fri 8 January 2027). Every lesson was passed through `check()`; all are drafts for a teacher to check.
- **Poems** may have up to 14 lines on a page (`"poem": true`); other reading pages stay at 10 paragraphs.
- **Timelines**: a `rank` page with `"timeline": true` says "Tap the earliest one first" instead of "the one you would enjoy least".
- **Sort pages** with three or four groups: the group buttons now wrap inside the card.
- **Miss Bell** has recordings for every new lesson text (`voice/bell-booklets-spring1.mp3`, 51 lines, made with Kokoro; see `tools/voices/README.md`). Not yet listened to by a person. Answer choices in these lessons are read by the device voice.
- **Fab Air**: added `fabair/cesium/Assets/IAU2006_XYS/IAU2006_XYS_19.json` (from Cesium's own repository). The globe asks for this file from mid December 2026 onwards; without it the page logged a missing file.
- Tests: 127 pass. The built-in question check now re-works the new word and fraction questions independently.
- Still to do: a Georges Seurat room in Featured Artists (needs a studio kit); Roman Britain stops (roads, Hadrian's Wall) in the Ancient Rome Explorer World; clips for the new answer choices.

## Round 76 (18 December 2026): Spring 1 lessons in voice C

- Patrick compared three versions of the same Seurat lines and chose **C** as the most natural. The 51 Spring 1 lesson texts are re-recorded in it: `bf_isabella` (the Fab Air cabin voice), one sentence at a time, encoded once at 64 kbps (`voice/bell-booklets-spring1.mp3`, 4.7 MB). Older Miss Bell lines still use `bf_emma`. Details in `tools/voices/README.md`.
- Tests: 127 pass.

## Round 78 (24 December 2026): the home screen icon

- `homescreen.js`, `manifest.json` and Fab Fox icons (`tools/icons.py`). On an iPad or iPhone a home screen copy has its own storage, so it did not know the child's private key. A grown-up now adds the icon from My Burrow; the address holds the key after the # sign only while that box is open. A copy with no working key asks a grown-up for the private link.
- `manifest.json` has no `start_url` on purpose. Adding one breaks this: every icon would open with no child.
- Tests: `tests/homescreen.cjs` (20). Not shown by tests: a real iPad and iPhone.

## Round 79 (24 December 2026): online saving on two devices, and what the teacher screens need

- Online saving is still off on the live site. This round is for the Azure version.
- **Two devices**: a device sends the version it last had (`base`). If someone else saved since, the two sets of answers are joined and nothing filled in is lost. `child/me` now returns the child's own answers, and `cloud.js` puts them back unless that lesson is open.
- **Drawings never go online**: `data:` values are taken out by the app and again by the API. A lesson that is too big is passed over and the others still save.
- **New routes**: `GET staff/classes/{id}` (a whole class, no answers) and `PUT staff/codes/{code}` (move class, same private link). `GET staff/work` also gives practice progress, last used, link opened and whether a comment was seen.
- **Administrator only** (`fabadmin`): erase and export.
- The page's last line changes when online saving is on.
- Tests: `api/test/run.cjs` (29), `tests/cloud.cjs` (15).
