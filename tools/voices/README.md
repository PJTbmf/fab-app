# Fab App: how the recorded voices are made (rounds 65 and 66, December 2026)

Every recorded voice in the app is made once with **Kokoro**, an open-source voice model (Apache 2.0) with British voices. It runs on the computer that builds the app: no outside voice service, no cost per line, and nothing about a child is ever sent anywhere. The app only plays the finished sound files.

These scripts were run in Claude's workspace, so the paths inside them point there (`/home/claude/work/voice`, with the model files `kokoro-v1.0.onnx` and `voices-v1.0.bin`). Python 3 with `kokoro-onnx`, `soundfile` and `ffmpeg`; Node with Playwright for the collectors.

## The cast

| Who | Where they speak | Voice | Files |
|---|---|---|---|
| Miss Bell (the teacher) | Lessons, booklets, the art gallery, Explorer Worlds stops and model reports; from round 66 the answer choices after a question | `bf_emma`, a British woman | `voice/bell-*.mp3` (`bell-choices-*.mp3` for the choices), list in `bell-voices.js`; `explore/voice/*-spot-*.mp3`, `*-mk-model.mp3` |
| Mr Elder (the head teacher) | Celebration bubbles, the Hall of Fame, kind thoughts and sunny prompts; from round 66 Fox Blocks and Fab's Sanctuary too | `bm_george`, a British man | `voice/elder.mp3` (the app), `elder-fox.mp3`, `elder-sanct.mp3`; list in `cast-clips.js` |
| Phoebe (ten, Ancient Greece) | Her answers and hello | `bf_alice`, raised to a child's voice (resonances × 1.15, pitch × 1.08) | `explore/voice/greece-ans-*.mp3` |
| Ada (nine, the Victorians) | Her answers and hello | `bf_lily`, raised to a child's voice (resonances × 1.17, pitch × 1.09) | `explore/voice/victorian-ans-*.mp3` |
| Wren (nine, Stone Age to Iron Age; round 71) | Her answers and hello | `bf_alice`, raised to a child's voice (resonances × 1.18, pitch × 1.1) | `explore/voice/stone-ans-*.mp3` |
| Marcus, Nakht, Zara (adults) | Their answers and hello | `bm_george`, `bm_fable`, `bf_isabella` | `explore/voice/{rome,egypt,space}-ans-*.mp3` |
| Fab Air tower and cabin | Radio and cabin lines | `bm_george`, `bf_isabella` | `fabair/snd/*.mp3` |

The voice model has no child voices. A child's lines are made with a light woman's voice and then raised the way a smaller voice would be: resonances and pitch together, speed unchanged. Phoebe measures about 260 Hz and Ada about 250 Hz, which is the usual range for a nine or ten year old. **A person should always listen before a voice is called finished.**

## Steps

| To make | Run |
|---|---|
| Mr Elder | `node elder_lines.cjs` (collects his fixed sentences) → `python3 gen65.py elder_lines.json elder bm_george` → `python3 build_cast.py` (writes `voice/elder.mp3` and `cast-clips.js`) |
| Explorer Worlds | `node ex_lines.cjs` (lists only the lines with no recording, or whose words have changed) → `python3 gen65.py ex_lines.json ex` → `python3 build_ex.py` |
| Miss Bell | the collectors `bell_lines*.cjs` (lessons; `bell_lines5.cjs` collects every answer choice) or a list like `bell_lines4.json` (booklets and gallery: `{k, t, pack}`) → `python3 gen65.py bell_lines4.json clips` → `python3 build_bell.py` (joins one MP3 per pack and writes `bell-voices.js`) |

`speakfix.py` turns written words into words to say (× becomes "times", 3/4 becomes "three quarters") and spells out names the model stumbles on (Gaudí, trencadís, Salve, Chaire, chiton, Nakht). Add a name there when a listener reports a wrong pronunciation, delete that line's clip and run the steps again.

## How the app chooses what to play

- Each line is stored under a fingerprint of its exact words. If the words on screen change, the fingerprint no longer matches and the device voice reads instead, so a recording never says something different from the screen.
- After a recorded question, Miss Bell reads "Is it:", then each choice with "or" between, from short clips of their own (the app shuffles the choices, so they cannot be one recording). If any choice has no clip, the device voice reads all the choices.
- Mr Elder's bubbles are matched a sentence at a time. A bubble plays the recording only when every sentence has one; a bubble with a score or a name in it is read whole by the device's best British man's voice.
- Miss Bell's fallback is the device's best British woman's voice; a child guide's fallback is a woman's voice pitched up.
- Nothing plays until someone taps a speaker button.

## Spring 1 lessons (18 December 2026): voice C

The twelve Spring 1 week 1 lessons were added without rebuilding the older packs (their single clips are not kept in the repository).

Patrick compared three versions of the same Seurat lines by ear and chose **C** as the most natural, so these lessons use it:

| Setting | Older Miss Bell lines | Spring 1 lessons (voice C) |
|---|---|---|
| Voice | `bf_emma` | `bf_isabella` (also the Fab Air cabin and Zara) |
| How it is made | Whole paragraph in one take | One sentence at a time, 0.35 s between sentences |
| Speed | 0.92 | 0.95 |
| Sound | Each clip MP3 40 kbps, then joined and re-encoded at 32 kbps | Each clip kept as WAV, joined and encoded once at 64 kbps |

| Step | Run |
|---|---|
| List every booklet text with no recording | `node bell_lines_missing.cjs spring1_lines.json` |
| Make the clips | `python3 gen_spring1.py` (WAV, in `clips_c/`; says "Sur-ah" for Seurat and "Rocksetter" for Wroxeter) |
| Join them and add them to the list | `python3 join_spring1.py` writes `voice/bell-booklets-spring1.mp3` and points those lines in `bell-voices.js` at it |

51 lines. The answer choices in these lessons have no clips yet, so the device voice reads the choices. Miss Bell's older lines still use `bf_emma`; re-recording them in voice C is a larger job (about 4,500 lines) for Patrick to decide on.
