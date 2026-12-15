'use strict';
const meshVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 st;
layout(location=3) in vec4 paint;
// One copy of an instanced far-side kit: the rows of its placement. Plain streams leave
// these attributes off, and the renderer holds them at the identity.
layout(location=4) in vec4 row0;
layout(location=5) in vec4 row1;
layout(location=6) in vec4 row2;
uniform mat4 vp,uModel;
uniform float clock;
// Which side of the barred door this draw stands on; the far side has no wind.
uniform mediump int region;
out vec3 P,Nw,C;
out vec2 uv;
flat out int mat;
// The depth pass and the shading pass draw each surface with different programs; both must
// put it at exactly the same depth.
invariant gl_Position;
void main(){
  mat=int(paint.w+.1);
  vec4 local=vec4(position,1.);
  vec3 placed=vec3(dot(row0,local),dot(row1,local),dot(row2,local));
  vec3 turned=vec3(dot(row0.xyz,normal),dot(row1.xyz,normal),dot(row2.xyz,normal));
  // uModel places moving parts such as the door; everything else draws with the identity.
  P=(uModel*vec4(placed,1.)).xyz;Nw=mat3(uModel)*turned;C=paint.rgb;uv=st;
  if(region==0 && mat>=13 && mat<=17){
    float f=mat==13?.035:mat==16?.072:.046;
    P.xz+=vec2(1.,.36)*st.y*f*(sin(1.6*clock+P.x*.61+P.z*.27)+.33*sin(clock*3.6+P.z*1.61));
  }
  if(region==0 && mat==18&&st.x<0.){
    // Curtains stir in the draught from the window frames, most at the hem.
    float hang=st.y*st.y;
    P+=normalize(Nw)*hang*(.011*sin(1.3*clock+st.x*7.+P.x*1.3+P.z)+.005*sin(3.1*clock+st.x*17.));
  }
  gl_Position=vp*vec4(P,1.);
}`;
// How far meshVS may move a vertex of the front's still streams, put in r as [x, y, z]: the
// wind's sway in the plants and the draught in the curtains, at their largest. data holds
// the stream's floats and i is where the vertex starts. Culling widens its boxes by this.
function swayReach(data,i,r){
  const m=floor(data[i+11]+.1),s=data[i+6],t=abs(data[i+7]);
  r[0]=r[1]=r[2]=0;
  if(m>=13&&m<=17){const f=(m==13?.035:m==16?.072:.046)*1.34*t+1e-3;r[0]=f;r[2]=.36*f}
  else if(m==18&&s<0)r[0]=r[1]=r[2]=.0161*t*t+1e-3;
}

const vary=`
precision highp float;
precision highp sampler2DArray;
precision highp sampler2DShadow;
in vec3 P,Nw,C;
in vec2 uv;
flat in int mat;
uniform sampler2DArray leaves;
vec2 plant(){
  vec4 a=texture(leaves,vec3(uv,float(mat-13)));
  if(a.w<(mat==13?.222:.35))discard;
  return a.xw;
}
`;
const depthFS=`#version 300 es
`+vary+`
void main(){
  if(mat==5)discard;
  if(mat>=13&&mat<=16)plant();
}`;
const v3=a=>'vec3('+a.map(x=>x.toFixed(3)).join(',')+')';
// The room lamp's shadow cube: tangent of the half-angle of each face, and its depth range.
const roomTan=1.08,roomNear=.05,roomFar=12;
// ---- Phase 8 (far-director.js): the room seen empty from the far side. While farBare is
// set, nothing inside these boxes [lo, hi] is drawn: the table with its lamp, mug and sketch,
// the stool (turned or not), the rug, the wall clock, the telephone and the woodbox. The
// boxes stop short of the studs, the baseboards and the window sill round them.
const farBareBoxes=[
  [[-1.07,.801,-3.64],[.37,2.14,-2.66]],
  [[-1.76,.801,-3.96],[.96,.81,-2.34]],
  [[.32,.801,-3.76],[.93,1.27,-3.14]],
  [[-3.171,2.3,-4.06],[-2.99,3.27,-3.64]],
  [[-3.171,.88,-2.3],[-2.9,2.4,-2.0]],
  [[2.58,.801,-2.87],[3.24,1.305,-2.796]],
  [[2.58,.801,-2.704],[3.24,1.305,-2.38]],
  [[2.58,.801,-2.796],[3.171,1.305,-2.704]]
];
const air=`
uniform vec3 eye,moon,bulb;
uniform float clock,fire;
uniform int reflected;
// The cabin's single room, from the inside face of the walls up under the roof.
bool indoors(vec3 p){return p.z<-.04&&p.z>-5.57&&abs(p.x)<3.28&&p.y<7.18-abs(p.x)*.866;}
vec3 mistColor(vec3 d){
  float l=pow(max(0.,dot(d,moon)),6.);
  return mix(vec3(.069,.144,.182),vec3(.285,.442,.512),l);
}
vec3 mist(vec3 radiance,vec3 p,vec3 d,float dist){
  float s=max(0.,dist-5.);
  float depth=s*(.00147+.0325*smoothstep(9.,32.,dist));
  float sheet=fb(p.xz*.143+vec2(-clock*.032,0.)+p.y*.112);
  float lowMist=exp(-max(0.,p.y)*.54)*(.028+.22*smoothstep(.23,.79,sheet));
  depth+=smoothstep(10.,24.,dist)*lowMist*2.67;
  depth*=1.12-.63*smoothstep(3.,28.,p.y);
  depth*=.75+.55*sheet;
  if(indoors(p))depth*=.015;
  return mix(mistColor(d),radiance,exp(-depth));
}
// The threshold (PLAN-FAR-SIDE.md 4.1). region is the side of the barred door this draw's
// geometry stands on and side is the viewer's: 0 the front, 1 the far side. portalOpen is 1
// while the door stands open and the viewer is on the side that looks into its doorway.
// place is the side a fragment shows: the viewer's own, unless the line to it passes
// through the doorway, which is the rectangle x -2.84..-1.76, y .80..2.96 in z = -5.69.
uniform int region,side;
uniform float portalOpen;
uniform vec3 farMoon;
int place=0;
bool throughDoor(vec3 p){
  if(portalOpen<.5)return false;
  float a=eye.z+5.69,b=p.z+5.69;
  if(a*b>=0.)return false;
  vec3 h=mix(eye,p,a/(a-b));
  return h.x>-2.84&&h.x<-1.76&&h.y>.8&&h.y<2.96;
}
// ---- Phase 8 (far-director.js): farBare is 1 while the room shows empty.
uniform float farBare;
const vec3 bareLo[${farBareBoxes.length}]=vec3[](${farBareBoxes.map(b=>v3(b[0])).join(',')});
const vec3 bareHi[${farBareBoxes.length}]=vec3[](${farBareBoxes.map(b=>v3(b[1])).join(',')});
bool farEmptied(vec3 p){
  for(int i=0;i<${farBareBoxes.length};i++)if(all(greaterThan(p,bareLo[i]))&&all(lessThan(p,bareHi[i])))return true;
  return false;
}
void enter(vec3 p){
  place=throughDoor(p)?1-side:side;
  if(place!=region)discard;
  if(farBare>.5&&region==0&&farEmptied(p))discard;
}
// The far side's air: dry, cold and clear near by, closing to a pale haze far off and
// pooling in the hollows. Its moon hangs low in the south-east.
vec3 farMistColor(vec3 d){
  float l=pow(max(0.,dot(d,farMoon)),5.);
  return mix(vec3(.036,.046,.07),vec3(.19,.22,.28),l)+vec3(.012,.015,.02)*(1.-abs(d.y));
}
vec3 farMist(vec3 radiance,vec3 p,vec3 d,float dist){
  float depth=dist*.0042+smoothstep(70.,300.,dist)*1.2;
  float low=exp(-max(0.,p.y+1.5)*.3)*smoothstep(8.,46.,dist)*(.45+.55*fb(p.xz*.018+vec2(3.1,7.7)));
  return mix(farMistColor(d),radiance,exp(-depth-low*.85));
}
`;
// The sky's full-screen triangle lies on the far plane. Drawn after everything opaque, with
// the depth test on, it fills only the pixels that nothing covers.
const skyVS=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,1.,1.);
}`;
const skyFS=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform mat3 rays;
uniform float eclipse;
`+noiseGLSL+air+`
// The far side's sky: no cloud, a field of fine stars, a faint sheen across the south, and
// a large pale moon low over the south-east.
vec3 farSky(vec3 v){
  float h=max(.0,v.y);
  vec3 c=mix(vec3(.05,.066,.098),vec3(.008,.013,.026),smoothstep(-.02,.6,h));
  vec2 g=vec2(atan(v.x,-v.z)*180.,asin(clamp(v.y,-1.,1.))*180.);
  vec2 cell=floor(g),f=fract(g)-.5;
  float r=hash(cell);
  float star=step(.988,r)*smoothstep(.09,.0,length(f-(vec2(hash(cell+7.1),hash(cell+3.3))-.5)*.6));
  c+=vec3(.75,.82,1.)*star*(.25+2.2*pow(hash(cell+1.7),6.))*smoothstep(.02,.25,h);
  float sheen=fb(vec2(g.x*.004+clock*.0006,h*3.))*smoothstep(.1,.45,h)*(1.-smoothstep(.55,.95,h));
  c+=vec3(.05,.12,.11)*sheen*sheen*smoothstep(-.2,.6,-v.z);
  float m=dot(v,farMoon),dist=acos(clamp(m,-1.,1.));
  c+=vec3(.2,.23,.29)*(.25*exp(-dist*2.6)+.6*exp(-dist*10.)+1.1*exp(-dist*30.));
  vec3 q=normalize(cross(farMoon,vec3(0.,1.,0.))),w=cross(q,farMoon);
  vec2 disc=vec2(dot(v,q),dot(v,w))/.042;
  float face=1.-smoothstep(.97,1.,length(disc));
  float maria=fb(disc*2.3+4.)*.6+fb(disc*7.)*.4;
  c=mix(c,vec3(1.2,1.28,1.36)*(.62+.5*maria)*(1.-.25*dot(disc,disc)),face);
  // A slow change in the moon after the second exposure. Visible in the Mere too.
  if(eclipse>0.&&face>0.){
    float r=length(disc),a=atan(disc.y,disc.x);
    float rays=.5+.5*sin(89.*a+sin(21.*a)*3.8+9.*r);
    vec3 iris=vec3(.11,.33,.39)*(.46+.65*rays+.48*maria);
    iris+=vec3(.22,.055,.09)*smoothstep(.46,.63,r);
    iris*=smoothstep(.34,.375,r+.033*sin(a*25.));
    c=mix(c,iris,eclipse*(1.-smoothstep(.62,.71,r)));
  }
  // The haze reaches well up the sky (phase 9), so distant hills and the treeline along
  // them sink into it rather than standing pale against a darker sky.
  return mix(farMistColor(v),c,smoothstep(-.01,.34,v.y));
}
void main(){
  vec3 v=normalize(rays*vec3(uv*2.-1.,1.));
  if((throughDoor(eye+v*400.)?1-side:side)==1){
    v.y*=reflected==1?-1.:1.;
    color=vec4(farSky(v),1.);return;
  }
  v.y*=reflected==1?-1.:1.;
  v.z*=reflected==2?-1.:1.;
  float h=max(.012,v.y);
  float dist=length(v-moon);
  vec2 q=vec2(v.x,v.z)/(h+.12)*1.113+clock*.00125;
  float cloud=fb(q*1.96+fb(q*2.73)*.89)*.67+fb(q*5.08)*.239+fb(q*17.543)*.091;
  float veil=smoothstep(.306,.76,cloud);
  vec3 c=mix(vec3(.132,.243,.346),vec3(.018,.052,.106),smoothstep(-.01,.675,h));
  c+=vec3(.39,.57,.691)*(.27*exp(-dist*3.594)+.868*exp(-dist*13.91)+1.45*exp(-dist*43.));
  vec3 moonlight=vec3(1.82,2.193,2.36)*(1.-smoothstep(.0255,.027,dist))*(.08+fb(v.xy*133.)*1.265);
  c=c*(1.18-veil*.92)+moonlight*(1.-.94*veil);
  c=mix(mistColor(v),c,smoothstep(.009,.223,h));
  color=vec4(c,1.);
}`;
const shadows=`
uniform highp sampler2DShadow lunarShadow,porchShadow;
uniform mat4 lightVP,porchVP;
float visibility(highp sampler2DShadow map,mat4 m,vec3 p,float bias,float spread){
  vec4 q=m*vec4(p,1.);
  vec3 a=q.xyz/q.w*.5+.5;
  if(q.w<0.||max(abs(a.x-.5),abs(a.y-.5))>.499||a.z>1.)return 1.;
  a.z-=bias;
  float s=texture(map,a);
  s+=texture(map,a+vec3(spread*.42,spread,0.));
  s+=texture(map,a+vec3(-spread,spread*.42,0.));
  s+=texture(map,a+vec3(-spread*.42,-spread,0.));
  s+=texture(map,a+vec3(spread,-spread*.42,0.));
  return s*.2;
}
`;
// The room's own lights. The table lamp casts shadows from a six-face depth atlas, three
// tiles across and two down. The hearth shines only through the mouth of its firebox.
const roomGLSL=`
uniform highp sampler2DShadow roomShadow;
uniform float hearth;
// lampDim pulls the table lamp down a little while the dust hangs still.
uniform float lampDim;
// coldPulse (0..1) swells the cold light under the barred door for a moment when it is tried.
uniform float coldPulse;
const vec3 tableLamp=${v3(tableLamp)},hearthPos=${v3(hearthPos)},coldSeam=${v3(coldSeam)},loftLamp=${v3(loftLamp)};
float lampVisibility(vec3 p){
  vec3 r=p-tableLamp,a=abs(r);
  float face;vec3 w;
  if(a.x>=a.y&&a.x>=a.z){face=r.x>0.?0.:1.;w=vec3(sign(r.x),0.,0.);}
  else if(a.y>=a.z){face=r.y>0.?2.:3.;w=vec3(0.,sign(r.y),0.);}
  else{face=r.z>0.?4.:5.;w=vec3(0.,0.,sign(r.z));}
  vec3 up=abs(w.y)>.5?vec3(0.,0.,1.):vec3(0.,1.,0.);
  vec3 u=normalize(cross(up,w)),v=cross(w,u);
  float d=dot(w,r);
  vec2 s=vec2(dot(u,r),dot(v,r))/(d*${roomTan.toFixed(3)})*.5+.5;
  float z=d*.995-.012;
  float depth=((${roomFar.toFixed(3)}+${roomNear.toFixed(3)})-2.*${roomNear.toFixed(3)}*${roomFar.toFixed(3)}/z)/(${roomFar.toFixed(3)}-${roomNear.toFixed(3)})*.5+.5;
  vec2 tile=vec2(mod(face,3.),floor(face/3.)),texel=vec2(1./1536.,1./1024.);
  float sum=0.;
  for(int i=0;i<4;i++){
    vec2 o=vec2(i&1,i>>1)-.5;
    vec2 q=clamp(s+o*1.5/512.,1./512.,1.-1./512.);
    sum+=texture(roomShadow,vec3((tile+q)/vec2(3.,2.),depth));
  }
  return sum*.25;
}
`;
const sceneFS=`#version 300 es
`+vary+noiseGLSL+air+shadows+roomGLSL+`
uniform sampler2DArray relief;
uniform sampler2D mirrorMap,props;
uniform int mirrorMode;
uniform vec2 pixel;
out vec4 color;
vec3 bump(vec3 n,float h){
  vec3 dx=dFdx(P),dy=dFdy(P);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float det=dot(dx,a);
  vec3 grad=dFdx(h)*a+dFdy(h)*b;
  return normalize(n-grad*sign(det)/max(1e-7,abs(det)));
}
vec3 poolLight(vec3 p,vec3 n,vec3 v,vec3 src,vec3 energy,float gloss,float spec){
  vec3 l=src-p;
  float r2=dot(l,l);
  l=normalize(l);
  float ndl=max(dot(l,n),0.);
  float glint=pow(max(dot(n,normalize(l+v)),0.),gloss)*spec;
  return energy*(ndl+glint)/(r2+.33);
}
// Firelight leaves only through the opening on the room side, x = 2.25.
float hearthMouth(vec3 p){
  if(p.x>2.24)return step(abs(p.z+3.565),.385)*step(p.y,1.62)*step(p.x,2.95);
  vec3 d=p-hearthPos;
  float t=(2.25-hearthPos.x)/d.x;
  vec2 q=hearthPos.yz+d.yz*t;
  return smoothstep(.04,-.04,abs(q.y-1.24)-.38)*smoothstep(.06,-.06,abs(q.x+3.565)-.385);
}
// The far side's light (PLAN-FAR-SIDE.md 6.3, 6.4): the low moon and its shadow map, a
// cold clear sky, the 12 nearest lamps, rooms that shut the sky out, and frost.
uniform highp sampler2DShadow farShadow;
uniform mat4 farShadowVP;
uniform vec4 farLightPos[12],farLightColor[12];
uniform vec3 farRoomLo[4],farRoomHi[4];
// The ground's cover (red frost and snow, green ash, blue stone, alpha mud) and where the
// heightfield lies: its corner (x, z) and one over its width and depth.
uniform sampler2D farCover;
uniform vec4 farBounds;
// The height of the water the reflection pass flips about: 0 for the puddles in front.
uniform float mirrorLevel;
bool farIndoors(vec3 p){
  for(int i=0;i<4;i++)if(all(greaterThan(p,farRoomLo[i]))&&all(lessThan(p,farRoomHi[i])))return true;
  return false;
}
// ---- Phase 8 (far-director.js): the far side's director. farPrints holds up to 28 boot
// prints pressed into the rime: x, z, the way each points (radians, from +x toward +z) and
// which foot (1 right, -1 left, 0 none). farPrintBox bounds them (x0, z0, x1, z1). farDark
// holds lamps it has put out (glass center and reach); farSignal is the halt's signal glass
// (center and reach) while it shows its other aspect, in farSignalTint.
uniform vec4 farPrints[28],farPrintBox,farDark[8],farSignal,farSignalTint;
float farPrinted(vec2 q){
  if(q.x<farPrintBox.x||q.y<farPrintBox.y||q.x>farPrintBox.z||q.y>farPrintBox.w)return 0.;
  float m=0.;
  for(int i=0;i<28;i++){
    vec4 f=farPrints[i];
    vec2 d=q-f.xy;
    if(f.w==0.||dot(d,d)>.06)continue;
    vec2 a=vec2(cos(f.z),sin(f.z));
    // Across the foot (outward positive) and along it (toes positive).
    vec2 l=vec2(dot(d,vec2(-a.y,a.x))*f.w,dot(d,a));
    float sole=length((l-vec2(.008,.05))/vec2(.052,.1));
    float heel=length((l-vec2(0.,-.105))/vec2(.044,.052));
    float tread=.8+.2*step(.45,fract(l.y*34.));
    m=max(m,(1.-smoothstep(.78,1.,min(sole,heel)))*tread);
  }
  return m;
}
vec3 farLamps(vec3 p,vec3 n,vec3 v,float gloss,float spec){
  vec3 c=vec3(0.);
  for(int i=0;i<12;i++){
    vec4 l=farLightPos[i];
    if(l.w<=0.)continue;
    vec3 d=l.xyz-p;
    float r=length(d);
    if(r>l.w)continue;
    float ndl=max(dot(d/r,n),0.);
    float glint=pow(max(dot(n,normalize(d/r+v)),0.),gloss)*spec;
    c+=farLightColor[i].rgb*(ndl+glint)*(1.-smoothstep(.35,1.,r/l.w))/(r*r+.4);
  }
  return c;
}
vec3 farShade(vec3 albedo,vec3 n,vec3 v,float dist,float gloss,float spec,bool vegetation){
  bool roomed=farIndoors(P);
  float frost=0.;
  if(mat==3){
    vec4 k=texture(farCover,(P.xz-farBounds.xy)*farBounds.zw);
    float grain=fb(P.xz*1.7),fine=fb(P.xz*8.3+3.);
    vec3 dead=mix(vec3(.07,.064,.05),vec3(.125,.11,.08),grain)*(.8+.4*fine);
    albedo=dead*(.6+.8*albedo/max(.001,dot(albedo,vec3(.333))));
    albedo=mix(albedo,vec3(.05,.048,.047)*(.65+.7*fine),k.g);
    // Bare rock: on the steep hill faces it shows in dark bands and seams, with rime caught
    // on whatever ledges lean back toward the sky.
    float steep=1.-smoothstep(.55,.9,n.y),strata=fb(vec2(P.y*.42+fb(P.xz*.06)*2.,(P.x-P.z)*.035));
    vec3 rock=vec3(.13,.13,.138)*(.7+.6*fine)*mix(1.,.35+.9*strata*strata,steep);
    albedo=mix(albedo,rock,k.b);
    albedo=mix(albedo,vec3(.036,.031,.027)*(.8+.4*fine),k.a);
    spec+=.1*k.a;gloss=mix(gloss,36.,k.a);
    frost=k.r*(1.-.6*k.a)*(1.-.7*k.g);
    frost=max(frost,k.b*steep*smoothstep(.62,.8,fb(vec2(P.y*.9,(P.x+P.z)*.08)+grain*.3))*.55);
    // Phase 8 (far-director.js): where a boot has pressed the rime, the dead grass shows.
    float pressed=farPrinted(P.xz);
    frost*=1.-pressed;albedo*=1.-.3*pressed;
  }
  if(!roomed&&mat!=3)frost=max(frost,smoothstep(.3,.95,n.y)*(.2+.8*fb(P.xz*3.7+P.y*2.))*(mat==26?.45:.75));
  float snow=smoothstep(.55,.95,frost);
  albedo=mix(albedo,mix(vec3(.26,.29,.34),vec3(.4,.44,.5),snow)*(.85+.15*fb(P.xz*21.)),clamp(frost*.6+snow*.4,0.,1.));
  gloss=mix(gloss,70.,frost);spec=mix(spec,.3,frost*.7);
  if(mat==3)spec*=1.-.85*texture(farCover,(P.xz-farBounds.xy)*farBounds.zw).g;
  vec3 ambient=vec3(.03,.04,.064)*(.55+.45*n.y);
  if(roomed)ambient*=.12;
  float lunar=visibility(farShadow,farShadowVP,P+Nw*.05,.00004,.00012);
  float ndl=dot(n,farMoon);
  float hemi=vegetation?(.3+.6*abs(ndl)):max(ndl,0.);
  vec3 moonlight=vec3(.5,.58,.76)*lunar;
  vec3 lit=albedo*(ambient+moonlight*hemi);
  vec3 h=normalize(farMoon+v);
  lit+=moonlight*pow(max(0.,dot(n,h)),gloss)*spec*.6;
  if(frost>.05&&dist<16.){
    // Rime glitters: single crystals catch the moon as the eye moves.
    vec3 cell=floor(P*140.);
    float glint=step(.997,hash(cell.xz+cell.y*7.31));
    lit+=vec3(.75,.85,1.)*glint*frost*lunar*pow(max(0.,dot(reflect(-v,n),farMoon)),2.)*(1.-smoothstep(6.,16.,dist))*1.6;
  }
  if(mat==28||mat==8){
    float fresnel=.04+.6*pow(1.-max(dot(n,v),0.),5.);
    lit+=farMistColor(reflect(-v,n))*fresnel;
  }
  lit+=albedo*farLamps(P,n,v,gloss,spec*2.);
  return lit;
}
vec3 roomLight(vec3 p,vec3 n,vec3 v,float gloss,float spec){
  vec3 flame=vec3(1.,.42,.13);
  vec3 c=poolLight(p,n,v,tableLamp,flame*fire*3.4*(1.-lampDim)*lampVisibility(p+n*.01),gloss,spec);
  c+=poolLight(p,n,v,hearthPos,vec3(1.,.33,.08)*hearth*3.4*hearthMouth(p),gloss,spec*.6);
  float seam=1.-smoothstep(.4,1.7,distance(p,coldSeam));
  c+=poolLight(p,n,v,coldSeam,vec3(.25,.55,.62)*.16*max(0.,1.+2.2*coldPulse)*seam,gloss,spec);
  if(p.y>3.58&&p.z>-2.02)c+=poolLight(p,n,v,loftLamp,flame*fire*.55,gloss,spec);
  return c;
}
void main(){
  enter(P);
  if(reflected==1&&P.y<mirrorLevel+.002)discard;
  // The room mirror's pass: everything behind the glass plane is the wall it hangs on.
  if(reflected==2&&P.z<-5.53)discard;
  vec3 v=eye-P;
  float dist=length(v);v=normalize(v);
  vec3 n=normalize(Nw),albedo=C;
  bool vegetation=mat>=12&&mat<=17;
  bool wood=mat==0||mat==10;
  float gloss=44.,spec=.125;
  vec3 lit=vec3(0.);
  if(mat==5){
    color=vec4(C*fire,1.);return;
  }
  if(region==1&&mat==27){
    // Phase 8 (far-director.js): a lamp put out shows cold dark glass, and the halt's signal
    // glass can show its other aspect.
    vec3 glow=C;
    for(int i=0;i<8;i++)if(farDark[i].w>0.&&distance(P,farDark[i].xyz)<farDark[i].w){
      color=vec4(farMist(farShade(vec3(.011,.011,.013),n,v,dist,60.,.35,false),P,-v,dist),1.);return;
    }
    if(farSignal.w>0.&&distance(P,farSignal.xyz)<farSignal.w)glow=farSignalTint.rgb*max(C.r,max(C.g,C.b));
    // Lamp glass and lit windows: their own steady light, a slow breath in the flame.
    color=vec4(farMist(glow*(1.25+.08*sin(clock*1.9+P.x*3.1+P.z*1.7)),P,-v,dist),1.);return;
  }
  if(region==1&&mat==8){
    // Still black water: the reflection pass where there is one, else the haze above.
    vec2 ripple=(valueNoise(P.xz*1.3+clock*.04).rg-.5)*.012;
    float fresnel=.03+.8*pow(1.-abs(v.y),5.);
    vec3 mirror=mirrorMode==3?texture(mirrorMap,gl_FragCoord.xy*pixel+ripple).rgb:farMistColor(reflect(-v,vec3(0.,1.,0.)))*.8;
    vec3 c=mix(C*.06+farLamps(P,vec3(0.,1.,0.),v,220.,1.2)*.025,mirror,fresnel);
    color=vec4(farMist(c,P,-v,dist),1.);return;
  }
  if(mat==8){
    vec2 q=P.xz;
    vec2 ripple=(valueNoise(q*27.+vec2(clock*1.852,clock*2.)).rg-.5)*.18+(valueNoise(q*5.-clock*.644).ba-.5)*.2;
    for(int i=0;i<2;i++){
      vec2 u=q*3.+float(i)*.5;
      vec3 r=nt(floor(u)).xyz;
      float t=fract(clock*1.16+r.x+float(i)*.42);
      vec2 f=fract(u)-.17-.66*r.yz;
      float x=length(f)-t*.344;
      ripple+=normalize(f)*sin(x*102.)*exp(-abs(x)*28.)*(1.-t)*.56;
    }
    float fresnel=.072+.773*pow(1.-abs(v.y),4.);
    vec2 reflUV=gl_FragCoord.xy*pixel+ripple*vec2(.025,.064);
    // While the viewer is inside, the reflection target holds the room mirror's view,
    // so the puddles fall back to the night sky.
    vec3 mirror=mirrorMode==2?mistColor(reflect(-v,vec3(0.,1.,0.)))*.7:texture(mirrorMap,reflUV).rgb;
    color=vec4(mix(C*.24,mirror,fresnel),1.);
    return;
  }
  if(mat==20){
    // Old silvering: a dim, slightly warm reflection where it holds, dark backing where
    // it has gone. Seen from outside the room the mirror shows only its tarnish.
    vec4 t=texture(props,uv);
    float lost=clamp(t.r*1.7,0.,1.);
    vec3 back=mirrorMode==2&&reflected==0?texture(mirrorMap,gl_FragCoord.xy*pixel).rgb:vec3(0.);
    vec3 dull=vec3(.035,.031,.026)*roomLight(P,n,v,10.,0.);
    vec3 c=back*vec3(.66,.62,.55)*(1.-lost)+dull*(.35+lost)+t.g*roomLight(P,n,v,60.,.6)*.03;
    color=vec4(mist(c,P,-v,dist),1.);return;
  }
  if(mat==23){
    // The figure: dark cloth that takes almost no light, darkest where it turns away.
    float facing=max(dot(n,v),0.);
    bool within=indoors(P);
    vec3 light=vec3(.184,.297,.391)*(within?.065:1.)+(within?roomLight(P,n,v,6.,.02):vec3(0.));
    color=vec4(mist(C*(.3+.7*facing*facing)*light,P,-v,dist),1.);return;
  }
  if(mat>=13&&mat<=16){
    vec2 leaf=plant();
    albedo*=.33+leaf.x*.91;
    albedo*=.5+.58*uv.y;
    if(mat==16)albedo*=.451;
  }else if(wood||mat==1||mat==2||mat==3||mat==9){
    float layer=wood?0.:mat==1?1.:mat==3?3.:2.;
    vec2 st=wood?uv*vec2(.251,1.071):mat==1?uv*vec2(.268,.711):mat==3?P.xz*.427:uv*.769;
    vec4 data=texture(relief,vec3(st,layer));
    float strength=wood?.012:mat==1?.047:mat==3?.032:.034;
    if(mat==3){
      float e=clamp(.0006*dist,.002,.029)*.427;
      vec2 axis=vec2(e,0.);
      float dx=texture(relief,vec3(st+axis,layer)).g-texture(relief,vec3(st-axis,layer)).g;
      float dz=texture(relief,vec3(st+axis.yx,layer)).g-texture(relief,vec3(st-axis.yx,layer)).g;
      n=normalize(n-vec3(dx,0.,dz)*.0038/e);
    }else n=bump(n,data.g*strength);
    vec2 world=vec2(P.x+P.z*.84,P.y+P.z*.36);
    float wear=fb(world*1.17);
    albedo*=max(.132,1.+(data.r-.501)*(wood?2.68:2.22));
    albedo*=.499+wear*.869;
    if(wood||mat==1){
      float gray=smoothstep(.36,.73,data.b*.646+.354*wear);
      albedo=mix(albedo,vec3(dot(albedo,vec3(.252,.656,.092)))*vec3(.912,1.,.96),gray*.798);
      float streak=fb(vec2(world.x*8.4,world.y*.92));
      albedo*=.758+.446*streak;
    }
    if(region==0&&(mat==10||mat==9||mat==1||mat==3)){
      float moss=smoothstep(.492,.71,wear*.47+data.b*.53);
      if(mat==9)moss*=smoothstep(.06,.893,n.y);
      if(mat==3)moss*=smoothstep(.018,.21,P.y);
      albedo=mix(albedo,albedo.g*vec3(.608,.856,.351),moss);
    }
    if(mat==3||mat==10||mat==9){gloss=53.;spec=.15+smoothstep(.22,.68,data.b)*.431;}
    if(region==0&&mat==3){
      float wet=1.-smoothstep(-.025,.119,P.y);
      spec+=wet*.51;gloss+=wet*61.;
      albedo*=1.-.32*wet;
    }
    if(region==0&&wood&&n.y>.9&&P.y>.79&&P.y<.81&&P.z<-.2&&P.z>-1.8&&abs(P.x)<1.3){
      // Rain driven in over the sill has left the boards just inside the door darker and damp.
      float reach=-.31-P.z+.45*abs(P.x)+.35*(fb(P.xz*vec2(2.3,3.1))-.5);
      float damp=1.-smoothstep(.25,1.05,reach);
      albedo*=1.-.38*damp;spec+=.22*damp;gloss+=26.*damp;
    }
  } else if(mat==36||(region==0&&mat==18&&uv.x<0.)){
    // Woven runner and velvet drapes. Use gradients from the unwrapped UVs
    // to keep the repeat seam out of the mip selection.
    vec2 tiles=mat==36?uv*vec2(7.,4.):uv*vec2(3.3,5.);
    vec2 sampleAt=vec2(.003,.503)+.494*fract(tiles);
    float scroll=textureGrad(props,sampleAt,.494*dFdx(tiles),.494*dFdy(tiles)).b;
    float worn=texture(relief,vec3(tiles*.29,0.)).r;
    vec2 edges=min(uv,1.-uv);
    float hem=mat==36?min(edges.x*1.75,edges.y):min(-uv.x*.6,1.-uv.y);
    float braid=1.-smoothstep(.004,.009,min(abs(hem-.023),abs(hem-.062)));
    float brocade=max(braid,scroll*.72)*(.52+.46*worn);
    albedo=mix(albedo*(.68+.71*worn),vec3(.46,.246,.089),brocade);
    albedo+=vec3(.082,.019,.025)*pow(1.-abs(dot(n,v)),3.);
    gloss=18.;spec=.022+.19*brocade;
    if(dot(n,v)<0.)n=-n;
  } else if(mat==18){
    albedo*=.72+.5*fb(uv*vec2(61.,19.)+P.xz*3.);
    gloss=6.;spec=.012;
    if(dot(n,v)<0.)n=-n;
  } else if(mat==19){
    albedo*=.45+1.1*texture(relief,vec3(uv*.37,1.)).r;
    gloss=14.;spec=.04;
  } else if(mat==21){
    vec3 paper=texture(props,uv).rgb;
    if(uv.x>.5&&distance(uv,vec2(.75,.25))>.121)paper=vec3(.31,.19,.112);
    albedo*=paper*paper*1.05;
    gloss=9.;spec=.03;
  } else if(mat==37){
    vec3 jewel=texture(props,uv).rgb;
    albedo=jewel*jewel;
    gloss=94.;spec=.54;
    // Just enough coloured glint to pick out the old enamel in shadow.
    if(region==1){
      color=vec4(farMist(farShade(albedo,n,v,dist,gloss,spec,false)+.135*albedo,P,-v,dist),1.);return;
    }
  } else if(mat==38){
    float rim=1.-abs(dot(n,v));
    albedo*=.39+rim*rim*1.62;
    gloss=148.;spec=3.1;
  } else if(mat==4||mat==11||mat==7){
    gloss=103.;spec=mat==11?2.4:1.119;
    float patina=fb(uv*11.);
    albedo*=.51+patina;
    if(mat==11){
      float oxide=smoothstep(.53,.78,patina);
      albedo=mix(albedo,vec3(.048,.095,.071),oxide*.74);
      gloss=mix(117.,27.,oxide);spec*=1.-.79*oxide;
    }
  } else if(mat==35){
    // ---- Phase 5 (far-wood.js): birch bark, BIRCH=35 ----
    // uv.x is metres up the stem, uv.y metres round it. Chalk-white bark with dark
    // lenticel dashes across the grain, black lozenge scars where branches fell, warm
    // patches where it peels, and a black fissured skirt at the foot of the stem.
    float up=uv.x,ar=uv.y;
    vec2 lq=vec2(ar*4.6,up*19.),lf=fract(lq);
    vec4 lc=nt(floor(lq));
    float dash=step(.6,lc.x)*(1.-smoothstep(.18,.42,abs(lf.y-.5)*(1.+lc.y)))*smoothstep(0.,.12,lf.x)*(1.-smoothstep(.5+.4*lc.z,.95,lf.x));
    dash*=1.-smoothstep(8.,25.,dist);
    vec2 sq=vec2(ar*1.1,up*1.6),sf=fract(sq)-.5;
    float scar=step(.86,nt(floor(sq)+17.).x)*(1.-smoothstep(.2,.3,abs(sf.x)*.6+abs(sf.y)*2.2));
    float foot=.25+1.5*fb(vec2(ar*.7,P.x*.13+P.z*.11));
    float skirt=1.-smoothstep(foot-.25,foot+.1,up);
    float fiss=abs(fb(vec2(ar*2.6,up*.55))-.5),crack=1.-smoothstep(0.,.06,fiss);
    float peel=smoothstep(.68,.78,fb(vec2(ar*1.7,up*3.1)+11.));
    float weather=fb(vec2(ar*.9,up*.35)+3.);
    vec3 white=albedo*(.86+.2*weather);
    white=mix(white,albedo*vec3(.84,.66,.56),peel*.6);
    white*=1.-.8*max(dash,scar);
    white*=1.-.45*crack*(1.-smoothstep(foot,foot+.9,up));
    vec3 dark=albedo*vec3(.15,.14,.13)*(.6+.8*fb(vec2(ar*3.,up*1.3)))*(1.-.6*crack);
    albedo=mix(white,dark,skirt);
    n=bump(n,(dash+scar)*.0015-skirt*crack*.012+fb(vec2(ar*7.,up*13.))*.002+peel*.002);
    gloss=24.;spec=.02+.09*(1.-skirt);
    // ---- end phase 5 ----
  } else if(mat==26){
    // Charred timber: black and dull, split into blocks along the grain.
    vec2 st=uv*vec2(.251,1.071);
    vec4 data=texture(relief,vec3(st,0.));
    float k=abs(fb(uv*vec2(5.,17.))-.5),crack=1.-smoothstep(.0,.035,k);
    n=bump(n,data.g*.02+crack*.004);
    albedo*=(.55+.9*data.r)*(1.-.7*crack)*(.7+.6*fb(uv*vec2(1.3,4.)));
    gloss=34.;spec=.11*(1.-crack);
  } else if(mat==28){
    n=bump(n,fb(P.xz*3.3+P.y)*.006);
    gloss=190.;spec=1.6;
  } else if(mat==29){
    // Lime wash, stained in runs from the top and crazed with fine cracks.
    float run=fb(vec2((P.x+P.z)*5.3,P.y*.6));
    float k=abs(fb(uv*4.1+P.y)-.5),crack=1.-smoothstep(.0,.012,k);
    albedo*=(.68+.5*fb(P.xy*2.1+P.z*1.3))*(1.-.38*smoothstep(.55,.82,run))*(1.-.45*crack);
    n=bump(n,fb(uv*9.)*.004);
    gloss=8.;spec=.02;
  } else if(mat==30){
    // Slate and cut stone: cleft in thin layers, a little sheen of damp.
    float layer=fb(uv*vec2(2.,11.));
    n=bump(n,layer*.008+fb(uv*17.)*.003);
    albedo*=.72+.5*layer;
    gloss=72.;spec=.26;
    float glaze=smoothstep(.17,.68,n.y)*smoothstep(.26,.75,layer);
    albedo*=1.-.23*glaze;spec+=glaze*.46;
  }
  if(region==1){
    lit=farShade(albedo,n,v,dist,gloss,spec,vegetation);
    color=vec4(farMist(lit,P,-v,dist),1.);return;
  }
  float front=smoothstep(-.21,.2,P.z);
  float side=smoothstep(3.44,3.85,abs(P.x));
  float overhang=(1.-smoothstep(1.3,2.43,P.z))*(1.-side)*(1.-smoothstep(3.15,3.48,P.y));
  float ao=1.-.7*overhang;
  if(mat==3){
    ao*=.42+.58*smoothstep(0.,1.76,length(max(vec2(0.),vec2(abs(P.x)-3.56,P.z-2.263))));
  }
  if(vegetation)ao=mix(ao,1.,.25);
  float diffuseSky=.526+.431*n.y;
  vec3 ambient=vec3(.184,.297,.391)*diffuseSky*ao;
  if(indoors(P))ambient*=.065;
  float ndl=dot(n,moon);
  float lunar=dist>40.?.21:visibility(lunarShadow,lightVP,P+Nw*.013,.00023,.000417);
  float hemi=vegetation?(.238+.617*abs(ndl)):max(ndl,0.);
  vec3 cool=vec3(.854,1.35,1.66)*lunar;
  float shine=pow(max(0.,dot(n,normalize(moon+v))),gloss);
  float edge=pow(1.-max(0.,dot(n,v)),4.);
  lit=albedo*(ambient+cool*hemi);
  if(mat==37)lit+=.135*albedo;
  if(mat==11||mat==38){
    // A broad warm rim under the sharp lamp glint.
    lit+=vec3(1.,.47,.19)*albedo*(.09+.38*edge)*(.48+.52*n.y);
  }
  if(vegetation){
    float dew=pow(max(0.,dot(n,normalize(vec3(-.5,.75,.63)+v))),14.);
    lit+=vec3(.047,.087,.103)*dew*smoothstep(.1,.87,uv.y)*(.15+.85*lunar);
    lit+=albedo*vec3(.38,.694,.72)*lunar*pow(max(0.,dot(moon,-v)),4.);
  }
  lit+=cool*shine*spec*.51;
  if(!vegetation)lit+=ambient*spec*max(.0,n.y)*(.023+edge*.134);
  if(wood||mat==1||mat==9){
    vec3 fill=normalize(vec3(-.71,.533,.327));
    float sheen=pow(max(0.,dot(n,normalize(fill+v))),38.);
    lit+=ao*vec3(.338,.561,.694)*(.055*sheen+albedo*max(dot(n,fill),0.)*.296)*(.32+.95*fb(P.xy*1.076+P.z))*(indoors(P)?.05:1.);
  }
  vec3 fireColor=vec3(1.,.369,.106)*fire;
  if(dist<42.){
    float lampShadow=visibility(porchShadow,porchVP,P+Nw*.007,.00059,.000883);
    lampShadow=mix(lampShadow,1.,smoothstep(2.27,2.86,P.y));
    lampShadow*=smoothstep(-.22,.038,P.z)*(1.-smoothstep(3.176,3.89,P.y));
    vec3 warm=poolLight(P,n,v,bulb,fireColor*(4.47*lampShadow),gloss,spec*3.2);
    if(P.z>1.22&&P.z<4.1&&P.y<2.55){
      vec3 source=P.z<2.53?vec3(1.73,1.91,1.84):vec3(1.044,1.28,3.28);
      vec3 delta=source-vec3(abs(P.x),P.yz);
      float r2=dot(delta,delta);
      float wick=1.+.12*sin(clock*9.+P.x*3.)+.08*sin(clock*23.+P.z);
      warm+=vec3(1.,.29,.065)*(.092*wick*(1.-smoothstep(.08,.36,r2))/(.018+r2));
    }
    float w=(1.-smoothstep(2.98,3.63,P.y))*front;
    warm+=poolLight(P,n,v,vec3(-2.21,2.,.32),fireColor*1.296*w,gloss,spec*1.71);
    warm+=poolLight(P,n,v,vec3(2.21,2.,.32),fireColor*.827*w,gloss,spec*1.71);
    warm+=poolLight(P,n,v,vec3(3.82,2.,-1.887),fireColor*.552*side,gloss,spec);
    if(indoors(P)){
      warm+=roomLight(P,n,v,gloss,spec);
      // Cloth passes some of the light that falls on its far side.
      if(mat==18)warm+=roomLight(P,-n,v,4.,0.)*.4;
    }
    lit+=albedo*warm;
    if(wood&&P.z>1.51&&n.y>.01){
      float wet=pow(max(0.,dot(n,normalize(v+normalize(bulb-P)))),29.);
      lit+=fireColor*(.079*wet*lampShadow+.012*max(0.,n.y))*(1.-smoothstep(1.73,3.54,P.y+P.z*.145));
    }
    // Warm light bounced off the porch boards, or round the room from the fire.
    lit+=albedo*(indoors(P)?vec3(.045,.022,.009)*(.45+.6*hearth):vec3(.101,.047,.022)*overhang);
  }
  if(mat==19){
    float crack=smoothstep(.5,.78,fb(uv*vec2(7.,2.5)+vec2(0.,clock*.07))+.3*(N(uv*23.+clock*.9)-.5));
    lit+=vec3(2.6,.62,.1)*hearth*crack*(.55+.45*N(P.xz*9.+clock*1.7));
  }
  color=vec4(mist(lit,P,-v,dist),1.);
}`;

// Depth alone, drawn before the shading so that sceneFS runs once per pixel, for the surface
// that shows there. It keeps and throws away exactly what sceneFS does: the other side of
// the doorway, the emptied room, whatever lies behind either mirror's plane, and the gaps
// between the leaves on the foliage cards.
const prepassFS=`#version 300 es
`+vary+noiseGLSL+air+`
uniform float mirrorLevel;
void main(){
  enter(P);
  if(reflected==1&&P.y<mirrorLevel+.002)discard;
  if(reflected==2&&P.z<-5.53)discard;
  if(mat>=13&&mat<=16)plant();
}`;

// Window glass, drawn over the finished opaque scene with premultiplied blending. Seen from
// outside it carries the lamplit haze its grime scatters; from inside, the wet night.
const glassFS=`#version 300 es
`+vary+noiseGLSL+air+`
uniform sampler2D props;
// The figure's place (world to its own frame, body and head), whether it stands at all,
// the pane point its breath fogs and the ring of breath it can leave behind.
uniform mat4 figure,figureHead;
uniform float figureOn;
uniform vec4 breath,ring;
// glimpse (0..1): from inside, the warped panes faintly show what is not out there.
uniform float glimpse;
out vec4 color;
const vec3 paneAt[7]=vec3[](vec3(0.),${windows.slice(1).map(o=>v3(o.p)).join(',')});
const vec3 partCenter[${figureParts.length}]=vec3[](${figureParts.map(p=>v3(p[0])).join(',')});
const vec3 partSize[${figureParts.length}]=vec3[](${figureParts.map(p=>v3(p[1])).join(',')});
const float partHead[${figureParts.length}]=float[](${figureParts.map(p=>p[2]?'1.':'0.').join(',')});
// Seen from inside through pane id, along d (outward through the glass): how much of a
// far silhouette lies on the line of sight. A narrow ruined spire stands some way off to
// one side, and low dark shapes wait between the trunks, all on a sheet 34 m out beyond
// that window. Nothing stands there; the room's own glass shows it.
float beyond(float id,vec3 d,vec3 n){
  vec3 o=paneAt[int(id)],side=normalize(cross(vec3(0.,1.,0.),n));
  float t=34./max(dot(d,n),.05);
  vec3 h=o+d*t;
  float x=dot(h-o,side)-(4.+id*1.3),y=h.y;
  float w=1.3-.8*clamp(y/30.,0.,1.);
  float spire=(1.-smoothstep(w*.85,w*1.15,abs(x+.15*sin(y*.7))))*step(0.,y)*(1.-smoothstep(29.,31.,y));
  float prong=(1.-smoothstep(.15,.4,abs(x+.5-.08*(y-30.))))*step(30.,y)*(1.-smoothstep(35.,36.,y));
  // The shapes: a few narrow columns about a man's height, in cells along the sheet.
  float cell=floor((x+40.)/2.6),f=fract((x+40.)/2.6);
  float r=hash(vec2(cell,id*3.));
  float shape=step(.72,r)*(1.-smoothstep(.04,.09,abs(f-.5)))*(1.-smoothstep(1.6,2.1+.4*r,y))*step(-.5,y);
  return max(max(spire,prong),shape*.8);
}
// How near the line of sight from o along d passes to the figure within 1.4 m of the pane,
// measured in units of each part's size: below 1 it meets the figure.
float figureGap(vec3 o,vec3 d){
  float best=9.;
  for(int i=0;i<${figureParts.length};i++){
    mat4 m=partHead[i]>.5?figureHead:figure;
    vec3 lo=((m*vec4(o,1.)).xyz-partCenter[i])/partSize[i];
    vec3 ld=(mat3(m)*d)/partSize[i];
    float t=clamp(-dot(lo,ld)/dot(ld,ld),0.,1.4);
    best=min(best,length(lo+t*ld));
  }
  return best;
}
void main(){
  enter(P);
  if(region==1){
    // The far side's windows: old grimed panes, lit from within by their vertex color.
    vec3 v=eye-P;
    float dist=length(v);v=normalize(v);
    vec3 n=normalize(Nw);
    float grime=fb(P.xy*7.+P.z*3.),alpha=clamp(.24+.5*grime,0.,.86);
    vec3 r=reflect(-v,dot(n,v)>0.?n:-n);
    float fresnel=.04+.5*pow(1.-abs(dot(n,v)),5.);
    vec3 c=farMist(C*(.45+.9*grime)/max(alpha,.05),P,-v,dist);
    color=vec4(c*alpha+farMistColor(r)*fresnel*.5,alpha);return;
  }
  if(reflected==2&&P.z<-5.53)discard;
  float id=floor(uv.x*.5+.01);
  vec2 q=vec2(uv.x-2.*id,uv.y);
  vec3 v=eye-P;
  float dist=length(v);v=normalize(v);
  vec3 n=normalize(Nw);
  bool outside=dot(n,v)>0.;
  float stain=fb(q*6.34+id);
  float grime=texture(props,.5+.5*fract(q+id*.29)).g*.55+.45*fb(q*vec2(34.,8.)+57.+id);
  // Rain on the outer face: beads and the trails they leave, running down in columns.
  float wet=0.;
  for(int i=0;i<2;i++){
    float cols=26.+float(i)*15.,cx=floor(q.x*cols);
    float r=hash(vec2(cx*1.7+float(i)*31.,id*7.));
    float head=fract(r*5.3-clock*(.05+.16*r));
    float x=fract(q.x*cols)-.5+.18*sin(q.y*19.+r*6.);
    float d=q.y-head;
    float trail=d>0.?exp(-d*6.)*.45:0.;
    float bead=smoothstep(.16,.0,length(vec2(x,d*cols*.6)));
    wet+=smoothstep(.22,.05,abs(x))*trail+bead;
  }
  wet=min(wet,1.)*(.6+.4*stain);
  float alpha=clamp(.14+.4*grime+.22*stain+.18*wet,0.,.8);
  float fresnel=.04+.5*pow(1.-abs(dot(n,v)),5.);
  vec3 r=reflect(-v,outside?n:-n);
  vec3 c;
  if(outside){
    // Grime lit from the room behind, and the night sky caught on the wet surface.
    c=C*fire*(.5*grime+.12*wet)/max(alpha,.05)+mistColor(r)*(.12+.25*wet);
    if(figureOn>.5){
      // When the figure stands just behind a pane, the sooty glass barely resolves it.
      float shape=1.-smoothstep(.87,1.143,figureGap(P,-v)+.06*stain+.084*grime);
      alpha=mix(alpha,.96,shape);
      c=mix(c,vec3(.004,.003,.003),shape);
      // Catch the two coals in the plane of the face through the wet glass.
      // Using the head's inverse pose keeps them attached as it tilts or recedes.
      vec3 o=(figureHead*vec4(P,1.)).xyz,d=mat3(figureHead)*(-v);
      if(d.z<-.18){
        float t=(.095-o.z)/d.z;
        vec2 e=(o+t*d).xy-vec2(0.,1.635);
        float gap=length(vec2(abs(e.x)-.04,e.y*1.25));
        if(t>0.&&t<1.4)c+=vec3(1.,.069,.019)*(.84*exp(-gap*53.)+7.5*exp(-gap*gap*4200.))*shape;
      }
    }
  }else{
    // The hand-blown glass bends the night a little as the view moves across it.
    vec3 bent=normalize(-v+.035*vec3(fb(q*vec2(3.,9.)+id)-.5,fb(q*vec2(9.,3.)-id)-.5,0.));
    c=mistColor(bent)*(.22+.2*grime)+C*fire*.05*grime/max(alpha,.05);
    if(glimpse>0.)c*=1.-.22*glimpse*beyond(id,bent,n)*(.55+.45*stain);
    if(ring.w>0.){
      // A ring of condensation where a face was close to the glass.
      float d=distance(P,ring.xyz);
      float o=ring.w*(smoothstep(.016,0.,abs(d-.058))*.8+smoothstep(.06,0.,d)*.25)*(.7+.3*stain);
      c=mix(c,mistColor(-v)*.6+C*fire*.1,o*.6);
      alpha=min(.97,alpha+.3*o);
    }
  }
  if(breath.w>0.){
    // Slow breath fogging the glass in front of its face.
    float d=distance(P,breath.xyz);
    float b=breath.w*(.55+.45*sin(clock*1.45))*exp(-d*d/.0049);
    c+=(C*fire*.35+mistColor(-v)*.15)*b;
    alpha=min(.97,alpha+.25*b);
  }
  c=mist(c,P,-v,dist);
  color=vec4(c*alpha+mistColor(r)*fresnel*(outside?.6:.15),alpha);
}`;

// The veils: things made of air, drawn after everything opaque with premultiplied alpha.
// The shape in the treeline: dark, thickened mist, soft at its edges where the surface
// turns away. presence thins it into the drifting fog around it.
// The seam in the clearing (seamA.w is how open it is) and the steam off the mug (vapor).
const presenceFS=`#version 300 es
`+vary+noiseGLSL+air+`
uniform float presence,vapor;
uniform vec4 seamA;
out vec4 color;
void main(){
  enter(P);
  if(reflected==1&&P.y<.002)discard;
  if(reflected==2&&P.z<-5.53)discard;
  vec3 v=eye-P;
  float dist=length(v);v=normalize(v);
  float facing=abs(dot(normalize(Nw),v));
  if(mat==25){
    // Steam: one thin wisp to a card, rising, leaning and curling as it thins. The cards
    // fade where they turn edge-on, so the crossing never shows.
    float y=uv.y,phase=floor(uv.x)*2.1;
    float sway=.13*y*sin(y*6.3-clock*1.7+phase)+.22*y*y*(fb(vec2(y*2.2-clock*.45,phase))-.5);
    float x=(uv.x-floor(uv.x)-.5-sway)/(.05+.16*y);
    float wisp=exp(-x*x)*smoothstep(0.,.12,y)*(1.-smoothstep(.35,1.,y));
    wisp*=.45+.55*fb(vec2(x*.7+phase,y*4.-clock*.9));
    float a=clamp(wisp*vapor*.16*smoothstep(.12,.6,facing),0.,1.);
    vec3 c=mist(vec3(.5,.38,.27)*fire*.32+mistColor(-v)*.08,P,-v,dist);
    color=vec4(c*a,a);return;
  }
  if(mat==24){
    // The seam: a hairline of cold light down the middle of a column of thin mist that
    // curls inward toward it. Where the column turns away from the eye it is clear air.
    float y=(P.y-seamA.y)/1.3,ends=1.-smoothstep(.7,1.,abs(y));
    float curl=fb(vec2(y*5.-clock*.21,clock*.11+P.x))*.7+fb(vec2(facing*4.+clock*.3,y*9.))*.3;
    float core=pow(facing,60.)*(.55+.45*curl);
    float body=facing*facing*curl;
    float a=clamp((.035*body+.12*core)*ends*seamA.w,0.,.4);
    vec3 c=mist(mistColor(-v)*.5*body+vec3(.62,.95,.86)*core,P,-v,dist);
    color=vec4(c*a,a);return;
  }
  float drift=fb(P.xy*1.7+vec2(P.z*.6,-clock*.21))*.6+fb(P.zy*3.1+vec2(clock*.13,-clock*.09))*.4;
  float body=smoothstep(.08,.65,facing)*smoothstep(0.,.3,drift+presence*1.2-1.);
  float a=clamp(body*.82*presence,0.,1.);
  vec3 c=mist(mistColor(-v)*.22,P,-v,dist);
  color=vec4(c*a,a);
}`;

const finishFS=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec2 uv;
out vec4 frag;
uniform mat3 rays;
uniform mat4 vp;
uniform mat4 previous;
uniform float settle;
uniform vec2 pixel;
uniform sampler2D frame,depthMap,history;
// dread deepens the vignette a touch. Each seam is [center, strength]: a narrow shimmer
// where the air bends, upright in the side clearing and lying low under the barred door.
uniform float dread;
uniform vec4 seamA,seamB;
`+noiseGLSL+air+shadows+`
// depthK turns stored depth into distance: near·far, far, far - near. depthScale is how
// the history buffer stores distance (0.0074 per metre in front).
uniform vec3 depthK;
uniform float depthScale;
uniform vec4 farLightPos[12],farLightColor[12];
float zAt(vec2 q){
  return depthK.x/(depthK.y-texture(depthMap,q).r*depthK.z);
}
vec3 fromScreen(vec2 q){return rays*vec3(q*2.-1.,1.)*zAt(q);}
float ambientShadow(vec3 p,float z,float seed){
  if(z>36.)return 1.;
  vec3 a=fromScreen(uv+vec2(pixel.x,0.))-p,b=p-fromScreen(uv-vec2(pixel.x,0.));
  vec3 c=fromScreen(uv+vec2(0.,pixel.y))-p,d=p-fromScreen(uv-vec2(0.,pixel.y));
  vec3 n=normalize(cross(dot(a,a)<dot(b,b)?a:b,dot(c,c)<dot(d,d)?c:d));
  float occ=0.;
  float t=6.283*seed;
  vec2 u=vec2(cos(t),sin(t));
  float radius=clamp(.319/(length(rays[1])*z*pixel.y),5.,92.);
  for(int i=0;i<13;i++){
    u=mat2(-.737,.675,-.675,-.737)*u;
    float f=(float(i)+.42)/13.;
    vec3 dir=fromScreen(uv+u*pixel*(1.8+radius*f*f))-p;
    float r=length(dir);
    occ+=max(0.,dot(n,dir)/max(.0001,r)-.094)*(1.-smoothstep(.17,1.11,r));
  }
  return clamp(1.-occ*.138,.19,1.);
}
vec3 airLight(vec3 dir,float dist,float seed){
  float len=min(38.,dist),shafts=0.,density=0.;
  vec3 p=eye+dir*(seed*len/18.);
  for(int i=0;i<18;i++){
    vec3 uvw=(lightVP*vec4(p,1.)).xyz*.5+.5;
    float l=texture(lunarShadow,uvw);
    float local=1.-smoothstep(13.,19.,distance(p.xz,vec2(0.,-1.)));
    float f=(.12+N(p.xz*.19+vec2(-clock*.054,p.y*.07)))*exp(-abs(p.y)*.26);
    // Indoors the air is still and close: little haze, but moonbeams through the panes.
    float inside=indoors(p)?1.:0.;
    f*=1.-.7*inside;
    shafts+=l*local*(f+.158)*(1.+1.4*inside);
    density+=f*local;
    p+=dir*(len/18.);
  }
  float phase=pow(max(0.,dot(dir,moon)),17.);
  return vec3(.458,.817,.97)*(shafts*(.00128+.016*phase)+.00051*density)*len/18.;
}
// The far side's air: clear and still, a glow round the low moon, and a halo round every
// lamp in the frosty air, behind or in front of what it lights.
vec3 farAir(vec3 dir,float dist){
  float len=min(dist,220.);
  vec3 c=vec3(.3,.35,.45)*pow(max(0.,dot(dir,farMoon)),9.)*len*.0005;
  for(int i=0;i<12;i++){
    vec4 l=farLightPos[i];
    if(l.w<=0.)continue;
    vec3 d=l.xyz-eye;
    float t=dot(d,dir);
    if(t<.2)continue;
    float miss=length(d-dir*t);
    float behind=t<dist+.5?1.:.15;
    c+=farLightColor[i].rgb*behind*(.0009*exp(-miss*miss/(.006*t*t+.04))+.00012*exp(-miss*.9))/(1.+t*.04);
  }
  return c;
}
vec3 blurLevel(vec2 st,float mip){
  vec2 d=exp2(mip)*pixel*.47;
  return (textureLod(frame,st+d,mip).rgb+textureLod(frame,st-d,mip).rgb+
          textureLod(frame,st+d*vec2(-1,1),mip).rgb+textureLod(frame,st-d*vec2(-1,1),mip).rgb)*.25;
}
vec3 film(vec3 x){
  return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);
}
// Where the view ray meets a seam (an upright card turned toward the eye, half-size
// size), how strongly, and which way the picture behind it bends.
vec3 seamAt(vec4 s,vec2 size,vec3 dir,float depth){
  if(s.w<=0.)return vec3(0.);
  vec3 toward=vec3(eye.x-s.x,0.,eye.z-s.z);
  float l=length(toward);
  if(l<.3)return vec3(0.);
  vec3 n=toward/l,side=vec3(n.z,0.,-n.x);
  float den=dot(dir,n);
  if(abs(den)<1e-4)return vec3(0.);
  float t=dot(s.xyz-eye,n)/den;
  if(t<.05||t>depth)return vec3(0.);
  vec3 h=eye+dir*t-s.xyz;
  vec2 q=vec2(dot(h,side)/size.x,h.y/size.y);
  float mask=(1.-smoothstep(.55,1.,abs(q.x)))*(1.-smoothstep(.8,1.,abs(q.y)));
  if(mask<=0.)return vec3(0.);
  float wave=sin(q.y*23.+clock*2.3)*.6+sin(q.y*57.-clock*3.7+q.x*2.)*.4;
  // The bend pulls inward toward the middle line, and ripples along it.
  return vec3(mask*s.w,(wave*.6-q.x*.8)*mask*s.w/max(t,1.),q.y);
}
void main(){
  vec2 ndc=uv*2.-1.;
  float seed=fract(hash(gl_FragCoord.xy)+vp[0][0]*1627.+vp[2][1]*421.);
  float z=zAt(uv);
  vec3 p=rays*vec3(ndc,1.)*z;
  vec3 dir=normalize(p);
  vec3 sa=seamAt(seamA,vec2(.09,1.3),dir,length(p)),sb=seamAt(seamB,vec2(.55,.05),dir,length(p));
  vec2 st=uv+vec2(sa.y*.02+sb.y*.008,sb.y*.002);
  vec3 c=textureLod(frame,st,0.).rgb*ambientShadow(p,z,seed);
  // The far side's air past the doorway, or all round when the viewer stands there.
  bool farAway=(throughDoor(eye+p)?1-side:side)==1;
  // Inside the seam the mist curls inward rather than drifting with the wind.
  float curl=fb(vec2(sa.z*3.-clock*.4,clock*.15)+dir.xz*9.);
  c=mix(c,mistColor(dir)*.55,.07*sa.x*curl);
  c+=vec3(.5,.9,.85)*.012*sb.x*curl;
  if(farAway)c+=farAir(dir,length(p));
  else c+=airLight(dir,length(p),seed);
  float smokeDistance=(-3.568-eye.z)/min(dir.z,-.001);
  vec2 chimney=eye.xy+dir.xy*smokeDistance-vec2(2.595,7.52);
  if(side==0&&smokeDistance<length(p)&&chimney.y>0.&&chimney.y<5.){
    float t=chimney.y;
    chimney.x-=.237*t*t;
    vec2 q=vec2(chimney.x,t-clock*.58);
    float curl=fb(q*1.97+vec2(21.,.2*clock))-.5;
    float flow=exp(-pow(abs(chimney.x+curl*t)/(.169+.318*t),2.));
    float haze=flow*(1.-smoothstep(.21,3.788,t))*smoothstep(.0,.24,t);
    c=mix(c,vec3(.248,.342,.354),haze*fb(q*3.61+curl)*.403);
  }
  vec3 a=blurLevel(uv,2.41),b=blurLevel(uv,4.36),d=blurLevel(uv,6.12);
  c+=.144*max(vec3(0.),a-.165)+.27*max(vec3(0.),b-.128)+.35*max(vec3(0.),d-.096);
  vec4 lampClip=vp*vec4(bulb,1.);
  vec2 center=.5+.5*lampClip.xy/lampClip.w;
  float vis=smoothstep(lampClip.w-.36,lampClip.w-.18,zAt(center));
  float falloff=length((uv-center)*vec2(pixel.y/pixel.x,1.));
  if(side==0&&lampClip.w>0.)c+=vec3(1.,.361,.086)*fire*.28*exp(-falloff*33.)*vis;
  c*=1.022-(.28+.06*dread*(.5+.5*sin(clock*.9)))*dot(ndc,ndc);
  c=film(max(c-.0032,vec3(0.))*.926);
  c=mix(vec3(dot(c,vec3(.22,.643,.137))),c,.826);
  c=pow(max(c,vec3(0.)),vec3(.45455));
  vec4 clip=previous*vec4(eye+p,1.);
  vec2 lastUV=clip.xy/clip.w*.5+.5;
  vec4 prior=texture(history,settle<0.?uv:lastUV);
  float err=abs(clip.w*depthScale-prior.a);
  float rate=(1.-smoothstep(.00053,.0021,err))*settle;
  // Limit ghost trails on fine ironwork and bright edges during a turn.
  float motion=smoothstep(.003,.054,length(lastUV-uv));
  rate*=1.-.68*motion*smoothstep(.08,.38,length(prior.rgb-c));
  if(any(greaterThan(abs(lastUV-.5),vec2(.5)))||clip.w<0.)rate=0.;
  if(settle<0.)rate=-settle;
  frag=vec4(mix(c,prior.rgb,rate),min(z*depthScale,1.));
}`;
const displayFS=`#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D resolved;
uniform float scar;
out vec4 color;
void main(){
  vec2 dx=1./vec2(textureSize(resolved,0));
  vec3 c=texture(resolved,uv).rgb;
  vec3 avg=(texture(resolved,uv+vec2(dx.x,0)).rgb+texture(resolved,uv-vec2(dx.x,0)).rgb
      +texture(resolved,uv+vec2(0,dx.y)).rgb+texture(resolved,uv-vec2(0,dx.y)).rgb)*.25;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  c+=clamp(.286*(c-avg),-.032,.032)+grain*.022;
  // A single red exposure after temporal resolve, so it leaves no history.
  // Let warm pools and texture edges bleed through the silver rather than
  // tinting the frame flat red.
  if(scar>0.){
    float l=dot(c,vec3(.26,.63,.11));
    float field=l*.54+(c.r-c.b)*.68+.21*(1.-uv.y)+length(c-avg)*.58;
    float stain=smoothstep(.39,.57,field+.12*grain);
    vec3 silver=vec3(pow(max(l,0.),1.23)*.65);
    vec3 blood=vec3(.36+1.18*l,0.,.014)*(.88+.24*grain);
    c=mix(c,mix(silver,blood,stain),scar);
  }
  color=vec4(c,1.);
}`;
