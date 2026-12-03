import numpy as np, cv2, tifffile, os, math, subprocess, warnings
from pyproj import Transformer
warnings.filterwarnings('ignore')
T_BNG2LL = Transformer.from_crs(27700, 4326, always_xy=True)
T_LL2BNG = Transformer.from_crs(4326, 27700, always_xy=True)
WCS = {'dsm':("https://environment.data.gov.uk/spatialdata/lidar-composite-digital-surface-model-first-return-dsm-1m/wcs","df4e3ec3-315e-48aa-aaaf-b5ae74d7b2bb__Lidar_Composite_Elevation_FZ_DSM_1m"),
       'lz':("https://environment.data.gov.uk/spatialdata/lidar-composite-digital-surface-model-last-return-dsm-1m/wcs","9ba4d5ac-d596-445a-9056-dae3ddec0178__Lidar_Composite_Elevation_LZ_DSM_1m"),
       'dtm':("https://environment.data.gov.uk/spatialdata/lidar-composite-digital-terrain-model-dtm-1m/wcs","13787b9a-26a4-4775-8523-806d13af58fc__Lidar_Composite_Elevation_DTM_1m")}
SRC='ea'
RES=1            # metres per dot of the working grid: 1 for the sharpest areas, 2 for wider ones
RELIEF=.3        # how strongly open ground is shaded by its own slopes (more for mountains)
_ST={}
def fetch_scot(kind, e0, n0, e1, n1):
    """the same, from the Scottish Remote Sensing Portal's 5 km tiles (phase 5, read at 1 m). There is no last-echo layer."""
    if kind=='lz': return None
    import glob
    if not _ST:
        for f in glob.glob('/home/claude/work/lidar/scot/*.npy'):
            k,t=os.path.basename(f)[:-4].split('_'); E,N=map(float,open(f+'.txt').read().split()); sh=np.load(f,mmap_mode='r').shape; _ST[(k,t)]=(f,int(E),int(N),sh[1],sh[0])
    out=np.full((n1-n0,e1-e0),np.nan,np.float32)
    for (k,t),(f,E,N,TW,TH) in _ST.items():
        if k!=kind or E>=e1 or E+TW<=e0 or N<=n0 or N-TH>=n1: continue
        a=np.load(f,mmap_mode='r'); c0,c1=max(e0,E),min(e1,E+TW); r0,r1=max(n0,N-TH),min(n1,N)      # the tile's top-left is (E, N); rows run south
        out[n1-r1:n1-r0,c0-e0:c1-e0]=a[N-r1:N-r0,c0-E:c1-E]
    return out
def fetch(kind, e0, n0, e1, n1, cache='cache'):
    if SRC=='scot': return fetch_scot(kind, e0, n0, e1, n1)
    """heights for a BNG box (metres, 1 m grid); row 0 is the north edge. NaN where there is no data."""
    half = kind != 'dsm' or RES == 2            # the ground and last-echo layers are smooth, so half resolution is plenty and a quarter of the download
    os.makedirs(cache, exist_ok=True); p=f'{cache}/{kind}{"h" if half else ""}_{e0}_{n0}_{e1}_{n1}.tif'
    if not (os.path.exists(p) and os.path.getsize(p) > 1000 and open(p,'rb').read(2) in (b'MM',b'II')):
        b,i=WCS[kind]; u=f"{b}?service=WCS&version=2.0.1&request=GetCoverage&coverageId={i}&format=image/tiff&subset=E({e0},{e1})&subset=N({n0},{n1})"+("&scalefactor=0.5" if half else "")
        for k in range(5):
            subprocess.run(['curl','-s','-m','300','-o',p+'.part',u])
            if os.path.exists(p+'.part') and open(p+'.part','rb').read(2) in (b'MM',b'II'): os.replace(p+'.part',p); break
    try: a=tifffile.imread(p).astype(np.float32)
    except Exception: return np.full((n1-n0,e1-e0),np.nan,np.float32)
    a[a<-1000]=np.nan
    if RES==2:
        want=((n1-n0)//2,(e1-e0)//2)
        if a.shape!=want: a=cv2.resize(a,(want[1],want[0]),interpolation=cv2.INTER_NEAREST)
        return a
    if a.shape!=(n1-n0,e1-e0):
        m=np.isnan(a); a=cv2.resize(np.where(m,0,a),(e1-e0,n1-n0),interpolation=cv2.INTER_LINEAR); mm=cv2.resize(m.astype(np.uint8),(e1-e0,n1-n0),interpolation=cv2.INTER_NEAREST).astype(bool); a[mm]=np.nan
    return a
def s2_colour(e0, n0, e1, n1, step=1, z=13, raw='/home/claude/work/air/raw'):
    """Sentinel-2 colour sampled on the BNG grid from the raw web-mercator tiles (bicubic)."""
    W,H=(e1-e0)//step,(n1-n0)//step
    ee=e0+(np.arange(W)+.5)*step; nn=n1-(np.arange(H)+.5)*step; E,N=np.meshgrid(ee,nn)
    lon,lat=T_BNG2LL.transform(E,N); n=2**z
    px=(lon+180)/360*n*256; py=(1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n*256
    x0,x1=int(px.min()//256),int(px.max()//256); y0,y1=int(py.min()//256),int(py.max()//256)
    mos=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256,3),np.uint8)
    for x in range(x0,x1+1):
        for y in range(y0,y1+1):
            f=f'{raw}/s_{z}_{x}_{y}.jpg'
            if not os.path.exists(f): subprocess.run(['curl','-s','-m','60','--retry','2','-o',f,f'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'])
            im=cv2.imread(f)
            if im is not None: mos[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=im
    return cv2.remap(mos,(px-x0*256-.5).astype(np.float32),(py-y0*256-.5).astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)   # BGR
def render(dsm, dtm, col, lz=None, px=None, az=160.0, el=42.0):
    """a picture of the ground as if photographed from above: Sentinel-2 colour, with every building, tree and bank drawn by the 1 m heights."""
    px=px or float(RES)
    g=np.where(np.isnan(dtm),np.nan,dtm); h=np.where(np.isnan(dsm),g,dsm); g=np.where(np.isnan(g),h,g)
    bad=np.isnan(h); h=np.where(bad,0,h); g=np.where(bad,0,g); n=np.clip(h-g,0,400)
    hs=cv2.GaussianBlur(h,(0,0),.7)
    gy,gx=np.gradient(hs,px); a=math.radians(az); e=math.radians(el)
    lx,ly,lz_=math.sin(a)*math.cos(e),math.cos(a)*math.cos(e),math.sin(e)         # light direction (east, north, up)
    nx,ny=-gx,gy; nl=np.sqrt(nx*nx+ny*ny+1); shade=np.clip((nx*lx+ny*ly+lz_)/nl,0,1)/lz_   # 1 on flat ground; rows run north to south
    obj=cv2.GaussianBlur((n>1.2).astype(np.float32),(0,0),1.5)
    shade=1+(np.clip(shade,.3,1.45)-1)*(RELIEF+(1-RELIEF)*obj)                                # full relief on buildings and trees, gentle on open ground and water
    # cast shadows: step towards the sun and see whether anything stands above the sight line
    sh=np.zeros(h.shape,bool); dx,dy=math.sin(a),-math.cos(a); t=math.tan(e)*px; K=int(min(300,np.nanpercentile(n,99.95)/max(t,1e-3)+4))
    for k in range(1,K):
        sx,sy=int(round(dx*k)),int(round(dy*k))
        if sx==0 and sy==0: continue
        s=np.roll(np.roll(h,-sy,0),-sx,1); sh|=(s-k*t)>(h+.8)
    sh=cv2.GaussianBlur(sh.astype(np.float32),(0,0),.9)
    # what is it? the laser's first echo comes off the top of a tree and its last from below, so a big gap between them means leaves; no gap means roof
    tall=n>2.5
    if lz is not None:
        l=np.where(np.isnan(lz),h,lz); gap=cv2.GaussianBlur(np.clip(h-l,0,30),(0,0),1.6/px); tree=tall&(gap>1.0)
    else:
        cc=col.astype(np.float32)/255.0; tree=tall&((2*cc[...,1]-cc[...,2]-cc[...,0])>.06)      # no last echo here: fall back on how green the satellite saw the spot
    tree=cv2.morphologyEx(tree.astype(np.uint8),cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9) if px<1.5 else (5,5))).astype(bool)      # drops the thin fringe round roof edges
    bld=tall&~tree; bld=cv2.morphologyEx(bld.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8)).astype(bool)
    # colour: lift and saturate the satellite colour, then give roofs and tree tops their own tones
    # the satellite colour is kept as it is (the game brightens every map picture the same way), so these pieces match the wider map around them
    c=col.astype(np.float32)/255.0; lum2=(.114*c[...,0]+.587*c[...,1]+.299*c[...,2])[...,None]
    roof=np.clip(c*.55+lum2*.3+.2,0,1)*np.array([.95,.96,.99],np.float32)          # the satellite's own roof colour, lifted towards light grey (BGR)
    hi=np.clip((n-28)/70,0,1)[...,None]; roof=roof*(1-hi)+np.array([.62,.57,.5],np.float32)*hi   # tall towers: cooler, glassy
    leaf=np.stack([c[...,0]*.5+.02,np.clip(c[...,1]*.62+.075,0,1),c[...,2]*.5+.03],-1)
    out=np.where(bld[...,None],roof,np.where(tree[...,None],leaf,c))
    out=out*shade[...,None]*(1-.45*sh[...,None])
    edge=cv2.dilate(bld.astype(np.uint8),np.ones((3,3),np.uint8))-bld.astype(np.uint8); out=out*(1-.22*edge[...,None])   # a thin dark line round each roof
    return np.clip(out*255,0,255).astype(np.uint8), n, bld
