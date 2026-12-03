import sys; sys.path.insert(0,'/home/claude/work/lidar')
import lib
from lib import *; from concurrent.futures import ThreadPoolExecutor
e0,n0,e1,n1=map(int,sys.argv[1:5]); M=340; BL=2000; jobs=[]
if len(sys.argv)>6: lib.RES=int(sys.argv[6])
R=lib.RES
for be in range(e0+M,e1-M,BL):
    for bn in range(n0+M,n1-M,BL):
        a0,b0,a1,b1=be-M,bn-M,min(be+BL,e1-M)+M,min(bn+BL,n1-M)+M
        if R==2 and ((a1-a0)%2 or (b1-b0)%2): a1-=(a1-a0)%2; b1-=(b1-b0)%2
        for k in ('dsm','dtm','lz'): jobs.append((k,a0,b0,a1,b1))
print(len(jobs),'files',flush=True)
def go(j):
    a=fetch(*j); return j[0], float(np.isnan(a).mean())
with ThreadPoolExecutor(int(sys.argv[5]) if len(sys.argv)>5 else 8) as ex:
    for i,r in enumerate(ex.map(go,jobs)):
        if i%12==0: print(i,r,flush=True)
print('prefetch done')
