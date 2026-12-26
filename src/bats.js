'use strict';
// The same animal hangs from its feet, drops, unfolds and banks into a turn.
// The flight path is evaluated per bat, the articulated wings per vertex.
const roosts=[];
function roost(x,y,z,yaw,place,alert,size=1){
  roosts.push({x,y,z,yaw,place,alert,size,start:-1});
}
for(const [x,alert] of [[-2.68,0],[-2.44,0],[-.63,1],[.66,0],[1.98,1],[2.26,0],[2.57,0]])
  roost(x,3.08,1.846,x*.42,'porch',alert,1.09+.14*cos(x*13));
for(const [x,alert] of [[-1.36,0],[-.97,1],[.87,0],[1.09,0],[1.43,1]])
  roost(x,3.39,-1.95,2.5+x*.42,'loft',alert,.95+.12*sin(x*13));
for(const x of [-2.55,-2.29,-2.04,.34,1.82])roost(x,3.95,-4.5,x,'loft',0);
function wakeBats(x,z,side,clock){
  for(const b of roosts){
    if(!b.alert||b.start>=0||side!==Number(b.place==='far'))continue;
    if(b.place==='loft'&&z>-.7)continue;
    if(hypot(b.x-x,b.z-z)<(b.place==='far'?3.6:1.78)){
      b.start=clock;play('flutter',[b.x,b.y,b.z],.55);
    }
  }
}
function batMesh(){
  const fur=tint(0x413037),wing=tint(0x2f1d28),rib=tint(0x5f4448);
  const lining=tint(0x76424d),face=tint(0x473136),tip=tint(0x281d21);
  lump([0,0,0],[.05,.045,.103],fur,CLOTH,8,5,.025);
  lump([0,.006,.085],[.046,.042,.048],fur,CLOTH,8,5,.024);
  lump([0,-.009,.124],[.023,.017,.017],face,CLOTH,6,3,.019);
  const patch=(a,b,c,color)=>{
    const n=norm(cross(sub(b,a),sub(c,a)));
    for(const p of [a,b,c])V(p,n[1]<0?mul(n,-1):n,0,0,color,CLOTH);
  };
  for(const s of [-1,1]){
    const pt=(x,y,z)=>[x*s,y,z];
    // Cupped ears. Their inner cartilage shares the outer rim, with a
    // small hollow left visible when the animal is hanging head down.
    const ear=[pt(.014,.032,.104),pt(.022,.064,.109),pt(.043,.086,.092),
      pt(.05,.051,.088),pt(.044,.021,.097)];
    const hollow=pt(.034,.046,.089),back=pt(.032,.049,.078);
    for(let i=0;i<ear.length;i++){
      const a=ear[i],b=ear[(i+1)%ear.length];
      patch(a,b,hollow,i===2?face:lining);
      patch(b,a,back,fur);
    }
    tube(pt(.024,.036,.096),pt(.031,.059,.102),.006,.001,face,CLOTH,4);
    tube(pt(.006,-.007,.133),pt(.012,-.004,.142),.006,.004,tip,CLOTH,4,true);
    lump(pt(.021,.017,.124),[.005,.005,.006],[.29,.036,.011],GLOW,5,3,0);
    const ankle=pt(.038,.005,-.145),hip=pt(.018,-.01,-.047);
    tube(hip,ankle,.009,.004,rib,CLOTH,4);
    const hook=pt(.033,.013,-.155);
    tube(ankle,hook,.004,.003,face,CLOTH,4);
    tube(hook,pt(.034,.02,-.148),.003,0,tip,CLOTH,4);
    patch(ankle,hip,pt(0,-.012,-.121),wing);
    patch(pt(0,-.012,-.121),hip,pt(0,-.01,-.061),wing);

    const root=pt(.024,.009,.054),elbow=pt(.089,.01,.032);
    const wrist=pt(.157,.03,.105),thumb=pt(.169,.034,.136);
    const fingers=[
      [pt(.073,-.004,-.041),ankle],
      [pt(.137,.009,.021),pt(.145,-.007,-.113)],
      [pt(.211,.013,.042),pt(.263,-.002,-.082)],
      [pt(.302,.008,.08),pt(.407,.002,.009)]
    ];
    tube(root,elbow,.01,.007,rib,CLOTH,4);
    tube(elbow,wrist,.007,.005,rib,CLOTH,4);
    tube(wrist,thumb,.005,.003,rib,CLOTH,4);
    tube(thumb,pt(.163,.033,.145),.003,0,tip,CLOTH,4);
    // The leading edge runs across the knuckles. The three scallops
    // behind it are individual membranes bowed between finger bones.
    patch(root,elbow,wrist,fur);
    patch(root,hip,fingers[0][0],wing);
    patch(hip,ankle,fingers[0][0],wing);
    patch(root,fingers[0][0],elbow,wing);
    patch(elbow,fingers[0][0],wrist,wing);
    for(let i=0;i<fingers.length;i++){
      const [knuckle,end]=fingers[i];
      tube(wrist,knuckle,i===3?.006:.004,.003,rib,CLOTH,3);
      // Finish on the membrane tip itself. A flat triangular end cap
      // projects a different distance on each side of the body.
      tube(knuckle,end,.003,0,rib,CLOTH,3);
      if(!i)continue;
      const [prev,heel]=fingers[i-1];
      const hollow=at(lerp(heel,end,.5),Z,.045);
      const mid=at(lerp(prev,knuckle,.5),Y,-.015);
      const color=mul(wing,.92+.12*i);
      patch(wrist,prev,mid,color);
      patch(wrist,mid,knuckle,color);
      patch(prev,heel,mid,mul(color,.84));
      patch(heel,hollow,mid,color);
      patch(mid,hollow,end,color);
      patch(mid,end,knuckle,mul(color,1.13));
    }
  }
}
const batVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=3) in vec4 paint;
layout(location=4) in vec4 nest;
layout(location=5) in vec4 motion;
uniform mat4 vp;
out vec3 P,C;
flat out highp int home;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  vec3 v=pos;
  float open=motion.y;
  if(abs(v.x)>.052){
    float radius=abs(v.x),s=sign(v.x);
    // Fold from the wrist towards the feet. Keep the knuckles apart
    // so they make raised pleats along the closed wing.
    float fold=smoothstep(.065,.16,radius);
    float pleat=.011*(1.-smoothstep(.01,.086,abs(radius-.208)));
    vec3 folded=vec3(s*(.046-.082*radius+pleat),.031+v.z*.31+v.y*.46,.157-radius*.695);
    folded.x+=s*.009*(1.-fold);
    float beat=motion.z-.85*radius;
    float hinge=.04;
    vec2 flap=turn((.64+.34*fold)*sin(beat))*vec2(radius-hinge,v.y);
    v.xy=vec2(s*(flap.x+hinge),flap.y);
    v.z+=.22*(radius-hinge)*cos(beat);
    v=mix(folded,v,open);
  }
  v.xy=turn(motion.w)*v.xy;
  v.yz=turn((1.-open)*1.570796)*v.yz;
  v.xz=turn(-motion.x)*v.xz;
  // The sign carries the side the bat belongs to. Keep one instance
  // stream for the whole flock, even through the open doorway.
  home=nest.w<0.?1:0;
  P=nest.xyz+v*abs(nest.w);
  float rim=max(0.,normal.z)*smoothstep(.045,.115,pos.z);
  float sheen=.13*rim+.21*abs(normal.y);
  C=paint.w==5.?paint.rgb:paint.rgb*(.42+sheen+.18*normal.y+abs(pos.x)*.62);
  gl_Position=vp*vec4(P,1.);
}`;
const batFS=`#version 300 es
precision highp float;
in vec3 P,C;
flat in highp int home;
uniform vec3 bulb;
`+portalGLSL+`
out vec4 color;
void main(){
  if((throughDoor(P)?1-side:side)!=home)discard;
  float d=distance(P,eye);
  vec3 f=home==0?vec3(.067,.129,.16):vec3(.05,.064,.084);
  vec3 light=vec3(.27,.31,.44);
  if(home==0)light+=vec3(1.,.45,.19)*1.6/(.51+dot(P-bulb,P-bulb));
  color=vec4(mix(C*light,f,smoothstep(9.,35.,d)*.87),1.);
}`;
function batFlock(gl,program){
  const use=program(batVS,batFS),mesh=new Stream(),saved=batch;
  batch=mesh;aside(6118,batMesh);batch=saved;
  mesh.upload(gl);
  const data=new Float32Array((roosts.length+36)*8),buf=gl.createBuffer();
  gl.bindVertexArray(mesh.vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  for(const i of [4,5]){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,(i-4)*16);
    gl.vertexAttribDivisor(i,1);
  }
  gl.bindVertexArray(null);
  // The orbits share the same 23 sets of flight constants. Keep the
  // time-dependent angles at full precision until the instance upload.
  const paths=Array.from({length:23},(_,i)=>{
    const phase=i*23.713,s=sin(phase);
    return {phase,rate:.53+.095*s,rx:5.9+1.6*cos(phase),rz:4.6+1.34*s,
      height:1.03*sin(phase*5),size:.91+.22*cos(phase*3),beat:27+4*s};
  });
  // Six view planes and, while looking through the door, its five planes.
  const padding=new Float64Array(11);
  return (params,viewPlanes=farFrustum(params.vp),portalPlanes=null)=>{
    const {eye,side,clock:t}=params,planes=portalPlanes||viewPlanes;
    // Expand each plane by the wingspan without touching the main view's frustum.
    for(let i=0;i<planes.length;i++){
      const p=planes[i];
      padding[i]=p[3]+.65*hypot(p[0],p[1],p[2]);
    }
    let n=0;
    function visible(home,x,y,z){
      if((x-eye[0])**2+(z-eye[2])**2>36*36)return false;
      // The portal frustum starts with the main view's planes.
      const count=home===side?viewPlanes.length:planes.length;
      for(let i=0;i<count;i++){
        const p=planes[i];
        if(x*p[0]+y*p[1]+z*p[2]+padding[i]<0)return false;
      }
      return true;
    }
    function place(home,x,y,z,size,yaw,open,beat,bank){
      data[n++]=x;data[n++]=y;data[n++]=z;data[n++]=home?-size:size;
      data[n++]=yaw;data[n++]=open;data[n++]=beat;data[n++]=bank;
    }
    // Two ragged orbits above the roof. Dips in front of the eave, glides
    // around the chimney and small, independent changes of height and speed.
    const orbit=(home,cx,cy,cz,count)=>{
      if(hypot(eye[0]-cx,eye[2]-cz)>45)return;
      for(let i=0;i<count;i++){
        const {phase:b,rate,rx,rz,height,size,beat}=paths[i];
        const a=i*2.4+t*rate+.23*sin(t*1.34+b),s=sin(a),c=cos(a);
        const x=cx+rx*c,z=cz+rz*s,descent=sin(a*3+b);
        let y=cy+height+.55*descent-1.12*s;
        if(!home&&z<1.)y=max(y,7.73-.62*abs(x));
        if(!visible(home,x,y,z))continue;
        // Follow the tangent with a shallow bank. Carry the body into
        // each descent and open the turns out into the climb.
        const bank=-.364+.27*cos(a*3+b)+.092*sin(t*2.14+b);
        const heading=atan2(-rx*s,rz*c)+.043*descent;
        place(home,x,y,z,size,heading,1,t*beat+b,bank);
      }
    };
    if(!side||portalPlanes)orbit(0,0,7.71,-1.1,paths.length);
    if(side||portalPlanes){
      orbit(1,1.2,12,-36,12);
      orbit(1,74,11,-84,11);
      orbit(1,-82,8,-121,8);
      orbit(1,64,12,-284,10);
    }
    for(const b of roosts){
      const home=Number(b.place==='far');
      if(side!==home&&!portalPlanes)continue;
      const s=b.start<0?0:t-b.start;
      if(s>4.8)continue;
      const open=smooth(.08,.46,s),run=max(0,s-.17),loft=b.place==='loft';
      let x=b.x,y=b.y-.15*b.size,z=b.z,yaw=b.yaw;
      if(s>0){
        y-=.72*smooth(0,.43,s);
        if(loft){
          // Under the header, through the gap between the tie beams, into the roof.
          z-=min(1.6,run*2.62);
          y+=3.57*smooth(.45,1.65,s);
          x*=1-smooth(.36,1.49,s);
          yaw=PI;
          if(s>1.68)continue;
        }else{
          // Drop clear of the porch beads, then follow the gaps in the
          // canopy. The left bat passes inside the orchard lantern.
          const d=home?yaw:x<0?.14:.38;
          x+=sin(d)*run*3.7;z+=cos(d)*run*3.7;
          y+=run*run*.89;
          yaw=mix(yaw,d,open);
        }
      }
      if(visible(home,x,y,z))place(home,x,y,z,b.size,yaw,open,s*32,.22*sin(7*s)*open);
    }
    if(!n)return;
    use(params);
    gl.bindVertexArray(mesh.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,n);
    mesh.drawInstances(gl,n/8);
  };
}
