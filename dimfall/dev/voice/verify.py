# line up each finished clip with its words again: all there, right speed, clean edges
import sys,json,subprocess; from align import *
J=sorted([x for x in json.load(open('/home/claude/atlas/dimfall/notes/narration.json')) if x['take']==int(sys.argv[1])],key=lambda x:x['place'])
for x in J:
    subprocess.run(['ffmpeg','-v','error','-y','-i',f"clips/{sys.argv[1]}/{x['id']}.mp3",'-ac','1','-ar','16000','/tmp/v.wav']); _,a=wavfile.read('/tmp/v.wav'); r=align(a,x['text']); L=len(a)/16000
    big=max((r[i+1][1]-r[i][2] for i in range(len(r)-1)),default=0) if r else 0
    print(x['id'],round(L,1),'s',f"words {len(r)}/{len(words(x['text']))}, first at {r[0][1]:.2f}, last ends {L-r[-1][2]:.2f} before the end, level {20*np.log10(np.sqrt((a/32768.)**2).mean()+1e-9):.0f}" if r else 'NOT LINED UP')
