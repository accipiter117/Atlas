#!/usr/bin/env python3
"""Pictures of a ship on the pad.  python3 ships/shot.py tug "a,p,d[,ty,tz][,day][,ramp][,power]" ...   a: turn in degrees (0 looks at its bow), p: height in degrees, d: distance"""
import sys, os, io, time, subprocess, base64
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
Y = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); W, H = [int(v) for v in os.environ.get('S', '960x560').split('x')]; C = int(os.environ.get('C', 2)); k = sys.argv[1]; V = sys.argv[2:]
JS = [f for f in ('three.min.js', 'shipart.js', 'shipkit.js', 'shipparts.js', 'diverstuff.js', 'shiprooms.js', 'diverin.js', 'worlds.js', 'campkit.js', 'yachtin.js', 'landerin.js', 'tugin.js', 'shiptug.js', 'shipdiver.js', 'shipyacht.js', 'shiplander.js', 'divercamp.js', 'signs.js', 'ships/shade.js', 'berth.js') if os.path.exists(Y + '/' + f)]
open(Y + '/_shot.html', 'w').write('<meta charset=utf-8><body style="margin:0;background:#000"><canvas id=c></canvas>' + ''.join(f'<script src="{f}"></script>' for f in JS) + f'''<script>const R=new THREE.WebGLRenderer({{canvas:document.getElementById('c'),antialias:false,preserveDrawingBuffer:true}});R.setPixelRatio(1);R.setSize({W},{H},false);c.width={W};c.height={H};R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;const B=makeBerth(R);B.size({W},{H},1);
window.go=async(k,s)=>{{const O=B.show(k);await B.ready();const q=s.split(','),n=q.filter(x=>!isNaN(+x)).map(Number),a=n[0]*Math.PI/180,p=n[1]*Math.PI/180,d=n[2],ty=n[3]===undefined?4.6:n[3],tz=n[4]||0,tx=n[5]||0;B.setMood(['day','orbit','camp','campnight'].find(m=>q.includes(m))||'night');if(O.d.life){{const m=B.mood;O.d.mode=m==='orbit'?'orbit':'camp';if(O.d.pose)O.d.pose(O,B,m==='orbit'?1:0,q.includes('in')?1:0);}}B.st.inside=q.includes('in')?1:0;B.st.rampW=B.st.ramp=q.includes('ramp')?1:0;B.st.powerW=B.st.power=q.includes('power')?1:0;B.st.lights=q.includes('dark')?0:1;B.cam.fov=q.includes('wide')?55:38;B.cam.updateProjectionMatrix();B.cam.position.set(tx+Math.sin(a)*Math.cos(p)*d,ty+Math.sin(p)*d,tz-Math.cos(a)*Math.cos(p)*d);B.cam.lookAt(tx,ty,tz);B.cam.position.y=Math.max(B.mood==='orbit'?-99:.3,B.cam.position.y);if(q.includes('at')){{B.cam.fov=64;B.cam.updateProjectionMatrix();B.cam.position.set(n[0],n[1],n[2]);B.cam.lookAt(n[3],n[4],n[5])}}R.shadowMap.needsUpdate=true;for(let i=0;i<60;i++)B.tick(.08,20+i*.08);R.info.autoReset=false;R.info.reset();const t=performance.now();B.draw();return [c.toDataURL('image/jpeg',.9),O.tris,O.verts,Math.round(O.ms),R.info.render.calls]}};</script>''')
s = subprocess.Popen([sys.executable, '-m', 'http.server', '8395', '--directory', Y], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6); I = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = b.new_page(viewport=dict(width=W, height=H)); g.on('pageerror', lambda e: print('ERROR', str(e)[:600])); g.on('console', lambda m: m.type in ('error', 'warning') and 'favicon' not in m.text and print(m.type, m.text[:900])); g.goto('http://localhost:8395/_shot.html'); g.wait_for_timeout(300)
        for v in V:
            r = g.evaluate('([k,s])=>go(k,s)', [k, v]); im = Image.open(io.BytesIO(base64.b64decode(r[0].split(',')[1]))).convert('RGB'); I.append(im)
            if v is V[0]: print('triangles', r[1], 'corners', r[2], 'built in', r[3], 'ms, calls', r[4])
        b.close()
finally: s.kill(); os.remove(Y + '/_shot.html')
c = min(C, len(I)); o = Image.new('RGB', (W * c, H * -(-len(I) // c))); [o.paste(m, (i % c * W, i // c * H)) for i, m in enumerate(I)]; o.save(os.environ.get('OUT', f'/tmp/dimfall/ship_{k}.jpg'), quality=92)
