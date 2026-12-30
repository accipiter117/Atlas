import subprocess,sys,time
from playwright.sync_api import sync_playwright
from PIL import Image; import io
s=subprocess.Popen(["python3","-m","http.server","8140","--directory","/home/claude/yard"],stdout=-3,stderr=-3); time.sleep(1); pics=[]; W,H=(390,664) if len(sys.argv)>1 else (1100,680)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); g=b.new_page(viewport={"width":W,"height":H}); g.on("pageerror",lambda e:print("ERR",str(e)[:400])); g.on("console",lambda m: m.type=='error' and 'fonts' not in m.text and print("CON",m.text[:300])); g.route("**/fonts.g*/**",lambda r:r.abort())
    g.goto("http://localhost:8140/"); g.wait_for_function("window.YARD",timeout=60000); g.evaluate("YARD.go()"); g.wait_for_timeout(1500)
    for k,l,t in [('bike',2,0),('hover',1,0),('speeder',5,0),('wheel',1,0),('stilts',8,0),('bike',12,1)]:
      g.evaluate(f"YARD.pick('{k}');YARD.set({l},{'true' if t else 'false'});YARD.orb.a=.85+1.571*({t});YARD.orb.held=1;for(let i=0;i<3;i++)YARD.frame(.03,1)"); g.wait_for_timeout(300); g.evaluate("YARD.frame(.03,1)"); pics.append(g.screenshot())
    for k,keys,n in [('bike',['KeyW','KeyA'],60),('stilts',['KeyW'],150),('speeder',['KeyW'],120)]:
      g.evaluate(f"YARD.pick('{k}');YARD.ride(true)"); r=g.evaluate("([k,n])=>{k.forEach(q=>YARD.keys[q]=1);YARD.dry=true;const L=[];for(let i=0;i<n;i++){if(i==n-1)YARD.dry=false;YARD.frame(.033,i*.033);if(i%15==0)L.push(YARD.st.v.toFixed(1))}k.forEach(q=>YARD.keys[q]=0);return [YARD.st.x,YARD.st.z,YARD.st.v,document.getElementById('say').textContent,L.join()]}",[keys,n]); print(k,r); pics.append(g.screenshot()); g.evaluate("YARD.ride(false)")
    b.close()
finally: s.kill()
sh=Image.new('RGB',(3*W,3*H))
for i,d in enumerate(pics): sh.paste(Image.open(io.BytesIO(d)).convert('RGB'),(i%3*W,i//3*H))
sh.save('/tmp/yard.jpg',quality=88)
