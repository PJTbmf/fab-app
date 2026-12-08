"""Join Miss Bell's recorded lines into one MP3 per subject pack and write the list of where each line sits (bell-voices.js)."""
import json, os, subprocess, sys
SR = 24000; CLIPS = '/home/claude/work/voice/clips/'; LIVE = '/home/claude/fab-app/voice/bell/'; OUT = '/home/claude/fab-app/voice/'
lines = json.load(open('bell_lines.json')) + (json.load(open('bell_lines2.json')) if os.path.exists('bell_lines2.json') else []) + (json.load(open('bell_lines3.json')) if os.path.exists('bell_lines3.json') else []) + (json.load(open('bell_lines4.json')) if os.path.exists('bell_lines4.json') else []) + (json.load(open('bell_lines5.json')) if os.path.exists('bell_lines5.json') else [])
def clip(k, small=4000):
    for d in (CLIPS, LIVE):
        if os.path.exists(d + k + '.mp3') and os.path.getsize(d + k + '.mp3') > small: return d + k + '.mp3'
packs = {}
for o in lines:
    f = clip(o['k'], 1200 if o['pack'].startswith('choices-') else 4000)      # a one-word answer choice ("if") is a very short clip
    if f: packs.setdefault(o['pack'], []).append((o['k'], f))
files = []; clips = {}; total = 0
GAP = bytes(int(SR * .35) * 2); LIMIT = int(14.5 * 60 * SR) * 2   # keep each file under about 3.5 MB at 32 kbps
for pack in sorted(packs):
    parts = [[]]; size = 0
    for k, f in packs[pack]:
        pcm = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
        if size + len(pcm) > LIMIT and parts[-1]: parts.append([]); size = 0
        parts[-1].append((k, pcm)); size += len(pcm) + len(GAP)
    for n, part in enumerate(parts):
        name = 'bell-' + pack.replace('flightpath-', '') + ('' if len(parts) == 1 else '-' + 'abcdef'[n]); fi = len(files); files.append(name)
        buf = bytearray(GAP[:int(SR * .1) * 2])
        for k, pcm in part:
            clips[k] = [fi, round(len(buf) / 2 / SR, 2), round(len(pcm) / 2 / SR, 2)]; buf += pcm; buf += GAP
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k', OUT + name + '.mp3'], input=bytes(buf), check=True)
        total += os.path.getsize(OUT + name + '.mp3')
js = ('/* Miss Bell\'s recorded voice for the Learning Hub. Each line was made once with the open-source Kokoro voice model (Apache 2.0,\n'
      '   British voice "bf_emma") and joined into one MP3 per subject pack in voice/ (booklets, the gallery and the answer choices have their own). clips: a fingerprint of the exact words -> [file, start in\n'
      '   seconds, length in seconds]. If the words on screen change, the fingerprint no longer matches and the device voice reads instead.\n'
      '   Made by build_bell.py; do not edit by hand. */\n'
      'window.FAB_BELL = ' + json.dumps({'files': files, 'clips': clips}, separators=(',', ':')) + ';\n')
open('/home/claude/fab-app/bell-voices.js', 'w').write(js)
print(len(files), 'files', len(clips), 'of', len(lines), 'lines', round(total / 1e6, 2), 'MB')
for f in files: print(' ', f, os.path.getsize(OUT + f + '.mp3'))
