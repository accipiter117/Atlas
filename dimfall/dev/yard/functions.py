# Tries every function in the yard and takes pictures (yard copy in /home/claude/yard, sheet at /tmp/fn.jpg)
import subprocess,time
from playwright.sync_api import sync_playwright
from PIL import Image; import io
s=subprocess.Popen(["python3","-m","http.server","8143","--directory","/home/claude/yard"],stdout=-3,stderr=-3); time.sleep(1); P=[]
RUN="""([keys,held,n,dt])=>{for(const k of keys)YARD.keys[k]=1;for(const k of held)YARD.held[k]=1;YARD.dry=true;let top=0;for(let i=0;i<n;i++){YARD.frame(dt||.02,i*.02);top=Math.max(top,Math.abs(YARD.st.v))}YARD.dry=false;YARD.frame(.02,n*.02);for(const k of keys)YARD.keys[k]=0;for(const k of held)YARD.held[k]=0;const s=YARD.st;return [+s.x.toFixed(1),+s.z.toFixed(1),'v'+s.v.toFixed(1),'top'+top.toFixed(1),'h'+(s.h||0).toFixed(2),'hp'+s.hp,s.out?'OUT':'on',document.getElementById('say').textContent]}"""
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); g=b.new_page(viewport={"width":900,"height":600}); g.on("pageerror",lambda e:print("ERR",str(e)[:300])); g.route("**/fonts.g*/**",lambda r:r.abort())
    g.goto("http://localhost:8143/"); g.wait_for_function("window.YARD",timeout=60000); g.evaluate("YARD.go()"); g.wait_for_timeout(1500)
    def go(n,keys=[],held=[],k=50,shot=1):
        print(n,g.evaluate(RUN,[keys,held,k,.02]))
        if shot: P.append((n,g.screenshot()))
    def start(v,x=0,z=0,yaw=0,load=0): g.evaluate(f"YARD.pick('{v}');YARD.set({load});YARD.ride(true);Object.assign(YARD.st,{{x:{x},z:{z},yaw:{yaw}}});if(YARD.O.walk)YARD.O.stand(YARD.st,{{floor:()=>0}});0")
    start('line4',-10,-18); go('l4 over wall',['KeyW'],[],110); go('l4 wall later',['KeyW'],[],60,0)
    start('line4',6,-15); go('l4 sign, rest height',['KeyW'],[],150); start('line4',6,-15); go('down',[],['down'],80,0); go('l4 sign, ducked',['KeyW'],[],180)
    start('line4',0,-34); go('up',[],['up'],80,0); go('l4 wading',['KeyW'],[],190)
    start('line4',0,0); g.evaluate("Object.assign(YARD.guards[0].g.position,{x:.25,z:-1.6});YARD.act('stamp')"); go('stamp',[],[],24); go('stamp2',[],[],30)
    start('line4',3,5); g.evaluate("YARD.act('winch')"); go('winch',[],[],95); go('winch2',[],[],160); 
    start('line2',0,0); go('l2 boost',['KeyW'],['boost'],60); start('line2',1.5,-24); go('l2 into wall?',['KeyW'],['boost'],100)
    start('line2',-20,10,0); go('l2 into container',['KeyW'],['boost'],160); go('after',[],[],150); g.evaluate("YARD.act('off')"); go('back on',[],[],5,0)
    start('wheel',-5,0); go('wheel planks',['KeyW'],[],130); start('wheel',-13,10); go('wheel thrown',['KeyW'],['boost'],150); go('lying',[],[],50)
    start('wheel',-8,-14); g.evaluate("YARD.guards[0].g.position.set(-8,0,-24)"); 
    start('wheel',0,20); g.evaluate("YARD.guards[0].g.position.set(0,0,6)"); go('run over',['KeyW'],[],150); g.evaluate("YARD.act('off')"); go('bail',[],[],30)
    for v in ['wheel','line4','line2']: start(v,-2,3,.0,3); g.evaluate("YARD.act('view')"); go('fp '+v,['KeyW'],[],60)
    for v in ['bike','hover','speeder']: start(v); go(v,['KeyW'],[],60,0)
    b.close()
s.kill(); W,H=600,400; sh=Image.new('RGB',(4*W,-(-len(P)//4)*H))
from PIL import ImageDraw
for i,(n,d) in enumerate(P):
    im=Image.open(io.BytesIO(d)).convert('RGB').resize((W,H)); ImageDraw.Draw(im).text((6,380),n,fill='white'); sh.paste(im,(i%4*W,i//4*H))
sh.save('/tmp/fn.jpg',quality=87)
