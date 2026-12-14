// 分层的主角。画布坐标：画面正好是 3264 宽，原点左上，y 向下。每一层自己有一条动作曲线。
const JOINT = `
uniform vec4 uCam;   // 中心 x y，倍率，滚转
uniform vec2 uPivot;uniform vec4 uImg;uniform vec4 uHead;uniform vec4 uDepth; // 头框；x 左右转 y 上下 z 深浅强度
uniform vec4 uSoft;uniform vec4 uBreath;
struct Joint{vec4 box,pose,axis,a;vec2 b;};
uniform Joint uJ[3];
vec2 toPlate(vec2 s,vec4 pose){
  vec2 q=uCam.xy+turn(s,-uCam.w)*3264./(uCam.z*pose.w);return uPivot+turn(q-uPivot-pose.xy,-pose.z);}
vec2 bendBy(vec2 p,Joint j){float u=sat(dot(p-j.axis.xy,j.axis.zw));return 3.*(1.-u)*(1.-u)*u*j.a.xy+3.*(1.-u)*u*u*j.a.zw+u*u*u*j.b;}
vec2 layerPoint(vec2 s,Joint j){vec2 q=toPlate(s,j.pose),p=q;for(int i=0;i<4;i++)p=q-bendBy(p,j);return p;}
float bulge(vec2 p){vec2 d=(p-uHead.xy)/uHead.zw;float v=1.-dot(d,d);return clamp(sqrt(max(v,0.))*1.28-.5,-.45,.75);}
vec2 headPoint(vec2 s,Joint j){vec2 q=toPlate(s,j.pose),p=q;
  for(int i=0;i<3;i++){vec2 m=bulge(p)*uDepth.xy*vec2(1,-.76)*uDepth.z;
    if(uSoft.w>.5){vec2 d=(p-uHead.xy)/uHead.zw;float w=ramp(2.5,.75,length(d));vec2 r=p-uPivot;m+=w*(uSoft.xy+turn(r,uSoft.z)-r);
      m.y+=uBreath.x*ramp(.6,1.7,d.y)*ramp(5.2,2.2,abs(d.x))*ramp(uImg.w,uImg.w-uHead.w*.6,p.y);}
    p=q-m;}
  return p;}
vec4 cut(sampler2D m,vec2 q,vec4 box,float lod){vec2 uv=(q-box.xy)/box.zw;if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1))))return vec4(0);return textureLod(m,uv,lod);}
vec4 smoothCut(sampler2D m,vec2 q,vec4 box,float lod){ // 放得很大时用 B 样条，不出菱形格
  vec2 uv=(q-box.xy)/box.zw;if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1))))return vec4(0);
  float L=floor(lod+.5);vec2 sz=vec2(textureSize(m,int(L)));vec2 x=uv*sz-.5,f=fract(x);x-=f;
  vec2 f2=f*f,f3=f2*f,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w2=(1.+3.*f+3.*f2-3.*f3)/6.,w3=f3/6.;
  vec2 g0=w0+w1,g1=w2+w3,h0=(x-.5+w1/g0)/sz,h1=(x+1.5+w3/g1)/sz;
  return g0.y*(g0.x*textureLod(m,h0,L)+g1.x*textureLod(m,vec2(h1.x,h0.y),L))+g1.y*(g0.x*textureLod(m,vec2(h0.x,h1.y),L)+g1.x*textureLod(m,h1,L));}
`;
export const LAYER = JOINT + `
uniform sampler2D tTex,tA;uniform vec4 uEdge;uniform vec4 uKind; // x 类别 1甩线 2尘点 3影子 4脖子  y 起作用的程度 z 额外虚化 w 尘点淡出
uniform vec2 uTexScale;uniform vec4 uFake;
void main(){
  vec2 s=(vPix-uRes*.5)/uRes.x;Joint j=uJ[0];vec2 q;float contact=1.;
  if(uKind.x==3.){ // 头发贴在脸上的影子：头发离开，它就淡掉
    q=headPoint(s,j);vec2 mv=layerPoint(s,uJ[1]);float open=length(mv-q);contact=1.-ramp(1.,24.,open);if(contact<.001){outC=vec4(0);return;}q=mix(q,mv,.5);
  }else q=layerPoint(s,j);
  vec4 e=vec4(j.box.xy,j.box.xy+j.box.zw); // 图层碰到画布边的那一侧，用倒影接着往外铺，不露直边
  if(uEdge.x>.5&&q.x<e.x)q.x=2.*e.x-q.x;if(uEdge.z>.5&&q.x>e.z)q.x=2.*e.z-q.x;
  if(uEdge.y>.5&&q.y<e.y)q.y=2.*e.y-q.y;if(uEdge.w>.5&&q.y>e.w)q.y=2.*e.w-q.y;
  float lod=max(0.,log2(3264.*uTexScale.x/(uRes.x*uCam.z*j.pose.w))-.17+uKind.z+(1.-contact)*2.2);
  vec4 c=(3264.*uTexScale.x/(uRes.x*uCam.z*j.pose.w)<.55)?smoothCut(tTex,q,j.box,lod):cut(tTex,q,j.box,lod);c*=contact;
  if(uKind.x==1.){float a=dot(q-j.axis.xy,j.axis.zw);c.rgb*=1.+.27*pow(max(0.,.5+.5*cos(6.28*(a-1.43*uT))),10.)*uKind.y;}
  if(uKind.x==4.){vec2 w=headPoint(s,uJ[1])-vec2(1.52,1.11+1.21)*uDepth.w;float sh=cut(tA,w,uJ[1].box,5.18+log2(uTexScale.y)).a;c.rgb*=1.-.26*sh*uKind.y;}
  if(uKind.x==2.){c.rgb*=uKind.w;c.a=0.;}
  if(uFake.a>.5)c=vec4(uFake.rgb,1.)*(uKind.x==2.?max(c.r,max(c.g,c.b))*.8:c.a);
  outC=c;}
`;

const HERO_LIB = JOINT + `
uniform sampler2D tTex,tEye,tIris,tAtlas,tShut,tLand,tNear,tWeave,tCosmos,tA,tB;
uniform vec2 uTexScale;uniform vec4 uFake;
uniform vec4 uEye[2];uniform vec2 uTall;uniform vec2 uGaze[2];uniform vec2 uLidX[2];uniform float uTop[38],uBot[38],uShut[38];
uniform vec4 uGlint[2];uniform vec4 uEyeBox,uShutBox,uLandBox,uNearBox;uniform vec2 uMac;uniform vec4 uPup,uRim;uniform vec3 uTone;uniform float uIrisW;uniform vec4 uDisc; // 圆盘：虹膜边在贴图里的半径、瞳孔比例、贴图边长、-
uniform vec4 uBlink;  // x 闭合 y 回弹 z 有没有闭眼图 w 眼睛里那颗小星还亮多少（眼皮一合就看不见）
uniform vec4 uLand;   // x y 落点 z 近景比例 w 有没有更近一级
uniform vec4 uLand2;  // x 大小 y 光芒 z 线条数 w 平时的小星
uniform vec4 uLine[12];uniform vec4 uNode[8];uniform float uNodes,uAct,uGate,uWidth,uEyeTex;
uniform vec4 uSkyTint;uniform float uOwn; // 落点在不在头这一层上
vec2 lids(int k,float x){float fx=clamp((x-uLidX[k].x)/uLidX[k].y,0.,17.999);int i=int(fx),o=k*19;float d=fx-float(i);
  int a=o+max(0,i-1),b=o+i,c=o+i+1,e=o+min(18,i+2);vec4 T=vec4(uTop[a],uTop[b],uTop[c],uTop[e]),B=vec4(uBot[a],uBot[b],uBot[c],uBot[e]);
  vec4 w=vec4(.5*d*(-1.+d*(2.-d)),1.+.5*d*d*(-5.+3.*d),.5*d*(1.+d*(4.-3.*d)),.5*d*d*(d-1.));return vec2(dot(T,w),dot(B,w));}
float shutY(int k,float x){float fx=clamp((x-uLidX[k].x)/uLidX[k].y,0.,17.999);int i=int(fx),o=k*19;return mix(uShut[o+i],uShut[o+i+1],fx-float(i));}
vec4 atlas(int k,int row,vec2 e,float lod){vec2 uv=e/vec2(430,326)+.5;uv=clamp(uv,.004,.996);return textureLod(tAtlas,(vec2(k,row)+uv)*.5,lod);}
vec3 discAt(vec2 d,float pt,float rot,float blurL){float rho=length(d)/74.,pd=uDisc.y;float rd=rho<pt?rho/pt*pd:pd+(rho-pt)/(1.-pt)*(1.-pd);
  vec2 n=turn(d/max(length(d),.0001),rot);float lod=max(0.,log2(uDisc.z*uDisc.x*44.1/(uRes.x*exp(uTravel)))-.45);
  return textureLod(tIris,.5+n*min(rd,1.0)*uDisc.x,lod+blurL).rgb;}
vec3 velvet(vec2 p,float z){vec3 sum=vec3(0);float t=uT>11.?uT-14.983:uT;
  for(int i=0;i<3;i++){float zz=.21+.28*float(i);vec2 q=turn(p,-.077*t*(1.+zz))*exp(-.057*t*zz)+.06*sin(vec2(1.4,2.1)*t+float(i));
    sum+=sparks(q*(3.2+3.*float(i))+vec2(31.4*float(i),26.82),t,.86,.049-.007*float(i),0.,.37,.19/max(.5,z))*(.69-.132*float(i));}
  return sum+starMap(tStars,.5+turn(p,.37-.03*t)*vec2(.108,.192),log2(41./z))*.39;}
float rimAt(vec2 m){vec2 n=m/max(length(m),1e-3);return 1.+uPup.z+dot(uRim,vec4(n.x,n.y,n.x*n.x-n.y*n.y,2.*n.x*n.y));} // 虹膜不是正圆时，这个方向上的边在哪里
vec3 glints(vec2 e,float t){
  float P=cornea(t),transfer=ramp(3.97,4.87,t)*ramp(7.,6.62,t);vec3 sum=vec3(0);if(transfer<=0.)return sum;float zz=exp(uTravel)/3264.;
  for(int g=0;g<2;g++){vec4 G=uGlint[g];if(G.w<=0.)continue;
    vec2 at=(G.xy*(1.+.47*(1.-1./P))+G.xy*.044*pow(P,-.62))*P,uv=e*P*zz,mark=at*zz;
    if(g==0){float j=ramp(5.81,5.999,t),st=ramp(5.947,6.316,t),age=max(0.,t-5.927),adv=1.01*(age-.037*(1.-exp(-age/.037)));
      vec2 n=turn(normalize(mark+1e-6),adv);float rad=mix(length(mark),29.35*(1.365-.061*st)*zz,j);
      float along=atan(uv.y*n.x-uv.x*n.y,dot(uv,n))*rad,across=length(uv)-rad,h=mix(.01175,.0033,st),l=mix(.01175,.0361,st);
      vec2 q=vec2(across/h,along/l);float dst=mix(length(uv-mark)/min(.01175,G.z*.5*zz),length(q),j);
      float trail=exp(-sq(across/(h*1.4))-sq((along+.015*st)/(l*1.31)));vec3 hue=mix(vec3(1.083,.952,.773),uSkyTint.rgb,st);
      vec3 pt=hue*(.86*exp(-.99*sq(dst))+.18*exp(-.31*sq(dst)));pt+=uSkyTint.rgb*(.089*exp(-.065*sq(dst))+.21*st*trail);
      sum+=transfer*(1.-.41*st)*ramp(6.459,6.151,t)*pt*G.w;
    }else{vec2 d=(uv-mark)/vec2(.019,.0135);float z2=dot(d,d);sum+=transfer*G.w*(vec3(.94,.85,.699)*exp(-.78*z2)+vec3(.177,.131,.077)*exp(-.18*z2))*ramp(6.4,6.05,t);}}
  return sum;}
vec3 eyeFx(vec2 p,int k,vec3 base,float srcLod){
  vec4 E=uEye[k];float u=E.z/74.,t=uT;vec2 e0=(p-E.xy)/u;if(abs(e0.x)>214.||abs(e0.y)>162.)return base;
  vec2 lid=lids(k,p.x);float up=(p.y-lid.x)/u,dn=(lid.y-p.y)/u,span=(lid.y-lid.x)/u;
  float tall=k==0?uTall.x:uTall.y;vec2 look=uGaze[k]/u,e=e0-look,m=e/vec2(1.,tall);bool fwd=t<11.46;float inside=ramp(-1.,5.,min(up,dn))*ramp(0.,8.,span);vec3 col=base;
  float al=max(0.,log2(uWidth/(430.*u)*3264./(uRes.x*uCam.z)));
  float moved=ramp(.4,4.,length(look));
  if(moved>0.&&inside>0.){vec4 ball=atlas(k,0,e0,al),ir=atlas(k,1,e,al);vec3 c=mix(ball.rgb,ir.rgb,ir.a);c*=1.-.22*moved*ramp(26.,1.,up)*ramp(92.,76.,length(m));col=mix(base,c,moved);}
  float p0=E.w;
  if(k==0&&fwd){
    float P=cornea(t),foc=irisZoom(t),rim=rimAt(m),M=length(m)/rim;vec2 deep=e/vec2(1.,mix(tall,1.,ramp(5.0,5.9,t)))*mix(1.,P/foc,ramp(5.63,5.91,t))/mix(rim,1.,ramp(5.0,5.9,t));
    float shrink=ramp(.30,.585,uIrisW),pt=mix(p0,.3966,shrink);deep-=74.*uPup.xy*(1.-shrink)*ramp(1.,pt*.9,length(deep)/74.);float rho=length(deep)/74.,r=rho/pt;
    float wd=ramp(3.9,5.0,t);
    if(wd>0.&&M<84.){
      float f=ramp(5.42,6.25,t),spin=.83*f*pow(max(r,1.),-1.43);
      vec3 shade=mix(mix(vec3(.30,.225,.21),vec3(1.17,1.09,1.),ramp(-43.,43.,m.y)),vec3(1),uDisc.w*.8);
      vec3 bright=mix(uTone,vec3(1),ramp(4.85,5.95,t));vec3 d=discAt(deep,pt,-spin,0.)*shade*bright;
      float body=ramp(1.0,.955,M/74.);col=mix(col,d,wd*body);
      if(t>5.65){
        float v1=ramp(5.69,5.999,t)*mix(ramp(3.68,2.68,r),1.,ramp(5.856,6.112,t))*ramp(1.59,2.36,r)*ramp(78.,71.,M);
        vec2 n=normalize(deep+.0001),g=turn(n,-.27-.18*ramp(1.8,3.54,r));float rg=min(2.51,1.62+.44*log(1.+max(0.,r-1.62)*2.26));
        vec3 gold=textureLod(tIris,.5+g*rg*uDisc.x*.3966,1.02*ramp(2.12,3.6,r)).rgb;
        vec2 hs=turn(deep/29.35,.14*(r-2.));vec3 loose=grade(gas(normalize(hs+.0001)*(1.32+.33*max(0.,r-1.3)),t,236.));
        gold*=bright;gold=mix(gold,.76*loose,ramp(2.04,3.19,r)*ramp(5.856,6.095,t));
        col=mix(col,gold*(.913+.32*clamp(e.y/33.,-1.,1.)),v1);}
    }
    float pup=ramp(1.04,.87,r)*step(M,80.);
    if(pup>0.){float w=ramp(3.85,5.82,t)*ramp(6.75,6.13,t);col=mix(col,vec3(.014,.029,.038),w*pup*.59);col+=pup*velvet(deep/(74.*pt),exp(uTravel))*(.54+.48*w);}
    col*=1.-.2*ramp(3.2,4.6,t)*ramp(34.,1.,up)*ramp(92.,76.,M);
    col+=glints(e,t);
  }else{float pup=ramp(1.04,.87,length(m)/74./p0);if(pup>0.)col+=pup*velvet(m/(74.*p0),uCam.z)*.5;}
  col=mix(base,col,inside);
  return col;}
// 眨眼：上眼皮往下、下眼皮往上，合到闭眼那条线。眼珠只从两片眼皮中间的缝里露出来，眼皮本身一直不透明。睫毛长在上眼皮边上，下眼皮只有皮肤
vec3 blinkFx(vec2 p,int k,vec3 col,float srcLod){
  float u=uEye[k].z/74.,b=uBlink.x;if(u<=0.||b<=0.||uBlink.z<.5)return col;vec2 lid=lids(k,p.x);
  vec2 w=abs((p-vec2(uLidX[k].x+9.*uLidX[k].y,mix(lid.x,lid.y,.5)))/vec2(uLidX[k].y*9.,max(74.*u,.62*(lid.y-lid.x))));if(w.x>1.54||w.y>1.95)return col;
  float shut=shutY(k,p.x),yu=mix(lid.x,shut,b),yl=mix(lid.y,shut,b),above=(yu-p.y)/u,below=(p.y-yl)/u,side=ramp(1.4,1.,w.x);
  float du=(shut-yu)*side,dl=(shut-yl)*side+26.*u*(1.-ramp(.85,1.,b))*ramp(4.,40.,(lid.y-lid.x)/u),lod=max(0.,srcLod);bool upper=above>below;
  vec2 q=p+vec2(0,upper?du*ramp(max(150.,2.2*abs(du)/u),0.,max(above,0.)):dl*ramp(max(150.,2.2*abs(dl)/u),0.,max(below,0.)));vec4 sc=cut(tShut,q,uShutBox,lod);vec3 lidc=sc.rgb/max(sc.a,.01);
  float cover=ramp(-1.2,.6,max(above,below)),was=ramp(-2.,1.,min(p.y-lid.x,lid.y-p.y)/u),on=ramp(0.,.16,b),m=cover*max(was,on); // was：原来睁着的地方，盖上就要盖实
  if(above<3.){vec4 sl=cut(tShut,p+vec2(0,du),uShutBox,lod),sk=cut(tShut,vec2(p.x,shut-30.*u),uShutBox,lod+1.);float L=dot(sl.rgb,vec3(.3,.6,.1)),S=dot(sk.rgb,vec3(.3,.6,.1));
    float lash=ramp(.70,.46,L/max(S,.02))*ramp(34.,18.,-above)*ramp(3.,1.,above)*on;lidc=mix(lidc,sl.rgb/max(sl.a,.01),lash/max(.001,max(lash,m)));m=max(m,lash);}
  return mix(col,lidc,m*ramp(1.52,1.2,w.x)*ramp(1.95,1.25,w.y)*step(.5,sc.a));}
float lineDist(vec2 d,vec2 ab){return length(d-ab*sat(dot(d,ab)/max(dot(ab,ab),1e-4)));}
// 落点的近景：先用落点大图，再近就换更近一级，最后的笔触由代码接着往下画
vec3 nearGround(vec2 d,vec3 ground,float zE){
  float lod=max(0.,log2(21230./(zE*uRes.x))-.33);vec3 a=ground;
  if(uLand.w>.5){vec2 uv=(d*uLand.z+uLand.xy-uNearBox.xy)/uNearBox.zw;a=textureLod(tNear,uv,lod).rgb;a+=.24*(a-textureLod(tNear,uv,lod+1.76).rgb);}
  float grain=fBm(turn(d,.19)*vec2(8,17))-.5,glim=noise1(d*37.,0.)-.5;
  vec3 brush=starMap(tWeave,turn(d,.213)*vec2(.031,.0123)+.487,max(0.,log2(75500./(zE*uRes.x))-.41))-.502;
  float lum=dot(a,vec3(.3,.6,.1)),amt=mix(.25,1.,ramp(.04,.45,lum));
  a=a*vec3(.985,.958,.928)+(.041*grain+.017*glim+.145*brush)*amt;
  a+=sparks(d*1.08+147.,uT,.08,.059,0.,.03,.0015)*vec3(.21,.134,.058)+sparks(d*.53+8.,uT,.061,.043,0.,.03,.0015)*vec3(.32,.216,.112);return a;}
vec3 filigree(vec3 a,vec2 d,float zE){
  float sc=zE*1440./3264.,px=1e5;int n=int(uLand2.z);for(int i=0;i<12;i++){if(i>=n)break;px=min(px,lineDist(d-uLine[i].xy,uLine[i].zw)*sc);}
  if(n>0){float coat=noise1(d*.94,0.),w=(1.79+.45*coat)*(.54+.46*ramp(4.,11.,zE)),ln=ramp(w+.74,w-.74,px),gl=exp(-sq(px/1.06)),crest=.06*sin(length(d)*5.2)+.12*coat;
    a+=vec3(.089,.048,.007)*exp(-px/6.42);a=mix(a,vec3(1.079,.765+crest,.282+crest)+gl*vec3(.17,.142,.212),ln);}
  float lit=length(d)*sc/uLand2.x;float on=ramp(12.09,12.56,uT);a+=on*(vec3(1.03,.84,.57)*exp(-sq(lit/13.))+vec3(.35,.20,.045)*exp(-lit/41.))*uLand2.y;
  if(n>0)for(int i=0;i<8;i++){if(float(i)>=uNodes)break;vec2 nd=uNode[i].xy;if(dot(nd,nd)<9.)continue;float sp=length(d-nd)*sc;
    a+=vec3(1.09,.87,.62)*exp(-sq(sp/mix(9.,14.,ramp(12.,4.,zE))))+vec3(.56,.32,.084)*exp(-sp/38.);}
  return a;}
vec3 twinkle(vec2 d,float zE){ // 平时脸上的小星：一颗颗亮起来，落回来时再亮一遍
  vec3 col=vec3(0);float fade=ramp(10.,4.,zE);if(fade<=0.)return col;
  for(int i=0;i<8;i++){if(float(i)>=uNodes)break;vec2 q=turn(d-uNode[i].xy,.14)/14.;float r=length(q);if(r>12.)continue;float t=uT-(.43+float(i)*.356);
    float b=ramp(0.,.32,uT)*exp(-sq((t-.16)/.242))*.94+ramp(.02,.32,t)*.34*ramp(4.72,3.16,uT);
    b+=ramp(11.,11.7,uT)*ramp(14.88,13.35,uT)*(.23+.63*exp(-sq((uT-12.19-abs(float(i)-3.)*.24)/.32)));b*=fade;
    float rest=uLand2.w*fade*uNode[i].z;
    float core=exp(-2.8*r*r),halo=.33*exp(-r*.73)+.115*exp(-r*.21);
    col+=(b*1.61*uLand2.y+rest)*(vec3(1,.93,.74)*core+vec3(1,.55,.11)*halo*mix(1.,.55,rest))+vec3(1,.666,.26)*.098*b*bell(q*14./82.);
    if(rest>0.){float q4=exp(-abs(q.x*q.y)*9.-r*1.05);col+=rest*.55*vec3(1,.9,.7)*q4;}}
  return col*uBlink.w;}
vec4 landPatch(vec2 p,float zE){ // 落点大图，边上羽化
  vec2 d=(p-uLand.xy)/uLand.z,uv=(p-uLandBox.xy)/uLandBox.zw;float w=ramp(.499,.396,max(abs(uv.x-.5),abs(uv.y-.5)))*ramp(3.1,7.45,zE)*uMac.x;if(w<=0.)return vec4(0);
  float L=max(0.,log2(uMac.y*3264./(uCam.z*uRes.x))-.31);vec3 g=textureLod(tLand,uv,L).rgb,land=g+(g-textureLod(tLand,uv,L+1.97).rgb)*.13;
  vec2 us=uLand.w>.5?(p-uNearBox.xy)/uNearBox.zw:d/vec2(312,468)+.5;float cover=ramp(.497,.403,max(abs(us.x-.5),abs(us.y-.5)))*ramp(7.37,15.66,zE);
  if(cover>0.)land=mix(land,nearGround(d,g,zE),cover);
  return vec4(filigree(land,d,zE),w);}
`;
const HERO_MAIN = `
void main(){
  vec2 s=(vPix-uRes*.5)/uRes.x;float t=uT;Joint j=uJ[0];vec2 p=headPoint(s,j);
  if(uSoft.w>.5){if(p.x<uImg.x)p.x=2.*uImg.x-p.x;if(p.x>uImg.z)p.x=2.*uImg.z-p.x;if(p.y<uImg.y)p.y=2.*uImg.y-p.y;if(p.y>uImg.w)p.y=2.*uImg.w-p.y;}
  float tex=3264.*uTexScale.x/(uRes.x*uCam.z*j.pose.w),lod=max(0.,log2(tex)-.2)+3.94*ramp(4.81,5.98,t)*ramp(7.3,6.65,t)*step(t,8.);
  vec4 c=tex<.6?smoothCut(tTex,p,j.box,lod):cut(tTex,p,j.box,lod);
  if(uFake.a>.5){outC=vec4(uFake.rgb,1)*c.a;return;}
  if(c.a<.002){outC=vec4(0);return;}
  vec3 col=c.rgb/c.a;
  // 脸前那几缕的软影，跟着头发滑
  for(int i=1;i<3;i++){if(uJ[i].box.z<1.)continue;vec2 lock=layerPoint(s,uJ[i]);float dist=length(lock-p)*1781./(2.*uHead.z),det=ramp(25.,225.,dist);
    vec2 w=lock-vec2(23.,22.)*uHead.z/890.;float pen=i==1?cut(tA,w,uJ[i].box,4.35+det*1.49).a:cut(tB,w,uJ[i].box,4.35+det*1.49).a;
    col*=1.-.195*ramp(3.,25.,dist)*(1.-.61*det)*pen*vec3(.76,1.,1.12);}
  // 眼睛大图：推近时接上
  float E0=uEye[0].z/74.;vec2 em=(p-uEyeBox.xy)/uEyeBox.zw;
  if(all(greaterThan(em,vec2(0)))&&all(lessThan(em,vec2(1)))){
    bool fwd=t<11.46;float g=fwd?ramp(3.21,4.9,t)*ramp(7.,6.71,t):ramp(2.2,5.5,uCam.z);
    if(g>0.){g*=ramp(.487,.361,max(abs(em.x-.5),abs(em.y-.5)))*uMac.x;float r=length(p-uEye[0].xy-uGaze[0])/(29.35*E0);
      float bl=fwd?ramp(4.86,5.95,t)*ramp(1.65,3.16,r)*3.4:0.;float ml=max(0.,log2(uEyeTex*3264./(uCam.z*uRes.x))-.38)+bl;
      col=mix(col,textureLod(tEye,em,ml).rgb,g);}}
  col=eyeFx(p,0,col,log2(max(tex,1e-3)));if(uEye[1].z>0.)col=eyeFx(p,1,col,log2(max(tex,1e-3)));col=blinkFx(p,0,col,log2(max(tex,1e-3)));if(uEye[1].z>0.)col=blinkFx(p,1,col,log2(max(tex,1e-3)));
  float LS=uLand.z;vec2 d=(p-uLand.xy)/LS;float zE=uCam.z*LS;
  if(uOwn>.5)col+=twinkle(d,zE);
  if(uOwn>.5&&t>11.45&&zE>3.1){vec4 L=landPatch(p,zE);col=mix(col,L.rgb,L.a);}
  col*=mix(vec3(1),vec3(.905,.89,.945),t<11.46?ramp(3.5,4.9,t):ramp(13.9,12.7,t)); // 近景收一点曝光，虹膜和那颗星才压得住
  // 穿进虹膜：气体只从虹膜和上下眼皮围出来的口子里露出来，眼皮本身一直是不透明的，被推出画面
  if(uGate>.5){float u=uEye[0].z/74.;vec2 e=(p-uEye[0].xy-uGaze[0])/u;vec2 lid=lids(0,p.x);float P=cornea(t);
    float margin=min(p.y-lid.x,lid.y-p.y)/u,ap=ramp(6.,12.,margin)*ramp(71.,65.,length(e/vec2(1.,uTall.x))/rimAt(e/vec2(1.,uTall.x))),gate=ramp(1.02,1.26,148.*exp(uTravel)*P/3264.);
    if(ap*gate>0.){vec2 deep=e*P/(29.35*irisZoom(t));float r=length(deep),f=fBm(turn(normalize(deep+.00001),-.52*t)*5.1+r*2.);
      float w=ramp(5.959,6.432,t+.108*(f-.5)+.072*ramp(3.4,1.19,r));col=mix(col,textureLod(tCosmos,vPix/uRes,0.).rgb+glints(e,t),ap*gate*w);}}
  outC=vec4(max(col,vec3(0))*c.a,c.a);}
`;
export const HERO = HERO_LIB + HERO_MAIN;
// 落点不在头上（耳坠、衣服、帽子）：跟着那一层的动作，单独盖一遍
export const LANDER = HERO_LIB + `
void main(){
  vec2 s=(vPix-uRes*.5)/uRes.x,p=layerPoint(s,uJ[0]);float zE=uCam.z*uLand.z;vec4 L=uT>11.45&&zE>3.1?landPatch(p,zE):vec4(0);
  L.rgb*=mix(vec3(1),vec3(.905,.89,.945),ramp(13.9,12.7,uT));outC=vec4(max(L.rgb,vec3(0))*L.a+twinkle((p-uLand.xy)/uLand.z,zE),L.a);}
`;
