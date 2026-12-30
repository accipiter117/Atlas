import sys,time,importlib
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
HEADW=(-120,8,120,238)
def one(a):
    mod,name,kind=a;m=importlib.import_module(mod);import relief
    f=relief.Fig(scale=1.12,seed=hash(name)%1 if 0 else 1) if kind=='full' else relief.Fig(win=getattr(m,'HEADS',{}).get(name,HEADW),scale=3.1,ss=1.6 if 0 else 2,seed=1)
    getattr(m,name)(f);i=f.done();i.save(f'out/{name}_{kind}.png');return name,i.size
if __name__=='__main__':
    import os;os.makedirs('out',exist_ok=True);jobs=[(a.split('.')[0],a.split('.')[1],k) for a in sys.argv[1:] for k in('full','head')];t=time.time()
    with ProcessPoolExecutor(2) as p:
        for r in p.map(one,jobs): print(r)
    print(round(time.time()-t),'s');ims=[]
    for a in sys.argv[1:]:
        n=a.split('.')[1];F=Image.open(f'out/{n}_full.png');h=Image.open(f'out/{n}_head.png');h=h.resize((int(h.width*F.height/h.height),F.height));c=Image.new('RGB',(F.width+h.width,F.height));c.paste(F,(0,0));c.paste(h,(F.width,0));ims.append(c)
    W=sum(i.width for i in ims);S=Image.new('RGB',(W,ims[0].height));x=0
    for i in ims: S.paste(i,(x,0));x+=i.width
    S.save('sheet.png')
