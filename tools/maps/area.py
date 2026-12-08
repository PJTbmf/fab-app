import os, sys, json, time; sys.path.insert(0,'/home/claude/work/lidar')
from lib import *
import lib
name, W, S, E, N = sys.argv[1], *map(float, sys.argv[2:6]); P = int(sys.argv[6]) if len(sys.argv)>6 else 14
if len(sys.argv)>7: lib.SRC=sys.argv[7]
if len(sys.argv)>8: lib.RES=int(sys.argv[8])
if len(sys.argv)>9: lib.RELIEF=float(sys.argv[9])
R=lib.RES
def xt(lon,z): return int((lon+180)/360*2**z)
def yt(lat,z): return int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*2**z)
x0,x1,y0,y1 = xt(W,P),xt(E,P),yt(N,P),yt(S,P)
lon_of=lambda x,z: x/2**z*360-180
lat_of=lambda y,z: math.degrees(math.atan(math.sinh(math.pi*(1-2*y/2**z))))
Wl,El,Nl,Sl = lon_of(x0,P),lon_of(x1+1,P),lat_of(y0,P),lat_of(y1+1,P)
cs=[T_LL2BNG.transform(lo,la) for lo in (Wl,El) for la in (Sl,Nl)]
M=340; BL=2000
e0=int(min(c[0] for c in cs))-M; e1=int(max(c[0] for c in cs))+M+1; n0=int(min(c[1] for c in cs))-M; n1=int(max(c[1] for c in cs))+M+1
e0-=e0%2; n0-=n0%2; e1+=(e1-e0)%2; n1+=(n1-n0)%2
print(name,'mosaics',x1-x0+1,'x',y1-y0+1,'BNG',e0,n0,e1,n1,'km2',round((e1-e0)*(n1-n0)/1e6,1),flush=True)
Wd,Hd=(e1-e0)//R,(n1-n0)//R
canvas=np.zeros((Hd,Wd,3),np.uint8); nd=np.zeros(((n1-n0)//2+1,(e1-e0)//2+1),np.float32); gd=np.zeros_like(nd); cover=np.zeros((Hd,Wd),np.uint8)
t0=time.time()
for be in range(e0+M,e1-M,BL):
    for bn in range(n0+M,n1-M,BL):
        a0,b0,a1,b1=be-M,bn-M,min(be+BL,e1-M)+M,min(bn+BL,n1-M)+M
        if R==2 and ((a1-a0)%2 or (b1-b0)%2): a1-=(a1-a0)%2; b1-=(b1-b0)%2
        dsm=fetch('dsm',a0,b0,a1,b1); dtm=fetch('dtm',a0,b0,a1,b1); lz=fetch('lz',a0,b0,a1,b1); col=s2_colour(a0,b0,a1,b1,step=R)
        if os.environ.get('STALE'):      # an old survey (Belfast, 2006): a flat 'building' that the newer satellite shows as grass has gone since, so draw it as ground
            _c=col if R==1 else cv2.resize(col,(dsm.shape[1],dsm.shape[0]),interpolation=cv2.INTER_LINEAR); _f=_c.astype(np.float32)/255; _exg=2*_f[...,1]-_f[...,0]-_f[...,2]
            _nd=np.nan_to_num(dsm-dtm); _m=np.nan_to_num(dsm); _mu=cv2.blur(_m,(5,5)); _sd=np.sqrt(np.maximum(cv2.blur(_m*_m,(5,5))-_mu*_mu,0))
            gone=((_nd>2.0)&(cv2.blur(_exg,(9,9))>0.05)&(cv2.blur(_sd,(9,9))<0.9)).astype(np.uint8); gone=cv2.morphologyEx(gone,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); gone=cv2.dilate(gone,np.ones((5,5),np.uint8))>0
            dsm=np.where(gone&~np.isnan(dtm),dtm,dsm)
        if os.environ.get('CGAIN'): col=np.clip(col.astype(np.float32)*float(os.environ['CGAIN']),0,255).astype(np.uint8)
        ok=~(np.isnan(dsm)|np.isnan(dtm))
        out,n,b=render(dsm,dtm,col,lz)
        r0,r1=n1-(b1-M),n1-(b0+M); c0,c1=a0+M-e0,a1-M-e0; m=M//R
        canvas[r0//R:r1//R,c0//R:c1//R]=out[m:-m,m:-m]; cover[r0//R:r1//R,c0//R:c1//R]=ok[m:-m,m:-m]*255
        nn=np.where(b,n,0)[m:-m,m:-m]; g2=np.nan_to_num(dtm[m:-m,m:-m])      # heights of buildings only, so tall trees are never listed as towers
        if R==1:
            hh=nn.shape[0]//2*2; ww=nn.shape[1]//2*2; nn=nn[:hh,:ww].reshape(hh//2,2,ww//2,2).max((1,3)); g2=g2[:hh:2,:ww:2]
        nd[r0//2:r0//2+nn.shape[0],c0//2:c0//2+nn.shape[1]]=nn; gd[r0//2:r0//2+nn.shape[0],c0//2:c0//2+nn.shape[1]]=g2
        print(' block',be,bn,round(time.time()-t0),'s cover',round(float(ok.mean()),2),flush=True)
np.save(f'{name}_n.npy',nd); np.save(f'{name}_g.npy',gd)
json.dump({'e0':e0,'n1':n1,'x0':x0,'x1':x1,'y0':y0,'y1':y1,'P':P,'res':R},open(f'{name}_meta.json','w'))
cv2.imwrite(f'{name}_canvas.png',canvas); cv2.imwrite(f'{name}_cover.png',cover)
print('done',round(time.time()-t0),'s cover',round(float((cover>0).mean()),3))
