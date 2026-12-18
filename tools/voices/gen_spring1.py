import json, os, subprocess, sys, soundfile as sf, time, re
sys.path.insert(0, '/home/claude/work/voice/r65'); from speakfix import speak
from kokoro_onnx import Kokoro
os.chdir('/home/claude/work/voice'); k = Kokoro("kokoro-v1.0.onnx", "voices-v1.0.bin")
L = json.load(open('spring1_lines.json')); OUT = 'clips/'
SAY = [('Seurat', 'Sur-ah'), ('La Grande Jatte', 'La Grond Jat'), ('Wroxeter', 'Rocksetter'), ('(Londinium)', ', Londinium,'), ('(this curve is called a camber)', ', this curve is called a camber,'), ('AD ', 'A.D. '), (' BC', ' B.C.'), ('pointillism', 'pointillism')]
t0 = time.time(); n = 0
for i, o in enumerate(L):
    mp3 = OUT + o['k'] + '.mp3'
    if os.path.exists(mp3) and os.path.getsize(mp3) > 3000: continue
    t = o['t']
    for a, b in SAY: t = t.replace(a, b)
    try:
        s, sr = k.create(speak(t), voice='bf_emma', speed=0.92, lang='en-gb')
        sf.write(OUT + '_tmp.wav', s, sr)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', OUT + '_tmp.wav', '-af', 'apad=pad_dur=0.2', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', mp3], check=True); n += 1
    except Exception as e: print('ERR', o['k'], e, flush=True)
    print(i + 1, 'of', len(L), round(time.time() - t0), 's', flush=True)
print('DONE', n, flush=True)
