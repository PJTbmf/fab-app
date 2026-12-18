"""Miss Bell's Spring 1 lines in voice C (chosen by Patrick, 18 Dec 2026): bf_isabella, one sentence at a time, saved as WAV so the sound is compressed only once."""
import json, os, re, sys, time, numpy as np, soundfile as sf
sys.path.insert(0, '/home/claude/work/voice/r65'); from speakfix import speak
from kokoro_onnx import Kokoro
os.chdir('/home/claude/work/voice'); k = Kokoro('kokoro-v1.0.onnx', 'voices-v1.0.bin')
VOICE, SPEED, GAP, END = 'bf_isabella', 0.95, 0.35, 0.2
L = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'spring1_lines.json')); OUT = 'clips_c/'
SAY = [('Seurat', 'Sur-ah'), ('La Grande Jatte', 'La Grond Jat'), ('Wroxeter', 'Rocksetter'), ('(Londinium)', ', Londinium,'),
       ('(this curve is called a camber)', ', this curve is called a camber,'), ('AD ', 'A.D. '), (' BC', ' B.C.')]
def sentences(t):
    parts = [p.strip() for p in re.split(r'(?<=[.!?])[”"’)]*\s+(?=[A-Z“"‘(0-9])', t) if p.strip()]
    out = []
    for p in parts:                      # a very long run with no full stop (a poem verse) is split at a comma
        while len(p) > 220 and ', ' in p[120:]:
            i = p.index(', ', 120) + 1; out.append(p[:i].strip()); p = p[i:].strip()
        out.append(p)
    return out
t0 = time.time(); n = 0
for i, o in enumerate(L):
    wav = OUT + o['k'] + '.wav'
    if os.path.exists(wav): continue
    pcm, sr = [], 24000
    for s in sentences(o['t']):
        for a, b in SAY: s = s.replace(a, b)
        a, sr = k.create(speak(s), voice=VOICE, speed=SPEED, lang='en-gb')
        pcm += [a, np.zeros(int(sr * GAP), dtype=a.dtype)]
    pcm[-1] = np.zeros(int(sr * END), dtype=pcm[0].dtype)
    clip = np.concatenate(pcm) * 0.85; peak = float(np.abs(clip).max())   # a little headroom so no sample distorts
    if peak > 0.97: clip = clip * (0.97 / peak)
    sf.write(wav, clip, sr, subtype='PCM_16'); n += 1
    print(i + 1, 'of', len(L), round(time.time() - t0), 's', flush=True)
print('DONE', n, flush=True)
