# usage: python3 gen65.py lines.json outdir [default voice]   lines: [{k or f, t, say?, v?, child?:[resonance, pitch], speed?}]  (say = words to speak when they differ from the words on screen)
import json, os, subprocess, sys, soundfile as sf, time
sys.path.insert(0, '/home/claude/work/voice/r65'); from speakfix import speak
from kokoro_onnx import Kokoro
os.chdir('/home/claude/work/voice'); k = Kokoro("kokoro-v1.0.onnx", "voices-v1.0.bin")
L = json.load(open(sys.argv[1])); OUT = sys.argv[2].rstrip('/') + '/'; os.makedirs(OUT, exist_ok=True); DV = sys.argv[3] if len(sys.argv) > 3 else 'bf_emma'
t0 = time.time(); n = 0
for i, o in enumerate(L):
    name = o.get('k') or o['f']; mp3 = OUT + name + '.mp3'
    if os.path.exists(mp3) and os.path.getsize(mp3) > 3000: continue
    v = o.get('v') or DV
    try:
        s, sr = k.create(speak(o.get('say') or o['t']), voice=v, speed=o.get('speed') or (0.92 if v == 'bf_emma' else 0.95), lang='en-gb')
        tmp = OUT + '_tmp.wav'; sf.write(tmp, s, sr)
        af = 'apad=pad_dur=0.2'
        if o.get('child'):      # a child's smaller voice: resonances up, then pitch alone a little further, speed unchanged
            up, pitch = o['child']; af = f"asetrate={sr}*{up},aresample={sr},atempo={1/up:.4f},rubberband=pitch={pitch}:formant=preserved,apad=pad_dur=0.25"
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af', af, '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', mp3], check=True); n += 1
    except Exception as e:
        print('ERR', name, e, flush=True)
    if i % 20 == 19: print(i + 1, 'of', len(L), round(time.time() - t0), 's', flush=True)
try: os.remove(OUT + '_tmp.wav')
except Exception: pass
print('DONE', n, 'new of', len(L), round(time.time() - t0), 's', flush=True)
