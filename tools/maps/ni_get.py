"""Belfast City LIDAR 2006 (OpenDataNI; Department for Infrastructure (Rivers), copyright Cyient Europe Ltd, Open Government Licence v3.0):
read only the 1 km tiles needed out of the four big zips (byte ranges), average 0.5 m to 1 m, then resample onto the British National Grid
at 1 m so the same map scripts can draw it. usage: python3 ni_get.py NAME E0 N0 E1 N1 (Irish Grid kilometres, tile corners)"""
import sys, os, io, numpy as np, time, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rz import open_zip
from pyproj import Transformer
name, k0, m0, k1, m1 = sys.argv[1], *map(int, sys.argv[2:6])
ZONES = ['NorthEast', 'NorthWest', 'SouthEast', 'SouthWest']; zips = {}; where = {}
for z in ZONES:
    zips[z] = open_zip(f'https://opendatani.blob.core.windows.net/dfiriverslidar/BelfastCityLidar_{z}_18032006.zip')
    for n in zips[z].namelist():
        b = os.path.basename(n)
        if b.lower().endswith('.asc') and ('/DSM_' in n or '/DTM_' in n): where[(('dsm' if '/DSM_' in n else 'dtm'), b[:5])] = (z, n)
W, H = (k1 - k0) * 1000, (m1 - m0) * 1000; t0 = time.time()
for kind in ('dsm', 'dtm'):
    if os.path.exists(f'ni/{kind}_ig_{name}.npy') and not np.isnan(np.load(f'ni/{kind}_ig_{name}.npy', mmap_mode='r')[::50, ::50]).all(): continue      # already read
    ig = np.full((H, W), np.nan, np.float32); got = 0
    for k in range(k0, k1):
        for m in range(m0, m1):
            t = f'J{k - 300:02d}{m - 300:02d}'
            if (kind, t) not in where: continue
            z, n = where[(kind, t)]; raw = zips[z].read(n).decode('ascii').split('\n')
            hd = {l.split()[0].lower(): float(l.split()[1]) for l in raw[:6]}
            a = np.loadtxt(io.StringIO('\n'.join(raw[6:])), dtype=np.float32); a[a <= hd['nodata_value'] + 1] = np.nan
            a = np.nanmean(a.reshape(1000, 2, 1000, 2), axis=(1, 3))      # 0.5 m to 1 m
            x0 = int(hd['xllcorner']) - k0 * 1000; y0 = m1 * 1000 - (int(hd['yllcorner']) + 1000)
            ig[y0:y0 + 1000, x0:x0 + 1000] = a; got += 1
            print(kind, t, got, round(time.time() - t0), 's', flush=True)
    np.save(f'ni/{kind}_ig_{name}.npy', ig)
# onto the British National Grid, 1 m: for every BNG dot, where it falls on the Irish Grid
I2B = Transformer.from_crs(29902, 27700, always_xy=True); B2I = Transformer.from_crs(27700, 29902, always_xy=True)
cs = [I2B.transform(k0 * 1000 + dx, m0 * 1000 + dy) for dx in (0, W) for dy in (0, H)]
e0, e1 = int(min(c[0] for c in cs)), int(max(c[0] for c in cs)) + 1; n0, n1 = int(min(c[1] for c in cs)), int(max(c[1] for c in cs)) + 1
ee = e0 + np.arange(e1 - e0) + .5; nn = n1 - np.arange(n1 - n0) - .5
for kind in ('dsm', 'dtm'):
    ig = np.load(f'ni/{kind}_ig_{name}.npy'); out = np.full((n1 - n0, e1 - e0), np.nan, np.float32)
    for r0 in range(0, n1 - n0, 500):
        E, N = np.meshgrid(ee, nn[r0:r0 + 500]); x, y = B2I.transform(E, N)
        px = (x - k0 * 1000 - .5).astype(np.float32); py = (m1 * 1000 - y - .5).astype(np.float32)
        out[r0:r0 + 500] = cv2.remap(ig, px, py, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=np.nan)
    os.makedirs('scot', exist_ok=True); np.save(f'scot/{kind}_{name}.npy', out); open(f'scot/{kind}_{name}.npy.txt', 'w').write(f'{e0} {n1}')
    print(kind, 'BNG', e0, n0, e1, n1, out.shape, 'nan', round(float(np.isnan(out).mean()), 2), flush=True)
print('done', round(time.time() - t0), 's')
