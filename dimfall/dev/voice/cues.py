import re,subprocess
def cues_of(F,J):
    srt=subprocess.run(['ffmpeg','-v','error','-i',F,'-map','0:s:0','-f','srt','-'],capture_output=True,text=True).stdout
    cues=[]
    for b in re.split(r'\n\n+(?=\d+\n)',srt.strip()):
        L=b.split('\n'); h,m,s=L[1].split(' --> ')[0].replace(',','.').split(':'); cues.append((int(h)*3600+int(m)*60+float(s),' '.join(L[2:]).strip()))
    N=lambda t:re.sub(r'[^a-z0-9]+',' ',t.lower()).strip()
    # a paragraph may come as more than one cue: join until it matches
    st=[];i=0
    for x in J:
        a=i; t=''
        while i<len(cues) and len(N(t))<len(N(x['text'])): t+=' '+cues[i][1]; i+=1
        st.append(cues[a][0])

    return st
