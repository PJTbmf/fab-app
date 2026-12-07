"""Copy the new Explorer Worlds lines into the app and add them to explorer-voices.js (keeping every line already there)."""
import json, os, re, shutil
APP = '/home/claude/fab-app/'; D = '/home/claude/work/voice/r65/ex/'
src = open(APP + 'explorer-voices.js', encoding='utf-8').read(); m = re.search(r'window\.FAB_VOICE = (\{.*\});', src); have = json.loads(m.group(1))
L = json.load(open('/home/claude/work/voice/r65/ex_lines.json')); n = 0
for o in L:
    f = D + o['f'] + '.mp3'
    if os.path.exists(f) and os.path.getsize(f) > 3000: shutil.copy(f, APP + 'explore/voice/' + o['f'] + '.mp3'); have[o['f']] = o['h']; n += 1
    else: print('MISSING', o['f'])
# keep the order of the worlds: every line the app can ask for, in the order the collector lists them
order = [o['f'] for o in json.load(open('/home/claude/work/voice/r65/ex_all.json'))]; out = {k: have[k] for k in order if k in have}; out.update({k: v for k, v in have.items() if k not in out})
open(APP + 'explorer-voices.js', 'w', encoding='utf-8').write(src[:m.start()] + 'window.FAB_VOICE = ' + json.dumps(out, separators=(',', ':')) + ';' + src[m.end():])
print(n, 'new lines;', len(out), 'in all')
