# Front-view armour concepts as lit relief: every plate is a shape with a height, so it takes light, shadow, wear and dirt.
# Units: x from -330 to 330 (0 is his middle), y from 0 to 1010 down the page. Render any window at any scale.
import numpy as np, cv2, zlib
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw, ImageFont
B='/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'; M='/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
def hexc(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16)/255 for i in(0,2,4)])**2.2
class Mat:
    def __init__(s,col,gloss=.35,sharp=24,wear=.35,wc='#9a958a',dirt=.5,rust=0,rc='#38200f',grain=.12,weave=0,scr=.5): s.col=hexc(col);s.gloss=gloss;s.sharp=sharp;s.wear=wear;s.wc=hexc(wc);s.dirt=dirt;s.rust=rust;s.rc=hexc(rc);s.grain=grain;s.weave=weave;s.scr=scr
def noise(shape,cell,rng,oct=3):
    out=np.zeros(shape,np.float32);a=1;t=0
    for o in range(oct):
        c=max(1.5,cell/2**o);h,w=int(shape[0]/c)+3,int(shape[1]/c)+3
        out+=a*cv2.resize(rng.random((h,w)).astype(np.float32),(int(w*c)+1,int(h*c)+1),interpolation=cv2.INTER_CUBIC)[:shape[0],:shape[1]];t+=a;a*=.55
    return out/t
def smooth(p,n):
    p=np.array(p,float)
    for _ in range(n):
        q=np.roll(p,-1,0);r=np.empty((len(p)*2,2));r[0::2]=p*.78+q*.22;r[1::2]=p*.22+q*.78;p=r
    return p
def curve(p,n=24):
    p=np.array(p,float)
    if len(p)==2: return np.linspace(p[0],p[1],n)
    q=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]);o=[]
    for i in range(1,len(q)-2):
        t=np.linspace(0,1,n,endpoint=False)[:,None];a,b,c,d=q[i-1:i+3];o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t**2+(3*b-a-3*c+d)*t**3))
    return np.vstack(o+[p[-1:]])
class Fig:
    def __init__(s,win=(-330,0,330,1010),scale=1.2,ss=2,seed=1):
        s.win=win;s.k=scale*ss;s.ss=ss;s.W=int((win[2]-win[0])*s.k);s.H=int((win[3]-win[1])*s.k);h=(s.H,s.W);s.seed=seed;s.n=0
        s.alb=np.zeros(h+(3,),np.float32);s.N=np.zeros(h+(3,),np.float32);s.N[...,2]=1;s.occ=np.ones(h,np.float32);s.gl=np.zeros(h,np.float32);s.sh=np.full(h,20,np.float32);s.a=np.zeros(h,np.float32);s.em=np.zeros(h+(3,),np.float32);s.bg=None
    def rng(s): s.n+=1;return np.random.default_rng(zlib.crc32(f'{s.seed}.{s.n}'.encode()))
    def px(s,p): p=np.asarray(p,float);return np.stack([(p[...,0]-s.win[0])*s.k,(p[...,1]-s.win[1])*s.k],-1)
    def box(s,q,pad):
        x0,y0=np.floor(q.min(0)-pad).astype(int);x1,y1=np.ceil(q.max(0)+pad).astype(int);x0,y0=max(0,x0),max(0,y0);x1,y1=min(s.W,x1),min(s.H,y1);return (x0,y0,x1,y1) if x1-x0>2 and y1-y0>2 else None
    # put a height patch down with a material
    def lay(s,b,mask,H,mat,d,shadow=1,fold=None,wearw=2.2):
        x0,y0,x1,y1=b;sl=np.s_[y0:y1,x0:x1];rng=s.rng();k=s.k;sh=mask.shape;m=mask>0
        # noise in units, so a close-up shows the same marks, finer
        n1=noise(sh,26*k,rng);n2=noise(sh,5*k,rng,4);fine=cv2.GaussianBlur(rng.random(sh).astype(np.float32),(0,0),max(.6,.35*k))
        fine=(fine-fine.mean())/(fine.std()+1e-6);H=H+(n2-.5)*.5*k*mat.grain*2+fine*.05*k*mat.grain*2
        if mat.weave:
            yy,xx=np.mgrid[y0:y1,x0:x1];p=mat.weave*k;H=H+.11*p*(np.sin(xx/p*6.283)*np.sin(yy/p*6.283))
        gy,gx=np.gradient(H.astype(np.float32));N=np.stack([-gx,-gy,np.ones(sh,np.float32)],-1);N/=np.linalg.norm(N,axis=-1,keepdims=True)
        col=np.broadcast_to(mat.col,sh+(3,)).astype(np.float32).copy();gl=np.full(sh,mat.gloss,np.float32)*(.55+.9*n2)
        col*=(1-mat.dirt*.75*np.clip((n1-.42)*3,0,1))[...,None];col*=(1+.25*(n2-.5))[...,None]
        st=cv2.resize(rng.random((max(2,sh[0]//int(30*k)+2),max(2,int(sh[1]/(2.2*k))+2))).astype(np.float32),(sh[1],sh[0]),interpolation=cv2.INTER_CUBIC);lowd=np.linspace(0,1,sh[0])[:,None]
        gm=np.clip((st-.55)*2.2,0,1)*.45*mat.dirt+.38*mat.dirt*lowd**2;col=col*(1-gm[...,None])+np.array([.016,.013,.009])*gm[...,None]*1.2;gl*=1-gm
        if mat.rust: r=np.clip((n1*.55+n2*.45-(.62-.3*mat.rust))*9,0,1)*(.6+.8*n2);col=col*(1-r[...,None])+mat.rc*r[...,None]*(.5+n2[...,None]);gl*=1-.7*r
        if mat.wear:
            w=np.clip((wearw*k*(.25+1.5*n2*n1*1.6)*mat.wear*1.7-d)/(.5*k),0,1)*(n2>.36);chips=np.clip((n2-.74+.05*mat.wear)*16,0,1)*np.clip(1.3-d/(22*k),0,1)*mat.wear;w=np.clip(w+chips,0,1)[...,None];col=col*(1-w)+mat.wc*w;gl=gl+.35*w[...,0]
        if mat.scr and mat.wear:
            t=np.zeros(sh,np.uint8)
            for _ in range(int(mat.scr*sh[0]*sh[1]/(k*k)/900)):
                a=rng.uniform(0,3.1416);l=rng.uniform(3,16)*k;x,y=rng.uniform(0,sh[1]),rng.uniform(0,sh[0]);cv2.line(t,(int(x),int(y)),(int(x+np.cos(a)*l),int(y+np.sin(a)*l)),int(rng.uniform(40,130)),max(1,int(.4*k)),cv2.LINE_AA)
            t=(t/255*.7)[...,None];col=col*(1-t)+mat.wc*t
        edge=np.clip(d/(1.3*k),0,1);col*=(.45+.55*edge)[...,None]
        if shadow:
            r=int(26*k);X0,Y0,X1,Y1=max(0,x0-r),max(0,y0-r),min(s.W,x1+r),min(s.H,y1+r);f=np.zeros((Y1-Y0,X1-X0),np.float32);f[y0-Y0:y1-Y0,x0-X0:x1-X0]=mask
            q=cv2.GaussianBlur(f,(0,0),2.2*k);g=cv2.GaussianBlur(np.roll(np.roll(f,int(5*k),0),int(3*k),1),(0,0),6*k);s.occ[Y0:Y1,X0:X1]*=(1-.5*shadow*q)*(1-.55*shadow*g)
        A=mask[...,None];s.alb[sl]=s.alb[sl]*(1-A)+col*A;s.N[sl]=s.N[sl]*(1-A)+N*A;s.occ[sl]=s.occ[sl]*(1-mask)+mask;s.gl[sl]=s.gl[sl]*(1-mask)+gl*mask;s.sh[sl]=s.sh[sl]*(1-mask)+mat.sharp*mask;s.a[sl]=np.maximum(s.a[sl],mask);s.em[sl]*=1-A
    # a plate. bev: how wide its rounded edge is. dome: how far the middle swells. cyl: curves across like something round a limb
    def plate(s,p,mat,bev=5,h=1,dome=0,cyl=0,r=2,m=0,shadow=1,folds=0,fdir=0,fs=16,rag=0,wearw=2.2):
        if m: s.plate([(-x,y) for x,y in p],mat,bev,h,dome,cyl,r,0,shadow,folds,fdir,fs,rag,wearw)
        q=smooth(p,r)
        if rag:
            rng=s.rng();c=np.vstack([q,q[:1]]);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))];t=np.arange(0,L[-1],2.2);q=np.stack([np.interp(t,L,c[:,i]) for i in(0,1)],1);y0,y1=q[:,1].min(),q[:,1].max();g=np.clip((q[:,1]-(y0+(y1-y0)*.72))/((y1-y0)*.28),0,1);z=rng.random(len(q));z=np.where(z>.6,z*1.6,z*.4);q[:,1]-=rag*g*z*1.2;q[:,0]+=(rng.random(len(q))-.5)*rag*.25*g
        q=s.px(q);b=s.box(q,3)
        if not b: return
        x0,y0,x1,y1=b;f=np.zeros((y1-y0,x1-x0),np.uint8);cv2.fillPoly(f,[np.round((q-[x0,y0])*16).astype(np.int32)],255,cv2.LINE_AA,4);mask=f.astype(np.float32)/255
        g=np.pad((f>127).astype(np.uint8),1);
        # an edge cut off by the picture is not an edge
        if y1>=s.H: g[-1]=g[-2]
        if y0<=0: g[0]=g[1]
        if x0<=0: g[:,0]=g[:,1]
        if x1>=s.W: g[:,-1]=g[:,-2]
        d=cv2.distanceTransform(g,cv2.DIST_L2,5)[1:-1,1:-1];k=s.k;R=bev*k;u=np.clip(d/R,0,1);H=R*.75*h*np.sqrt(np.clip(1-(1-u)**2,0,1))
        full=smooth(p,r);
        yy=np.arange(y0,y1)/k+s.win[1];xx=np.arange(x0,x1)/k+s.win[0]
        if cyl or dome:
            c=np.vstack([full,full[:1]]);lo=np.full(len(yy),np.inf);hi=np.full(len(yy),-np.inf)
            for (ax,ay),(bx,by) in zip(c[:-1],c[1:]):
                if ay==by: continue
                t=(yy-ay)/(by-ay);i=(t>=0)&(t<=1);x=ax+(bx-ax)*t[i];lo[i]=np.minimum(lo[i],x);hi[i]=np.maximum(hi[i],x)
            ok=np.isfinite(lo);lo[~ok]=full[:,0].min();hi[~ok]=full[:,0].max();cx=(lo+hi)/2;hw=np.maximum((hi-lo)/2,2);sg=max(1,4*k)
            cx=cv2.GaussianBlur(cx[:,None],(1,0) if 0 else (1,int(sg)*2+1),sg)[:,0];hw=cv2.GaussianBlur(hw[:,None],(1,int(sg)*2+1),sg)[:,0];U=(xx[None]-cx[:,None])/hw[:,None]
            if cyl: H=H+cyl*hw[:,None]*k*np.sqrt(np.clip(1-(U*.93)**2,.02,1))
            if dome:
                a,c2=full[:,1].min(),full[:,1].max();V=((yy-(a+c2)/2)/max(2,(c2-a)/2))[:,None];H=H+dome*min(hw.max(),(c2-a)/2)*k*np.sqrt(np.clip(1-.86*np.clip(U*U+V*V,0,1.16),.01,1))
        if folds:
            # cloth: soft rounded folds that run the length of it, some dying out, some deep, with small creases across
            rng=s.rng();ca,sa=np.cos(fdir),np.sin(fdir);X,Y=np.meshgrid(xx,yy);h_=H.shape
            def soft(cx,cy): n=np.random.default_rng(int(rng.integers(1e9))).random((int(h_[0]/(cy*k))+4,int(h_[1]/(cx*k))+4)).astype(np.float32);return cv2.resize(n,(int(n.shape[1]*cx*k)+1,int(n.shape[0]*cy*k)+1),interpolation=cv2.INTER_CUBIC)[:h_[0],:h_[1]]
            al=abs(ca)>.6;w=(soft(*((70,150) if al else (150,70)))-.5)*fs*1.5;a=(X*ca+Y*sa+w)/fs*3.1416;amp=np.clip(soft(*((fs*1.6,120) if al else (120,fs*1.6)))*1.7-.25,.08,1.3)
            f1=(.5+.5*np.sin(a*1.0+rng.random()*6))**1.6;f2=(.5+.5*np.sin(a*1.73+2))**2.2;H=H+folds*k*1.7*amp*(f1+.4*f2)+folds*k*.28*soft(18,14)
        s.lay(b,mask,H,mat,d,shadow,wearw=wearw);return b
    # a tube, a limb or a hose. rad: one number or one for each point. rib: how far apart the ribs are
    def tube(s,p,rad,mat,rib=0,ribh=.16,m=0,shadow=1,flat=1,sm=1,coil=0):
        if m: s.tube([(-x,y) for x,y in p],rad,mat,rib,ribh,0,shadow,flat,sm,coil)
        c=curve(p,40) if sm else np.vstack([np.linspace(p[i],p[i+1],30) for i in range(len(p)-1)]);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))];n=max(8,int(L[-1]*s.k/2));t=np.linspace(0,L[-1],n);c=np.stack([np.interp(t,L,c[:,i]) for i in(0,1)],1)
        rs=np.full(n,float(rad)) if np.isscalar(rad) else np.interp(t/L[-1],np.linspace(0,1,len(rad)),rad);q=s.px(c);b=s.box(q,rs.max()*s.k*1.2+2)
        if not b: return
        x0,y0,x1,y1=b;yy,xx=np.mgrid[y0:y1,x0:x1];d,i=cKDTree(q).query(np.stack([xx.ravel(),yy.ravel()],1),distance_upper_bound=rs.max()*s.k*1.25+2);i=np.minimum(i,n-1);d=np.where(np.isfinite(d),d,1e6).reshape(xx.shape);i=i.reshape(xx.shape);R=rs[i]*s.k
        if rib: ph=t[i]/rib*6.2832;w=np.cos(ph) if not coil else np.sign(np.cos(ph))*np.abs(np.cos(ph))**.5;R=R*(1+ribh*.5*w)
        e=R-d;mask=np.clip(e+.5,0,1).astype(np.float32);H=np.sqrt(np.clip(R*R-d*d,0,None))*flat
        if rib: H=H+ribh*rs[i]*s.k*.55*w
        s.lay(b,mask,H.astype(np.float32),mat,np.clip(e,0,None).astype(np.float32),shadow)
    def disc(s,x,y,r,mat,bev=None,dome=0,m=0,h=1,shadow=.7,ry=None):
        a=np.linspace(0,6.2832,28,endpoint=False);s.plate([(x+np.cos(t)*r,y+np.sin(t)*(ry or r)) for t in a],mat,bev or r*.4,h,dome,0,0,m,shadow)
    def ring(s,x,y,r,w,mat,m=0):
        t=np.linspace(0,6.2832,22);s.tube([(x+np.cos(a)*(r-w/2),y+np.sin(a)*(r-w/2)) for a in t],w/2,mat,m=m,shadow=.6)
    def bolt(s,pts,mat,r=2.2,m=0):
        for x,y in pts: s.disc(x,y,r,mat,r*.9,0,m,1,.5)
    def rect(s,x,y,w,h,mat,a=0,bev=3,r=1,m=0,**o):
        c,q=np.cos(a),np.sin(a);s.plate([(x+u*w/2*c-v*h/2*q,y+u*w/2*q+v*h/2*c) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))],mat,bev,r=r,m=m,**o)
    def strap(s,p,w,mat,m=0,bev=1.6,shadow=.8):
        if m: s.strap([(-x,y) for x,y in p],w,mat,0,bev,shadow)
        c=curve(p,14);t=np.gradient(c,axis=0);t/=np.linalg.norm(t,axis=1,keepdims=True)+1e-9;n=np.stack([-t[:,1],t[:,0]],1)*w/2;s.plate(np.vstack([c+n,(c-n)[::-1]]).tolist(),mat,bev,r=0,shadow=shadow)
    # a cut line in whatever is already there
    def cut(s,p,w=1.1,m=0,deep=.85,sm=1):
        if m: s.cut([(-x,y) for x,y in p],w,0,deep,sm)
        q=s.px(curve(p,16) if sm else p);b=s.box(q,8*s.k)
        if not b: return
        x0,y0,x1,y1=b;sl=np.s_[y0:y1,x0:x1];f=np.zeros((y1-y0,x1-x0),np.uint8);cv2.polylines(f,[np.round((q-[x0,y0])*16).astype(np.int32)],False,255,max(1,int(round(w*s.k))),cv2.LINE_AA,4);g=cv2.GaussianBlur(f.astype(np.float32)/255,(0,0),max(.6,.35*s.k))*(s.a[sl]>.5)
        gy,gx=np.gradient(g*w*s.k*1.3);N=s.N[sl];N[...,0]+=gx;N[...,1]+=gy;s.N[sl]=N/np.linalg.norm(N,axis=-1,keepdims=True);s.occ[sl]*=1-deep*np.clip(g*1.2,0,1);s.gl[sl]*=1-g
    def slot(s,x,y,w,h,a=0,m=0):
        if h>w: w,h,a=h,w,a+1.5708
        c,q=np.cos(a),np.sin(a);s.cut([(x-c*w/2,y-q*w/2),(x+c*w/2,y+q*w/2)],h,m,.96,0)
    def text(s,t,x,y,size,col,a=0,font=B,wear=.4):
        f=ImageFont.truetype(font,max(4,int(size*s.k)));l,tp,r,bt=f.getbbox(t);i=Image.new('L',(r-l+8,bt-tp+8));ImageDraw.Draw(i).text((4-l,4-tp),t,fill=255,font=f);i=i.rotate(-np.degrees(a),expand=1,resample=Image.BICUBIC);g=np.asarray(i).astype(np.float32)/255;cx,cy=s.px((x,y));x0,y0=int(cx-g.shape[1]/2),int(cy-g.shape[0]/2);s.stamp(g,x0,y0,col,wear)
    def stamp(s,g,x0,y0,col,wear):
        X0,Y0,X1,Y1=max(0,x0),max(0,y0),min(s.W,x0+g.shape[1]),min(s.H,y0+g.shape[0])
        if X1<=X0 or Y1<=Y0: return
        n=noise(g.shape,4*s.k,s.rng(),3);g=g*np.clip(1.25-wear*2.4*np.clip(n-.4,0,1)*3,0,1);g=g[Y0-y0:Y1-y0,X0-x0:X1-x0];sl=np.s_[Y0:Y1,X0:X1];g=(g*(s.a[sl]>.5)*.92)[...,None];s.alb[sl]=s.alb[sl]*(1-g)+hexc(col)*g
    def paint(s,p,col,wear=.4,r=0,m=0):
        if m: s.paint([(-x,y) for x,y in p],col,wear,r)
        q=s.px(smooth(p,r));x0,y0=np.floor(q.min(0)).astype(int);x1,y1=np.ceil(q.max(0)).astype(int)+1
        if x1-x0>2 and y1-y0>2: f=np.zeros((y1-y0,x1-x0),np.uint8);cv2.fillPoly(f,[np.round((q-[x0,y0])*16).astype(np.int32)],255,cv2.LINE_AA,4);s.stamp(f.astype(np.float32)/255,x0,y0,col,wear)
    def glow(s,p,col,power=2.2,r=1,m=0):
        if m: s.glow([(-x,y) for x,y in p],col,power,r)
        q=s.px(smooth(p,r));b=s.box(q,2)
        if not b: return
        x0,y0,x1,y1=b;f=np.zeros((y1-y0,x1-x0),np.uint8);cv2.fillPoly(f,[np.round((q-[x0,y0])*16).astype(np.int32)],255,cv2.LINE_AA,4);g=(f.astype(np.float32)/255);d=cv2.distanceTransform((f>127).astype(np.uint8),cv2.DIST_L2,3);d=d/(d.max()+1e-6);sl=np.s_[y0:y1,x0:x1];A=g[...,None];s.em[sl]=s.em[sl]*(1-A)+(hexc(col)*power*(.45+.75*d[...,None]))*A;s.alb[sl]*=1-A*.9
    def lamp(s,x,y,r,col,power=2.2,m=0): a=np.linspace(0,6.2832,20,endpoint=False);s.glow([(x+np.cos(t)*r,y+np.sin(t)*r) for t in a],col,power,0,m)
    # a lens in a rim: dark glass with a curved shine
    def lens(s,x,y,r,rim,m=0,col='#0b0d0e',lit=None,power=1.6):
        if m: s.lens(-x,y,r,rim,0,col,lit,power)
        s.disc(x,y,r,rim,r*.3);s.disc(x,y,r*.72,Mat(col,1.1,60,0,dirt=.2,grain=.02,scr=0),r*.7,.35,shadow=.9)
        if lit: s.lamp(x,y,r*.42,lit,power)
    def done(s,floor=945):
        k=s.k;N=s.N;yy=np.linspace(s.win[1],s.win[3],s.H)[:,None];xx=np.linspace(s.win[0],s.win[2],s.W)[None]
        def L(v): v=np.array(v,float);return v/np.linalg.norm(v)
        key=L((-.52,-.62,.6));rim=L((.93,-.3,.12));fil=L((.35,.1,.9));V=np.array([0,0,1.])
        kd=np.clip(N@key,0,1);rd=np.clip(N@rim,0,1);fd=np.clip(N@fil,0,1);oc=s.occ**1.15;up=.5-.5*N[...,1]
        fall=np.clip(1.15-.62*np.clip((yy-230)/650,0,1),.35,1.2)
        lit=(kd*1.75*oc*fall)[...,None]*np.array([1.05,1,.9])+(rd**1.4*1.0*(.4+.6*oc))[...,None]*np.array([.62,.78,.9])+((.11+.17*up+.13*fd)*oc)[...,None]*np.array([.85,.95,1])
        col=s.alb*lit
        for l,c,p in((key,(1.05,1,.9),1.5*fall),(rim,(.6,.78,.95),.9),(L((-.1,-.95,.35)),(.8,.9,1),.5)):
            h=L(np.array(l)+V);sp=np.clip(N@h,0,1)**(s.sh);col+=(sp*s.gl*p*oc)[...,None]*np.array(c)*(.35+.65*np.clip(s.alb/(s.alb.max(-1,keepdims=True)+1e-4),0,1))*.75
        # behind him: dirty grey green, lighter low on the left, and a floor
        bg=np.array([.030,.034,.031])[None,None]*(1+1.7*np.exp(-(((xx+60)/230)**2+((yy-330)/360)**2)))[...,None];rng=np.random.default_rng(5);bg=bg*(.75+.5*noise((s.H,s.W),90*k,rng,4))[...,None]
        fl=np.clip((yy-floor+34)/50,0,1);bg=bg*(1-fl[...,None]*.25)+fl[...,None]*np.array([.030,.027,.021])*(.6+.9*noise((s.H,s.W),14*k,rng,4))[...,None]
        sd=np.exp(-(((xx-25)/170)**2+((yy-floor-2)/17)**2));bg*=(1-.86*sd)[...,None]
        A=s.a[...,None];img=bg*(1-A)+col*A+s.em
        e=s.em
        for g,w in((3,.55),(11,.45),(34,.3)): img=img+cv2.GaussianBlur(e,(0,0),g*k)*w
        img=img[:s.H//s.ss*s.ss,:s.W//s.ss*s.ss];img=cv2.resize(img.astype(np.float32),(s.W//s.ss,s.H//s.ss),interpolation=cv2.INTER_AREA)
        g_=(img@np.array([.3,.55,.15]))[...,None];img=(img*.72+g_*.28)*1.12;img=img*(2.51*img+.03)/(img*(2.43*img+.59)+.14);img=np.clip(img,0,1)**(1/2.2);g=np.random.default_rng(3).normal(0,.012,img.shape[:2]);img=np.clip(img+g[...,None],0,1);return Image.fromarray((img*255).astype(np.uint8))
