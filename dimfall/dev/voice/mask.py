"""mask.py OUTDIR how id [id...] : render clips through maskvoice.js, matched in loudness to the plain ones"""
import sys,base64,json,os,subprocess; from playwright.sync_api import sync_playwright
import numpy as np; from scipy.io import wavfile
J={x['id']:x for x in json.load(open('/home/claude/atlas/dimfall/notes/narration.json'))}; D=sys.argv[1]; how=float(sys.argv[2]); ids=sys.argv[3:] or list(J); os.makedirs(D,exist_ok=True)
rms=lambda y:np.sqrt((y[np.convolve(np.abs(y),np.ones(2205)/2205,'same')>.01]**2).mean())
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_page(); g.add_script_tag(content=open('../../maskvoice.js').read())
    for i in ids:
        f=f"clips/{J[i]['take']}/{i}.mp3"; out=g.evaluate("""async([d,how])=>{const u=Uint8Array.from(atob(d),c=>c.charCodeAt(0)),t=new OfflineAudioContext(1,1,44100),x=await t.decodeAudioData(u.buffer),o=new OfflineAudioContext(1,x.length+4410,44100),s=o.createBufferSource();s.buffer=x;const m=maskVoice(o,how);s.connect(m.input);m.out.connect(o.destination);s.start();const r=(await o.startRendering()).getChannelData(0);const y=new Uint8Array(r.buffer);let z='';for(let i=0;i<y.length;i+=8192)z+=String.fromCharCode(...y.subarray(i,i+8192));return btoa(z)}""",[base64.b64encode(open(f,'rb').read()).decode(),how])
        y=np.frombuffer(base64.b64decode(out),np.float32); subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-ac','1','-ar','44100','/tmp/m0.wav']); z=wavfile.read('/tmp/m0.wav')[1]/32768.
        y=y*rms(z)/rms(y); y=np.tanh(y*1.0) if abs(y).max()>.98 else y; wavfile.write('/tmp/m.wav',44100,y.astype(np.float32)); subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/m.wav','-c:a','libmp3lame','-q:a','5',f'{D}/{i}.mp3'])
    b.close()
