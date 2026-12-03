import fsspec, tifffile, numpy as np, sys, os, time, warnings
from concurrent.futures import ThreadPoolExecutor
warnings.filterwarnings('ignore')
PH=os.environ.get('PHASE','5')
B=f'https://srsp-open-data.s3.eu-west-2.amazonaws.com/lidar/phase-{PH}/'
def get(job):
    kind,tile=job; p=f'scot/{kind}_{tile}.npy'
    if os.path.exists(p): return p
    u=f'{B}{kind}/27700/gridded/{tile}_50CM_{kind.upper()}_PHASE{PH}.tif'; t0=time.time()
    try:
        with fsspec.open(u,'rb',block_size=8*2**20) as f:
            with tifffile.TiffFile(f) as t:
                a=t.series[0].levels[1].asarray().astype(np.float32); tp=t.pages[0].tags['ModelTiepointTag'].value
        a[a<-1000]=np.nan; np.save(p,a); open(p+'.txt','w').write(f'{tp[3]} {tp[4]}')
        return f'{p} {a.shape} {round(time.time()-t0)}s nan {np.isnan(a).mean():.2f}'
    except Exception as e: return f'{p} ERR {e}'
jobs=[(k,t) for t in sys.argv[1:] for k in ('dsm','dtm')]
with ThreadPoolExecutor(6) as ex:
    for r in ex.map(get,jobs): print(r,flush=True)
