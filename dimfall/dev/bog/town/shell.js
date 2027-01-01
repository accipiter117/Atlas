// What Hagg buildings are made of, worked out by the graphics chip and not painted: white metal in fitted panels, dark frames, bronze, boards, real glass, and windows with a room behind them.
// Every corner carries: kin = [what it is, how light it is, how open it stands to the sky and its neighbours, a number of its own], ex = four more, used by windows and lights.
// What it is: 0 white metal, 1 dark frame, 2 bronze, 3 deck boards, 4 a window with a room behind, 5 light, 7 lining, 8 soil, 9 sun panel, 10 floor indoors, 12 violet paint, 13 cloth, 14 white metal in one piece; 100 and up: a picture from the stack
'use strict';
const TOWNSHADE = (() => {
  const VERT = `
attribute vec4 kin,ex; varying vec3 vW,vN; varying vec2 vUv; varying vec4 vK,vX; uniform float uTime;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vUv=uv; vK=kin; vX=ex; if(kin.x>12.5&&kin.x<13.5){ float g=uTime*1.1+w.x*.5+w.z*.4; w.xyz+=vN*sin(g)*.05*ex.x; w.y+=sin(g*1.7)*.02*ex.x; } vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const SHARE = `
varying vec3 vW,vN; varying vec2 vUv; varying vec4 vK,vX; uniform sampler2DArray tArr; uniform float uFlip;
float h1(float a){ return fract(sin(a*91.345+3.1)*47453.5453); } float h2(vec2 a){ return hh(a*17.31+4.7); }
// which way a picture lies on a bent surface: across, up, out
mat3 lay3(vec3 n){ vec3 a=dFdx(vW),b=dFdy(vW); vec2 p=dFdx(vUv),q=dFdy(vUv); vec3 c=cross(b,n),d=cross(n,a),t=c*p.x+d*q.x,k=c*p.y+d*q.y; float m=inversesqrt(max(dot(t,t),dot(k,k))+1e-14); return mat3(t*m,k*m,n); }
// what a shiny thing sees: sky above, dark water and mud below, leaves in between
vec3 seen(vec3 r,float op){ vec3 s=skyc(vec3(r.x,abs(r.y),r.z))*1.15+uSunC*.05; return mix(vec3(.010,.013,.026),s,smoothstep(-.12,.22,r.y))*(.25+.75*op); }
vec3 spark(vec3 w,vec3 n,vec3 V,float p){ vec3 c=vec3(0.); for(int i=0;i<6;i++){ if(uBL[i].w<=0.) continue; vec3 L=uBL[i].xyz-w; float d2=dot(L,L); if(d2>uBL[i].w*uBL[i].w) continue; L/=sqrt(d2)+1e-4; c+=uBC[i]*pow(max(dot(n,normalize(L+V)),0.),p)/(d2+.6); } return c; }`;
  const FRAG = `${BOGLIGHT.COMMON}
${SHARE}
/*TORCH*/
void main(){ if(uFlip>.5&&vW.y<uSea+.02) discard; vec3 V=uCam-vW; float D=length(V); V/=D; vec3 n=normalize(vN); if(dot(n,V)<0.) n=-n; float id=floor(vK.x+.5),ao=clamp(vK.z,0.,1.),tone=vK.y,sd=vK.w,rough=.5,metal=0.,wet=0.; vec2 uv=vUv; float px=max(length(fwidth(uv)),1e-4); vec3 alb=vec3(.5),glow=vec3(0.); vec3 nn=n; mat3 F=lay3(n); vec2 bump=vec2(0.);
  float big=vn(vW.xz*.23+vW.y*.31+sd*7.),fine=vn(vec2(vW.x+vW.z,vW.y)*3.1+sd*3.);
  if(id<.5||id>11.5&&id<12.5){ // ---- plates, fitted in rows, no two the same length, and each its own shade of white
    float rh=1.18,ry=uv.y/rh+sd*3.7,row=floor(ry),fy=fract(ry),cw=mix(1.5,3.1,h1(row+sd*11.)),cx=uv.x/cw+h1(row*3.3+sd)*9.,col=floor(cx),fx=fract(cx); vec2 c=vec2(col,row)+floor(sd*50.); float h=h2(c); if(h>.74){ fx=fract(fx*2.); c.x+=.5; cw*=.5; } else if(h<.16){ fy=fract(fy*2.); c.y+=.5; rh*=.5; } float q=h2(c+3.3);
    float ex_=min(fx,1.-fx)*cw,ey=min(fy,1.-fy)*rh,e=min(ex_,ey),ln=1.-smoothstep(.007,.011+px*.9,e); ln*=clamp(.030/px,.0,1.); float lip=(1.-smoothstep(.012,.034+px,e))*clamp(.02/px,0.,1.);
    alb=vec3(.60,.62,.68)*(.93+.11*q); if(q>.93) alb*=vec3(.80,.80,.86); if(q<.045) alb=vec3(.30,.20,.46); if(id>11.5) alb=mix(vec3(.25,.17,.40),vec3(.33,.24,.50),q);
    if(px<.016){ bump+=(ex_<ey?vec2(fx<.5?-1.:1.,0.):vec2(0.,fy<.5?-1.:1.))*lip*.55; }
    // a few carry a louvre, a hatch, or a row of little slots
    vec2 p=(vec2(fx,fy)-.5)*vec2(cw,rh); float k=h2(c+9.1); if(k>.90&&px<.05){ vec2 b=abs(p)-vec2(.34,.20); float in_=1.-smoothstep(-.01,.01,max(b.x,b.y)),s=fract(p.y*13.); alb=mix(alb,alb*mix(.16,.85,smoothstep(.35,.6,s)),in_); bump.y+=in_*(s>.5?.5:-.5); } else if(k>.80&&px<.06){ vec2 b=abs(p)-vec2(.30,.34)+.08; float r=length(max(b,0.))+min(max(b.x,b.y),0.)-.08,o=(1.-smoothstep(.008,.014+px,abs(r)))*clamp(.03/px,0.,1.); ln=max(ln,o); float hd=1.-smoothstep(.0,.012+px,max(abs(p.x-.2)-.05,abs(p.y)-.014)); alb=mix(alb,vec3(.07),hd); } else if(k<.07&&px<.05){ float s=step(.45,fract(p.x*9.))*step(abs(p.y),.035)*step(abs(p.x),.36); alb=mix(alb,vec3(.045,.045,.06),s); }
    { vec2 g=abs(abs(vec2(fx,fy)-.5)*vec2(cw,rh)-vec2(cw,rh)*.5+.075); float st=ex_<ey?fract(fy*rh/.30):fract(fx*cw/.30),b=length(vec2(e-.07,(st-.5)*.30)); float bo=(1.-smoothstep(.010,.017,b))*clamp((.02-px)/.01,0.,1.); alb=mix(alb,vec3(.20,.20,.25),bo*.8); }
    alb=mix(alb,vec3(.035,.035,.055),ln*.93); rough=.30+.14*q; metal=.35;
    // where the rain has run off it, where it has been knocked, and a green tinge where it never dries
    float run=vn(vec2(uv.x*6.5+sd*5.,uv.y*.42))*vn(vec2(uv.x*17.,uv.y*.9+4.)); alb*=1.-smoothstep(.34,.62,run+(1.-ao)*.22)*.34; alb=mix(alb,vec3(.085,.075,.105),smoothstep(.66,.86,(1.-ao)*.85+fine*.32)*.62); float chip=smoothstep(.80,.86,vn(uv*23.+sd*9.)*.6+lip*.34+vn(uv*5.)*.1); alb=mix(alb,vec3(.13,.12,.16),chip*step(px,.03)); rough+=chip*.3;
  }
  else if(id>13.5&&id<14.5){ alb=vec3(.60,.62,.68)*(.94+.1*big); float run=vn(vec2(uv.x*6.5+sd*5.,uv.y*.42))*vn(vec2(uv.x*17.,uv.y*.9+4.)); alb*=1.-smoothstep(.36,.66,run+(1.-ao)*.2)*.28; alb=mix(alb,vec3(.085,.075,.105),smoothstep(.70,.90,(1.-ao)*.85+fine*.32)*.5); rough=.34; metal=.3; }
  else if(id<1.5){ alb=vec3(.040,.040,.060)*(.8+.5*fine); rough=.42; metal=.5; }
  else if(id<2.5){ alb=mix(vec3(.26,.155,.085),vec3(.14,.12,.13),smoothstep(.45,.75,big*.5+fine*.5)); rough=.28; metal=1.; }
  else if(id<3.5){ // ---- boards
    float bw=.17,b=uv.x/bw,i=floor(b),f=fract(b),l=fract(uv.y/2.7+h1(i+sd)),q=h1(i*1.7+floor(uv.y/2.7+h1(i+sd))*5.1+sd); alb=mix(vec3(.175,.135,.150),vec3(.260,.215,.225),q)*(.82+.34*vn(vec2(uv.x*38.,uv.y*1.6))); float e=min(min(f,1.-f)*bw,min(l,1.-l)*2.7),ln=(1.-smoothstep(.006,.010+px,e))*clamp(.022/px,0.,1.); alb=mix(alb,vec3(.012,.012,.02),ln*.95); if(px<.02) bump.x+=(f<.5?-1.:1.)*(1.-smoothstep(.01,.03,min(f,1.-f)*bw))*.5; { vec2 s=vec2((f-.5)*bw,min(l,1.-l)*2.7-.05); float r=length(vec2(abs(s.x)-.045,s.y)); alb=mix(alb,vec3(.34,.33,.38),(1.-smoothstep(.007,.013,r))*step(px,.02)); } wet=smoothstep(.42,.72,vn(vW.xz*.55+9.)*.65+vn(vW.xz*2.1)*.35); alb*=1.-.45*wet; rough=mix(.75,.16,wet); }
  else if(id<4.5){ // ---- a room behind glass: where the line of sight meets its back wall, its sides, or whatever stands halfway in
    vec3 v=-vec3(dot(V,F[0]),dot(V,F[1]),dot(V,n)); vec2 hs=vec2(max(vX.x*.5+.5,1.5),1.34); float dp=3.,base=vX.y*.5; vec2 c=vec2(uv.x,uv.y); float t=dp/v.z; vec3 hit=vec3(c+v.xy*t,dp); float side=0.; float tx=((v.x>0.?hs.x:-hs.x)-c.x)/(abs(v.x)<1e-4?1e-4:v.x),ty=((v.y>0.?hs.y:-hs.y)-c.y)/(abs(v.y)<1e-4?1e-4:v.y); if(tx<t&&tx>0.){ t=tx; side=1.; } if(ty<t&&ty>0.){ t=ty; side=2.; } hit=vec3(c+v.xy*t,v.z*t); float room=floor(vX.z+.5),lit=step(.5,vX.w); vec3 warm=mix(vec3(1.,.60,.34),vec3(.72,.62,1.),step(.86,sd)),r; vec2 tu;
    if(side<.5){ tu=vec2(hit.x/hs.x*.5+.5,hit.y/hs.y*.5+.5); vec3 q=texture(tArr,vec3(tu,uRoom+mod(room,4.))).rgb; r=q*q; } else if(side<1.5) r=vec3(.34,.29,.33)*(.75+.25*step(.02,fract(hit.z*1.1))); else r=v.y>0.?vec3(.42,.38,.42):vec3(.20,.13,.12)*(.7+.5*step(.06,fract(hit.x*3.)));
    float lz=1.25; vec3 lp=vec3(0.,hs.y-.1,lz)-hit; r*=1.5/(1.+dot(lp,lp)*.42); if(side>1.5&&v.y>0.) r+=vec3(1.6)*smoothstep(.14,.08,abs(hit.z-lz))*step(abs(hit.x),hs.x*.6);
    for(int i=0;i<2;i++){ float z=i==0?1.55:.55,tt=z/v.z; if(tt>=t) continue; vec2 m=c+v.xy*tt; vec4 q=texture(tArr,vec3(clamp(vec2(m.x/hs.x*.5+.5,m.y/hs.y*.5+.5),.004,.996),uRoom+4.+mod(room*3.+float(i)*2.+1.,4.))); if(q.a>.5&&abs(m.x)<hs.x&&abs(m.y)<hs.y){ r=q.rgb*q.rgb*(i==0?.95:.38); break; } }
    glow=r*warm*mix(.05,1.25,lit); alb=vec3(.02); rough=.05; float dirt=smoothstep(.5,.9,vn(uv*1.7+sd*9.)*.6+vn(uv*7.)*.4); glow*=1.-.3*dirt; alb+=dirt*.03; }
  else if(id<5.5){ glow=vX.rgb*tone; alb=vec3(.05); rough=.6; }
  else if(id<7.5){ float w=1.1,f=fract(uv.x/w),e=min(f,1.-f)*w,ln=(1.-smoothstep(.006,.01+px,e))*clamp(.025/px,0.,1.),y=fract(uv.y/1.3),ly=(1.-smoothstep(.006,.01+px,min(y,1.-y)*1.3))*clamp(.025/px,0.,1.); alb=vec3(.46,.44,.48)*(.92+.14*h2(vec2(floor(uv.x/w),floor(uv.y/1.3)))); alb=mix(alb,vec3(.10,.09,.13),max(ln,ly)*.8); alb*=.86+.2*fine; rough=.6; }
  else if(id<8.5){ alb=vec3(.045,.034,.040)*(.6+.9*fine); rough=.95; }
  else if(id<9.5){ vec2 c=uv/.19,f=abs(fract(c)-.5); float g=smoothstep(.44,.47+px*3.,max(f.x,f.y)),b=smoothstep(.45,.5,abs(fract(uv.x/.045)-.5))*step(px,.012); alb=mix(vec3(.016,.022,.085)+.03*h2(floor(c))*vec3(.4,.3,1.),vec3(.30,.32,.42),max(g*.7,b*.25)); rough=.10; metal=.2; }
  else if(id<10.5){ float s=.62; vec2 c=uv/s; float r=floor(c.y); c.x+=mod(r,2.)*.5; vec2 f=min(fract(c),1.-fract(c))*s; float ln=(1.-smoothstep(.004,.008+px,min(f.x,f.y)))*clamp(.016/px,0.,1.); alb=mix(vec3(.20,.165,.18),vec3(.27,.225,.24),h2(floor(c)))*(.85+.3*vn(uv*vec2(4.,22.))); alb=mix(alb,vec3(.03),ln*.8); rough=.34; }
  else if(id<13.5){ vec2 w=uv*46.; alb=mix(vec3(.22,.13,.36),vec3(.44,.38,.56),step(.5,fract(uv.x/.62)))*(.86+.14*sin(w.x)*sin(w.y)*step(px,.02)); rough=.95; }
  else { vec4 t=texture(tArr,vec3(uv,id-100.)); if(t.a<.5) discard; alb=t.rgb*t.rgb; if(tone>7.5){ glow=alb*(tone-8.); alb*=.12; } alb=mix(alb,duo(alb,.42),.45); rough=.5; }
  if((id<3.5||id>5.5)&&tone<7.5) alb*=tone;
  // slime at the water, then moss on whatever faces up and is never walked on
  float tide=smoothstep(.62,.0,vW.y-uSea+(vn(vW.xz*2.+vW.y*3.)-.5)*.35); if(id<2.5||id>10.5&&id<12.5||id>13.5&&id<14.5){ alb=mix(alb,vec3(.040,.045,.050),tide*.88); rough=mix(rough,.25,tide); float mo=smoothstep(.50,.82,n.y*.62+(1.-ao)*.34+(big-.5)*.75+(fine-.5)*.3)*step(.02,vX.y+1.); vec3 mt=texture(tArr,vec3(vW.xz*.6+vW.y*.3,7.)).rgb; alb=mix(alb,duo(mt*mt*.75,.55),mo*.9); rough=mix(rough,.95,mo); }
  nn=normalize(n+(F[0]*bump.x+F[1]*bump.y)*.6); vec4 tl=town(id>6.5&&id<7.5?vec3(vW.x,min(vW.y,4.6),vW.z):vW,n); float op=open(vW)*(1.-tl.a),sn=sunAt(vW+n*.10,.34,gl_FragCoord.xy); vec3 A=(amb(op,nn.y)*(id<.5||id>13.5&&id<14.5?1.6:1.25)+vec3(.012,.016,.030)*op)*ao; float nl=max(dot(nn,uSunD),0.);
  vec3 c=alb*(A+uSunC*sn*nl+(lamps(vW,nn,.15)+torch(vW-uRef,nn,0.)+tl.rgb*(.72+.28*nn.y))*(.35+.65*ao));
  vec3 rf=reflect(-V,nn); float fr=pow(1.-max(dot(nn,V),0.),4.),gs=(1.-rough)*(1.-rough); vec3 f0=mix(vec3(.045),min(alb*1.3+.05,vec3(.75)),metal); vec3 spec=seen(rf,op)*(f0+(1.-f0)*fr*.75)*gs*1.5*ao; spec+=uSunC*sn*pow(max(dot(nn,normalize(uSunD+V)),0.),mix(8.,160.,gs))*gs*.9*(f0*2.+.05); spec+=spark(vW,nn,V,mix(10.,120.,gs))*gs*(f0*2.+.08); spec+=tl.rgb*gs*(f0*.55+fr*.25)*ao; c+=spec; c+=glow;
  { /* what the brown water takes out on the way down */ if(vW.y<uSea){ float dp=uSea-vW.y,path=dp*(1.+1./max(V.y,.24)); c=c*exp(-path*vec3(.85,1.45,3.1))+(vec3(.010,.013,.017)*(amb(op,1.)*1.8))*(1.-exp(-path*2.2)); } }
  if(uFlip>.5){ float T=exp(-D*.0135); c=c*T+(amb(op,1.)*.9+uSunC*.10)*(1.-T); }
  gl_FragColor=vec4(c,1.); }`;
  // Glass you can see through: mostly what it reflects, a little of its own colour, rain marks. kin.x 21: water falling or running, which slides along uv.y
  const GLASS = `${BOGLIGHT.COMMON}
${SHARE}
void main(){ vec3 V=uCam-vW; float D=length(V); V/=D; vec3 n=normalize(vN); if(dot(n,V)<0.) n=-n; vec4 tl=town(vW,n); float op=open(vW)*(1.-tl.a*.8),f=pow(1.-max(dot(n,V),0.),3.);
  if(vK.x>20.5){ float y=vUv.y*1.3+uTime*vX.x,s=vn(vec2(vUv.x*9.,y*1.1))*.6+vn(vec2(vUv.x*23.,y*2.3+5.))*.4,e=smoothstep(.0,.16,vX.y)*1.,a=smoothstep(.34,.70,s)*.62*vK.y; vec3 c=vec3(.30,.36,.50)*(amb(op,1.)*2.2+uSunC*.35)+tl.rgb*.22; c*=.6+.9*smoothstep(.55,.8,s); gl_FragColor=vec4(c*a,a); return; }
  float d=smoothstep(.46,.92,vn(vUv*1.3+vK.w*9.)*.55+vn(vec2(vUv.x*8.,vUv.y*.9))*.45); vec3 c=seen(reflect(-V,n),op)*(.10+1.5*f)+vec3(.030,.036,.060)*(amb(op,1.)*2.+uSunC*.12)*(.5+d)+tl.rgb*.030; float a=.10+.42*f+.16*d; gl_FragColor=vec4(c,a*vK.y); }`;
  const fix = q => q.replace('/*TORCH*/', BOGLIGHT.TORCH).replace('uniform float uFlip;', 'uniform float uFlip,uRoom;');
  return { VERT, FRAG: fix(FRAG), GLASS: fix(GLASS) }; })();
// The rooms behind the windows: four back walls and four things that stand in front of them, and the sheet of small pictures
BOGMORE.push((pic, { S, R, rr, rgb, count }) => {
  const fill = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, TAU = Math.PI * 2, leaf = (g, x, y, a, l, w, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.ellipse(l / 2, 0, l / 2, w, 0, 0, TAU); g.fill(); g.restore(); }, pot = (g, x, y, s, c = '#5b4a8c') => { for (let i = 0; i < 16; i++) leaf(g, x, y - 8 * s, -1.57 + (i - 7.5) * .19 + rr(-.1, .1), rr(28, 52) * s, rr(3, 6) * s, [c, '#3f5a58', '#6d5aa0', '#33484e'][i % 4]); fill(g, '#cfcadb', x - 11 * s, y - 10 * s, 22 * s, 20 * s); };
  TOWNPIC.room = count(); const wall = (g, c) => { fill(g, c, 0, 0, S, S); const q = g.createLinearGradient(0, 0, 0, S); q.addColorStop(0, 'rgba(255,255,255,.14)'); q.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = q; g.fillRect(0, 0, S, S); fill(g, 'rgba(30,20,40,.5)', 0, 236, S, 20); };
  pic(false, g => { wall(g, '#a89cae'); for (const y of [44, 92, 140]) { fill(g, '#5b4c5e', 26, y + 34, 204, 5); for (let x = 30; x < 222;) { const w = rr(5, 14), h = rr(14, 32); fill(g, ['#7a5a9c', '#c9a070', '#4b5a8c', '#d7d2e0', '#8c4f5c', '#3b3550'][R() * 6 | 0], x, y + 34 - h, w, h); x += w + (R() < .2 ? 12 : 1.5); } } fill(g, '#dcd6e4', 30, 196, 196, 42); for (let i = 1; i < 4; i++) fill(g, '#8a8196', 30 + i * 49, 196, 2, 42); });
  pic(false, g => { wall(g, '#b3a79f'); fill(g, '#e4e0ea', 18, 150, 220, 12); fill(g, '#8d8398', 18, 162, 220, 76); for (let i = 0; i < 5; i++) fill(g, '#5d5470', 18 + i * 44, 164, 2, 72); fill(g, '#d9d4e2', 18, 46, 92, 60); fill(g, '#8d8398', 63, 46, 2, 60); fill(g, '#1f2a5c', 146, 56, 70, 44); g.strokeStyle = '#8fb0ff'; g.beginPath(); for (let i = 0; i < 60; i++) g.lineTo(151 + i, 78 + Math.sin(i * .3) * 9); g.stroke(); for (const x of [40, 78, 190]) { g.fillStyle = ['#7a5a9c', '#c08a58', '#cfd0ea'][x % 3]; g.beginPath(); g.ellipse(x, 140, 12, 12, 0, 0, TAU); g.fill(); } pot(g, 226, 150, .8); });
  pic(false, g => { wall(g, '#94889f'); for (let i = 0; i < 3; i++) { fill(g, '#3a3048', 30 + i * 70, 50, 54, 70); fill(g, ['#6d5bb0', '#b07a5a', '#5f86b0'][i], 34 + i * 70, 54, 46, 62); g.fillStyle = 'rgba(240,230,255,.5)'; g.beginPath(); g.arc(57 + i * 70, 84, 9 + i * 4, 0, TAU); g.fill(); } fill(g, '#61508c', 20, 176, 216, 40); fill(g, '#7a66ac', 20, 160, 216, 22); fill(g, '#b99ad0', 48, 164, 34, 26); fill(g, '#d0a878', 170, 164, 34, 26); });
  pic(false, g => { wall(g, '#a7a3b4'); fill(g, '#57506c', 60, 30, 136, 210); for (let i = 0; i < 13; i++) { fill(g, '#cfcbdc', 64 + i * 10, 220 - i * 15, 60, 6); fill(g, '#8a84a0', 64 + i * 10, 226 - i * 15, 3, 14); } pot(g, 30, 236, 1.3); pot(g, 228, 236, 1.1, '#8a5aa0'); });
  const clear = f => pic(true, g => { g.clearRect(0, 0, S, S); f(g); });
  clear(g => { pot(g, 52, 244, 1.7); pot(g, 206, 246, 1.35, '#8a5aa0'); for (const x of [90, 150]) { g.strokeStyle = '#3a3048'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 40); g.stroke(); for (let i = 0; i < 12; i++) leaf(g, x, 46, 1.57 + (i - 5.5) * .28, rr(24, 50), 4, i % 2 ? '#3f5a58' : '#6d5aa0'); } });
  clear(g => { fill(g, '#4b3e58', 40, 196, 176, 10); for (const x of [52, 196]) fill(g, '#3a3048', x, 206, 8, 50); g.fillStyle = '#2f2838'; g.beginPath(); g.ellipse(96, 128, 15, 18, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(62, 200); g.quadraticCurveTo(64, 150, 96, 148); g.quadraticCurveTo(130, 150, 130, 200); g.fill(); fill(g, '#fff0d4', 160, 166, 22, 24); fill(g, '#5a4c68', 168, 190, 6, 7); });
  clear(g => { fill(g, '#574a70', 140, 168, 90, 88); fill(g, '#74649a', 140, 156, 90, 20); fill(g, '#d8d2e4', 30, 120, 6, 136); g.fillStyle = '#ffe6bc'; g.beginPath(); g.moveTo(12, 122); g.lineTo(54, 122); g.lineTo(44, 90); g.lineTo(22, 90); g.fill(); pot(g, 84, 250, 1.1); });
  clear(g => { g.strokeStyle = '#4b3e58'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 210); g.lineTo(S, 210); g.stroke(); for (let x = 10; x < S; x += 24) { g.beginPath(); g.moveTo(x, 210); g.lineTo(x, S); g.stroke(); } pot(g, 130, 214, 1.2, '#8a5aa0'); pot(g, 40, 214, .9); pot(g, 214, 214, 1); });
});
