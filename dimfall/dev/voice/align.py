import re,json,sys,numpy as np,subprocess
from pocketsphinx import Decoder,get_model_path
from scipy.io import wavfile
def words(t): return re.sub(r"[^a-z' ]+",' ',t.lower().replace('’',"'")).split()
D=set(l.split()[0] for l in open(get_model_path('en-us/cmudict-en-us.dict')) )
def aligner():
    return Decoder(lm=None,loglevel='FATAL',beam=1e-250,wbeam=1e-250,pbeam=1e-250,maxhmmpf=-1,bestpath=False)
EX={"what's":"W AH T S","shitty":"SH IH T IY","fuck":"F AH K","fucking":"F AH K IH NG","bag's":"B AE G Z"}
def align(pcm,text):
    d=aligner(); W=words(text)
    for w in set(W):
        if d.lookup_word(w) is None: d.add_word(w,EX.get(w) or 'AH',True); print('added',w) if w not in EX else None
    d.set_align_text(' '.join(W)); d.start_utt(); d.process_raw(pcm.tobytes(),full_utt=True); d.end_utt()
    return [(s.word,s.start_frame/100,s.end_frame/100) for s in d.seg() if not s.word.startswith('<') and s.word!='(NULL)'] if d.hyp() else None
if __name__=='__main__':
    take=int(sys.argv[1]); F=sys.argv[2]; J=sorted([x for x in json.load(open('/home/claude/atlas/dimfall/notes/narration.json')) if x['take']==take],key=lambda x:x['place'])
    subprocess.run(['ffmpeg','-v','error','-y','-i',F,'-map','0:a:0','-ac','1','-ar','16000','/tmp/t16.wav']); _,a=wavfile.read('/tmp/t16.wav')
    r=align(a,' '.join(x['text'] for x in J)); print('aligned',None if r is None else len(r),'words of',sum(len(words(x['text'])) for x in J))
    if r:
        i=0; out=[]
        for x in J:
            n=len(words(x['text'])); q=[s for s in r][i:i+n]; i+=n; out.append([x['id'],q[0][1],q[-1][2]]); print(x['id'],q[0][0],round(q[0][1],2),'...',q[-1][0],round(q[-1][2],2))
        json.dump(r,open(f'/tmp/al{take}.json','w'))
