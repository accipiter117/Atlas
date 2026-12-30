#!/usr/bin/env python3
"""A short check of the narrator: going in, each kind of remark, the mask, a fight shutting him up, pause, every ending, settings.
   python3 dimfall/dev/narrator.py"""
import run as R, sys
from playwright.sync_api import sync_playwright
JS = r"""async()=>{const G=GAME,S=G.S,out=[],ok=(n,v)=>out.push((v?'ok   ':'FAIL ')+n+(v?'':' -> '+JSON.stringify(v))),nap=ms=>new Promise(r=>setTimeout(r,ms));
 Snd.start();await nap(200);HIM.test=1;const calm=()=>{for(const g of G.RD.all){g.mode='calm';g.aware=0;g.dead=false;if(g.plan)g.plan.gone=1;}};
 const clear=()=>{HIM.cut(.01);if(HIM.W){HIM.W.lastSay=S.t-200;HIM.W.hot=-99;HIM.W.eyes=0;HIM.W.gap=1e9;}},step=(n=6,dt=.3)=>{for(let i=0;i<n;i++){S.t+=dt;HIM.look();if(HIM.on)break;}return HIM.on&&HIM.on.id;};
 {const w=performance.now();G.go('zone');await nap(30);ok('words set going while it loads',document.querySelectorAll('#him b').length>20);while(S.mode!=='play')await nap(50);out.push('     load took '+((performance.now()-w)/1000).toFixed(1)+' s, line '+LINES[HIM.log[0]][0])}if(!HIM.on)HIM.say('in-1',{});await nap(300);HIM.look();ok('going in speaks '+(HIM.on&&HIM.on.id),HIM.on&&/^in/.test(HIM.on.id));await nap(1500);ok('it is playing',HIM.on&&HIM.on.src&&HIM.on.t>.3);ok('words are up',document.getElementById('him').textContent.length>5&&document.getElementById('him').className==='on');
 calm();S.crouchOn=false;S.hp=1;S.energy=1;for(const h of G.WL.all)for(const a of h.l)a.taken=1;const l=lookOf(),keepL={...l};
 // mask
 S.mask=1;await nap(400);const m1=HIM.rig().wet.gain.value,d1=HIM.rig().dry.gain.value;S.mask=0;l.face='none';l.head='bare';await nap(400);const m2=HIM.rig().wet.gain.value;ok('mask in the middle of a line '+[m1,d1,m2].map(v=>v.toFixed(2)),m1>.38&&d1<.03&&m2<.03&&HIM.on);
 for(const [h,v] of [['half_','down'],['half_','up'],['slab','down'],['slab','up'],['legion','up']]){l.head=h;l.visor=v;out.push('     helmet '+h+' '+v+' '+HIM.covered())}l.head='bare';for(const f of ['half','goggles','scarf']){l.face=f;l.visor='down';out.push('     face '+f+' '+HIM.covered())}Object.assign(l,keepL);
 // danger
 HIM.look();const g=G.RD.all[0];g.plan.gone=0;g.S.pos.copy(S.pos);g.mode='fight';HIM.look();ok('a fight shuts him up',!HIM.on);S.t+=2;ok('and keeps him quiet',!step(20,1));g.mode='calm';g.plan.gone=1;
 clear();HIM.W.seen.add('see-ember');HIM.W.seen.add('see-varga');
 for(const n of ['Snow globe','Tinned stew','Glowcap','Gold watch','Soap']){S.bag=[];HIM.W.bag=null;HIM.look();clear();S.bag=[n];let id=null;for(let i=0;i<8&&!id;i++){id=step(5,.4);if(!id){S.bag=[];HIM.look();S.bag=[n]}}out.push('     found '+n+' -> '+id)}
 clear();const dead=G.RD.all[1];dead.dead=true;dead.looted=true;let bd=null;for(let i=0;i<9&&!bd;i++){bd=step(8,.3);if(!bd)HIM.W.looted.clear()}ok('a searched body '+bd,/body/.test(bd));
 clear();S.hp=.2;HIM.W.hp=.2;ok('hurt '+step(4),HIM.on&&/hurt/.test(HIM.on.id));S.hp=1;HIM.look();clear();S.energy=.1;ok('tired '+step(4),HIM.on&&/tired/.test(HIM.on.id));S.energy=1;
 const s=G.site;clear();const near=(p,h)=>{S.pos.set(p[0]+2.5,0,p[2]);G.look=[Math.PI/2,-.35];G.camera(.001);G.cam.updateMatrixWorld(true);calm();for(const h of G.WL.all)for(const a of h.l)a.taken=1;clear();};
 let seen=[];for(const q of (s.graves||[]).slice(0,40)){near(q);const id=step(4,.3);if(id&&!seen.includes(id))seen.push(id)}ok('bodies '+seen,seen.some(x=>/dead/.test(x)));
 seen=[];for(const [k,x,z] of s.relics||[]){near([x,0,z]);const id=step(4,.3);if(id&&!seen.includes(id))seen.push(id)}ok('machines '+seen,seen.some(x=>/robot/.test(x)));
 clear();for(const g of G.RD.all){g.plan.gone=1}const m=G.RD.all[2];m.plan.gone=0;m.dead=false;m.S.pos.set(S.pos.x,0,S.pos.z);let men=null;for(let a=0;a<6.3&&!men;a+=.4){for(const d of [10,13]){m.mode='calm';m.aware=0;m.S.pos.set(S.pos.x-Math.sin(a)*d,0,S.pos.z-Math.cos(a)*d);G.look=[a,0];S.crouchOn=true;G.camera(.001);G.cam.updateMatrixWorld(true);clear();men=men||step(4,.3)}}ok('men who have not seen him '+men,/men/.test(men));S.crouchOn=false;m.plan.gone=1;
 // hidden moments
 let miss=[];for(const p of G.HU.all)if(!LINES['set-'+p.id+'-1'])miss.push(1);ok('every hidden moment has an answer',!miss.length);
 clear();const id0=G.HU.all[0].id;Own.hush=Own.hush||{};const had=Own.hush[id0];G.HU.on={o:{id:id0}};HIM.look();G.HU.on=null;Own.hush[id0]=1;clear();ok('and gives it after',step(12,.4)==='set-'+id0+'-1');if(!had)delete Own.hush[id0];
 clear();HIM.W.gap=1;HIM.W.start=S.t-99;ok('nothing happening '+step(3,.3),HIM.on&&/any|planet/.test(HIM.on.id));
 // the radio waits
 // pause
 const t0=(await nap(500),HIM.on.t);G.pause();await nap(700);const t1=HIM.on.t;G.resume();await nap(500);ok('pause holds him '+[t0,t1,HIM.on.t].map(v=>v.toFixed(2)),t1-t0<.35&&HIM.on.t>t1);
 // endings
 const says={'Out on black water, x':'out-boat','Signed for, somewhere, as one crate of machine parts.':'out-drone','You let go when the wall was behind you.':'out-mast','It carried you eleven miles and':'out-mast','Out through the east gate, x':'out-hauler','They thought you were one of theirs until':'out-lift','Four miles of tunnel, and daylight':'out-rail','Four miles of tunnel with no mask on.':'out-choke','Six wheels, no':'out-van'};
 for(const k in says){S.outBy=k;S.railg={on:0};const id=HIM.ended(true,false,10);ok('out: '+id,id.startsWith(says[k]))}S.railg={on:1};S.outBy='Four miles of tunnel, and';ok('trolley',HIM.ended(true,false,1).startsWith('out-trolley'));S.outBy=null;ok('drain',HIM.ended(true,true,1).startsWith('out-drain'));S.railg={on:0};
 S.bag=['Snow globe','Soap'];S.kills=2;S.outBy='Six wheels, no lights';G.finish(true);await nap(900);out.push('     '+document.getElementById('endT').textContent);{const c=document.getElementById('him').children,q=LINES[HIM.on.id][1][HIM.on.n],n=c[0].textContent.split(' ').length,said=q[2].filter(t=>t<=HIM.on.t).length;out.push('     typed: '+c[0].textContent+'|'+c[1].textContent);ok('typed as he speaks, at most two words ahead',n>=said-1&&n<=said+2&&c[1].textContent.length>0);ok('a picture behind it '+STILLS.now,document.getElementById('still').className==='on')}
 out.push('     trouble: '+(HIM.bad||'none'));return out.join('\n')}"""
errs = []; s = R.serve(R.GAME, 8127)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=R.ARGS + ["--autoplay-policy=no-user-gesture-required"]); g = R.page(b, [960, 540], errs); g.goto("http://localhost:8127/index.html"); g.wait_for_function("window.GAME", timeout=60000); g.wait_for_timeout(1500); g.screenshot(path="/tmp/dimfall/him_title.png"); g.evaluate("GAME.stop=true"); g.evaluate(R.HELP)
        print(g.evaluate(JS)); g.screenshot(path="/tmp/dimfall/him_end.png")
        g.evaluate("()=>{window.t0=HIM.on.id;GAME.go('home')}"); g.wait_for_timeout(1500); g.screenshot(path="/tmp/dimfall/him_home.png"); g.wait_for_function("GAME.S.mode==='play'", timeout=60000); print("still talking on the way home:", g.evaluate("!!HIM.on&&HIM.on.id===t0"), "| picture gone at home:", g.evaluate("document.getElementById('still').className===''"))
        g.evaluate("()=>{GAME.S.dead=0;GAME.go('zone')}"); g.wait_for_timeout(5200); g.screenshot(path="/tmp/dimfall/him_load.png"); g.wait_for_function("GAME.S.mode==='play'", timeout=90000); g.wait_for_timeout(1200); print("picture gone out there:", g.evaluate("document.getElementById('still').className===''"))
        g.evaluate("()=>{HIM.cut(.01);HIM.say('in-3');GAME.frame(.02)}"); g.wait_for_timeout(2500); g.evaluate("GAME.draw()"); g.screenshot(path="/tmp/dimfall/him_in.png"); b.close()
finally: s.kill()
print("errors", errs)
