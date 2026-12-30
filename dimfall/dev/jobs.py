#!/usr/bin/env python3
"""Every kind of made-up job, taken and finished the way a player would: walk to it, look at it, press F.
1. the words: every blank filled, nothing too long to read; 2. each job worked through to each of its endings;
3. ways it can go wrong. Prints anything that could not be finished.  python3 dimfall/dev/jobs.py [job name]"""
import json, sys, run as R
from playwright.sync_api import sync_playwright
only = sys.argv[1] if len(sys.argv) > 1 else ""
WORDS = """()=>{const bad=[],long=[],seen={};let n=0;for(let k=0;k<700;k++){const ids=Object.keys(JOBT),id=ids[k%ids.length],T=JOBT[id],w=T.who[k%T.who.length],why=id==='lost'?['','pipe','debtor'][k%3]:'';Own.quests.up[w]='j';Own.quests.on[w]=1;const J=makeJob(id,w,why);(Own.quests.gen||(Own.quests.gen={}))[w]=J;const l=[];const D=genDeal(w,GAME.S);l.push(...D.lines,D.hint,D.left,D.remind,...D.card.rows.map(r=>r[1]),D.card.t);const walk=x=>{if(typeof x==='string')l.push(x);else if(x&&typeof x==='object')Object.values(x).forEach(walk)};walk(stepsOf(J));const E=JOBT[id].ends;for(const e in E){l.push(jobSay(J,E[e].say),fillIn(E[e].t,J.d));if(E[e].word)walk(deepFill(E[e].word,J.d))}walk(deepFill(T.fail||{},J.d));const q=parcelIn(J);if(q)walk(q);for(const t of l){n++;if(/[{}]|undefined|NaN|\\[object|  /.test(t))bad.push(id+': '+t);if(t.length>330)long.push(id+' '+t.length)}delete Own.quests.up[w];delete Own.quests.on[w];delete Own.quests.gen[w]}return {n,bad:[...new Set(bad)].slice(0,20),long:[...new Set(long)].slice(0,20)}}"""
PLAY = """async([id,want,why])=>{try{const G=GAME,S=G.S,T=JOBT[id],w=T.who[0],log=[];const die=[];
 for(const k of questsOn()){delete Own.quests.on[k];delete Own.quests.up[k]}Own.quests.gen={};Own.trust={};S.bag=[];Own.money=1000;S.dead=0;S.hp=1;
 let J=makeJob(id,w,why);for(let i=0;i<80&&want&&(want.trait||want.fate||want.kind);i++){if(Object.entries(want).every(([k,v])=>k==='end'||J.d[k]===v))break;J=makeJob(id,w,why)}if(J.d.src)J.d.src=null;
 Own.quests.gen[w]=J;Own.quests.up[w]='j';if(G.site!==G.sites.zfly)G.cross(G.sites.zfly);S.pos.set(25,0,9);fq(1);S.pos.set(25,0,9);const D=genDeal(w,S);D.take();
 const step=(n=2)=>{for(let i=0;i<n;i++){S.hp=1;S.dead=0;S.limb=null;S.aid=3;for(const g of G.RD.all)if(!g.dead){g.aware=0;if(g.mode!=='calm')g.mode='calm'}G.dry=true;G.frame(.05)}};step(4);
 const wait=()=>{for(let i=0;i<60&&G.TK.busy();i++){G.TK.go();step(1)}};
 const face=p=>{const dx=p.x-S.pos.x,dz=p.z-S.pos.z,dy=p.y-(S.pos.y+1.5);RIX_.face(Math.atan2(-dx,-dz),Math.atan2(dy,Math.hypot(dx,dz)))};
 const near=p=>{for(const r of [1.1,1.3,.8,1.5])for(let i=0;i<16;i++){const a=i*.393,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r,y=groundAt(x,z,p.y+.3);if(Math.abs(y-p.y)<1.4&&!blocked(x,z,y,.3,1.6))return V3(x,y,z)}return null};
 for(let g=0;g<220;g++){step(2);wait();if(J.fail)return 'FAILED '+J.fail+' at step '+J.i;if(J.done)break;const s=stepOf(J);if(!s)break;const jb=G.JB;
  if(s.need){const n=Object.keys(s.need)[0];if(!J.st.fit&&!S.bag.includes(n))S.bag.push(n)}
  if(s.k==='meet'){const O=jobTalk(s.who,S,()=>{});if(!O.length||!O[0].neu)return 'cannot hand over '+s.item;O[0].fn();continue}
  if(s.k==='wait'){if(G.site!==G.sites.zhosp){G.cross(G.sites.zhosp);S.pos.set(0,0,-30)}step(20);J.st.left=Math.min(J.st.left??1,1);step(30);continue}
  const sp=jobSpot(J,S);if(!sp)return 'no place for step '+J.i;if(G.site!==G.sites[sp[0]]){G.cross(G.sites[sp[0]]);S.pos.set(...sp[1]);step(3)}
  if(s.k==='escort'){const E=jb.escort();if(!E)return 'nobody walking';if(want&&['dropped','sold'].includes(want.end)&&J.st.said!==undefined){J.st.said=3;const O=E.as.job();const o=O.find(o=>!o.old);if(o){o.fn();continue}}if(s.to==='market')S.pos.set(24,0,10);else{const p=V3(...sp[1]);const q=near(p)||p;S.pos.copy(q)}E.f.S.pos.copy(S.pos).add(V3(.6,0,0));step(8);continue}
  for(const q of G.RD.all)if(!q.dead&&Math.hypot(q.S.pos.x-sp[1][0],q.S.pos.z-sp[1][2])<16)q.S.pos.y=-40;const o=jb.list().find(o=>o.J===J);if(!o){step(3);if(g>200)return 'nothing built for step '+J.i+' '+s.k+' at '+sp[0];S.fxNew=1;continue}
  if(s.k==='clear'&&!o.c.length||s.k==='clear'&&want&&want.end!=='rest'){S.pos.copy(o.pts[0]);step(12);if(!o.h)return 'no beasts';for(const a of o.h.l)if(!a.dead)G.WL.kill(a,null,1,999);step(4);continue}
  if(s.k==='person'&&s.opts){const p=o.e.f.S.pos,q=near(p);if(!q)return 'cannot get near the person at '+s.at;S.pos.copy(q);face(p.clone().setY(p.y+1.2));step(3);wait();step(3);const L=G.TK.list();if(!L.length||!L[0].neu&&!L[0].old)return 'person says nothing: '+L.map(q=>q.t)+' | '+(G.JB.action()||[''])[0];const ends=s.opts.map(o=>o[1]);let i=want&&want.end?ends.indexOf(want.end):0;if(i<0)i=0;const pi=want&&want.pick;L[Math.min(i,L.length-1)].fn();step(1);wait();step(2);continue}
  let c=o.c;if(!c.length)return 'nothing to do at step '+J.i+' '+s.k;let t=null;
  if(s.k==='choose'){const i=want&&want.end?s.opts.findIndex(q=>q[1]===want.end):0;t=c[Math.max(0,i)]}
  else if(s.fault==='board'){const sum=J.d.brk.reduce((a,v,i)=>a+(J.st.on>>i&1?v:0),0);if(sum===J.d.amps)t=c[4];else{let m=0;for(let q=0;q<16;q++)if(J.d.brk.reduce((a,v,i)=>a+(q>>i&1?v:0),0)===J.d.amps)m=q;const x=m^J.st.on;t=c[[0,1,2,3].find(i=>x>>i&1)]}}
  else if(s.fault==='valves'){const M=[[1,1,0],[0,1,1],[1,0,1]];let b=null;for(let a=0;a<5;a++)for(let e=0;e<5;e++)for(let f=0;f<5;f++){const v=J.st.v.map((v,q)=>(v+a*M[0][q]+e*M[1][q]+f*M[2][q])%5);if(v.every(q=>q===2)&&(!b||a+e+f<b[0]+b[1]+b[2]))b=[a,e,f]}if(!b)return 'valves cannot be solved';t=c[b.findIndex(q=>q>0)]}
  else if(s.fault==='trace'){const bad=1+J.d.seed%4;t=c.find((q,i)=>!J.st.t[i]&&i<=bad)||c[bad]}
  else t=c[0];
  const q=near(t.p.clone().setY(o.pts[0]?Math.min(t.p.y,(o.pts.find(p=>Math.hypot(p.x-t.p.x,p.z-t.p.z)<1.2)||o.pts[0]).y+.1):t.p.y));if(!q)return 'cannot stand by '+s.k+' at '+sp[2];
  let A=null;for(const r of [q]){S.pos.copy(r);S.vx=S.vz=0;if(o.g){const a=o.g.rotation.y,f=t.p.clone().add(V3(Math.sin(a)*1.1,0,Math.cos(a)*1.1));const y=groundAt(f.x,f.z,S.pos.y+.4);if(!blocked(f.x,f.z,y,.25,1.6)&&Math.abs(y-S.pos.y)<.6)S.pos.set(f.x,y,f.z);else log.push('front blocked')}step(1);face(t.p);step(1);A=G.action()}
  const say=t.say();if(!A||A[0]!==say)return `F says "${A&&A[0]}" not "${say}" at step ${J.i} ${s.k} ${sp[2]} d=${Math.hypot(t.p.x-S.pos.x,t.p.z-S.pos.z).toFixed(2)} dy=${(t.p.y-S.pos.y).toFixed(2)}`;A[1]();step(12)}
 if(!J.done)return 'never finished, step '+J.i+' '+JSON.stringify(J.st);S.fxNew=1;const F=genDeal(w,S);if(!F.ready)return 'finished but nothing to say: '+F.left;const said=[];const m0=Own.money;const[l,g]=F.ends[0].go();if(!l)return 'no last line';const tail=F.ends.map(e=>e.t).join(' / ');return `ok ${J.end||''} | ${tail} | Ƶ${Own.money-m0} ${[...new Set(log)].join()}`}catch(e){return 'THREW '+e.message+' '+(e.stack||'').split('\\n').slice(1,4).join(' < ')}}"""
errors = []; s = R.serve(R.GAME, 8131)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=R.ARGS); g = R.page(b, [320, 200], errors); g.goto("http://localhost:8131/index.html"); g.wait_for_function("window.GAME && !document.getElementById('go').disabled", timeout=180000); g.evaluate("GAME.stop=true"); g.evaluate(R.HELP)
        g.evaluate("async()=>{const G=GAME;await G.go('home');await G.go('zone');window.RIX_={face:(y,p)=>G.aimTo(y,p)}}")
        r = g.evaluate(WORDS); print(f"1. words: {r['n']} pieces of text, blanks left {len(r['bad'])}, over long {len(r['long'])}"); print("\n".join("   " + x for x in r["bad"] + r["long"]) or "   all good")
        kinds = g.evaluate("()=>Object.fromEntries(Object.keys(JOBT).map(k=>[k,Object.keys(JOBT[k].ends)]))"); print("2. each job, each ending")
        extra = {"home": [{"trait": t} for t in ("owes", "thief", "legion", "sick", "plain")] + [{"trait": "sick", "end": "dropped"}, {"trait": "owes", "end": "sold"}], "lost": [{"fate": "dead"}, {"fate": "hiding", "end": "alive"}, {"fate": "hiding", "end": "hid"}, {"fate": "crew", "end": "turned"}], "letter": [{"kind": k} for k in ("dead", "bill", "well")], "tick": [{"kind": k} for k in ("bang", "clock")]}
        bad = 0
        for k, ends in kinds.items():
            if only and k != only: continue
            for want in extra.get(k) or [{"end": e} for e in ends if e not in ("kept", "true", "kind", "boots", "none", "told", "not", "book", "deadlie", "turnedlie")] or [{}]:
                r = g.evaluate(PLAY, [k, want, ""]); ok = r.startswith("ok"); bad += not ok; print(f"   {'  ' if ok else '!!'} {k} {json.dumps(want)}: {r}", flush=True)
        print("not finished:", bad, "| errors", [e for e in errors if "WebGL" not in e and "ERR_" not in e][:4]); b.close()
finally: s.kill()
