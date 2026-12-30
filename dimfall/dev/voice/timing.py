"""timing.py : when each sentence starts in every finished clip, written out as dimfall/lines.js for the captions"""
import re,json; from hear import *
import os; R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/'; J=json.load(open(R+'notes/narration.json')); out={}; rough=[]
def cues(text, most=74):
    """Cut a line into subtitles of one row each: at the end of a sentence first, then at a comma, then between words"""
    out=[]
    for p in re.split(r'(?<=[.?!])\s+',text):
        while len(p)>most:
            ends=[m.end() for m in re.finditer(r'[,;:]\s',p) if 18<m.end()<=most and len(p)-m.end()>8] or [m.end() for m in re.finditer(r'\s(?=(?:and|but|or|that|which|because|like|with|for|when|to)\s)',p) if 24<m.end()<=most and len(p)-m.end()>8] or [m.end() for m in re.finditer(r'\s',p) if m.end()<=most]
            k=min(ends,key=lambda e:abs(e-min(most,len(p)*(.5 if len(p)<2*most else .33)))); out.append(p[:k].strip()); p=p[k:]
        if out and len(out[-1])+len(p)<44 and out[-1][-1] in '.?!': out[-1]+=' '+p
        else: out.append(p)
    return [c for c in out if c]
for x in J:
    a=load(R+f"audio/narration/{x['id']}.mp3"); L=len(a)/16000; C=cues(x['text']); r=align(a,x['text']); n=0; o=[]
    whole=sum(len(c) for c in C); done=0
    for c in C:
        w=[]
        for t in c.split(' '):
            k=len(words(t)); w.append(round(r[min(n,len(r)-1)][1],2) if r else round(L*done/whole,2)); n+=k; done+=len(t)+1
        o.append([w[0],c,w])
    if not r: rough.append(x['id'])
    assert ' '.join(q[1] for q in o)==x['text'],x['id']
    out[x['id']]=[round(L,2),o]
open(R+'lines.js','w').write("// Every thing he says to himself: how long it lasts, then each subtitle: when it starts, the words, and when each word is said. Made by dev/voice/timing.py, so change it there.\n'use strict';\nconst LINES = {\n"+',\n'.join(f"  {json.dumps(k)}: {json.dumps(v,ensure_ascii=False)}" for k,v in out.items())+"\n};\n")
print(len(out),'rough:',rough,'total',round(sum(v[0] for v in out.values())),'s'); print(max((v[0],k) for k,v in out.items()))
