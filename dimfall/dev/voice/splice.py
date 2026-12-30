"""see-men-3: his "something" is lost, so borrow the word from another line"""
import subprocess,numpy as np; from scipy.io import wavfile
def L(f): subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-ac','1','-ar','44100','/tmp/s.wav']); return wavfile.read('/tmp/s.wav')[1]/32768.
def cut(x,s,e,p,q): y=x[int(s*44100):int(e*44100)].copy(); n,m=int(p*44100),int(q*44100); y[:n]*=np.linspace(0,1,n); y[-m:]*=np.linspace(1,0,m)**1.5; return y
Z=lambda s:np.zeros(int(s*44100)); lev=lambda y:np.sqrt((y[np.abs(y)>.02]**2).mean())
B=L('clips/9/see-men-3.before.mp3'); head=cut(B,0,2.36,.005,.05); tail=cut(B,4.235,4.99,.008,.12); ref=lev(cut(B,1.6,2.36,.005,.005))
for n,f,s,e,q in (('a','clips/3/out-hauler-1.mp3',3.895,4.325,.05),('b','clips/8/loot-good-1.mp3',.625,1.15,.06)):
    w=cut(L(f),s,e,.02,q); w*=ref/lev(w)*.95; y=np.concatenate([head,Z(.03),w,Z(.75),tail,Z(.15)]); wavfile.write('/tmp/o.wav',44100,np.clip(y,-1,1).astype(np.float32)); subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/o.wav','-q:a','5',f'out/men3-{n}.mp3']); print(n,round(len(y)/44100,2),'peak',round(abs(y).max(),2))
