"""Join Mr Elder's recorded sentences into one MP3 (voice/elder.mp3) and write where each one sits (cast-clips.js)."""
import json, os, subprocess
SR = 24000; D = '/home/claude/work/voice/r65/elder/'; APP = '/home/claude/fab-app/'
L = json.load(open('/home/claude/work/voice/r65/elder_lines.json'))
GAP = bytes(int(SR * .45) * 2); clips = {}; miss = []
# one file for the app itself, one for Fox Blocks, one for the Sanctuary: each stays small enough to upload and a child only fetches what a page needs
GROUP = lambda src: 1 if src == 'fox blocks' else 2 if src == 'sanctuary' else 0
FILES = ['voice/elder.mp3', 'voice/elder-fox.mp3', 'voice/elder-sanct.mp3']; bufs = [bytearray(GAP[:int(SR * .1) * 2]) for _ in FILES]
for o in L:
    f = D + o['k'] + '.mp3'
    if not (os.path.exists(f) and os.path.getsize(f) > 2500): miss.append(o['t']); continue
    pcm = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    g = GROUP(o['src']); buf = bufs[g]; clips[o['k']] = [g, round(len(buf) / 2 / SR, 2), round(len(pcm) / 2 / SR, 2)]; buf += pcm; buf += GAP
for name, buf in zip(FILES, bufs):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k', APP + name], input=bytes(buf), check=True)
js = ('/* Mr Elder\'s recorded voice. Each of his fixed sentences was made once with the open-source Kokoro voice model (Apache 2.0, British\n'
      '   man\'s voice "bm_george") and joined into voice/elder.mp3 (the app), elder-fox.mp3 (Fox Blocks) and elder-sanct.mp3 (the Sanctuary).\n'
      '   clips: a fingerprint of the exact words -> [which file, start in seconds, length in seconds]. A bubble with any sentence that is\n'
      '   not here is read by the device voice instead (see cast-voices.js). Made by build_cast.py (tools/voices/); do not edit by hand. */\n'
      'window.FAB_CAST = ' + json.dumps({'elder': {'file': FILES[0], 'files': FILES, 'voice': 'bm_george', 'clips': clips}}, separators=(',', ':')) + ';\n')
open(APP + 'cast-clips.js', 'w').write(js)
print(len(clips), 'of', len(L), 'sentences;', ', '.join(n + ' ' + str(os.path.getsize(APP + n)) for n in FILES), '; missing:', miss)
