import sys, json; sys.path.insert(0,'/home/claude/work/lidar')
from lib import *; from scipy import ndimage as ndi
name=sys.argv[1]; skip=json.loads(sys.argv[2]) if len(sys.argv)>2 else []; TMIN=float(sys.argv[3]) if len(sys.argv)>3 else 35
m=json.load(open(f'{name}_meta.json')); e0,n1=m['e0'],m['n1']; n=np.load(f'{name}_n.npy'); n=cv2.medianBlur(n,3)
TIERS=[t for t in (TMIN,55,80,110,150,200) if t>=TMIN]; out=[]
def ll(c,r): return T_BNG2LL.transform(e0+c*2+1,n1-r*2-1)
for ti,T in enumerate(TIERS):
    lab,k=ndi.label(n>T); nxt=TIERS[ti+1] if ti+1<len(TIERS) else 1e9
    for i,sl in enumerate(ndi.find_objects(lab)):
        mk=lab[sl]==i+1; area=mk.sum()*4
        if area<(180 if ti==0 else 90): continue
        hh=n[sl][mk]; low=hh[hh<=nxt]; top=float(np.median(low)) if len(low)>20 else float(nxt)
        if top>330: continue
        rr,cc=np.nonzero(mk); pts=np.stack([cc+sl[1].start,rr+sl[0].start],1).astype(np.float32)
        (cx,cy),(w,d),ang=cv2.minAreaRect(pts); w+=1; d+=1
        fill=mk.sum()/max(w*d,1)
        if fill<.35 and area>4000: continue          # a sprawling shape (a hill, a viaduct): not a tower
        lon,lat=ll(cx,cy); a=math.radians(ang); lon2,lat2=ll(cx+math.cos(a)*20,cy+math.sin(a)*20)
        brg=math.degrees(math.atan2((lon2-lon)*math.cos(math.radians(lat)),lat2-lat))%180
        if any(((lat-s[0])*111200)**2+((lon-s[1])*111200*math.cos(math.radians(lat)))**2<s[2]**2 for s in skip): continue
        s=math.sqrt(max(fill,.4)) if fill<.8 else 1.0   # shrink the box a little when the shape does not fill it
        out.append([round(lat,5),round(lon,5),round(w*2*s,1),round(d*2*s,1),round(brg,1),round(top,1)])
json.dump({'n':name,'t':out},open(f'towers_{name}.json','w'),separators=(',',':'))
print(len(out),'boxes; tallest',max(o[5] for o in out) if out else 0, 'bytes',os.path.getsize(f'towers_{name}.json'))
