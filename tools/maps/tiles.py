import sys, json, os; sys.path.insert(0,'/home/claude/work/lidar')
from lib import *
name=sys.argv[1]; q=int(sys.argv[2]) if len(sys.argv)>2 else 72; out=sys.argv[3] if len(sys.argv)>3 else 'out_'+name
os.makedirs(out,exist_ok=True); m=json.load(open(f'{name}_meta.json')); e0,n1=m['e0'],m['n1']
canvas=cv2.imread(f'{name}_canvas.png'); cover=cv2.imread(f'{name}_cover.png',0)
P=m.get('P',14); RS=m.get('res',1); canvas=cv2.GaussianBlur(canvas,(0,0),(.55 if P==14 else 1.15)/RS) if not (P==13 and RS==2) else cv2.GaussianBlur(canvas,(0,0),.5)
def grid(P,x,y,size=1024):
    n=2**P; X=(x+(np.arange(size)+.5)/size)/n; Y=(y+(np.arange(size)+.5)/size)/n
    lon=X*360-180; lat=np.degrees(np.arctan(np.sinh(math.pi*(1-2*Y)))); return np.meshgrid(lon,lat)
def s2_merc(P,x,y,size=1024,z=13,raw='/home/claude/work/air/raw'):
    LO,LA=grid(P,x,y,size); n=2**z; px=(LO+180)/360*n*256; py=(1-np.arcsinh(np.tan(np.radians(LA)))/math.pi)/2*n*256
    a0,a1=int(px.min()//256),int(px.max()//256); b0,b1=int(py.min()//256),int(py.max()//256); mos=np.zeros(((b1-b0+1)*256,(a1-a0+1)*256,3),np.uint8)
    for a in range(a0,a1+1):
        for b in range(b0,b1+1):
            f=f'{raw}/s_{z}_{a}_{b}.jpg'
            if not os.path.exists(f): subprocess.run(['curl','-s','-m','60','--retry','2','-o',f,f'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{b}/{a}.jpg'])
            im=cv2.imread(f)
            if im is not None: mos[(b-b0)*256:(b-b0+1)*256,(a-a0)*256:(a-a0+1)*256]=im
    return cv2.remap(mos,(px-a0*256-.5).astype(np.float32),(py-b0*256-.5).astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
def lidar_merc(P,x,y,size=1024):
    LO,LA=grid(P,x,y,size); E,N=T_LL2BNG.transform(LO,LA); mx=((E-e0)/RS-.5).astype(np.float32); my=((n1-N)/RS-.5).astype(np.float32)
    im=cv2.remap(canvas,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT); cv=cv2.remap(cover,mx,my,cv2.INTER_NEAREST,borderMode=cv2.BORDER_CONSTANT)
    return im,cv
tot=0; n=0; rects={}
full={}
for x in range(m['x0'],m['x1']+1):
    for y in range(m['y0'],m['y1']+1):
        im,cv=lidar_merc(P,x,y)
        if (cv>0).mean()<.999: s=s2_merc(P,x,y); im=np.where((cv>0)[...,None],im,s)      # where there is no survey (the sea), the satellite's own picture fills in
        p=f'{out}/s{P}_{x}_{y}.jpg'; cv2.imwrite(p,im,[cv2.IMWRITE_JPEG_QUALITY,q,cv2.IMWRITE_JPEG_PROGRESSIVE,1,cv2.IMWRITE_JPEG_OPTIMIZE,1]); tot+=os.path.getsize(p); n+=1; full[(x,y)]=cv2.resize(im,(256,256),interpolation=cv2.INTER_AREA)
print('s',P,n,'files',round(tot/1e6,1),'MB')
t2=0;n2=0
for X in (range(m['x0']>>2,(m['x1']>>2)+1) if P==14 else []):
    for Y in range(m['y0']>>2,(m['y1']>>2)+1):
        im=s2_merc(12,X,Y)
        for dx in range(4):
            for dy in range(4):
                k=(X*4+dx,Y*4+dy)
                if k in full: im[dy*256:(dy+1)*256,dx*256:(dx+1)*256]=full[k]
        p=f'{out}/s12_{X}_{Y}.jpg'; cv2.imwrite(p,im,[cv2.IMWRITE_JPEG_QUALITY,76,cv2.IMWRITE_JPEG_PROGRESSIVE,1,cv2.IMWRITE_JPEG_OPTIMIZE,1]); t2+=os.path.getsize(p); n2+=1
print('s12',n2,'files',round(t2/1e6,1),'MB'); print('MOS',P,[m['x0'],m['x1'],m['y0'],m['y1']],'12:',[m['x0']>>2,m['x1']>>2,m['y0']>>2,m['y1']>>2])
