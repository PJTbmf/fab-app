"""Join the Spring 1 WAV clips into one MP3 (encoded once, 64 kbps) and point their lines in bell-voices.js at it."""
import json, os, subprocess, soundfile as sf, numpy as np
SR = 24000; CLIPS = '/home/claude/work/voice/clips_c/'; OUT = '/home/claude/fab-app/voice/'; NAME = 'bell-booklets-spring1'
L = json.load(open('/home/claude/work/voice/spring1_lines.json'))
p = '/home/claude/fab-app/bell-voices.js'; js = open(p).read(); i = js.index('window.FAB_BELL = ') + len('window.FAB_BELL = '); j = js.rindex(';')
B = json.loads(js[i:j]); fi = B['files'].index(NAME) if NAME in B['files'] else (B['files'].append(NAME) or len(B['files']) - 1)
GAP = np.zeros(int(SR * .35), dtype=np.int16); buf = [np.zeros(int(SR * .1), dtype=np.int16)]; at = len(buf[0]); n = 0
for o in L:
    f = CLIPS + o['k'] + '.wav'
    if not os.path.exists(f): print('missing', o['k'], o['t'][:50]); continue
    a, sr = sf.read(f, dtype='int16'); assert sr == SR
    B['clips'][o['k']] = [fi, round(at / SR, 2), round(len(a) / SR, 2)]; buf += [a, GAP]; at += len(a) + len(GAP); n += 1
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', OUT + NAME + '.mp3'], input=np.concatenate(buf).tobytes(), check=True)
open(p, 'w').write(js[:i] + json.dumps(B, separators=(',', ':')) + js[j:])
print(n, 'of', len(L), 'lines;', os.path.getsize(OUT + NAME + '.mp3'), 'bytes,', round(at / SR / 60, 1), 'minutes')
