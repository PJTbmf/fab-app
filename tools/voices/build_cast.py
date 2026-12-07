"""Join Mr Elder's recorded sentences into one MP3 (voice/elder.mp3) and write where each one sits (cast-clips.js)."""
import json, os, subprocess
SR = 24000; D = '/home/claude/work/voice/r65/elder/'; APP = '/home/claude/fab-app/'
L = json.load(open('/home/claude/work/voice/r65/elder_lines.json'))
GAP = bytes(int(SR * .45) * 2); buf = bytearray(GAP[:int(SR * .1) * 2]); clips = {}; miss = []
for o in L:
    f = D + o['k'] + '.mp3'
    if not (os.path.exists(f) and os.path.getsize(f) > 2500): miss.append(o['t']); continue
    pcm = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    clips[o['k']] = [round(len(buf) / 2 / SR, 2), round(len(pcm) / 2 / SR, 2)]; buf += pcm; buf += GAP
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ac', '1', '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k', APP + 'voice/elder.mp3'], input=bytes(buf), check=True)
js = ('/* Mr Elder\'s recorded voice. Each of his fixed sentences was made once with the open-source Kokoro voice model (Apache 2.0, British\n'
      '   man\'s voice "bm_george") and joined into voice/elder.mp3. clips: a fingerprint of the exact words -> [start in seconds, length in\n'
      '   seconds]. A bubble with any sentence that is not here is read by the device voice instead (see cast-voices.js).\n'
      '   Made by build_cast.py (tools/voices/); do not edit by hand. */\n'
      'window.FAB_CAST = ' + json.dumps({'elder': {'file': 'voice/elder.mp3', 'voice': 'bm_george', 'clips': clips}}, separators=(',', ':')) + ';\n')
open(APP + 'cast-clips.js', 'w').write(js)
print(len(clips), 'of', len(L), 'sentences', round(len(buf) / 2 / SR), 's', os.path.getsize(APP + 'voice/elder.mp3'), 'bytes; missing:', miss)
