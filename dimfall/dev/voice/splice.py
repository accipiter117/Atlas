import subprocess,numpy as np; from scipy.io import wavfile; from scipy.signal import welch,firwin2,fftconvolve
SR=48000; U="/mnt/user-data/uploads/"
def L(f): subprocess.run(['ffmpeg','-v','error','-y','-i',U+f,'-map','0:a:0','-ac','1','-ar',str(SR),'/tmp/s.wav']); return wavfile.read('/tmp/s.wav')[1]/32768.
P2,P1,T3=L('67ec71c4-Take_5_pt2.m4a'),L('90f06e7d-Take_5_pt1.m4a'),L('6eb49657-Take_3_pt1.m4a')
def cut(x,s,e,p,q): y=x[int(s*SR):int(e*SR)].copy(); n,m=max(1,int(p*SR)),max(1,int(q*SR)); y[:n]*=np.linspace(0,1,n); y[-m:]*=np.linspace(1,0,m)**1.3; return y
lev=lambda y:np.sqrt((y[np.convolve(np.abs(y),np.ones(960)/960,'same')>.02]**2).mean())
def ltas(y): f,P=welch(y,SR,nperseg=1024); k=np.ones(7)/7; return f,np.convolve(10*np.log10(P+1e-12),k,'same')
def match(y,src,dst):
    f,A=ltas(src); _,B=ltas(dst); g=np.clip((B-B[3:120].mean())-(A-A[3:120].mean()),-9,9); g[f>9000]=0; h=firwin2(1025,f/(SR/2),10**(g/20)); return fftconvolve(y,h,'same')
def pitch(y,r): wavfile.write('/tmp/p.wav',SR,y.astype(np.float32)); subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/p.wav','-af',f'rubberband=pitch={r}:formant=preserved:pitchq=quality','/tmp/q.wav']); z=wavfile.read('/tmp/q.wav')[1]; return z/32768. if z.dtype==np.int16 else z.astype(float)
Z=lambda s:np.zeros(int(s*SR))
def join(*ps,x=.012):
    o=ps[0]; n=int(x*SR)
    for p in ps[1:]: p=p.copy(); o=np.concatenate([o[:-n],o[-n:]+p[:n],p[n:]])
    return o
first=cut(P2,137.2,138.78,.01,.04); ref=np.concatenate([P2[int(137.25*SR):int(138.7*SR)],P2[int(140.86*SR):int(141.4*SR)]])
# the plain take, with the pause between the halves as in the tight cut
part=cut(P2,140.85,141.62,.01,.04); him=cut(P2,140.85,141.225,.01,.012); sod=cut(P2,144.73,145.36,.008,.12)
G=lev(cut(P2,140.86,141.4,.01,.01))
def out(n,*ps):
    y=np.concatenate(ps); y=y*.1/lev(y); wavfile.write('/tmp/o.wav',SR,np.clip(y,-.95,.95).astype(np.float32)); subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/o.wav','-af','highpass=f=60','-ar','44100','-c:a','libmp3lame','-q:a','5',f'out/st-{n}.mp3']); print(n,round(len(y)/SR,2))
mid=[first,Z(.16)]
out('1',*mid,him,Z(.62),sod,Z(.12))
def word(src,s,e,ctx,pr,g=.8):
    w=cut(src,s-.05,e+.02,.02,.05); w=match(w,cut(src,*ctx,.01,.01),ref); 
    if abs(pr-1)>.02: w=pitch(w,pr)
    return w*G*g/lev(w)
out('2',*mid,join(part,word(P2,35.06,35.39,(33.8,35.5),1.14)),Z(.62),sod,Z(.12))
out('3',*mid,join(part,word(P1,32.35,32.60,(31.8,33.2),1.0)),Z(.62),sod,Z(.12))
out('4',*mid,join(part,word(P2,43.23,43.47,(42.6,44.5),1.0)),Z(.62),sod,Z(.12))
some=cut(P2,142.885,143.09,.02,.012)*2.2
# his own "some", with only "-thing" borrowed ("two drums of something")
some=some*G*.85/lev(some); thing=word(T3,6.55,6.79,(5.4,7.6),1.0,.7)
out('5',*mid,join(part,join(some,thing,x=.03)),Z(.62),sod,Z(.12))
