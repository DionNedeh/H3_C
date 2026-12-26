'use strict';
// Metres, Y up. All dimensions and colors are generated locally.
const {sin, cos, sqrt, floor, PI, abs, max, min, pow, atan2, exp}=Math;
// Math.hypot guards against overflow at several times the cost of the sum. Lengths here are
// asked for tens of millions of times while the world is built, and none is that long.
function hypot(x,y=0,z=0){return sqrt(x*x+y*y+z*z)}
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
// Profiles pass slopes of two numbers.
function norm([x,y,z=0]){
  const k=1/(hypot(x,y,z)||1);
  return [x*k,y*k,z*k];
}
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
      CHAR=26, LAMP=27, ICE=28, PLASTER=29, SLATE=30, END_GRAIN=31,
      BROCADE=36, ENAMEL=37, GARNET=38, CURTAIN=39, WATCHER=40, WATCHER_FACE=41,
      // Snow on the far side. u is how deep it lies: 1 is a full cover and 0 a bare edge, where
      // it thins out grain by grain over the vertex color. v is 1 for a drift on open ground,
      // which thins out over the ground's own colors instead.
      SNOW=42,
      // Translucent slices above the cabin's chimney pot.
      CHIMNEY_SMOKE=43;
let closedDepth=0;
// Batch disjoint ranges from one VAO when supported. Both paths keep
// the supplied order. Only the offsets are measured in bytes.
function rangeDrawer(gl){
  const multi=gl.getExtension('WEBGL_multi_draw');
  let counts=new Int32Array(32),offsets=new Int32Array(32);
  function drawSome(stream,list){
    const n=list.length/2;
    if(!n)return;
    const {vao,indexType,indexBytes}=stream;
    gl.bindVertexArray(vao);
    if(!multi||n===1){
      for(let i=0;i<list.length;i+=2)gl.drawElements(gl.TRIANGLES,list[i+1],indexType,list[i]*indexBytes);
      return;
    }
    if(n>counts.length){counts=new Int32Array(n*2);offsets=new Int32Array(n*2)}
    for(let i=0;i<n;i++){
      offsets[i]=list[2*i]*indexBytes;
      counts[i]=list[2*i+1];
    }
    multi.multiDrawElementsWEBGL(gl.TRIANGLES,counts,0,indexType,offsets,0,n);
  }
  // With multi-draw, a gap between visible ranges costs a pair of
  // integers. Keep the longer joins when it costs a full WebGL call.
  drawSome.multi=!!multi;
  drawSome.maxGap=multi?1536:4608;
  return drawSome;
}
// Culling many boxes by one set of planes. The planes of the pass are laid out flat with,
// for each, which corner of a box reaches farthest along it; a box is six numbers at o in
// B, its low corner and then its high one. Each sum runs in the order farBoxOutside and
// farInside take it, so every answer is the same as theirs.
const cull={n:0,p:new Float64Array(64),x:new Uint8Array(16),y:new Uint8Array(16),z:new Uint8Array(16)};
function cullBy(planes){
  const n=cull.n=planes.length;
  if(n>cull.x.length){
    cull.p=new Float64Array(n*8);cull.x=new Uint8Array(n*2);cull.y=new Uint8Array(n*2);cull.z=new Uint8Array(n*2);
  }
  const P=cull.p;
  for(let i=0;i<n;i++){
    const p=planes[i],j=4*i;
    P[j]=p[0];P[j+1]=p[1];P[j+2]=p[2];P[j+3]=p[3];
    cull.x[i]=p[0]>0?3:0;cull.y[i]=p[1]>0?4:1;cull.z[i]=p[2]>0?5:2;
  }
}
function cullOutside(B,o){
  const P=cull.p,X=cull.x,Y=cull.y,Z=cull.z;
  for(let i=0,j=0,n=cull.n;i<n;i++,j+=4)
    if(P[j]*B[o+X[i]]+P[j+1]*B[o+Y[i]]+P[j+2]*B[o+Z[i]]+P[j+3]<0)return true;
  return false;
}
// Whether the box lies wholly inside the planes: its nearest corner along each.
function cullInside(B,o){
  const P=cull.p,X=cull.x,Y=cull.y,Z=cull.z;
  for(let i=0,j=0,n=cull.n;i<n;i++,j+=4)
    if(P[j]*B[o+3-X[i]]+P[j+1]*B[o+5-Y[i]]+P[j+2]*B[o+7-Z[i]]+P[j+3]<0)return false;
  return true;
}
// Main and shadow views have six planes. Door and water add five.
// The far side may conservatively drop excess planes. Stream uses
// the full tests if the set would exceed a positive mask.
function cullPlaneMask(){return (1<<min(cull.n,30))-1}
// Retain only the frustum planes that cut the current box. Its children
// all clear the other planes. A box outside even one returns -1.
function cullCutMask(B,o,mask){
  const P=cull.p,X=cull.x,Y=cull.y,Z=cull.z;
  let cut=0;
  while(mask){
    const bit=mask&-mask,i=31-Math.clz32(bit),j=i*4;
    if(P[j]*B[o+3-X[i]]+P[j+1]*B[o+5-Y[i]]+P[j+2]*B[o+7-Z[i]]+P[j+3]<0){
      if(P[j]*B[o+X[i]]+P[j+1]*B[o+Y[i]]+P[j+2]*B[o+Z[i]]+P[j+3]<0)return -1;
      cut|=bit;
    }
    mask-=bit;
  }
  return cut;
}
// For sets too large for a mask, 1 just means the box needs a closer look.
function cullFullSet(B,o){
  if(cullOutside(B,o))return -1;
  return cullInside(B,o)?0:1;
}
function cullMaskedOutside(B,o,mask){
  const P=cull.p,X=cull.x,Y=cull.y,Z=cull.z;
  while(mask){
    const bit=mask&-mask,i=31-Math.clz32(bit),j=i*4;
    if(P[j]*B[o+X[i]]+P[j+1]*B[o+Y[i]]+P[j+2]*B[o+Z[i]]+P[j+3]<0)return true;
    mask-=bit;
  }
  return false;
}
// WebGL copies each upload before returning. Successive streams can use
// the same staging storage until the last mesh has gone up.
let uploadScratch={};
function staging(key,Type,length,clear=false){
  const a=uploadScratch[key];
  if(!a||a.length<length)return uploadScratch[key]=new Type(length);
  if(clear)a.fill(0,0,length);
  return a.length===length?a:a.subarray(0,length);
}
const emptyPage=new Float32Array(0);
class Stream {
  static releaseScratch(){uploadScratch={}}
  constructor(){
    this.parts=[];this.count=0;this.offset=0;this.cutout=false;this.glow=false;this.cullable=true;
    // Most prop, distant LOD and glass streams are small. Reserve large
    // pages only for the meshes that have actually grown to that size.
    this.page=new Float32Array(12*512);
  }
  finishPage(){
    if(this.offset)this.parts.push(this.offset===this.page.length?this.page:this.page.subarray(0,this.offset));
    this.page=emptyPage;this.offset=0;
  }
  grow(){
    const size=this.page.length;
    this.finishPage();
    this.page=new Float32Array(size?min(size*2,12*32768):12*512);
  }
  vertex(p,n,u,v,c,m){
    if(this.offset===this.page.length)this.grow();
    if(m===GLOW)this.glow=true;
    if(m>=13&&m<=16)this.cutout=true;
    if(!closedDepth)this.cullable=false;
    let a=this.page, i=this.offset;
    a[i]=p[0];a[i+1]=p[1];a[i+2]=p[2];a[i+3]=n[0];a[i+4]=n[1];a[i+5]=n[2];
    a[i+6]=u;a[i+7]=v;a[i+8]=c[0];a[i+9]=c[1];a[i+10]=c[2];a[i+11]=m;
    this.offset+=12;this.count++;
  }
  // Three corners at once, laid out one after another in h as they are stored here.
  triangle(h){
    if(this.offset+36>this.page.length)this.grow();
    this.page.set(h,this.offset);this.offset+=36;
    if(h[11]===GLOW||h[23]===GLOW||h[35]===GLOW)this.glow=true;
    if(!this.cutout)for(let k=11;k<36;k+=12)if(h[k]>=13&&h[k]<=16)this.cutout=true;
    if(!closedDepth)this.cullable=false;
    this.count+=3;
  }
  copyParts(out){
    let offset=0;
    for(const part of this.parts){out.set(part,offset);offset+=part.length}
    return out;
  }
  // The triangles go up as a list of indices into the stream's distinct vertices: a vertex
  // that several triangles share, alike in all twelve numbers, is stored and transformed
  // once. Every triangle keeps its corners, their order and its place in the stream.
  upload(gl){
    this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);
    // Compact directly in a single page. For fragmented streams only
    // one contiguous buffer is needed across all their uploads.
    const n=this.count;
    this.finishPage();
    const src=this.parts.length===1?this.parts[0]:this.copyParts(staging('vertices',Float32Array,n*12));
    const words=new Uint32Array(src.buffer,src.byteOffset,n*12);
    // Compact in place. The next distinct record u never overtakes v,
    // and the original CPU stream is released immediately after upload.
    // Leave 0xffff unused (fixed-index primitive restart in WebGL 2).
    const short=n<=65535,index=short?staging('short',Uint16Array,n):staging('long',Uint32Array,n);
    // Even a stream with no shared corners fills at most two thirds of
    // the table. One-based entries use the initial zero as the empty slot.
    let size=16;while(size<n*1.5)size*=2;
    const table=staging('table',Uint32Array,size,true),mask=size-1;
    let u=0;
    for(let v=0;v<n;v++){
      const o=v*12;
      // Hashed by position and surface coordinates; all twelve are compared below.
      let h=Math.imul(words[o]^0x811c9dc5,0x9e3779b1);
      h=Math.imul(h^(h>>>15)^words[o+1],0x85ebca6b);h=Math.imul(h^(h>>>13)^words[o+2],0xc2b2ae35);
      h=Math.imul(h^(h>>>16)^words[o+6],0x9e3779b1);h=Math.imul(h^(h>>>15)^words[o+7],0x85ebca6b);h^=h>>>16;
      for(let s=h&mask;;s=(s+1)&mask){
        const t=table[s]-1;
        if(t<0){
          table[s]=u+1;
          if(u!==v)for(let k=0,d=u*12;k<12;k++)words[d+k]=words[o+k];
          index[v]=u++;break;
        }
        let k=0;
        while(k<12&&words[t*12+k]===words[o+k])k++;
        if(k===12){index[v]=t;break}
      }
    }
    this.distinct=u;
    // Shared edges can also pull a longer stream below the 16-bit limit.
    let elements=index;
    if(!short&&u<=65535){elements=staging('short',Uint16Array,n);elements.set(index)}
    this.indexBytes=elements.BYTES_PER_ELEMENT;
    this.indexType=this.indexBytes===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT;
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer=gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,src.subarray(0,u*12),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,elements,gl.STATIC_DRAW);
    this.parts=null;this.page=null;
    // The flat boxes and spans hold everything culling needs after upload.
    this.cells=this.groups=null;
    for(const [i,size,start] of [[0,3,0],[1,3,3],[2,2,6],[3,4,8]]){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,48,start*4);
    }
    gl.bindVertexArray(null);
  }
  draw(gl){gl.bindVertexArray(this.vao);gl.drawElements(gl.TRIANGLES,this.count,this.indexType,0)}
  drawInstances(gl,n){gl.drawElementsInstanced(gl.TRIANGLES,this.count,this.indexType,0,n)}
  // Everything written so far as one array, which becomes the stream's only part. Only
  // before upload.
  merged(){
    this.finishPage();
    if(this.parts.length!==1)this.parts=[this.copyParts(new Float32Array(this.count*12))];
    return this.parts[0];
  }
  // Tile pages already end on triangle boundaries. A mesh written
  // vertex by vertex can split a triangle across two pages.
  trianglePages(){
    this.finishPage();
    if(this.parts.some(p=>p.length%36))this.merged();
    return this.parts;
  }
  // Culling: a pass skips the parts of a stream that lie wholly outside its view. Two ways to
  // cut a stream into parts, both before upload; either leaves this.cells, runs of the buffer
  // each with a box [lo, hi], in buffer order.
  //
  // layBySquares already sorted the ground by triangle centre. Bound each
  // contiguous run in place, without sorting or copying the terrain again.
  partition(size){
    const src=this.merged(),cells=[];
    let run=null,x,z;
    for(let b=0;b<src.length;b+=36){
      const i=floor((src[b]+src[b+12]+src[b+24])/(3*size)),j=floor((src[b+2]+src[b+14]+src[b+26])/(3*size));
      if(i!==x||j!==z){
        x=i;z=j;
        cells.push(run={first:b/12,count:0,lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]});
      }
      run.count+=3;
      for(let v=b;v<b+36;v+=12)for(let a=0;a<3;a++){
        const q=src[v+a];
        if(q<run.lo[a])run.lo[a]=q;
        if(q>run.hi[a])run.hi[a]=q;
      }
    }
    this.cells=cells;
    this.group();
  }
  // chunk leaves the triangles in the order they were built and cuts that order into runs,
  // starting a new run whenever the next triangle would stretch the run's box past limit
  // metres on any axis. The separate triangle cap keeps a sliver of
  // one box from bringing in thousands of faces in a furnished room.
  // With a margin, give a broad triangle enough space for the second
  // half of its board or bough. Fix the allowance at the start of the
  // run so it cannot grow with every triangle.
  // reach(data, i, r) puts in r how far the vertex shader may move the vertex at float i,
  // along x, y and z: the wind in the plants, the draught in the curtains.
  chunk(limit,reach,margin=0,cap=256,pad=0){
    const pages=this.trianglePages();
    const cells=[];
    let run=null;
    const lo=[0,0,0],hi=[0,0,0],r=[0,0,0];
    let first=0,dx=limit,dy=limit,dz=limit;
    for(const src of pages)for(let b=0;b<src.length;b+=36,first+=3){
      // Seed the bounds with the first corner instead of clearing both
      // arrays and comparing that corner with six infinities per triangle.
      if(reach)reach(src,b,r);
      for(let a=0;a<3;a++){
        lo[a]=src[b+a]-r[a];hi[a]=src[b+a]+r[a];
      }
      for(let v=b+12;v<b+36;v+=12){
        if(reach)reach(src,v,r);
        for(let a=0;a<3;a++){
          const q=src[v+a],d=r[a];
          if(q-d<lo[a])lo[a]=q-d;if(q+d>hi[a])hi[a]=q+d;
        }
      }
      if(run&&run.count<cap*3&&max(hi[0],run.hi[0])-min(lo[0],run.lo[0])<=dx&&max(hi[1],run.hi[1])-min(lo[1],run.lo[1])<=dy
        &&max(hi[2],run.hi[2])-min(lo[2],run.lo[2])<=dz){
        for(let a=0;a<3;a++){run.lo[a]=min(run.lo[a],lo[a]);run.hi[a]=max(run.hi[a],hi[a])}
        run.count+=3;
      }else{
        cells.push(run={first,count:3,lo:lo.slice(),hi:hi.slice()});
        if(margin){
          dx=max(limit,hi[0]-lo[0]+margin);
          dy=max(limit,hi[1]-lo[1]+margin);
          dz=max(limit,hi[2]-lo[2]+margin);
        }
      }
    }
    // Static tile and building corners are later projected as floats.
    // Round the culling boxes outwards after deciding the runs.
    if(pad)for(const c of cells)for(let j=0;j<3;j++){c.lo[j]-=pad;c.hi[j]+=pad}
    this.cells=cells;
    this.group();
  }
  // Groups of 16 runs in a row, so a pass can take or leave a whole group with one test.
  // A pass tests thousands of these boxes, so they are also laid out flat: six numbers a
  // box in cellBox and groupBox, and each run's [first, count] in cellSpan and groupSpan.
  group(){
    const cells=this.cells,n=cells.length,groups=this.groups=[];
    const cellBox=this.cellBox=new Float64Array(n*6),cellSpan=this.cellSpan=new Int32Array(n*2);
    for(let i=0;i<n;i++){
      const c=cells[i];
      cellBox.set(c.lo,i*6);cellBox.set(c.hi,i*6+3);cellSpan[2*i]=c.first;cellSpan[2*i+1]=c.count;
    }
    for(let i=0;i<n;i+=16){
      const first=cells[i],last=cells[min(n,i+16)-1];
      const g={first:first.first,count:last.first+last.count-first.first,lo:first.lo.slice(),hi:first.hi.slice()};
      for(let k=i;k<n&&k<i+16;k++)for(let a=0;a<3;a++){g.lo[a]=min(g.lo[a],cells[k].lo[a]);g.hi[a]=max(g.hi[a],cells[k].hi[a])}
      groups.push(g);
    }
    const groupBox=this.groupBox=new Float64Array(groups.length*6),groupSpan=this.groupSpan=new Int32Array(groups.length*2);
    groups.forEach((g,i)=>{groupBox.set(g.lo,i*6);groupBox.set(g.hi,i*6+3);groupSpan[2*i]=g.first;groupSpan[2*i+1]=g.count});
  }
  // Cull once and keep buffer order for colour. Depth sorts those same
  // runs into three distance bands. Joining independently in each band
  // could draw a strip twice or bypass the mirror's clipping shader.
  // Each list holds pairs [first, count, ...] in index units.
  visiblePass(planes,axis=-1,minVal=-Infinity,eye=null,gap=4096){
    const colour=[],pure=[],clip=[];
    if(!planes||!this.groupSpan){
      const all=[0,this.count];
      return axis<0?[all,all,clip]:[all,pure,all];
    }
    // Ordinary static geometry can share one list across both passes.
    const bins=eye?[[pure,[],[]],[clip,[],[]]]:axis>=0?[[pure],[clip]]:null;
    let start=-1,end=0,band=2,crossing=false,blocked=false;
    const flush=()=>{
      const n=colour.length;
      if(n&&colour[n-2]+colour[n-1]===start)colour[n-1]=end-colour[n-2];
      else colour.push(start,end-start);
      if(bins)bins[+crossing][eye?band:0].push(start,end-start);
    };
    // Takes the run [first, count] whose box is at o in B.
    const take=(B,o,first,count)=>{
      const cut=axis>=0&&B[o+axis]<minVal;
      // Small islands between clipped runs are cheaper to clip together
      // than to break into separate draws. A skipped gap may also contain
      // vertices behind the glass, even with safe chunks on both sides.
      const join=start>=0&&first-end<=gap&&(
        (!cut&&!blocked&&!crossing)||(crossing||end-start<=1536)&&(cut||count<=1536));
      if(!join){
        if(start>=0)flush();
        start=first;band=2;crossing=cut;
      }else if(cut||blocked)crossing=true;
      blocked=false;
      end=first+count;
      if(eye&&band){
        // The distance from the eye to the box, as farBoxDistance gives it, worked out
        // here: a number handed back from a function costs an allocation each time.
        const dx=max(B[o]-eye[0],0,eye[0]-B[o+3]),dy=max(B[o+1]-eye[1],0,eye[1]-B[o+4]),dz=max(B[o+2]-eye[2],0,eye[2]-B[o+5]);
        const d=sqrt(dx*dx+dy*dy+dz*dz);
        band=min(band,d<8?0:d<20?1:2);
      }
    };
    cullBy(planes);
    // Use only the planes that cut a group when testing its members.
    const all=cullPlaneMask(),large=cull.n>30;
    const testGroup=large?cullFullSet:cullCutMask,outside=large?cullOutside:cullMaskedOutside;
    const G=this.groupBox,C=this.cellBox,groupSpan=this.groupSpan,cellSpan=this.cellSpan,cells=cellSpan.length/2;
    for(let g=0,groups=groupSpan.length/2;g<groups;g++){
      const o=g*6,clear=axis<0||G[o+axis]>=minVal;
      const cut=testGroup(G,o,all);
      if(cut<0){if(!clear)blocked=true;continue}
      if(clear&&!cut){take(G,o,groupSpan[2*g],groupSpan[2*g+1]);continue}
      for(let k=g*16,stop=min(cells,k+16);k<stop;k++){
        const q=k*6;
        if(!outside(C,q,cut))take(C,q,cellSpan[2*k],cellSpan[2*k+1]);
        else if(!clear&&C[q+axis]<minVal)blocked=true;
      }
    }
    if(start>=0)flush();
    if(!bins)return [colour,colour,clip];
    if(!eye)return [colour,pure,clip];
    return [colour,pure.concat(bins[0][1],bins[0][2]),clip.concat(bins[1][1],bins[1][2])];
  }
  // Where these triangles reach down to height y, within bounds [x0, x1, z0, z1]: the
  // extent of those triangles, gathered by squares of the ground size metres across, as
  // [x0, x1, z0, z1] each, cut to the bounds. Before upload.
  below(y,size,[x0,x1,z0,z1]){
    const src=this.merged(),cells=new Map();
    for(let b=0;b<src.length;b+=36){
      if(min(src[b+1],src[b+13],src[b+25])>y)continue;
      const lx=max(x0,min(src[b],src[b+12],src[b+24])),hx=min(x1,max(src[b],src[b+12],src[b+24]));
      const lz=max(z0,min(src[b+2],src[b+14],src[b+26])),hz=min(z1,max(src[b+2],src[b+14],src[b+26]));
      if(lx>hx||lz>hz)continue;
      const key=floor((lx+hx)/(2*size))+','+floor((lz+hz)/(2*size)),c=cells.get(key);
      if(!c)cells.set(key,[lx,hx,lz,hz]);
      else{c[0]=min(c[0],lx);c[1]=max(c[1],hx);c[2]=min(c[2],lz);c[3]=max(c[3],hz)}
    }
    return [...cells.values()];
  }
}
// Interleaves the bits of two 10-bit cell indices: cells close on the ground stay close.
function zOrder(i,j){
  const spread=v=>{v&=0x3ff;v=(v|v<<8)&0x00ff00ff;v=(v|v<<4)&0x0f0f0f0f;v=(v|v<<2)&0x33333333;return (v|v<<1)&0x55555555};
  return (spread(i)|spread(j)<<1)>>>0;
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
  upload(gl){
    const data=this.stream.merged(),pad=[0,0,0];
    this.lo=[Infinity,Infinity,Infinity];this.hi=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<data.length;i+=12){
      if(!this.region)swayReach(data,i,pad);
      for(let j=0;j<3;j++){
        this.lo[j]=min(this.lo[j],data[i+j]-pad[j]-.003);
        this.hi[j]=max(this.hi[j],data[i+j]+pad[j]+.003);
      }
    }
    this.stream.upload(gl);
  }
  // Transform the local bounds for this particular pass. The room mirror
  // can use a different door pose than the viewer sees directly.
  visible(planes,m=this.model){
    if(!this.stream.count)return false;
    if(!planes)return true;
    const low=this.worldLow??=[0,0,0],high=this.worldHigh??=[0,0,0];
    for(let i=0;i<3;i++){
      let a=m[12+i],b=a;
      for(let j=0;j<3;j++){
        const k=m[j*4+i];
        a+=k*(k<0?this.hi[j]:this.lo[j]);
        b+=k*(k<0?this.lo[j]:this.hi[j]);
      }
      low[i]=a;high[i]=b;
    }
    return !farOutside(planes,low,high);
  }
}
const actors={};
function V(p,n,u,v,c,m){batch.vertex(p,n,u,v,c,m)}
function face(a,b,c,d,n,col,m,u=1,v=1,s=0,t=0){
  const ex=b[0]-a[0],ey=b[1]-a[1],ez=b[2]-a[2],fx=c[0]-a[0],fy=c[1]-a[1],fz=c[2]-a[2];
  if((ey*fz-ez*fy)*n[0]+(ez*fx-ex*fz)*n[1]+(ex*fy-ey*fx)*n[2]<0){
    V(a,n,s,t,col,m);V(c,n,s+u,t+v,col,m);V(b,n,s+u,t,col,m);
    V(a,n,s,t,col,m);V(d,n,s,t+v,col,m);V(c,n,s+u,t+v,col,m);
  }else{
    V(a,n,s,t,col,m);V(b,n,s+u,t,col,m);V(c,n,s+u,t+v,col,m);
    V(a,n,s,t,col,m);V(c,n,s+u,t+v,col,m);V(d,n,s,t+v,col,m);
  }
}
// Boards run with the first axis. The two end faces are cut across the grain.
// Omit only faces buried inside an adjoining solid. Leave flush
// faces in place. A 0 marks the start of a local axis and 1 its end.
const JOINT={u0:1,u1:2,ends:3,v0:4,v1:8,w0:16,w1:32};
function block(p,u,v,w,col,m=WOOD,joined=0){
  const a=mul(u,.5),b=mul(v,.5),c=mul(w,.5);
  const A=sub(sub(sub(p,a),b),c),B=add(A,u),C=add(B,v),D=add(A,v);
  const E=add(A,w),F=add(B,w),G=add(C,w),H=add(D,w);
  const x=hypot(u[0],u[1],u[2]),y=hypot(v[0],v[1],v[2]),z=hypot(w[0],w[1],w[2]);
  const s=rnd(0,8),t=rnd(0,8);
  // A leaning board or a raked roof is often a sheared parallelepiped.
  // Its edge direction is not the normal of the opposite pair of faces.
  const front=cross(u,v),flipped=dot(front,w)<0;
  const nu=norm(flipped?cross(w,v):cross(v,w));
  const nv=norm(flipped?cross(u,w):cross(w,u));
  const nw=norm(flipped?cross(v,u):front);
  closedDepth++;
  if(!(joined&JOINT.w1))face(E,F,G,H,nw,col,m,x,y,s,t);
  if(!(joined&JOINT.w0))face(A,B,C,D,mul(nw,-1),col,m,x,y,s+1,t);
  if(!(joined&JOINT.v1))face(D,C,G,H,nv,col,m,x,z,s,t+3);
  if(!(joined&JOINT.v0))face(A,B,F,E,mul(nv,-1),col,m,x,z,s,t+2);
  // Both sawn ends share the same pith, usually off-centre on a plank.
  const end=m===WOOD?END_GRAIN:m;
  const U=m===WOOD?(s-4)*.035-y*.5:s,T=m===WOOD?(t-4)*.035-z*.5:t;
  const endColor=mul(col,.83);
  if(!(joined&JOINT.u0))face(A,D,H,E,mul(nu,-1),endColor,end,y,z,U,m===WOOD?T:T+.7);
  if(!(joined&JOINT.u1))face(B,C,G,F,nu,endColor,end,y,z,U,m===WOOD?T:T+.2);
  closedDepth--;
}
function box(x,y,z,a,b,c,col,m=WOOD,joined=0){block([x,y,z],[a,0,0],[0,b,0],[0,0,c],col,m,joined)}
function post(x,y,z,a,b,c,col,m=WOOD){block([x,y,z],[0,b,0],[a,0,0],[0,0,c],col,m)}
function beam(a,b,w,h,col,m=WOOD,up=Y,roll=0,joined=0){
  const u=sub(b,a),axis=norm(u);
  if(abs(dot(axis,up))>.998)up=abs(axis[0])>.85?Z:X;
  let r=norm(cross(axis,up)),v=cross(r,axis);
  if(roll){r=add(mul(r,cos(roll)),mul(v,sin(roll)));v=cross(r,axis)}
  block(lerp(a,b,.5),u,mul(v,w),mul(r,h),col,m,joined);
}
// A pitched member with plumb cuts at both ends. Opposing slopes
// share a vertical joint at the ridge, even on a very steep gable.
function plumbBeam(a,b,h,depth,col,m=WOOD){
  const u=sub(b,a),side=cross(u,Y);
  block(lerp(a,b,.5),u,mul(Y,h*hypot(...u)/hypot(...side)),mul(norm(side),depth),col,m);
}
function tube(a,b,ra,rb,col,mat=BARK,K=7,caps=false,angle=0){
  const u=sub(b,a),l=hypot(u[0],u[1],u[2]),d=mul(u,1/(l||1));
  const x=norm(cross(d,abs(d[1])<.92?Y:Z)),y=cross(x,d);
  const delta=(ra-rb)/max(.0001,l),s=rnd(0,9),t=rnd(0,9);
  const isClosed=caps;
  if(isClosed)closedDepth++;
  const end=mat===WOOD||mat===BARK?END_GRAIN:mat;
  const back=caps&&ra?mul(d,-1):null,circumference=(ra||rb)*TAU;
  const u0=end===END_GRAIN?0:s,v0=end===END_GRAIN?0:t;
  let p,q,n,px,py;
  for(let i=0;i<=K;i++){
    let f=i*TAU/K+angle,rx=cos(f),ry=sin(f),r=add(mul(x,rx),mul(y,ry));
    let a1=at(a,r,ra),b1=at(b,r,rb),n1=norm(at(r,d,delta));
    if(i){
      let v=t+circumference*i/K,w=t+circumference*(i-1)/K;
      if(rb){V(p,n,s,w,col,mat);V(q,n,s+l,w,col,mat);V(b1,n1,s+l,v,col,mat)}
      if(ra){V(p,n,s,w,col,mat);V(b1,n1,s+l,v,col,mat);V(a1,n1,s,v,col,mat)}
      if(caps){
        // Continuous planar UVs across the cap, in metres like the sides.
        if(ra){
          V(a,back,u0,v0,col,end);V(p,back,u0+ra*px,v0+ra*py,col,end);V(a1,back,u0+ra*rx,v0+ra*ry,col,end);
        }
        if(rb){
          V(b,d,u0,v0,col,end);V(b1,d,u0+rb*rx,v0+rb*ry,col,end);V(q,d,u0+rb*px,v0+rb*py,col,end);
        }
      }
    }
    p=a1;q=b1;n=n1;px=rx;py=ry;
  }
  if(isClosed)closedDepth--;
}
function lump(p,r,col,mat=ROCK,k=9,bands=6,jag=.08){
  let start=rnd(0,6),last;
  closedDepth++;
  for(let j=0;j<=bands;j++){
    const a=PI*(j/bands-.5),ring=cos(a),height=sin(a),row=[];
    for(let i=0;i<k;i++){
      let t=start+i/k*TAU+(j%2)*.22;
      const n=[cos(t)*ring,height,sin(t)*ring];
      let h=(j===0||j===bands)?1:rnd(1-jag,1+jag);
      let pt=add(p,[r[0]*n[0]*h,r[1]*n[1]*h,r[2]*n[2]*h]);
      let nn=norm([n[0]/r[0],n[1]/r[1],n[2]/r[2]]);
      row.push([pt,nn]);
    }
    if(last)for(let i=0;i<k;i++){
      const l=(i+1)%k;
      // At either pole a whole ring collapses to a point. Keep the fan
      // triangle only, preserving the same random sequence for every prop.
      for(let side=j===1?1:0;side<(j===bands?1:2);side++){
        let tri=side?[last[l],row[i],row[l]]:[last[i],row[i],last[l]];
        let normal=norm(cross(sub(tri[1][0],tri[0][0]),sub(tri[2][0],tri[0][0])));
        if(dot(normal,tri[1][1])<0){normal=mul(normal,-1);tri=[tri[0],tri[2],tri[1]]}
        for(const [q,n] of tri) V(q,norm(lerp(n,normal,min(.94,jag*4))),q[0]+q[1]*.3,q[2]+q[1]*.75,col,mat);
      }
    }
    last=row;
  }
  closedDepth--;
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
// from the bottom up; the surface runs once round in k steps, smooth around the circumference.
function lathe(o,profile,k,col,m=IRON){
  const ring=(r,y,x,z)=>[o[0]+r*x,o[1]+y,o[2]+r*z];
  closedDepth++;
  for(let j=1;j<profile.length;j++){
    const [r0,y0]=profile[j-1],[r1,y1]=profile[j];
    const normal=(x,z)=>norm([(y1-y0)*x,r0-r1,(y1-y0)*z]);
    // Adjacent quads share a meridian, including its normal.
    let p0=ring(r0,y0,1,0),p3=ring(r1,y1,1,0),n0=normal(1,0);
    for(let i=0;i<k;i++){
      const u0=i/k,u1=(i+1)/k,a=u1*TAU,x=cos(a),z=sin(a);
      const p1=ring(r0,y0,x,z),p2=ring(r1,y1,x,z);
      const n1=normal(x,z);
      if(r0){V(p0,n0,u0,j,col,m);V(p2,n1,u1,j+1,col,m);V(p1,n1,u1,j,col,m)}
      if(r1){V(p0,n0,u0,j,col,m);V(p3,n0,u0,j+1,col,m);V(p2,n1,u1,j+1,col,m)}
      p0=p1;p3=p2;n0=n1;
    }
  }
  closedDepth--;
}
// A pleated drape hanging from top, a point on its rail. u runs along the rail and n into
// the room. Only this material moves in the draught. A negative u also occurs on
// ordinary props whose coordinates come from their position in the world.
function curtain(top,u,n,w,h,folds,col){
  const steps=folds*4,depth=.035;
  const at2=(x,y)=>{const f=x/w*folds*TAU;return add(at(at(top,u,x),Y,-y),mul(n,depth*sin(f)*(.6+.4*y/h)))};
  const normal=x=>{const f=x/w*folds*TAU;return norm(sub(n,mul(u,depth*folds*TAU/w*cos(f))))};
  for(let i=0;i<steps;i++)for(let j=0;j<4;j++){
    const x0=w*i/steps,x1=w*(i+1)/steps,y0=h*j/4,y1=h*(j+1)/4;
    const c=[at2(x0,y0),at2(x1,y0),at2(x1,y1),at2(x0,y1)],k=[normal(x0),normal(x1),normal(x1),normal(x0)];
    const st=[[x0-w-.01,y0/h],[x1-w-.01,y0/h],[x1-w-.01,y1/h],[x0-w-.01,y1/h]];
    for(const q of [0,1,2,0,2,3])V(c[q],k[q],st[q][0],st[q][1],col,CURTAIN);
  }
}
