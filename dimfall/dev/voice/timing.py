"""timing.py : when each sentence starts in every finished clip, written out as dimfall/lines.js for the captions"""
import re,json; from hear import *
import os; R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/'; J=json.load(open(R+'notes/narration.json')); out={}; rough=[]
for x in J:
    a=load(R+f"audio/narration/{x['id']}.mp3"); L=len(a)/16000; P=[p for p in re.split(r'(?<=[.?!])\s+',x['text']) if p]
    # tiny sentences ride with the one before
    Q=[]
    for p in P:
        if Q and (len(p)<14 or len(Q[-1])<10): Q[-1]+=' '+p
        else: Q.append(p)
    r=align(a,x['text']); W=[len(words(p)) for p in Q]; t=[]; n=0
    for k,p in enumerate(Q): t.append(round(r[n][1],2) if r and n<len(r) else round(L*sum(map(len,Q[:k]))/sum(map(len,Q)),2)); n+=W[k]
    if not r: rough.append(x['id'])
    t[0]=0; out[x['id']]=[round(L,2),[[s,p] for s,p in zip(t,Q)]]
open(R+'lines.js','w').write("// Every thing he says to himself: how long it lasts, and when each sentence starts. Made by dev/voice/timing.py, so change it there.\n'use strict';\nconst LINES = {\n"+',\n'.join(f"  {json.dumps(k)}: {json.dumps(v,ensure_ascii=False)}" for k,v in out.items())+"\n};\n")
print(len(out),'rough:',rough,'total',round(sum(v[0] for v in out.values())),'s'); print(max((v[0],k) for k,v in out.items()))
