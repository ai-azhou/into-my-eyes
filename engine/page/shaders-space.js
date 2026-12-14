// 黑洞、星云、星光。画面坐标 s：以画面中心为 0，宽度为 1，y 向下。
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uRes; uniform float uT, uTau, uTravel, uRoll, uZoom;
uniform sampler2D tNoise;
in vec2 vPix; out vec4 outC;
const float PI=3.14159265;
#define sat(x) clamp(x,0.,1.)
float ramp(float a,float b,float s){float x=sat((s-a)/(b-a));return x*x*(3.-2.*x);}
float sq(float a){return a*a;}
float bell(vec2 p){return exp(-dot(p,p));}
vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
vec4 rand4(vec2 p){return textureLod(tNoise,(p+.5)/1024.,0.);}
float noise1(vec2 p,float lod){return textureLod(tNoise,(p+.5)/1024.,lod).r;}
float fBm(vec2 p){float n=.52*noise1(p,0.);p=turn(p,.674)*2.09+15.;n+=.258*noise1(p,0.);p=turn(p,.674)*2.09+15.;
  n+=.136*noise1(p,0.);p=turn(p,.674)*2.09+15.;return n+.086*noise1(p,0.);}
vec3 sparks(vec2 p,float t,float den,float size,float flare,float cold,float minSize){
  vec2 id=floor(p);vec4 h=rand4(id);vec2 q=fract(p)-(.12+.76*h.xy);float r2=dot(q,q);
  float own=size*(.24+.76*h.w*h.w),rad=max(minSize,own);
  float w=exp(-r2/(rad*rad))*sq(own/rad);
  float f=1.+.33*sin(t*(h.x*2.6+1.2)+h.z*52.6);
  vec3 col=mix(vec3(1,.73,.39),vec3(.65,.97,1.),ramp(.24,.76,h.y+.35*cold));
  float ray=exp(-7.*abs(q.x*q.y)/(rad*rad)-sqrt(r2)*.62/rad);
  return col*f*(.37+.68*h.x)*ramp(1.-den,1.-den+.07,h.z)*(w+flare*(ray*.73+exp(-sqrt(r2)*.21/rad)*.20))*ramp(.145,.1,sqrt(r2));}
float cornea(float t){return t<8.?exp(.991*sq(max(0.,t-5.24))+4.81*sq(clamp(t-5.856,0.,.51))):1.;}
float irisZoom(float t){return 1.+.208*ramp(5.47,5.885,t)*ramp(7.68,6.081,t);}
vec3 starMap(sampler2D m,vec2 xy,float lod){return textureLod(m,xy,max(lod,0.)).rgb;}
// ---- 调色：自带素材是琥珀色的。把暖的部分转到主角虹膜的色相，冷的部分可以单独转 ----
uniform vec4 uTint;      // x 暖部转多少弧度  y 暖部浓度  z 冷部转多少弧度  w 冷部浓度
uniform vec4 uRampOn;    // x 是否用三个颜色的渐变  y 冷暖  z 整体浓度  w 0 表示完全不调
uniform vec3 uRampA,uRampB,uRampC;
vec3 toLab(vec3 c){c=c*c*(.305*c+.695);
  vec3 l=pow(max(vec3(dot(c,vec3(.4122,.5363,.0515)),dot(c,vec3(.2119,.6807,.1074)),dot(c,vec3(.0883,.2817,.6300))),0.),vec3(1./3.));
  return vec3(dot(l,vec3(.2105,.7936,-.0041)),dot(l,vec3(1.9780,-2.4286,.4506)),dot(l,vec3(.0259,.7828,-.8087)));}
vec3 fromLab(vec3 q){vec3 l=vec3(q.x+.3963*q.y+.2158*q.z,q.x-.1056*q.y-.0639*q.z,q.x-.0894*q.y-1.2915*q.z);l=l*l*l;
  vec3 c=max(vec3(dot(l,vec3(4.0767,-3.3077,.2310)),dot(l,vec3(-1.2684,2.6098,-.3413)),dot(l,vec3(-.0042,-.7034,1.7076))),0.);
  // 上面近似的反函数
  vec3 g=sqrt(c);for(int i=0;i<2;i++){vec3 f=g*g*(.305*g+.695)-c;vec3 d=g*(.915*g+1.39)+1e-4;g=max(g-f/d,0.);}return g;}
const mat3 LOOK=mat3(.8273,-.2198,.0153,.1630,1.3636,.0689,.0097,-.1438,.9158); // 自带宇宙素材的基调：天更青、气体更红
vec3 grade(vec3 col){
  col=max(LOOK*col,vec3(0));if(uRampOn.w<.5)return col;
  float over=max(1.,max(col.r,max(col.g,col.b)));vec3 q=toLab(col/over);
  // 把颜色拆成「暖的那一份」和剩下的：只有暖的那份换成新颜色，过渡是连续的，不会出色块边
  const vec2 A=vec2(.498,.867),B=vec2(-.867,.498);
  float w=max(0.,dot(q.yz,A)),side=dot(q.yz,B),f=w/(w+.022);vec2 cold=q.yz-A*w-B*side*f;
  cold=turn(cold,uTint.z)*uTint.w;
  if(uRampOn.x>.5){
    float L=q.x;vec3 lo=toLab(uRampC),mi=toLab(uRampB),hi=toLab(uRampA);
    vec3 t=L<.60?mix(vec3(L*.92,lo.yz*ramp(.02,.3,L)),vec3(L,mi.yz),ramp(.16,.58,L)):mix(vec3(L,mi.yz),vec3(L,hi.yz),ramp(.62,.95,L));
    q=vec3(mix(q.x,t.x,f),t.yz*f*min(1.15,w/.10)+cold);
  }else{
    float still=uTint.x==0.&&uTint.y==1.?1.:0.;vec2 N=turn(A,uTint.x),M=turn(B,uTint.x);
    float c=w*uTint.y;c=mix(c/(1.+sq(c/.26)),c,still);q.yz=N*c+M*side*f*uTint.y*mix(.42,1.,still)+cold;
  }
  q.yz*=uRampOn.z;q.yz+=uRampOn.y*vec2(.012,.042)*ramp(.02,.4,q.x);
  return fromLab(q)*over;}
`;

// 从盘面正上方看的旋涡气体 + 倒下去之后的侧视厚盘。光线弯曲查表，表由 raytable.js 现算
export const HORIZON = `
uniform sampler2D tGas,tArch,tStars,tDisc,tStrip,tRay;
uniform vec4 uBH;   // x 盘的厚薄 y 倾斜上限(弧度) z 转速 w 亮度
uniform vec4 uBH2;  // x 细光圈粗细 y 黑心大小 z 光线弯曲 w 星星多少
uniform vec4 uLook; // x 断裂程度 y 远侧拱起的亮环 z 前盘 w 火星
uniform vec4 uLook2;// x 明暗反差 y 盘的外缘 z 侧视时保留多少旋涡 w 盘的暗红
float invR(float b,float phi){return textureLod(tRay,vec2(((sqrt(b*.01)-.001)/.999*2047.+.5)/2048.,(phi/(2.*PI)*512.+.5)/513.),0.).r;}
vec3 curvedSky(vec2 p,float r){
  float theta=atan(p.y,p.x)/(2.*PI)+.5,offset=max(.0008,r-1.);vec3 col=vec3(0);
  for(int i=0;i<3;i++){float depth=float(i),period=32.+32.*depth;
    float phase=fract(theta+.013*uT*(.41+depth*.46)+.4*depth);
    vec2 q=vec2(phase*period,log(1.+offset*7.9)*(8.3+depth*6.24)+depth*14.+.07*uT);
    vec4 pin=rand4(floor(q));vec2 local=fract(q)-.5-(pin.xy-.5)*vec2(.32,.62);
    float stretch=.055+.235*sq(pin.w)*uBH2.z,thickness=(.036+.041*pin.z)*(1.+.84/(.6+uRes.x/480.));
    float streak=bell(local/vec2(stretch,thickness)),point=bell(local/vec2(stretch*.32,thickness*.56));
    col+=mix(vec3(.47,.79,.96),vec3(1,.92,.69),pin.x)*ramp(.48,.78,pin.z)*(.49*streak+.54*point)*(.31+.69*pin.y);}
  return col*ramp(.998,1.045,r)*ramp(1.83,1.36,r);}
vec3 gas(vec2 p,float t,float pixels){
  float r=length(p),age=(t-5.91)*uBH.z,omega=1.05*pow(max(1.,r),-1.43);
  vec2 a=turn(p,-age*omega);float f=fBm(a*6.2+1.56)-.5,g=fBm(a*27.6-1.56*age)-.5;
  vec2 w=a*(1.+(.036*f+.011*g)*abs(age));float lod=log2(379./pixels)-.42;
  vec3 col=starMap(tGas,.5+w*vec2(.185,.10406),lod);col*=ramp(2.92,2.21,max(abs(w.x),abs(w.y)*.5625));
  vec2 b=turn(w,.68+.39*age*(1.36-r));vec3 str=starMap(tDisc,.5+.105*b,lod-.28);
  float v=ramp(1.,1.28,r)*ramp(4.5,2.44,r);col=col*(1.+.15*f+.11*g)+v*str*(.12+.08*f);
  float v2=ramp(.99,1.28,r)*ramp(2.59,1.61,r);
  col+=vec3(1.09,1.03,.946)*v2*(.25*sparks(a*23.,t,.75,.047,0.,.15,0.)+.32*sparks(a*47.+177.,t,.56,.056,0.,.23,0.))*(1.+uLook.w);
  return col;}
// 有厚度的盘：沿弯曲光线穿过倾斜的气层，从前往后累加发光和遮挡
vec4 strata(vec2 n,float b,float tilt,float px,float t,bool back){
  float slope=n.y*sin(tilt),phi=atan(cos(tilt),slope)+(back?PI:0.),norm=max(.16,length(vec2(slope,cos(tilt))));
  float u=invR(b,phi);if(u<.008||u>.29)return vec4(0);
  vec3 light=vec3(0);float trans=1.;int steps=back?6:12;float age=(t-7.74)*uBH.z,lod=log2(580./px)+(back?1.4:0.);
  for(int j=0;j<steps;j++){
    float height=((float(j)+.5)/float(steps)-.5)*2.,beta=phi+height*.061*uBH.x/norm,ir=invR(b,beta);
    if(ir<.022||ir>.194)continue;
    vec2 deproj=vec2(n.x*sin(beta),slope*sin(beta)/max(.1,sin(tilt))*cos(tilt)+cos(beta)*sin(tilt));
    float dr=log(1./(5.38*ir)),speed=1.14*pow(5.38*ir,1.45);vec2 loc=turn(deproj,-age*speed);
    float f=fBm(loc*6.6+dr*11.+.32*height),ridge=dr+.053*(f-.5),sw=atan(loc.y,loc.x)/(2.*PI)+.5;
    vec2 tc=vec2(sw*1.97+.12*ridge,.011+ridge*.477+.014*(f-.5));vec3 seed=starMap(tStrip,tc,lod);
    vec2 pole=turn(loc,.56*dr);float clumps=fBm(pole*21.+dr*33.+height*.59),grit=noise1(pole*87.+ridge*195.+height*1.5,lod-1.2);
    float shape=height-(f-.5)*1.55,density=exp(-sq(shape*1.72))*(.37+clumps*1.24);
    density*=ramp(-.03,.125,dr)*ramp(1.71,.79,dr);density*=mix(1.,ramp(.46,.66,clumps),uLook.x);
    float ext=1.-exp(-density*(6.1/float(steps))),shade=starMap(tStrip,tc-vec2(.002,.021),lod+1.6).g;
    float self=exp(-max(0.,shade-seed.g)*2.23-.62*max(0.,.42-clumps));
    vec3 emission=seed*(.8+.36*clumps+.26*(grit-.5))*self;
    emission*=mix(vec3(1.16,1.11,1.12),vec3(.77,.57,.49),.5+.48*deproj.x*sign(uBH.z+1e-5));
    light+=trans*ext*emission;trans*=1.-ext;}
  return vec4(light,1.-trans);}
// 断裂的盘：一条条顺着气流的暗烟，中间露出烧红的亮脉。返回 0（全暗）到 1 多一点（最亮）
float char_(vec2 p,float r,float wind,float seed){
  vec2 q=turn(p/max(r,.001),wind*log(max(r,.2))+seed)*(1.2+r);float a=fBm(q*3.1+seed*7.),b=fBm(turn(q,.9*a)*8.7+3.+seed);
  return .05+.95*ramp(.36,.66,.62*a+.38*b)+.55*ramp(.62,.78,b)*ramp(.4,.6,a);}
vec3 smoulder(vec3 c){float L=dot(c,vec3(.34,.52,.14));L=max(L,0.);return vec3(1.55*L/(1.+.45*L),1.22*L*L/(1.+.35*L*L),.82*L*L*L);}
float shadowScale(float t){return mix(1.,uBH2.y,ramp(6.35,7.5,t)*ramp(9.5,8.7,t));}
vec3 horizon(vec2 s){
  float t=uT,dt=t-8.,spin=uBH.z;float k=ramp(6.50,7.88,t),inc=ramp(6.65,7.81,t);
  float full=uBH.y/1.405;float tilt=uBH.y*inc+.072*sin(t*2.8)*inc*min(1.,full);
  inc*=ramp(.42,.95,full); // 倾斜不够时保持旋涡，不切到侧视
  float angle=uRoll-.265*k*min(1.,full)+.58*ramp(7.66,9.59,t)*min(1.,full);
  float R=29.35*exp(uTravel)/3264.*irisZoom(t)*shadowScale(t);
  vec2 follow=vec2(-.082,.06)*sin(k*PI)+vec2(.031,-.084)*k;follow+=vec2(-.135,.61)*ramp(8.48,9.84,t);
  vec2 p=turn((s-follow)/R,-angle);float r=length(p),px=R*uRes.x;vec2 n=p/max(.0001,r);float b=r*5.19615;
  vec2 behind=s-vec2(.027,-.019)*dt,skyUV=.5+turn(behind,-.36)*vec2(.299,.531)*exp(-.093*dt);
  vec2 lens=turn(n,-.36)*vec2(.066,.117)*sq(1./max(.92,r))*uBH2.z;float lod=log2(328./px)-.31;
  float starG=uBH2.w;
  vec3 sky=starMap(tStars,skyUV-lens,log2(1030./uRes.x)-.48)*vec3(.75,.82,.88);
  vec3 sky2=starMap(tStars,.31+turn(s,-.19)*vec2(.33,.59)*exp(-.27*dt),log2(1070./uRes.x)-.29);
  sky+=sky2*vec3(.143,.176,.202);
  vec3 dim=starMap(tStars,skyUV-lens,4.5)*vec3(.75,.82,.88);sky=max(vec3(0),dim+(sky-dim)*min(starG,1.6)); // 少：只留暗的底子
  sky+=sparks(behind*57.+89.,t,.37*min(starG,1.5),.046,0.,.85,30./uRes.x)*.43*starG;
  sky+=sparks(behind*96.+31.,t,.5*max(0.,starG-1.),.05,0.,.6,46./uRes.x)*.5*max(0.,starG-1.);
  sky*=ramp(1.049,1.45,r);
  vec3 core=vec3(.003,.007,.009);
  float mu=sqrt(sq(cos(tilt))+.052*sq(sin(tilt)));
  float bend=.056*sq(p.x)*inc,y=p.y+bend,frontH=y/mu,ly=ramp(-.15,.36,y);
  vec2 plane=vec2(p.x,mix(p.y/mix(mu,1.,ramp(.42,.95,full)),frontH,ly));plane.x*=1.-.26*sq(inc)*ramp(.03,.79,frontH);
  vec2 tangent=plane/max(length(plane),.0001);float rad=length(plane),rimOffset=mix(.131,.027,ly)*inc;
  float d=max(0.,rad-1.16),outer=1.-.79*ramp(6.14,6.99,t),sampleR=rad-rimOffset-outer*d*d/(1.05+d)*.861;
  sampleR=mix(sampleR,1.+(sampleR-1.)/uLook2.y,ramp(6.5,7.3,t)*step(1.,sampleR));
  vec3 pigment=gas(turn(tangent,.24*(rad-sampleR))*sampleR,t,px);
  // 断裂程度：把气体咬成一块一块的余烬
  if(uLook.x>0.){float on=uLook.x*ramp(6.1,7.1,t);vec2 pl=tangent*sampleR;pigment*=mix(1.,char_(turn(pl,-.5*(t-5.9)*spin*pow(max(1.,sampleR),-1.4)),sampleR,2.6,.3),on*step(.98,sampleR));}
  vec3 skyMask=sky*ramp(1.69,2.95,sampleR);pigment+=skyMask+sky2*ramp(1.,.24,r)*ramp(6.92,6.04,t)*.52;
  float lift=mix(1.,uBH.w,ramp(6.2,7.2,t)); // 亮度只在离开眼睛以后起作用
  if(inc<=.0){
    float ringR=abs(rad-1.001),fw=max(.0009,.62/px)*max(uBH2.x,.01);
    float flat2=ramp(6.6,7.4,t)*ramp(.9,.5,full);
    vec3 v=mix(pigment,core,flat2*ramp(1.0,.96,rad));
    v+=vec3(1,.766,.487)*flat2*uBH2.x*.55*(exp(-sq(ringR/fw))*.6+exp(-ringR*90.)*.2);
    return v*lift;}
  vec2 dir=n;float rr=r;vec2 stream=p+vec2(.335*dt*spin,0);stream.y+=.056*(sq(p.x)-sq(stream.x));
  vec2 drift=turn(dir,-.23*dt*spin);float f=fBm(drift*5.3+rr*3.75)-.5;
  vec2 arc=turn(p,-dt*.178*spin*ramp(1.014,1.29,rr));
  float thick=uBH.x;
  // 拱起来的远侧：厚薄靠沿半径压缩
  float rimIn=1.0+(rr-1.0)/mix(1.,thick,.75);vec2 arcP=arc*(rimIn/max(rr,.001));
  vec2 arcUV=(vec2(1549,2763)+turn(arcP,-.33)*631.)/vec2(3060,5440);
  vec3 rearPaint=starMap(tArch,arcUV,lod-.04);
  vec4 front=strata(n,b,tilt,px,t,false);vec4 ghost=strata(n,b,tilt,px,t,true);
  vec3 sparse=.30*curvedSky(p,r)*min(starG,1.8);
  vec2 lensUV=vec2(.16*atan(dir.y,dir.x)+.52-.031*dt*spin,.02+abs(rr-1.047)*12.);
  vec3 secondary=starMap(tStrip,lensUV,lod+1.)*exp(-abs(rr-1.047)*103.)*(.29+.27*f)*min(uBH2.x,2.)*ramp(0.,.4,uBH2.x);
  vec3 rear=mix(core,sky,ramp(.984,1.14,rr))+.16*ghost.rgb+sparse+secondary;
  float upper=ramp(.23,-.04,y),lower=ramp(.47,.96,y)*ramp(7.25,7.78,t);
  float shell=ramp(1.149,1.295,rimIn)*ramp(2.13,1.51,rimIn),side=ramp(1.25,1.64,abs(p.x))*ramp(1.3*mix(.45,1.,min(thick,1.)),.25*mix(.45,1.,min(thick,1.)),abs(p.y));
  float fill=max(shell*max(upper,lower),side);fill*=ramp(.498,.43,max(abs(arcUV.x-.5),abs(arcUV.y-.5)));
  float rise=ramp(.19,-1.42,p.x);vec3 arcLight=rearPaint*(1.+rise*vec3(-.065,-.109,-.20));
  vec3 alow=starMap(tArch,arcUV,lod+2.99);arcLight+=(.41+.5*uLook2.x)*(rearPaint-alow);
  float bite=uLook.x>0.?mix(1.,char_(turn(p,-.3*dt*spin),rr,1.9,1.1),uLook.x):1.;
  rear=mix(rear,arcLight*bite*uLook.y,fill*min(1.,.15+uLook.y));
  // 近处横过来的前盘
  float span=mix(1.,thick,.8);float fh=.74+(frontH-.74)/span;
  vec2 lanePos=vec2(stream.x,fh*.266);float refY=lanePos.y-.056*sq(lanePos.x);
  vec2 frontUV=(vec2(1549,2763)+turn(vec2(lanePos.x,refY),-.33)*631.)/vec2(3060,5440);
  vec2 st=vec2(.448-lanePos.x*.137,.038+(lanePos.y-.294)*.989);
  float wave=noise1(vec2(lanePos.x*2.3,lanePos.y*14.1),0.)-.5;st.y+=.014*wave+.012*sin(lanePos.x*3.52);
  vec3 lines=starMap(tStrip,st,lod-.1),low=starMap(tStrip,st,lod+2.32);
  vec3 shoulder=starMap(tArch,frontUV,lod+.19),tint=starMap(tArch,frontUV,lod+3.13);shoulder+=.49*(shoulder-tint);
  float asym=ramp(1.67,-1.09,p.x),gain=mix(.943,1.018,asym);vec3 tone=mix(vec3(.92,.69,.54),vec3(1,.971,.95),asym);
  vec3 current=(lines+(.24+.8*uLook2.x)*(lines-low))*tone;
  float edge=1.-ramp(.42,.48,max(abs(frontUV.x-.5),abs(frontUV.y-.5)));
  float nearMask=ramp(.74,1.125,fh+.037*wave)*ramp(4.33,2.46,fh+.17*wave);nearMask*=ramp(2.57,1.69,abs(p.x));
  vec3 cl=mix(current,shoulder,.62*edge*ramp(.208,.36,lanePos.y));
  float turbulent=noise1(vec2(lanePos.x*4.8+2.,lanePos.y*98.),lod-1.),broken=noise1(vec2(lanePos.x*2.41,lanePos.y*34.),lod-1.);
  cl*=1.+.18*(broken-.5)+.084*(turbulent-.5)+.067*wave-.067*asym;
  float absorbing=ramp(.4,.61,lanePos.y)*ramp(.95,.67,lanePos.y);cl*=1.-absorbing*.44*ramp(.67,.18,lines.g);
  cl+=vec3(1,.63,.27)*ramp(.27,.37,lanePos.y)*ramp(.91,.58,lanePos.y)*.071;cl*=gain;cl+=front.rgb*.071;
  float holes=1.;if(uLook.x>0.){float h1=fBm(vec2(lanePos.x*1.15,lanePos.y*9.)+9.),h2=fBm(vec2(lanePos.x*3.3,lanePos.y*31.)+2.);holes=.05+.95*ramp(.36,.62,.6*h1+.4*h2)+.5*ramp(.6,.75,h2);}cl*=mix(1.,holes,uLook.x);
  float keep=mix(1.,ramp(.0,.35,holes),uLook.x);
  vec3 dust=sparks(lanePos*53.,t,.41,.063,0.,.27,0.)+sparks(lanePos*24.+37.,t,.22,.052,0.,.33,0.);
  cl+=dust*(.23+.49*ramp(.04,.32,wave))*(1.+2.2*uLook.w);
  // 贴着黑心那一圈细光
  float beam=ramp(-.261,.13,f+.087*sin(dir.y*16.7+dt))*(1.-.41*n.x)*ramp(-.17,.036,f+.1*sin(dir.y*9.+dt*.78));
  float ringR=abs(rr-1.001),fw=max(.0009,.62/px)*max(uBH2.x,.35);
  float fine=exp(-sq(ringR/fw))*.79+exp(-ringR*213./max(uBH2.x,.5))*.24+exp(-ringR*57./max(uBH2.x,.5))*.067;
  rear+=vec3(1,.766,.487)*mix(beam,1.-.45*n.x,sat(uBH2.x*.35-.35))*fine*min(uBH2.x,2.6)*ramp(0.,.5,uBH2.x);
  rear+=sparks(turn(p,-.22*dt*spin)*17.+5.,t,.5,.06,0.,.0,0.)*uLook.w*1.4*ramp(1.05,1.3,rr)*ramp(4.2,1.8,rr);
  float age=ramp(.28,.927,inc+.051*f),reveal=age*ramp(7.04,7.63,t);
  reveal*=1.-uLook2.z*ramp(1.05,1.5,rr);
  vec3 background=mix(pigment,rear,reveal);float local=ramp(.28,.88,inc+.072*wave);
  float skyOnly=ramp(2.0,3.0,sampleR)*(1.-fill)*(1.-nearMask);
  vec3 nearGas=mix(pigment,cl*uLook.z,local);vec3 outv=mix(background,nearGas,nearMask*mix(1.,keep,local)*mix(1.,min(1.,.25+uLook.z),local));
  if(uLook2.w>0.)outv=mix(outv,smoulder(outv),uLook2.w*ramp(6.2,7.2,t)*(1.-skyOnly));
  return outv*lift;}
`;
export const HORIZON_MAIN = `void main(){vec2 s=(vPix-uRes*.5)/uRes.x;outC=vec4(grade(max(horizon(s),vec3(0))),1);}`;

// 厚厚的一条云谷：自带的宽景、五层云、近处的一条云，各走各的远近
const SPACE2 = `
vec2 opticalGate(vec2 q){vec2 v=q*vec2(1,.5625),a=abs(v),ex=max(vec2(0),a-.339),c=.339+.13*ex/(.13+ex);return .5+sign(v)*min(a,c);}
vec2 starAim(float t){return vec2(.092,-.043)*(1.-ramp(10.27,11.45,t));}
`;
export const VALLEY = SPACE2 + `
uniform sampler2D tWide,tRelief,tC0,tC1,tC2,tC3,tC4,tWisp,tNova;
uniform float uFog;
vec3 valley(vec2 s){
  float t=uT,journey=uTravel-6.79;vec2 dest=starAim(t),u=turn(s-dest,.093*journey);
  vec2 wide=.5+turn(u,-.049)/(.49*exp(.27*journey)+2.34);
  vec3 col=textureLod(tWide,wide,max(0.,log2(715./uRes.x))).rgb;
  for(int i=0;i<5;i++){
    float z=float(i)*.25;vec2 orbit=vec2(.055*sin(1.74*journey+.29),.075*cos(1.48*journey+.72));
    float rot=i==4?-.29:i==3?.18:i==2?-.093:.019,magnify=i==0?1.24:i==1?1.17:i==2?1.28:i==3?1.34:1.68;
    float scale=magnify*exp(journey*(.117+.49*z*z));scale+=ramp(.1,-2.65,journey)*(.24+.65*z*z);
    vec2 q=turn(u,rot-.098*z*journey)/scale;if(i!=1)q+=z*orbit;if(i==4)q+=vec2(.089,-.011);
    vec2 uv=opticalGate(q);float relief=textureLod(tRelief,uv,1.4).r;
    q+=.106*(relief-.43)*(orbit*2.2+q*(1.-.49*journey));uv=opticalGate(q);
    float lod=max(0.,log2(1536./(uRes.x*scale))-.27);
    vec4 cloud=i==0?textureLod(tC0,uv,lod):i==1?textureLod(tC1,uv,lod):i==2?textureLod(tC2,uv,lod):i==3?textureLod(tC3,uv,lod):textureLod(tC4,uv,lod);
    vec3 light=vec3(1.026,.981,.947);
    if(i>=3){float rim=ramp(.06,.51,cloud.g)*ramp(.95,.47,cloud.g),side=.44-.43*q.x+.42*relief;
      light+=vec3(.38,.257,.14)*rim*side*(.74+.65*sin(journey*1.7+.8+q.y));}
    float inside=ramp(9.23,10.43,t);
    if(i==0)inside*=.97;if(i==1)inside*=ramp(9.36,10.45,t);if(i==2)inside*=.79;if(i==3)inside*=ramp(.028,.121,length(q));if(i==4)inside=ramp(9.48,10.64,t);
    vec3 haze=cloud.rgb*light;float value=dot(haze,vec3(.28,.61,.11));
    col=col*(1.-inside*cloud.a)+inside*mix(haze,vec3(value),.081);}
  float scale=1.24*exp(.694*(journey+1.17));vec2 veil=opticalGate(turn(s,.195)/scale+vec2(.421,-.105));
  vec4 plume=textureLod(tWisp,veil,max(.15,log2(1078./(uRes.x*scale))));
  float shade=ramp(-.033,-.34,s.x)*ramp(-.24,.15,s.y)*ramp(9.13,9.82,t)*ramp(11.11,10.39,t);
  col=col*(1.-shade*plume.a)+shade*plume.rgb*vec3(.81,.73,.67);
  float sc=.261*exp((t-9.64)*1.19);vec2 v=turn(u,.152*journey)/sc;
  vec3 nova=textureLod(tNova,opticalGate(v),max(0.,log2(1840./(uRes.x*sc)))).rgb;
  float cover=ramp(.54,.12,length(v))*ramp(9.35,10.44,t)*ramp(.054,.143,length(v));col=mix(col,nova*vec3(.913,.861,.825),cover*.81);
  for(int k=0;k<5;k++){float f=fract(.49*journey+.2*float(k));vec2 q=turn(u,.76*float(k))*exp2(3.-4.3*f)+vec2(.28*float(k),.14);
    float gate=ramp(0.,.18,f)*ramp(1.,.7,f);col+=sparks(q*6.2+171.*float(k),t,.57,.023+f*.011,0.,.42,0.)*gate*ramp(.1,.49,length(u))*.83;}
  return col;}
void main(){
  vec2 s=(vPix-uRes*.5)/uRes.x;float t=uT;float blend=ramp(9.03,9.84,t);
  blend*=1.-ramp(9.0,9.44,t)*ramp(9.88,9.44,t)*ramp(.1,.91,length(s-vec2(-.03,.15)))*.67;
  if(blend<=0.){outC=vec4(0);return;}
  vec3 g=valley(s);
  if(t>=11.46){float reveal=.243*(.49-g.g)+.083*(fBm(turn(s,.31)*8.1)-.5);
    blend=ramp(11.88,11.46,t+(.074*length(s)+reveal)*ramp(11.46,11.58,t)*ramp(11.89,11.75,t));}
  outC=vec4(grade(g*uFog)*blend,blend);}
`;

// 落点那颗星的光冠：云谷里远远看到，最后贴在主角身上
export const BEACON = SPACE2 + `
uniform sampler2D tNova;uniform vec2 uStar;uniform vec2 uGlow; // x 大小 y 光芒
void main(){
  vec2 s=(vPix-uRes*.5)/uRes.x;float t=uT;vec2 q=s-(t<11.46?starAim(t):uStar);
  float arrival=ramp(9.49,11.55,t),fade=ramp(9.14,9.94,t)*ramp(13.685,12.76,t);
  float sc=(.145+1.281*pow(arrival,3.2))*exp(-2.43*max(0.,t-11.56))*mix(1.,uGlow.x,.6);
  float r=length(q);if(r>.445*sc||fade<=0.){outC=vec4(0);return;}
  vec2 dir=q/max(.00001,r),u=turn(q,.71-.36*(t-11.1))/sc;float rad=length(u);
  float f=fBm(turn(dir,.21*t)*6.4+2.*rad)-.5,g=fBm(turn(dir,-.23*t)*12.6+6.*rad)-.5;
  vec2 uv=opticalGate(u*(1.+.275*f*ramp(.009,.071,rad)+.102*g));float lod=max(0.,log2(2048./(uRes.x*sc))-.29);
  vec3 corona=textureLod(tNova,uv,lod).rgb,low=textureLod(tNova,uv,lod+2.87).rgb,fil=corona-low;
  vec3 image=corona*vec3(1.032,.882,.863)+fil*.85;float blend=ramp(.278,.067,rad*(1.+.5*f)),hot=ramp(.024,.009,rad);
  image=mix(image,vec3(1.13,1.041,.96)+fil,hot);
  vec3 wisps=max(vec3(0),fil)*vec3(1,.75,.51)*1.27;float core=exp(-sq(rad/.0093));vec3 spike=vec3(.234,.238,.221)*core;
  float skin=ramp(11.41,11.91,t);blend*=1.-skin*ramp(.022,.103,rad);image+=vec3(.117,.074,.037)*exp(-rad*13.5)*(1.+2.4*max(0.,uGlow.y-1.));
  vec3 glow=(wisps*ramp(.43,.118,rad)*(.67+.7*skin)+spike)*uGlow.y;blend*=min(1.,.35+.65*uGlow.y);
  glow+=vec3(1.,.72,.42)*max(0.,uGlow.y-1.)*(.5*exp(-rad*9.)+.28*exp(-abs(u.x*u.y)*900.-rad*7.));vec3 outv=grade(image)*blend*fade+grade(glow)*fade;outC=vec4(outv,blend*fade);}
`;

// 成片质感：光晕、暗角、高光压缩、颗粒
export const FINISH = `
uniform sampler2D tSrc;uniform vec4 uFin; // x 颗粒 y 光晕 z 暗角 w 对比
uniform float uFrame,uScale;
float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
vec3 glow(vec2 p,float L){vec2 o=exp2(L)*.59/uRes;return (textureLod(tSrc,p+o,L).rgb+textureLod(tSrc,p-o,L).rgb+textureLod(tSrc,p+vec2(o.x,-o.y),L).rgb+textureLod(tSrc,p+vec2(-o.x,o.y),L).rgb)*.25;}
void main(){
  vec2 uv=vPix/uRes;vec3 col=textureLod(tSrc,uv,0.).rgb;float t=uT,gain=ramp(5.06,6.91,t)*ramp(12.55,11.63,t),k=log2(uRes.x/540.);
  vec3 a=glow(uv,2.+k),b=glow(uv,4.+k),d=glow(uv,5.9+k);
  vec3 sc=.054*max(a-.29,0.)+.078*max(b-.22,0.)+.071*max(d-.16,0.);
  col+=sc*(.12+gain)*uFin.y+sc*max(0.,uFin.y-1.)*(.5+gain);
  col*=1.-(.13*gain+.015)*uFin.z*dot(uv-.5,uv-.5)-max(0.,uFin.z-1.)*.55*ramp(.10,.62,dot(uv-.5,uv-.5));
  float br=ramp(10.41,11.43,t)*ramp(12.7,11.61,t),over=max(0.,col.r-.84);col=col/(1.+br*over*vec3(.25,.26,.22));
  vec3 hot=max(col-.827,0.);col=mix(col,min(col,.827)+.173*(1.-exp(-hot/.173)),.19+.81*gain);
  col=max(vec3(0),(col-.42)*uFin.w+.42+(uFin.w-1.)*.02);
  float micro=hash(floor(vPix/uScale)+mod(uFrame,899.)*.189)-.5;col+=micro*(.006+.015*gain)*uFin.x+micro*.028*max(0.,uFin.x-1.);
  outC=vec4(clamp(col,0.,1.),1);}
`;
// 直接在显卡里换成视频用的 BT.709 有限范围 YUV 4:2:0，颜色不经过浏览器转换
export const YUV = `
uniform sampler2D tSrc;uniform int uPart;
const mat3 M=mat3(.2126,-.114572,.5,.7152,-.385428,-.454153,.0722,.5,-.045847);
vec3 px(ivec2 p){ivec2 m=ivec2(uRes)-1;return M*texelFetch(tSrc,clamp(p,ivec2(0),m),0).rgb;}
void main(){ivec2 o=ivec2(gl_FragCoord.xy);
  if(uPart==0){outC=(vec4(px(ivec2(o.x*4,o.y)).x,px(ivec2(o.x*4+1,o.y)).x,px(ivec2(o.x*4+2,o.y)).x,px(ivec2(o.x*4+3,o.y)).x)*219.+16.)/255.;}
  else{vec4 c;for(int i=0;i<2;i++){ivec2 p=ivec2(o.x*4+i*2,o.y*2);vec2 v=(px(p).yz+px(p+ivec2(1,0)).yz+px(p+ivec2(0,1)).yz+px(p+ivec2(1,1)).yz)*.25;if(i==0)c.xy=v;else c.zw=v;}
    outC=(c*224.+128.)/255.;}}
`;
