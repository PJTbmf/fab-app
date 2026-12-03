import sys, math; sys.path.insert(0,'/home/claude/work/lidar')
from lib import T_LL2BNG
W,S,E,N=map(float,sys.argv[1:5]); P=int(sys.argv[5])
xt=lambda lon,z:int((lon+180)/360*2**z); yt=lambda lat,z:int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*2**z)
x0,x1,y0,y1=xt(W,P),xt(E,P),yt(N,P),yt(S,P); lon_of=lambda x,z:x/2**z*360-180; lat_of=lambda y,z:math.degrees(math.atan(math.sinh(math.pi*(1-2*y/2**z))))
cs=[T_LL2BNG.transform(lo,la) for lo in (lon_of(x0,P),lon_of(x1+1,P)) for la in (lat_of(y1+1,P),lat_of(y0,P))]; M=340
e0=int(min(c[0] for c in cs))-M; e1=int(max(c[0] for c in cs))+M+1; n0=int(min(c[1] for c in cs))-M; n1=int(max(c[1] for c in cs))+M+1
e0-=e0%2; n0-=n0%2; e1+=(e1-e0)%2; n1+=(n1-n0)%2
print(e0,n0,e1,n1)
