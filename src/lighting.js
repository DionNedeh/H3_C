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
const sceneFS=`#version 300 es
`+vary+noiseGLSL+air+shadows+`
uniform sampler2DArray relief;
uniform sampler2D mirrorMap;
uniform vec2 pixel;
out vec4 color;
vec3 bump(vec3 n,float h){
  vec3 dx=dFdx(P),dy=dFdy(P);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float det=dot(dx,a);
  vec3 grad=dFdx(h)*a+dFdy(h)*b;
  return normalize(n-grad*sign(det)/max(1e-7,abs(det)));
}
float oval(vec2 q,vec2 r){return length(q/r);}
vec3 behindGlass(){
  float id=floor(uv.x*.5+.01);
  vec2 q=vec2(uv.x-2.*id,uv.y);
  float stain=fb(q*6.34+id);
  float grime=N(q*vec2(140.,29.))*.36+.64*fb(q*vec2(34.,8.)+57.);
  float k=length((q-vec2(.52,.39))*vec2(.91,1.14));
  float transmittance=.136+1.08*exp(-3.41*k*k);
  float gap=abs(q.x-.5+sin(q.y*4.)*.047)-.14-.127*sin(q.y*2.215);
  float pleat=q.x*84.+q.y*1.725+sin(q.x*27.+q.y*5.)*1.36+stain*.913;
  if(id!=3.)transmittance*=mix(1.,.353+.134*sin(pleat)+.079*sin(pleat*2.12),smoothstep(.0,.047,gap));
  if(id==1.){
    // A still figure, barely resolved by the sooty glass.
    vec2 w=q-vec2(.356,.607);
    w.x+=w.y*.121;
    float head=oval(w,vec2(.081,.094))+.09*stain;
    float hair=oval(w+vec2(-.012,.055),vec2(.075,.138));
    float shoulder=oval(w+vec2(.016,.264),vec2(.173,.147));
    float body=oval(w+vec2(.014,.542),vec2(.163,.334));
    float silhouette=smoothstep(.87,1.143,min(min(head,hair),min(shoulder,body))+.084*grime);
    transmittance*=mix(.014,1.,silhouette);
  }
  if(id==3.)transmittance*=.21+.76*step(.51,q.x)*(.78+.22*sin(pleat));
  float dust=clamp(.12+grime*.47+stain*.91,.11,1.29);
  transmittance*=dust*smoothstep(.005,.16,min(1.-q.y,q.y)+.145*stain);
  return C*transmittance*fire+vec3(.015,.024,.031)*grime;
}
// A pane seen from inside the room: the wet night beyond, dimmed by the same grime.
vec3 nightPane(vec3 d){
  float id=floor(uv.x*.5+.01);
  vec2 q=vec2(uv.x-2.*id,uv.y);
  float stain=fb(q*6.34+id);
  float grime=N(q*vec2(140.,29.))*.36+.64*fb(q*vec2(34.,8.)+57.);
  return mistColor(d)*(.32+.25*stain)*(1.-.55*grime)+vec3(.012,.016,.018)*grime;
}
vec3 poolLight(vec3 p,vec3 n,vec3 v,vec3 src,vec3 energy,float gloss,float spec){
  vec3 l=src-p;
  float r2=dot(l,l);
  l=normalize(l);
  float ndl=max(dot(l,n),0.);
  float glint=pow(max(dot(n,normalize(l+v)),0.),gloss)*spec;
  return energy*(ndl+glint)/(r2+.33);
}
void main(){
  if(reflected==1&&P.y<.002)discard;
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
  if(mat==6){
    color=vec4(mist(dot(n,v)<0.?nightPane(-v):behindGlass(),P,-v,dist),1.);return;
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
    vec3 mirror=texture(mirrorMap,reflUV).rgb;
    color=vec4(mix(C*.24,mirror,fresnel),1.);
    return;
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
    lit+=ao*vec3(.338,.561,.694)*(.055*sheen+albedo*max(dot(n,fill),0.)*.296)*(.32+.95*fb(P.xy*1.076+P.z));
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
    // A low ember glow keeps the room readable until the hearth and lamp arrive.
    if(indoors(P))warm+=poolLight(P,n,v,vec3(-.62,1.98,-2.95),fireColor*.42,gloss,spec);
    lit+=albedo*warm;
    if(wood&&P.z>1.51&&n.y>.01){
      float wet=pow(max(0.,dot(n,normalize(v+normalize(bulb-P)))),29.);
      lit+=fireColor*(.079*wet*lampShadow+.012*max(0.,n.y))*(1.-smoothstep(1.73,3.54,P.y+P.z*.145));
    }
    lit+=albedo*vec3(.101,.047,.022)*overhang;
  }
  color=vec4(mist(lit,P,-v,dist),1.);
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
    shafts+=l*local*(f+.158);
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
void main(){
  vec2 ndc=uv*2.-1.;
  float seed=fract(hash(gl_FragCoord.xy)+vp[0][0]*1627.+vp[2][1]*421.);
  float z=zAt(uv);
  vec3 p=rays*vec3(ndc,1.)*z;
  vec3 dir=normalize(p);
  vec3 c=textureLod(frame,uv,0.).rgb*ambientShadow(p,z,seed);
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
  c*=1.022-.28*dot(ndc,ndc);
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
