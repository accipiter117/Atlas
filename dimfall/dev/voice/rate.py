"""rate.py TAKE file : find places where the script has more words than the sound has room for (Suno skipped something)."""
import sys,json,re,subprocess; from align import *
take=int(sys.argv[1]); F=sys.argv[2]
from pocketsphinx import get_model_path
PH={}
for l in open(get_model_path('en-us/cmudict-en-us.dict')): q=l.split(); PH.setdefault(q[0],q[1:])
syl=lambda w:max(1,sum(p[:2] in('AA','AE','AH','AO','AW','AY','EH','ER','EY','IH','IY','OW','OY','UH','UW') for p in PH.get(w.split('(')[0],['AH'])))
import io,contextlib; buf=io.StringIO()
sys.argv=['cut.py',str(take),F]
with contextlib.redirect_stdout(buf): exec(open('cut.py').read())
v=[]
for k,x in enumerate(J):
    r=AL[k]
    if not r: print(x['id'],'no alignment'); continue
    lo,hi=st[k]-.15,(st[k+1]-.1 if k+1<len(J) else END); runs=[[m0/100,m1/100] for m0,m1 in M if m1/100>lo and m0/100<hi]
    J2=[]
    for q in runs:
        if J2 and q[0]-J2[-1][1]<.18: J2[-1][1]=q[1]
        else: J2.append(list(q))
    used=set()
    for b,c in J2:
        ws=[i for i,(q,u,w) in enumerate(r) if i not in used and u<c-.02 and w>b-.25]; used|=set(ws); s=sum(syl(r[i][0]) for i in ws); v.append((s/max(.05,c-b),x['id'],round(b,1),round(c-b,2),' '.join(r[i][0].split('(')[0] for i in ws)))
    lost=[r[i][0] for i in range(len(r)) if i not in used]
    if lost: print(x['id'],'words with no sound under them:',' '.join(lost))
v.sort(reverse=True); m=np.median([q[0] for q in v]); print('median',round(m,1),'syllables a second')
for q in v[:14]: print(round(q[0],1),*q[1:])
