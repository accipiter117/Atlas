#!/usr/bin/env python3
"""Pictures of things he can pick up, off the workshop's own bench.  python3 dimfall/dev/goods.py "Kettle,Toaster" [cols] [low]   or a shelf name, such as "Medicine".
Builds the workshop first. Picture in /tmp/dimfall/goods.jpg. Also prints the triangles and materials of each, and its size in centimetres."""
import sys, os, subprocess, time, base64, io, json
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.abspath(__file__)); out = '/tmp/goodsws'; r = subprocess.run([sys.executable, here + '/workshop/build.py', out], capture_output=True, text=True); assert r.returncode == 0, r.stderr
want = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 5; low = len(sys.argv) > 3
s = subprocess.Popen([sys.executable, '-m', 'http.server', '8377', '--directory', out], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.7)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type in ('error', 'warning') and 'GL' not in m.text and 'net::' not in m.text else None)
        pg.route('**/fonts.g*/**', lambda r: r.abort()); pg.goto('http://localhost:8377/index.html'); pg.wait_for_function("window.STAGE||typeof STAGE!=='undefined'", timeout=60000); pg.wait_for_timeout(2500)
        names = pg.evaluate("w=>{const L=SHELF.L.filter(e=>e.cat==='Items'&&e.group===w||e.cat==='Gun parts'&&e.group===w);return L.length?L.map(e=>e.name):w.split(',')}", want)
        R = pg.evaluate("""([names,low])=>{const T=THREE,R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(420,330,false);R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.35;R.setClearColor(0x22262a);const sc=new T.Scene(),cm=new T.PerspectiveCamera(24,420/330,.01,60),k=new T.DirectionalLight(0xfff0d8,2),f=new T.DirectionalLight(0x9fb4c8,.7);k.position.set(-2,4,3);f.position.set(3,1,-2);sc.add(new T.HemisphereLight(0xc2ccc4,0x4a4234,.9),k,f);
        return names.map(n=>{try{const g=(SHELF.L.find(e=>e.name===n&&e.thing)||{thing:()=>itemModel(n,STAGE.mat)}).thing();sc.add(g);g.updateMatrixWorld(true);const b=new T.Box3().setFromObject(g),c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3()),r=s.length()/2;let t=0,m=0;g.traverse(o=>{if(o.isMesh){m++;t+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3}});const d=new T.Vector3(.5,low?.38:.72,.9).normalize();cm.position.copy(c).addScaledVector(d,r/Math.sin(.19));cm.lookAt(c);R.render(sc,cm);const u=R.domElement.toDataURL('image/jpeg',.92);sc.remove(g);return [n,Math.round(t),m,[s.x,s.y,s.z].map(v=>+(v*100).toFixed(1)),b.min.y.toFixed(3),u]}catch(e){return [n,'ERR '+e.message+' '+(e.stack||'').split('\\n')[1]]}})}""", [names, low])
        b.close()
    W, H = 420, 330; rows = -(-len(R) // cols); im = Image.new('RGB', (W * cols, H * rows)); d = ImageDraw.Draw(im)
    for i, q in enumerate(R):
        print(*q[:5]); x, y = i % cols * W, i // cols * H
        if len(q) > 5: im.paste(Image.open(io.BytesIO(base64.b64decode(q[5].split(',')[1]))), (x, y))
        d.text((x + 6, y + 5), q[0], fill='white')
    os.makedirs('/tmp/dimfall', exist_ok=True); im.save('/tmp/dimfall/goods.jpg', quality=90); print('errors', errs[:8])
finally: s.kill()
