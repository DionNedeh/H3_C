'use strict';
const meshVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 st;
layout(location=3) in vec4 paint;
uniform mat4 vp,uModel;
uniform float clock;
out vec3 P,Nw,C;
out vec2 uv;
flat out int mat;
void main(){
  mat=int(paint.w+.1);
  // uModel places moving parts such as the door; everything else draws with the identity.
  P=(uModel*vec4(position,1.)).xyz;Nw=mat3(uModel)*normal;C=paint.rgb;uv=st;
  if(mat>=13 && mat<=17){
    float f=mat==13?.035:mat==16?.072:.046;
    P.xz+=vec2(1.,.36)*st.y*f*(sin(1.6*clock+P.x*.61+P.z*.27)+.33*sin(clock*3.6+P.z*1.61));
  }
  if(mat==18&&st.x<0.){
    // Curtains stir in the draught from the window frames, most at the hem.
    float hang=st.y*st.y;
    P+=normalize(Nw)*hang*(.011*sin(1.3*clock+st.x*7.+P.x*1.3+P.z)+.005*sin(3.1*clock+st.x*17.));
  }
  gl_Position=vp*vec4(P,1.);
}`;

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
`;
const skyFS=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform mat3 rays;
`+noiseGLSL+air+`
void main(){
  vec3 v=normalize(rays*vec3(uv*2.-1.,1.));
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
vec3 roomLight(vec3 p,vec3 n,vec3 v,float gloss,float spec){
  vec3 flame=vec3(1.,.42,.13);
  vec3 c=poolLight(p,n,v,tableLamp,flame*fire*3.4*(1.-lampDim)*lampVisibility(p+n*.01),gloss,spec);
  c+=poolLight(p,n,v,hearthPos,vec3(1.,.33,.08)*hearth*3.4*hearthMouth(p),gloss,spec*.6);
  float seam=1.-smoothstep(.4,1.7,distance(p,coldSeam));
  c+=poolLight(p,n,v,coldSeam,vec3(.25,.55,.62)*.16*(1.+2.2*coldPulse)*seam,gloss,spec);
  if(p.y>3.58&&p.z>-2.02)c+=poolLight(p,n,v,loftLamp,flame*fire*.55,gloss,spec);
  return c;
}
void main(){
  if(reflected==1&&P.y<.002)discard;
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
    if(mat==10||mat==9||mat==1||mat==3){
      float moss=smoothstep(.492,.71,wear*.47+data.b*.53);
      if(mat==9)moss*=smoothstep(.06,.893,n.y);
      if(mat==3)moss*=smoothstep(.018,.21,P.y);
      albedo=mix(albedo,albedo.g*vec3(.608,.856,.351),moss);
    }
    if(mat==3||mat==10||mat==9){gloss=53.;spec=.15+smoothstep(.22,.68,data.b)*.431;}
    if(mat==3){
      float wet=1.-smoothstep(-.025,.119,P.y);
      spec+=wet*.51;gloss+=wet*61.;
      albedo*=1.-.32*wet;
    }
    if(wood&&n.y>.9&&P.y>.79&&P.y<.81&&P.z<-.2&&P.z>-1.8&&abs(P.x)<1.3){
      // Rain driven in over the sill has left the boards just inside the door darker and damp.
      float reach=-.31-P.z+.45*abs(P.x)+.35*(fb(P.xz*vec2(2.3,3.1))-.5);
      float damp=1.-smoothstep(.25,1.05,reach);
      albedo*=1.-.38*damp;spec+=.22*damp;gloss+=26.*damp;
    }
  } else if(mat==18){
    albedo*=.72+.5*fb(uv*vec2(61.,19.)+P.xz*3.);
    gloss=6.;spec=.012;
    if(dot(n,v)<0.)n=-n;
  } else if(mat==19){
    albedo*=.45+1.1*texture(relief,vec3(uv*.37,1.)).r;
    gloss=14.;spec=.04;
  } else if(mat==21){
    albedo*=texture(props,uv).rgb*1.15;
    gloss=9.;spec=.03;
  } else if(mat==4||mat==11||mat==7){
    gloss=103.;spec=mat==11?2.4:1.119;
    albedo*=.51+fb(uv*11.);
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
float zAt(vec2 q){
  return 7.425/(135.-texture(depthMap,q).r*134.945);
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
  // Inside the seam the mist curls inward rather than drifting with the wind.
  float curl=fb(vec2(sa.z*3.-clock*.4,clock*.15)+dir.xz*9.);
  c=mix(c,mistColor(dir)*.55,.07*sa.x*curl);
  c+=vec3(.5,.9,.85)*.012*sb.x*curl;
  c+=airLight(dir,length(p),seed);
  float smokeDistance=(-3.568-eye.z)/min(dir.z,-.001);
  vec2 chimney=eye.xy+dir.xy*smokeDistance-vec2(2.595,7.52);
  if(smokeDistance<length(p)&&chimney.y>0.&&chimney.y<5.){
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
  if(lampClip.w>0.)c+=vec3(1.,.361,.086)*fire*.28*exp(-falloff*33.)*vis;
  c*=1.022-(.28+.06*dread*(.5+.5*sin(clock*.9)))*dot(ndc,ndc);
  c=film(max(c-.0032,vec3(0.))*.926);
  c=mix(vec3(dot(c,vec3(.22,.643,.137))),c,.826);
  c=pow(max(c,vec3(0.)),vec3(.45455));
  vec4 clip=previous*vec4(eye+p,1.);
  vec2 lastUV=clip.xy/clip.w*.5+.5;
  vec4 prior=texture(history,settle<0.?uv:lastUV);
  float err=abs(clip.w*.0074-prior.a);
  float rate=(1.-smoothstep(.00053,.0021,err))*settle;
  if(any(greaterThan(abs(lastUV-.5),vec2(.5)))||clip.w<0.)rate=0.;
  if(settle<0.)rate=-settle;
  frag=vec4(mix(c,prior.rgb,rate),min(z*.0074,1.));
}`;
const displayFS=`#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D resolved;
out vec4 color;
void main(){
  vec2 dx=1./vec2(textureSize(resolved,0));
  vec3 c=texture(resolved,uv).rgb;
  vec3 avg=(texture(resolved,uv+vec2(dx.x,0)).rgb+texture(resolved,uv-vec2(dx.x,0)).rgb
      +texture(resolved,uv+vec2(0,dx.y)).rgb+texture(resolved,uv-vec2(0,dx.y)).rgb)*.25;
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  color=vec4(c+clamp(.286*(c-avg),-.032,.032)+grain*.022,1.);
}`;
