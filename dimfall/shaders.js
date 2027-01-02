// All the light in the game. Surfaces, then air (fog and beams), then film.
'use strict';
const GLSL_SKY = `
uniform vec3 uSun; uniform float uFogK; uniform vec4 uStar;
vec3 skyc(vec3 d){ vec2 a=normalize(d.xz+1e-4); float s=pow(max(dot(a,vec2(.22,-.975)),0.),2.5);
  vec3 hor=mix(vec3(.075,.08,.074),vec3(.40,.385,.335),s); vec3 zen=vec3(.035,.038,.037);
  return mix(hor,zen,smoothstep(0.,.75,max(d.y,0.)))*uSun; }`;
const GLSL_LIGHT = `
uniform vec3 uSP,uSD,uSC; uniform float uSL,uThud;
uniform vec3 uLP[5]; uniform vec3 uLC[5];
uniform mat4 uTM; uniform vec3 uTP; uniform vec3 uTD; uniform vec3 uTC; uniform sampler2D tShadow; uniform float uTK;
float torchVis(vec3 w,float bias){ vec4 q=uTM*vec4(w,1.); if(q.w<=0.) return 0.; vec3 p=q.xyz/q.w*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.) return 0.;
  float d=texture2D(tShadow,p.xy).r; float n=.08,f=45.; float a=n*f/(f-d*(f-n)), b=n*f/(f-p.z*(f-n)); return a+bias>b?1.:0.; }
uniform vec3 uGP[2],uGD[2],uGC[2],uGA[2],uGB[2]; uniform float uGR[2];
float gc(vec3 w,vec3 P,vec3 D,vec3 A,vec3 B,float R){ if(any(lessThan(w,A))||any(greaterThan(w,B))) return 0.; vec3 r=w-P; float d=length(r); if(d>R) return 0.; float c=dot(r/d,D); return (smoothstep(.90,.95,c)*.45+smoothstep(.95,.99,c)*.75)/(d*d*.55+1.8); }
uniform vec3 uFP[4],uFC[4],uFA[4],uFB[4]; uniform float uFK[4]; uniform vec3 uLA[2],uLB[2],uLH[2];
bool inbox(vec3 w,vec3 a,vec3 b){ return !(any(lessThan(w,a))||any(greaterThan(w,b))); }
float cone(vec3 w){ float c=1.-(1.-dot(normalize(w-uTP),uTD))*uTK; return smoothstep(.885,.965,c)*.55+smoothstep(.965,.995,c)*.9+smoothstep(.80,.9,c)*.05; }`;
const VERT = `
${GLSL_LAND}
uniform float uMine,uDyn; varying float vSl;

#ifdef ARR
attribute float lay; varying float vLay; varying vec4 vPar; varying vec3 vEm; uniform highp sampler2D tPar;
#endif
#ifdef WEAR
varying vec3 vP;
#endif
attribute vec2 bake; attribute vec4 vis; attribute vec3 glow; varying vec3 vG; uniform vec2 uRes,uOff; uniform float uTime,uSway,uGround; uniform vec4 uAt; uniform vec3 uTrod;
varying vec3 vW,vN; varying vec2 vUv,vB; varying vec4 vV;
void main(){
#ifdef ARR
  { int l=int(lay+.5); vLay=lay; vPar=texelFetch(tPar,ivec2(l,0),0); vEm=texelFetch(tPar,ivec2(l,1),0).rgb; }
#endif
#ifdef WEAR
  vP=position;
#endif
  vUv=uv; vB=bake; vV=vis; vG=glow; vec4 w=modelMatrix*vec4(position,1.);
  if(uSway>0.&&uTrod.z>.01){ float d=distance(w.xz,uTrod.xy); w.y*=mix(.05,1.,smoothstep(uTrod.z*.7,uTrod.z,d)); } /* trodden down where you stand to go through your bag */
  if(uSway>0.){ float k=uv.y*uv.y*uSway; vec2 g=w.xz+uOff; w.x+=k*(sin(uTime*1.1+g.x*.35+g.y*.22)*.16+sin(uTime*2.7+g.y*1.3)*.04); w.z+=k*sin(uTime*.9+g.x*.5)*.07; }
  vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vSl=0.; if(uMine<.5&&uLandO.z>-900.){ if(uDyn<.5&&vN.y>.7){ vec2 g=vec2(landAt(w.xz+vec2(.9,0.))-landAt(w.xz-vec2(.9,0.)),landAt(w.xz+vec2(0.,.9))-landAt(w.xz-vec2(0.,.9)))/1.8; vSl=length(g); vN=normalize(vN-vec3(g.x,0.,g.y)); } /* a person is lifted in one piece, and only the feet follow the slope */ w.y+=uAt.w<.5?lift(w.xyz):mix(lift(w.xyz),lift(vec3(uAt.x,w.y,uAt.y)),smoothstep(.15,.75,w.y-uAt.z)); } vec4 p=projectionMatrix*viewMatrix*w;
  // Corners jump to whole pixels, as old machines did. Not on the ground: its thin layers would be pushed through one another
  if(p.w>.35&&!(uGround>.5&&(normal.y>.92&&vW.y<.13||normal.y<-.92))){ vec2 g=uRes*.5; p.xy=floor(p.xy/p.w*g+.5)/g*p.w; } gl_Position=p; }`;
const FRAG = `
precision highp float; varying float vSl; varying vec3 vW,vN,vG; varying vec2 vUv,vB; varying vec4 vV; uniform vec4 uMP[8]; uniform vec3 uMC[8]; uniform float uGK;
uniform sampler2D tMap; uniform vec3 uTint,uEmis; uniform float uSpec,uWrap,uBump,uDyn,uStatic,uTime,uMine; uniform vec2 uDB; uniform vec4 uDV; uniform vec3 uAmb; uniform vec3 uSun; uniform float uWetK,uGore,uPud; uniform vec2 uOff; uniform vec4 uHit[6];
// Scenery: many surfaces in one go. Which picture, and how it shines, comes with each corner instead of with each piece
#ifdef ARR
varying float vLay; varying vec4 vPar; varying vec3 vEm; uniform highp sampler2DArray tArr;
#define uTint vec3(vPar.w)
#define uSpec vPar.x
#define uBump vPar.y
#if defined(WEAR)||defined(LOAD)
#define uPud 0.
#else
#define uPud vPar.z
#endif
#define uEmis vEm
#define PICTURE texture(tArr,vec3(vUv,floor(vLay+.5)))
#else
#define PICTURE texture2D(tMap,vUv)
#endif
// What he carries shows the trip: rain soaks cloth and card and only shines on the rest (vPar.z says which), mud climbs from the bottom, and bullets leave holes. uWear: wet, mud from below, mud on the outside, how many holes
#ifdef WEAR
varying vec3 vP; uniform vec4 uWear; uniform vec3 uHole[12];
#endif
${GLSL_LIGHT}
float h1(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y); }
// A light on wet ground smears towards you
float smear(vec3 L,vec3 V,float k){ vec3 h=normalize(L+V),s=normalize(vec3(V.z,0.,-V.x)); float x=dot(h,s),y=dot(h,vec3(-s.z,0.,s.x)); return exp(-(x*x*mix(260.,900.,k)+y*y*mix(26.,120.,k))); }
uniform float uThin,uGone,uWin,uFaint;
void main(){ vec4 t=PICTURE; if(t.a<.5) discard; if(uThin>0.){ float q=mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y),4.); if(q<uThin) discard; } if(uGone>0.&&h1(floor(gl_FragCoord.xy)+.5)<uGone) discard; /* something a long way off, lost to the fog a grain at a time */ vec3 alb=t.rgb*t.rgb*uTint;
  if(uStatic>.5){ vec2 q=floor(vUv*vec2(90.,68.)); float s=h1(q+floor(uTime*18.)); float bar=smoothstep(.0,.25,abs(fract(vUv.y+uTime*.17)-.5)); gl_FragColor=vec4(sqrt(uEmis*(s*s*.9+.08)*(.4+.6*bar)/4.),1.); return; }
  float gore=0.; if(uGore>.5){ float q=h1(floor(vUv*34.))*.6+h1(floor(vUv*11.)+3.)*.4; for(int i=0;i<6;i++) if(uHit[i].w>0.) gore=max(gore,smoothstep(1.,.72,distance(vW,uHit[i].xyz)/uHit[i].w+(q-.5)*.95)); alb=mix(alb,vec3(.075,.004,.003)*(.6+.8*q),gore*.94); }
  vec3 V=normalize(cameraPosition-vW); vec3 n=normalize(vN); if(dot(n,V)<0.) n=-n; vec3 n0=n;
#ifdef WEAR
  float wk=0.,md=0.; if(uWear.x+uWear.y+uWear.z>.002){ float q=vn(vP.xy*9.+vP.z*7.)*.6+vn(vP.zy*29.+vP.x*23.)*.4; wk=smoothstep(0.,.6,uWear.x*1.9-.7*q-.3*(1.-max(n0.y,0.)));
    md=smoothstep(.09,-.13,vP.y-mix(-.46,.34,uWear.y)+(q-.5)*.42)*step(.004,uWear.y); md=max(md,smoothstep(.62,.72,q*.8+uWear.z*.27)*smoothstep(.16,.34,vP.z+abs(vP.x)*.5)*step(.004,uWear.z));
    alb*=1.-wk*mix(.14,.58,vPar.z); alb=mix(alb,vec3(.085,.060,.036)*(.5+q)*mix(1.25,.75,uWear.x),md*.7); }
  if(uWear.w>.5) for(int i=0;i<12;i++){ if(float(i)>=uWear.w) break; float d=distance(vP,uHole[i]); if(d<.052){ float e=d+(h1(floor(vP.xy*160.)+floor(vP.z*160.))-.5)*.011; alb=e<.023?vec3(.002):mix(alb,alb*1.4+vec3(.07),1.-smoothstep(.024,.044,e)); } }
#endif
  if(uBump>0.){ float l=dot(t.rgb,vec3(.34)); vec3 dx=dFdx(vW),dy=dFdy(vW); vec3 r1=cross(dy,n),r2=cross(n,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(l)*r1+dFdy(l)*r2); float k=clamp(1.-length(cameraPosition-vW)/14.,0.,1.); n=normalize(n-g/max(abs(det),1e-5)*uBump*k*.02); }
  vec2 B=mix(vB,uDB,uDyn); vec4 S=mix(vV,uDV,uDyn);
  float pud=0.,refl=0.; if(uPud>0.&&n0.y>.85){ vec2 g=vW.xz+uOff; float op=smoothstep(.12,.45,B.x),q=vn(g*.33)*.58+vn(g*.93+7.)*.3+vn(g*2.9)*.12,th=mix(.72,.60,op)-uWetK*op*.13; pud=smoothstep(th,th+.045,q)*min(uPud*1.5,1.)*(1.-smoothstep(.04,.13,vSl)); refl=max(pud*.96,uPud*(.13+.34*uWetK*op)); alb*=1.-.6*pud-.35*refl*(1.-pud); float w=uWetK*op; vec2 r=vec2(vn(g*8.+uTime*2.6),vn(g*8.+31.-uTime*2.3))-.5; n=normalize(mix(n,vec3(r.x*(.03+.16*w+.5*uThud),1.,r.y*(.03+.16*w+.5*uThud)),pud)); } vec3 st=vec3(0.);
  vec3 c=alb*(vec3(.30,.30,.275)*uSun*B.x*(.62+.38*n.y)+vec3(.0052,.0058,.0056)*B.y); vec3 sp=vec3(0.); c+=alb*vG*uGK*(1.-uDyn); c+=alb*uAmb*uGK*(.42+.2*n.y+.45*max(dot(n,V),0.));
  if(uDyn>.5) for(int i=0;i<8;i++){ if(uMP[i].w<=0.) break; vec3 L=uMP[i].xyz-vW; float d2=dot(L,L); L/=sqrt(d2); c+=alb*uMC[i]*uMP[i].w*max(mix(dot(n,L),.6,max(uWrap,.25)),0.)/(d2+.4); }
  for(int i=0;i<5;i++){ vec3 L=uLP[i]-vW; float d2=dot(L,L); L/=sqrt(d2); float v=i==0?S.x:i==1?S.y:i==2?S.z:i==3?S.w:1.; float nl=max(mix(dot(n,L),.55,uWrap),0.); vec3 e=uLC[i]*v/(d2+.25); c+=alb*e*nl; sp+=e*pow(max(dot(n,normalize(L+V)),0.),40.)*step(0.,dot(n,L)); if(refl>.01) st+=e*smear(L,V,pud); }
  vec3 L=uTP-vW; float d2=dot(L,L); L/=sqrt(d2); float cv=cone(vW); if(cv>0.){ cv*=torchVis(vW,.06+.01*sqrt(d2)); vec3 e=uTC*cv/(d2*.55+2.2); c+=alb*e*max(mix(dot(n,L),.6,uWrap),0.); sp+=e*pow(max(dot(n,normalize(L+V)),0.),40.); if(refl>.01) st+=e*smear(L,V,pud)*.5; }
  for(int i=0;i<4;i++){ if(uFC[i].x+uFC[i].z>0.&&inbox(vW,uFA[i],uFB[i])){ vec3 L=uFP[i]-vW; float d2=dot(L,L); L/=sqrt(d2)+1e-4; vec3 e=uFC[i]/(d2+1.6)*exp(-d2*.0012); c+=alb*e*max(mix(dot(n,L),.6,.14+.8*uWrap),0.); sp+=e*pow(max(dot(n,normalize(L+V)),0.),40.)*step(0.,dot(n,L)); if(refl>.01) st+=e*smear(L,V,pud)*1.4; } }
  for(int i=0;i<2;i++){ if(uLH[i].x+uLH[i].z>0.){ vec3 q=uLB[i]-uLA[i]; vec3 P=uLA[i]+q*clamp(dot(vW-uLA[i],q)/(dot(q,q)+1e-4),0.,1.); vec3 L=P-vW; float d2=dot(L,L); L/=sqrt(d2)+1e-4; vec3 e=uLH[i]/(d2+.12)*exp(-d2*.03); c+=alb*e*max(mix(dot(n,L),.6,.2),0.); if(refl>.01) st+=e*smear(L,V,pud); } }
  for(int i=0;i<2;i++){ if(uGC[i].x>0.){ float k=gc(vW,uGP[i],uGD[i],uGA[i],uGB[i],uGR[i]); vec3 q=normalize(uGP[i]-vW); c+=alb*uGC[i]*k*max(mix(dot(n,q),.6,uWrap),0.); sp+=uGC[i]*k*pow(max(dot(n,normalize(q+V)),0.),40.); } }
  if(uSC.x>0.){ vec3 q=vW-uSP; float s=dot(q,uSD); if(s>0.&&s<uSL+3.){ float R=1.+s*.075,k=smoothstep(R,R*.72,length(q-uSD*s))*smoothstep(.10,.42,B.x); if(k>0.){ vec3 L=-q/length(q),e=uSC*k*1.9; c+=alb*e*max(mix(dot(n,L),.6,max(uWrap,.2)),0.); sp+=e*pow(max(dot(n,normalize(L+V)),0.),40.)*.6; if(refl>.01) st+=e*smear(L,V,pud)*.7; } } }
  c+=st*refl*(.10+.55*pud);
  float wet=uWetK*(uDyn>.5?.03:.8)*step(.3,B.x)+uSpec*smoothstep(.16,.42,1.-dot(t.rgb,vec3(.34)));
  wet=max(wet,gore*.3);
#ifdef WEAR
  wet=mix(wet+wk*mix(.3,.03,vPar.z),.06*uWear.x,md);
#endif
  c+=sp*wet; c+=t.rgb*t.rgb*uEmis*(uWin>.5?smoothstep(.66,.97,t.a):1.); gl_FragColor=vec4(sqrt(clamp(c/4.,0.,1.)),uMine>.5?0.:uFaint>.5?.0745:1.-refl*.9); }`;
const QUAD_V = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
// The air is looked at as it is drawn, hills and all, so every light in it is lifted to match
const LIFTED = /\bu(MP|XP|LP|FP|GP|LA|LB|Smk|Ball|BA|BB|B0|B1|FA|FB|AA|AB|GA|GB)\b/g;
const AIR = `
precision highp float; varying vec2 vUv; uniform vec4 uWA[2]; uniform vec3 uWB[2]; uniform vec4 xXP[8]; uniform vec3 uXC[8]; uniform vec4 xMP[8]; uniform vec3 uMC[8]; uniform sampler2D tScene,tDepth,tNoise; uniform vec2 uRes,uOff; uniform mat4 uInv; uniform vec3 uCam; uniform float uTime; uniform vec3 xBA[5],xBB[5],xB0,xB1; uniform float uLK[5],uPulse; uniform vec3 xAA[2],xAB[2]; uniform mat4 uPV; uniform float uWetK; uniform vec4 xBall,uCS,uCE; uniform vec2 uCD; uniform vec3 uBallC; uniform vec4 xSmk[2]; uniform vec2 uSmkD; uniform vec3 uSmkC;
${GLSL_LAND}${GLSL_SKY}${GLSL_LIGHT.replace(LIFTED, 'x$1')}
float lin(float z){ return .05*640./(640.-z*639.95); }
vec2 clipBox(vec3 o,vec3 d,vec3 a,vec3 b){ vec3 i=1./d,t0=(a-o)*i,t1=(b-o)*i,m=min(t0,t1),M=max(t0,t1); return vec2(max(max(m.x,m.y),m.z),min(min(M.x,M.y),M.z)); }
void main(){ vec4 c4=texture2D(tScene,vUv); vec3 c=c4.rgb; float z=texture2D(tDepth,vUv).r;
  // Hairline gaps between wall panels would let the sky through: borrow the neighbour instead
  if(z>=.99999){ vec2 e=1./uRes; float l=texture2D(tDepth,vUv-vec2(e.x,0.)).r,r=texture2D(tDepth,vUv+vec2(e.x,0.)).r,u=texture2D(tDepth,vUv+vec2(0.,e.y)).r,o=texture2D(tDepth,vUv-vec2(0.,e.y)).r; if(max(l,r)<.99999){ z=l; c4=texture2D(tScene,vUv-vec2(e.x,0.)); } else if(max(u,o)<.99999){ z=o; c4=texture2D(tScene,vUv-vec2(0.,e.y)); } }
  // What a surface says about itself: nothing (your own hands), a little under a tenth (the far city and what flies over it), or how wet it is
  c=c4.rgb; float mine=1.-step(.05,c4.a),faint=step(.05,c4.a)*(1.-step(.087,c4.a)),wet=mine+faint>.5?0.:1.-c4.a;
  c=c*c*4.;
  vec4 q=uInv*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 w=q.xyz/q.w,wd=w; vec3 d=w-uCam; float D=length(d); d/=D; d+=vec3(1e-5); bool sky=z>=.99999; if(sky) D=400.; else w.y-=lift(w);
  vec2 ib=clipBox(uCam,d,xB0,xB1); float inner=max(0.,min(ib.y,D)-max(ib.x,0.)); float dO=D-inner;
  // Wet ground holds a picture of what stands beyond it
  if(!sky&&wet>.02&&d.y<0.){ float j=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.98,78.23)))*43758.5); vec2 g=w.xz+uOff; float ro=(1.-smoothstep(.5,.85,wet))*.10+.004+.03*uWetK; vec2 rp=(texture2D(tNoise,g*.9+uTime*.05*(.2+uWetK)).rg-.5)*ro+vec2(j-.5,fract(j*7.3)-.5)*ro*.9; vec3 r=normalize(reflect(d,normalize(vec3(rp.x,1.,rp.y)))); r.y=max(r.y,.004); vec3 rc=vec3(0.); float hit=0.,sd=.16,tt=.05+j*.16; for(int i=0;i<20;i++){ vec3 p=wd+r*tt; vec4 k=uPV*vec4(p,1.); if(k.w<.06) break; vec2 q2=k.xy/k.w*.5+.5; if(q2.x<0.||q2.x>1.||q2.y<0.||q2.y>1.) break; float zz=texture2D(tDepth,q2).r; if(zz<.99999){ float dd=k.w-lin(zz); if(dd>0.&&dd<.3+sd*1.5){ vec3 t=texture2D(tScene,q2).rgb; rc=t*t*4.; vec2 ed=smoothstep(vec2(0.),vec2(.08),q2)*smoothstep(vec2(0.),vec2(.08),1.-q2); hit=ed.x*ed.y; break; } } tt+=sd; sd*=1.24; }
    float open=(ib.y>D&&ib.x<D)?0.:1.; rc=mix(skyc(r)*open*.8,rc,hit); float F=.10+.90*pow(1.-max(-d.y,0.),2.7); c=mix(c,rc,min(wet*1.1,1.)*F*(wet>.6?1.:.6)); }
  // What gets near the end of sight melts into the sky behind it, so that there is no edge. The far city is half melted wherever it is:
  // its walls are next to nothing, and its lights are what you see
  float gone=sky?1.:faint>.5?max(mix(.42,.74,smoothstep(150.,420.,D)),smoothstep(455.,560.,D)):smoothstep(318.,392.,D); vec3 here=c; if(gone>0.) dO=mix(dO,400.-inner,gone);
  if(gone>0.){ c=skyc(d); if(d.y>0.){ vec2 p=d.xz/(d.y+.12)*.12+uTime*.0012; float n=texture2D(tNoise,p).r*.65+texture2D(tNoise,p*2.7+.3).r*.35; c*=.35+1.35*n;
    // Something very large hangs up there, and always has. Which one it is depends who you ask
    vec3 dn=normalize(d),pd=normalize(vec3(-.50,.36,-.79)); if(dot(dn,pd)>.8&&d.y>.01){ vec3 a1=normalize(cross(pd,vec3(0.,1.,0.))),a2=cross(a1,pd); vec2 v=vec2(dot(dn,a1),dot(dn,a2))/.16; float r1=length(v),body=smoothstep(1.,.98,r1),lit=smoothstep(-.3,.9,dot(vec3(v,sqrt(max(1.-r1*r1,0.))),normalize(vec3(.75,.42,.3)))); vec2 qr=vec2(v.x*.94+v.y*.34,(-v.x*.34+v.y*.94)*5.); float rr=length(qr),ring=smoothstep(1.34,1.42,rr)*smoothstep(2.3,2.12,rr)*(.55+.45*sin(rr*34.)); ring*=1.-body*step(0.,qr.y); float thin=smoothstep(.66,.34,n); c+=skyc(vec3(.22,.12,-1.))*(body*lit*(.82+.18*sin(v.y*24.+sin(v.x*4.)))+ring*.4)*(.22+.78*thin)*.55; c*=1.-body*(1.-lit)*.35*thin; } } c=mix(here,c,gone); }
  // Something very large comes down through the overcast. The cloud opens round it, curls at the edges, trails after it and shuts
  if(sky&&uStar.w>0.){ vec3 q=d-uStar.xyz; float l=dot(q,q); c+=vec3(1.,.93,.78)*uStar.w*(3.4*exp(-l*8.e4)+.22*exp(-l*2600.)); }
  if(uCS.w>0.&&d.y>.012){ float tC=(uCS.y-uCam.y)/d.y; if(tC>0.&&tC<900.){ vec2 q2=uCam.xz+d.xz*tC,rel=q2-uCS.xz; float al=dot(rel,uCD),ac=dot(rel,vec2(-uCD.y,uCD.x)); vec2 fl=q2+uOff,cu=vec2(ac,-al)*.0006*exp(-abs(ac)*.012);
      float n1=texture2D(tNoise,fl*.0019+cu*3.+uTime*.0021).r,n2=texture2D(tNoise,fl*.0071-uCD*uTime*.011+cu*9.).r,n3=texture2D(tNoise,fl*.023-uCD*uTime*.03).r,n=n1*.55+n2*.3+n3*.15; float open=uCE.z,ah=max(al-uCE.x,0.),bh=max(-al-uCE.x,0.);
      float sd=al>-uCE.x?length(vec2(ah*.8,ac))-uCE.y*1.35:abs(ac)-uCE.y*1.35*(1.-bh/(uCE.x*1.5)); if(al>uCE.x-60.) sd+=max(0.,al-uCE.x+60.)*.35; sd+=(n-.5)*105.; float hole=open*(1.-smoothstep(-20.,20.,sd)),rim=open*exp(-sd*sd/520.)*(.35+1.3*n2),fade=exp(-tC*.0032)*uCS.w; vec3 sk=sky?c:skyc(d)*(.35+1.35*n);
      vec3 hi=skyc(vec3(d.x*.4,.32,d.z*.4))*(1.1+.5*n1); float sh=uCE.w*(1.-open)*exp(-max(sd,0.)*.03)*.55; sk*=1.-sh*fade; sk=mix(sk,hi,hole*fade*.92); sk+=(skyc(vec3(d.x,.1,d.z))*.85+vec3(.10,.05,.018)*smoothstep(uCE.x*.2,-uCE.x*1.1,al))*rim*fade*1.25;
      if(sky) c=sk; else if(D>tC-60.&&w.y>uCS.y-64.){ float dz=(D-tC)*d.y,th=smoothstep(-26.,24.,dz+(n-.5)*64.),k=max(th*(1.-hole*.95),smoothstep(275.,385.,D)); float wisp=smoothstep(.50,.78,n2*.6+n3*.5)*smoothstep(-44.,-6.,dz+(n1-.5)*40.)*.5; float Ts=exp(-.0015*uFogK*D); c*=mix(13.,2.,smoothstep(.02,.14,max(c.r,max(c.g,c.b))))*Ts; c+=skyc(vec3(d.x,.05,d.z))*(1.-Ts)*.42; k=max(k,wisp*(.35+.65*exp(-sd*sd/2600.))); c=mix(c,sk+rim*fade*.02,clamp(k,0.,1.)); sky=true; D=400.; } } }
  float h0=uCam.y,h1=sky?uCam.y+d.y*60.:mix(w.y,uCam.y+d.y*60.,gone); float lo=exp(-max(h0,0.)/3.2),hi=exp(-max(h1,0.)/3.2),mid=exp(-max((h0+h1)*.5,0.)/3.2); float low=(lo+hi+4.*mid)/6.;
  vec3 at=uCam+d*min(D,26.)*.6; float pn=texture2D(tNoise,(at.xz+uOff)*.012+vec2(uTime*.004,uTime*.002)).r; float rho=.0042+low*.034*(.35+1.3*pn);
  rho*=uFogK; if(sky) gone=1.; rho=mix(rho,.0025*uFogK+rho*max(0.,.22-d.y)*.6,gone); float T=exp(-rho*dO);
  c*=T*exp(-.022*inner); c+=skyc(vec3(d.x,max(d.y,0.)*.4,d.z))*(1.-T);
  for(int i=0;i<2;i++){ vec2 b=clipBox(uCam,d,xAA[i],xAB[i]); float l=min(b.y,D)-max(b.x,0.); if(l>0.){ float k=exp(-l*.17*(.6+.8*pn)); c=c*mix(vec3(.75,.8,.45),vec3(1.),k)*k+vec3(.034,.036,.012)*(1.-k); } }
  for(int i=0;i<5;i++){ vec2 b=clipBox(uCam,d,xBA[i],xBB[i]); float a=max(b.x,0.),e=min(b.y,D); if(e>a){ vec3 L=xLP[i]-uCam; float p=dot(L,d); float h=sqrt(max(dot(L,L)-p*p,0.)+.012); c+=uLC[i]*uLK[i]*(atan((e-p)/h)-atan((a-p)/h))/h; } }
  for(int i=0;i<8;i++){ if(xMP[i].w<=0.) break; vec3 L=xMP[i].xyz-uCam; float p=dot(L,d),h=sqrt(max(dot(L,L)-p*p,0.)+.012); c+=uMC[i]*xMP[i].w*.0042*(atan((D-p)/h)+atan(p/h))/h*exp(-h*.5); }
  float mist=.010+.020*uFogK+.014*uWetK;
  // Lights on big things a long way off, seen through the fog
  for(int i=0;i<8;i++){ float w=xXP[i].w; if(w<=0.) break; vec3 L=xXP[i].xyz-uCam; float p=dot(L,d); if(p>0.&&(sky||D>p-w*2.)){ float a2=max(dot(L,L)-p*p,0.)/(p*p),q=w/p; c+=uXC[i]*exp(-.0034*uFogK*p)*(q*q*2.4/(a2+q*q*.10+2e-6)*exp(-sqrt(a2)*11.)*.16+.016*uFogK*exp(-sqrt(a2)*13.)*min(1.,q*9.)); } }
  if(uSC.x>0.){ vec3 u=uSD*uSL,o=uCam-uSP; float a=dot(u,u)+1e-4,b=dot(u,d),k=dot(u,o),e=dot(d,o),den=max(a-b*b,1e-3); float tl=clamp((k-b*e)/den,0.,1.),tr=clamp(dot(uSP+u*tl-uCam,d),0.,D); tl=clamp(dot(uCam+d*tr-uSP,u)/a,0.,1.); float h=length(uSP+u*tl-uCam-d*tr),R=.8+tl*uSL*.072,sn=sqrt(max(1.-b*b/a,.03)); c+=uSC*mist*5.5*exp(-h*h/(R*R)*1.6)/R/sn*(.55+.9*pn)*exp(-.0034*uFogK*tr); }
  for(int i=0;i<2;i++){ if(uWA[i].w<=0.) continue; vec3 u=uWB[i]-uWA[i].xyz,o=uCam-uWA[i].xyz; float a=dot(u,u)+1e-4,b=dot(u,d),k=dot(u,o),e=dot(d,o),den=max(a-b*b,1e-3); float tl=clamp((k-b*e)/den,0.,1.),tr=clamp(b*tl-e,0.,D); tl=clamp(dot(uCam+d*tr-uWA[i].xyz,u)/a,0.,1.); float h=length(uWA[i].xyz+u*tl-uCam-d*tr),R=.35+tl*uWA[i].w,sn=sqrt(max(1.-b*b/a,.05)); c+=vec3(.86,.92,.8)*mist*1.6*exp(-h*h/(R*R)*2.4)/(R+.5)/sn*(.5+pn)*exp(-.0034*uFogK*tr); }
  for(int i=0;i<4;i++){ if(uFC[i].x+uFC[i].z>0.){ vec2 b=clipBox(uCam,d,xFA[i],xFB[i]); float a=max(b.x,0.),e=min(b.y,D); if(e>a){ vec3 L=xFP[i]-uCam; float p=dot(L,d),h=sqrt(max(dot(L,L)-p*p,0.)+.22); float mx=max(uFC[i].x,uFC[i].z); c+=uFC[i]*uFK[i]/(1.+mx*.10)*(.05+.95*smoothstep(.4,3.5,length(L)))*mist*(atan((e-p)/h)-atan((a-p)/h))/h*(.7+.6*pn)*exp(-h*.09); } } }
  for(int i=0;i<2;i++){ if(uLH[i].x+uLH[i].z>0.){ vec3 u=xLB[i]-xLA[i],o=uCam-xLA[i]; float a=dot(u,u)+1e-4,b=dot(u,d),k=dot(u,o),e=dot(d,o),den=max(a-b*b,1e-4); float tl=clamp((k-b*e)/den,0.,1.),tr=clamp(dot(xLA[i]+u*tl-uCam,d),0.,D); float h=length(xLA[i]+u*tl-uCam-d*tr); c+=uLH[i]*mist*(.9/(h+.03)*exp(-h*3.2)+.10/(h+.5)); } }
  if(xBall.w>0.){ vec3 L=xBall.xyz-uCam; float p=dot(L,d),h2=dot(L,L)-p*p,r2=xBall.w*xBall.w; if(h2<r2){ float q2=sqrt(r2-h2),a=max(p-q2,0.),e=min(p+q2,D); if(e>a){ vec3 m=uCam+d*mix(a,e,.4); float nz=texture2D(tNoise,m.xy*.31+uTime*.35).r*.6+texture2D(tNoise,m.zy*.55-uTime*.5).r*.5; float ed=1.-h2/r2,hot=clamp(uBallC.x/6.,0.,1.); float k=1.-exp(-(e-a)*2.2*max(0.,nz*1.5-.95+ed*(.75+.6*hot)+.3*hot)*mix(.35,1.,hot)); c=mix(c,uBallC*(.2+1.7*nz*nz)*(.5+.9*ed),clamp(k,0.,1.)); } } }
  for(int i=0;i<2;i++){ float w=xSmk[i].w; if(w>.05){ vec3 L=xSmk[i].xyz-uCam; float p=dot(L,d),h2=dot(L,L)-p*p; if(h2<w*w){ float q2=sqrt(w*w-h2),a=max(p-q2,0.),e=min(p+q2,D); if(e>a){ float s=(e-a)/6.,od=0.,sh=0.; for(int k=0;k<6;k++){ vec3 m=uCam+d*(a+(float(k)+.5)*s),o=m-xSmk[i].xyz; float nz=texture2D(tNoise,m.xy*.17+vec2(uTime*.021,-uTime*.03)).r*.6+texture2D(tNoise,m.zx*.29+uTime*.026).r*.5,f=1.-dot(o,o)/(w*w),q=max(0.,f*2.6+nz*2.4-1.75)*step(0.,f); od+=q*s; sh+=q*s*(.34+.8*clamp(o.y/w*.8+nz*1.5-.45,0.,1.)); } float dn=i==0?uSmkD.x:uSmkD.y,k=1.-exp(-od*3.4*dn); c=mix(c,uSmkC*(sh/max(od,.001))*(.75+.5*texture2D(tNoise,vUv*vec2(1.7,1.)+uTime*.01).r)+c*.0,k); } } } }
  if(uPulse>0.&&!sky){ float e=abs(D-uPulse); c+=vec3(.05,.17,.2)*exp(-e*e*1.4)*(1.-uPulse/58.); }
  if(uTC.r>0.){ float M=min(D,16.),s=M/14.,j=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*91.,vec2(12.98,78.23)))*43758.5); float g=0.; for(int i=0;i<14;i++){ vec3 p=uCam+d*(float(i)+j)*s; float k=cone(p); if(k>.0){ vec3 r=p-uTP; g+=k*torchVis(p,.02)/(dot(r,r)+.9)*(.5+texture2D(tNoise,p.xz*.17+p.y*.13+uTime*.02).r); } } c+=uTC*g*s*.0062; }
  for(int i=0;i<2;i++){ if(uGC[i].x>0.){ float m=dot(xGP[i]-uCam,d),a=max(0.,m-8.),e=min(D,m+8.); if(e>a){ float s=(e-a)/10.,j=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*37.+float(i),vec2(39.34,11.13)))*43758.5),g=0.; for(int k=0;k<10;k++){ vec3 p=uCam+d*(a+(float(k)+j)*s); g+=gc(p,xGP[i],uGD[i],xGA[i],xGB[i],uGR[i]); } c+=uGC[i]*g*s*.011*exp(-.02*max(m,0.)); } } }
  gl_FragColor=vec4(sqrt(clamp(c/4.,0.,1.)),1.-mine); }`;
const BLUR = `
precision highp float; varying vec2 vUv; uniform sampler2D tA; uniform vec2 uDir; uniform float uCut;
void main(){ vec3 s=vec3(0.); float w=0.,al=0.; for(int i=-6;i<=6;i++){ float k=exp(-float(i*i)/14.); vec4 c4=texture2D(tA,vUv+uDir*float(i)); vec3 c=c4.rgb; al+=c4.a*k; if(uCut>0.){ c=c*c*4.; c=max(c-uCut,0.); c=sqrt(min(c/4.,1.)); } s+=c*k; w+=k; } gl_FragColor=vec4(s/w,al/w); }`;
// Two views in one picture: the magnified one inside the glass, your own eye, out of focus, round it
// The finished picture is small; this puts it on the screen, however big the screen is
const SHOW = `
precision highp float; varying vec2 vUv; uniform sampler2D tA; void main(){ gl_FragColor=vec4(texture2D(tA,vUv).rgb,1.); }`;
const DUAL = `
precision highp float; varying vec2 vUv; uniform sampler2D tS,tW,tL,tRet; uniform vec2 uRes,uLS,uOffc; uniform float uK,uRetS;
void main(){ vec2 v0=vUv-.5-uOffc,a=v0*vec2(uRes.x/uRes.y,1.); float in1=step(max(abs(a.x),abs(a.y)),uRetS*.5),m=texture2D(tRet,clamp(a/uRetS+.5,0.,1.)).b*in1;
  vec4 w=mix(texture2D(tS,vUv),texture2D(tW,vUv),uK); vec4 l=texture2D(tL,clamp(v0/uLS+.5,0.,1.)); gl_FragColor=mix(w,l,m*uK); }`;
const FILM = `
precision highp float; varying vec2 vUv; uniform sampler2D tA,tB,tNoise,tScan; uniform vec2 uRes; uniform vec2 uOffc; uniform float uTime,uExp,uGlassE,uOnly,uGain,uHurt,uFade,uNV,uNK,uNR,uWhite,uMask,uScan,uHeat,uRet,uLens,uRetS,uGrain,uCol,uVig; uniform sampler2D tRet; uniform vec3 uRetC; uniform vec2 uSway; uniform vec4 uHelm,uPlate; uniform sampler2D tBlood; uniform vec4 uFeel,uHitA[3]; uniform float uBlood; uniform vec3 uBloodC; uniform sampler2D tVz; uniform vec4 uVz,uVm; uniform float uVh; uniform vec3 uVg,uVl,uVt;
float h(vec2 p){ p=mod(p,vec2(1013.,977.)); vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float bayer(vec2 p){ p=mod(p,4.); float x=p.x,y=p.y; vec2 a=mod(p,2.),b=floor(p*.5); float m=(a.x<.5?(a.y<.5?0.:3.):(a.y<.5?2.:1.)); float n=(b.x<.5?(b.y<.5?0.:3.):(b.y<.5?2.:1.)); return (m*4.+n+.5)/16.; }
void main(){ vec2 px=floor(vUv*uRes); vec2 u=(px+.5)/uRes; vec2 cc=u-.5; float r2=dot(cc,cc); vec2 ca=cc*r2*.010;
  // uFeel: drink, vapour, a drag on a cigarette, bad air. Drink makes the room swim and doubles it; vapour splits its colours
  vec2 w=u; if(uFeel.x+uFeel.y>.002){ w=.5+(u-.5)*(1.-.045*uFeel.x-.03*uFeel.y); w+=uFeel.x*vec2(sin(u.y*7.+uTime*1.1)*.021,sin(u.x*5.+uTime*.8)*.017)+uFeel.y*.006*vec2(sin(u.y*19.+uTime*1.7),cos(u.x*15.-uTime*1.3))*r2*4.; ca*=1.+uFeel.y*5.+uFeel.x*2.; w=clamp(w,0.,1.); }
  // The inside of a shut helmet (inhelm.js). vz: the plates. Once they are shut the whole inside is small lit panels. pt: how long this one has been on
  vec4 vz=vec4(0.); float pt=9.,pn=0.,ps=1.; bool vis=uVz.x>.5; float rv=1.,rl=0.,age=9.; vec2 qa=cc*vec2(uRes.x/uRes.y,1.),ra=vec2(uRes.x/uRes.y,1.); if(vis){ vz=texture2D(tVz,u); if(uVz.y<.999&&vz.a>.25&&vz.a<.75) w=clamp(w+(vz.gb-.5)*vec2(.16,.20),0.,1.); float how=uVm.w,t=uVm.x;
    // rv: how much of the view is back here. rl: the light it comes back in. age: how long this bit has had
    if(uVz.y>.999&&uVz.z<.999&&how>.5){ rv=0.; age=-1.;
      if(how<1.5){ vec2 mv=vec2(0.); for(int i=0;i<10;i++){ float f=float(i); vec2 c0=i==0?vec2(.06,-.03):(vec2(h(vec2(f,3.)),h(vec2(f,11.)))-.5)*ra*.92; float a=t-f*.075-step(.5,f)*.05,d=length(qa-c0),R=1.15*a-.35*a*a; if(a<=0.) continue; float e=(d-R)/.022,e2=(d-R*.72)/.03,e3=(d-R*.46)/.035,k=exp(-a*3.2); rv=max(rv,smoothstep(R,R-.05,d)); age=max(age,(R-d)*1.25); rl+=(exp(-e*e)+.45*exp(-e2*e2)+.22*exp(-e3*e3))*k*.62*(1.-smoothstep(.75,1.30,t)); mv+=(qa-c0)/(d+.01)*(exp(-e*e)-.6*exp(-e2*e2)+.3*exp(-e3*e3))*k*.028; } w=clamp(w+mv/ra,0.,1.); }
      else if(how<2.5){ float sx=qa.x<0.?-1.:1.; vec2 ab=vec2(abs(qa.x),qa.y),g=vec2(ab.x*.80+ab.y*.60,ab.y*.80-ab.x*.60)*vec2(2.7,6.6)+vec2(3.3+sx*9.,7.7),ip=floor(g),b1=vec2(0.),id=vec2(0.); float m1=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 o=vec2(float(x),float(y)),r=o+ip+.12+.76*vec2(h(ip+o+5.),h(ip+o+91.))-g; float d=dot(r,r); if(d<m1){ m1=d; b1=r; id=ip+o; } } float ed=9.; for(int y=-2;y<3;y++) for(int x=-2;x<3;x++){ vec2 o=vec2(float(x),float(y)),r=o+ip+.12+.76*vec2(h(ip+o+5.),h(ip+o+91.))-g; vec2 df=r-b1; if(dot(df,df)>.0001) ed=min(ed,dot(.5*(b1+r),normalize(df))); }
        ed=min(ed,ab.x*9.); vec2 ci=(g+b1-vec2(3.3+sx*9.,7.7))/vec2(2.7,6.6),ct=vec2((ci.x*.80-ci.y*.60)*sx,ci.x*.60+ci.y*.80); float n1=h(id+17.),n2=h(id+29.); pt=t-abs(ct.x)/(ra.x*.5)*uVm.y-n1*.14; age=pt; rv=step(0.,pt); float E=1.-smoothstep(.10,.52,pt); E*=E; float an=(n1-.5)*1.1*E; vec2 rr=qa-ct; rr=vec2(rr.x*cos(an)-rr.y*sin(an),rr.x*sin(an)+rr.y*cos(an))*(1.-.35*E); w=clamp(.5+(ct+rr+vec2(n2-.5,n1-.5)*.34*E)/ra,0.,1.); rl=(smoothstep(.10,.03,ed)*(.18+.85*exp(-max(pt,0.)*6.))*(1.-smoothstep(.40,.70,pt))+.42*exp(-max(pt,0.)*17.))*rv; pn=1.-smoothstep(.035,.012,ed); ps=E; }
      else if(how<3.5){ for(int i=0;i<3;i++){ vec3 E=i==0?vec3(.205,.076,.150):i==1?vec3(-.218,.125,.088):vec3(-.113,-.089,.045); float a=t-(i==0?0.:i==1?.20:.34); if(a<=0.) continue; vec2 d=qa-E.xy; float L=length(d),an=atan(d.y,d.x)+a*2.6,sg=.6981,po=L*cos(mod(an,sg)-sg*.5)/cos(sg*.5); float gr=max(0.,a-(i==0?.52:.40)),R=E.z*smoothstep(0.,.17,a)+gr*gr*(i==0?4.2:3.)+gr*.25; float in_=step(po,R); if(in_>.5&&rv<.5){ age=a; float z=mix(2.1,1.,smoothstep(.10,.70,a)); w=clamp(.5+mix(d*z,qa,smoothstep(.10,.70,a))/ra,0.,1.); } rv=max(rv,in_); float e=(po-R)/.0045; rl+=exp(-e*e)*(1.-smoothstep(.7,1.1,a))*.9; float tk=step(.82,fract(an*36./6.2832))*step(R+.010,L)*step(L,R+.022)*(1.-smoothstep(.45,.65,a)); rl+=tk*.55*step(.1,a); if(i==0){ float sw=mod(atan(d.y,d.x)+t*7.,6.2832); rl+=in_*exp(-sw*2.6)*.34*(1.-smoothstep(.7,1.1,t)); float rg=fract(L*16.); rl+=in_*smoothstep(.06,.0,abs(rg-.5))*.14*(1.-smoothstep(.5,.9,t)); } } }
      else { float ax=abs(qa.x),y0=.012+.085*ax,dr=smoothstep(0.,.16,t)*ra.x*.5,o2=smoothstep(.16,.62,t),H2=.0045+o2*o2*(.86-.25*ax*(1.-o2)),d=abs(qa.y-y0*(1.-o2)); float sh=max(0.,1.-ax*ax*.9*(1.-o2)); rv=step(d,H2*sh)*step(ax,dr)*step(.045*(1.-smoothstep(.16,.3,t)),ax); age=t-.16-d*.5; float e=(d-H2*sh)/.007,g2=(d-H2*sh)/.05; rl=(exp(-e*e)*1.3+exp(-g2*g2)*.30)*smoothstep(dr+.01,dr-.07,ax)*smoothstep(.02,.07,ax+.07*smoothstep(.14,.3,t))*(1.-smoothstep(.55,.85,t)); rl+=exp(-pow((ax-dr)/.02,2.))*exp(-pow((qa.y-y0)/.008,2.))*(1.-smoothstep(.14,.2,t))*1.5; w=clamp(w+vec2(sign(qa.x)*.012*(1.-o2),0.),0.,1.); ca+=vec2(.007,0.)*(1.-smoothstep(.3,.8,t)); } }
    else if(uVz.y>.999&&uVz.z<.999){ ps=floor(uRes.y/20.); vec2 o=floor(uRes*.5)+floor(ps*.5),g=floor((px-o)/ps),m=(g+.5)*ps/uRes.y; float fr=length(vec2(uRes.x/uRes.y,1.))*.5,d=length(m); pn=h(g+41.); pt=uVm.x-d/fr*uVm.y-pn*.07;
      float lv=pt<.09?ps:pt<.18?floor(ps*.25):pt<.26?2.:1.; w=((floor((px-o)/lv)+.5)*lv+o)/uRes; float q=(d-uVm.x/uVm.y*fr+.07)/.07; w=clamp(w+m/(d+.01)*.022*exp(-q*q),0.,1.); } }
  vec3 c=vec3(texture2D(tA,w+ca).r,texture2D(tA,w).g,texture2D(tA,w-ca).b); if(uFeel.x>.05){ vec2 o=vec2(sin(uTime*.9),.35*cos(uTime*.7))*.036*uFeel.x; c=mix(c,texture2D(tA,clamp(w+o,0.,1.)).rgb,.48*min(1.,uFeel.x*1.6)); } c=c*c*4.; vec3 b=texture2D(tB,vis?w:u).rgb; c+=b*b*4.*.55; vec2 la=(cc-uOffc)*vec2(uRes.x/uRes.y,1.); float glass=uLens>.5&&uRet>0.?texture2D(tRet,clamp(la/uRetS+.5,0.,1.)).b*step(max(abs(la.x),abs(la.y)),uRetS*.5):0.; c*=uExp*mix(1.,uGlassE,glass);
  float L=dot(c,vec3(.3,.55,.15)); float sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); float keep=min(1.,.42+.5*smoothstep(.12,.7,sat/(L+.02)*.6)+uFeel.y*.55+uFeel.z*.3); c=max(mix(vec3(L),c,keep*uCol),0.);
  // Goggles. Each spot is judged against what is round it, so dark corners and bright doorways both keep their shapes; the tube adds its own colours, sparkle and halo
  vec3 nv=vec3(0.); float ring=1.; if(uNV>0.){ vec2 t=1./uRes; float l0=dot(c,vec3(.42,.4,.18)),n1=0.,n2=0.,m1=0.,m2=0.,mine=1.-smoothstep(.2,.8,texture2D(tA,u).a),same=l0/(4.*uExp+1e-4); for(int i=0;i<8;i++){ float g=float(i)*.785+.3; vec2 o=vec2(cos(g),sin(g)); vec4 q=texture2D(tA,u+o*t*2.2); n1+=mix(same,min(dot(q.rgb*q.rgb,vec3(.42,.4,.18)),same*5.+.03),max(mine,step(.5,q.a))); q=texture2D(tA,u+o*t*(17.+9.*mod(float(i),3.))); float v2=mix(same,dot(q.rgb*q.rgb,vec3(.42,.4,.18)),step(.5,q.a)); n2+=v2; if(v2>m1){ m2=m1; m1=v2; } else m2=max(m2,v2); } /* the two brightest far off are left out, or a thread of light prints dark copies of itself */ n1*=.5*uExp; n2=(n2-m1-m2)*(8./6.)*.5*uExp;
    float room=n2*.75+l0*.25+.006, rel=l0/(l0+room), tone=1.-exp(-pow(l0*15.,.55)*.95), edge=clamp((l0-n1)/(l0+n1+.004),-1.,1.), q=clamp(tone*.56+(rel-.5)*1.15+.10+edge*.42,0.,1.3); float glare=dot(b,vec3(.34)); q+=glare*glare*2.4*(1.-mine*.7); q=mix(q,clamp(tone*.17+max(edge,0.)*.16+.05,0.,.36),mine); // your own gun stays a dark shape: it is too close to be in focus, and must not dazzle
   
    vec2 a=cc*vec2(uRes.x/uRes.y,1.); if(uNK<.5) ring=smoothstep(uNR,uNR-.05,length(a)); else if(uNK<2.5){ float w=length(max(abs(a)-vec2(uNR*.42,0.),0.)); ring=smoothstep(uNR*.84,uNR*.84-.04,w); } else ring=smoothstep(.56,.5,length(max(abs(a)-vec2(uRes.x/uRes.y*.5-.44,0.),0.)));
    float fl=floor(uTime*24.),sp=h(px+fl*11.),dk=1.-min(tone,1.); q+=(sp-.5)*(.035+.10*dk)*(uNK<.5?1.3:.7)*(.35+uGrain*.8); q+=step(.9972,h(px*.5+fl*3.))*dk*.4*(uNK<.5?1.:.4); q=clamp(q,0.,1.25); vec3 hue=c/(l0+.004); hue=mix(vec3(1.),clamp(hue,.45,1.9),uNK<.5?.42:.38);
    if(uNK<.5){ nv=mix(vec3(.004,.022,.024),vec3(.05,.25,.13),smoothstep(.04,.4,q)); nv=mix(nv,vec3(.36,.72,.30),smoothstep(.32,.7,q)); nv=mix(nv,vec3(.93,1.,.78),smoothstep(.62,1.05,q)); }
    else { nv=mix(vec3(.012,.022,.034),vec3(.13,.21,.27),smoothstep(0.,.42,q)); nv=mix(nv,vec3(.47,.61,.66),smoothstep(.34,.8,q)); nv=mix(nv,vec3(1.,.98,.9),smoothstep(.76,1.2,q)); }
    nv*=hue; if(uNK>2.5){ vec4 k=texture2D(tScan,u); float n=0.; for(int i=0;i<8;i++){ float g=float(i)*.785; n+=texture2D(tScan,u+vec2(cos(g),sin(g))*t*1.6).a; } float ed=clamp(abs(k.a-n/8.)*2.4,0.,1.); nv=mix(nv,vec3(1.,.5,.12),clamp(ed+k.a*.22,0.,1.)); } }
  c=1.-exp(-c*1.75); c=pow(c,vec3(.80)); L=dot(c,vec3(.3,.55,.15)); c*=mix(vec3(.93,1.02,.93),vec3(1.05,1.0,.90),smoothstep(.05,.6,L));
  if(uFeel.y+uFeel.z>.002){ float k=uFeel.y,l=dot(c,vec3(.3,.55,.15)),a=k*(.17*sin(uTime*.37)+.16*sin(uTime*.9+r2*9.)); vec3 ax=vec3(.57735); c=max(mix(vec3(l),c,1.+2.1*k+.7*uFeel.z),0.); c=max(c*cos(a)+cross(ax,c)*sin(a)+ax*dot(ax,c)*(1.-cos(a)),0.); c=c*(1.+.22*k+.38*uFeel.z)+uFeel.z*.025*vec3(1.,.86,.62); }
  c=pow(c,vec3(1./uGain)); if(uNV>0.) c=mix(c,mix(c*.45,pow(nv,vec3(1./uGain)),ring),uNV*mix(1.,glass*uRet,uOnly)); c*=1.-r2*1.25*uVig*(1.-glass); float f=floor(uTime*20.); float g=h(px+f*17.)-.5; c+=g*(.05+.05*(1.-L)*L*4.+0.)*uGrain;
  float sc=step(.9985,h(vec2(floor(px.x),floor(f*.5))))*step(.75,h(vec2(floor(f*.3),1.7))); c+=sc*.045*uGrain; c+=.012*uGrain*(texture2D(tNoise,u*vec2(1.2,.8)+floor(f*.25)*.37).r-.5);
  if(uHeat>0.){ vec4 q=texture2D(tScan,u); float g=dot(c,vec3(.34)); if(uNK>1.5&&uNV>.5) g=dot(nv,vec3(.34))*2.6; vec3 cold=vec3(.10,.115,.13)*(.35+1.5*g), hot=mix(vec3(.75,.28,.05),vec3(1.,.93,.72),q.r); c=mix(c,mix(cold,hot,q.a),uHeat*mix(1.,glass*uRet,uOnly)); }
  if(uRet>0.){ vec2 a=(u-.5-uOffc)*vec2(uRes.x/uRes.y,1.); vec4 q=texture2D(tRet,clamp(a/uRetS+.5,0.,1.)); float ins=step(max(abs(a.x),abs(a.y)),uRetS*.5); q.rg*=ins; if(uLens>.5){ q.rg*=q.b; float rr=length(a)/uRetS*2.;
      // The eye drifts behind the glass: a soft dark crescent creeps in from the side you lean to
      vec2 sa=a+uSway*2.2; float eyeb=smoothstep(1.02,.80,length(sa)/uRetS*2.),in2=0.,edge=0.; for(int i=0;i<20;i++){ float g=float(i)*2.4; vec2 o=vec2(cos(g),sin(g))*sqrt((float(i)+.5)/20.)*1.25; in2+=texture2D(tRet,clamp((a+o*.016)/(uRetS*1.17)+.5,0.,1.)).b*step(max(abs(a.x),abs(a.y)),uRetS*.58); edge+=texture2D(tRet,clamp((a*1.03+o*.012)/uRetS+.5,0.,1.)).b; } in2/=20.; edge/=20.;
      c*=mix(1.,(.30+.70*eyeb)*(1.-.35*smoothstep(.55,1.,rr)),q.b*uRet);
      // Rubber eyepiece, just out of focus, with the light of the picture on its inner lip
      float shade=in2*(1.-q.b); vec3 shell=vec3(.017,.018,.018)*(1.+.7*texture2D(tNoise,u*3.).r)+vec3(.045,.048,.046)*smoothstep(.35,.0,abs(in2-.62))*(.35+.65*smoothstep(-.3,.4,a.y))+vec3(.03,.032,.03)*edge*edge;
      c*=1.-uRet*.10*(1.-q.b)*(1.-smoothstep(.55,1.15,length(a))); c=mix(c,shell,smoothstep(.0,.7,shade)*uRet); }
    // A dark edge round everything lit, so it reads on fog, on snow-bright phosphor and on its own colour alike
    float o=0.; vec2 s=vec2(1.7/(uRes.y*uRetS)); for(int i=0;i<8;i++){ float g=float(i)*.785; o=max(o,texture2D(tRet,clamp(a/uRetS+.5+vec2(cos(g),sin(g))*s,0.,1.)).r); } o*=ins*(uLens>.5?q.b:1.)*(1.-q.r);
    vec3 rc=min(uRetC*mix(.62,.5,uNV),1.); float lit=smoothstep(.16,.5,dot(c,vec3(.34))); rc=mix(rc,vec3(1.),mix(.2*(1.-lit),.1,uNV)); if(uNV>.5) rc=rc.g>rc.r?mix(rc,vec3(1.),.72):mix(rc,vec3(1.,.93,.86),uNK<.5?.10:.04);
    c*=1.-q.g*uRet*.94; c*=1.-o*uRet*mix(mix(.34,.78,lit),.86,uNV); c+=rc*o*uRet*.10*(1.-uNV)*(1.-lit); c=mix(c,rc,clamp(q.r*1.25,0.,1.)*uRet*.96); }
  if(uScan>0.&&uHeat<.5){ vec2 t=1./uRes; vec4 q=texture2D(tScan,u); float a=q.a,n=0.; vec3 wide=vec3(0.); for(int i=0;i<8;i++){ float g=float(i)*.785; vec2 o=vec2(cos(g),sin(g)); n+=texture2D(tScan,u+o*t*1.5).a; vec4 k=texture2D(tScan,u+o*t*4.); wide+=vec3(k.a*(.35+k.g)); } n/=8.; wide/=8.;
    float edge=clamp(abs(a-n)*2.2,0.,1.),line=step(.34,fract(px.y*.34+floor(uTime*24.)*.13)),far=mix(.5,1.,max(q.g,wide.r*.7)); vec3 tint=mix(vec3(.10,.42,.5),vec3(.5,.98,1.),q.r); float body=a*(.16+.5*q.r)*(.6+.4*line); c=mix(c,tint*far,clamp(body*uScan*1.25,0.,.85)); c+=vec3(.42,.95,1.)*(edge*far*.9+(1.-a)*wide.r*.16)*uScan; }
  // The inside of a helmet: a soft dark edge the shape of its window, a little of its glass, and breath on it
  if(uHelm.x>.01){ vec2 q=abs(cc)-(uHelm.yz-.09); float e=length(max(q,0.)),b=.5+.5*sin(uTime*1.5); c=mix(c,c*vec3(.86,.93,.95),uHelm.w*uHelm.x); c+=vec3(.05,.055,.055)*smoothstep(.05,.11,e)*(.35+.4*b)*uHelm.w*uHelm.x; c*=1.-uHelm.x*.94*smoothstep(.06,.125,e+.006*texture2D(tNoise,u*2.).r); }
  if(uPlate.x>.5){ float t=uPlate.y,k=uPlate.x,d,s; t=t*t*(3.-2.*t);
    if(k<1.5){ s=mix(-.62,1.2,t); d=max(cc.y-s,s-.62-cc.y); d+=.05*cc.x*cc.x; }
    else if(k<2.5){ s=mix(.2,.62,t); d=s-abs(cc.y)-.12*cc.x*cc.x; }
    else if(k<3.5){ s=mix(-.03,.66,t); d=s-abs(cc.x)+.05*cc.y*cc.y; }
    else if(k<4.5){ d=cc.x-mix(.62,-.66,t); if(uPlate.z<.6) d=max(d,.012-abs(fract(cc.x*7.)-.5)*.1); }
    else if(k<5.5){ float y=(.5-cc.y)*4.,i=clamp(floor(y),0.,3.),u=clamp(t*2.2-i*.36,0.,1.); d=(fract(y)-(1.-u*1.02))/4.; }
    else { s=mix(.62,-1.2,t); d=max(s-cc.y,cc.y-s-.62); d-=.05*cc.x*cc.x; }
    float m=smoothstep(.004,-.004,d)*uPlate.z*smoothstep(0.,.07,uPlate.y)*smoothstep(1.,.93,uPlate.y),e=smoothstep(.022,0.,abs(d+.011)); float n=texture2D(tNoise,u*3.).r; c=mix(c,vec3(.02,.021,.023)*(.5+n*1.1)+vec3(.17,.175,.18)*e*(.4+n*.6),m); c*=1.-.55*smoothstep(.05,0.,d)*step(0.,d)*smoothstep(0.,.07,uPlate.y)*smoothstep(1.,.93,uPlate.y); }
  if(vis){ float seal=uVz.y,live=step(.999,seal),n=h(px+floor(uTime*24.)*13.); if(live<.5){ vec3 am=vec3(0.); for(int i=0;i<10;i++){ float g=float(i)*2.4; vec3 q=texture2D(tB,.5+vec2(cos(g),sin(g))*sqrt((float(i)+.5)/10.)*.46).rgb; am+=q*q*4.; q=texture2D(tA,.5+vec2(cos(g+1.),sin(g+1.))*sqrt((float(i)+.5)/10.)*.44).rgb; am+=q*q*4.; } am=1.-exp(-am/10.*uExp*1.75); am=mix(vec3(dot(am,vec3(.34))),am,.5);
      bool gls=vz.a>.25&&vz.a<.75; vec3 pa=am*vz.r*uVh*1.25*uVt+uVl*vz.b*(.55+.45*step(.5,fract(uTime*3.))); if(gls) c=c*vec3(.44,.60,.47)*(1.-smoothstep(.90,.99,seal))+am*vz.r*.30*uVh*vec3(.8,1.,.85); else c=mix(c*(1.-.35*seal),pa,step(.75,vz.a)); c*=1.+uVz.w*.9; c+=am*uVz.w*.25; }
    else { vec3 p=c; if(uVz.z<.999&&uVm.w>.5){ float L2=dot(c,vec3(.3,.55,.15)),col=smoothstep(.10,uVm.w>3.5?.55:.48,age); p=mix(uVg*(.06+1.1*L2),c,col);
        if(uVm.w<1.5){ float we=.5+.5*sin(px.x*1.9+sin(px.y*.21)*.7); p*=mix(.35+.65*we,1.,smoothstep(.05,.5,age)); } else if(uVm.w<2.5){ p*=mix(1.,pn,ps*.9+.1*(1.-smoothstep(.5,.8,age))); p*=1.+.5*exp(-max(age,0.)*8.); } else if(uVm.w>3.5) p*=1.-.28*(1.-col)*step(.5,fract(px.y*.5));
        p=p*rv+uVg*rl; }
      else if(uVz.z<.999){ vec2 o=floor(uRes*.5)+floor(ps*.5),f=mod(px-o,ps),s=fract(f/ps*4.)-.5; float L2=dot(c,vec3(.3,.55,.15)),r2_=(pt-.19)/.04,r3_=(pt-.36)/.05,fl=exp(-max(pt,0.)*17.)+.42*exp(-r2_*r2_)+.16*exp(-r3_*r3_),bead=mix(smoothstep(.55,.30,length(s)),1.,smoothstep(.12,.36,pt)),seam=mix(step(1.,min(f.x,f.y)),1.,smoothstep(.22,.55,pt));
        p=mix(uVg*(.10+1.15*L2),c,smoothstep(.04,.24,pt))*(1.+1.5*fl)+uVg*fl*.42; p*=bead*seam; if(pn>.88&&pt<.3) p*=step(.45,fract(pt*13.)); p*=step(0.,pt); }
      float e=length(max(abs(cc)-vec2(.2,.12),0.)*vec2(1.,1.05)); c=p*(1.-uVm.z*smoothstep(.32,.47,e+.012*texture2D(tNoise,u*2.).r)); } c+=(n-.5)*.03*uGrain*(1.-live*step(uVz.z,.3)); if(live>.5&&uVm.x<0.) c=vec3(0.); }
  if(uMask>0.){ float e=length(max(abs(cc)-vec2(.2,.12),0.)*vec2(1.,1.05)); float b=.5+.5*sin(uTime*1.9); float fogg=smoothstep(.1,.5,-cc.y+.06)*b*.07+smoothstep(.16,.3,e)*.03; c=mix(c,vec3(.3,.32,.3),fogg*uMask); c*=1.-uMask*smoothstep(.27,.37,e+.012*texture2D(tNoise,u*2.).r); }
  if(uNV>0.&&uNK>1.5&&uNK<2.5) c*=mix(1.,ring*.97+.03,uNV); c=mix(c,vec3(1.,.99,.95),clamp(uWhite*1.5,0.,1.)); c.gb*=1.-uHurt*(.35+r2*1.6);
  // Blood on the glass. The drops are in the order they come, so more of them show as he gets worse, and a hit throws its own in from the side it came from
  { float bl=0.,asp=uRes.x/uRes.y; vec2 rag=(vec2(texture2D(tNoise,u*vec2(.55,.31)).r,texture2D(tNoise,u*vec2(.55,.31)+.43).r)-.5)*.05+(vec2(texture2D(tNoise,u*vec2(1.9,1.07)).r,texture2D(tNoise,u*vec2(1.9,1.07)+.31).r)-.5)*.022; vec4 q=texture2D(tBlood,vec2(u.x,1.-u.y)+rag); if(uBlood>.004) bl=smoothstep(1.-uBlood*.92,1.-uBlood*.92+.07,q.r); for(int i=0;i<3;i++){ vec4 v=uHitA[i]; if(v.w<.01) continue; vec2 a=cc*vec2(asp,1.); float e=min(.5/max(abs(v.y),.001),asp*.5/max(abs(v.x),.001)),y=(e-dot(a,v.xy))/.46,x=dot(a,vec2(v.y,-v.x))*v.z/1.05+.5; if(y<1.&&x>0.&&x<1.) bl=max(bl,smoothstep(1.02-v.w,1.1-v.w,texture2D(tBlood,vec2(x+rag.x*1.6,max(y+rag.y*1.6,.01))).g)); }
    if(bl>0.){ float th=.22+1.05*q.b*q.b+.5*smoothstep(.95,.35,bl),g=dot(c,vec3(.34)); vec3 b3=uBloodC*(.35+1.1*g+.35*uExp*.2)*th; b3+=vec3(.5,.42,.4)*pow(q.b,9.)*.35*g; c=mix(c,b3,bl*(.80+.14*q.b)); } }
  // Bad air: black closing in from the edges in slow clouds, with gaps he can still see through
  if(uFeel.w>.004){ vec2 p=cc*vec2(uRes.x/uRes.y,1.); float n=texture2D(tNoise,p*.21+vec2(uTime*.006,-uTime*.009)).r*.62+texture2D(tNoise,p*.55-vec2(uTime*.013,uTime*.005)).r*.38,k=uFeel.w,th=.40+.30*k+(length(p)-.42)*(.16+.34*k); c*=1.-.97*smoothstep(th+.10,th-.07,n)*smoothstep(0.,.14,k); }
  c*=uFade; float n=34.; c=floor(max(c,0.)*n+bayer(px))/n; gl_FragColor=vec4(c,1.); }`;
