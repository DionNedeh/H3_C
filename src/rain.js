'use strict';
const rainBatch=18200;
// The second half of rainVS follows the eye and drops everything
// inside the fixed shower. Split each remaining strip at the eye,
// so rain behind us on opposite sides needn't force the whole draw.
function rainCount(vp,eye,rainClock){
  // Allow 25 cm for the shader's floating-point wrap. Fall back to
  // the complete shower with large clocks or extreme aspect ratios.
  if(abs(rainClock)>7200||abs(vp[0])+abs(vp[4])+abs(vp[8])>64)return 2*rainBatch;
  const [x,,z]=eye,x0=x-14.75,x1=x+14.75,z0=z-15.25,z1=z+15.25;
  // The bend near the seam is entirely within the fixed shower.
  // Test the head of a streak against rainVS's own clip limit,
  // 1.15 * w + .35, with another .01 of rounding clearance.
  const seen=(u,v,a,b)=>{
    for(let i=0;i<2;i++)for(let s=-1;s<=1;s+=2){
      const X=1.15*vp[3]+s*vp[i],Y=1.15*vp[7]+s*vp[i+4],Z=1.15*vp[11]+s*vp[i+8];
      if(X*(X>0?v:u)+max(0,Y*16.25)+Z*(Z>0?b:a)+1.15*vp[15]+s*vp[i+12]<-.36)return false;
    }
    return true;
  };
  return x0<-13&&(seen(x0,-13,z0,z)||seen(x0,-13,z,z1))||
    x1>=16&&(seen(16,x1,z0,z)||seen(16,x1,z,z1))||
    z0<-13&&(seen(x0,x,z0,-13)||seen(x,x1,z0,-13))||
    z1>=17&&(seen(x0,x,17,z1)||seen(x,x1,17,z1))?2*rainBatch:rainBatch;
}

// One instanced quad for each streak. Slower drops detach from the porch eave.
const rainVS=`#version 300 es
precision highp float;
uniform mat4 vp;
uniform vec2 pixel;
// rainClock is the scene clock less any time the rain has hung still; stormFlow is 1
// except while it holds its breath, when the streaks shorten to beads.
uniform float rainClock,stormFlow;
uniform vec3 eye,bulb,orchardFlame,gateFlame;
// The seam in the side clearing: streaks near it bend away round it.
uniform vec4 seamA;
// portalOpen is 1 while the barred door stands open and the viewer is in the room's side
// of it: no streak falls in what shows through the doorway.
uniform float portalOpen;
out vec2 coord;
out vec3 light;
uint hash(uint x){
  x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;
  return x;
}
float rn(uint i){return float(hash(i))*(1./4294967296.);}
void main(){
  uint i=uint(gl_InstanceID+1)*5u;
  vec3 r=vec3(rn(i),rn(i+1u),rn(i+2u));
  float k=rn(i+3u),b=rn(i+4u);
  float time=rainClock+24.;
  vec3 speed=vec3(1.85+.48*k,-8.-2.*b,.48);
  vec3 p=mod(r*vec3(29.,16.,30.)+time*speed,vec3(29.,16.,30.))-vec3(13.,0.,13.);
  // The second half of the streaks fills a box that follows the viewer, wherever the
  // first, fixed box around the cabin leaves off, so rain falls in every direction.
  if(gl_InstanceID>=${rainBatch}){
    vec3 o=vec3(eye.x-14.5,0.,eye.z-15.);
    p=mod(r*vec3(29.,16.,30.)+time*speed-o,vec3(29.,16.,30.))+o;
    if(p.x>=-13.&&p.x<16.&&p.z>=-13.&&p.z<17.){gl_Position=vec4(2.,2.,2.,1.);return;}
  }
  bool drip=gl_InstanceID<185;
  if(drip){
    float age=fract(r.z+time*(.52+r.x*.47));
    p=vec3(7.86*(floor(r.x*39.)/38.-.5)+.028*b,3.21-5.*age*age,2.372+r.y*.041);
    speed=vec3(.09,-9.81*age,.038);
  }else if(abs(p.x)<3.99&&p.z<2.41&&p.z>-6.39&&p.y<max(3.41,7.43-abs(p.x)*.863)){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  if(seamA.w>0.){
    vec2 off=p.xz-seamA.xz;
    float r=length(off);
    if(r<.9&&abs(p.y-seamA.y)<1.6)p.xz+=off/max(r,.01)*seamA.w*.22*exp(-r*r/.09);
  }
  if(portalOpen>.5){
    float a=eye.z+5.69,b=p.z+5.69;
    if(a>0.&&b<0.){
      vec3 h=mix(eye,p,a/(a-b));
      if(h.x>-2.9&&h.x<-1.7&&h.y>.74&&h.y<3.02){gl_Position=vec4(2.,2.,2.,1.);return;}
    }
  }
  if(p.y<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec4 from=vp*vec4(p,1.);
  float clipLim=from.w*1.15+.35;
  if(from.w<.3||abs(from.x)>clipLim||abs(from.y)>clipLim){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  vec4 to=vp*vec4(p+speed*(.012+.015*k)*max(stormFlow,.15),1.);
  if(to.w<.3){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  float dist=distance(eye,p);
  vec2 start=from.xy/from.w,end=to.xy/to.w;
  vec2 tang=normalize((end-start)/pixel);
  vec2 lateral=vec2(-tang.y,tang.x)*pixel;
  float width=clamp(.0031/(pixel.y*dist),1.12,3.8);
  int vi=gl_VertexID;
  float x=(vi==0||vi==3||vi==5)?-1.:1.;
  float y=(vi==0||vi==1||vi==3)?0.:1.;
  gl_Position=mix(from,to,y);
  gl_Position.xy+=lateral*gl_Position.w*x*width;
  coord=vec2(x,y);
  float intensity=(drip?.48:.24)*(.17+.83*k*k)*smoothstep(.73,3.3,dist)*(1.-smoothstep(9.,26.,dist));
  float glow=1./(.37+pow(distance(p,bulb),2.));
  vec3 delta=p-(p.z<11.?orchardFlame:gateFlame);
  glow+=.21/(.48+dot(delta,delta));
  light=(vec3(.562,.728,.86)+vec3(3.3,1.52,.428)*glow)*intensity;
}`;
const rainFS=`#version 300 es
precision highp float;
uniform sampler2D depthMap;
uniform vec2 pixel;
in vec2 coord;
in vec3 light;
out vec4 color;
void main(){
  float surface=texture(depthMap,gl_FragCoord.xy*pixel).r;
  if(gl_FragCoord.z>surface)discard;
  float falloff=(1.-abs(coord.x))*smoothstep(0.,.37,coord.y)*(1.-smoothstep(.63,1.,coord.y));
  color=vec4(light*falloff,0.);
}`;

// Dust hanging in the still air of the room, lit by the lamp and the hearth.
const dustVS=`#version 300 es
precision highp float;
uniform mat4 vp;
uniform vec2 pixel;
// dustClock is the scene clock less any time the motes have hung still.
uniform float dustClock,fire,hearth,lampDim;
uniform vec3 eye;
out vec2 coord;
out vec3 light;
uint hash(uint x){
  x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;
  return x;
}
float rn(uint i){return float(hash(i))*(1./4294967296.);}
void main(){
  float clock=dustClock;
  uint i=uint(gl_InstanceID+1)*7u+977u;
  vec3 r=vec3(rn(i),rn(i+1u),rn(i+2u));
  float k=rn(i+3u);
  const vec3 room=vec3(6.4,3.05,5.1),corner=vec3(-3.2,.86,-5.45);
  vec3 drift=vec3(.25*sin(clock*.07+r.y*6.28),-clock*.011*(.4+r.z),.2*cos(clock*.05+r.x*6.28));
  drift+=.06*vec3(sin(clock*.31+r.z*9.),.4*sin(clock*.23+r.x*7.),cos(clock*.27+r.y*8.));
  vec3 p=corner+mod(r*room+drift,room);
  float dist=distance(eye,p);
  vec4 c=vp*vec4(p,1.);
  if(c.w<.15||dist>8.){gl_Position=vec4(2.,2.,2.,1.);return;}
  int vi=gl_VertexID;
  float x=(vi==0||vi==3||vi==5)?-1.:1.;
  float y=(vi==0||vi==1||vi==3)?-1.:1.;
  float size=clamp(.0022/(pixel.y*dist),.8,3.2);
  gl_Position=c;
  gl_Position.xy+=vec2(x,y)*pixel*size*c.w;
  coord=vec2(x,y);
  float lamp=1./(.15+pow(distance(p,${v3(tableLamp)}),2.));
  float coals=hearth/(.5+pow(distance(p,${v3(hearthPos)}),2.));
  light=(vec3(1.,.42,.13)*(lamp*fire*.8*(1.-lampDim)+coals*.7)+vec3(.02,.04,.05))*.011*(.25+.75*k*k)*smoothstep(.25,.9,dist);
}`;
const dustFS=`#version 300 es
precision highp float;
uniform sampler2D depthMap;
uniform vec2 pixel;
in vec2 coord;
in vec3 light;
out vec4 color;
void main(){
  float surface=texture(depthMap,gl_FragCoord.xy*pixel).r;
  if(gl_FragCoord.z>surface)discard;
  color=vec4(light*max(0.,1.-dot(coord,coord)),0.);
}`;
