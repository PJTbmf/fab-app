"""Add Miss Bell's Spring 1 recordings to the app without rebuilding the older packs: one new MP3, and its lines added to bell-voices.js."""
import json, os, subprocess, re
SR = 24000; CLIPS = '/home/claude/work/voice/clips/'; OUT = '/home/claude/fab-app/voice/'; NAME = 'bell-booklets-spring1'
L = json.load(open('/home/claude/work/voice/spring1_lines.json'))
p = '/home/claude/fab-app/bell-voices.js'; js = open(p).read(); i = js.index('window.FAB_BELL = ') + len('window.FAB_BELL = '); j = js.rindex(';')
B = json.loads(js[i:j])
if NAME in B['files']: fi = B['files'].index(NAME)
else: fi = len(B['files']); B['files'].append(NAME)
GAP = bytes(int(SR * .35) * 2); buf = bytearray(GAP[:int(SR * .1) * 2]); n = 0
for o in L:
    f = CLIPS + o['k'] + '.mp3'
    if not (os.path.exists(f) and os.path.getsize(f) > 4000): print('missing', o['k'], o['t'][:50]); continue
    pcm = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    B['clips'][o['k']] = [fi, round(len(buf) / 2 / SR, 2), round(len(pcm) / 2 / SR, 2)]; buf += pcm; buf += GAP; n += 1
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k', OUT + NAME + '.mp3'], input=bytes(buf), check=True)
open(p, 'w').write(js[:i] + json.dumps(B, separators=(',', ':')) + js[j:])
print(n, 'of', len(L), 'lines;', NAME + '.mp3', os.path.getsize(OUT + NAME + '.mp3'), 'bytes,', round(len(buf) / 2 / SR / 60, 1), 'minutes')
