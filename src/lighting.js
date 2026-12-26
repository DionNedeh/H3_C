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
  if(region==0 && mat==39){
    // Curtains stir in the draught from the window frames, most at the hem.
    float hang=st.y*st.y;
    P+=normalize(Nw)*hang*(.011*sin(1.3*clock+st.x*7.+P.x*1.3+P.z)+.005*sin(3.1*clock+st.x*17.));
  }
  gl_Position=vp*vec4(P,1.);
}`;
// Lean vertex shaders for static/instanced far-side geometry (uModel is identity, no wind).
// Both compute gl_Position with the exact same expression so prepass and shading agree.
const farMeshVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 st;
layout(location=3) in vec4 paint;
layout(location=4) in vec4 row0;
layout(location=5) in vec4 row1;
layout(location=6) in vec4 row2;
uniform mat4 vp;
out vec3 P,Nw,C;
out vec2 uv;
flat out int mat;
invariant gl_Position;
void main(){
  mat=int(paint.w+.1);
  vec4 local=vec4(position,1.);
  P=vec3(dot(row0,local),dot(row1,local),dot(row2,local));
  Nw=vec3(dot(row0.xyz,normal),dot(row1.xyz,normal),dot(row2.xyz,normal));
  C=paint.rgb;uv=st;
  gl_Position=vp*vec4(P,1.);
}`;
const farPreVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=4) in vec4 row0;
layout(location=5) in vec4 row1;
layout(location=6) in vec4 row2;
uniform mat4 vp;
invariant gl_Position;
void main(){
  vec4 local=vec4(position,1.);
  vec3 P=vec3(dot(row0,local),dot(row1,local),dot(row2,local));
  gl_Position=vp*vec4(P,1.);
}`;
const farPreClipVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=2) in vec2 st;
layout(location=3) in vec4 paint;
layout(location=4) in vec4 row0;
layout(location=5) in vec4 row1;
layout(location=6) in vec4 row2;
uniform mat4 vp;
out vec3 P;
out vec2 uv;
flat out int mat;
invariant gl_Position;
void main(){
  mat=int(paint.w+.1);
  vec4 local=vec4(position,1.);
  P=vec3(dot(row0,local),dot(row1,local),dot(row2,local));
  uv=st;
  gl_Position=vp*vec4(P,1.);
}`;
// How far meshVS may move a vertex of the front's still streams, put in r as [x, y, z]: the
// wind's sway in the plants and the draught in the curtains, at their largest. data holds
// the stream's floats and i is where the vertex starts. Culling widens its boxes by this.
function swayReach(data,i,r){
  const m=floor(data[i+11]+.1),t=abs(data[i+7]);
  r[0]=r[1]=r[2]=0;
  if(m>=13&&m<=17){const f=(m==13?.035:m==16?.072:.046)*1.34*t+1e-3;r[0]=f;r[2]=.36*f}
  else if(m===CURTAIN)r[0]=r[1]=r[2]=.0161*t*t+1e-3;
}

const varyBase=`
precision highp float;
precision highp sampler2DArray;
precision highp sampler2DShadow;
in vec3 P,Nw,C;
in vec2 uv;
flat in int mat;
`;
const vary=varyBase+`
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
// The runner, table and stool sit above boards that reach y=.802995.
// End the woodbox before the swinging curtain, sill and middle stud.
const farBareBoxes=[
  [[-1.07,.804,-3.64],[.37,2.14,-2.66]],
  [[-1.82,.804,-3.97],[1.02,.814,-2.34]],
  [[.32,.804,-3.76],[.93,1.31,-3.14]],
  [[-3.171,2.118,-4.07],[-2.99,3.53,-3.63]],
  [[-3.171,.88,-2.301],[-2.9,2.4,-1.975]],
  [[2.53,.8,-2.87],[3.155,1.52,-2.38]]
];
// Portal and empty-room discard logic, kept separate from mist/noise so prepass shaders stay minimal.
const portalGLSL=`
uniform vec3 eye;
uniform int reflected,region,side;
uniform float portalOpen,farBare;
const vec3 bareLo[${farBareBoxes.length}]=vec3[](${farBareBoxes.map(b=>v3(b[0])).join(',')});
const vec3 bareHi[${farBareBoxes.length}]=vec3[](${farBareBoxes.map(b=>v3(b[1])).join(',')});
bool throughDoor(vec3 p){
  if(portalOpen<.5)return false;
  float a=eye.z+5.69,b=p.z+5.69;
  if(a*b>=0.)return false;
  vec3 h=mix(eye,p,a/(a-b));
  return h.x>-2.84&&h.x<-1.76&&h.y>.8&&h.y<2.96;
}
bool farEmptied(vec3 p){
  for(int i=0;i<${farBareBoxes.length};i++)if(all(greaterThan(p,bareLo[i]))&&all(lessThan(p,bareHi[i])))return true;
  return false;
}
void enter(vec3 p){
  int place=throughDoor(p)?1-side:side;
  if(place!=region)discard;
  if(farBare>.5&&region==0&&farEmptied(p))discard;
}
`;
const air=portalGLSL+`
uniform vec3 moon,bulb,farMoon;
uniform vec3 orchardFlame,gateFlame;
uniform float clock,fire;
// Moving drops and puddle impacts slow with the falling rain during a hush.
uniform float rainClock;
// The cabin's single room, from the inside face of the walls up under the roof.
bool indoors(vec3 p){return p.z<-.04&&p.z>-5.57&&abs(p.x)<3.28&&p.y<7.18-abs(p.x)*.866;}
vec3 mistColor(vec3 d){
  float l=pow(max(0.,dot(d,moon)),6.);
  return mix(vec3(.069,.144,.182),vec3(.285,.442,.512),l);
}
vec3 mist(vec3 radiance,vec3 p,vec3 d,float dist){
  float s=max(0.,dist-5.);
  float depth=s*(.00147+.0325*smoothstep(9.,32.,dist));
  float sheet=fb1(p.xz*.143+vec2(-clock*.032,0.)+p.y*.112);
  float lowMist=exp(-max(0.,p.y)*.54)*(.028+.22*smoothstep(.23,.79,sheet));
  depth+=smoothstep(10.,24.,dist)*lowMist*2.67;
  depth*=1.12-.63*smoothstep(3.,28.,p.y);
  depth*=.75+.55*sheet;
  if(indoors(p))depth*=.015;
  return mix(mistColor(d),radiance,exp(-depth));
}
// The far side's air: dry, cold and clear near by, closing to a pale haze far off and
// pooling in the hollows. Its moon hangs low in the south-east.
vec3 farMistColor(vec3 d){
  float l=pow(max(0.,dot(d,farMoon)),5.);
  return mix(vec3(.036,.046,.07),vec3(.19,.22,.28),l)+vec3(.012,.015,.02)*(1.-abs(d.y));
}
vec3 farMist(vec3 radiance,vec3 p,vec3 d,float dist){
  float depth=dist*.00375+smoothstep(80.,330.,dist)*1.06;
  // Long, broken layers of valley mist, anchored in world space so they
  // stay continuous over water, buildings and the terrain below them.
  vec2 wind=vec2(-clock*.003,clock*.001);
  float roll=fb1(p.xz*.026+wind+vec2(3.1,7.7));
  float low=exp(-max(0.,p.y+2.4-2.6*roll)*.32)*smoothstep(6.,52.,dist);
  float band=fb1(vec2(dot(p.xz,vec2(.041,.021)),p.y*.38)+wind*3.+roll);
  depth+=low*(.18+.68*roll+.42*smoothstep(.29,.78,band));
  return mix(farMistColor(d),radiance,exp(-depth));
}
`;
// Pure opaque depth prepass: no discard, no varyings, enables hardware double-speed Z-only + Hi-Z.
const prepassPureFS=`#version 300 es
void main(){}`;
// Alpha-cutout depth prepass (no portal/mirror clip active).
const prepassAlphaFS=`#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec2 uv;
flat in int mat;
uniform sampler2DArray leaves;
void main(){
  if(mat>=13&&mat<=16){
    if(texture(leaves,vec3(uv,float(mat-13))).w<(mat==13?.222:.35))discard;
  }
}`;
// Lean single-plane mirror depth prepasses (for only the few chunks straddling the mirror plane).
const prepassMirrorYFS=`#version 300 es
precision highp float;
in vec3 P;
uniform float mirrorLevel;
void main(){
  if(P.y<mirrorLevel+.002)discard;
}`;
const prepassMirrorZFS=`#version 300 es
precision highp float;
in vec3 P;
void main(){
  if(P.z<-5.53)discard;
}`;
// Full clip depth prepass (when portalOpen, reflected cutout, or farBare is active).
const prepassClipFS=`#version 300 es
precision highp float;
precision highp sampler2DArray;
in vec3 P;
in vec2 uv;
flat in int mat;
uniform sampler2DArray leaves;
uniform float mirrorLevel;
`+portalGLSL+`
void main(){
  enter(P);
  if(reflected==1&&P.y<mirrorLevel+.002)discard;
  if(reflected==2&&P.z<-5.53)discard;
  if(mat>=13&&mat<=16){
    if(texture(leaves,vec3(uv,float(mat-13))).w<(mat==13?.222:.35))discard;
  }
}`;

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
// The far side's sky: stars behind a veil of ice cloud and a low silver moon.
vec3 farSky(vec3 v){
  float h=max(.0,v.y);
  vec3 c=mix(vec3(.05,.066,.098),vec3(.008,.013,.026),smoothstep(-.02,.6,h));
  // Fit whole cells around each band of latitude. This keeps the
  // stars round overhead and closes the seam behind the gallery.
  float latitude=asin(clamp(v.y,-1.,1.))*180.;
  float columns=max(1.,round(1131.*cos((floor(latitude)+.5)/180.)));
  vec2 g=vec2((atan(v.x,-v.z)*.15915494+.5)*columns,latitude);
  vec2 cell=floor(g),f=fract(g)-.5;
  // Integrate the small stars over the pixel footprint, so a slow pan
  // does not switch subpixel pinpoints on and off.
  float spread=clamp(81.*max(length(dFdx(v)),length(dFdy(v))),.025,.38);
  if(hash(cell)>.988){
    // A shifted copy of the same hash nearly repeats on every
    // selected cell. Sample the independent noise channels instead.
    vec4 seed=nt(cell);
    float radius=.053+.031*seed.b;
    float gap=length(f-(seed.rg-.5)*.58);
    float star=(1.-smoothstep(0.,radius+spread,gap))*min(1.,.012/(radius*radius+spread*spread));
    // On small screens a halo can reach the next cell. Fade its
    // outer edge so it never cuts off abruptly during a pan.
    star*=1.-smoothstep(.43,.5,max(abs(f.x),abs(f.y)));
    vec3 tint=mix(vec3(.68,.79,1.),vec3(1.,.87,.72),smoothstep(.59,.93,seed.a));
    c+=tint*star*(.56+2.65*pow(seed.b,4.))*smoothstep(.02,.25,h);
  }
  // Perspective compresses the wisps at the horizon. Use the direction
  // instead of longitude so there is no seam behind the viewer.
  vec2 high=v.xz/(.19+h);
  vec2 cirrus=mat2(.73,.68,-.68,.73)*high*vec2(1.7,5.8)+vec2(.004*clock,0.);
  float curl=fb1(high*1.7);
  float veil=smoothstep(.34,.82,fb(cirrus+curl*1.65)*.74+curl*.26);
  float sheen=smoothstep(.04,.42,h)*(1.-smoothstep(.56,.92,h));
  c+=vec3(.024,.086,.093)*curl*curl*sheen*smoothstep(-.45,.5,-v.z);
  float m=dot(v,farMoon),dist=acos(clamp(m,-1.,1.));
  vec3 silver=mix(vec3(.051,.064,.092),vec3(.24,.29,.36),pow(max(m,0.),7.));
  // A wind-sheared edge to the veil, lit from behind. Reuse the cloud
  // field for a faint spectral halo where ice crystals catch the moon.
  float litEdge=veil*(1.-veil);
  float inner=abs(dist-.381);
  float halo=(1.-smoothstep(.001,.035,inner))*(.18+.82*veil);
  vec3 ring=mix(vec3(.089,.04,.028),vec3(.02,.056,.09),smoothstep(.36,.395,dist));
  c+=ring*halo*sheen;
  c+=silver*litEdge*.47*smoothstep(.35,.94,m);
  c*=1.-veil*.21;
  c=mix(c,silver,veil*.46);
  c+=vec3(.2,.23,.29)*(.25*exp(-dist*2.6)+.6*exp(-dist*10.)+1.1*exp(-dist*30.));
  vec3 q=normalize(cross(farMoon,vec3(0.,1.,0.))),w=cross(q,farMoon);
  vec2 disc=vec2(dot(v,q),dot(v,w))/.042;
  float edge=clamp(fwidth(length(disc)),.012,.12);
  float face=m>0.?1.-smoothstep(1.-edge,1.+edge,length(disc)):0.;
  if(face>0.){
    // Foreshorten the markings toward the limb. The broad dark plains
    // should still read when the smaller craters merge into the haze.
    float depth=sqrt(max(0.,1.-dot(disc,disc)));
    vec2 rock=disc*(1.29-.29*depth);
    float maria=fb(rock*2.3+4.)*.64+fb(rock*7.)*.36;
    float plain=1.-smoothstep(.34,.49,maria);
    // Oblique silver light on shallow impacts around the rim. Keep the
    // centre clear for the slow change after the second exposure.
    vec2 pits=rock*5.4;
    vec4 cellNoise=nt(floor(pits)+36.);
    vec2 bowl=fract(pits)-.5+(cellNoise.rg-.5)*.45;
    float rim=length(bowl)-.032-.168*cellNoise.b;
    float relief=(1.-smoothstep(0.,.07,abs(rim)))*(.32+bowl.y)-.24*(1.-smoothstep(-.1,.0,rim));
    // A fan of pale ejecta around one large southern impact.
    vec2 offset=(disc-vec2(-.34,-.52))*vec2(1.,1.18);
    float range=length(offset);
    float streaks=fb1(offset/max(.02,range)*9.);
    float ejecta=smoothstep(.58,.78,streaks)*(1.-smoothstep(.07,.62,range));
    float scar=1.-smoothstep(.004,.009+edge,abs(range-.055));
    float lunar=.57+.72*maria-.33*plain+.12*scar+.135*ejecta;
    lunar+=relief*smoothstep(.25,.87,cellNoise.a)*(1.-smoothstep(.02,.06,edge));
    c=mix(c,vec3(1.2,1.28,1.36)*lunar*(.72+.28*depth),face);
    // A slow change in the moon after the second exposure. Visible in the Mere too.
    if(eclipse>0.){
      float r2=length(disc),a=atan(disc.y,disc.x);
      float rays2=.5+.5*sin(67.*a+sin(21.*a)*3.8+9.*r2)*(1.-smoothstep(.015,.068,edge));
      vec3 iris=vec3(.092,.314,.39)*(.39+.74*rays2+.52*maria);
      iris+=vec3(.22,.055,.09)*smoothstep(.46,.63,r2);
      iris*=smoothstep(.34,.375,r2+.033*sin(a*25.));
      iris+=vec3(.52,.66,.72)*(1.-smoothstep(.034,.09,length(disc-vec2(-.234,.29))));
      c=mix(c,iris,eclipse*(1.-smoothstep(.62,.71,r2)));
    }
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
  float cloud=fb(q*1.96+fb1(q*2.73)*.89)*.67+fb1(q*5.08)*.239+fb1(q*17.543)*.091;
  float veil=smoothstep(.306,.76,cloud);
  vec3 c=mix(vec3(.132,.243,.346),vec3(.018,.052,.106),smoothstep(-.01,.675,h));
  float edge=veil*(1.-veil);
  c+=edge*vec3(.143,.217,.276)*smoothstep(.62,.96,dot(moon,v));
  c+=vec3(.39,.57,.691)*(.27*exp(-dist*3.594)+.868*exp(-dist*13.91)+1.45*exp(-dist*43.));
  if(dist<.028){
    vec3 moonlight=vec3(1.82,2.193,2.36)*(1.-smoothstep(.0255,.027,dist))*(.08+fb(v.xy*133.)*1.265);
    c=c*(1.18-veil*.92)+moonlight*(1.-.94*veil);
  }else{
    c*=1.18-veil*.92;
  }
  // Carry the silver mist up into the canopy. Gaps between the distant
  // branches stay close in value to the haze that silhouettes them.
  c=mix(mistColor(v),c,smoothstep(.024,.475,h));
  color=vec4(c,1.);
}`;

// Rotated 4-tap Vogel-disk hardware PCF using Interleaved Gradient Noise:
// 20% fewer shadow fetches than a 5-tap cross, with smoother penumbrae and no dot-grid banding.
const shadowHelper=`
float visibility(highp sampler2DShadow map,mat4 m,vec3 p,float bias,float spread){
  vec4 q=m*vec4(p,1.);
  vec3 a=q.xyz/q.w*.5+.5;
  if(q.w<0.||max(abs(a.x-.5),abs(a.y-.5))>.499||a.z>1.)return 1.;
  a.z-=bias;
  float ang=ign(gl_FragCoord.xy)*6.2831853;
  float cs=cos(ang)*spread,sn=sin(ang)*spread;
  mat2 rot=mat2(cs,sn,-sn,cs);
  float s=texture(map,a+vec3(rot*vec2(.35,.22),0.));
  s+=texture(map,a+vec3(rot*vec2(-.68,.41),0.));
  s+=texture(map,a+vec3(rot*vec2(-.27,-.86),0.));
  s+=texture(map,a+vec3(rot*vec2(.89,-.47),0.));
  return s*.25;
}
`;
const shadows=`
uniform highp sampler2DShadow lunarShadow,porchShadow;
uniform mat4 lightVP,porchVP;
`+shadowHelper;
// Shared analytical bump-mapping helpers:
// bumpGrad maps pre-baked Sobel relief derivatives through the triangle cotangent frame
// (eliminating 2x2 screen-space pixel blocking), while bump() remains for procedural surfaces.
const bumpGLSL=`
vec3 bump(vec3 n,float h){
  vec3 dx=dFdx(P),dy=dFdy(P);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float det=dot(dx,a);
  vec3 grad=dFdx(h)*a+dFdy(h)*b;
  return normalize(n-grad*sign(det)/max(1e-7,abs(det)));
}
vec3 bumpGrad(vec3 n,vec2 st,vec4 data,float strength){
  vec3 dx=dFdx(P),dy=dFdy(P);
  vec2 dstx=dFdx(st),dsty=dFdy(st);
  vec2 dh=(data.ga-.5)*(409.6*strength);
  float span=max(dot(dstx,dstx),dot(dsty,dsty));
  dh*=1./(1.+span*64.);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float det=dot(dx,a);
  vec3 grad=(dot(dh,dstx)*a+dot(dh,dsty)*b)*sign(det)/max(1e-7,abs(det));
  float gl2=dot(grad,grad);
  if(gl2>6.25)grad*=2.5*inversesqrt(gl2);
  return normalize(n-grad);
}
// Sawn timber, local coordinates in metres from the centre of growth.
// Fade the annual lines together at grazing angles or long distances.
vec3 endWood(vec2 st,vec3 base){
  vec4 cut=texture(relief,vec3(st*2.,0.));
  float r=length(st*vec2(1.,1.08));
  float phase=r*470.+cut.r*1.85+cut.b*8.;
  float detail=1.-smoothstep(.006,.016,fwidth(r));
  float ring=smoothstep(.27,.98,cos(phase));
  vec2 t=st/max(r,.001);
  float split=abs(t.x-.377*t.y+.085*(cut.r-.53));
  float check=smoothstep(.015,.065,r)*(1.-smoothstep(.004,.048,split));
  float rays=smoothstep(.71,.89,cut.b+.11*t.y);
  return base*(.77+.55*cut.r+detail*(.075-.31*ring-.375*check+.134*rays));
}
// Patchy tarnish dulls the highlight as well as the pigment. Use world
// scale on ironwork so small turned parts don't carry metre-wide rust.
void metalFinish(inout vec3 base,inout float gloss,inout float spec,inout vec3 tint){
  float patina=fb(uv*11.);
  base*=.51+patina;
  if(mat==11){
    float oxide=smoothstep(.53,.78,patina);
    float seam=smoothstep(.41,.54,patina)*(1.-oxide);
    base=mix(base,vec3(.036,.105,.082),oxide*.84);
    base*=1.+seam*.16;
    gloss=mix(124.,27.,oxide);spec=2.4*(1.-.79*oxide);
    tint=mix(vec3(1.14,.88,.48),vec3(1.),oxide);
  }else if(mat==4){
    float scale=fb1((P.xy+P.z*vec2(.49,.84))*8.);
    float rust=smoothstep(.58,.78,scale*.67+patina*.33);
    base=mix(base,vec3(.107,.032,.013)*(.56+.65*patina),rust*.69);
    gloss=mix(94.,14.,rust);spec=1.08-.97*rust;
  }else{
    // Fine clouding on pressed glass, interrupted by clear patches.
    float cloud=smoothstep(.46,.7,patina);
    base=mix(base,vec3(.089,.112,.119),.46*cloud);
    // Panes that lie open to the weather carry silt and algae, in blotches a hand wide.
    float silt=smoothstep(.3,.62,fb(P.xz*2.9+P.y*1.7))*smoothstep(.2,.8,abs(normalize(Nw).y));
    base=mix(base,vec3(.031,.041,.026)*(.5+patina),.88*silt);
    gloss=mix(133.,49.,max(cloud,silt));spec=(1.25-.77*cloud)*(1.-.7*silt);
  }
}
`;
// The room's own lights. The table lamp casts shadows from a six-face depth atlas, three
// tiles across and two down. The hearth shines only through the mouth of its firebox.
const roomGLSL=`
uniform highp sampler2DShadow roomShadow;
uniform vec3 barCenter;
const vec3 barHalf=${v3(mul(barSize,.5))};
uniform float hearth,lampDim,coldPulse;
const vec3 tableLamp=${v3(tableLamp)},hearthPos=${v3(hearthPos)},coldSeam=${v3(coldSeam)},loftLamp=${v3(loftLamp)};
// The cold windows leave a broad, soft reflection on curved fittings.
// Measure the miss of the reflected ray in metres at each pane.
float paneShine(vec3 ray,vec3 toPane){
  float d=max(0.,dot(ray,toPane));
  float miss2=dot(toPane,toPane)-d*d;
  return (1.-smoothstep(.06,1.18,miss2))/(1.+.095*d*d);
}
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
  vec2 tile=vec2(mod(face,3.),floor(face/3.));
  float ang=ign(gl_FragCoord.xy)*6.2831853;
  float cs=cos(ang)*(1.4/512.),sn=sin(ang)*(1.4/512.);
  mat2 rot=mat2(cs,sn,-sn,cs);
  vec2 o0=rot*vec2(.35,.22),o1=rot*vec2(-.68,.41),o2=rot*vec2(-.27,-.86),o3=rot*vec2(.89,-.47);
  float sum=texture(roomShadow,vec3((tile+clamp(s+o0,1./512.,1.-1./512.))/vec2(3.,2.),depth));
  sum+=texture(roomShadow,vec3((tile+clamp(s+o1,1./512.,1.-1./512.))/vec2(3.,2.),depth));
  sum+=texture(roomShadow,vec3((tile+clamp(s+o2,1./512.,1.-1./512.))/vec2(3.,2.),depth));
  sum+=texture(roomShadow,vec3((tile+clamp(s+o3,1./512.,1.-1./512.))/vec2(3.,2.),depth));
  // Behind the moving bar, project the lamp ray onto its midplane. Include
  // the thickness seen edge-on and soften the edge to match the atlas.
  if(p.z<barCenter.z-barHalf.z){
    vec2 slope=r.xy/r.z;
    vec2 miss=abs(tableLamp.xy+slope*(barCenter.z-tableLamp.z)-barCenter.xy)
              -barHalf.xy-abs(slope)*barHalf.z;
    sum*=smoothstep(-.017,.017,max(miss.x,miss.y));
  }
  return sum*.25;
}
// Firelight leaves only through the opening on the room side, x = 2.25.
float hearthMouth(vec3 p){
  if(p.x>2.24)return step(abs(p.z+3.565),.385)*step(p.y,1.62)*step(p.x,2.95);
  vec3 d=p-hearthPos;
  float t=(2.25-hearthPos.x)/d.x;
  vec2 q=hearthPos.yz+d.yz*t;
  return (1.-smoothstep(-.04,.04,abs(q.y-1.24)-.38))*(1.-smoothstep(-.06,.06,abs(q.x+3.565)-.385));
}
`;

// Specialized front-side shading shader (region 0 only). When cutout is false, contains
// zero discard statements so the GPU keeps full hardware Early-Z with the depth prepass.
function buildFrontSceneFS(cutout){
  return `#version 300 es
`+(cutout?vary:varyBase)+noiseGLSL+air+shadows+`
uniform sampler2DArray relief;
`+bumpGLSL+roomGLSL+`
uniform sampler2D mirrorMap,props;
uniform int mirrorMode;
uniform vec2 pixel;
out vec4 color;
vec3 poolLight(vec3 p,vec3 n,vec3 v,vec3 src,vec3 energy,float gloss,float spec,vec3 specTint){
  vec3 l=src-p;
  float r2=dot(l,l);
  float invR=inversesqrt(max(r2,1e-6));
  l*=invR;
  float ndl=max(dot(l,n),0.);
  vec3 glint=ndl>0.?specTint*(pow(max(dot(n,normalize(l+v)),0.),gloss)*spec):vec3(0.);
  return energy*(ndl+glint)/(r2+.33);
}
vec3 roomLight(vec3 p,vec3 n,vec3 v,float gloss,float spec,vec3 specTint,bool twoSided){
  vec3 flame=vec3(1.,.42,.13);
  vec3 c=vec3(0.);
  float tlDot=dot(tableLamp-p,n);
  if(tlDot>0.||twoSided){
    vec3 lE=flame*fire*3.4*(1.-lampDim)*lampVisibility(p+n*.01);
    if(tlDot>0.)c+=poolLight(p,n,v,tableLamp,lE,gloss,spec,specTint);
    if(twoSided&&tlDot<0.)c+=poolLight(p,-n,v,tableLamp,lE,4.,0.,vec3(1.))*.4;
  }
  float hDot=dot(hearthPos-p,n);
  if(hDot>0.||twoSided){
    float hm=hearthMouth(p);
    if(hm>0.){
      vec3 hE=vec3(1.,.33,.08)*hearth*3.4*hm;
      if(hDot>0.)c+=poolLight(p,n,v,hearthPos,hE,gloss,spec*.6,specTint);
      if(twoSided&&hDot<0.)c+=poolLight(p,-n,v,hearthPos,hE,4.,0.,vec3(1.))*.4;
    }
  }
  float seamDist=distance(p,coldSeam);
  if(seamDist<1.7){
    float seam=1.-smoothstep(.4,1.7,seamDist);
    vec3 sE=vec3(.25,.55,.62)*.16*max(0.,1.+2.2*coldPulse)*seam;
    c+=poolLight(p,n,v,coldSeam,sE,gloss,spec,specTint);
    if(twoSided)c+=poolLight(p,-n,v,coldSeam,sE,4.,0.,vec3(1.))*.4;
  }
  if(p.y>3.58&&p.z>-2.02){
    vec3 loE=flame*fire*.55;
    c+=poolLight(p,n,v,loftLamp,loE,gloss,spec,specTint);
    if(twoSided)c+=poolLight(p,-n,v,loftLamp,loE,4.,0.,vec3(1.))*.4;
  }
  return c;
}
void main(){
  `+(cutout?`if(portalOpen>.5)enter(P);
  `:``)+`vec3 v=eye-P;
  float dist=length(v);v/=max(dist,1e-6);
  vec3 n=normalize(Nw),albedo=C;
  bool vegetation=mat>=12&&mat<=17;
  bool wood=mat==0||mat==10;
  float gloss=44.,spec=.125;
  vec3 specTint=vec3(1.);
  if(mat==5){
    // Flames and lit glass burn white where the eye looks deepest into them and redden
    // toward the edge. Cold light, as under the barred door, is the same from every side.
    float deep=abs(dot(n,v));
    color=vec4(C*fire*(C.r>C.b?mix(vec3(.46,.27,.17),vec3(1.09),deep*sqrt(deep)):vec3(1.)),1.);return;
  }
  if(mat==8){
    vec2 q=P.xz;
    // A fine chop over a longer swell. Lose the small ripples as
    // they approach the width of a pixel at grazing angles.
    vec2 footprint=fwidth(q);
    float detail=1.-smoothstep(.008,.036,max(footprint.x,footprint.y));
    vec2 chop=valueNoise(q*27.+vec2(rainClock*1.852,rainClock*2.)).rg-.5;
    vec2 swell=valueNoise(q*5.-rainClock*.644).ba-.5;
    vec2 ripple=chop*(.047+.102*detail)+swell*.168;
    // Each impact sends out a ring and a smaller echo. The spreading
    // crest wavers in the chop and fades before reaching a cell edge.
    float sparkle=0.;
    for(int i=0;i<2;i++){
      vec2 u=q*(2.7+float(i)*.73)+float(i)*.517;
      vec4 r=nt(floor(u)+float(i)*97.);
      float t=fract(rainClock*(.96+r.w*.35)+r.x);
      vec2 p=fract(u),f=p-.212-.576*r.yz+chop*.023;
      float radial=length(f);
      float x=radial-t*(.291+.073*r.x);
      float wave=sin(x*83.)*exp(-abs(x)*23.);
      float echo=x+.087;
      wave+=.29*sin(echo*93.)*exp(-abs(echo)*32.)*smoothstep(.21,.41,t);
      vec2 edge=min(p,1.-p);
      float amp=detail*smoothstep(.0,.068,min(edge.x,edge.y))*smoothstep(.0,.085,t)*(1.-t);
      ripple+=f/max(radial,.003)*wave*amp*.43;
      sparkle+=max(.0,wave)*amp;
    }
    // Each component stays below .159+2*.43*1.29, inside the padding
    // reserved for the reflection pass even when two rings coincide.
    vec3 wn=normalize(vec3(ripple.x*.22,1.,ripple.y*.22));
    float fresnel=.072+.773*pow(1.-min(abs(dot(v,wn)),1.),4.);
    vec2 reflUV=clamp(gl_FragCoord.xy*pixel+ripple*vec2(.025,.064),pixel,1.-pixel);
    vec3 mirror=mirrorMode==1?texture(mirrorMap,reflUV).rgb:mistColor(reflect(-v,wn))*.7;
    // At the front sill the reflection target changes hands. Let the puddles reach
    // their fallback mist just before the silvered glass takes over (see inRoom).
    if(mirrorMode==1&&abs(eye.x)<.55&&eye.z<-.07)
      mirror=mix(mistColor(reflect(-v,wn))*.7,mirror,smoothstep(-.31,-.07,eye.z));
    float glint=pow(max(0.,dot(wn,normalize(moon+v))),160.)*.14;
    glint+=.034*sparkle*(1.+swell.x);
    // Tiny hills on the submerged mud stay fixed while the reflection moves.
    vec4 floorData=texture(relief,vec3((q+.022*ripple)*.427,3.));
    vec3 bed=C*(.093+.36*floorData.r)*vec3(1.09,1.,.8);
    color=vec4(mix(bed,mirror,fresnel)+vec3(.5,.78,.95)*glint,1.);
    return;
  }
  if(mat==20){
    vec4 t=texture(props,uv);
    float lost=clamp(t.r*1.7,0.,1.);
    vec3 back=mirrorMode==2&&reflected==0?texture(mirrorMap,gl_FragCoord.xy*pixel).rgb:vec3(0.);
    // Bring back only the reflected scene, leaving the silvering in place throughout.
    back*=smoothstep(.31,.55,-eye.z);
    // Single lampVisibility evaluation for both dull backing and fine silvering scratches.
    vec3 flame=vec3(1.,.42,.13);
    vec3 lE=flame*fire*3.4*(1.-lampDim)*lampVisibility(P+n*.01);
    vec3 hE=vec3(1.,.33,.08)*hearth*3.4*hearthMouth(P);
    vec3 dullLight=poolLight(P,n,v,tableLamp,lE,10.,0.,vec3(1.))+poolLight(P,n,v,hearthPos,hE,10.,0.,vec3(1.));
    vec3 scratchLight=poolLight(P,n,v,tableLamp,lE,60.,.6,vec3(1.))+poolLight(P,n,v,hearthPos,hE,60.,.36,vec3(1.));
    vec3 dull=vec3(.035,.031,.026)*dullLight;
    vec3 c=back*vec3(.66,.62,.55)*(1.-lost)+dull*(.35+lost)+t.g*scratchLight*.03;
    color=vec4(mist(c,P,-v,dist),1.);return;
  }
  if(mat==40||mat==41){
    // A low wine-coloured glint along the turned collar, with a cold
    // edge on the shoulders. The rest stays in silhouette. Opaque here,
    // alpha controls how much of the pane's glow lies over this pixel.
    float contour=1.-abs(dot(n,v));
    float edge=contour*contour*max(.0,dot(n,vec3(-.48,.72,.45)));
    vec3 shade=C*(.31+.33*max(0.,n.y))+vec3(.035,.029,.046)*edge;
    if(mat==41){
      // The two slits are on the cheekbones' own moving surface.
      // Widen the tiny cores only enough to remain stable at a distance.
      vec2 e=vec2(abs(uv.x)-.035,uv.y-1.624);
      float pixelSize=clamp(fwidth(uv.y),.0004,.016);
      e.y-=e.x*.145;
      float r=length(e*vec2(.81,1.18));
      float lid=abs(e.y)+e.x*e.x*19.;
      float opening=1.-smoothstep(.004,.007+pixelSize*.55,lid);
      float coal=exp(-r*83.);
      float spark=1.-smoothstep(.002,.005+pixelSize*.7,r);
      shade+=vec3(1.,.029,.008)*(.67*coal+2.3*opening)+vec3(5.4,1.06,.19)*spark;
    }
    color=vec4(mist(shade,P,-v,dist),.018);return;
  }
  if(mat==23){
    float facing=max(dot(n,v),0.);
    bool within=indoors(P);
    vec3 light=vec3(.184,.297,.391)*(within?.065:1.)+(within?roomLight(P,n,v,6.,.02,vec3(1.),false):vec3(0.));
    color=vec4(mist(C*(.3+.7*facing*facing)*light,P,-v,dist),1.);return;
  }
  `+(cutout?`if(mat>=13&&mat<=16){
    vec2 leaf=plant();
    albedo*=.33+leaf.x*.91;
    albedo*=.5+.58*uv.y;
    if(mat==16)albedo*=.451;
  }else
  `:``)+`if(wood||mat==1||mat==2||mat==3||mat==9){
    float layer=wood?0.:mat==1?1.:mat==3?3.:2.;
    vec2 st=wood?uv*vec2(.251,1.071):mat==1?uv*vec2(.268,.711):mat==3?P.xz*.427:uv*.769;
    vec4 data=texture(relief,vec3(st,layer));
    float strength=wood?.012:mat==1?.047:mat==3?.032:.034;
    if(mat==3){
      vec2 rg=(data.ga-.5)*3.11;
      n=normalize(n-vec3(rg.x,0.,rg.y));
    }else n=bumpGrad(n,st,data,strength);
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
    if(mat==10||mat==9||mat==1||mat==3){
      float moss=smoothstep(.492,.71,wear*.47+data.b*.53);
      if(mat==9)moss*=smoothstep(.06,.893,n.y);
      if(mat==3)moss*=smoothstep(.018,.21,P.y);
      albedo=mix(albedo,albedo.g*vec3(.608,.856,.351),moss);
      if(mat==1||mat==9){
        // Pale crusts on the high points of shaded bark and wet stone.
        float ridge=.48*data.r+.34*data.b+.18*wear;
        float fringe=smoothstep(.64,.68,ridge)*(1.-smoothstep(.68,.71,ridge));
        float crust=smoothstep(.65,.76,ridge)*.61+.32*fringe;
        albedo=mix(albedo,vec3(.181,.209,.131)*(.57+.78*data.r),crust*moss);
      }
    }
    if(mat==3||mat==10||mat==9){gloss=53.;spec=.15+smoothstep(.22,.68,data.b)*.431;}
    if(mat==3){
      // Damp hollows, exposed grit and a ragged wet line around the puddles.
      float basin=P.y+.063*(data.r-.46)+.084*(wear-.5);
      float wet=1.-smoothstep(-.013,.135,basin);
      float silt=smoothstep(.48,.76,data.r+.24*(data.b-.5));
      albedo=mix(albedo,vec3(.17,.123,.079)*(.51+wear),silt*.49);
      spec+=wet*(.64-.37*silt);gloss+=wet*71.;
      albedo*=1.-.35*wet;
    }
    if(wood&&n.y>.9&&P.y>.79&&P.y<.81&&P.z<-.2&&P.z>-1.8&&abs(P.x)<1.3){
      float reach=-.31-P.z+.45*abs(P.x)+.35*(fb1(P.xz*vec2(2.3,3.1))-.5);
      float damp=1.-smoothstep(.25,1.05,reach);
      albedo*=1.-.38*damp;spec+=.24*damp;gloss+=28.*damp;
    }
  }else if(mat==31){
    albedo=endWood(uv,albedo);gloss=20.;spec=.074;
  }else if(mat==36||mat==39){
    vec2 tiles=mat==36?uv*vec2(7.,4.):uv*vec2(3.3,5.);
    vec2 sampleAt=vec2(.003,.503)+.494*fract(tiles);
    float scroll=textureGrad(props,sampleAt,.494*dFdx(tiles),.494*dFdy(tiles)).b;
    float worn=texture(relief,vec3(tiles*.29,0.)).r;
    vec2 edges=min(uv,1.-uv);
    float hem=mat==36?min(edges.x*1.75,edges.y):min(-uv.x*.6,1.-uv.y);
    float braid=1.-smoothstep(.004,.009,min(abs(hem-.023),abs(hem-.062)));
    float brocade=max(braid,scroll*.72)*(.52+.46*worn);
    albedo=mix(albedo*(.68+.71*worn),vec3(.46,.246,.089),brocade);
    albedo+=vec3(.092,.022,.028)*pow(1.-abs(dot(n,v)),3.);
    gloss=18.;spec=.022+.19*brocade;
    specTint=mix(vec3(1.),vec3(1.12,.86,.45),brocade*.6);
    if(dot(n,v)<0.)n=-n;
  }else if(mat==18){
    albedo*=.72+.5*fb(uv*vec2(61.,19.)+P.xz*3.);
    gloss=6.;spec=.012;
    if(dot(n,v)<0.)n=-n;
  }else if(mat==19){
    albedo*=.45+1.1*texture(relief,vec3(uv*.37,1.)).r;
    gloss=14.;spec=.04;
  }else if(mat==21){
    vec3 paper=texture(props,uv).rgb;
    if(uv.x>.5&&distance(uv,vec2(.75,.25))>.228)paper=vec3(.31,.19,.112);
    albedo*=paper*paper*1.05;
    gloss=9.;spec=.03;
  }else if(mat==37){
    vec3 jewel=texture(props,uv).rgb;
    albedo=jewel*jewel;
    gloss=94.;spec=.54;
  }else if(mat==38){
    float rim=1.-abs(dot(n,v));
    albedo*=.39+rim*rim*1.62;
    gloss=148.;spec=3.1;
    specTint=vec3(1.18,.44,.48);
  }else if(mat==4||mat==11||mat==7){
    metalFinish(albedo,gloss,spec,specTint);
  }
  bool inR=indoors(P);
  float front=smoothstep(-.21,.2,P.z);
  float sideM=smoothstep(3.44,3.85,abs(P.x));
  float overhang=(1.-smoothstep(1.3,2.43,P.z))*(1.-sideM)*(1.-smoothstep(3.15,3.48,P.y));
  float ao=1.-.7*overhang;
  if(mat==3){
    ao*=.42+.58*smoothstep(0.,1.76,length(max(vec2(0.),vec2(abs(P.x)-3.56,P.z-2.263))));
  }
  if(vegetation)ao=mix(ao,1.,.25);
  float diffuseSky=.526+.431*n.y;
  vec3 ambient=vec3(.184,.297,.391)*diffuseSky*ao*(inR?.065:1.);
  float ndl=dot(n,moon);
  float lunar=(!vegetation&&ndl<=0.)?0.:(dist>40.?.21:visibility(lunarShadow,lightVP,P+Nw*.013,.00023,.00046));
  float hemi=vegetation?(.238+.617*abs(ndl)):max(ndl,0.);
  vec3 cool=vec3(.854,1.35,1.66)*lunar;
  float edge=pow(1.-max(0.,dot(n,v)),4.);
  vec3 lit=albedo*(ambient+cool*hemi);
  if(mat==37)lit+=.135*albedo;
  if(mat==11||mat==38){
    lit+=vec3(1.,.47,.19)*albedo*(.09+.38*edge)*(.48+.52*n.y);
  }
  if(vegetation){
    float dew=pow(max(0.,dot(n,normalize(vec3(-.5,.75,.63)+v))),14.);
    lit+=vec3(.047,.087,.103)*dew*smoothstep(.1,.87,uv.y)*(.15+.85*lunar);
    lit+=albedo*vec3(.38,.694,.72)*lunar*pow(max(0.,dot(moon,-v)),4.);
  }
  if(lunar>0.){
    float shine=pow(max(0.,dot(n,normalize(moon+v))),gloss);
    lit+=cool*specTint*shine*spec*.51;
  }
  if(!vegetation)lit+=ambient*specTint*spec*max(.0,n.y)*(.025+edge*.15);
  if(wood||mat==1||mat==9||mat==31){
    vec3 fill=normalize(vec3(-.71,.533,.327));
    float sheen=pow(max(0.,dot(n,normalize(fill+v))),38.);
    lit+=ao*vec3(.338,.561,.694)*(.055*sheen+albedo*max(dot(n,fill),0.)*.296)*(.32+.95*fb1(P.xy*1.076+P.z))*(inR?.05:1.);
  }
  vec3 fireColor=vec3(1.,.369,.106)*fire;
  if(dist<42.){
    vec3 warm=vec3(0.);
    // The two little roadside lamps are far enough apart to touch
    // only one pool at a time. No shadow map or light list is needed.
    if(P.z>2.91&&P.y<5.95){
      vec3 lampPos=P.z<11.?orchardFlame:gateFlame;
      vec3 delta=lampPos-P;
      float fall=1.-smoothstep(.16,5.,dot(delta,delta));
      if(fall>0.){
        vec3 flame=vec3(.91,.326,.083)*fire*fall;
        warm+=poolLight(P,n,v,lampPos,flame,gloss,spec,specTint);
      }
    }
    if(P.z>-.22&&P.y<3.89){
      vec3 bl=bulb-P;
      float bd=dot(bl,n);
      bool wantWet=wood&&P.z>1.51&&n.y>.01;
      if(bd>0.||wantWet){
        float lampShadow=visibility(porchShadow,porchVP,P+Nw*.007,.00059,.00095);
        lampShadow=mix(lampShadow,1.,smoothstep(2.27,2.86,P.y));
        lampShadow*=smoothstep(-.22,.038,P.z)*(1.-smoothstep(3.176,3.89,P.y));
        if(bd>0.)warm+=poolLight(P,n,v,bulb,fireColor*(4.47*lampShadow),gloss,spec*3.2,specTint);
        if(wantWet){
          float wet=pow(max(0.,dot(n,normalize(v+normalize(bl)))),29.);
          lit+=fireColor*(.079*wet*lampShadow+.012*max(0.,n.y))*(1.-smoothstep(1.73,3.54,P.y+P.z*.145));
        }
      }
    }
    if(P.z>1.22&&P.z<4.1&&P.y<2.55){
      vec3 source=P.z<2.53?vec3(1.73,1.91,1.84):vec3(1.044,1.28,3.28);
      vec3 delta=vec3(source.x*sign(P.x),source.yz)-P;
      float r2=dot(delta,delta),facing=.4+.85*max(0.,dot(n,delta)/sqrt(r2+1e-4));
      float wick=1.+.12*sin(clock*9.+P.x*3.)+.08*sin(clock*23.+P.z);
      warm+=vec3(1.,.29,.065)*(.092*wick*facing*(1.-smoothstep(.08,.36,r2))/(.018+r2));
    }
    float w=(1.-smoothstep(2.98,3.63,P.y))*front;
    if(w>0.){
      warm+=poolLight(P,n,v,vec3(-2.21,2.,.32),fireColor*1.296*w,gloss,spec*1.71,specTint);
      warm+=poolLight(P,n,v,vec3(2.21,2.,.32),fireColor*.827*w,gloss,spec*1.71,specTint);
    }
    if(sideM>0.)warm+=poolLight(P,n,v,vec3(3.82,2.,-1.887),fireColor*.552*sideM,gloss,spec,specTint);
    if(inR){
      warm+=roomLight(P,n,v,gloss,spec,specTint,mat==18||mat==39);
      // Cool spill from the panes. Attenuate by distance to each window
      // instead of lifting the whole room, leaving the loft in shadow.
      vec3 frontPane=vec3(sign(P.x)*2.19,2.12,-.32)-P;
      vec3 sidePane=vec3(3.25,2.12,-1.88)-P;
      float spill=max(0.,.23+dot(n,frontPane))/(1.+dot(frontPane,frontPane));
      spill+=max(0.,.24+dot(n,sidePane))/(1.+dot(sidePane,sidePane));
      warm+=vec3(.067,.123,.196)*spill*spill;
      if(mat==4||mat==11){
        vec3 ray=reflect(-v,n);
        float panes=paneShine(ray,vec3(-2.19,2.12,-.32)-P)
                   +paneShine(ray,vec3(2.19,2.12,-.32)-P)+paneShine(ray,sidePane);
        lit+=vec3(.018,.032,.054)*panes*specTint*spec;
      }
      // The hearth reflects amber light off the boards below the mantel.
      vec3 bounce=P-vec3(1.68,.82,-3.56);
      warm+=vec3(.24,.079,.029)*hearth*(.65-.35*n.y)/(1.+dot(bounce,bounce));
    }
    lit+=albedo*warm;
    lit+=albedo*(inR?vec3(.045,.022,.009)*(.45+.6*hearth):vec3(.101,.047,.022)*overhang);
  }
  if(mat==19){
    float crack=smoothstep(.5,.78,fb(uv*vec2(7.,2.5)+vec2(0.,clock*.07))+.3*(N(uv*23.+clock*.9)-.5));
    lit+=vec3(2.6,.62,.1)*hearth*crack*(.55+.45*N(P.xz*9.+clock*1.7));
  }
  color=vec4(mist(lit,P,-v,dist),1.);
}`;
}
const frontOpaqueFS=buildFrontSceneFS(false);
const frontCutoutFS=buildFrontSceneFS(true);

// Shared far-side lighting uniforms and helpers (no front cabin/room/puddle uniforms).
const farLightGLSL=shadowHelper+`
uniform highp sampler2DShadow farShadow;
uniform mat4 farShadowVP;
uniform vec4 farLightPos[12],farLightColor[12];
uniform int farLightCount,farRoomCount;
uniform vec3 farRoomLo[4],farRoomHi[4],farRoomPitch[4];
uniform sampler2D farCover;
// Frost and snow under the far sky. thick is 0 for rime and 1 for packed snow.
vec3 snowTone(float thick,vec2 p){
  return mix(vec3(.26,.29,.34),vec3(.4,.44,.5),thick)*(.85+.15*fb1(p*21.));
}
// Once a pixel covers several crystals, blend the rare bright
// samples toward their mean instead of letting them flash on a pan.
float frostGlint(vec3 p,float footprint,float threshold){
  vec3 cell=floor(p*140.);
  float glint=step(threshold,hash(cell.xz+cell.y*7.31));
  return mix(1.-threshold,glint,1./max(1.,footprint*140.*140.));
}
uniform vec4 farBounds;
uniform vec4 farPrints[28],farPrintBox;
bool farIndoors(vec3 p){
  for(int i=0;i<farRoomCount;i++){
    if(all(greaterThan(p,farRoomLo[i]))&&all(lessThan(p,farRoomHi[i]))&&
       p.y+abs(dot(vec3(p.xz,1.),farRoomPitch[i]))<farRoomHi[i].y)return true;
  }
  return false;
}
float farPrinted(vec2 q){
  if(q.x<farPrintBox.x||q.y<farPrintBox.y||q.x>farPrintBox.z||q.y>farPrintBox.w)return 0.;
  float m=0.;
  for(int i=0;i<28;i++){
    vec4 f=farPrints[i];
    vec2 d=q-f.xy;
    if(f.w==0.||dot(d,d)>.06)continue;
    vec2 a=vec2(cos(f.z),sin(f.z));
    vec2 l=vec2(dot(d,vec2(-a.y,a.x))*f.w,dot(d,a));
    float sole=length((l-vec2(.008,.05))/vec2(.052,.1));
    float heel=length((l-vec2(0.,-.105))/vec2(.044,.052));
    float tread=.8+.2*step(.45,fract(l.y*34.));
    m=max(m,(1.-smoothstep(.78,1.,min(sole,heel)))*tread);
  }
  return m;
}
vec3 farLamps(vec3 p,vec3 n,vec3 v,float gloss,float spec,vec3 specTint){
  vec3 c=vec3(0.);
  for(int i=0;i<farLightCount;i++){
    vec4 l=farLightPos[i];
    vec3 d=l.xyz-p;
    float r2=dot(d,d);
    if(r2>l.w*l.w)continue;
    float nd=dot(d,n);
    if(nd<=0.)continue;
    float invR=inversesqrt(max(r2,1e-6));
    float r=r2*invR;
    vec3 ld=d*invR;
    float ndl=nd*invR;
    vec3 glint=specTint*(pow(max(dot(n,normalize(ld+v)),0.),gloss)*spec);
    c+=farLightColor[i].rgb*(ndl+glint)*(1.-smoothstep(.35,1.,r/l.w))/(r2+.4);
  }
  return c;
}
`;

// Dedicated far-side terrain shader: mat==3 only and no discard. One relief fetch on gentle
// ground and two more on steep rock near by; strata, frost and shadow are skipped where they
// cannot show.
const farFieldFS=`#version 300 es
precision highp float;
precision highp sampler2DArray;
precision highp sampler2DShadow;
in vec3 P,Nw;
uniform sampler2DArray relief;
uniform sampler2D groundShade;
`+noiseGLSL+air+farLightGLSL+`
out vec4 color;
void main(){
  vec3 v=eye-P;
  float dist=length(v);v/=max(dist,1e-6);
  vec3 slope=normalize(Nw),n=slope;
  vec3 px=dFdx(P),py=dFdy(P);
  vec4 data=texture(relief,vec3(P.xz*.427,3.));
  vec3 tilt=vec3(data.g-.5,0.,data.a-.5)*3.11;
  // The ground map is laid from above and would smear down a steep face. The walls of the
  // ravine and the crags on the hills take the rock relief from the side instead.
  float cliff=1.-smoothstep(.57,.8,slope.y);
  if(cliff>.001){
    vec3 hewn=vec3(0.);
    vec4 rock=vec4(.5);
    float close_=1.-smoothstep(45.,85.,dist);
    if(close_>0.){
      vec2 w=slope.xz*slope.xz;w*=w;w/=max(w.x+w.y,1e-5);
      vec4 a=textureGrad(relief,vec3(P.zy*.31,2.),px.zy*.31,py.zy*.31);
      vec4 b=textureGrad(relief,vec3(P.xy*.31,2.),px.xy*.31,py.xy*.31);
      hewn=(vec3(0.,a.a-.5,a.g-.5)*w.x+vec3(b.g-.5,b.a-.5,0.)*w.y)*4.6*close_;
      rock=mix(rock,a*w.x+b*w.y,close_);
    }
    tilt=mix(tilt,hewn,cliff);
    data=mix(data,rock,cliff);
  }
  n=normalize(n-tilt);
  float gloss=53.,spec=.15+smoothstep(.22,.68,data.b)*.431;
  vec2 groundUV=(P.xz-farBounds.xy)*farBounds.zw;
  vec4 k=texture(farCover,groundUV);
  float contact=texture(groundShade,groundUV).r*(1.-smoothstep(24.,53.,dist));
  float grain=fb(P.xz*1.7),fine=fb(P.xz*8.3+3.);
  // Wind scours the frost into long tongues around exposed peat and
  // loose shale. Use the existing mipmapped noise so the texture fades
  // into broad drifts at a distance rather than crawling with the camera.
  vec2 along=mat2(.86,.51,-.51,.86)*P.xz;
  float drift=fb1(along*vec2(.27,1.26)+grain*.59);
  float dry=smoothstep(.31,.69,grain*.45+drift*.55);
  vec3 albedo=mix(vec3(.071,.057,.042),vec3(.194,.155,.114),dry)*(.55+.91*fine);
  if(k.g>.001){
    // Pale, windblown ash catches on high grains above the darker soot.
    float flake=smoothstep(.56,.75,.4*fine+.39*data.r+.21*drift);
    vec3 soot=vec3(.054,.048,.046)*(.33+.81*fine+.5*drift);
    albedo=mix(albedo,mix(soot,vec3(.24,.232,.214),flake),k.g);
  }
  float frost=k.r*(1.-.6*k.a)*(1.-.7*k.g);
  // Rime feathers the high grains of the open ground, thin on the trodden ways.
  float rime=smoothstep(.43,.73,.37*fine+.29*data.r+.34*drift);
  frost=max(frost,rime*(.24+.3*k.r)*(1.-.82*k.a)*(1.-k.g));
  float stone=max(k.b,cliff);
  if(stone>.001){
    float steep=1.-smoothstep(.55,.9,slope.y);
    float rockMod=1.;
    if(steep>.001){
      // Tilted beds, each weathered to its own depth. Dark joints part them, and frost
      // lodges on the ledge at the top of every bed.
      float fault=fb1(P.xz*.085);
      vec2 ridge=vec2(P.y*.34+fault*2.2+dot(P.xz,vec2(.11,-.06)),(P.x-P.z)*.079);
      float strata=fb(ridge);
      float crack=smoothstep(.0,.085,abs(strata+fault*.36-.51));
      float bed=ridge.x*(1.7+.25*fault)+1.1*strata,step_=fract(bed);
      float soft=clamp(fwidth(bed)*1.5,.04,.5);
      float joint=smoothstep(0.,.1+soft,step_)*(1.-smoothstep(1.-soft,1.,step_));
      // A joint opens along part of its length only, and closes with distance.
      joint=mix(1.,joint,smoothstep(.4,.62,fb1(vec2((P.x-P.z)*.093,floor(bed)*1.9)))*(1.-.6*smoothstep(50.,170.,dist)));
      float ledge=smoothstep(.62,.9,step_)*smoothstep(.41,.6,fb(vec2((P.x+P.z)*.61,floor(bed)*3.7)));
      rockMod=mix(1.,(.4+.96*strata*strata+.42*data.r)*(.56+.44*crack)*(.5+.5*joint)*(.72+.56*hash(vec2(floor(bed),3.))),steep);
      frost=max(frost,stone*steep*crack*max(.55*ledge*joint,.48*smoothstep(.62,.8,fb(ridge*vec2(2.3,1.55)+grain*.34))));
    }
    albedo=mix(albedo,vec3(.142,.142,.15)*(.7+.6*fine)*rockMod,stone);
  }
  // The woods climb the hills beyond the walks, too far off to need meshes. Each cell of
  // the slope may hold one tree. Look back along the ray, a few cells toward the eye, for
  // one that stands in the way: that keeps every tree upright from wherever it is seen.
  float outer=smoothstep(2.,20.,max(abs(P.x)-128.,max(P.z-24.,-288.-P.z)))*smoothstep(70.,125.,dist);
  if(outer>.001){
    float stand=outer*(1.-.75*stone)*smoothstep(.3,.62,fb1(P.xz*.041+7.)+.27*(1.-smoothstep(4.,46.,P.y)));
    frost=max(frost,outer*(1.-stone)*(.4+.42*drift));
    vec2 toward=normalize(v.xz);
    float climb=v.y/max(length(v.xz),.05),soft=.05+dist*.0011,shade=0.;
    if(stand>.02)for(int i=0;i<5&&shade<.7;i++){
      vec2 cell=floor((P.xz+toward*(float(i)*2.7+.4))/4.2);
      vec4 r=nt(cell+91.);
      if(r.x>stand*.83)continue;
      vec2 to=(cell+.5+(r.yz-.5)*.5)*4.2-P.xz;
      float s=dot(to,toward),side=abs(to.x*toward.y-to.y*toward.x),tall=4.3+6.5*r.w;
      // How far up the tree the ray passes; the ground falls away as the slope does.
      float up=s*climb+dot(slope.xz,to)/max(slope.y,.3);
      if(s<-1.||up<-.3||up>tall)continue;
      float t=up/tall,bough=.55+.45*abs(fract(up*1.13+r.y)*2.-1.);
      float wide=r.y>.42?.12+1.05*(1.-t)*bough*smoothstep(.02,.16,t):.15-.1*t+.34*smoothstep(.72,.98,bough)*smoothstep(.3,.5,t)*(1.-t);
      shade=max(shade,(1.-smoothstep(wide-soft,wide+soft,side))*(.72+.28*r.z));
    }
    albedo=mix(albedo,vec3(.017,.02,.026),shade);
    frost*=1.-.96*shade;
    data.r=mix(data.r,.4,shade);
  }
  float sheen=0.;
  if(k.a>.001){
    float bed=smoothstep(.025,.84,k.a+.31*(grain-.5)+.24*(fine-.5));
    // The exposed aggregate stays rough. Water fills low spots in the
    // compacted trail and softens only their normals under a passing lamp.
    float wet=bed*(1.-smoothstep(.27,.495,.41*grain+.27*drift+.32*data.r));
    albedo=mix(albedo,vec3(.083,.066,.054)*(.39+.75*fine+.49*drift),bed);
    // Pale stones trodden to the surface.
    albedo+=vec3(.066,.068,.074)*smoothstep(.56,.8,data.r)*bed*(1.-wet);
    albedo*=1.-.36*wet;
    n=normalize(mix(n,slope,.72*wet));
    sheen=wet;
    spec+=.19*bed*(1.-dry)+wet*.53;gloss=mix(gloss,36.+107.*wet,bed);
  }
  // Break up the soft path mask with the same aggregate that casts the
  // tiny relief shadows. Snow packs in the hollows between stones first.
  albedo*=.39+1.28*data.r;
  float edge=.52*drift+.31*fine+.17*data.r;
  frost=clamp(frost*(.37+1.45*smoothstep(.31,.72,edge)),0.,1.);
  float pressed=farPrinted(P.xz);
  frost*=1.-pressed;albedo*=1.-.3*pressed;
  if(frost>.001){
    float snow=smoothstep(.55,.95,frost);
    albedo=mix(albedo,snowTone(snow,P.xz),clamp(frost*.6+snow*.4,0.,1.));
    gloss=mix(gloss,77.,frost);spec=mix(spec,.24,frost*.8);
  }
  spec*=(1.-.85*k.g)*(.31+.69*dry);
  bool roomed=farIndoors(P);
  vec3 ambient=vec3(.074,.094,.141)*(.55+.45*n.y)*(roomed?.12:1.);
  // The open half of the sky lies away from the moon. Its light picks out the stones and
  // ruts where the moon itself is hidden.
  float open=clamp(dot(n,vec3(-.62,.65,.43)),0.,1.);
  if(!roomed)ambient+=vec3(.046,.059,.086)*open*open*open;
  float ndl=dot(n,farMoon);
  vec3 lit=albedo*ambient;
  if(ndl>0.){
    float lunar=visibility(farShadow,farShadowVP,P+Nw*.05,.00004,.00014);
    vec3 moonlight=vec3(.5,.58,.76)*lunar;
    lit+=albedo*moonlight*ndl;
    lit+=moonlight*pow(max(0.,dot(n,normalize(farMoon+v))),gloss)*spec*.6;
    if(frost>.05&&dist<16.){
      float glint=frostGlint(P,max(dot(px,px),dot(py,py)),.999);
      lit+=vec3(.75,.85,1.)*glint*frost*lunar*pow(max(0.,dot(reflect(-v,n),farMoon)),2.)*(1.-smoothstep(6.,16.,dist))*1.6;
    }
  }
  // Standing water in the ruts carries the sky.
  if(sheen>.001&&!roomed)lit+=farMistColor(reflect(-v,n))*sheen*(.05+.7*pow(1.-max(dot(n,v),0.),4.));
  lit+=albedo*farLamps(P,n,v,gloss,spec*2.,vec3(1.));
  lit*=1.-.592*contact;
  color=vec4(farMist(lit,P,-v,dist),1.);
}`;

// Dedicated far-side mesh shader (region 1 meshes & kits).
function buildFarMeshFS(cutout){
  return `#version 300 es
`+(cutout?vary:varyBase)+noiseGLSL+air+`
uniform sampler2DArray relief;
`+bumpGLSL+farLightGLSL+`
uniform sampler2D mirrorMap,props;
uniform int mirrorMode;
uniform float mirrorLevel;
uniform vec2 pixel;
uniform vec4 farDark[8],farSignal,farSignalTint;
out vec4 color;
// How much snow lies on a SNOW surface, for its glitter.
float lying=0.;
// The open ground as the terrain shader (farFieldFS) colors it from above, for the thin
// edge of a drift to run out into. fine and drift are the snow's own noise.
vec3 openGround(float fine,float drift){
  vec4 k=texture(farCover,(P.xz-farBounds.xy)*farBounds.zw);
  float grain=fb(P.xz*1.7),rough=texture(relief,vec3(P.xz*.427,3.)).r;
  vec3 c=mix(vec3(.071,.057,.042),vec3(.194,.155,.114),smoothstep(.31,.69,grain*.45+drift*.55))*(.55+.91*fine);
  c=mix(c,vec3(.054,.048,.046)*(.33+.81*fine+.5*drift),k.g);
  c=mix(c,vec3(.142,.142,.15)*(.7+.6*fine),k.b);
  c=mix(c,vec3(.083,.066,.054)*(.39+.75*fine+.49*drift),k.a)*(.39+1.28*rough);
  float frost=max(k.r*(1.-.6*k.a)*(1.-.7*k.g),smoothstep(.43,.73,.37*fine+.29*rough+.34*drift)*(.24+.3*k.r)*(1.-.82*k.a)*(1.-k.g));
  frost=clamp(frost*(.37+1.45*smoothstep(.31,.72,.52*drift+.31*fine+.17*rough)),0.,1.);
  float snow=smoothstep(.55,.95,frost);
  return mix(c,snowTone(snow,P.xz),clamp(frost*.6+snow*.4,0.,1.));
}
vec3 farShade(vec3 albedo,vec3 n,vec3 v,float dist,float gloss,float spec,vec3 specTint,bool vegetation){
  bool roomed=farIndoors(P);
  vec3 px=dFdx(P),py=dFdy(P);
  float frost=0.;
  if(mat==3){
    vec4 k=texture(farCover,(P.xz-farBounds.xy)*farBounds.zw);
    float grain=fb(P.xz*1.7),fine=fb(P.xz*8.3+3.);
    vec3 dead=mix(vec3(.07,.064,.05),vec3(.125,.11,.08),grain)*(.8+.4*fine);
    albedo=dead*(.6+.8*albedo/max(.001,dot(albedo,vec3(.333))));
    if(k.g>.001)albedo=mix(albedo,vec3(.05,.048,.047)*(.65+.7*fine),k.g);
    frost=k.r*(1.-.6*k.a)*(1.-.7*k.g);
    if(k.b>.001){
      float steep=1.-smoothstep(.55,.9,n.y),rockMod=1.;
      if(steep>.001){
        float strata=fb(vec2(P.y*.42+fb1(P.xz*.06)*2.,(P.x-P.z)*.035));
        rockMod=mix(1.,.35+.9*strata*strata,steep);
        frost=max(frost,k.b*steep*smoothstep(.62,.8,fb(vec2(P.y*.9,(P.x+P.z)*.08)+grain*.3))*.55);
      }
      albedo=mix(albedo,vec3(.13,.13,.138)*(.7+.6*fine)*rockMod,k.b);
    }
    if(k.a>.001){
      albedo=mix(albedo,vec3(.036,.031,.027)*(.8+.4*fine),k.a);
      spec+=.1*k.a;gloss=mix(gloss,36.,k.a);
    }
    float pressed=farPrinted(P.xz);
    frost*=1.-pressed;albedo*=1.-.3*pressed;
    spec*=1.-.85*k.g;
  }else if(!roomed&&n.y>.3&&mat!=42){
    frost=smoothstep(.3,.95,n.y)*(.2+.8*fb1(P.xz*3.7+P.y*2.))*(mat==26?.45:mat==28?.2:.75);
  }
  if(mat==42)frost=lying;
  else if(frost>.001){
    float snow=smoothstep(.55,.95,frost);
    albedo=mix(albedo,snowTone(snow,P.xz),clamp(frost*.6+snow*.4,0.,1.));
    gloss=mix(gloss,70.,frost);spec=mix(spec,.3,frost*.7);
  }
  // Blue skylight and a low return off the snow keep the detail in the
  // unlit faces of the tower, station and streets under the moon.
  vec3 ambient=vec3(.069,.087,.132)*(.65+.35*n.y)*(roomed?.18:1.);
  float sky=clamp(dot(n,vec3(-.62,.65,.43)),0.,1.);
  if(!roomed)ambient+=vec3(.037,.047,.069)*sky*sky;
  float ndl=dot(n,farMoon);
  vec3 lit=albedo*ambient;
  if(!roomed&&!vegetation){
    float rim=1.-abs(dot(n,v));
    lit+=vec3(.047,.07,.11)*(.026+spec*.15)*sky*rim*rim;
    // The horizon is brighter than the vault, even on the unlit
    // side of a lantern. Polished metal picks it up on a narrow arc.
    if(mat==4||mat==11){
      float band=1.-smoothstep(.04,.49,abs(reflect(-v,n).y-.11));
      lit+=vec3(.012,.016,.025)*specTint*spec*band*(.24+.76*rim);
    }
  }
  if(vegetation||ndl>0.){
    float lunar=visibility(farShadow,farShadowVP,P+normalize(Nw)*.05,.00004,.00014);
    float hemi=vegetation?(.3+.6*abs(ndl)):ndl;
    vec3 moonlight=vec3(.5,.58,.76)*lunar;
    lit+=albedo*moonlight*hemi;
    if(ndl>0.){
      lit+=moonlight*specTint*pow(max(0.,dot(n,normalize(farMoon+v))),gloss)*spec*.6;
      if(frost>.05&&dist<16.){
        float glint=frostGlint(P,max(dot(px,px),dot(py,py)),.997);
        lit+=vec3(.75,.85,1.)*glint*frost*lunar*pow(max(0.,dot(reflect(-v,n),farMoon)),2.)*(1.-smoothstep(6.,16.,dist))*1.6;
      }
    }
  }
  if(mat==28){
    // Sky on the surface, and a little of the light that has come through at the thin edges.
    float rim=1.-max(dot(n,v),0.),fresnel=.04+.64*pow(rim,5.);
    lit+=farMistColor(reflect(-v,n))*fresnel+vec3(.03,.048,.062)*rim*rim*(roomed?.2:1.);
  }
  lit+=albedo*farLamps(P,n,v,gloss,spec*2.,specTint);
  return lit;
}
void main(){
  `+(cutout?`if(portalOpen>.5)enter(P);
  `:``)+`vec3 v=eye-P;
  float dist=length(v);v/=max(dist,1e-6);
  vec3 n=normalize(Nw),albedo=C;
  bool vegetation=mat>=12&&mat<=17;
  bool wood=mat==0||mat==10;
  float gloss=44.,spec=.125;
  vec3 specTint=vec3(1.);
  if(mat==5){
    float deep=abs(dot(n,v));
    color=vec4(C*fire*mix(vec3(.46,.27,.17),vec3(1.09),deep*sqrt(deep)),1.);return;
  }
  if(mat==27){
    vec3 glow=C;
    for(int i=0;i<8;i++)if(farDark[i].w>0.&&distance(P,farDark[i].xyz)<farDark[i].w){
      color=vec4(farMist(farShade(vec3(.011,.011,.013),n,v,dist,60.,.35,vec3(1.),false),P,-v,dist),1.);return;
    }
    if(farSignal.w>0.&&distance(P,farSignal.xyz)<farSignal.w)glow=farSignalTint.rgb*max(C.r,max(C.g,C.b));
    // Old glass, clouded and a little sooted, dimmer and redder toward the edge of a globe.
    // Close by, the flame behind it is a bright place that moves with the viewer.
    float deep=abs(dot(n,v)),soot=fb1(vec2(P.x+P.z,P.y)*5.3+P.z);
    glow*=(.62+.76*soot)*mix(vec3(.66,.5,.4),vec3(1.08),smoothstep(0.,.8,deep));
    float near=1.-smoothstep(9.,20.,dist);
    if(near>0.)for(int i=0;i<farLightCount;i++){
      vec3 l=farLightPos[i].xyz-P;
      if(dot(l,l)>.3)continue;
      // How far this line of sight passes from the flame, which stands taller than it is wide.
      l-=dot(l,v)*v;l.y*=.55;
      glow*=mix(1.,.5+1.9*exp(-dot(l,l)*330.),near);
      break;
    }
    color=vec4(farMist(glow*(1.25+.08*sin(clock*1.9+P.x*3.1+P.z*1.7)),P,-v,dist),1.);return;
  }
  if(mat==8){
    // Still black water with a calm swell and fine capillary ripples. Far off, a ripple is
    // smaller than a pixel: there the waves stop shifting the mirror row by row, which
    // drew it out into level streaks, and soften it upright instead.
    float foot=max(length(dFdx(P.xz)),length(dFdy(P.xz)));
    float open=1.-smoothstep(.09,.62,foot),close_=1.-smoothstep(.02,.15,foot);
    float shoal=fb1(P.xz*.19+clock*.014);
    vec2 ripple=vec2(0.);
    if(open>0.)ripple=(valueNoise(P.xz*.9+clock*.04).rg-.5)*.0076*open;
    if(close_>0.)ripple+=(valueNoise(P.xz*5.8-vec2(clock*.09,-clock*.06)).rg-.5)*.0021*close_;
    ripple*=.35+1.1*shoal;
    if(close_>0.)ripple+=sin(5.*dot(P.xz,vec2(-1.4,3.4))+.91*clock+shoal*9.)*vec2(-.00035,.0009)*close_;
    vec3 wn=normalize(vec3(ripple.x*15.,1.,ripple.y*15.));
    float fresnel=.03+.8*pow(1.-max(dot(v,wn),0.),5.);
    vec3 mirror;
    // The mirror holds the Mere alone. Water anywhere else sends back the sky.
    if(mirrorMode==3&&abs(P.y-mirrorLevel)<.02){
      vec2 at=clamp(gl_FragCoord.xy*pixel+ripple,pixel,1.-pixel);
      mirror=texture(mirrorMap,at).rgb;
      if(open<.98){
        vec2 smear=vec2(0.,.0075*(1.-open)*(.4+shoal));
        mirror=mirror*.4+texture(mirrorMap,min(at+smear,1.-pixel)).rgb*.3+texture(mirrorMap,max(at-smear,pixel)).rgb*.3;
      }
    }else mirror=farMistColor(reflect(-v,wn))*.8;
    // The mirrored view already holds the air along the whole path, down to the water and up
    // to the eye. Only what the water itself sends back still has to cross that air.
    vec3 own=C*.06+farLamps(P,wn,v,220.,1.2,vec3(1.))*.025;
    float sheen=max(0.,dot(wn,normalize(farMoon+v)));
    float glint=pow(sheen,240.)*.48+pow(sheen,38.)*.05;
    vec3 shimmer=vec3(.58,.66,.84)*glint*smoothstep(2.,26.,dist);
    color=vec4(farMist(own,P,-v,dist)*(1.-fresnel)+mirror*fresnel+shimmer*exp(-dist*.008),1.);return;
  }
  `+(cutout?`if(mat>=13&&mat<=16){
    vec2 leaf=plant();
    albedo*=.33+leaf.x*.91;
    albedo*=.5+.58*uv.y;
    if(mat==16)albedo*=.451;
  }else
  `:``)+`if(wood||mat==1||mat==2||mat==3||mat==9){
    float layer=wood?0.:mat==1?1.:mat==3?3.:2.;
    vec2 st=wood?uv*vec2(.251,1.071):mat==1?uv*vec2(.268,.711):mat==3?P.xz*.427:uv*.769;
    vec4 data=texture(relief,vec3(st,layer));
    float strength=wood?.012:mat==1?.047:mat==3?.032:mat==2?.024:.034;
    if(mat==3){
      vec2 rg=(data.ga-.5)*3.11;
      n=normalize(n-vec3(rg.x,0.,rg.y));
    }else{
      n=bumpGrad(n,st,data,strength);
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
    }
    if(mat==3||mat==10||mat==9){gloss=53.;spec=.15+smoothstep(.22,.68,data.b)*.431;}
  }else if(mat==31){
    albedo=endWood(uv,albedo);gloss=20.;spec=.074;
  }else if(mat==36){
    vec2 tiles=uv*vec2(7.,4.);
    vec2 sampleAt=vec2(.003,.503)+.494*fract(tiles);
    float scroll=textureGrad(props,sampleAt,.494*dFdx(tiles),.494*dFdy(tiles)).b;
    float worn=texture(relief,vec3(tiles*.29,0.)).r;
    vec2 edges=min(uv,1.-uv);
    float hem=min(edges.x*1.75,edges.y);
    float braid=1.-smoothstep(.004,.009,min(abs(hem-.023),abs(hem-.062)));
    float brocade=max(braid,scroll*.72)*(.52+.46*worn);
    albedo=mix(albedo*(.68+.71*worn),vec3(.46,.246,.089),brocade);
    albedo+=vec3(.082,.019,.025)*pow(1.-abs(dot(n,v)),3.);
    gloss=18.;spec=.022+.19*brocade;
    if(dot(n,v)<0.)n=-n;
  }else if(mat==18){
    albedo*=.72+.5*fb(uv*vec2(61.,19.)+P.xz*3.);
    gloss=6.;spec=.012;
    if(dot(n,v)<0.)n=-n;
  }else if(mat==19){
    albedo*=.45+1.1*texture(relief,vec3(uv*.37,1.)).r;
    gloss=14.;spec=.04;
  }else if(mat==21){
    vec3 paper=texture(props,uv).rgb;
    if(uv.x>.5&&distance(uv,vec2(.75,.25))>.228)paper=vec3(.31,.19,.112);
    albedo*=paper*paper*1.05;
    gloss=9.;spec=.03;
  }else if(mat==37){
    vec3 jewel=texture(props,uv).rgb;
    albedo=jewel*jewel;
    gloss=94.;spec=.54;
    color=vec4(farMist(farShade(albedo,n,v,dist,gloss,spec,specTint,false)+.135*albedo,P,-v,dist),1.);return;
  }else if(mat==38){
    float rim=1.-abs(dot(n,v));
    albedo*=.39+rim*rim*1.62;
    gloss=148.;spec=3.1;
    specTint=vec3(1.18,.44,.48);
  }else if(mat==4||mat==11||mat==7){
    metalFinish(albedo,gloss,spec,specTint);
  }else if(mat==35){
    float up=uv.x,ar=uv.y;
    // Uneven paper bark. Offset the rows independently and break the
    // lenticels into tapered dashes with raised, pale lower lips.
    vec2 bark=vec2(ar,up)+.035*P.xz;
    // Reuse the fine wood relief for the grain of the paper, turned
    // across the stem. Its mip levels soften the ridges in the distance.
    vec2 paperUV=bark*vec2(.834,3.12);
    vec4 paper=texture(relief,vec3(paperUV,0.));
    float grain=clamp(paper.r*1.75-.375,0.,1.);
    float wear=fb(bark*vec2(2.2,1.17)+3.);
    float course=up*16.+wear*1.37+.19*grain;
    vec2 lq=vec2(ar*3.86+floor(course)*.617,course),lf=fract(lq)-.5;
    vec4 lc=nt(floor(lq)+13.);
    float cut=lf.y+(lc.w-.5)*.37+lf.x*(lc.y-.5)*.5;
    float taper=lf.x*lf.x*(1.8+3.1*lc.z);
    float gap=abs(cut)*(.9+lc.z)+taper;
    float ink=step(.49,lc.x)*(1.-smoothstep(7.,24.,dist));
    float dash=ink*(1.-smoothstep(.049,.112+.14*lc.y,gap));
    float lip=ink*(1.-smoothstep(.018,.082,abs(cut+.18)+taper));
    float foot=.14+1.17*fb1(P.xz*.37)+.58*(wear-.5)+.17*(grain-.5);
    float skirt=1.-smoothstep(foot-.37,foot+.32,up);
    float fiss=abs(fb(bark*vec2(6.5,1.4))-.5),crack=1.-smoothstep(.012,.078,fiss);
    float peel=smoothstep(.57,.72,grain*.4+wear*.6);
    vec3 white=albedo*(.61+.34*wear+.404*grain+.35*lip);
    white*=mix(vec3(1.),vec3(.78,.54,.4),peel*.83)*(1.-.91*dash);
    vec3 dark=albedo*vec3(.22,.2,.18)*(.43+1.02*grain)*(1.-.72*crack);
    albedo=mix(white,dark,skirt);
    n=bumpGrad(n,paperUV,paper,.0022);
    n=bump(n,(lip-dash)*.0025-skirt*crack*.012+peel*.003);
    gloss=24.;spec=.02+.09*(1.-skirt);
  }else if(mat==26){
    vec2 st=uv*vec2(.251,1.071);
    vec4 data=texture(relief,vec3(st,0.));
    // A narrow crack in the charcoal is a trough in the relief.
    // Let it widen and fade together once it falls below a pixel.
    vec2 grain=uv*vec2(5.,17.);
    float k=abs(fb(grain)-.5);
    float width=.035+min(.16,.45*length(fwidth(grain)));
    float crack=(1.-smoothstep(0.,width,k))*(.035/width);
    n=bumpGrad(n,st,data,.02);
    float scale=fb1(uv*vec2(1.3,4.));
    float ash=smoothstep(.595,.76,.45*scale+.55*data.r);
    vec3 reliefNormal=bump(n,mix(-.004,ash*.002,smoothstep(0.,.035,k)));
    n=normalize(mix(n,reliefNormal,.035/width));
    ash*=1.-crack;
    albedo*=(.55+.9*data.r)*(1.-.7*crack)*(.7+.6*scale);
    albedo+=vec3(.046,.043,.038)*ash;
    gloss=34.;spec=.11*(1.-crack)*(1.-.65*ash);
  }else if(mat==28){
    // Frozen sheets share continuous markings across the ice polygons.
    // White veins on top, cloudy bubbles beneath and long flutes in falls.
    vec2 plane=P.xz+P.y*vec2(.37,.81);
    float flow=fb1(vec2((P.x-P.z*.73)*8.,P.y*.68));
    float grain=fb1(plane*3.3);
    vec2 st=plane*.173+vec2(.12*grain,.08*fb1(plane*.93));
    vec2 cell=fract(st);
    vec2 ice=textureGrad(props,.504+.492*cell,.492*dFdx(st),.492*dFdy(st)).rb;
    vec2 border=min(cell,1.-cell);
    float sheet=smoothstep(.39,.86,abs(n.y));
    ice*=sheet*smoothstep(0.,.065,min(border.x,border.y))*(1.-smoothstep(14.,46.,dist));
    float white=clamp(ice.x*.92+ice.y*.49,0.,1.);
    float ridges=mix(flow,grain,sheet);
    n=bump(n,ridges*.005+ice.x*.0006);
    albedo=mix(albedo*(.72+.47*ridges),vec3(.54,.67,.74),white);
    gloss=mix(190.,48.,white);spec=1.46-.98*white;
  }else if(mat==29){
    float run=fb1(vec2((P.x+P.z)*5.3,P.y*.6));
    float plaster=fb1(P.xy*2.1+P.z*1.3),grit=fb1(uv*9.);
    float k=abs(fb(uv*4.1+P.y)-.5);
    // Cracks run here and there, and break off, where a wall has moved.
    float crack=(1.-smoothstep(.0,.012,k))*smoothstep(.29,.64,plaster)*smoothstep(.5,.62,fb1(uv*.9+P.y*.7+11.))*smoothstep(.36,.5,grit);
    float chip=smoothstep(.66,.77,.5*grit+.26*run+.24*plaster);
    albedo*=(.68+.5*plaster)*(1.-.38*smoothstep(.55,.82,run))*(1.-.45*crack);
    albedo=mix(albedo,albedo*vec3(.61,.49,.38),chip);
    n=bump(n,grit*.004-chip*.006-crack*.002);
    gloss=8.;spec=.02;
  }else if(mat==30){
    float layer=fb(uv*vec2(2.,11.));
    float grit=fb1(uv*17.);
    float seam=smoothstep(.52,.56,layer+.06*(grit-.5));
    n=bump(n,layer*.006+grit*.003+seam*.002);
    albedo*=(.67+.51*layer+.11*seam)*mix(vec3(1.),vec3(.85,.93,1.08),grit);
    gloss=72.;spec=.26;
    float glaze=smoothstep(.17,.68,n.y)*smoothstep(.26,.75,layer);
    albedo*=1.-.23*glaze;spec+=glaze*.46;
  }else if(mat==42){
    // Wind has combed it in long low ripples, the same way as the frost on the ground.
    vec2 along=mat2(.86,.51,-.51,.86)*P.xz;
    float fine=fb(P.xz*8.3+P.y*3.1+3.),drift=fb1(along*vec2(.27,1.26)+fb(P.xz*1.7)*.59);
    float ripple=fb1(along*vec2(1.1,4.3)+P.y*1.7),close_=1.-smoothstep(9.,30.,dist);
    lying=smoothstep(.16,.52,uv.x*1.35+(1.-uv.x)*(.62*fine+.38*drift-.5)*1.1);
    // Where it runs out over a plank or a stone, the grain of that shows through.
    vec3 under=C;
    if(lying<.99)under=uv.y>.5?openGround(fine,drift):C*(.42+1.16*texture(relief,vec3((P.xz+P.y*vec2(.36,.84))*.769,2.)).r)*(.72+.56*fine);
    albedo=mix(under,snowTone(smoothstep(.1,.7,uv.x),P.xz)*(.9+.2*ripple),lying);
    n=bump(n,(ripple*.012+fine*.0035)*lying*close_);
    gloss=77.;spec=.2*lying;
  }
  vec3 lit=farShade(albedo,n,v,dist,gloss,spec,specTint,vegetation);
  color=vec4(farMist(lit,P,-v,dist),1.);
}`;
}
const farOpaqueFS=buildFarMeshFS(false);
const farCutoutFS=buildFarMeshFS(true);

// Window glass, drawn over the finished opaque scene with premultiplied blending. Seen from
// outside it carries the lamplit haze its grime scatters; from inside, the wet night.
const glassFS=`#version 300 es
`+vary+noiseGLSL+air+`
uniform sampler2D props;
// The pane point the figure's breath fogs and the ring it can leave behind.
uniform vec4 breath,ring;
// glimpse (0..1): from inside, the warped panes faintly show what is not out there.
uniform float glimpse;
out vec4 color;
const vec3 paneAt[7]=vec3[](vec3(0.),${windows.slice(1).map(o=>v3(o.p)).join(',')});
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
// Drops pick up a soft line of sky and a pin of lamplight. Fade
// the glint with the drop as the whole lens becomes subpixel.
vec2 lens(vec2 p,float pixel){
  float w=min(pixel,.83);
  float body=(1.-smoothstep(.55-w,1.+w,dot(p,p)))*(1.-smoothstep(.42,1.18,pixel));
  vec2 l=p+vec2(.21,.38);
  float glint=1.-smoothstep(.015,.18+.26*w,dot(l,l));
  float sky=smoothstep(.1,.79,p.y+p.x*.32);
  return vec2(body,body*(sky*.86+glint));
}
void main(){
  enter(P);
  if(region==1){
    // The far side's windows: old grimed panes, lit from within by their vertex color.
    vec3 v=eye-P;
    float dist=length(v);v/=max(dist,1e-6);
    vec3 n=normalize(Nw);
    float grime=fb(P.xy*7.+P.z*3.),alpha=clamp(.24+.5*grime,0.,.86);
    vec3 r=reflect(-v,dot(n,v)>0.?n:-n);
    float fresnel=.04+.5*pow(1.-abs(dot(n,v)),5.);
    // Feathered rime on the old panes, with a clear pool over the light.
    vec2 pane=vec2(P.x+P.z,P.y);
    float frost=fb1(pane*vec2(25.,8.)+grime);
    float fern=smoothstep(.59,.83,grime*.61+frost*.39);
    vec3 glow=C;
    if(mat==6){
      // Resolve the interior as we approach a brightly lit window.
      // Looking out from within, less lamplight reaches the glass.
      float shine=max(0.,C.r-.11)*(1.-smoothstep(1.5,9.,dist));
      glow/=1.+shine*mix(19.,6.,smoothstep(-.08,.14,dot(n,v)));
      // Rime grows inwards from the glazing bars. Bend and shear
      // the fine branches of the fir mask into fans of ice.
      vec2 pos=fract(uv),edge=min(pos,1.-pos);
      float grit=fb1(pane*vec2(95.,61.)+grime);
      float cold=.39*grime+.29*frost+.32*grit;
      float root=min(edge.x,edge.y);
      float rim=1.-smoothstep(.012,.094,root-.32*(cold-.51));
      vec2 spray=vec2(fract(uv.x*1.28+P.y*.86+.10+.15*grime+.024*grit),
                       pos.y*(1.69+.94*frost)+.032);
      vec2 scale=vec2(1.28,2.16);
      float frond=textureGrad(leaves,vec3(spray,0.),dFdx(uv)*scale,dFdy(uv)*scale).a;
      frond*=smoothstep(.0,.17,min(spray.x,1.-spray.x))*(1.-smoothstep(.61,1.,spray.y));
      float rime=min(1.,.36*rim+1.5*frond)*smoothstep(.24,.64,cold)*(1.-smoothstep(5.,18.,dist));
      fern+=rime;
      alpha=mix(alpha,.97,rime*.74);
    }
    vec3 c=farMist(glow*(.69+1.16*grime)/max(alpha,.05)+vec3(.15,.2,.26)*fern,P,-v,dist);
    color=vec4(c*alpha+farMistColor(r)*fresnel*.5,alpha);return;
  }
  if(reflected==2&&P.z<-5.53)discard;
  float id=floor(uv.x*.5+.01);
  vec2 q=vec2(uv.x-2.*id,uv.y);
  vec3 v=eye-P;
  float dist=length(v);v/=max(dist,1e-6);
  vec3 n=normalize(Nw);
  bool outside=dot(n,v)>0.;
  float stain=fb1(q*6.34+id);
  // Keep each pane within the painted patch. Its stronger soot belongs
  // at the sill and mustn't wrap across the middle of the glass.
  vec2 dirt=vec2(.8*mix(q.x,1.-q.x,mod(id,2.))+.2*fract(id*.29),q.y);
  float grime=texture(props,.504+.492*dirt).g*.55+.45*fb(q*vec2(34.,8.)+57.+id);
  vec2 footprint=fwidth(q);
  float pixel=max(footprint.x,footprint.y);
  // Pinpricks of rain clinging to the glass between the moving runs.
  vec2 g=q*vec2(47.,56.);
  vec4 seed=nt(floor(g)+vec2(id*27.,id*9.));
  float radius=.036+.142*seed.b*seed.b;
  vec2 drop=(fract(g)-mix(vec2(.5),seed.rg,1.-3.52*radius))/radius;
  drop.y*=.79+.39*seed.g;
  vec2 beads=lens(drop,pixel*39./radius)*smoothstep(.31,.88,seed.a);
  float wet=0.;
  // Heads enter above the frame and their trails fade below the sill.
  for(int i=0;i<2;i++){
    float cols=26.+float(i)*15.,cx=floor(q.x*cols);
    float r=hash(vec2(cx*1.7+float(i)*31.,id*7.));
    float head=1.34*fract(r*5.3-rainClock*(.038+.119*r))-.306;
    float x=fract(q.x*cols)-.5+.17*sin(q.y*(16.+11.*r)+r*6.);
    float d=q.y-head;
    float trail=smoothstep(-.001,.018,d)*exp(-max(d,0.)*6.)*smoothstep(-.305,-.19,head);
    wet+=(1.-smoothstep(.019,.14,abs(x)))*trail*.59;
    float size=.082+.071*r;
    vec2 h=vec2(x,d*cols*(.93-.36*r))/size;
    h.x*=1.+.31*clamp(h.y,0.,1.);
    beads+=lens(h,pixel*cols*.68/size);
  }
  beads=min(beads,1.);
  wet=min(wet+.63*beads.x,1.)*(.6+.4*stain);
  float alpha=clamp(.14+.4*grime+.22*stain+.18*wet,0.,.8);
  float fresnel=.04+.5*pow(1.-abs(dot(n,v)),5.);
  vec3 r=reflect(-v,outside?n:-n);
  vec3 c;
  if(outside){
    c=C*fire*(.5*grime+.12*wet)/max(alpha,.05)+mistColor(r)*(.12+.25*wet);
  }else{
    vec3 bent=normalize(-v+.035*vec3(fb1(q*vec2(3.,9.)+id)-.5,fb1(q*vec2(9.,3.)-id)-.5,0.));
    c=mistColor(bent)*(.22+.2*grime)+C*fire*.05*grime/max(alpha,.05);
    if(glimpse>0.)c*=1.-.22*glimpse*beyond(id,bent,n)*(.55+.45*stain);
    if(ring.w>0.){
      float d=distance(P,ring.xyz);
      float o=ring.w*((1.-smoothstep(0.,.016,abs(d-.058)))*.8+(1.-smoothstep(0.,.06,d))*.25)*(.7+.3*stain);
      c=mix(c,mistColor(-v)*.6+C*fire*.1,o*.6);
      alpha=min(.97,alpha+.3*o);
    }
  }
  if(breath.w>0.){
    float d=distance(P,breath.xyz);
    float b=breath.w*(.55+.45*sin(clock*1.45))*exp(-d*d/.0049);
    c+=(C*fire*.35+mistColor(-v)*.15)*b;
    alpha=min(.97,alpha+.25*b);
  }
  c*=1.-.43*beads.x;
  c+=(vec3(.089,.146,.172)+C*fire*.179)*beads.y;
  c=mist(c,P,-v,dist);
  color=vec4(c*alpha+mistColor(r)*fresnel*(outside?.6:.15),alpha);
}`;

// The veils: things made of air, drawn after everything opaque with premultiplied alpha.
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
  float dist=length(v);v/=max(dist,1e-6);
  float facing=abs(dot(normalize(Nw),v));
  if(mat==43){
    // Carry the same eddies through successive layers of smoke.
    float t=P.y-C.g;
    vec2 q=vec2(uv.x+.36*uv.y,.25*uv.x+t*1.23-clock*.78);
    vec2 curl=texture(fbmMap,q*vec2(.057,.147)+vec2(.231,.043)).rg-.5;
    vec2 p=uv-curl*(.59+.62*t);
    float density=exp(-dot(p,p)*1.32);
    float body=fb1(q*vec2(1.33,1.96)+curl*1.81);
    float rim=1.-smoothstep(1.14,1.76,length(uv));
    float a=density*rim*smoothstep(.0,.23,t)*(1.-smoothstep(.35,4.03,t));
    a*=C.r*(.057+.251*smoothstep(.31,.71,body))/max(.34,facing);
    vec3 ash=vec3(.173,.213,.238)+vec3(.237,.295,.341)*body;
    color=vec4(ash*a,a);return;
  }
  if(mat==25){
    float y=uv.y,phase=floor(uv.x)*2.1;
    float sway=.13*y*sin(y*6.3-clock*1.7+phase)+.22*y*y*(fb1(vec2(y*2.2-clock*.45,phase))-.5);
    float x=(uv.x-floor(uv.x)-.5-sway)/(.05+.16*y);
    float wisp=exp(-x*x)*smoothstep(0.,.12,y)*(1.-smoothstep(.35,1.,y));
    wisp*=.45+.55*fb1(vec2(x*.7+phase,y*4.-clock*.9));
    float a=clamp(wisp*vapor*.16*smoothstep(.12,.6,facing),0.,1.);
    vec3 c=mist(vec3(.5,.38,.27)*fire*.32+mistColor(-v)*.08,P,-v,dist);
    color=vec4(c*a,a);return;
  }
  if(mat==24){
    float y=(P.y-seamA.y)/1.3,ends=1.-smoothstep(.7,1.,abs(y));
    float curl=fb1(vec2(y*5.-clock*.21,clock*.11+P.x))*.7+fb1(vec2(facing*4.+clock*.3,y*9.))*.3;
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

// ---- Half-resolution depth, contact AO, and volumetric moonbeams with cross-bilateral denoise ----
// Encodes linear depth at half resolution (exact aligned full-res sample) for L2-friendly SSAO.
function buildHalfDepthFS(floatDepth){
  return `#version 300 es
precision highp float;
uniform sampler2D depthMap;
uniform vec3 depthK;
out vec4 outZ;
void main(){
  ivec2 fc=ivec2(gl_FragCoord.xy)*2;
  float d=texelFetch(depthMap,fc,0).r;
  float z=depthK.x/(depthK.y-d*depthK.z);
  `+(floatDepth?`outZ=vec4(z,0.,0.,1.);`:`float v=clamp(z/depthK.y,0.,1.)*255.;float hi=floor(v);outZ=vec4(hi/255.,v-hi,0.,1.);`)+`
}`;
}
function unpackHalfZGLSL(floatDepth){
  return floatDepth?
    `float halfZ(ivec2 c){return texelFetch(halfDepth,clamp(c,ivec2(0),halfMax),0).r;}`:
    `float halfZ(ivec2 c){vec2 e=texelFetch(halfDepth,clamp(c,ivec2(0),halfMax),0).rg;return (e.r*255.+e.g)*(depthK.y/255.);}`;
}
const ssaoHalfGLSL=`
vec3 fromHalf(ivec2 c){
  vec2 q=(vec2(c)*2.+.5)*pixel;
  return rays*vec3(q*2.-1.,1.)*halfZ(c);
}
float ambientShadow(ivec2 fc,vec3 p,float z,float seed){
  vec3 a=fromHalf(fc+ivec2(1,0))-p,b=p-fromHalf(fc-ivec2(1,0));
  vec3 c=fromHalf(fc+ivec2(0,1))-p,d=p-fromHalf(fc-ivec2(0,1));
  vec3 n=normalize(cross(dot(a,a)<dot(b,b)?a:b,dot(c,c)<dot(d,d)?c:d));
  float occ=0.;
  float t=6.2831853*seed;
  vec2 u=vec2(cos(t),sin(t));
  float radius=clamp(.16/(length(rays[1])*z*halfPixel.y),2.5,34.);
  for(int i=0;i<8;i++){
    u=mat2(-.737,.675,-.675,-.737)*u;
    float f=(float(i)+.42)/8.;
    ivec2 sc=fc+ivec2(round(u*(1.+radius*f*f)));
    vec3 dir=fromHalf(sc)-p;
    float r=length(dir);
    occ+=max(0.,dot(n,dir)/max(.0001,r)-.094)*(1.-smoothstep(.17,1.11,r));
  }
  return clamp(1.-occ*.224,.19,1.);
}
`;
// Dedicated lean half-res AO shader for far-side views (no volumetric airLight/lunarShadow overhead).
function buildAoOnlyFS(floatDepth){
  return `#version 300 es
precision highp float;
out vec4 outAV;
uniform mat3 rays;
uniform mat4 vp;
uniform vec2 pixel,halfPixel;
uniform ivec2 halfMax;
uniform vec3 depthK;
uniform sampler2D halfDepth;
`+unpackHalfZGLSL(floatDepth)+`
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`+ssaoHalfGLSL+`
void main(){
  ivec2 fc=ivec2(gl_FragCoord.xy);
  float z=halfZ(fc);
  if(z>36.){outAV=vec4(0.,0.,0.,1.);return;}
  vec2 q=(vec2(fc)*2.+.5)*pixel;
  vec3 p=rays*vec3(q*2.-1.,1.)*z;
  float seed=fract(ign(gl_FragCoord.xy)+vp[0][0]*1627.+vp[2][1]*421.);
  outAV=vec4(0.,0.,0.,ambientShadow(fc,p,z,seed));
}`;
}
// Dedicated lean half-res volumetric shader (writes .rgb via colorMask, zero SSAO registers).
function buildVolOnlyFS(floatDepth){
  return `#version 300 es
precision highp float;
precision highp sampler2DShadow;
out vec4 outAV;
uniform mat3 rays;
uniform mat4 vp,lightVP;
uniform vec2 pixel;
uniform ivec2 halfMax;
uniform vec3 depthK;
uniform float lampDim,roomMist;
uniform sampler2D halfDepth;
uniform highp sampler2DShadow lunarShadow;
`+noiseGLSL+air+unpackHalfZGLSL(floatDepth)+`
// Closed-form 3D depth-occluded volumetric mist integral along view ray around a point light.
float pointFog(vec3 lightPos,vec3 dir,float dist,float core2){
  vec3 l=lightPos-eye;
  float t0=dot(l,dir);
  float h2=max(dot(l,l)-t0*t0,0.)+core2;
  float invH=inversesqrt(h2);
  return invH*(atan((dist-t0)*invH)-atan(-t0*invH));
}
// Tight scatter with the same depth stop as the shafts. Skip the
// integral on any ray which never gets near the lamp.
float driveFog(vec3 src,vec3 dir,float dist){
  vec3 toLamp=src-eye;
  vec3 delta=toLamp-dir*clamp(dot(toLamp,dir),0.,dist);
  float d2=dot(delta,delta);
  if(d2>=1.6)return 0.;
  return pointFog(src,dir,dist,.081)*(1.-smoothstep(.0,1.6,d2));
}
vec3 airLight(vec3 dir,float dist,float seed){
  float len=min(38.,dist),stepLen=len/12.,shafts=0.,density=0.;
  vec3 p=eye+dir*(seed*stepLen),stepP=dir*stepLen;
  vec3 uvw=(lightVP*vec4(p,1.)).xyz*.5+.5;
  vec3 stepUVW=(mat3(lightVP)*stepP)*.5;
  for(int i=0;i<12;i++){
    float l=texture(lunarShadow,uvw);
    float local=1.-smoothstep(13.,19.,distance(p.xz,vec2(0.,-1.)));
    float f=(.12+texture(fbmMap,(p.xz*.19+vec2(-clock*.054,p.y*.07))*.0625).w)*exp(-abs(p.y)*.26);
    float inside=indoors(p)?1.:0.;
    f*=1.-.7*inside;
    shafts+=l*local*(f+.158)*(1.+1.4*inside);
    density+=f*local;
    p+=stepP;uvw+=stepUVW;
  }
  float phase=pow(max(0.,dot(dir,moon)),17.);
  vec3 col=vec3(.458,.817,.97)*(shafts*(.00128+.016*phase)+.00051*density)*stepLen;
  // Blend the sources only on the two sills, keeping the depth
  // stop on each ray as the room comes into view.
  if(roomMist>0.){
    float g=pointFog(${v3(tableLamp)},dir,min(dist,7.),.12);
    col+=vec3(1.,.44,.15)*fire*(1.-lampDim)*g*.0085*roomMist;
  }
  if(roomMist<1.){
    float g=pointFog(bulb,dir,min(dist,24.),.28);
    col+=vec3(1.,.42,.13)*fire*g*.024*(1.-roomMist);
    float drive=driveFog(orchardFlame,dir,dist)+driveFog(gateFlame,dir,dist);
    col+=vec3(1.,.41,.108)*fire*.008*drive*(1.-roomMist);
  }
  return col;
}
void main(){
  ivec2 fc=ivec2(gl_FragCoord.xy);
  float z=halfZ(fc);
  vec2 q=(vec2(fc)*2.+.5)*pixel;
  vec3 p=rays*vec3(q*2.-1.,1.)*z;
  float dist=length(p);
  vec3 dir=p/max(dist,1e-6);
  bool farAway=(throughDoor(eye+p)?1-side:side)==1;
  if(farAway){outAV=vec4(0.);return;}
  float seed=fract(ign(gl_FragCoord.xy)+vp[0][0]*1627.+vp[2][1]*421.);
  outAV=vec4(airLight(dir,dist,seed),1.);
}`;
}
function buildAoVolBlurFS(floatDepth){
  return `#version 300 es
precision highp float;
uniform sampler2D aoVol,halfDepth;
uniform ivec2 halfMax;
uniform vec3 depthK;
out vec4 outAV;
`+unpackHalfZGLSL(floatDepth)+`
void main(){
  ivec2 fc=ivec2(gl_FragCoord.xy);
  float z0=halfZ(fc),invSigma=1./max(.06,z0*.045);
  vec4 acc=texelFetch(aoVol,fc,0);
  float wSum=1.;
  const ivec2 offs[4]=ivec2[](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1));
  for(int i=0;i<4;i++){
    ivec2 c=clamp(fc+offs[i],ivec2(0),halfMax);
    float w=exp(-abs(halfZ(c)-z0)*invSigma)*.75;
    acc+=texelFetch(aoVol,c,0)*w;
    wSum+=w;
  }
  outAV=acc/wSum;
}`;
}

// Sample across the lantern glass so the halo fades as it passes
// behind a porch rail. Project the same small ellipse at each of
// the three screen vertices. All pixels share the result.
const finishVS=`#version 300 es
precision highp float;
uniform sampler2D depthMap;
uniform vec3 depthK;
uniform vec4 lampScreen;
uniform vec2 pixel;
out vec2 uv;
flat out float lampVisibility;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
  lampVisibility=0.;
  if(lampScreen.w<=0.)return;
  vec2 radius=vec2(.072*pixel.x/pixel.y,.12)*lampScreen.w;
  const vec2 points[24]=vec2[](${Array.from({length:24},(_,i)=>{
    const a=i*2.39996323,r=sqrt((i+.5)/24);
    return 'vec2('+(r*cos(a)).toFixed(5)+','+(r*sin(a)).toFixed(5)+')';
  }).join(',')});
  for(int i=0;i<24;i++){
    vec2 q=lampScreen.xy+points[i]*radius;
    float d=textureLod(depthMap,q,0.).r;
    float z=depthK.x/(depthK.y-d*depthK.z);
    lampVisibility+=smoothstep(lampScreen.z-.36,lampScreen.z-.18,z);
  }
  lampVisibility*=1./24.;
}`;
function buildFinishFS(floatDepth){
  return `#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform mat3 rays;
uniform mat4 previous;
uniform float settle;
uniform vec2 pixel;
uniform ivec2 halfMax;
uniform sampler2D frame,depthMap,history,halfDepth,aoVolBlur;
uniform float dread;
uniform vec4 seamA,seamB,lampScreen;
flat in float lampVisibility;
uniform vec3 depthK;
`+noiseGLSL+air+unpackHalfZGLSL(floatDepth)+`
uniform vec4 farAirPos[12],farAirColor[12];
uniform int farAirCount;
float zAt(vec2 q){
  return depthK.x/(depthK.y-texture(depthMap,q).r*depthK.z);
}
// 4-tap depth-aware bilateral upsample of half-res AO and volumetric moonbeams.
vec4 sampleAoVol(float z){
  vec2 h=(gl_FragCoord.xy-.5)*.5;
  ivec2 b=ivec2(floor(h));
  vec2 f=clamp(h-vec2(b),0.,1.);
  float invSigma=1.442695/max(.05,z*.04);
  vec4 acc=vec4(0.);
  float wSum=0.,bestD=1e9;
  vec4 bestV=vec4(0.,0.,0.,1.);
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){
    ivec2 c=clamp(b+ivec2(i,j),ivec2(0),halfMax);
    float dz=abs(halfZ(c)-z);
    vec4 v=texelFetch(aoVolBlur,c,0);
    if(dz<bestD){bestD=dz;bestV=v;}
    float bw=(i==0?1.-f.x:f.x)*(j==0?1.-f.y:f.y);
    float w=bw*exp2(-dz*invSigma);
    acc+=v*w;wSum+=w;
  }
  return wSum>1e-4?acc/wSum:bestV;
}
// The far side's air: clear and still, a glow round the low moon, and a halo round every
// lamp in front of the viewer. farAirPos[i].xyz is precomputed (lightPos - eye).
vec3 farAir(vec3 dir,float dist){
  float len=min(dist,220.);
  vec3 c=vec3(.3,.35,.45)*pow(max(0.,dot(dir,farMoon)),9.)*len*.0005;
  for(int i=0;i<farAirCount;i++){
    vec3 d=farAirPos[i].xyz;
    float t=dot(d,dir);
    if(t<.2)continue;
    vec3 off=d-dir*t;
    float miss2=dot(off,off);
    // Skip expensive exp() calls when far outside the halo cone.
    if(miss2>144.)continue;
    float behind=t<dist+.5?1.:.15;
    float invDen=1./(1.+t*.04);
    float g1=.0009*exp(-miss2/(.006*t*t+.04));
    float g2=miss2<64.?.00012*exp(-sqrt(miss2)*.9):0.;
    c+=farAirColor[i].rgb*behind*(g1+g2)*invDen;
  }
  return c;
}
vec3 blurLevel(vec2 st,float mip){
  vec2 d=exp2(mip)*pixel*.47;
  return (textureLod(frame,st+d,mip).rgb+textureLod(frame,st-d,mip).rgb+
          textureLod(frame,st+d*vec2(-1,1),mip).rgb+textureLod(frame,st-d*vec2(-1,1),mip).rgb)*.25;
}
vec3 softBloom(vec3 x,float t){
  vec3 k=clamp(x-t*.68,vec3(0.),vec3(t*.64));
  return max(x-t,vec3(0.))+k*k/(2.56*t);
}
vec3 film(vec3 x){
  return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);
}
vec3 seamAt(vec4 s,vec2 size,vec3 dir,float depth){
  if(s.w<=0.||(side==1&&portalOpen<.5))return vec3(0.);
  vec3 toward=vec3(eye.x-s.x,0.,eye.z-s.z);
  float l=length(toward);
  if(l<.3)return vec3(0.);
  vec3 n=toward/l,sideV=vec3(n.z,0.,-n.x);
  float den=dot(dir,n);
  if(abs(den)<1e-4)return vec3(0.);
  float t=dot(s.xyz-eye,n)/den;
  if(t<.05||t>depth)return vec3(0.);
  vec3 h=eye+dir*t-s.xyz;
  vec2 q=vec2(dot(h,sideV)/size.x,h.y/size.y);
  float mask=(1.-smoothstep(.55,1.,abs(q.x)))*(1.-smoothstep(.8,1.,abs(q.y)));
  // Both seams belong to the cabin side. From the ruin the
  // ray must pass through the doorway before it reaches the seam.
  if(mask<=0.||(side==1&&!throughDoor(eye+dir*t)))return vec3(0.);
  float wave=sin(q.y*23.+clock*2.3)*.6+sin(q.y*57.-clock*3.7+q.x*2.)*.4;
  return vec3(mask*s.w,(wave*.6-q.x*.8)*mask*s.w/max(t,1.),q.y);
}
void main(){
  vec2 ndc=uv*2.-1.;
  float z=zAt(uv);
  vec3 p=rays*vec3(ndc,1.)*z;
  float dist=length(p);
  vec3 dir=p/max(dist,1e-6);
  vec3 sa=seamAt(seamA,vec2(.09,1.3),dir,dist),sb=seamAt(seamB,vec2(.55,.05),dir,dist);
  vec2 st=uv+vec2(sa.y*.02+sb.y*.008,sb.y*.002);
  bool farAway=(throughDoor(eye+p)?1-side:side)==1;
  vec4 av=(farAway&&z>36.)?vec4(0.,0.,0.,1.):sampleAoVol(z);
  vec3 c=textureLod(frame,st,0.).rgb*av.a;
  if(sa.x>0.||sb.x>0.){
    float curl=fb1(vec2(sa.z*3.-clock*.4,clock*.15)+dir.xz*9.);
    c=mix(c,mistColor(dir)*.55,.07*sa.x*curl);
    c+=vec3(.5,.9,.85)*.012*sb.x*curl;
  }
  if(farAway)c+=farAir(dir,dist);
  else c+=av.rgb;
  vec3 a=blurLevel(uv,2.41),b=blurLevel(uv,4.36),d=blurLevel(uv,6.12);
  c+=.144*softBloom(a,.165)+.27*softBloom(b,.128)+.35*softBloom(d,.096);
  if(lampVisibility>0.){
    vec2 center=lampScreen.xy;
    float falloff=length((uv-center)*vec2(pixel.y/pixel.x,1.));
    if(falloff<.35){
      c+=vec3(1.,.361,.086)*fire*.28*exp(-falloff*33.)*lampVisibility;
    }
  }
  c*=1.035-(.225+.068*dread*(.5+.5*sin(clock*.9)))*dot(ndc,ndc);
  // Let dark materials keep a little reflected colour above the black
  // floor. The threshold is continuous across the portal.
  c=film(max(c-.0021,vec3(0.))*.926);
  c=mix(vec3(dot(c,vec3(.22,.643,.137))),c,.826);
  c=pow(max(c,vec3(0.)),vec3(.45455));
  vec4 clip=previous*vec4(eye+p,1.);
  vec2 lastUV=clip.xy/clip.w*.5+.5;
  vec4 prior=texture(history,settle<0.?uv:lastUV);
  // One logarithmic depth scale on both sides of the door. The history
  // threshold follows distance and accommodates an 8-bit alpha channel.
  float err=abs(log2(1.+max(0.,clip.w))*.1-prior.a);
  float rate=(1.-smoothstep(.0021,.006,err))*settle;
  float motion=smoothstep(.003,.054,length(lastUV-uv));
  rate*=1.-.74*motion*smoothstep(.06,.28,length(prior.rgb-c));
  if(any(greaterThan(abs(lastUV-.5),vec2(.5)))||clip.w<0.)rate=0.;
  if(settle<0.)rate=-settle;
  frag=vec4(mix(c,prior.rgb,rate),log2(1.+z)*.1);
}`;
}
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
