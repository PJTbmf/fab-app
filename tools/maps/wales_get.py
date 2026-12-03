# reads a window of the all-Wales 1 m LiDAR mosaics (Welsh Government, Open Government Licence) over the network, and saves it beside the Scottish tiles
import fsspec, tifffile, zarr, numpy as np, sys, warnings, time
warnings.filterwarnings('ignore')
name,e0,n0,e1,n1=sys.argv[1],*map(int,sys.argv[2:6])
for kind in ('dsm','dtm'):
    u=f'https://dmwproductionblob.blob.core.windows.net/cogs/lidar/wales_{kind}_32bit_cog.tif'; t0=time.time()
    with fsspec.open(u,'rb',block_size=2*2**20) as f:
        with tifffile.TiffFile(f) as t:
            tp=t.pages[0].tags['ModelTiepointTag'].value; E0,N0=int(round(tp[3])),int(round(tp[4]))
            z=zarr.open(t.aszarr(level=0),mode='r'); a=np.asarray(z[N0-n1:N0-n0,e0-E0:e1-E0]).astype(np.float32)
    a[(a<-1000)|(a>5000)]=np.nan; np.save(f'scot/{kind}_{name}.npy',a); open(f'scot/{kind}_{name}.npy.txt','w').write(f'{e0} {n1}')
    print(kind,a.shape,round(time.time()-t0),'s nan',round(float(np.isnan(a).mean()),2),float(np.nanmin(a)),float(np.nanmax(a)),flush=True)
