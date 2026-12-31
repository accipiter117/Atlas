from relief import *
iron=Mat('#4a4a48',.55,30,.5); dark=Mat('#1d1f21',.45,26,.35,'#77736a'); black=Mat('#121314',.5,30,.25,'#5d5a54'); rubber=Mat('#17181a',.28,12,0,dirt=.35,grain=.06,scr=0)
steel=Mat('#4b4b47',.85,36,.5,'#9b978b',dirt=.9); brass=Mat('#8a6a2c',.9,38,.4,'#d9bd74',dirt=.8); web=Mat('#3a3529',.05,6,0,weave=1.5,scr=0,dirt=.6); webk=Mat('#1b1b1a',.05,6,0,weave=1.5,scr=0); leath=Mat('#3b2618',.25,14,.25,'#7b5a3c'); knit=Mat('#1c1d1f',.04,5,0,weave=2.2,scr=0)
glass=Mat('#07090a',1.5,90,0,dirt=.25,grain=.01,scr=0)
# Him, before anything goes on. w: how broad. Joints are given back so plates can sit on them
def body(f,cloth,leg=None,glove=rubber,boot=dark,w=1,rib=0,arm=None,loose=0,bare=0):
    leg=leg or cloth;arm=arm or cloth;sx=112*w
    for s in(-1,1):
        f.tube([(s*42,470),(s*49,585),(s*55,690),(s*60,790),(s*62,892)],[46,42+loose*8,30+loose*14,31+loose*9,20+loose*2],leg,rib,.07)
        # boot, seen from the front and turned out a little
        f.plate([(s*42,862),(s*82,862),(s*85,905),(s*96,938),(s*92,950),(s*50,950),(s*42,935),(s*43,900)],boot,9,1,.12,.35,2);f.cut([(s*42,936),(s*70,941),(s*97,936)],1.6)
    f.plate([(-70*w,205),(70*w,205),(96*w,250),(88*w,330),(66*w,425),(80*w,480),(72*w,520),(0,535),(-72*w,520),(-80*w,480),(-66*w,425),(-88*w,330),(-96*w,250)],cloth,22,1,.1,.35,2)
    f.tube([(0,160),(0,222)],[34,44],cloth,7 if not rib else rib,.1)
    for s in(-1,1):
        f.tube([(s*(sx-8),250),(s*(sx+19),322),(s*(sx+30),392)],[28,28+loose*4,24+loose*3],arm,rib,.07);f.tube([(s*(sx+30),388),(s*(sx+40),455),(s*(sx+44),520)],[25+loose*3,25+loose*2,17],arm,rib,.07)
        hand(f,s,sx+46,533,glove)
def hand(f,s,x,y,mat):
    f.tube([(s*(x+1),y+40),(s*(x-3),y+62),(s*(x-9),y+78)],[7,6.5,5],mat)
    for i,(dx,l) in enumerate(((9,30),(3,36),(-3,34))): f.tube([(s*(x+dx),y+30),(s*(x+dx+1),y+30+l*.6),(s*(x+dx-4),y+34+l)],[6.6,6,4.6],mat)
    f.plate([(s*(x-13),y-8),(s*(x+13),y-8),(s*(x+17),y+18),(s*(x+14),y+42),(s*(x-10),y+42),(s*(x-16),y+16)],mat,7,1,.1,.25,2);f.tube([(s*(x-11),y+10),(s*(x-20),y+28),(s*(x-19),y+48)],[7,6.5,5.5],mat)
def arc(x,y,rx,ry,a0,a1,n=14): t=np.radians(np.linspace(a0,a1,n)); return [(x+rx*np.cos(q),y+ry*np.sin(q)) for q in t]
def pouch(f,x,y,w,h,mat,m=0,a=0,clip=dark):
    f.rect(x,y,w,h,mat,a,min(w,h)*.22,2,m,dome=.12);f.rect(x,y-h*.24,w*1.05,h*.46,mat,a,3,2,m,dome=.06);f.rect(x,y-h*.02,w*.2,h*.2,clip,a,1.5,1,m)
def buckle(f,x,y,w,h,mat=dark,a=0,m=0): f.rect(x,y,w,h,mat,a,2,1,m);f.slot(x,y,w*.6,1.6,a,m)
def wrap(f,p0,p1,r,mat,n=7,m=0,rng=np.random.default_rng(4)):
    p0,p1=np.array(p0,float),np.array(p1,float);d=p1-p0;L=np.linalg.norm(d);d/=L;q=np.array([-d[1],d[0]]);w=L/n*1.35
    for i in range(n):
        c=p0+d*L*(i+.5)/n;t=rng.uniform(-.3,.3)*r;rr=r*rng.uniform(.96,1.05);f.plate([tuple(c-q*rr-d*(w/2+t)),tuple(c+q*rr-d*(w/2-t)),tuple(c+q*rr+d*(w/2+t)),tuple(c-q*rr+d*(w/2-t))],mat,2.5,1,0,.6,1,m,.8)
def wires(f,box,n,mat,seed=1,r=.9):
    rng=np.random.default_rng(seed);x0,y0,x1,y1=box
    for _ in range(n):
        a,b=rng.uniform(y0,y1,2);c=(a+b)/2+rng.uniform(4,14);f.tube([(x0,a),((x0+x1)/2+rng.uniform(-10,10),c),(x1,b)],r,mat,3,.3,shadow=.6)
def cape(f,p,mat,folds=5,fs=20,rag=0,lining=None,**o): f.plate(p,mat,6,1,0,.18,2,folds=folds,fs=fs,rag=rag,**o)
def chain(f,p,mat,**o): f.plate(p,mat,3,1,0,.2,1,**o)
mail=Mat('#4b4a45',.8,20,0,weave=3.4,scr=0,dirt=.8,grain=.3)
rag=Mat('#2e2a22',.04,5,0,weave=1.7,dirt=.9,scr=0,grain=.3);ragk=Mat('#141413',.04,5,0,weave=1.7,dirt=.6,scr=0,grain=.3);olive=Mat('#2f3222',.05,6,0,weave=1.4,scr=0,dirt=.8);sack=Mat('#574a34',.04,5,0,weave=2.1,scr=0,dirt=.9,grain=.3)
def small(f,rows,x,y,size,col,font=M,step=1.35):
    for i,t in enumerate(rows): f.text(t,x,y+i*size*step,size,col,font=font)
