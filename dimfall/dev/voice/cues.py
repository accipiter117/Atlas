import re,subprocess
N=lambda t:re.sub(r'[^a-z0-9]+',' ',t.lower()).strip()
def cues_of(F,J,end=None):
    """a start time for every line. Where Suno puts several lines under one mark, the later ones are only a guess by length."""
    srt=subprocess.run(['ffmpeg','-v','error','-i',F,'-map','0:s:0','-f','srt','-'],capture_output=True,text=True).stdout
    cues=[]
    for b in re.split(r'\n\n+(?=\d+\n)',srt.strip()):
        L=b.split('\n'); T=[]
        for z in L[1].split(' --> '): h,m,s=z.strip().replace(',','.').split(':'); T.append(int(h)*3600+int(m)*60+float(s))
        cues.append((T[0],T[1],N(' '.join(L[2:]))))
    full=' '.join(c[2] for c in cues); own=[]
    for c in cues: own.append((len(' '.join(q[2] for q in cues[:len(own)]))+(1 if own else 0),c))
    st=[];guess=[];p=0
    for x in J:
        i=full.find(N(x['text']),max(0,p-5)); 
        if i<0: i=p; print('text not found, by position:',x['id'])
        k=max(j for j,(o,c) in enumerate(own) if o<=i+1); o,c=own[k]; f=max(0,i-o)/max(1,len(c[2])); st.append(c[0]+(c[1]-c[0])*f); guess.append(f>.02); p=i+len(N(x['text']))
        if guess[-1]: print('no mark of its own:',x['id'],'guessed',round(st[-1],1))
    return st
