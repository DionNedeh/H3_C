'use strict';
// Metres, Y up. All dimensions and colors are generated locally.
const {sin, cos, sqrt, floor, PI, abs, max, min, hypot, pow, atan2, exp}=Math;
const TAU=PI*2, X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
let seed=93495;
function rnd(a=0,b=1){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  return a+(b-a)*(seed/4294967296);
}
const pick=a=>a[floor(rnd(0,a.length))];
const clamp=(x,a=0,b=1)=>min(b,max(a,x));
function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const mix=(a,b,t)=>a+(b-a)*t;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t];
const at=(a,b,t)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(hypot(...a)||1));
const lerp=(a,b,t)=>at(a,sub(b,a),t);
const dir=(a,h=0)=>[cos(a),h,sin(a)];
const tint=(hex,k=1)=>[hex>>16,(hex>>8)&255,hex&255].map(n=>pow(n/255,2)*k);
function product(a,b){
  let c=new Float32Array(16);
  for(let j=0;j<4;j++) for(let i=0;i<4;i++){
    for(let k=0;k<4;k++)c[j*4+i]+=a[k*4+i]*b[j*4+k];
  }
  return c;
}
function view(eye,look,up=Y){
  const w=norm(sub(eye,look)),u=norm(cross(up,w)),v=cross(w,u);
  return [u[0],v[0],w[0],0,u[1],v[1],w[1],0,u[2],v[2],w[2],0,-dot(u,eye),-dot(v,eye),-dot(w,eye),1];
}
function perspective(fov,aspect,near=.055,far=135){
  const f=1/Math.tan(fov*.5),d=1/(near-far);
  return [f/aspect,0,0,0,0,f,0,0,0,0,(near+far)*d,-1,0,0,2*near*far*d,0];
}
function ortho(x,y,n,f){
  return [1/x,0,0,0,0,1/y,0,0,0,0,2/(n-f),0,0,0,(n+f)/(n-f),1];
}
// A model matrix that turns by angle a about the vertical line through p.
// Positive angles turn +X toward +Z.
function turnAbout(p,a){
  const c=cos(a),s=sin(a);
  return new Float32Array([c,0,s,0, 0,1,0,0, -s,0,c,0, p[0]-c*p[0]+s*p[2],0,p[2]-s*p[0]-c*p[2],1]);
}
// Every builder draws from the one random sequence, so adding or removing a single call
// reshapes everything built after it. New geometry is built aside, from its own seed,
// and removed geometry skips the numbers it used to draw. Presets stay as they were.
function aside(start,build){const saved=seed;seed=start;build();seed=saved}
function skip(n){for(let i=0;i<n;i++)rnd()}

// Position, shading normal, surface coordinates, linear reflectance and material.
const WOOD=0, BARK=1, ROCK=2, SOIL=3, IRON=4, GLOW=5, WINDOW=6,
      GLASS=7, WATER=8, MOSS=9, SHINGLE=10, BRASS=11, LEAF=12,
      FIR=13, HERB=14, SPRIG=15, DISTANT=16, GRASS=17, CLOTH=18,
      EMBER=19, MIRROR_SURF=20, PAPER=21, GLASS_PANE=22, SHADOW_FIG=23,
      SEAM_RIFT=24, VAPOR=25,
      // The far side's own surfaces (PLAN-FAR-SIDE.md 6.3).
      CHAR=26, LAMP=27, ICE=28, PLASTER=29, SLATE=30;
class Stream {
  constructor(){
    this.parts=[];this.count=0;this.offset=0;
    this.page=new Float32Array(12*32768);
  }
  vertex(p,n,u,v,c,m){
    if(this.offset===this.page.length){ this.parts.push(this.page);this.page=new Float32Array(this.offset);this.offset=0 }
    let a=this.page, i=this.offset;
    a[i]=p[0];a[i+1]=p[1];a[i+2]=p[2];a[i+3]=n[0];a[i+4]=n[1];a[i+5]=n[2];
    a[i+6]=u;a[i+7]=v;a[i+8]=c[0];a[i+9]=c[1];a[i+10]=c[2];a[i+11]=m;
    this.offset+=12;this.count++;
  }
  upload(gl){
    this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);
    const buf=this.buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,this.count*48,gl.STATIC_DRAW);
    this.parts.push(this.page.subarray(0,this.offset));
    let pos=0;
    for(const a of this.parts){gl.bufferSubData(gl.ARRAY_BUFFER,pos,a);pos+=a.byteLength}
    this.parts=null;this.page=null;
    for(const [i,size,start] of [[0,3,0],[1,3,3],[2,2,6],[3,4,8]]){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,48,start*4);
    }
    gl.bindVertexArray(null);
  }
  draw(gl){gl.bindVertexArray(this.vao);gl.drawArrays(gl.TRIANGLES,0,this.count)}
}
const solid=new Stream(),plants=new Stream(),woods=new Stream(),pond=new Stream(),terrain=new Stream();
// Window panes, drawn after everything opaque with blending. They cast no shadows.
const glass=new Stream();
let batch=solid;
// A movable prop: its own small stream, uploaded once and placed each frame by uModel.
// Actors that cast shadows are baked into the shadow maps where they stand at load.
// Each pass asks for it separately: the main view, the puddles (drawInMirror) and the
// room's mirror (drawInRoomMirror), where roomModel, if set, places it instead.
// Translucent actors draw with the window glass, after everything opaque.
// region says which side of the barred door it stands on: 0 the front, 1 the far side.
class Actor {
  constructor(){
    this.stream=new Stream();this.model=turnAbout([0,0,0],0);
    this.drawInMain=true;this.drawInMirror=true;this.drawInRoomMirror=true;this.castShadow=true;
    this.translucent=false;this.roomModel=null;this.region=0;
  }
}
const actors={};
function V(p,n,u,v,c,m){batch.vertex(p,n,u,v,c,m)}
function face(a,b,c,d,n,col,m,u=1,v=1,s=0,t=0){
  V(a,n,s,t,col,m);V(b,n,s+u,t,col,m);V(c,n,s+u,t+v,col,m);
  V(a,n,s,t,col,m);V(c,n,s+u,t+v,col,m);V(d,n,s,t+v,col,m);
}
// Boards run with the first axis. The two end faces are cut across the grain.
function block(p,u,v,w,col,m=WOOD){
  const a=mul(u,.5),b=mul(v,.5),c=mul(w,.5);
  const A=sub(sub(sub(p,a),b),c),B=add(A,u),C=add(B,v),D=add(A,v);
  const E=add(A,w),F=add(B,w),G=add(C,w),H=add(D,w);
  const x=hypot(...u),y=hypot(...v),z=hypot(...w),s=rnd(0,8),t=rnd(0,8);
  face(E,F,G,H,norm(w),col,m,x,y,s,t);
  face(A,B,C,D,mul(norm(w),-1),col,m,x,y,s+1,t);
  face(D,C,G,H,norm(v),col,m,x,z,s,t+3);
  face(A,B,F,E,mul(norm(v),-1),col,m,x,z,s,t+2);
  face(A,D,H,E,mul(norm(u),-1),mul(col,.83),m,y,z,s,t+.7);
  face(B,C,G,F,norm(u),mul(col,.83),m,y,z,s,t+.2);
}
function box(x,y,z,a,b,c,col,m=WOOD){block([x,y,z],[a,0,0],[0,b,0],[0,0,c],col,m)}
function post(x,y,z,a,b,c,col,m=WOOD){block([x,y,z],[0,b,0],[a,0,0],[0,0,c],col,m)}
function beam(a,b,w,h,col,m=WOOD,up=Y,roll=0){
  const u=sub(b,a),axis=norm(u);
  if(abs(dot(axis,up))>.998)up=abs(axis[0])>.85?Z:X;
  let r=norm(cross(axis,up)),v=cross(r,axis);
  if(roll){r=add(mul(r,cos(roll)),mul(v,sin(roll)));v=cross(r,axis)}
  block(lerp(a,b,.5),u,mul(v,w),mul(r,h),col,m);
}
function tube(a,b,ra,rb,col,mat=BARK,K=7,caps=false,angle=0){
  const u=sub(b,a),l=hypot(...u),d=norm(u);
  const x=norm(cross(d,abs(d[1])<.92?Y:Z)),y=cross(x,d);
  const delta=(ra-rb)/max(.0001,l),s=rnd(0,9),t=rnd(0,9);
  let p,q,n;
  for(let i=0;i<=K;i++){
    let f=i*TAU/K+angle,r=add(mul(x,cos(f)),mul(y,sin(f)));
    let a1=at(a,r,ra),b1=at(b,r,rb),n1=norm(at(r,d,delta));
    if(i){
      let v=t+ra*TAU*i/K,w=t+ra*TAU*(i-1)/K;
      V(p,n,s,w,col,mat);V(q,n,s+l,w,col,mat);V(b1,n1,s+l,v,col,mat);
      V(p,n,s,w,col,mat);V(b1,n1,s+l,v,col,mat);V(a1,n1,s,v,col,mat);
      if(caps){
        let back=mul(d,-1);
        V(a,back,.5,.5,col,mat);V(p,back,0,0,col,mat);V(a1,back,0,1,col,mat);
        V(b,d,.5,.5,col,mat);V(q,d,0,0,col,mat);V(b1,d,0,1,col,mat);
      }
    }
    p=a1;q=b1;n=n1;
  }
}
function lump(p,r,col,mat=ROCK,k=9,bands=6,jag=.08){
  let start=rnd(0,6),last;
  for(let j=0;j<=bands;j++){
    let a=PI*(j/bands-.5),row=[];
    for(let i=0;i<k;i++){
      let t=start+i/k*TAU+(j%2)*.22;
      let n=dir(t);n=[n[0]*cos(a),sin(a),n[2]*cos(a)];
      let h=(j===0||j===bands)?1:rnd(1-jag,1+jag);
      let pt=add(p,[r[0]*n[0]*h,r[1]*n[1]*h,r[2]*n[2]*h]);
      let nn=norm([n[0]/r[0],n[1]/r[1],n[2]/r[2]]);
      row.push([pt,nn]);
    }
    if(last)for(let i=0;i<k;i++){
      const l=(i+1)%k;
      for(let tri of [[last[i],row[i],last[l]],[last[l],row[i],row[l]]]){
        let normal=norm(cross(sub(tri[1][0],tri[0][0]),sub(tri[2][0],tri[0][0])));
        if(dot(normal,tri[1][1])<0) normal=mul(normal,-1);
        for(const [q,n] of tri) V(q,norm(lerp(n,normal,min(.94,jag*4))),q[0]+q[1]*.3,q[2]+q[1]*.75,col,mat);
      }
    }
    last=row;
  }
}
function wire(points,r,c,m=IRON,k=5){
  for(let i=1;i<points.length;i++)tube(points[i-1],points[i],r,r,c,m,k);
}
// A wall slab with rectangular openings, built as boxes that meet edge to edge.
// u runs along the wall, n through it. Openings are [along, up, width, height] from the center.
function wallWithOpening(center,u,n,length,height,depth,openings,col,m=WOOD){
  const L=length/2,H=height/2,cuts=[-L,L];
  for(const [a,,w] of openings)cuts.push(clamp(a-w/2,-L,L),clamp(a+w/2,-L,L));
  cuts.sort((p,q)=>p-q);
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i],mid=(a+b)/2;
    if(b-a<1e-4)continue;
    let spans=[[-H,H]];
    for(const [oa,ob,w,h] of openings)if(abs(mid-oa)<w/2)
      spans=spans.flatMap(([s,e])=>[[s,min(e,ob-h/2)],[max(s,ob+h/2),e]]).filter(([s,e])=>e-s>1e-4);
    for(const [s,e] of spans)block(at(at(center,u,mid),Y,(s+e)/2),mul(u,b-a),mul(Y,e-s),mul(n,depth),col,m);
  }
}
// One board from a to b with stretches removed where it crosses an opening.
// holes are [from, to] as fractions of its length. The random sequence moves on
// exactly as it would for the whole board, so later geometry is unchanged.
function board(a,b,v,w,col,holes=[],m=WOOD){
  let pieces=[[0,1]];
  for(const [h0,h1] of holes)
    pieces=pieces.flatMap(([s,e])=>[[s,min(e,h0)],[max(s,h1),e]]).filter(([s,e])=>e-s>.002);
  const start=seed,u=sub(b,a);
  if(!pieces.length)return skip(2);
  pieces.forEach(([s,e],i)=>{
    const piece=()=>block(lerp(a,b,(s+e)/2),mul(u,e-s),v,w,col,m);
    if(i)aside(start,piece);else piece();
  });
}
// A solid of revolution about the vertical line through o. profile is [[radius, height], ...]
// from the bottom up; the surface runs once round in k steps.
function lathe(o,profile,k,col,m=IRON){
  for(let j=1;j<profile.length;j++){
    const [r0,y0]=profile[j-1],[r1,y1]=profile[j],slope=[y1-y0,r0-r1];
    for(let i=0;i<k;i++){
      const ring=(r,y,a)=>[o[0]+r*cos(a),o[1]+y,o[2]+r*sin(a)];
      const n=a=>norm([slope[0]*cos(a),slope[1],slope[0]*sin(a)]);
      const a0=i/k*TAU,a1=(i+1)/k*TAU;
      face(ring(r0,y0,a0),ring(r0,y0,a1),ring(r1,y1,a1),ring(r1,y1,a0),n((a0+a1)/2),col,m,1/k,1,i/k,j);
    }
  }
}
// A pleated drape hanging from top, a point on its rail. u runs along the rail and n into
// the room. Its texture u is negative, which marks it as cloth that moves in the draught,
// and v runs 0 at the rail to 1 at the hem.
function curtain(top,u,n,w,h,folds,col){
  const steps=folds*4,depth=.035;
  const at2=(x,y)=>{const f=x/w*folds*TAU;return add(at(at(top,u,x),Y,-y),mul(n,depth*sin(f)*(.6+.4*y/h)))};
  const normal=x=>{const f=x/w*folds*TAU;return norm(sub(n,mul(u,depth*folds*TAU/w*cos(f))))};
  for(let i=0;i<steps;i++)for(let j=0;j<4;j++){
    const x0=w*i/steps,x1=w*(i+1)/steps,y0=h*j/4,y1=h*(j+1)/4;
    const c=[at2(x0,y0),at2(x1,y0),at2(x1,y1),at2(x0,y1)],k=[normal(x0),normal(x1),normal(x1),normal(x0)];
    const st=[[x0-w-.01,y0/h],[x1-w-.01,y0/h],[x1-w-.01,y1/h],[x0-w-.01,y1/h]];
    for(const q of [0,1,2,0,2,3])V(c[q],k[q],st[q][0],st[q][1],col,CLOTH);
  }
}
