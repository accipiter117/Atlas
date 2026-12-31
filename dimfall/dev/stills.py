"""Take the pictures for the waiting screens:  python3 dimfall/dev/stills.py dimfall/dev/scenes/stills.json '[1280,720]' OUTDIR/
An out name ending in .jpg gives one sheet of all of them. Save the ones to keep as stills/<weather>-<n>.webp and count them in stills.js."""
import sys,io,json; import run as R
from playwright.sync_api import sync_playwright; from PIL import Image,ImageDraw
# sky, block, x, z, camera yaw, body turned from the camera by, pitch, torch
L=json.load(open(sys.argv[1])); size=json.loads(sys.argv[2]); out=sys.argv[3]
s=R.serve(R.GAME,8137); er=[]; ims=[]
SET=json.load(open(R.HERE+'/scenes/photo.json'))['setup'].replace("await G.go('zone');","")
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=R.ARGS); g=R.page(b,size,er); g.goto('http://localhost:8137/index.html'); g.wait_for_function('window.GAME',timeout=60000); g.evaluate('GAME.stop=true'); g.evaluate(R.HELP); sky=None
    for i,q in enumerate(L):
      if q['sky']!=sky:
        sky=q['sky']; g.evaluate("async(k)=>{const G=GAME,S=G.S;Own.sky=Own.sky||{};Own.sky.zone=k;await G.go('zone');HIM.cut();window.Own_=Own;G.Own=Own;"+(SET if i==0 else "S.mode='play';G.HU.rest=1e9;G.SKY.wait=1e9;S.hol=true;")+"for(const g of G.RD.all)if(g.plan)g.plan.gone=1;}",sky)
      r=g.evaluate("""q=>{const G=GAME,S=G.S;if(q.look)Object.assign(Own.look||lookOf(),q.look);for(const g of G.RD.all)if(g.plan)g.plan.gone=1;S.torch=!!q.torch;S.hol=q.hol!==0;Q(q.b,q.x,q.z,q.yaw,true,q.p||0);S.torch=!!q.torch;S.yaw=q.yaw+(q.turn||0);S.fade=1;G.dry=false;G.frame(.0001);const c=G.cam.position,m=S.pos;return [G.site.name,Math.hypot(c.x-m.x,c.z-m.z).toFixed(1)].join(' ')}""",q)
      ims.append((q,r,Image.open(io.BytesIO(g.screenshot())).convert('RGB')))
    b.close()
finally: s.kill()
print(er[:3])
if out.endswith('/'):
  for q,r,m in ims: m.point(lambda v:min(255,int(v*q.get('gain',1.5)))).save(out+q['n']+'.png')
else:
  W,H=size; c=4; A=Image.new('RGB',(c*W,-(-len(ims)//c)*H))
  for i,(q,r,m) in enumerate(ims): m=m.point(lambda v:min(255,int(v*1.6))); ImageDraw.Draw(m).text((8,8),f"{i} {q['sky']} {r}",fill='white'); A.paste(m,(i%c*W,i//c*H))
  A.save(out)
