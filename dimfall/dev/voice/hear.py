"""hear.py TAKE file : go through the sound phrase by phrase and find which words of the script each one is, without using Suno's times."""
import sys,json,subprocess; from align import *
def load(F): subprocess.run(['ffmpeg','-v','error','-y','-i',F,'-map','0:a:0','-ac','1','-ar','16000','/tmp/h.wav']); return wavfile.read('/tmp/h.wav')[1]
def runs(a,gap=.45):
    x=a/32768.; d=20*np.log10(np.sqrt((x[:len(x)//160*160].reshape(-1,160)**2).mean(1))+1e-9)>-42; o=[];on=None
    for i,v in enumerate(list(d)+[False]*200):
        if v:
            if on is None: on=i
            last=i
        elif on is not None and i-last>gap*100: o.append((on/100,last/100+.01)); on=None
    return [r for r in o if r[1]-r[0]>.12]
def hear(x,W,lo,hi):
    """best run of neighbouring words W[i:j] with lo<=i for this bit of sound"""
    d=Decoder(lm=None,loglevel='FATAL',beam=1e-120,wbeam=1e-100,pbeam=1e-120,maxhmmpf=-1,bestpath=False,fsgusefiller=True,lw=1.0,wip=1.0)
    for w in set(W[lo:hi]):
        if d.lookup_word(w) is None: d.add_word(w,EX.get(w) or 'AH',True)
    n=hi-lo; F=n+1; tr=[]
    for k in range(n): tr+=[(0,k+1,1.0,W[lo+k]),(0,F,1.0,W[lo+k]),(k,F,1.0,W[lo+k]) if k else (0,F,1.0,W[lo+k])]+([(k,k+1,1.0,W[lo+k])] if k else [])
    f=d.create_fsg('s',0,F,tr); d.add_fsg('s',f); d.activate_search('s'); pad=np.zeros(3200,np.int16); d.start_utt(); d.process_raw(np.concatenate([pad,x,pad]).tobytes(),full_utt=True); d.end_utt(); h=d.hyp()
    return None if h is None else (h.hypstr.split(),h.best_score)
if __name__=='__main__':
    take=int(sys.argv[1]); a=load(sys.argv[2]); J=sorted([x for x in json.load(open('/home/claude/atlas/dimfall/notes/narration.json')) if x['take']==take],key=lambda x:x['place'])
    W=[];own=[]
    for k,x in enumerate(J):
        for w in words(x['text']): W.append(w); own.append(k)
    p=0
    for b,c in runs(a):
        lo=max(0,p-14); hi=min(len(W),p+34); r=hear(a[int((b-.05)*16000):int((c+.08)*16000)],W,lo,hi)
        if not r or not r[0]: print(f'{b:7.2f} {c-b:5.2f}  ?'); continue
        g=[w.split('(')[0] for w in r[0]]; c0=[i for i in range(lo,hi-len(g)+1) if W[i:i+len(g)]==g]; i=min(c0,key=lambda i:abs(i-p)) if c0 else p; flag='' if i==p else f'  <<< {"skips "+" ".join(W[p:i]) if i>p else "goes back "+str(p-i)}'
        print(f'{b:7.2f} {c-b:5.2f}  {J[own[i]]["id"]:12s} {" ".join(g)}{flag}'); p=i+len(g)
