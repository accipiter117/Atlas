"""hear2.py TAKE file : as hear.py, but each stretch of sound is only matched against the lines Suno puts near it. Lists phrases never heard."""
import re; from hear import *
from cues import cues_of
take=int(sys.argv[1]); F=sys.argv[2]; a=load(F); J=sorted([x for x in json.load(open('/home/claude/atlas/dimfall/notes/narration.json')) if x['take']==take],key=lambda x:x['place']); st=cues_of(F,J)
W=[];own=[];ph=[];span=[]
for k,x in enumerate(J):
    s=len(W)
    for p in re.split(r'(?<=[.,?!])\s+',x['text']):
        i=len(W); W+=words(p); own+=[k]*(len(W)-i); ph.append((k,i,len(W),p))
    span.append((s,len(W)))
heard=set()
for b,c in runs(a):
    ks=[k for k in range(len(J)) if b>st[k]-1.6 and b<(st[k+1] if k+1<len(J) else 1e9)+1.6]
    if not ks: continue
    n=0; f=(b-st[ks[0]])/max(1,(st[ks[0]+1] if ks[0]+1<len(J) else len(a)/16000)-st[ks[0]]) if len(ks)==1 else None
    lo,hi=span[ks[0]][0],span[ks[-1]][1]
    if f is not None: L=hi-lo; lo,hi=lo+max(0,int(L*(f-.35))),min(hi,lo+int(L*(f+.45))+3)
    r=hear(a[int(max(0,b-.05)*16000):int((c+.08)*16000)],W,lo,hi); g=[w.split('(')[0] for w in r[0]] if r else []
    c0=[i for i in range(lo,hi-len(g)+1) if W[i:i+len(g)]==g] if g else []; i=c0[0] if c0 else None
    if i is not None and (len(g)>1 or c-b>.25): heard|=set(range(i,i+len(g)))
    print(f'{b:7.2f} {c-b:5.2f} {"/".join(J[k]["id"] for k in ks):28s} {" ".join(g)}')
print('NEVER HEARD:'); 
for k,i,j,p in ph:
    if not heard&set(range(i,j)): print('  ',J[k]['id'],'|',p)
