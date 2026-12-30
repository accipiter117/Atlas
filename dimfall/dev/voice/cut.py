"""cut.py TAKE file : split a Suno Speech take into its lines, using the start times Suno stores in the file."""
import sys,re,json,subprocess,os
import numpy as np
from scipy.io import wavfile
take=int(sys.argv[1]); F=sys.argv[2]; SR=48000
J=sorted([x for x in json.load(open('/home/claude/atlas/dimfall/notes/narration.json')) if x['take']==take],key=lambda x:x['place'])
from cues import cues_of
st=cues_of(F,J)
subprocess.run(['ffmpeg','-v','error','-y','-i',F,'-map','0:a:0','-ac','1','-ar',str(SR),'/tmp/tk.wav'])
_,a=wavfile.read('/tmp/tk.wav'); a=a.astype(np.float32)/32768; H=480
e=20*np.log10(np.sqrt(np.convolve(a**2,np.ones(H)/H,'same')[::H]+1e-12)+1e-9)
vo=e>-42
# runs of voice, joined over gaps shorter than .12 s, specks dropped
R=[];on=None
for k,v in enumerate(np.append(vo,False)):
    if v and on is None: on=k
    if not v and on is not None: R.append([on,k]); on=None
M=[]
for r in R:
    if M and r[0]-M[-1][1]<12: M[-1][1]=r[1]
    else: M.append(r)
M=[r for r in M if r[1]-r[0]>=6]
G=[(M[k][1],M[k+1][0]) for k in range(len(M)-1)]
from align import align,words
# places where Suno's own times are wrong, found by hand: line id -> where it starts
# repairs asked for by Matthew's ear: louder or quieter stretches (from, to, dB), and pauses set by hand (where the sound stops, seconds)
GAIN={'any-home-2':[(206.9,207.3,13),(208.28,208.85,12)],'any-odd-2':[(83.49,83.95,9)],'see-walker-1':[(79.85,81.2,-22)],'see-men-3':[(142.86,143.06,4),(143.02,143.22,10),(143.3,144.68,-14),(144.72,145.3,3)]}
SPLIT={'any-home-2':[204.335],'out-choke-2':[184.612]}
PAUSE={'any-home-2':[(204.335,.6),(204.85,.8),(207.2,.75)],'out-choke-2':[(184.612,.8)],'out-trolley-3':[(180.7,.3),(182.8,.7),(198.35,.95)],'see-walker-1':[(73.0,.3),(72.95,.3)]}
DROP={'any-wake-2':(236,248.7),'any-quiet-3':(160.8,162.5)} # heavy breathing, no words
OV={'any-odd-3':89.4,'set-other-1':214.5,'in-night-1':209.6,'out-boat-2':187.05}
for k,x in enumerate(J): st[k]=OV.get(x['id'],st[k])
subprocess.run(['ffmpeg','-v','error','-y','-i',F,'-map','0:a:0','-ac','1','-ar','16000','/tmp/t16.wav']); _,a16=wavfile.read('/tmp/t16.wav'); END=len(a16)/16000
os.makedirs(f'clips/{take}',exist_ok=True); rep=[]; at=lambda f:int(f*H)
def ramp(y,p,q): 
    y=y.copy(); p=max(p,.008); q=max(q,.008); n=min(int(p*SR),len(y)//3); m=min(int(q*SR),len(y)//3); y[:n]*=np.linspace(0,1,n); y[-m:]*=np.linspace(1,0,m); return y
AL=[]; LOOSE=set()
for g0,g1,dB in (z for x in J for z in GAIN.get(x['id'],[])):
    i0,i1=int(g0*SR),int(g1*SR); e0=np.ones(i1-i0)*dB; n=int(.025*SR); e0[:n]*=np.linspace(0,1,n); e0[-n:]*=np.linspace(1,0,n); a[i0:i1]*=10**(e0/20)
for k,x in enumerate(J):
    W=words(x['text']); r=None; tries=[]
    for p0,p1 in ((-.3,-.06),(-.05,-.06),(-.05,-.4),(-.6,-.06),(-.15,-1.),(.05,-1.5),(-.3,.3),(-1.,-.06),(0,-2.2)):
        w0=max(0,st[k]+p0); w1=min(END,(st[k+1]+p1 if k+1<len(J) else END+min(0,p1))); r=align(a16[int(w0*16000):int(w1*16000)],x['text'])
        if r and len(r)==len(W):
            q=[(q,w0+b,w0+c) for q,b,c in r]; tries.append(q)
            if (k+1==len(J) or q[-1][2]<st[k+1]-.7) and abs(q[0][1]-st[k])<.5: break
    if not tries: # no word times: keep every sound between the marks, and treat every gap as a full stop
        lo,hi=st[k]-.2,(st[k+1]-.6 if k+1<len(J) else END); q=[(m0/100,m1/100) for m0,m1 in M if m0/100>=lo and m1/100<=hi+.05]; print('!!',x['id'],'did not line up, cut by sound alone'); n=len(W); AL.append([(w,q[0][0] if i==0 else (q[0][0]+(q[-1][0]-q[0][0])*i/n),q[-1][1] if i==n-1 else q[0][0]+(q[-1][0]-q[0][0])*(i+.5)/n) for i,w in enumerate(W)]); LOOSE.add(x['id']); continue
    AL.append(min(tries,key=lambda q:(abs(q[0][1]-st[k])>.5,q[-1][2])))
for k,x in enumerate(J):
    r=AL[k]
    if not r: continue
    # what follows each word: full stop, comma or nothing
    P=[]; 
    for tok in x['text'].split():
        n=len(words(tok)); P+=['']*(n-1)+(['.' if re.search(r'[.?!]$',tok) else ',' if tok.endswith(',') else ''] if n else [])
    if x['id'] in LOOSE: P=['.']*len(r)
    assert len(P)==len(r),(x['id'],len(P),len(r))
    lo=(AL[k-1][-1][2]+.05 if k and AL[k-1] else 0); hi=(AL[k+1][0][1]-.05 if k+1<len(J) and AL[k+1] else END)
    # voice runs that hold words; a run with no word in it is a breath
    seg=[]
    for m0,m1 in M:
        b,c=max(m0/100,lo),min(m1/100,hi)
        if c-b<.05: continue
        ws=[i for i,(q,u,v) in enumerate(r) if u<c-.03]; seg.append([b,c,0,ws[-1] if ws else 0])
    seg=[q for q in seg if q[0]<r[-1][2]-.02 and q[1]>r[0][1]+.02 and not (x['id'] in DROP and DROP[x['id']][0]<q[0]<DROP[x['id']][1])]
    seg[0][0]=max(lo,min(seg[0][0],r[0][1])) if r[0][1]-seg[0][0]<.35 or abs(seg[0][0]-st[k])<.2 else r[0][1]-.06
    print('   ',x['id'],'cue',round(st[k],2),'word',round(r[0][1],2),'cut',round(seg[0][0],2),'quiet before',round(seg[0][0]-max([0]+[m1/100 for m0,m1 in M if m1/100<=seg[0][0]+.01]),2))
    for z in SPLIT.get(x['id'],[]):
        k0=next(i for i,q in enumerate(seg) if q[0]<z<q[1]); b,c,i0,i1=seg[k0]; seg[k0:k0+1]=[[b,z,i0,i1],[z,c,i0,i1]]
    out=[]; long=0; mid=0
    for q,(b,c,i0,i1) in enumerate(seg):
        pre=.07 if q==0 else min(.08,(b-seg[q-1][1])/2); g=seg[q+1][0]-c if q+1<len(seg) else None; post=.2 if g is None else min(.14,g/2)
        p=a[max(0,int((b-pre)*SR)):int((c+post)*SR)]; out.append(ramp(p,min(pre,.03),min(post,.08)))
        if g is not None:
            want={'.':.62+.1*min(g,3),',':.36,'':.16}[P[i1]]; new=next((w for z,w in PAUSE.get(x['id'],[]) if abs(z-c)<.16),min(g,want)); fill=new-post-min(.08,g/2); long+=g>.7; mid+=(P[i1]=='' and g>.35)
            if fill>0: out.append(np.zeros(int(fill*SR),np.float32))
            elif fill<0 and g>.05: out[-1]=out[-1][:max(SR//10,len(out[-1])+int(fill*SR))]; out[-1]=ramp(out[-1],.002,.02)
    tight=np.concatenate(out); whole=ramp(a[int(max(0,seg[0][0]-.07)*SR):int((seg[-1][1]+.2)*SR)],.02,.08)
    for nm,y in (('slow',whole),('tight',tight)):
        z=np.abs(y); v=y[np.convolve(z,np.ones(2400)/2400,'same')>.008]; y=(y*10**((-20-20*np.log10(np.sqrt((v**2).mean())))/20)).astype(np.float32); wavfile.write(f'/tmp/{nm}.wav',SR,y); subprocess.run(['ffmpeg','-v','error','-y','-i',f'/tmp/{nm}.wav','-af','highpass=f=60,alimiter=limit=0.8:level=0','-ar','44100','-ac','1','-c:a','libmp3lame','-q:a','5',f"clips/{take}/{x['id']}{'' if nm=='tight' else '.slow'}.mp3"])
    rep.append((len(whole)/SR,len(tight)/SR)); print(f"{x['id']:11s} {len(whole)/SR:5.1f} -> {len(tight)/SR:5.1f}s  starts '{r[0][0]}' {r[0][1]:.2f} ends '{r[-1][0]}' {r[-1][2]:.2f}  long pauses {long}, mid-phrase {mid}")
print('total',round(sum(r[0] for r in rep)),'->',round(sum(r[1] for r in rep)),'s')
