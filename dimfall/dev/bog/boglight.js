// Daylight in the bog. The sun never moves, so where its light falls is worked out once, from above, for the whole map: BLOCK draws how high the
// highest thing is along every sunbeam. Ground, water, leaves and the air itself then all ask the same picture whether the sun reaches them
'use strict';
const BOGLIGHT = (() => {
  const COMMON = `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform sampler2D tSun,tLid,tH; uniform vec4 uMap; uniform vec4 uSunB; uniform vec3 uSunD,uSunC; uniform float uTime; uniform vec3 uCam;
float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
uniform sampler2D tN; float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture2D(tN,(i+f+.5)/256.).r; }
float landH(vec2 p){ return texture2D(tH,(p-uMap.xy+.5)/uMap.zw).r; }
// How much of the sky the leaves cover, 0 to 1, and how that opens out as you go up through them
float open(vec3 w){ float l=texture2D(tLid,(w.xz-uMap.xy+.5)/uMap.zw).r*4.; return mix(exp(-l*.95),1.,smoothstep(5.,19.,w.y)); }
vec2 beam(vec3 w){ return ((w.xz-uSunD.xz/uSunD.y*w.y)-uSunB.xy)/uSunB.zw; }
float top(vec2 u){ return texture2D(tSun,u).r*31.-4.; }
float sun1(vec3 w,float bias){ return top(beam(w))>w.y+bias?0.:1.; }
float sunAt(vec3 w,float bias,vec2 px){ vec2 u=beam(w); float o=max(top(u)-w.y,0.),r=(.05+o*.011),a=hh(px)*6.283,s=0.; for(int i=0;i<5;i++){ float g=a+float(i)*2.4,d=r*sqrt((float(i)+.5)/5.); s+=top(u+vec2(cos(g),sin(g))*d/uSunB.zw)>w.y+bias?0.:1.; } return s/5.; }
vec3 skyc(vec3 d){ float h=max(d.y,0.),s=max(dot(d,uSunD),0.); vec3 c=mix(vec3(.105,.145,.215),vec3(.030,.044,.082),smoothstep(0.,.55,h)); c+=vec3(.42,.62,1.)*(pow(s,5.)*.07+pow(s,40.)*.16+pow(s,700.)*1.4); return c*.92; }
vec3 amb(float op,float up){ return mix(vec3(.0085,.0120,.0230),vec3(.062,.086,.140),op*op*.9+op*.1)*(.62+.38*up); }`;
  // Everything solid: ground, trunks, leaves, reeds
  const VERT = `
attribute vec3 kin; varying vec3 vW,vN; varying vec2 vUv; varying vec4 vK; uniform float uTime,uPx; uniform vec2 uRes; uniform vec4 uMe; uniform vec3 uCam;
#ifdef PLANT
attribute vec4 iP,iS;
#endif
#ifdef GROUND
attribute vec4 mixw; varying vec4 vM;
#endif
void main(){ vec3 p=position,n=normal; vUv=uv; float sway=0.;
#ifdef PLANT
  float c=cos(iP.w),s=sin(iP.w); vec3 q=vec3(p.x*iS.x,p.y*iS.y,p.z*iS.x); q=vec3(q.x*c-q.z*s,q.y,q.x*s+q.z*c); n=vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c); vec4 w=vec4(iP.xyz+q,1.); vK=vec4(floor(iS.z),kin.y,floor(fract(iS.z)*10.+.5)/10.,iS.w*kin.z); sway=kin.y*p.y*p.y*iS.y;
  vec2 d=w.xz-uMe.xz; float l=length(d)+.01,k=(1.-smoothstep(.25,1.15,l))*step(.12,p.y)*uMe.w; w.xz+=d/l*k*.55*p.y; w.y-=k*.35*p.y*iS.y; /* pushed aside where he walks */
#else
  vec4 w=modelMatrix*vec4(p,1.); n=normalize(mat3(modelMatrix)*n); float id=fract(modelMatrix[3].x*.37+modelMatrix[3].z*.73); vK=vec4(kin.x,kin.y,id,kin.z*(.86+.28*id)); sway=kin.y;
#endif
#ifdef GROUND
  vM=mixw;
#endif
  if(sway>0.){ float g=uTime*.8+w.x*.21+w.z*.17; w.x+=sway*(sin(g)*.22+sin(g*2.7+w.z)*.06); w.z+=sway*(sin(g*.83+1.7)*.16+sin(g*2.3+w.x)*.05); }
  vW=w.xyz; vN=n; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const FRAG = `${COMMON}
varying vec3 vW,vN; varying vec2 vUv; varying vec4 vK; uniform sampler2DArray tArr; uniform float uFlip;
#ifdef GROUND
varying vec4 vM;
#endif
// What the brown water does to light on its way down and back
vec3 tea(vec3 c,vec3 w,vec3 V,float op,float sn){ if(w.y>=0.) return c; float dp=-w.y,path=dp*(1.+1./max(V.y,.24)); vec3 k=exp(-path*vec3(.85,1.45,3.1)); return c*k+(vec3(.010,.013,.017)*(amb(op,1.)*1.8+uSunC*sn*.32))*(1.-exp(-path*2.2)); }
void main(){ if(uFlip>.5&&vW.y<.02) discard; vec3 V=uCam-vW; float D=length(V); V/=D; float lay=floor(vK.x+.5); vec3 n=normalize(vN);
#ifdef GROUND
  vec2 g=vW.xz; vec4 m=vM; float a1=vn(g*.7)-.5,a2=vn(g*3.1)-.5; m+=vec4(a1*.5+a2*.4,a2*.7-a1*.4,-a2*.6,a1*.3)*step(.02,m); m=max(m,0.); m=pow(m,vec4(3.)); m/=dot(m,vec4(1.))+1e-4; vec3 t=vec3(0.);
  if(m.x>.03) t+=m.x*texture(tArr,vec3(g*.37,6.)).rgb; if(m.y>.03) t+=m.y*texture(tArr,vec3(g*.41,7.)).rgb; if(m.z>.03) t+=m.z*texture(tArr,vec3(g*.33,8.)).rgb; if(m.w>.03) t+=m.w*texture(tArr,vec3(g*.29+vW.y*.2,16.)).rgb; vec3 alb=t*t*(.72+.6*vn(g*.19)); float leafy=0.,trans=0.;
#else
  vec4 t=texture(tArr,vec3(vUv,lay)); bool see=lay>1.5&&lay<5.5||lay>8.5&&lay<15.5||lay>16.5; if(see&&t.a<mix(.5,.26,smoothstep(8.,60.,D))) discard; if(see&&D<1.5&&hh(gl_FragCoord.xy)>smoothstep(.35,1.5,D)) discard; /* never a wall of leaf across his eyes */ vec3 alb=t.rgb*t.rgb*vK.w; float leafy=see?1.:0.,trans=see?(lay<3.5||lay>8.5&&lay<13.?1.:.30):0.;
  if(leafy>.5&&lay<3.5&&vK.z>.80){ float q=dot(alb,vec3(.3,.5,.2)); alb=q*vec3(1.75,.62,2.05); } alb*=mix(vec3(1.),mix(vec3(1.10,.96,.88),vec3(.84,.98,1.02),vK.z),leafy*.6);
  if(leafy<.5){ /* slime and a tide mark on whatever stands in the water, moss on what faces up */ float tide=smoothstep(.85,.0,vW.y+(vn(vW.xz*2.+vW.y*3.)-.5)*.5); alb=mix(alb,alb*vec3(.40,.44,.26),tide); float mo=smoothstep(.30,.85,n.y+(vn(vW.xz*3.1+vW.y*2.)-.5)*.9)*smoothstep(-.1,.3,vW.y); vec3 mt=texture(tArr,vec3(vW.xz*.6+vW.y*.3,7.)).rgb; alb=mix(alb,mt*mt*.8,mo*.85); }
#endif
  if(dot(n,V)<0.&&leafy<.5) n=-n; float op=open(vW),sn=sunAt(vW+n*.06,leafy>.5?.32:.17,gl_FragCoord.xy); float nl=dot(n,uSunD),lit=leafy>.5?.30+.70*max(nl,0.):max(nl,0.); if(leafy>.5&&vW.y<2.6) lit=.55+.25*max(n.y,0.);
#ifdef PLANT
  float root=smoothstep(0.,.55,vUv.y); if(lay<12.5||lay>13.5){ alb*=mix(.36,1.,root); op*=mix(.35,1.,root); }
#endif
  vec3 c=alb*(amb(op,n.y)*1.25+uSunC*sn*lit);
  if(trans>0.){ float f=pow(max(dot(-V,uSunD),0.),2.5); c+=alb*alb*vec3(1.7,1.8,1.7)*uSunC*sn*(.10+1.25*f)*trans; c+=alb*vec3(.8,.9,.9)*amb(op,1.)*(.3+.9*max(-V.y,0.))*trans; } /* light through a leaf */
  float wet=leafy>.5?.035:smoothstep(.42,.02,vW.y)*.55+.03; vec3 H=normalize(uSunD+V); c+=uSunC*sn*wet*pow(max(dot(n,H),0.),34.)*.34; c+=skyc(reflect(-V,n))*wet*op*.22*pow(1.-max(dot(n,V),0.),3.);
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
  const WVERT = `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const WATER = `${COMMON}
varying vec3 vW; uniform sampler2D tRefl; uniform sampler2DArray tArr; uniform vec2 uRes; uniform vec4 uRip[10]; uniform vec4 uMe;
float still(vec2 p){ return vn(p*.9+uTime*vec2(.11,.07))*.5+vn(p*2.3-uTime*vec2(.09,.16))*.3+vn(p*6.1+uTime*vec2(.2,-.13))*.2; }
void main(){ vec2 g=vW.xz; float gh=landH(g); if(gh>.03) discard; vec3 V=uCam-vW; float D=length(V); V/=D; float dp=max(-gh,0.),op=open(vec3(g.x,0.,g.y)),sn=sunAt(vec3(g.x,.02,g.y),.16,gl_FragCoord.xy);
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
  float v=vn(g*13.)*.35+gr*.65,clot=smoothstep(.35,.75,vn(g*1.9+20.)*.6+vn(g*5.3)*.4); vec3 weed=mix(vec3(.022,.030,.020),vec3(.060,.070,.040),v)*mix(1.15,.34,clot); weed=weed*(amb(op,1.)*1.3+uSunC*sn*uSunD.y*.92); col=mix(col,weed,sc); a=mix(a,1.,sc); gl_FragColor=vec4(col,a); }`;
  const QUAD = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
  // The air: haze that the sun lights only where it gets through, thicker and whiter low over the water
  const AIR = `${COMMON}
varying vec2 vUv; uniform sampler2D tScene,tDepth; uniform mat4 uInv; uniform float uHaze,uUnder;
void main(){ vec3 c=texture2D(tScene,vUv).rgb; float z=texture2D(tDepth,vUv).r; vec4 q=uInv*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 w=q.xyz/q.w,d=w-uCam; float D=length(d); d/=D; bool sky=z>=.99999; if(sky) D=230.;
  if(sky){ c=skyc(d); vec2 p=d.xz/(d.y+.16); float n=vn(p*1.3+uTime*.004)*.55+vn(p*3.1)*.3+vn(p*7.)*.15; c=mix(c,vec3(.075,.098,.150),smoothstep(.40,.80,n)*.75*smoothstep(.02,.3,d.y));
    vec3 pd=normalize(vec3(.62,.52,-.60)); if(dot(d,pd)>.9){ vec3 a1=normalize(cross(pd,vec3(0.,1.,0.))),a2=cross(a1,pd); vec2 v=vec2(dot(d,a1),dot(d,a2))/.17; float r=length(v),b=smoothstep(1.,.985,r),l=smoothstep(-.35,.8,dot(vec3(v,sqrt(max(1.-r*r,0.))),normalize(vec3(-.7,.45,.35)))); c+=vec3(.50,.66,1.)*b*l*.09*(.9+.1*sin(v.y*21.+sin(v.x*5.))); } }
  if(uUnder>.5){ float T=exp(-D*1.5); c=c*vec3(.8,.5,.16)*T+vec3(.030,.020,.006)*(1.-T)*(1.+3.*max(d.y,0.)); gl_FragColor=vec4(c,1.); return; }
  float mu=dot(d,uSunD),ph=.10+.30*pow(max(mu*.5+.5,0.),4.)+.42*pow(max(mu,0.),18.),j=hh(gl_FragCoord.xy+fract(uTime*.7)*173.),T=1.,p0=0.; vec3 S=vec3(0.); float F=min(D,170.);
  for(int i=0;i<18;i++){ float t=F*pow((float(i)+1.)/18.,1.75),dt=t-p0,m=p0+dt*j; p0=t; vec3 p=uCam+d*m; if(p.y<-.1) p.y=0.; float low=exp(-max(p.y,0.)/1.5),nz=vn(p.xz*.055+uTime*vec2(.03,.012))*.65+vn(p.xz*.19-uTime*.02)*.35,rho=(.0095+.0065*exp(-p.y/9.)+low*.050*max(nz-.30,0.))*uHaze; float s=exp(-rho*dt),op=open(p); float vis=sun1(p,.2); if(p.y>27.) vis=1.; S+=T*(1.-s)*(uSunC*vis*ph+amb(op,1.)*.92+vec3(.0016,.0026,.0060)); T*=s; }
  c=c*T+S; gl_FragColor=vec4(c,1.); }`;
  const BLUR = `precision highp float; varying vec2 vUv; uniform sampler2D tA; uniform vec2 uDir; uniform float uCut; void main(){ vec3 s=vec3(0.); float w=0.; for(int i=-5;i<=5;i++){ float k=exp(-float(i*i)/11.); vec3 c=texture2D(tA,vUv+uDir*float(i)).rgb; if(uCut>0.) c=min(max(c-uCut,0.),4.); s+=c*k; w+=k; } gl_FragColor=vec4(s/w,1.); }`;
  // The same kind of film as the rest of the game, with a little more colour let through because it is day
  const FILM = `precision highp float; varying vec2 vUv; uniform sampler2D tA,tB; uniform vec2 uRes; uniform float uTime,uExp,uFade,uWet;
float h(vec2 p){ p=mod(p,vec2(1013.,977.)); vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float bayer(vec2 p){ p=mod(p,4.); vec2 a=mod(p,2.),b=floor(p*.5); float m=(a.x<.5?(a.y<.5?0.:3.):(a.y<.5?2.:1.)),n=(b.x<.5?(b.y<.5?0.:3.):(b.y<.5?2.:1.)); return (m*4.+n+.5)/16.; }
void main(){ vec2 px=floor(vUv*uRes),u=(px+.5)/uRes,cc=u-.5; float r2=dot(cc,cc); vec2 ca=cc*r2*.008; if(uWet>0.){ u+=vec2(sin(u.y*17.+uTime*2.),cos(u.x*13.+uTime*1.7))*.006*uWet; } vec3 c=vec3(texture2D(tA,u+ca).r,texture2D(tA,u).g,texture2D(tA,u-ca).b); c+=texture2D(tB,u).rgb*.42; c*=uExp; float L=dot(c,vec3(.3,.55,.15)); c=max(mix(vec3(L)*vec3(.90,1.,1.16),c,.80),0.); c=c*(1.+c*.10)/(1.+c*.62); /* shoulder */
  c=sqrt(clamp(c,0.,1.)); c=mix(c,c*c*(3.-2.*c),.42); c+=vec3(.004,.007,.020)*(1.-c); c*=1.-r2*.85; c+=(h(px+floor(uTime*24.)*13.)-.5)*.042; c=floor(c*38.+bayer(px))/38.; gl_FragColor=vec4(c*uFade,1.); }`;
  const MOTEV = `attribute vec3 seed; uniform float uTime,uPx; uniform vec3 uCam; varying vec3 vW; varying float vA; void main(){ vec3 p=seed*vec3(22.,7.,22.)+vec3(sin(uTime*.21+seed.y*40.)*.6,sin(uTime*.33+seed.x*50.)*.35-uTime*.02,cos(uTime*.17+seed.z*60.)*.6); p.xz=mod(p.xz-uCam.xz+11.,22.)-11.+uCam.xz; p.y=mod(p.y,7.)+max(uCam.y-3.,.06); vW=p; vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; float d=-v.z; vA=smoothstep(11.,5.,length(p.xz-uCam.xz))*smoothstep(.3,1.2,d); gl_PointSize=clamp(uPx*.011/max(d,.2),1.,3.); }`;
  const MOTE = `${COMMON} varying vec3 vW; varying float vA; void main(){ float s=sun1(vW,.2); if(s*vA<.05) discard; float mu=max(dot(normalize(vW-uCam),uSunD),0.); gl_FragColor=vec4(uSunC*(.10+.9*pow(mu,3.))*s*vA,0.); }`;
  return { COMMON, VERT, FRAG, BVERT, BLOCK, WVERT, WATER, QUAD, AIR, BLUR, FILM, MOTEV, MOTE }; })();
