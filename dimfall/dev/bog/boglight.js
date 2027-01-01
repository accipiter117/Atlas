// Daylight in the bog. The sun never moves, so where its light falls is worked out once, from above, for the whole map: BLOCK draws how high the
// highest thing is along every sunbeam. Ground, water, leaves and the air itself then all ask the same picture whether the sun reaches them
'use strict';
const BOGLIGHT = (() => {
  const COMMON = `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform sampler2D tSun,tLid,tH; uniform vec4 uMap; uniform vec4 uSunB; uniform vec3 uSunD,uSunC; uniform float uTime; uniform vec3 uCam; uniform float uSea; uniform vec3 uRef; uniform vec4 uBL[6]; uniform vec3 uBC[6];
float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
uniform sampler2D tN; float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture2D(tN,(i+f+.5)/256.).r; }
float landH(vec2 p){ return texture2D(tH,(p-uMap.xy+.5)/uMap.zw).r; }
// How much of the sky the leaves cover, 0 to 1, and how that opens out as you go up through them
// Over the town hangs its own smoke and steam, and hardly any day gets down through it. uGloom: how far he is under it himself
uniform float uGloom; float pall(vec2 p){ return max(texture2D(tLid,(p-uMap.xy+.5)/uMap.zw).b,uGloom*.72); }
float open(vec3 w){ vec4 t=texture2D(tLid,(w.xz-uMap.xy+.5)/uMap.zw); return mix(exp(-t.r*3.8),1.,smoothstep(5.,19.,w.y))*(1.-.74*max(t.b,uGloom*.72)); }
vec2 beam(vec3 w){ return ((w.xz-uSunD.xz/uSunD.y*w.y)-uSunB.xy)/uSunB.zw; }
float top(vec2 u){ return texture2D(tSun,u).r*31.-4.; }
float sun1(vec3 w,float bias){ return top(beam(w))>w.y+bias?0.:1.-.86*pall(w.xz); }
float sunAt(vec3 w,float bias,vec2 px){ vec2 u=beam(w); float o=max(top(u)-w.y,0.),r=(.05+o*.011),a=hh(px)*6.283,s=0.; for(int i=0;i<5;i++){ float g=a+float(i)*2.4,d=r*sqrt((float(i)+.5)/5.); s+=top(u+vec2(cos(g),sin(g))*d/uSunB.zw)>w.y+bias?0.:1.; } return s/5.*(1.-.90*pall(w.xz)); }
vec3 skyc(vec3 d){ float h=max(d.y,0.),s=max(dot(d,uSunD),0.); vec3 c=mix(vec3(.118,.126,.225),vec3(.036,.038,.088),smoothstep(0.,.55,h)); c+=vec3(.52,.58,1.)*(pow(s,5.)*.045+pow(s,40.)*.10+pow(s,700.)*1.4); return c*.92*mix(vec3(1.),vec3(.25,.31,.47),uGloom); }
// Every world keeps to two colours and the shades between them. Here blue and purple. m: 0 blue, 1 purple
vec3 duo(vec3 a,float m){ float l=dot(a,vec3(.36,.48,.16)); return mix(l*mix(vec3(.62,.80,1.45),vec3(1.14,.62,1.48),clamp(m,0.,1.)),a,.05); }
// Fires and lamps standing in the world
vec3 lamps(vec3 w,vec3 n,float wrap){ vec3 c=vec3(0.); for(int i=0;i<6;i++){ if(uBL[i].w<=0.) continue; vec3 L=uBL[i].xyz-w; float d2=dot(L,L); if(d2>uBL[i].w*uBL[i].w) continue; L/=sqrt(d2)+1e-4; c+=uBC[i]*max(mix(dot(n,L),.6,wrap),0.)/(d2+.5)*(1.-sqrt(d2)/uBL[i].w); } return c; }
uniform sampler2D tTown,tDeck; uniform vec4 uTownB,uDeckB,uCut;
// A settlement's own light, worked out once from above (town/kit.js): rgb is what its lamps give, a says there is a room over this spot. Rooms stand between 1.42 and 4.7 m
float cutAt(vec3 w){ vec2 p=w.xz-vec2(-329.,36.); if(uCut.w<.5||abs(p.x)>7.3||p.y<-25.||p.y>30.||w.y<.9||w.y>9.35) return 1.; float k=p.y<6.?(p.y<-18.&&w.y<5.3?1.:uCut.x):w.y<5.35?uCut.y:uCut.z; return mix(.05,1.,k); } vec4 town(vec3 w,vec3 n){ if(uDeckB.z>1.){ vec2 e=(w.xz+n.xz*.3-uDeckB.xy)/uDeckB.zw; if(e.x>.002&&e.y>.002&&e.x<.998&&e.y<.998){ float y=w.y+n.y*.12,l=y<5.3?0.:y<9.3?1.:2.; vec4 t=texture2D(tDeck,vec2(e.x,(e.y+l)/3.)); t.rgb*=t.rgb*6.*cutAt(w); float rm=smoothstep(.4,.6,t.a); t.rgb*=mix(exp(-max(y-11.,0.)*.25)*step(-3.,y),1.,rm); t.a=rm*.95; return t; } } vec2 u=(w.xz+n.xz*.3-uTownB.xy)/uTownB.zw; if(uTownB.z<1.||u.x<.002||u.y<.002||u.x>.998||u.y>.998) return vec4(0.); vec4 t=texture2D(tTown,u); t.rgb*=t.rgb*6.; float up=step(1.42,w.y)*step(w.y,4.7),rm=smoothstep(.4,.6,t.a); t.rgb*=mix(exp(-max(w.y-2.7,0.)*.62),up*mix(1.,.45,smoothstep(2.9,4.4,w.y)),rm); t.a=rm*mix(.55*step(w.y,1.42),.93,up); return t; }
vec3 amb(float op,float up){ return mix(vec3(.0085,.0120,.0230),vec3(.062,.086,.140),op*op*.9+op*.1)*(.62+.38*up); }`;
  // His torch and the flash of a gun, from the game's own numbers
  const TORCH = `${GLSL_LIGHT.replace(/uniform vec3 uSP[^\n]*\n/, '').replace(/uniform vec3 uLP\[5\][^\n]*\n/, '').replace(/uniform vec3 uGP[\s\S]*?\nfloat gc[^\n]*\n/, '').replace(/uniform vec3 uFP[^\n]*\n/, 'uniform vec3 uFP[4],uFC[4];\n').replace(/bool inbox[^\n]*\n/, '')}
vec3 torch(vec3 w,vec3 n,float wrap){ vec3 c=vec3(0.); float cv=uTC.r>0.?cone(w):0.; if(cv>0.){ vec3 L=uTP-w; float d2=dot(L,L); L/=sqrt(d2); c+=uTC*cv*torchVis(w,.06+.01*sqrt(d2))/(d2*.55+2.2)*max(mix(dot(n,L),.6,wrap),0.); } for(int i=0;i<4;i++){ if(uFC[i].x+uFC[i].z>0.){ vec3 L=uFP[i]-w; float d2=dot(L,L); L/=sqrt(d2)+1e-4; c+=uFC[i]/(d2+1.6)*exp(-d2*.0012)*max(mix(dot(n,L),.6,.14+.8*wrap),0.); } } return c; }`;
  // Everything solid: ground, trunks, leaves, reeds
  const VERT = `
attribute vec3 kin; varying vec3 vW,vN; varying vec2 vUv; varying vec4 vK; uniform float uTime,uPx; uniform vec2 uRes; uniform vec4 uMe; uniform vec3 uCam; uniform float uSea;
#ifdef PLANT
attribute vec4 iP,iS;
#endif
#ifdef GROUND
attribute vec4 mixw; varying vec4 vM;
#endif
void main(){ vec3 p=position,n=normal; vUv=uv; float sway=0.;
#ifdef PLANT
  float c=cos(iP.w),s=sin(iP.w); vec3 q=vec3(p.x*iS.x,p.y*iS.y,p.z*iS.x); q=vec3(q.x*c-q.z*s,q.y,q.x*s+q.z*c); n=vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c); vec4 w=vec4(iP.xyz+q,1.); w.y+=modelMatrix[3].y; vK=vec4(floor(iS.z),kin.y,floor(fract(iS.z)*10.+.5)/10.,iS.w*kin.z); sway=kin.y*p.y*p.y*iS.y;
  vec2 d=w.xz-uMe.xz; float l=length(d)+.01,k=(1.-smoothstep(.25,1.15,l))*step(.12,p.y)*uMe.w; w.xz+=d/l*k*.55*p.y; w.y-=k*.35*p.y*iS.y; /* pushed aside where he walks */
#else
  vec4 w=modelMatrix*vec4(p,1.); n=normalize(mat3(modelMatrix)*n); float id=fract(modelMatrix[3].x*.37+modelMatrix[3].z*.73); vK=vec4(kin.x,kin.y,id,kin.z*(.86+.28*id)); sway=kin.y;
#endif
#ifdef GROUND
  vM=mixw;
#endif
  #ifdef PLANT
  if(vK.x>12.5&&vK.x<13.5) w.y+=uSea;
#endif
  if(sway>0.){ float g=uTime*.8+w.x*.21+w.z*.17; w.x+=sway*(sin(g)*.22+sin(g*2.7+w.z)*.06); w.z+=sway*(sin(g*.83+1.7)*.16+sin(g*2.3+w.x)*.05); }
  vW=w.xyz; vN=n; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const FRAG = `${COMMON}
varying vec3 vW,vN; varying vec2 vUv; varying vec4 vK; uniform sampler2DArray tArr; uniform float uFlip;
/*TORCH*/
#ifdef GROUND
varying vec4 vM;
#endif
// What the brown water does to light on its way down and back
vec3 tea(vec3 c,vec3 w,vec3 V,float op,float sn){ if(w.y>=uSea) return c; float dp=uSea-w.y,path=dp*(1.+1./max(V.y,.24)); vec3 k=exp(-path*vec3(.85,1.45,3.1)); return c*k+(vec3(.010,.013,.017)*(amb(op,1.)*1.8+uSunC*sn*.32))*(1.-exp(-path*2.2)); }
void main(){ if(uFlip>.5&&vW.y<uSea+.02) discard; vec3 V=uCam-vW; float D=length(V); V/=D; float lay=floor(vK.x+.5); vec3 n=normalize(vN);
#ifdef GROUND
  lay=0.; vec2 g=vW.xz; vec4 m=vM; float a1=vn(g*.7)-.5,a2=vn(g*3.1)-.5; m+=vec4(a1*.5+a2*.4,a2*.7-a1*.4,-a2*.6,a1*.3)*step(.02,m); m=max(m,0.); m=pow(m,vec4(3.)); m/=dot(m,vec4(1.))+1e-4; vec3 t=vec3(0.);
  if(m.x>.03) t+=m.x*texture(tArr,vec3(g*.37,6.)).rgb; if(m.y>.03) t+=m.y*texture(tArr,vec3(g*.41,7.)).rgb; if(m.z>.03) t+=m.z*texture(tArr,vec3(g*.33,8.)).rgb; if(m.w>.03) t+=m.w*texture(tArr,vec3(g*.29+vW.y*.2,16.)).rgb; vec3 alb=duo(t*t,m.x*.30+m.y*(.35+.5*vn(g*.11+3.))+m.z*.62+m.w*.25)*(.62+.6*vn(g*.19)); float leafy=0.,trans=0.;
#else
  vec4 t=texture(tArr,vec3(vUv,lay)); bool see=lay>1.5&&lay<5.5||lay>8.5&&lay<15.5||lay>16.5; if(see&&t.a<mix(.5,.26,smoothstep(8.,60.,D))) discard; if(see&&D<1.5&&hh(gl_FragCoord.xy)>smoothstep(.35,1.5,D)) discard; /* never a wall of leaf across his eyes */ vec3 alb=t.rgb*t.rgb*vK.w; { float m=.25+.2*vK.z;
#ifdef PURPLE
  if(lay>1.5&&lay<4.5) m=.92; if(lay>4.5&&lay<5.5) m=.6;
#else
  if(lay>1.5&&lay<4.5) m=.05+.16*vK.z;
#endif
  if(lay>8.5&&lay<11.5) m=.05+.4*vK.z*vK.z; if(lay>11.5&&lay<12.5) m=t.r>t.g*1.15?1.:.22; if(lay>12.5&&lay<13.5) m=vK.z>.55?.95:.1; if(lay>13.5&&lay<14.5) m=.55; if(lay>16.5&&lay<17.5) m=.5;
  if(lay<14.5||lay>15.5&&lay<17.5) alb=duo(alb,m); if(lay>18.5) alb=mix(alb,duo(alb,lay>20.5&&lay<21.5?.85:.42),.8)*(lay<19.5?.95:1.); /* seed bags keep their own colour: small, and there are few */ } float leafy=see?1.:0.,trans=see?(lay<3.5||lay>8.5&&lay<13.?1.:.30):0.;
  
  if(leafy<.5){ /* slime and a tide mark on whatever stands in the water, moss on what faces up */ float tide=smoothstep(.85,.0,vW.y-uSea+(vn(vW.xz*2.+vW.y*3.)-.5)*.5); alb=mix(alb,alb*.34,tide); float mo=(lay>17.5?.12:1.)*smoothstep(.30,.85,n.y+(vn(vW.xz*3.1+vW.y*2.)-.5)*.9)*smoothstep(-.1,.3,vW.y-uSea); vec3 mt=texture(tArr,vec3(vW.xz*.6+vW.y*.3,7.)).rgb; alb=mix(alb,duo(mt*mt*.8,.55),mo*.85); }
#endif
  if(dot(n,V)<0.&&leafy<.5) n=-n; vec4 tl=town(vW,n); float op=open(vW)*(1.-tl.a),sn=sunAt(vW+n*.06,leafy>.5?.32:lay>18.5?.45:.17,gl_FragCoord.xy); float nl=dot(n,uSunD),lit=leafy>.5?.30+.70*max(nl,0.):max(nl,0.); if(leafy>.5&&vW.y<2.6) lit=.55+.25*max(n.y,0.);
#ifdef PLANT
  float root=smoothstep(0.,.55,vUv.y); if(lay<12.5||lay>13.5){ alb*=mix(.36,1.,root); op*=mix(.35,1.,root); }
#endif
  vec3 c=alb*(amb(op,n.y)*1.25+uSunC*sn*lit);
  if(trans>0.){ float f=pow(max(dot(-V,uSunD),0.),2.5); c+=alb*alb*vec3(1.7,1.8,1.7)*uSunC*sn*(.10+1.25*f)*trans; c+=alb*vec3(.8,.9,.9)*amb(op,1.)*(.3+.9*max(-V.y,0.))*trans; } /* light through a leaf */
  c+=alb*(lamps(vW,n,leafy*.7)+torch(vW-uRef,n,leafy)+tl.rgb*(.72+.28*n.y)); if(lay>17.5&&lay<18.5){ float gl=smoothstep(.42,.75,t.b); c+=vec3(.10,.26,.62)*gl*gl*(.55+.35*sin(uTime*.7+vK.z*9.)); } float wet=leafy>.5?.035:smoothstep(.42,.02,vW.y-uSea)*.55+.03; vec3 H=normalize(uSunD+V); c+=uSunC*sn*wet*pow(max(dot(n,H),0.),34.)*.34; c+=skyc(reflect(-V,n))*wet*op*.22*pow(1.-max(dot(n,V),0.),3.);
  c=tea(c,vW,V,op,sn);
  if(uFlip>.5){ float T=exp(-D*.0135); c=c*T+(amb(op,1.)*.9+uSunC*.10)*(1.-T); }
  gl_FragColor=vec4(c,1.); }`;
  // The sun's own view of the map
  const BVERT = `attribute vec3 kin; varying vec2 vUv; varying float vY,vL; uniform vec3 uSunD; uniform vec4 uSunB;
#ifdef PLANT
attribute vec4 iP,iS;
#endif
void main(){ vUv=uv;
#ifdef PLANT
  float c=cos(iP.w),s=sin(iP.w); vec3 q=vec3(position.x*iS.x,position.y*iS.y,position.z*iS.x); vec4 w=vec4(iP.xyz+vec3(q.x*c-q.z*s,q.y,q.x*s+q.z*c),1.); vL=floor(iS.z);
#else
  vec4 w=modelMatrix*vec4(position,1.); vL=kin.x;
#endif
  vY=w.y; vec2 u=((w.xz-uSunD.xz/uSunD.y*w.y)-uSunB.xy)/uSunB.zw; gl_Position=vec4(u*2.-1.,0.,1.); }`;
  const BLOCK = `precision highp float; precision highp sampler2DArray; varying vec2 vUv; varying float vY,vL; uniform sampler2DArray tArr; void main(){ float l=floor(vL+.5); if((l>1.5&&l<5.5||l>8.5&&l<15.5||l>16.5)&&texture(tArr,vec3(vUv,l)).a<.5) discard; gl_FragColor=vec4((vY+4.)/31.,0.,0.,1.); }`;
  const WVERT = `varying vec3 vW; uniform float uSea,uTime; uniform sampler2D tLid; uniform vec4 uMap; void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y=uSea; float k=texture2D(tLid,(w.xz-uMap.xy+.5)/uMap.zw).g; w.y+=k*(sin(length(w.xz)*.33-uTime*.9)*1.5+sin(w.x*.13+w.z*.09-uTime*.6)*.7); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const WATER = `${COMMON}
varying vec3 vW; uniform sampler2D tRefl; uniform sampler2DArray tArr; uniform vec2 uRes; uniform vec4 uRip[10]; uniform vec4 uMe;
/*TORCH*/
float landK(vec2 p){ return texture2D(tLid,(p-uMap.xy+.5)/uMap.zw).g; }
float still(vec2 p){ return vn(p*.9+uTime*vec2(.11,.07))*.5+vn(p*2.3-uTime*vec2(.09,.16))*.3+vn(p*6.1+uTime*vec2(.2,-.13))*.2; }
void main(){ vec2 g=vW.xz; float gh=landH(g); if(gh>uSea+.03) discard; vec3 V=uCam-vW; float D=length(V); V/=D; float dp=max(uSea-gh,0.),op=open(vec3(g.x,0.,g.y)),sn=sunAt(vec3(g.x,uSea+.02,g.y),.16,gl_FragCoord.xy);
  float e=.07; float s0=still(g); vec2 r=vec2(still(g+vec2(e,0.))-s0,still(g+vec2(0.,e))-s0)/e*mix(.012,.034,op)*(1.-smoothstep(20.,90.,D)*.6);
  // Rings: from him, and now and then from gas coming up out of the mud
  for(int i=0;i<10;i++){ if(uRip[i].w<=0.) continue; vec2 q=g-uRip[i].xy; float l=length(q),t=uRip[i].z,k=l-t*1.15; r+=q/(l+.05)*sin(k*13.)*exp(-k*k*9.)*uRip[i].w*exp(-t*.9)*.22; }
  { vec2 c=floor(g/3.4),f=g-(c+.5)*3.4; float h=hh(c),t=mod(uTime*.23+h*17.,9.+h*8.); if(t<1.&&h>.55&&dp>.35){ vec2 o=(vec2(hh(c+7.),hh(c+3.))-.5)*1.6,q=f-o; float l=length(q),k=l-t*1.1; r+=q/(l+.05)*sin(k*16.)*exp(-k*k*16.)*.16*(1.-t); } }
  // Green scum on still, shaded shallows, drawn apart by the deep water and by anybody wading through it
  float far=length(g-uMe.xz),q=vn(g*.075)*.62+vn(g*.31+5.)*.26+vn(g*1.7)*.12,rd=abs(vn(g*.23+11.)-.5)+abs(vn(g*.61)-.5)*.5,sc=smoothstep(.585,.635,q+.06*(1.-op)-smoothstep(.9,1.7,dp)*.5)*smoothstep(.05,.10,rd); float cut=smoothstep(.25,.85,far+(vn(g*5.)-.5)*.5); sc*=mix(cut,1.,1.-uMe.w); float gr=hh(floor(g*21.)); sc*=step(.34+.42*(1.-sc),vn(g*3.3+3.)*.45+vn(g*9.)*.3+gr*.25+sc*.10);
  vec3 n=normalize(vec3(r.x,1.,r.y)); float c=max(dot(n,V),0.),F=.05+.95*pow(1.-c,3.3); F*=smoothstep(0.,.09,dp)*.6+.4;
  vec2 uv=gl_FragCoord.xy/uRes; uv.x+=n.x*.35/(1.+D*.05); uv.y+=n.z*.5/(1.+D*.05)-.002; vec3 rf=texture2D(tRefl,clamp(uv,.002,.998)).rgb; rf*=vec3(.95,.93,.86);
  vec3 col=rf*F; float a=F; vec3 H=normalize(uSunD+V); col+=uSunC*sn*pow(max(dot(normalize(vec3(r.x*2.6,1.,r.y*2.6)),H),0.),420.)*1.3*(1.-sc);
  // Dust and pollen lying on it, so sunlight shows on the surface even where the water is black
  float film=smoothstep(.45,.75,vn(g*.5+uTime*.01)*.6+vn(g*3.+1.)*.4); vec3 dust=vec3(.055,.062,.075)*(uSunC*sn*.42+amb(op,1.)*.7); float fa=(.015+.10*film*film)*(1.-sc); col=mix(col,dust,fa); a=mix(a,1.,fa);
  float v=vn(g*13.)*.35+gr*.65,clot=smoothstep(.35,.75,vn(g*1.9+20.)*.6+vn(g*5.3)*.4); vec3 weed=mix(vec3(.022,.030,.020),vec3(.060,.070,.040),v)*mix(1.15,.34,clot); weed=weed*(amb(op,1.)*1.3+uSunC*sn*uSunD.y*.92); weed=duo(weed,.2+.5*vn(g*.05)); col=mix(col,weed,sc); a=mix(a,1.,sc); { vec3 lt=town(vec3(g.x,uSea,g.y),vec3(0.)).rgb*.8+lamps(vec3(g.x,uSea,g.y),n,.5)+torch(vec3(g.x,uSea,g.y)-uRef,n,0.); col+=lt*(vec3(.02,.03,.05)+sc*.06+F*.10); } { float k=landK(g); if(k>.01){ float cr=smoothstep(.62,.86,sin(length(g)*.33+vn(g*.03)*7.-uTime*.9)*.5+.5)*vn(g*.9-uTime*vec2(.4,.1)); col=mix(col,vec3(.16,.22,.36)*(amb(1.,1.)*2.+uSunC*.5),cr*k*.9); a=mix(a,1.,cr*k); } } gl_FragColor=vec4(col,a); }`;
  const QUAD = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
  // The air: haze that the sun lights only where it gets through, thicker and whiter low over the water
  const AIR = `${COMMON}
varying vec2 vUv; uniform sampler2D tScene,tDepth; uniform mat4 uInv; uniform float uHaze,uUnder,uLift; uniform vec4 uSmk[2]; uniform vec2 uSmkD;
/*TORCH*/
void main(){ vec4 c4=texture2D(tScene,vUv); vec3 c=c4.rgb; float z=texture2D(tDepth,vUv).r; vec4 q=uInv*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 w=q.xyz/q.w,d=w-uCam; float D=length(d); d/=D; bool sky=z>=.99999; if(sky) D=230.;
  if(sky){ c=skyc(d); vec2 p=d.xz/(d.y+.16); float n=vn(p*1.3+uTime*.004)*.55+vn(p*3.1)*.3+vn(p*7.)*.15; c=mix(c,vec3(.075,.098,.150)*mix(vec3(1.),vec3(.25,.31,.47),uGloom),smoothstep(.40,.80,n)*.75*smoothstep(.02,.3,d.y));
    vec3 pd=normalize(vec3(.62,.52,-.60)); if(dot(d,pd)>.9){ vec3 a1=normalize(cross(pd,vec3(0.,1.,0.))),a2=cross(a1,pd); vec2 v=vec2(dot(d,a1),dot(d,a2))/.17; float r=length(v),b=smoothstep(1.,.985,r),l=smoothstep(-.35,.8,dot(vec3(v,sqrt(max(1.-r*r,0.))),normalize(vec3(-.7,.45,.35)))); c+=vec3(.50,.66,1.)*b*l*.09*(.9+.1*sin(v.y*21.+sin(v.x*5.))); } }
  if(uUnder>.5){ float T=exp(-D*1.5); c=c*vec3(.34,.36,.8)*T+vec3(.008,.009,.024)*(1.-T)*(1.+3.*max(d.y,0.)); if(c.b>c.r){ c.r=min(c.r,c.b*.80); c.g=min(c.g,c.r*.46+c.b*.37); } c*=uLift; gl_FragColor=vec4(sqrt(clamp(c/4.,0.,1.)),step(.5,c4.a)); return; }
  float mu=dot(d,uSunD),ph=.10+.30*pow(max(mu*.5+.5,0.),4.)+.42*pow(max(mu,0.),18.),j=hh(gl_FragCoord.xy+fract(uTime*.7)*173.),T=1.,p0=0.; vec3 S=vec3(0.); float F=min(D,170.);
  for(int i=0;i<18;i++){ float t=F*pow((float(i)+1.)/18.,1.75),dt=t-p0,m=p0+dt*j; p0=t; vec3 p=uCam+d*m; p.y=max(p.y,uSea); float low=exp(-max(p.y-uSea,0.)/1.5),nz=vn(p.xz*.055+uTime*vec2(.03,.012))*.65+vn(p.xz*.19-uTime*.02)*.35,rho=(.0095+.0065*exp(-p.y/9.)+low*.050*max(nz-.30,0.))*uHaze; float s=exp(-rho*dt),op=open(p); float vis=sun1(p,.2); if(p.y>27.) vis=1.; vec4 tl=town(p,vec3(0.)); S+=T*(1.-s)*((uSunC*vis*ph*.72+amb(op,1.)*.92+vec3(.0016,.0026,.0060))*(1.-tl.a)+tl.rgb*.20); T*=s; }
  if(c4.a<.5) S*=.15; c=c*T+S;
  // Smoke and steam: a ball of it, thick in the middle, lit by whatever lights the place it is in
  for(int i=0;i<2;i++){ vec4 k=uSmk[i]; if(k.w<=.1) continue; vec3 m=k.xyz+vec3(0.,uRef.y,0.),o=uCam-m; float b=dot(o,d),e=b*b-dot(o,o)+k.w*k.w; if(e<=0.) continue; e=sqrt(e); float a=max(-b-e,0.),f=min(e-b,D); if(f<=a) continue; float s=(f-a)/8.,od=0.,sh=0.; for(int g=0;g<8;g++){ vec3 p=o+d*(a+(float(g)+j)*s); float n=vn(p.xz*1.15+p.y*1.3+uTime*vec2(.22,-.16))*.6+vn(p.zy*2.7-uTime*.35)*.4,q=smoothstep(1.,.30,length(p)/k.w+(n-.5)*.85)*s; od+=q; sh+=q*(.45+.9*n); } float al=1.-exp(-od*1.7*(i==0?uSmkD.x:uSmkD.y)); vec3 w1=uCam+d*min((a+f)*.5,D); vec4 tl=town(w1,vec3(0.)); c=mix(c,(min(tl.rgb*.20,vec3(.55))+(amb(open(w1),1.)*1.1)*(1.-tl.a)+vec3(.006,.008,.014))*(sh/max(od,.001)),al); }
  if(uTC.r>0.){ float M=min(D,18.),s=M/12.,g=0.; for(int i=0;i<12;i++){ vec3 p=uCam-uRef+d*(float(i)+j)*s; float k=cone(p); if(k>0.){ vec3 r=p-uTP; g+=k/(dot(r,r)+.9); } } c+=uTC*g*s*.0095; } for(int i=0;i<6;i++){ if(uBL[i].w<=0.) continue; vec3 L=uBL[i].xyz-uCam; float p=dot(L,d),h=sqrt(max(dot(L,L)-p*p,0.)+.03); c+=uBC[i]*.010*(atan((D-p)/h)+atan(p/h))/h*exp(-h*.45)*exp(-.012*max(p,0.)); }
  if(c.b>c.r){ c.r=min(c.r,c.b*.80); c.g=min(c.g,c.r*.46+c.b*.37); } c*=uLift; gl_FragColor=vec4(sqrt(clamp(c/4.,0.,1.)),step(.5,c4.a)); }`;
  const MOTEV = `attribute vec3 seed; uniform float uTime,uPx; uniform vec3 uCam; varying vec3 vW; varying float vA; void main(){ vec3 p=seed*vec3(22.,7.,22.)+vec3(sin(uTime*.21+seed.y*40.)*.6,sin(uTime*.33+seed.x*50.)*.35-uTime*.02,cos(uTime*.17+seed.z*60.)*.6); p.xz=mod(p.xz-uCam.xz+11.,22.)-11.+uCam.xz; p.y=mod(p.y,7.)+max(uCam.y-3.,.06); vW=p; vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; float d=-v.z; vA=smoothstep(11.,5.,length(p.xz-uCam.xz))*smoothstep(.3,1.2,d); gl_PointSize=clamp(uPx*.011/max(d,.2),1.,3.); }`;
  const MOTE = `${COMMON} varying vec3 vW; varying float vA; void main(){ float s=sun1(vW,.2); if(s*vA<.05) discard; float mu=max(dot(normalize(vW-uCam),uSunD),0.); gl_FragColor=vec4(uSunC*(.10+.9*pow(mu,3.))*s*vA,0.); }`;
  const T = q => q.replace('/*TORCH*/', TORCH);
  // People and things from the game, lit by this place's light in place of their own
  const FOLK = f => f.replace('uniform float uThin;', `uniform float uThin; uniform sampler2D tSun,tLid; uniform vec4 uMap,uSunB; uniform vec3 uSunD,uSunC,uRef; uniform float uSea; uniform vec4 uBL[6]; uniform vec3 uBC[6]; uniform sampler2D tTown,tDeck; uniform vec4 uTownB,uDeckB,uCut; ${COMMON.match(/float cutAt\([^\n]*/)[0]}
uniform float uGloom; float bPall(vec2 p){ return max(texture2D(tLid,(p-uMap.xy+.5)/uMap.zw).b,uGloom*.72); } float bOpen(vec3 w){ vec4 t=texture2D(tLid,(w.xz-uMap.xy+.5)/uMap.zw); return mix(exp(-t.r*3.8),1.,smoothstep(5.,19.,w.y))*(1.-.74*max(t.b,uGloom*.72)); } float bSun(vec3 w){ vec2 u=((w.xz-uSunD.xz/uSunD.y*w.y)-uSunB.xy)/uSunB.zw,e=vec2(.35)/uSunB.zw; float s=0.; for(int i=0;i<4;i++){ vec2 o=vec2(float(i)-1.5,mod(float(i)*2.+.5,4.)-2.)*e; s+=texture2D(tSun,u+o).r*31.-4.>w.y+.25?0.:1.; } return s*.25*(1.-.90*bPall(w.xz)); }`).replace(/vec3 c=alb\*\(vec3\(\.30[^;]*;/, `vec3 bw=vW+uRef; vec4 btl=town(bw,vec3(0.)); float bo=bOpen(bw)*(1.-btl.a),bs=bSun(bw); vec3 c=alb*(mix(vec3(.0085,.0120,.0230),vec3(.062,.086,.140),bo*bo*.9+bo*.1)*(.75+.5*n.y)*2.1+uSunC*bs*max(dot(n,uSunD),0.)*1.25+vec3(.010,.014,.024)*max(dot(n,V),0.)); for(int i=0;i<6;i++){ if(uBL[i].w<=0.) continue; vec3 L=uBL[i].xyz-bw; float d2=dot(L,L); if(d2>uBL[i].w*uBL[i].w) continue; L/=sqrt(d2)+1e-4; c+=alb*uBC[i]*max(mix(dot(n,L),.6,.25),0.)/(d2+.5)*(1.-sqrt(d2)/uBL[i].w); } c+=alb*mix(vec3(dot(btl.rgb,vec3(.34,.42,.24))),btl.rgb,btl.r>btl.b?.25:.7)*(.66+.22*n.y); /* warm lamps must not turn his coat yellow */ if(bw.y<uSea&&uMine<.5) c*=exp(-(uSea-bw.y)*vec3(2.6,2.2,1.7));`).replace('gl_FragColor=vec4(sqrt(clamp(c/4.,0.,1.)),uMine>.5?0.:1.-refl*.9);', 'gl_FragColor=vec4(c,uMine>.5?0.:1.);');
  return { COMMON, TORCH, FOLK, VERT, FRAG: T(FRAG), BVERT, BLOCK, WVERT, WATER: T(WATER), QUAD, AIR: T(AIR), MOTEV, MOTE }; })();
