"""How wide each road and path really is: the widest thing that gets from one end to the other, and where it pinches.\n   python3 dimfall/dev/roads.py OUT  then  python3 dimfall/dev/roadwidth.py OUT/solids.json   (needs numpy and scipy)"""
import json,sys,numpy as np
from scipy import ndimage as nd
S=.1; X0,Z0,X1,Z1=-70,-55,330,345
def load(f):
    d=json.load(open(f)); H=[]
    for k,v in d.items():
        ox,oz=v['off']
        for b in v['solids']:
            x0,x1=sorted((b[0],b[3]));z0,z1=sorted((b[2],b[5]))
            if b[1]<2.8 and b[4]>.4 and x1-x0<400: H.append((x0+ox,z0+oz,x1+ox,z1+oz,b[1],b[4],b[6],b[7]))
    return d,H
def grid(H,top=2.8,low=.4):
    g=np.zeros((int((Z1-Z0)/S),int((X1-X0)/S)),bool)
    for x0,z0,x1,z1,a,b,*_ in H:
        if a<top and b>low: g[max(0,round((z0-Z0)/S)):max(0,round((z1-Z0)/S)),max(0,round((x0-X0)/S)):max(0,round((x1-X0)/S))]=1
    return g
OFF=dict(zcourt=(0,0),zcamp=(130,0),zgate=(260,0),zrow=(0,145),zfly=(130,145),zfall=(260,145),zlock=(0,275),zarc=(130,275),zhosp=(260,275))
def narrow(D,line,half):
    """widest thing that gets from one end of the line to the other without leaving the corridor, and where it pinches"""
    m=np.zeros(D.shape,bool); pts=[]
    for (a,b),(c,d) in zip(line,line[1:]):
        n=max(1,int(np.hypot(c-a,d-b)/.4)); pts+=[(a+(c-a)*i/n,b+(d-b)*i/n) for i in range(n+1)]
    r=int(half/S); yy,xx=np.ogrid[-r:r+1,-r:r+1]; disc=yy**2+xx**2<=r*r
    for x,z in pts:
        j,i=int((z-Z0)/S),int((x-X0)/S); a,b=max(0,j-r),max(0,i-r); s=m[a:j+r+1,b:i+r+1]; s|=disc[a-(j-r):a-(j-r)+s.shape[0],b-(i-r):b-(i-r)+s.shape[1]]
    ys,xs=np.where(m); sl=(slice(ys.min(),ys.max()+1),slice(xs.min(),xs.max()+1)); d=np.where(m[sl],D[sl],0)
    def ends(t):
        L,n=nd.label(d>=t); 
        def near(p):
            j,i=int((p[1]-Z0)/S)-sl[0].start,int((p[0]-X0)/S)-sl[1].start; q=int(2.2/S); return set(np.unique(L[max(0,j-q):j+q,max(0,i-q):i+q]))-{0}
        return near(pts[0])&near(pts[-1])
    lo,hi=0,half
    while hi-lo>.04:
        t=(lo+hi)/2
        if ends(t): lo=t
        else: hi=t
    # pinch: best clearance at each station
    best=[]
    for x,z in pts[6:-6] or pts:
        j,i=int((z-Z0)/S),int((x-X0)/S); q=int(half/S); w=D[max(0,j-q):j+q,max(0,i-q):i+q]; best.append((w.max(),x,z))
    b=min(best); return round(lo*2,1),b
MAIN={}
def seq(n,*p): ox,oz=OFF[n]; return [(x+ox,z+oz) for x,z in p]
R=[('Varga Stack','main: middle road south',seq('zcourt',(0,8),(0,80)),3.4),
('Cutter Yard','main: middle road south',seq('zcamp',(0,28),(0,80)),3.4),
('Gate Nine','main: through the gate',seq('zgate',(0,-46),(0,80)),5),
('Ember Row','main: north to south',seq('zrow',(0,-65),(0,65)),3.6),('Ember Row','main: west to east',seq('zrow',(-61,-45),(65,-45)),4),
('The market','main: north to south',seq('zfly',(0,-65),(0,65)),3.6),('The market','main: west to east',seq('zfly',(-65,-45),(65,-45)),4),
('The Fallen','main: west to east',seq('zfall',(-65,-45),(60,-45)),4),('The Fallen','main: round the ship',seq('zfall',(0,-65),(0,-45),(-4,-40),(-10,-33),(-10.6,-24),(-8.4,-13),(-6.7,-3),(-6.7,16),(-7.8,28),(-4,38),(0,46),(0,65)),3.6),
('Meridian Arcade','main: north road',seq('zarc',(0,-80),(0,-25)),3.4),('Meridian Arcade','main: ring, west half',seq('zarc',(0,-25),(-45.2,-25),(-45.2,29),(0,29)),3.2),('Meridian Arcade','main: ring, east half',seq('zarc',(0,-25),(45.2,-25),(45.2,29),(0,29)),3.2),('Meridian Arcade','main: south road',seq('zarc',(0,29),(0,60)),3.4),
('Stillwater','main: round the station, over the canal',seq('zlock',(0,-80),(0,-48),(6,-40.6),(10.2,-36),(10.2,-28),(14,-21),(20,-15),(22.4,-9),(22.4,11),(20.6,19),(16,24),(0,25),(0,60)),3.4),('Stillwater','side: cross road',seq('zlock',(-39,23),(45,23)),3),
('The Lazaret','main: round the hospital',seq('zhosp',(0,-80),(0,-38),(-7,-30.6),(-20,-28.4),(-28,-26),(-30.6,-20),(-30.5,15),(-24,21),(0,21),(0,60)),3.5),('The Lazaret','side: front of the hospital, east',seq('zhosp',(0,20.5),(32,20.5)),5)]
if __name__=='__main__':
    for f in sys.argv[1:]:
        d,H=load(f); D=nd.distance_transform_edt(~grid(H))*S; print('#',f)
        for a,n,l,h in R:
            w,b=narrow(D,l,h); o=[k for k in OFF if OFF[k][0]-65<=b[1]<OFF[k][0]+65 and OFF[k][1]-65<=b[2]<OFF[k][1]+80][-1]
            near=sorted(H,key=lambda q:np.hypot(max(q[0]-b[1],0,b[1]-q[2]),max(q[1]-b[2],0,b[2]-q[3])))[:2]
            print(f"{a:16}{n:42}{w:5} m  pinch {b[0]*2:.1f} at {o} {b[1]-OFF[o][0]:.0f},{b[2]-OFF[o][1]:.0f} ",' ; '.join((q[6] or '').split(' < ')[1][:18]+f" h{q[5]:.1f}" for q in near))
        for k,v in d.items():
            ox,oz=OFF[k]
            for p in v['paths']:
                w,b=narrow(D,[(x+ox,z+oz) for x,z in p],2.4); print('path',k,p[0],p[-1],w,'pinch',round(b[1]-ox),round(b[2]-oz))
