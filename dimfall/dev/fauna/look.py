#!/usr/bin/env python3
"""A quick look at one sculpture, standing still, from several sides.  python3 dev/fauna/look.py stalk [far] [close x,y,z,dist]"""
import sys, os, json, base64, io, subprocess, time, numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import kit, all as ALL
from playwright.sync_api import sync_playwright
def show(name, far=False, views=None, out='/tmp/dimfall/sculpt.jpg', S=620):
    t = time.time(); m = kit.finish(ALL.BEASTS[name](), far); print(name, 'triangles', len(m['f']), 'corners', len(m['v']), 'skin', m['img'].shape[0], f'{time.time()-t:.0f}s')
    d = '/tmp/sculpt'; os.makedirs(d, exist_ok=True); Image.fromarray(m['img']).save(d + '/skin.png'); Image.fromarray(m['img']).save(f'/tmp/dimfall/skin_{name}.png'); g3 = open(here + '/../../vendor/three.min.js').read(); open(d + '/three.js', 'w').write(g3)
    lo, hi = m['v'].min(0), m['v'].max(0); c = (lo + hi) / 2; r = np.linalg.norm(hi - lo) / 2; views = views or [(150, 12, 1), (205, 8, 1), (90, 6, 1), (30, 18, 1), (180, 4, .9), (135, 55, 1)]
    open(d + '/index.html', 'w').write('<body style="margin:0"><script src="three.js"></script><script>const D=' + json.dumps(dict(p=np.round(m['v'], 5).ravel().tolist(), n=np.round(m['n'], 3).ravel().tolist(), u=np.round(m['uv'], 5).ravel().tolist(), f=m['f'].ravel().tolist(), c=c.tolist(), r=r, views=views, S=S)) + ''';
const T=THREE,R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(D.S,D.S);document.body.append(R.domElement);R.outputEncoding=T.sRGBEncoding;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.25;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;const sc=new T.Scene();sc.background=new T.Color(0x16181b);sc.add(new T.HemisphereLight(0x9fb0c0,0x3a2e26,.75));
const k=new T.DirectionalLight(0xffe6c8,2.1);k.castShadow=true;k.shadow.mapSize.set(2048,2048);k.shadow.normalBias=.01;k.shadow.bias=-.0005;const q=D.r*1.3;Object.assign(k.shadow.camera,{left:-q,right:q,top:q,bottom:-q,near:.01,far:q*8});sc.add(k,k.target);const b=new T.DirectionalLight(0x86a8d8,.9);sc.add(b,b.target);
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(D.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(D.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(D.u,2));g.setIndex(D.f);window.go=new Promise(ok=>new T.TextureLoader().load('skin.png',t=>{t.encoding=T.sRGBEncoding;t.flipY=false;t.anisotropy=4;const m=new T.Mesh(g,new T.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:.0035,roughness:.62,side:T.DoubleSide}));m.castShadow=m.receiveShadow=true;sc.add(m);ok(1)}));
const C=new T.PerspectiveCamera(32,1,.01,50);window.shot=i=>{const [yaw,pit,z=1,cx,cy,cz]=D.views[i],a=yaw*Math.PI/180,e=pit*Math.PI/180,o=cx===undefined?new T.Vector3(...D.c):new T.Vector3(cx,cy,cz),d=D.r*z*(cx===undefined?3.6:1),v=new T.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e));C.position.copy(o).addScaledVector(v,d);C.lookAt(o);const s=new T.Vector3(Math.cos(a),0,-Math.sin(a));k.target.position.copy(o);k.position.copy(o).addScaledVector(v,D.r*2).addScaledVector(s,-D.r*2).add(new T.Vector3(0,D.r*2.6,0));b.target.position.copy(o);b.position.copy(o).addScaledVector(v,-D.r*2).addScaledVector(s,D.r*2).add(new T.Vector3(0,D.r*1.5,0));R.render(sc,C);return R.domElement.toDataURL('image/jpeg',.92)};</script>''')
    s = subprocess.Popen([sys.executable, '-m', 'http.server', '8391', '--directory', d], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(.6)
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = b.new_page(); g.goto('http://localhost:8391/index.html'); g.evaluate('go'); I = [Image.open(io.BytesIO(base64.b64decode(g.evaluate(f'shot({i})').split(',')[1]))) for i in range(len(views))]; b.close()
    finally: s.kill()
    o = Image.new('RGB', (S * 3, S * (-(-len(I) // 3)))); [o.paste(im, (i % 3 * S, i // 3 * S)) for i, im in enumerate(I)]; o.save(out, quality=90)
if __name__ == '__main__':
    V = [tuple(float(q) for q in a.split(',')) for a in sys.argv[2:] if ',' in a]; show(sys.argv[1], 'far' in sys.argv, V or None)
