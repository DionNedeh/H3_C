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
  const fur=tint(0x34262a),wing=tint(0x261c23),rib=tint(0x554044);
  lump([0,0,0],[.051,.045,.102],fur,CLOTH,7,4,.05);
  lump([0,.006,.085],[.046,.042,.048],fur,CLOTH,7,4,.05);
  for(const s of [-1,1]){
    const pt=(x,y,z)=>[x*s,y,z];
    tube(pt(.025,.019,.089),pt(.049,.079,.087),.021,.002,fur,CLOTH,5);
    tube(pt(.018,-.01,-.047),pt(.044,.005,-.153),.009,.005,rib,CLOTH,4);
    lump(pt(.021,.017,.124),[.005,.005,.006],[.29,.036,.011],GLOW,5,3,0);
    const wrist=pt(.174,.028,.113),root=pt(.025,.012,.052);
    const edge=[[.028,-.076],[.092,-.042],[.147,-.106],[.201,-.044],[.268,-.075],
      [.292,-.011],[.398,.014],[.325,.079],[.265,.099],[.174,.113],[.085,.054],[.025,.052]];
    const p=edge.map(([x,z])=>pt(x,0,z));
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length];
      for(const q of [a,b,wrist])V(q,Y,0,0,i%2?wing:mul(wing,1.32),CLOTH);
    }
    tube(root,wrist,.011,.007,rib,CLOTH,4);
    for(const i of [2,4,6])tube(wrist,p[i],.005,.001,rib,CLOTH,3);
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
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  vec3 v=pos;
  float open=motion.y;
  if(abs(v.x)>.052){
    float radius=abs(v.x),s=sign(v.x);
    vec3 folded=vec3(s*(.05-.067*radius),.035+v.z*.36,.174-radius*.68);
    float beat=motion.z-.85*radius;
    vec2 flap=turn(.94*sin(beat))*vec2(radius,v.y);
    v.xy=vec2(s*flap.x,flap.y);
    v.z+=.22*radius*cos(beat);
    v=mix(folded,v,open);
  }
  v.xy=turn(motion.w)*v.xy;
  v.yz=turn((1.-open)*1.570796)*v.yz;
  v.xz=turn(-motion.x)*v.xz;
  P=nest.xyz+v*nest.w;
  C=paint.w==5.?paint.rgb:paint.rgb*(.33+.34*normal.y+abs(pos.x)*.62);
  gl_Position=vp*vec4(P,1.);
}`;
const batFS=`#version 300 es
precision highp float;
in vec3 P,C;
uniform vec3 eye,bulb;
uniform int side;
uniform float portalOpen;
out vec4 color;
void main(){
  if(portalOpen>.5){
    float a=eye.z+5.69,b=P.z+5.69;
    if(a*b<0.){
      vec3 h=mix(eye,P,a/(a-b));
      if(abs(h.x+2.3)<.54&&abs(h.y-1.88)<1.08)discard;
    }
  }
  float d=distance(P,eye);
  vec3 f=side==0?vec3(.067,.129,.16):vec3(.05,.064,.084);
  vec3 light=vec3(.27,.31,.44);
  if(side==0)light+=vec3(1.,.45,.19)*1.6/(.51+dot(P-bulb,P-bulb));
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
  return params=>{
    const {eye,side,clock:t,vp}=params;
    const planes=farFrustum(vp);
    for(const p of planes)p[3]+=.65*hypot(p[0],p[1],p[2]);
    let n=0;
    function place(x,y,z,size,yaw,open,beat,bank){
      if((x-eye[0])**2+(z-eye[2])**2>36*36)return;
      for(const p of planes)if(x*p[0]+y*p[1]+z*p[2]+p[3]<0)return;
      data[n++]=x;data[n++]=y;data[n++]=z;data[n++]=size;
      data[n++]=yaw;data[n++]=open;data[n++]=beat;data[n++]=bank;
    }
    // Two ragged orbits above the roof. Dips in front of the eave, glides
    // around the chimney and small, independent changes of height and speed.
    const orbit=(cx,cy,cz,count)=>{
      if(hypot(eye[0]-cx,eye[2]-cz)>45)return;
      for(let i=0;i<count;i++){
        const b=i*23.713,a=i*2.4+t*(.53+.095*sin(b))+.23*sin(t*1.34+b);
        const rx=5.9+1.6*cos(b),rz=4.6+1.34*sin(b);
        const x=cx+rx*cos(a),z=cz+rz*sin(a);
        let y=cy+1.03*sin(b*5.)+.55*sin(a*3+b)-1.12*sin(a);
        if(!side&&z<1.)y=max(y,7.73-.62*abs(x));
        place(x,y,z,.91+.22*cos(b*3),atan2(-rx*sin(a),rz*cos(a)),1,t*(27+4*sin(b))+b,-.39+.34*cos(a*3+b));
      }
    };
    if(!side)orbit(0,7.71,-1.1,23);
    else{
      orbit(1.2,12,-36,12);
      orbit(74,11,-84,11);
      orbit(-82,8,-121,8);
      orbit(64,12,-284,10);
    }
    for(const b of roosts){
      if(side!==Number(b.place==='far'))continue;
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
          const d=b.place==='far'?yaw:Math.sign(x)*.38;
          x+=sin(d)*run*3.7;z+=cos(d)*run*3.7;
          y+=run*run*.89;
          yaw=d;
        }
      }
      place(x,y,z,b.size,yaw,open,s*32,.22*sin(7*s)*open);
    }
    if(!n)return;
    use(params);
    gl.bindVertexArray(mesh.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,n);
    gl.drawElementsInstanced(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0,n/8);
  };
}
