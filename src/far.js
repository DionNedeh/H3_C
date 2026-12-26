'use strict';
// The far side: everything behind the barred door (PLAN-FAR-SIDE.md). It shares the
// front's metres and axes. The ruin stands where the cabin stands, and the land runs on to
// the south for a third of a kilometre. Each area file registers itself with farArea; this
// file shapes the ground, gathers the geometry into tiles and kits, lights it, draws it and
// answers the walking questions. Nothing here draws from the shared random sequence at
// load: the far side is built inside the renderer, each area from a seed of its own name.

// The doorway in the plane of the back wall's outer face, exactly as the shaders test it.
const PORTAL={z:-5.69,x0:-2.84,x1:-1.76,y0:.8,y1:2.96};
// The heightfield: half-metre texels over a square 512 m across.
const FIELD={x0:-256,z0:-400,size:512,step:.5,n:1025};
// Where the viewer may walk on the far side.
const FAR_WALK={x0:-176,x1:176,z0:-336,z1:48};
// The far side's moon hangs low in the south-east.
const farMoon=norm([.42,.2,-.88]);
// The anchor of each area, on the ground; later phases build round these.
const farSites={
  ruin:[0,0,-2.9],spire:[1.2,0,-36],mere:[-72,0,-92],village:[74,0,-84],
  wood:[-8,0,-176],ravine:[0,0,-204],halt:[64,0,-284]
};
// Everything the far side knows. region is the side the viewer stands on (0 the front,
// 1 here) and door how far the barred door stands open (0..1). waterLevel is the height of
// the still water the renderer mirrors, when there is one in view, and waterBox the
// rectangle [x0, x1, z0, z1] that holds that water, if known: the mirror then draws only
// what can show in it.
const far={
  region:0,door:0,waterLevel:null,waterBox:null,waterInView:null,waterCover:null,onFrame:[],onSound:[],
  areas:[],kits:[],lights:[],floors:[],colliders:[],rooms:[],fires:[],
  height:null,cover:null,built:false
};

// ---- Noise for the ground: pure functions of position, independent of the build order.
function farHash(i,j){
  let h=(Math.imul(i,374761393)+Math.imul(j,668265263))|0;
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function farNoise(x,z){
  const i=floor(x),j=floor(z),fx=x-i,fz=z-j,u=fx*fx*(3-2*fx),v=fz*fz*(3-2*fz);
  const a=farHash(i,j),b=farHash(i+1,j),c=farHash(i,j+1),d=farHash(i+1,j+1);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}
function farFbm(x,z,octaves=5){
  let sum=0,amp=.5,f=1;
  for(let k=0;k<octaves;k++){sum+=amp*farNoise(x*f+k*17.3,z*f-k*9.1);f*=2.03;amp*=.5}
  return sum;
}
// Evaluates the same noise as farFbm over the terrain grid. Reuse each octave's
// horizontal samples for every row, and rehash the lattice only when z enters a new cell.
function farFbmRows(xs,scale,ox,oz,octaves){
  const layers=[];
  let amp=.5,f=1;
  for(let k=0;k<octaves;k++){
    const shift=k*17.3,base=floor((xs[0]*scale+ox)*f+shift);
    const width=floor((xs[xs.length-1]*scale+ox)*f+shift)-base+2;
    const cells=new Int32Array(xs.length),blend=new Float64Array(xs.length);
    for(let i=0;i<xs.length;i++){
      const x=(xs[i]*scale+ox)*f+shift,cell=floor(x),u=x-cell;
      cells[i]=cell-base;blend[i]=u*u*(3-2*u);
    }
    layers.push({base,cells,blend,f,amp,offset:k*9.1,zCell:NaN,
      lower:new Float64Array(width),upper:new Float64Array(width)});
    f*=2.03;amp*=.5;
  }
  return (row,z)=>{
    row.fill(0);
    for(const layer of layers){
      const {base,cells,blend,f,amp,offset,lower,upper}=layer;
      const zf=(z*scale+oz)*f-offset,j=floor(zf),fz=zf-j,v=fz*fz*(3-2*fz);
      if(j!==layer.zCell){
        for(let i=0;i<lower.length;i++){
          lower[i]=farHash(base+i,j);upper[i]=farHash(base+i,j+1);
        }
        layer.zCell=j;
      }
      for(let i=0;i<row.length;i++){
        const k=cells[i],u=blend[i],a=lower[k],b=lower[k+1],c=upper[k],d=upper[k+1];
        row[i]+=amp*(a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v);
      }
    }
    return row;
  };
}
// A seed from a name, so each area draws the same numbers whatever else is built.
function farSeed(name){
  let h=2166136261;
  for(const ch of name)h=Math.imul(h^ch.charCodeAt(0),16777619);
  return h>>>0;
}

// ---- The open ground before any area shapes it: low rolling land, rising into a ring
// of hills beyond the edge of where one may walk.
// roll, swell and bump are its noise at 90, 23 and 5 m: farFbm at scales .011, .043 and .19.
function farBase(x,z,roll,swell,bump,ridge,peakNoise){
  let h=(roll-.5)*8+(swell-.5)*1.6+(bump-.5)*.25;
  // The land falls away gently southward, toward the ravine and the line.
  h-=smooth(-20,-260,z)*3;
  // Keep the near country and mapped sites intact. Move the outer slopes
  // in and out along the contour instead of raising three straight walls.
  if(abs(x)<=130&&z>=-290&&z<=26)return h;
  const spur=farNoise(x*.036+15,z*.032-18)-.5;
  // A soft join keeps the intersecting shoulders from forming a straight
  // diagonal crease in the field normals at each corner of the valley.
  const side=smooth(132,211+19*spur,abs(x));
  const end=smooth(-292,-376+22*spur,z)+smooth(26,101+15*spur,z);
  const rim=side+end-side*end;
  // The crest rises and dips along its length, in shoulders and a few peaks, so the skyline
  // is never a level line.
  const peaks=smooth(.35,.72,peakNoise);
  const fold=abs(farFbm(x*.042+ridge,z*.051,3)-.44);
  // The ridge behind the ruin is much closer. Break up that face with
  // shorter foothills so it leaves some sky above the chimney.
  const rise=1-.46*smooth(26,81,z);
  const ledge=smooth(.22,.76,rim)*(farNoise(.118*x+1.9*fold,.11*z+3.1*ridge)-.5);
  h+=rim*rim*(14+34*ridge+46*peaks)*rise+rim*(11*spur+18*(.15-fold))+ledge*2.7;
  return h;
}

// ---- The registry, as later phases see it.
function farArea(name,{shape,build}={}){far.areas.push({name,shape,build})}
// An instanced mesh with up to three levels of detail: [[build, untilMetres], ...].
function farKit(lods,{shadow=true}={}){
  const kit={lods:lods.map(([build,until=Infinity])=>({build,until})),shadow,places:[],index:far.kits.length};
  far.kits.push(kit);
  return kit;
}
// One copy of a kit. turn is about the vertical, lean [toward +x, toward +z] in radians,
// scale a number or [x, y, z].
function farPlace(kit,x,z,{y,turn=0,scale=1,lean=[0,0]}={}){
  if(y===undefined)y=farGround(x,z);
  const [sx,sy,sz]=typeof scale==='number'?[scale,scale,scale]:scale;
  const ct=cos(turn),st=sin(turn),ca=cos(lean[0]),sa=sin(lean[0]),cb=cos(lean[1]),sb=sin(lean[1]);
  // turn(y) · lean about x · lean about z, then scaled. Written out: 70 000 copies are placed.
  const rows=new Float32Array(12);
  rows[0]=(ct*ca-st*sb*sa)*sx;rows[1]=-(ct*sa+st*sb*ca)*sy;rows[2]=-st*cb*sz;rows[3]=x;
  rows[4]=cb*sa*sx;rows[5]=cb*ca*sy;rows[6]=-sb*sz;rows[7]=y;
  rows[8]=(st*ca+ct*sb*sa)*sx;rows[9]=(ct*sb*ca-st*sa)*sy;rows[10]=ct*cb*sz;rows[11]=z;
  kit.places.push({x,y,z,rows});
}
// Transform a local box through the instance's actual tilt and scale once
// at build time. A leaning crown can exceed the trunk's horizontal reach.
function includePlacement(cell,{lo,hi},rows,boxes=null,offset=0){
  for(let i=0;i<3;i++){
    let low=rows[i*4+3],high=low;
    for(let j=0;j<3;j++){
      const k=rows[i*4+j];
      low+=k*(k<0?hi[j]:lo[j]);
      high+=k*(k<0?lo[j]:hi[j]);
    }
    cell.lo[i]=min(cell.lo[i],low);
    cell.hi[i]=max(cell.hi[i],high);
    if(boxes){
      // Round outwards before storing a box as floats. The large cell
      // above stays unchanged because it also decides the level of detail.
      boxes[offset+i]=low-.003;
      boxes[offset+3+i]=high+.003;
    }
  }
}
// A steady lamp. The 12 nearest to the eye light the scene; gain may change later.
function farLight(p,color,radius=10){
  const light={p,color,radius,gain:1};
  far.lights.push(light);
  return light;
}
// A fire burning round p, seen from within reach metres. tongues are as in hearthTongues.
function farFire(p,tongues,reach=30){far.fires.push({p,tongues,reach})}
// A walkable surface: fn(x, z) gives its height there, or null. bounds [x0, x1, z0, z1]
// is optional and only speeds the search.
function farFloor(fn,bounds=null){far.floors.push({fn,bounds})}
// Things in the way, each between heights y0 and y1.
function farPillar(x,z,r,y0=-1e4,y1=1e4){far.colliders.push({kind:0,x,z,r,y0,y1,box:[x-r,x+r,z-r,z+r]})}
function farWall(ax,az,bx,bz,thick,y0=-1e4,y1=1e4){
  far.colliders.push({kind:1,ax,az,bx,bz,r:thick/2,y0,y1,box:[min(ax,bx)-thick,max(ax,bx)+thick,min(az,bz)-thick,max(az,bz)+thick]});
}
function farBox(x0,x1,z0,z1,y0=-1e4,y1=1e4){far.colliders.push({kind:2,x0,x1,z0,z1,y0,y1,box:[x0,x1,z0,z1]})}
// An indoor volume: the sky's light and the haze fade inside it.
// For a pitched ceiling hi.y is the ridge. Project the distance from the
// centre onto the roof gradient in world space. Bake the offset once so
// each gable still takes just one of the four room slots.
function farRoom(lo,hi,[sx,sz]=[0,0]){
  const pitch=[sx,sz,-.5*((lo[0]+hi[0])*sx+(lo[2]+hi[2])*sz)];
  far.rooms.push({lo,hi,pitch});
}
// Runs build with batch pointed at the far side's window glass.
function farGlass(build){const saved=batch;batch=far.glassTiles;build();batch=saved}

// ---- The ground's height and slope, once it exists.
function farGround(x,z){
  const H=far.height,n=FIELD.n;
  if(!H)return 0;
  const gx=clamp((x-FIELD.x0)/FIELD.step,0,n-1),gz=clamp((z-FIELD.z0)/FIELD.step,0,n-1);
  const i=min(n-2,floor(gx)),j=min(n-2,floor(gz)),fx=gx-i,fz=gz-j,k=j*n+i;
  // The rendered grid splits each quad from (0,0) to (1,1). On banks and
  // cliffs, bilinear sampling placed feet and props above or below that face.
  return fx>fz ? H[k]*(1-fx)+H[k+1]*(fx-fz)+H[k+n+1]*fz
               : H[k]*(1-fz)+H[k+n]*(fz-fx)+H[k+n+1]*fx;
}
function farNormal(x,z){
  const e=.5;
  return norm([farGround(x-e,z)-farGround(x+e,z),2*e,farGround(x,z-e)-farGround(x,z+e)]);
}

// A soft contact shadow where tree feet, walls and posts meet the ground.
// Stamp each footprint into a single-channel map at terrain resolution at
// load time. Use the nearest surface, so adjoining walls never add a dark
// seam at a corner. Omit things carried above the soil, such as the bridge.
function groundContacts(colliders){
  const {n,step,x0,z0}=FIELD,mask=new Uint8Array(n*n);
  for(const c of colliders){
    const [l,r,b,t]=c.box;
    // A boundary or an indoor volume does not cast a solid footprint.
    if(r-l>22||t-b>22)continue;
    const i0=max(0,floor((l-.84-x0)/step)),i1=min(n-1,Math.ceil((r+.84-x0)/step));
    const j0=max(0,floor((b-.84-z0)/step)),j1=min(n-1,Math.ceil((t+.84-z0)/step));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const k=j*n+i,y=far.height[k];
      if(c.y0>y+.16||c.y1<y+.09)continue;
      const x=x0+i*step,z=z0+j*step;
      const d=c.kind===0?hypot(x-c.x,z-c.z)-c.r:c.kind===1?
        segmentDistance(x,z,c.ax,c.az,c.bx,c.bz)-c.r:
        hypot(max(c.x0-x,x-c.x1,0),max(c.z0-z,z-c.z1,0));
      const a=1-smooth(-.063,.81,d);
      mask[k]=max(mask[k],floor(255*a*a));
    }
  }
  return mask;
}

// ---- Shaping the ground: what an area's shape(field) may do before the terrain exists.
// Covers paint the ground: frost and snow (red, half and full), ash (green), stone (blue)
// and mud (alpha).
const farCovers={frost:[0,.5],snow:[0,1],ash:[1,1],stone:[2,1],mud:[3,1]};
// Calls fn(index, x, z, d, t) for every texel within reach of the polyline, with d its
// distance from the line and t how far along it (0..1) the nearest point lies.
function farAlong(points,reach,fn){
  const n=FIELD.n,s=FIELD.step;
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
  for(const [x,z] of points){x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z)}
  const i0=max(0,floor((x0-reach-FIELD.x0)/s)),i1=min(n-1,Math.ceil((x1+reach-FIELD.x0)/s));
  const j0=max(0,floor((z0-reach-FIELD.z0)/s)),j1=min(n-1,Math.ceil((z1+reach-FIELD.z0)/s));
  const w=i1-i0+1,best=new Float32Array(w*(j1-j0+1)).fill(Infinity),along=new Float32Array(best.length);
  let total=0;const lengths=[0];
  for(let k=1;k<points.length;k++){total+=hypot(points[k][0]-points[k-1][0],points[k][1]-points[k-1][1]);lengths.push(total)}
  for(let k=1;k<points.length;k++){
    const [ax,az]=points[k-1],[bx,bz]=points[k],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1;
    const a0=max(i0,floor((min(ax,bx)-reach-FIELD.x0)/s)),a1=min(i1,Math.ceil((max(ax,bx)+reach-FIELD.x0)/s));
    const b0=max(j0,floor((min(az,bz)-reach-FIELD.z0)/s)),b1=min(j1,Math.ceil((max(az,bz)+reach-FIELD.z0)/s));
    for(let j=b0;j<=b1;j++)for(let i=a0;i<=a1;i++){
      const x=FIELD.x0+i*s,z=FIELD.z0+j*s,t=clamp(((x-ax)*dx+(z-az)*dz)/l2);
      const d=hypot(x-ax-dx*t,z-az-dz*t),q=(j-j0)*w+(i-i0);
      if(d<best[q]){best[q]=d;along[q]=(lengths[k-1]+t*(lengths[k]-lengths[k-1]))/(total||1)}
    }
  }
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const q=(j-j0)*w+(i-i0);
    if(best[q]<=reach)fn(j*n+i,FIELD.x0+i*s,FIELD.z0+j*s,best[q],along[q]);
  }
}
// Calls fn(index, x, z, d) for every texel within r of (x, z).
function farAround(x,z,r,fn){
  const n=FIELD.n,s=FIELD.step;
  const i0=max(0,floor((x-r-FIELD.x0)/s)),i1=min(n-1,Math.ceil((x+r-FIELD.x0)/s));
  const j0=max(0,floor((z-r-FIELD.z0)/s)),j1=min(n-1,Math.ceil((z+r-FIELD.z0)/s));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const px=FIELD.x0+i*s,pz=FIELD.z0+j*s,d=hypot(px-x,pz-z);
    if(d<=r)fn(j*n+i,px,pz,d);
  }
}
const field={
  height:(x,z)=>farGround(x,z),
  // A rounded rise (or, with h below zero, a hollow) of radius r.
  raise(x,z,r,h){farAround(x,z,r,(k,px,pz,d)=>{far.height[k]+=h*.5*(1+cos(PI*d/r))})},
  // Level ground at height h within r, blending back over edge metres.
  flatten(x,z,r,h,edge=r*.5){
    farAround(x,z,r+edge,(k,px,pz,d)=>{
      const w=1-smooth(r,r+edge,d);
      far.height[k]=mix(far.height[k],h,w);
    });
  },
  // A channel or bed along the polyline, depth below the ground it starts from, with
  // banks that blend out over half the width again.
  carve(points,width,depth){
    const H=far.height,base=points.map(([x,z])=>farGround(x,z));
    farAlong(points,width,(k,x,z,d,t)=>{
      const seg=t*(points.length-1),i=min(points.length-2,floor(seg));
      const floorY=mix(base[i],base[i+1],seg-i)-depth;
      const w=1-smooth(width*.5,width,d);
      H[k]=mix(H[k],min(H[k],floorY+depth*smooth(0,width*.5,d)**2),w);
    });
  },
  // A worn track: the ground along it smoothed and pressed down a little, and muddied.
  path(points,width){
    const H=far.height,C=far.cover;
    // The track's own height, from the ground under it smoothed along its length.
    const dense=[];
    for(let k=1;k<points.length;k++){
      const [ax,az]=points[k-1],[bx,bz]=points[k],steps=max(1,Math.ceil(hypot(bx-ax,bz-az)/2));
      for(let s=k===1?0:1;s<=steps;s++)dense.push([mix(ax,bx,s/steps),mix(az,bz,s/steps)]);
    }
    const raw=dense.map(([x,z])=>farGround(x,z)),level=raw.map((_,i)=>{
      let sum=0,count=0;
      for(let o=-4;o<=4;o++){const j=clamp(i+o,0,raw.length-1);sum+=raw[j];count++}
      return sum/count;
    });
    farAlong(dense,width*.5+2,(k,x,z,d,t)=>{
      const seg=t*(dense.length-1),i=min(dense.length-2,floor(seg)),y=mix(level[i],level[i+1],seg-i);
      const w=1-smooth(width*.5,width*.5+2,d),core=1-smooth(width*.2,width*.5,d);
      H[k]=mix(H[k],y-.06*core,w*.9);
      C[k*4+3]=max(C[k*4+3],floor(255*core*(.55+.45*farNoise(x*.9,z*.9))));
      C[k*4]=floor(C[k*4]*(1-.7*core));
    });
  },
  // Ground cover within r, strongest at the middle.
  paint(x,z,r,cover,amount=1){
    const [channel,value]=farCovers[cover];
    farAround(x,z,r,(k,px,pz,d)=>{
      const w=amount*value*(1-smooth(r*.4,r,d))*(.75+.25*farNoise(px*.7,pz*.7));
      const at=k*4+channel;
      far.cover[at]=max(far.cover[at],floor(255*clamp(w)));
    });
  }
};

// ---- Geometry gathered by place: triangles fall into square cells by their middle, so
// each cell can be culled whole.
class FarTiles {
  constructor(size){
    this.size=size;this.cells=new Map();this.lastKey=NaN;this.lastCell=null;
    // Match the stream's format for a direct copy. Keep the original
    // positions alongside for cell boundaries and exact culling boxes.
    this.xyz=new Float64Array(9);this.held=new Float32Array(36);this.corner=0;
  }
  // Two million corners pass through here at load, so they wait for their triangle in
  // plain numbers: an array for each would keep the garbage collector busy for a second.
  vertex(p,n,u,v,c,m){
    const h=this.held,o=this.corner*12,x=this.xyz,t=this.corner*3;
    h[o]=x[t]=p[0];h[o+1]=x[t+1]=p[1];h[o+2]=x[t+2]=p[2];
    h[o+3]=n[0];h[o+4]=n[1];h[o+5]=n[2];
    h[o+6]=u;h[o+7]=v;h[o+8]=c[0];h[o+9]=c[1];h[o+10]=c[2];h[o+11]=m;
    if(++this.corner<3)return;
    this.corner=0;
    // A cell's key in one number; the valley spans far fewer than 2048 cells a side.
    const i=floor((x[0]+x[3]+x[6])/3/this.size),j=floor((x[2]+x[5]+x[8])/3/this.size),key=(i+1024)*2048+j+1024;
    // Neighbouring triangles usually stay in the same cell.
    if(key!==this.lastKey){
      let cell=this.cells.get(key);
      if(!cell)this.cells.set(key,cell={stream:new Stream(),lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]});
      this.lastKey=key;this.lastCell=cell;
    }
    const {stream,lo,hi}=this.lastCell;
    stream.triangle(h);
    for(let k=0;k<9;k+=3)for(let a=0;a<3;a++){
      const q=x[k+a];
      if(q<lo[a])lo[a]=q;
      if(q>hi[a])hi[a]=q;
    }
  }
}
// A stream that keeps the box round what it holds.
class BoundStream extends Stream {
  constructor(){super();this.lo=[Infinity,Infinity,Infinity];this.hi=[-Infinity,-Infinity,-Infinity]}
  vertex(p,n,u,v,c,m){
    super.vertex(p,n,u,v,c,m);
    const {lo,hi}=this;
    for(let a=0;a<3;a++){
      const q=p[a];
      if(q<lo[a])lo[a]=q;
      if(q>hi[a])hi[a]=q;
    }
  }
}

// ---- Building, inside the renderer, after the front is built.
function farBuild(){
  const n=FIELD.n,H=far.height=new Float32Array(n*n),C=far.cover=new Uint8Array(n*n*4);
  const xs=new Float64Array(n).map((_,i)=>FIELD.x0+i*FIELD.step),row=()=>new Float64Array(n);
  const rollAt=farFbmRows(xs,.011,0,0,4),swellAt=farFbmRows(xs,.043,0,0,3);
  const bumpAt=farFbmRows(xs,.19,0,0,2),driftAt=farFbmRows(xs,.07,3,-8,3);
  const ridgeAt=farFbmRows(xs,.0065,11,-4,4),peaksAt=farFbmRows(xs,.013,-5,7,3);
  const swell=row(),bump=row(),drift=row(),ridge=row(),peaks=row();
  function heightRow(j,broad){
    const z=FIELD.z0+j*FIELD.step;
    rollAt(broad,z);
    swellAt(swell,z);bumpAt(bump,z);ridgeAt(ridge,z);peaksAt(peaks,z);
    for(let i=0;i<n;i++)H[j*n+i]=farBase(xs[i],z,broad[i],swell[i],bump[i],ridge[i],peaks[i]);
  }
  // Hoarfrost needs the broad roll and the slope, so paint each row once its
  // neighbour has been built. Only two rows of the broad noise need to stay live.
  let broad=row(),nextBroad=row();
  heightRow(0,broad);
  for(let j=0;j<n;j++){
    const z=FIELD.z0+j*FIELD.step,jd=max(j-1,0),ju=min(j+1,n-1);
    if(ju>j)heightRow(ju,nextBroad);
    driftAt(drift,z);
    for(let i=0;i<n;i++){
      const hollow=clamp((broad[i]-.5)*-3+.2);
      // Frost will not lie on the steep faces of the hills; bare rock shows there instead.
      const il=max(i-1,0),ir=min(i+1,n-1);
      const slope=hypot((H[j*n+ir]-H[j*n+il])/((ir-il)*FIELD.step),(H[ju*n+i]-H[jd*n+i])/((ju-jd)*FIELD.step));
      // Three octaves of noise stay under .875, so on gentler ground than this it cannot matter.
      const bare=slope<.237?0:smooth(.5,1.05,slope+(farFbm(xs[i]*.05-6,z*.05+2,3)-.5)*.7);
      C[(j*n+i)*4]=floor(255*clamp(.18+.5*smooth(.45,.75,drift[i])+.35*hollow,0,.62)*(1-.85*bare));
      C[(j*n+i)*4+2]=floor(255*.9*bare);
    }
    const previous=broad;broad=nextBroad;nextBroad=previous;
  }
  for(const area of far.areas)if(area.shape)aside(farSeed(area.name),()=>area.shape(field));
  far.tiles=new FarTiles(32);far.glassTiles=new FarTiles(32);
  const saved=batch;
  for(const area of far.areas)if(area.build){batch=far.tiles;aside(farSeed(area.name+'/build'),area.build)}
  for(const kit of far.kits){
    kit.lods.forEach((lod,i)=>{
      // Every level of a kit draws from the same seed, so each shows the same thing.
      lod.stream=batch=new BoundStream();
      aside(farSeed('kit'+kit.index),()=>lod.build(i));
    });
    // Include silhouettes of the distant meshes as well as the near one.
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    for(const {stream} of kit.lods)for(let a=0;a<3;a++){
      lo[a]=min(lo[a],stream.lo[a]);hi[a]=max(hi[a],stream.hi[a]);
    }
    kit.bounds={lo,hi};
  }
  batch=saved;
  // Colliders and floors sorted into 8 m cells for quick lookup.
  far.grid=new Map();
  const put=(item,[x0,x1,z0,z1])=>{
    for(let i=floor(x0/8);i<=floor(x1/8);i++)for(let j=floor(z0/8);j<=floor(z1/8);j++){
      const key=i+','+j;
      if(!far.grid.has(key))far.grid.set(key,{colliders:[],floors:[]});
      far.grid.get(key)[item.fn?'floors':'colliders'].push(item);
    }
  };
  for(const c of far.colliders)put(c,c.box);
  far.wideFloors=[];
  for(const f of far.floors){
    const b=f.bounds;
    if(b&&(b[1]-b[0])*(b[3]-b[2])<160000)put(f,b);else far.wideFloors.push(f);
  }
  far.built=true;
}

// ---- Walking on the far side. feet is the height the viewer stands at now.
function farCell(x,z){return far.grid&&far.grid.get(floor(x/8)+','+floor(z/8))}
function farFloorAt(x,z,feet){
  let best=farGround(x,z);
  const top=feet+.5,cell=farCell(x,z);
  for(const list of [far.wideFloors||[],cell?cell.floors:[]])for(const f of list){
    const b=f.bounds;
    if(b&&(x<b[0]||x>b[1]||z<b[2]||z>b[3]))continue;
    const h=f.fn(x,z);
    if(h!==null&&h!==undefined&&h<=top&&h>best)best=h;
  }
  return best;
}
// Whether a body standing with its feet at y bumps into anything at (x, z).
function farBlocked(x,z,y){
  const cell=farCell(x,z);
  if(!cell)return false;
  const lo=y+.32,hi=y+1.75;
  for(const c of cell.colliders){
    if(c.y1<lo||c.y0>hi)continue;
    if(c.kind===0&&hypot(x-c.x,z-c.z)<c.r+BODY)return true;
    if(c.kind===1&&segmentDistance(x,z,c.ax,c.az,c.bx,c.bz)<c.r+BODY)return true;
    if(c.kind===2&&x>c.x0-BODY&&x<c.x1+BODY&&z>c.z0-BODY&&z<c.z1+BODY)return true;
  }
  return false;
}
// The doorway: a narrow passage over the sill while the door is open.
const farDoorway=(x,z)=>x>=-2.58&&x<=-2.02&&z>=-6.05&&z<=-5.2;
function farStandable(x,z,feet){
  if(far.door>.6&&farDoorway(x,z))return true;
  if(x<FAR_WALK.x0||x>FAR_WALK.x1||z<FAR_WALK.z0||z>FAR_WALK.z1)return false;
  const y=farFloorAt(x,z,feet);
  if(y-feet>.5)return false;
  // Deep water keeps the viewer out only over the water itself (far.waterBox): lower ground
  // elsewhere, like the ravine floor, stays walkable while the water is being mirrored.
  const box=far.waterBox;
  if(far.waterLevel!==null&&y<far.waterLevel-.45&&(!box||x>=box[0]&&x<=box[1]&&z>=box[2]&&z<=box[3]))return false;
  // On open ground, nothing steeper than 40 degrees.
  if(abs(y-farGround(x,z))<.01){
    const e=.35,dx=farGround(x+e,z)-farGround(x-e,z),dz=farGround(x,z+e)-farGround(x,z-e);
    if(hypot(dx,dz)/(2*e)>.84&&y>feet-.05)return false;
  }
  return !farBlocked(x,z,y);
}
function farWalkTo(x,z,dx,dz,feet){
  for(const [a,b] of [[x+dx,z+dz],[x+dx,z],[x,z+dz]])if(farStandable(a,b,feet))return [a,b];
  return [x,z];
}

// ---- Drawing. The terrain is a quadtree of 32 x 32 tiles over the heightfield, sampled in
// the vertex shader, with skirts hanging from every edge against cracks between levels.
const fieldVS=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
layout(location=0) in ivec3 grid;
uniform mat4 vp;
uniform sampler2D farHeight;
// One tile per grid instance. Origin, grid spacing and the spacing
// of the two normal samples on either side, all in heightmap texels.
layout(location=1) in ivec4 tile;
out vec3 P,Nw,C;
out vec2 uv;
flat out int mat;
// Drawn once for depth and once for shading, by two programs (see meshVS).
invariant gl_Position;
float height(ivec2 t){return texelFetch(farHeight,t,0).r;}
void main(){
  ivec2 t=tile.xy+grid.xy*tile.z;
  // Grid coordinates and texel steps are exact integers. Every tile
  // ends inside the texture, including its last row and column. Only
  // the four neighbours used for the normal can cross its edges.
  int e=tile.w;
  ivec2 lo=max(t-ivec2(e),ivec2(0)),hi=min(t+ivec2(e),ivec2(${FIELD.n-1}));
  float dx=height(ivec2(hi.x,t.y))-height(ivec2(lo.x,t.y));
  float dz=height(ivec2(t.x,hi.y))-height(ivec2(t.x,lo.y));
  Nw=normalize(vec3(-dx,float(e)*${(FIELD.step*2).toFixed(2)},-dz));
  vec2 xz=vec2(${FIELD.x0.toFixed(1)},${FIELD.z0.toFixed(1)})+vec2(t)*${FIELD.step.toFixed(2)};
  P=vec3(xz.x,height(t)-float(grid.z)*(.6+float(tile.z)*${(FIELD.step*1.5).toFixed(2)}),xz.y);
  C=vec3(.1);uv=P.xz;mat=3;
  gl_Position=vp*vec4(P,1.);
}`;
// Depth-only terrain vertex shader: skips the 4 neighbor height fetches used for normals
// while computing gl_Position identically to fieldVS.
const fieldPreVS=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
layout(location=0) in ivec3 grid;
uniform mat4 vp;
uniform sampler2D farHeight;
layout(location=1) in ivec4 tile;
out vec3 P;
out vec2 uv;
flat out int mat;
invariant gl_Position;
float height(ivec2 t){return texelFetch(farHeight,t,0).r;}
void main(){
  ivec2 t=tile.xy+grid.xy*tile.z;
  vec2 xz=vec2(${FIELD.x0.toFixed(1)},${FIELD.z0.toFixed(1)})+vec2(t)*${FIELD.step.toFixed(2)};
  P=vec3(xz.x,height(t)-float(grid.z)*(.6+float(tile.z)*${(FIELD.step*1.5).toFixed(2)}),xz.y);
  uv=P.xz;mat=3;
  gl_Position=vp*vec4(P,1.);
}`;
// The planes of the view volume, each [a, b, c, d] with a·x + b·y + c·z + d >= 0 inside.
function farFrustum(m){
  const planes=[];
  for(let r=0;r<3;r++){
    planes.push([m[3]+m[r],m[7]+m[4+r],m[11]+m[8+r],m[15]+m[12+r]]);
    planes.push([m[3]-m[r],m[7]-m[4+r],m[11]-m[8+r],m[15]-m[12+r]]);
  }
  return planes;
}
// Only what shows through the doorway, on the side of it away from the eye: the planes
// through the eye and each edge of the opening, and the plane of the doorway itself.
function farThroughDoor(eye){
  const c=[[PORTAL.x0,PORTAL.y0],[PORTAL.x1,PORTAL.y0],[PORTAL.x1,PORTAL.y1],[PORTAL.x0,PORTAL.y1]].map(([x,y])=>[x,y,PORTAL.z]);
  const s=eye[2]>PORTAL.z?-1:1;
  // A test point a metre beyond the sill can be OUTSIDE the projected
  // opening at oblique angles. Its actual centre stays inside every edge.
  const mid=[(PORTAL.x0+PORTAL.x1)/2,(PORTAL.y0+PORTAL.y1)/2,PORTAL.z];
  return farOpening(eye,c,mid,[0,0,s,-s*PORTAL.z]);
}
function farOpening(eye,c,mid,first){
  const planes=[first];
  for(let i=0;i<4;i++){
    let n=cross(sub(c[i],eye),sub(c[(i+1)%4],eye));
    let d=-dot(n,eye);
    if(dot(n,mid)+d<0){n=mul(n,-1);d=-d}
    planes.push([...n,d]);
  }
  return planes;
}
// What can show in still water at height y over the rectangle [x0, x1, z0, z1]: seen from
// the eye mirrored in the water, the planes through each edge of the rectangle, and the
// water's own plane. None while the eye is not above the water.
function farThroughWater(eye,[x0,x1,z0,z1],y){
  const e=[eye[0],2*y-eye[1],eye[2]];
  if(e[1]>y-.02)return [];
  const c=[[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]],mid=[(x0+x1)/2,y,(z0+z1)/2];
  return farOpening(e,c,mid,[0,1,0,-(y-.05)]);
}
// A wall or roof close to the eye can hide a large part of the
// landscape. Use actual opaque triangles from the uploaded mesh,
// including the placement of a building that occurs only once.
// A centre less than 14 m away is in this 16 m square or a neighbour.
function farScreenCell(x,z){return floor(x/16)+1024*floor(z/16)}
function farScreens(stream,screens,rows=null,reach=14){
  for(const a of stream.trianglePages()){
    const same=(i,j)=>a[i]===a[j]&&a[i+1]===a[j+1]&&a[i+2]===a[j+2];
    const point=i=>{
      const x=a[i],y=a[i+1],z=a[i+2];
      if(!rows)return [x,y,z];
      return [0,4,8].map(k=>x*rows[k]+y*rows[k+1]+z*rows[k+2]+rows[k+3]);
    };
    for(let i=0;i+72<=a.length;i+=36){
      const m=a[i+11];
      if(m!==WOOD&&m!==SLATE&&m!==ROCK&&m!==PLASTER&&m!==IRON&&m!==SHINGLE&&m!==CHAR)continue;
      if(!same(i,i+36))continue;
      // Either winding of a quad with a shared diagonal. Discard
      // small pieces before materialising any of the four corners.
      const forward=same(i+24,i+48);
      if(!forward&&!same(i+12,i+60))continue;
      const j=i+(forward?24:12);
      if(abs(a[i]-a[j])<1&&abs(a[i+1]-a[j+1])<1&&abs(a[i+2]-a[j+2])<1)continue;
      if(a[i+23]!==m||a[i+35]!==m||a[i+47]!==m||a[i+59]!==m||a[i+71]!==m)continue;
      const A=point(i),B=point(i+(forward?12:48)),C=point(j),D=point(i+(forward?60:24));
      const x=sub(B,A),y=sub(D,A),w=hypot(...x),h=hypot(...y);
      if(min(w,h)<.6||w*h<2||max(w,h)>16||abs(dot(x,y))>.0002*w*h||hypot(...sub(add(B,y),C))>.0001)continue;
      // Stay inside the rectangle, clear of seams and shared edges.
      const c=mul(add(add(A,C),add(B,D)),.25),corners=[A,B,C,D].map(p=>lerp(c,p,.96));
      const face={c,corners,u:norm(x),v:norm(y),w:w*.48,h:h*.48,n:norm(cross(x,y)),one:stream.cullable,reach2:reach*reach};
      const center=farScreenCell(c[0],c[2]);
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
        const key=center+dz*1024+dx;
        if(!screens.has(key))screens.set(key,[]);
        screens.get(key).push(face);
      }
      i+=36;
    }
  }
}
// Probe directions only rank the nearby screens. Visibility below
// depends on the complete box fitting behind a single opaque face.
function farBlockers(screens,{eye,rays,vp}){
  const nearby=screens.get(farScreenCell(eye[0],eye[2]));
  if(!nearby)return null;
  const dirs=[],picked=[];
  next:for(const r of nearby){
    const c=r.c,x=c[0]-eye[0],y=c[1]-eye[1],z=c[2]-eye[2];
    if(x*x+y*y+z*z>=r.reach2)continue;
    const n=r.n,d=x*n[0]+y*n[1]+z*n[2];
    if(abs(d)<.16||r.one&&d>0)continue;
    // Neither the eye nor its near plane can cut the rectangle.
    for(const p of r.corners)if(p[0]*vp[3]+p[1]*vp[7]+p[2]*vp[11]+vp[15]<.1)continue next;
    if(!dirs.length)for(let j=-3;j<=3;j+=2)for(let i=-3;i<=3;i+=2)
      dirs.push([0,1,2].map(k=>rays[k+6]+(rays[k]*i+rays[k+3]*j)*.25));
    const p=sub(eye,c),a=dot(p,r.u),b=dot(p,r.v);
    let cover=0;
    for(let i=0;i<16;i++){
      const dir=dirs[i],t=d/dot(n,dir);
      if(t>0&&abs(a+t*dot(dir,r.u))<r.w&&abs(b+t*dot(dir,r.v))<r.h)cover|=1<<i;
    }
    if(cover&(cover-1))picked.push({r,d,cover});
  }
  if(!picked.length)return null;
  const blockers=[];
  // Favour screens covering different parts of the view. Never join
  // them across a gap, even if it looks narrower than a pixel.
  let seen=0;
  for(let i=0;i<3;i++){
    let best=null,score=1;
    for(const p of picked){
      let size=0;
      for(let left=p.cover&~seen;left;left&=left-1)size++;
      if(size>score||best&&size===score&&abs(p.d)<abs(best.d)){best=p;score=size}
    }
    if(!best)break;
    seen|=best.cover;
    const {r,d}=best,n=d>0?r.n:mul(r.n,-1);
    const cut=farOpening(eye,r.corners,r.c,[...n,-dot(n,r.c)-.015]);
    for(let j=1;j<cut.length;j++){
      const p=cut[j];p[3]-=.012*hypot(p[0],p[1],p[2]);
    }
    blockers.push(cut);
  }
  return blockers;
}
// Five planes per wall after the six view planes. A box inside
// all five is hidden. A partial cut passes only those boundaries
// to its children. A box outside leaves this wall out of the walk.
function farBlockedMask(B,o,mask){
  let cut=0;
  for(let i=6;mask&&i<cull.n;i+=5){
    const part=mask&(31<<i);
    if(!part)continue;
    const c=cullCutMask(B,o,part);
    if(!c)return -1;
    if(c>0)cut|=c;
    mask^=part;
  }
  return cut;
}
function farHidden(blockers,x0,y0,z0,x1,y1,z1){
  next:for(let k=0;k<blockers.length;k++){
    const cut=blockers[k];
    for(let i=0;i<5;i++){
      const p=cut[i],a=p[0],b=p[1],c=p[2];
      if(a*(a>0?x0:x1)+b*(b>0?y0:y1)+c*(c>0?z0:z1)+p[3]<=0)continue next;
    }
    return true;
  }
  return false;
}
function farOutside(planes,lo,hi){
  return farBoxOutside(planes,lo[0],lo[1],lo[2],hi[0],hi[1],hi[2]);
}
function farBoxOutside(planes,x0,y0,z0,x1,y1,z1){
  for(let i=0;i<planes.length;i++){
    const p=planes[i],a=p[0],b=p[1],c=p[2];
    if(a*(a>0?x1:x0)+b*(b>0?y1:y0)+c*(c>0?z1:z0)+p[3]<0)return true;
  }
  return false;
}
// Keeps the n lowest-scored of what it is offered, lowest first, in at (each an index the
// caller gave). Equal scores stay in the order they came, as a stable sort of all of them
// cut off after n would leave them.
function farNearest(n){
  const score=new Float64Array(n),at=new Int32Array(n);
  return {count:0,at,offer(value,index){
    let j=this.count;
    if(j===n&&!(value<score[n-1]))return;
    for(;j>0&&value<score[j-1];j--)if(j<n){score[j]=score[j-1];at[j]=at[j-1]}
    score[j]=value;at[j]=index;
    if(this.count<n)this.count++;
  }};
}
function appendInstances(r,first,count){
  const last=r.length-2;
  if(last>=0&&r[last]+r[last+1]===first)r[last+1]+=count;
  else r.push(first,count);
}
// Boxes around clusters of vertices, shared by all copies of this mesh.
// They stay in local space and do not affect which level of detail a
// cell uses. A triangle can span boxes, so reject only when every box
// lies beyond one and the same plane.
function farLodHull(stream){
  const {lo,hi}=stream;
  const x0=(lo[0]*2+hi[0])/3,x1=(lo[0]+hi[0]*2)/3;
  const y0=(lo[1]*2+hi[1])/3,y1=(lo[1]+hi[1]*2)/3;
  const z0=(lo[2]*2+hi[2])/3,z1=(lo[2]+hi[2]*2)/3;
  const cells=[];
  stream.finishPage();
  for(const p of stream.parts)for(let v=0;v<p.length;v+=12){
    const x=p[v],y=p[v+1],z=p[v+2];
    const k=(x<x0?0:x<x1?1:2)+(y<y0?0:y<y1?3:6)+(z<z0?0:z<z1?9:18);
    const b=cells[k]??=[x,y,z,x,y,z];
    b[0]=min(b[0],x);b[1]=min(b[1],y);b[2]=min(b[2],z);
    b[3]=max(b[3],x);b[4]=max(b[4],y);b[5]=max(b[5],z);
  }
  return new Float32Array(cells.flat());
}
// Pull a grazing plane back through the instance rows once, including
// the same three millimetres of clearance as includePlacement.
function farHullOutside(mask,B,R,o){
  // Refine only against the six view planes. Water ripples can sample
  // just outside the projected shore, so keep the old box tests for
  // the extra water and doorway planes.
  mask&=63;
  const P=cull.p;
  while(mask){
    const bit=mask&-mask,j=4*(31-Math.clz32(bit));
    const a=P[j],b=P[j+1],c=P[j+2];
    const x=a*R[o]+b*R[o+4]+c*R[o+8],y=a*R[o+1]+b*R[o+5]+c*R[o+9],z=a*R[o+2]+b*R[o+6]+c*R[o+10];
    const d=a*R[o+3]+b*R[o+7]+c*R[o+11]+P[j+3]+.003*(abs(a)+abs(b)+abs(c));
    const X=x>0?3:0,Y=y>0?4:1,Z=z>0?5:2;
    let i=0;
    while(i<B.length&&x*B[i+X]+y*B[i+Y]+z*B[i+Z]+d<0)i+=6;
    if(i===B.length)return true;
    mask-=bit;
  }
  return false;
}
// A building placed just once can use the same range tests as a tile.
// Pull the view into the building's local axes, allowing the same three
// millimetres of clearance as the whole-instance test above.
function farLocalPlanes(planes,R,out){
  for(let i=0;i<planes.length;i++){
    const p=planes[i],a=p[0],b=p[1],c=p[2],q=out[i];
    q[0]=a*R[0]+b*R[4]+c*R[8];
    q[1]=a*R[1]+b*R[5]+c*R[9];
    q[2]=a*R[2]+b*R[6]+c*R[10];
    q[3]=a*R[3]+b*R[7]+c*R[11]+p[3]+.003*(abs(a)+abs(b)+abs(c));
  }
  return out;
}
// Only descend to individual copies at a cell's visible edge. The parent
// keeps its original LOD, mirror classification and submission order.
function visibleInstances(r,first,count,boxes,mask=cullPlaneMask(),hull=null,data=null,hidden=0){
  for(let i=first;i<first+count;i++){
    const cut=cullCutMask(boxes,i*6,mask);
    if(cut<0||hidden&&farBlockedMask(boxes,i*6,hidden)<0)continue;
    if(!cut||!hull||!farHullOutside(cut,hull,data,i*12))appendInstances(r,i,1);
  }
}
// The level of detail of the box at o in B seen from p, an index into lods or -1 for none:
// by its nearest point, or with farthest set by its farthest corner. The distance is
// worked out here, as farBoxDistance and farBoxFarthest work it out, and never handed on:
// a number passed from one function to the next costs an allocation each time.
function farLod(lods,p,B,o,farthest){
  let dx,dy,dz;
  if(farthest){
    dx=max(abs(p[0]-B[o]),abs(p[0]-B[o+3]));dy=max(abs(p[1]-B[o+1]),abs(p[1]-B[o+4]));dz=max(abs(p[2]-B[o+2]),abs(p[2]-B[o+5]));
  }else{
    dx=max(B[o]-p[0],0,p[0]-B[o+3]);dy=max(B[o+1]-p[1],0,p[1]-B[o+4]);dz=max(B[o+2]-p[2],0,p[2]-B[o+5]);
  }
  const d=sqrt(dx*dx+dy*dy+dz*dz);
  for(let i=0;i<lods.length;i++)if(d<=lods[i].until)return i;
  return -1;
}
// Whether the box lies wholly inside the planes.
function farInside(planes,lo,hi){
  for(let i=0;i<planes.length;i++){
    const p=planes[i],a=p[0],b=p[1],c=p[2];
    if(a*(a>0?lo[0]:hi[0])+b*(b>0?lo[1]:hi[1])+c*(c>0?lo[2]:hi[2])+p[3]<0)return false;
  }
  return true;
}
// The distance from p to the farthest corner of the box.
function farBoxFarthest(p,lo,hi){
  const dx=max(abs(p[0]-lo[0]),abs(p[0]-hi[0])),dy=max(abs(p[1]-lo[1]),abs(p[1]-hi[1])),dz=max(abs(p[2]-lo[2]),abs(p[2]-hi[2]));
  return sqrt(dx*dx+dy*dy+dz*dz);
}
function farBoxDistance(p,lo,hi){
  const dx=max(lo[0]-p[0],0,p[0]-hi[0]),dy=max(lo[1]-p[1],0,p[1]-hi[1]),dz=max(lo[2]-p[2],0,p[2]-hi[2]);
  return sqrt(dx*dx+dy*dy+dz*dz);
}

// Gather disjoint runs into a single instance buffer. Each selection is
// queued once per view and its final offset is set by upload(), before drawing.
function farInstanceBatch(gl,size=1<<22){
  const buffer=gl.createBuffer(),gathered=[];
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,size,gl.STREAM_DRAW);
  let rows=new Float32Array(1<<14),at=0,bytes=0,fresh=0,generation=0;
  function queue(kit,l,r,cross=false,shadow=false,mirrorY=null){
    let total=0;
    for(let i=1;i<r.length;i+=2)total+=r[i];
    // The main view, both reflection groups and the shadow pass can
    // remember four selections independently. A jittered projection
    // often alternates between the same rows at a frustum edge.
    const slots=kit.lods[l].selections??=[];
    const slot=shadow?3:mirrorY===null?0:cross?2:1;
    const recent=slots[slot]??=[];
    let first=-1,last;
    for(let j=0;j<recent.length;j++){
      last=recent[j];
      if(last.generation!==generation||last.runs.length!==r.length)continue;
      let i=0;
      while(i<r.length&&last.runs[i]===r[i])i++;
      if(i===r.length){first=last.first;break}
    }
    if(first<0){
      last=recent.length<4?{generation:-1,first:0,runs:[]}:recent.pop();
      recent.unshift(last);fresh+=total*48;
    }
    const d=[kit,l,buffer,first,total,cross];
    gathered.push(d,r,last);bytes+=total*48;
    return d;
  }
  function upload(){
    if(!fresh){gathered.length=0;bytes=0;return}
    // Reused rows need no free space. If new selections force a wrap,
    // all queued rows must be reissued together in the new store.
    if(at+fresh>size){
      size=max(size,bytes*2);at=0;generation++;fresh=bytes;
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,size,gl.STREAM_DRAW);
    }
    // Stage all disjoint runs in order and upload once per pass. Most runs are a copy or
    // two at a cell's edge: those are moved number by number, without a view made for each.
    if(rows.byteLength<fresh)rows=new Float32Array(max(fresh/4,rows.length*2));
    let offset=0;
    for(let g=0;g<gathered.length;g+=3){
      const d=gathered[g],r=gathered[g+1],last=gathered[g+2],data=d[0].data;
      if(last.generation===generation&&d[3]>=0)continue;
      d[3]=last.first=at/48+offset/12;
      last.generation=generation;
      last.runs.length=r.length;
      for(let i=0;i<r.length;i+=2){
        last.runs[i]=r[i];last.runs[i+1]=r[i+1];
        const from=r[i]*12,length=r[i+1]*12;
        if(length>192)rows.set(data.subarray(from,from+length),offset);
        else for(let k=0;k<length;k++)rows[offset+k]=data[from+k];
        offset+=length;
      }
    }
    if(offset){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER,at,rows,0,offset);
      at+=offset*4;
    }
    gathered.length=0;bytes=fresh=0;
  }
  return {buffer,queue,upload};
}

// Sets up the far side's drawing in the renderer's context. tools carries the renderer's
// program(), target(), texture() and its depth-only program.
function farRenderer(gl,{program,target,texture,useDepth,leaves,drawSome,shadowSize,bind}){
  const n=FIELD.n,tex2=gl.TEXTURE_2D;
  const useField=program(fieldVS,farFieldFS),useFieldDepth=program(fieldPreVS,prepassPureFS);
  const useFieldPrePure=program(fieldPreVS,prepassPureFS),useFieldPreMirrorY=program(fieldPreVS,prepassMirrorYFS),useFieldPreClip=program(fieldPreVS,prepassClipFS);
  const useFarPrePure=program(farPreVS,prepassPureFS),useFarPreMirrorY=program(farPreClipVS,prepassMirrorYFS),useFarPreAlpha=program(farPreClipVS,prepassAlphaFS),useFarPreClip=program(farPreClipVS,prepassClipFS);
  const useFarOpaque=program(farMeshVS,farOpaqueFS),useFarCutout=program(farMeshVS,farCutoutFS);
  const useFarActorPrePure=program(meshVS,prepassPureFS),useFarActorPreMirrorY=program(meshVS,prepassMirrorYFS),useFarActorPreClip=program(meshVS,prepassClipFS);
  const useFarActorOpaque=program(meshVS,farOpaqueFS),useFarActorCutout=program(meshVS,farCutoutFS);
  // Plain streams leave the instance rows off: hold them at the identity.
  gl.vertexAttrib4f(4,1,0,0,0);gl.vertexAttrib4f(5,0,1,0,0);gl.vertexAttrib4f(6,0,0,1,0);
  const heightMap=texture(tex2,gl.NEAREST);
  gl.texImage2D(tex2,0,gl.R32F,n,n,0,gl.RED,gl.FLOAT,far.height);
  const coverMap=texture(tex2,gl.LINEAR_MIPMAP_LINEAR);
  gl.texImage2D(tex2,0,gl.RGBA8,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,far.cover);
  gl.generateMipmap(tex2);
  const contactMap=texture(tex2,gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(tex2,0,gl.R8,n,n,0,gl.RED,gl.UNSIGNED_BYTE,groundContacts(far.colliders));
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
  // One grid serves every tile: 33 x 33 points, and a skirt along each edge.
  // Grid indices and skirt flags fit in bytes. Pad to four for alignment.
  const verts=[],index=[],bottom=[];
  const id=(i,j,s)=>{verts.push(i,j,s,1);return verts.length/4-1};
  for(let j=0;j<=32;j++)for(let i=0;i<=32;i++)id(i,j,0);
  const g=(i,j)=>j*33+i;
  // Adjacent skirt segments share their lower corners, just as they do
  // their upper ones. This includes the four turns round the tile.
  const lower=(i,j)=>bottom[g(i,j)]??=id(i,j,1);
  for(let j=0;j<32;j++)for(let i=0;i<32;i++)index.push(g(i,j),g(i,j+1),g(i+1,j+1),g(i,j),g(i+1,j+1),g(i+1,j));
  const edges=[[k=>[k,0],k=>[k+1,0]],[k=>[32,k],k=>[32,k+1]],[k=>[32-k,32],k=>[31-k,32]],[k=>[0,32-k],k=>[0,31-k]]];
  const shadowSkirt=[];
  for(const [from,to] of edges)for(let k=0;k<32;k++){
    const a=g(...from(k)),b=g(...to(k)),a2=lower(...from(k)),b2=lower(...to(k));
    shadowSkirt.push(a,a2,b2,a,b2,b);
    index.push(a,a2,b2,a,b2,b,a,b2,a2,a,b,b2);
  }
  // Main and reflected views cull opposite faces, but the shadow
  // bake draws both. Give it a single copy of each skirt triangle
  // before the shared top. Keep the shaded range in its original order.
  const tileCount=index.length,tileStart=shadowSkirt.length*2;
  const shadowCount=tileCount-shadowSkirt.length;
  index.unshift(...shadowSkirt);
  const tileVAO=gl.createVertexArray();gl.bindVertexArray(tileVAO);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Int8Array(verts),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribIPointer(0,4,gl.BYTE,4,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(index),gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  // Every visible tile is one instance of the same grid.
  const tileRows={buffer:gl.createBuffer(),size:1<<15,at:0,generation:0};
  gl.bindBuffer(gl.ARRAY_BUFFER,tileRows.buffer);gl.bufferData(gl.ARRAY_BUFFER,tileRows.size,gl.STREAM_DRAW);
  gl.bindVertexArray(tileVAO);
  gl.enableVertexAttribArray(1);gl.vertexAttribDivisor(1,1);
  gl.bindVertexArray(null);
  // The lowest and highest ground in every 16 m block, and in every larger block above it.
  const pyramid=[];
  {
    let size=32,lo=new Float32Array(size*size),hi=new Float32Array(size*size);
    for(let b=0;b<size;b++)for(let a=0;a<size;a++){
      let l=Infinity,h=-Infinity;
      for(let j=b*32;j<=b*32+32;j++)for(let i=a*32;i<=a*32+32;i++){const y=far.height[j*n+i];l=min(l,y);h=max(h,y)}
      lo[b*size+a]=l;hi[b*size+a]=h;
    }
    pyramid.push({size,lo,hi});
    while(size>1){
      const s2=size/2,l2=new Float32Array(s2*s2),h2=new Float32Array(s2*s2);
      for(let b=0;b<s2;b++)for(let a=0;a<s2;a++){
        const q=[(2*b)*size+2*a,(2*b)*size+2*a+1,(2*b+1)*size+2*a,(2*b+1)*size+2*a+1];
        l2[b*s2+a]=min(...q.map(k=>lo[k]));h2[b*s2+a]=max(...q.map(k=>hi[k]));
      }
      size=s2;lo=l2;hi=h2;pyramid.push({size,lo,hi});
    }
  }
  // Each pass visits at most 32 x 32 leaves. Pack instances directly into
  // reusable rows, keeping the two sides of the reflection clip in visit order.
  function tileBatch(){
    return {data:new Int16Array(32*32*4),count:0};
  }
  const safeTiles=tileBatch(),crossTiles=tileBatch();
  // Keep one list for each of the main view, reflection and shadow map.
  const tileLists=Array.from({length:3},()=>({generation:-1,at:0,words:[]}));
  function tiles(eye,planes,detail=1.7,smallest=16,mirrorY=null,blockers=null){
    safeTiles.count=crossTiles.count=0;
    const [ex,ey,ez]=eye;
    (function visit(level,a,b){
      const p=pyramid[level],size=FIELD.size/p.size;
      const x0=FIELD.x0+a*size,z0=FIELD.z0+b*size,idx=b*p.size+a;
      const x1=x0+size,z1=z0+size,y0=p.lo[idx]-2,y1=p.hi[idx]+.5;
      if(planes&&farBoxOutside(planes,x0,y0,z0,x1,y1,z1))return;
      // The skirt of a coarse tile can extend below the LOD bound.
      if(blockers){
        const skirt=p.lo[idx]-(.6+size*1.5/32);
        if(farHidden(blockers,x0,min(y0,skirt),z0,x1,y1,z1))return;
      }
      if(size>smallest){
        const dx=max(x0-ex,0,ex-x1),dy=max(y0-ey,0,ey-y1),dz=max(z0-ez,0,ez-z1);
        if(sqrt(dx*dx+dy*dy+dz*dz)<size*detail){
          visit(level-1,a*2,b*2);visit(level-1,a*2+1,b*2);visit(level-1,a*2,b*2+1);visit(level-1,a*2+1,b*2+1);
          return;
        }
      }
      const batch=mirrorY!==null&&y0<mirrorY?crossTiles:safeTiles;
      // All tile sizes are integer multiples of 32 texels. These
      // four signed shorts address the entire 1025 x 1025 field.
      const k=batch.count++*4,s=size/(32*FIELD.step);
      batch.data[k]=a*32*s;batch.data[k+1]=b*32*s;
      batch.data[k+2]=s;batch.data[k+3]=min(s,4);
    })(pyramid.length-1,0,0);
    // Both groups fit in one batch. Compare the complete rows before
    // reusing their GPU offsets.
    const last=tileLists[mirrorY!==null?1:smallest===16?0:2];
    const rows=safeTiles.data,split=safeTiles.count*4,length=split+crossTiles.count*4;
    for(let i=split;i<length;i++)rows[i]=crossTiles.data[i-split];
    let same=0;
    if(last.generation===tileRows.generation&&last.words.length===length){
      while(same<length&&last.words[same]===rows[same])same++;
    }
    if(same<length){
      const bytes=length*2;
      gl.bindBuffer(gl.ARRAY_BUFFER,tileRows.buffer);
      if(tileRows.at+bytes>tileRows.size){
        tileRows.at=0;tileRows.generation++;
        gl.bufferData(gl.ARRAY_BUFFER,tileRows.size,gl.STREAM_DRAW);
      }
      gl.bufferSubData(gl.ARRAY_BUFFER,tileRows.at,rows,0,length);
      last.at=tileRows.at;last.generation=tileRows.generation;tileRows.at+=bytes;
      last.words.length=length;
      for(let i=same;i<length;i++)last.words[i]=rows[i];
    }
    return [[last.at,safeTiles.count],[last.at+split*2,crossTiles.count]];
  }
  let tileOffset=-1;
  function drawTiles([offset,count],shadow=false){
    if(!count)return;
    gl.bindVertexArray(tileVAO);
    if(tileOffset!==offset){
      gl.bindBuffer(gl.ARRAY_BUFFER,tileRows.buffer);
      gl.vertexAttribIPointer(1,4,gl.SHORT,8,offset);
      tileOffset=offset;
    }
    gl.drawElementsInstanced(gl.TRIANGLES,shadow?shadowCount:tileCount,gl.UNSIGNED_SHORT,shadow?0:tileStart,count);
  }
  // A large tile can contain a whole building. Keep its original order
  // and material classification, but skip parts outside the view.
  const cells=[...far.tiles.cells.values()],glassCells=[...far.glassTiles.cells.values()];
  const split=s=>s.chunk(2.5,null,.08,128,.003);
  const screens=new Map();
  for(const c of cells){
    farScreens(c.stream,screens);
    // Water can sample just beyond the edges of the projected shore.
    // Keep wider ranges through water and the doorway.
    if(c.stream.count>12288){
      const s=c.stream;
      s.chunk(6);
      const {cellSpan,groupSpan,cellBox,groupBox,count,visiblePass}=s;
      c.wide={cellSpan,groupSpan,cellBox,groupBox,count,visiblePass};
    }
    if(c.stream.count>3072)split(c.stream);
  }
  for(const c of [...cells,...glassCells]){
    c.full=[0,c.stream.count];
    c.stream.upload(gl);
  }
  function cellRanges(c,planes){
    if(!c.stream.count)return null;
    if(!planes)return c.full;
    if(farOutside(planes,c.lo,c.hi))return null;
    const s=planes.length>6?c.wide:c.stream;
    if(!s||!s.groupSpan||farInside(planes,c.lo,c.hi))return c.full;
    // These tiles already have separate draws. Only shorten the
    // joins for a plain view, leaving the water and door cuts alone.
    const gap=planes.length>6?4096:drawSome.maxGap;
    const ranges=s.visiblePass(planes,-1,-Infinity,null,gap)[0];
    return ranges.length?ranges:null;
  }
  // Kits: each level of detail shares the kit's instance buffer. The copies are sorted by
  // 16 m cell along a Z-order curve, so every square block of cells is one run of the
  // buffer, and a quadtree over the cells finds the largest blocks that lie wholly in view
  // at one level of detail: each such block is one draw, and runs that meet are joined.
  // Every copy still shows at the level its own cell's distance picks, as cell by cell.
  const gather=farInstanceBatch(gl);
  for(const kit of far.kits){
    const byCell=new Map();
    for(const pl of kit.places){
      // 16 m leaf cells keep frustum culling and LOD switching tight without dropping quality.
      const key=zOrder(floor(pl.x/16)+512,floor(pl.z/16)+512);
      let cell=byCell.get(key);
      if(!cell)byCell.set(key,cell={key,list:[]});
      cell.list.push(pl);
    }
    const data=new Float32Array(max(1,kit.places.length)*12);
    const boxes=kit.boxes=kit.places.length>byCell.size?new Float32Array(kit.places.length*6):null;
    let k=0,nodes=[];
    for(const {key,list} of [...byCell.values()].sort((a,b)=>a.key-b.key)){
      const cell={key,first:k,count:list.length,lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity],kids:null};
      for(const pl of list){
        data.set(pl.rows,k*12);
        includePlacement(cell,kit.bounds,pl.rows,boxes,k*6);
        k++;
      }
      nodes.push(cell);
    }
    // Up the tree: four cells to a block, four blocks to the next, until one holds them all.
    while(nodes.length>1){
      const up=[];
      for(const n of nodes){
        const key=n.key>>>2,last=up[up.length-1];
        if(last&&last.key===key){
          last.kids.push(n);last.count+=n.count;
          for(let a=0;a<3;a++){last.lo[a]=min(last.lo[a],n.lo[a]);last.hi[a]=max(last.hi[a],n.hi[a])}
        }else up.push({key,first:n.first,count:n.count,lo:n.lo.slice(),hi:n.hi.slice(),kids:[n]});
      }
      nodes=up;
    }
    // A one-child block has the exact bounds and instance range of its
    // child. Skip such chains in the tree walked by every pass.
    const order=[];
    function number(node){
      while(node.kids&&node.kids.length===1)node=node.kids[0];
      node.at=6*order.length;
      order.push(node);
      if(node.kids)node.kids=node.kids.map(number);
      return node;
    }
    kit.root=nodes.length?number(nodes[0]):null;
    kit.nodeBox=new Float64Array(6*order.length);
    for(const node of order){
      kit.nodeBox.set(node.lo,node.at);kit.nodeBox.set(node.hi,node.at+3);
      node.lo=node.hi=null;
    }
    kit.data=data;
    // All transforms now live in buffer order. Release the construction
    // objects and their individual 12-float arrays.
    kit.places.length=0;
    // Dense ground cover nearly always draws disjoint runs. Use the
    // same staging buffer for its occasional single run too, instead
    // of keeping another full copy of every placement on the GPU.
    if(data.byteLength>256*1024)kit.instances=gather.buffer;
    else{
      kit.instances=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,kit.instances);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    }
    for(const lod of kit.lods){
      lod.hull=farLodHull(lod.stream);
      if(k===1){
        // The screen is valid only within the range of the near model.
        if(lod===kit.lods[0]&&lod.until>.01)farScreens(lod.stream,screens,data,min(14,lod.until-.01));
        if(lod.stream.count>3072)split(lod.stream);
      }
      lod.stream.upload(gl);
      gl.bindVertexArray(lod.stream.vao);gl.bindBuffer(gl.ARRAY_BUFFER,kit.instances);
      for(let i=0;i<3;i++){
        gl.enableVertexAttribArray(4+i);gl.vertexAttribPointer(4+i,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(4+i,1);
      }
      lod.rowBuffer=kit.instances;lod.rowFirst=0;
      gl.bindVertexArray(null);
    }
  }
  const localPlanes=Array.from({length:6},()=>[0,0,0,0]);
  const buildingGap=drawSome.multi?drawSome.maxGap:8192;
  function drawRun(d){
    const lod=d[0].lods[d[1]],buffer=d[2],first=d[3];
    // Only a single fixed copy can carry ranges. Its VAO always
    // points at the first and only set of placement attributes.
    if(d[6]){drawSome(lod.stream,d[6]);return}
    gl.bindVertexArray(lod.stream.vao);
    // The VAO remembers both the buffer and offset of each row. Depth
    // and colour usually consume the very same instance run.
    if(lod.rowBuffer!==buffer||lod.rowFirst!==first){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      for(let i=0;i<3;i++)gl.vertexAttribPointer(4+i,4,gl.FLOAT,false,48,first*48+i*16);
      lod.rowBuffer=buffer;lod.rowFirst=first;
    }
    lod.stream.drawInstances(gl,d[4]);
  }
  // The runs of copies a pass finds in a kit, by level of detail: those clear of the mirror
  // and those that cross it. Each kit keeps its own lists from one pass to the next.
  for(const kit of far.kits)kit.runs=[kit.lods.map(()=>[]),kit.lods.map(()=>[])];
  // Draws hold [kit, level, buffer, first, count, crossMirror, optional index ranges].
  function kitDraws(eye,planes,shadow=false,mirrorY=null,blockers=null){
    const draws=[];
    let kit,lods,B,runsSafe,runsCross;
    const ex=eye[0],ey=eye[1],ez=eye[2];
    const tests=blockers?planes.concat(...blockers):planes;
    if(tests)cullBy(tests);
    const active=blockers?63:planes?cullPlaneMask():0;
    const covered=blockers?cullPlaneMask()&~63:0;
    // One walk and one tally serve every kit, working on whichever is current. The walk
    // works out farLod's two distances in place: it is the far side's busiest loop.
    const visit=(n,mask,hidden)=>{
      const o=n.at;
      if(mask){mask=cullCutMask(B,o,mask);if(mask<0)return}
      if(hidden){hidden=farBlockedMask(B,o,hidden);if(hidden<0)return}
      let dx=max(B[o]-ex,0,ex-B[o+3]),dy=max(B[o+1]-ey,0,ey-B[o+4]),dz=max(B[o+2]-ez,0,ez-B[o+5]);
      let d=sqrt(dx*dx+dy*dy+dz*dz),l=0;
      while(l<lods.length&&!(d<=lods[l].until))l++;
      if(l===lods.length)return; // Even the nearest point of this subtree is out of range.
      const allSafe=mirrorY===null||B[o+1]>=mirrorY;
      let descend=n.kids&&(mask||hidden||!allSafe);
      if(n.kids&&!descend){
        // One level of detail for the whole of it only if its farthest corner agrees.
        dx=max(abs(ex-B[o]),abs(ex-B[o+3]));dy=max(abs(ey-B[o+1]),abs(ey-B[o+4]));dz=max(abs(ez-B[o+2]),abs(ez-B[o+5]));
        d=sqrt(dx*dx+dy*dy+dz*dz);
        descend=d>lods[l].until;
      }
      if(descend){
        const kids=n.kids;
        // A split for distance or mirror height alone needs no more plane tests.
        for(let c=0;c<kids.length;c++)visit(kids[c],mask,hidden);
        return;
      }
      const r=(allSafe?runsSafe:runsCross)[l];
      if(mask||hidden){
        if(n.count>1){visibleInstances(r,n.first,n.count,kit.boxes,mask,lods[l].hull,kit.data,hidden);return}
        if(farHullOutside(mask,lods[l].hull,kit.data,n.first*12))return;
      }
      appendInstances(r,n.first,n.count);
    };
    const emit=(runs,cross)=>{
      for(let l=0;l<runs.length;l++){
        const r=runs[l];
        if(!r.length||!lods[l].stream.count)continue;
        if(r.length===2&&kit.instances!==gather.buffer){draws.push([kit,l,kit.instances,r[0],r[1],cross]);continue}
        draws.push(gather.queue(kit,l,r,cross,shadow,mirrorY));
      }
    };
    for(let ki=0;ki<far.kits.length;ki++){
      kit=far.kits[ki];
      const root=kit.root;
      if((shadow&&!kit.shadow)||!root)continue;
      lods=kit.lods;B=kit.nodeBox;
      // Fast path for single-cell kits (many unique buildings/props): one box test, no runs.
      if(!root.kids&&!kit.boxes){
        const mask=cullCutMask(B,root.at,active);
        if(mask<0)continue;
        if(covered&&farBlockedMask(B,root.at,covered)<0)continue;
        const l=farLod(lods,eye,B,root.at,false);
        if(l<0||!lods[l].stream.count)continue;
        if(mask&&farHullOutside(mask,lods[l].hull,kit.data,root.first*12))continue;
        const d=[kit,l,kit.instances,root.first,root.count,mirrorY!==null&&B[root.at+1]<mirrorY];
        const s=lods[l].stream;
        if(mask&&s.groupSpan&&planes.length===6){
          const local=farLocalPlanes(planes,kit.data,localPlanes);
          const ranges=s.visiblePass(local,-1,-Infinity,null,buildingGap)[0];
          cullBy(tests); // resume the kit walk in world space
          if(!ranges.length)continue;
          if(ranges.length>2||ranges[1]!==s.count)d.push(ranges);
        }
        draws.push(d);
        continue;
      }
      runsSafe=kit.runs[0];runsCross=mirrorY!==null?kit.runs[1]:null;
      for(let l=0;l<lods.length;l++){runsSafe[l].length=0;if(runsCross)runsCross[l].length=0}
      visit(root,active,covered);
      emit(runsSafe,false);
      if(runsCross)emit(runsCross,true);
    }
    gather.upload();
    return draws;
  }
  // A static caster needs only its positions, unless a glowing
  // or cutout surface has to discard some of the shadow fragments.
  const masked=s=>s.cutout||s.glow;
  const plainCells=[],maskedCells=[];
  for(const c of cells)(masked(c.stream)?maskedCells:plainCells).push(c);
  function drawCells(list,planes){
    for(const c of list){
      const ranges=cellRanges(c,planes);
      if(ranges)drawSome(c.stream,ranges);
    }
  }
  function drawPlanned(list){
    for(let i=0;i<list.length;i+=2)drawSome(list[i],list[i+1]);
  }
  const farActors=Object.values(actors).filter(a=>a.region===1);
  for(const a of farActors)a.upload(gl);
  // The moon's shadow over 128 m round a point near the viewer, baked again as they move.
  let shadowMap=null,shadowAt=null,shadowVP=null;
  const ident=turnAbout([0,0,0],0);
  function bake(center){
    if(!shadowMap)shadowMap=target(shadowSize,shadowSize,true);
    shadowAt=center;
    shadowVP=product(ortho(66,50,1,900),view(at(center,farMoon,420),center));
    // Keep the shadow texel grid fixed in world space when the map recentres.
    for(const i of [12,13])shadowVP[i]=Math.round(shadowVP[i]*shadowMap.w*.5)*2/shadowMap.w;
    bind(shadowMap);
    // Without the depth test nothing is written to the map, and the frame before left it off.
    gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
    const planes=farFrustum(shadowVP);
    const p={leaves,vp:shadowVP,clock:0,region:1,uModel:ident,farHeight:heightMap};
    useFieldDepth(p);
    drawTiles(tiles(center,planes,.9,32)[0],true);
    const draws=kitDraws(center,planes,true);
    useFarPrePure(p);
    drawCells(plainCells,planes);
    for(const d of draws)if(!masked(d[0].lods[d[1]].stream))drawRun(d);
    useDepth(p);
    drawCells(maskedCells,planes);
    for(const d of draws)if(masked(d[0].lods[d[1]].stream))drawRun(d);
    for(const a of farActors)if(a.castShadow){useDepth.only({uModel:a.model});a.stream.draw(gl)}
    gl.bindVertexArray(null);
  }
  // The uniforms the far side adds to every scene pass.
  const lightPos=new Float32Array(48),lightColor=new Float32Array(48);
  const airPos=new Float32Array(48),airColor=new Float32Array(48);
  const roomLo=new Float32Array(12).fill(1e5),roomHi=new Float32Array(12).fill(1e5);
  const roomPitch=new Float32Array(12);
  // Wall linings can sit exactly at a room boundary. Interpolated
  // positions then fall alternately inside and outside, stippling
  // the plaster with skylight. Include a millimetre of wall in the
  // light test only. Audio and room selection use the original boxes.
  const litRooms=far.rooms.map(({lo,hi,pitch})=>({
    lo:lo.map(x=>x-.001),hi:hi.map(x=>x+.001),pitch
  }));
  // Cover texels are centred on grid vertices, including both boundary rows.
  const bounds=[FIELD.x0-FIELD.step*.5,FIELD.z0-FIELD.step*.5,1/(n*FIELD.step),1/(n*FIELD.step)];
  const unlit={farMoon,farAirCount:0,'farAirPos[0]':airPos,'farAirColor[0]':airColor};
  // The 12 lights and 4 rooms a frame shades with are picked straight into these, lowest
  // score first, rather than from a sorted list of every candidate.
  const lightPick=farNearest(12),roomPick=farNearest(4);
  function uniforms(eye,forward,planes,mirrorPlanes){
    const inAny=(x0,y0,z0,x1,y1,z1)=>!planes||!farBoxOutside(planes,x0,y0,z0,x1,y1,z1)||
      (mirrorPlanes&&!farBoxOutside(mirrorPlanes,x0,y0,z0,x1,y1,z1));
    lightPick.count=0;
    for(let i=0;i<far.lights.length;i++){
      const l=far.lights[i];
      if(l.gain<=0)continue;
      const r=l.radius,p=l.p;
      if(!inAny(p[0]-r,p[1]-r,p[2]-r,p[0]+r,p[1]+r,p[2]+r))continue;
      const dx=p[0]-eye[0],dy=p[1]-eye[1],dz=p[2]-eye[2];
      // On a long street the nearest dozen can all be behind us or
      // inside houses. Favour strong pools of light in the view, but
      // keep lights reaching the camera ahead of more distant ones.
      const d=sqrt(dx*dx+dy*dy+dz*dz);
      const facing=clamp((dx*forward[0]+dy*forward[1]+dz*forward[2])/max(.001,d));
      const energy=min(4,sqrt(max(l.color[0],l.color[1],l.color[2])*l.gain));
      const weight=(1+.18*energy+.03*r)*(1+.52*facing);
      lightPick.offer(d<r?d-r:(d-r+2)/weight,i);
    }
    lightPos.fill(0);lightColor.fill(0);airPos.fill(0);airColor.fill(0);
    let airCount=0;
    for(let i=0;i<lightPick.count;i++){
      const l=far.lights[lightPick.at[i]],p=l.p,j=i*4;
      const red=l.color[0]*l.gain,green=l.color[1]*l.gain,blue=l.color[2]*l.gain;
      lightPos[j]=p[0];lightPos[j+1]=p[1];lightPos[j+2]=p[2];lightPos[j+3]=l.radius;
      lightColor[j]=red;lightColor[j+1]=green;lightColor[j+2]=blue;lightColor[j+3]=1;
      const dx=p[0]-eye[0],dy=p[1]-eye[1],dz=p[2]-eye[2];
      if(dx*forward[0]+dy*forward[1]+dz*forward[2]>-2){
        const k=airCount*4;
        airPos[k]=dx;airPos[k+1]=dy;airPos[k+2]=dz;airPos[k+3]=l.radius;
        airColor[k]=red;airColor[k+1]=green;airColor[k+2]=blue;airColor[k+3]=1;
        airCount++;
      }
    }
    roomPick.count=0;
    for(let i=0;i<far.rooms.length;i++){
      const r=far.rooms[i],lo=r.lo,hi=r.hi;
      if(!inAny(lo[0],lo[1],lo[2],hi[0],hi[1],hi[2]))continue;
      roomPick.offer(farBoxDistance(eye,lo,hi),i);
    }
    roomLo.fill(1e5);roomHi.fill(1e5);
    for(let i=0;i<roomPick.count;i++){
      const r=litRooms[roomPick.at[i]];
      roomLo.set(r.lo,i*3);roomHi.set(r.hi,i*3);roomPitch.set(r.pitch,i*3);
    }
    return {farMoon,farCover:coverMap,groundShade:contactMap,farBounds:bounds,farHeight:heightMap,
      farShadow:shadowMap.depth,farShadowVP:shadowVP,
      farLightCount:lightPick.count,farRoomCount:roomPick.count,farAirCount:airCount,
      'farLightPos[0]':lightPos,'farLightColor[0]':lightColor,
      'farAirPos[0]':airPos,'farAirColor[0]':airColor,
      'farRoomLo[0]':roomLo,'farRoomHi[0]':roomHi,'farRoomPitch[0]':roomPitch};
  }
  // What one pass draws of the far side's opaque geometry, grouped by cutout, mirror-plane
  // crossing, and back-face cullability so pure-opaque closed geometry stays at peak speed.
  function plan(params,planes){
    const mirrorY=params.reflected===1?params.mirrorLevel+.002:null;
    // Only solid, unclipped geometry can hide the landscape behind it.
    const blockers=params.reflected||params.portalOpen||!planes||planes.length!==6?null:farBlockers(screens,params);
    const [tilesSafe,tilesCross]=tiles(params.eye,planes,1.7,16,mirrorY,blockers);
    const opSafeCull=[],opSafeOpen=[],opCrossCull=[],opCrossOpen=[],cutSafe=[],cutCross=[];
    for(const c of cells){
      const ranges=cellRanges(c,planes);
      if(!ranges)continue;
      if(blockers&&farHidden(blockers,c.lo[0],c.lo[1],c.lo[2],c.hi[0],c.hi[1],c.hi[2]))continue;
      const cross=mirrorY!==null&&c.lo[1]<mirrorY;
      if(c.stream.cutout)(cross?cutCross:cutSafe).push(c.stream,ranges);
      else if(cross)(c.stream.cullable?opCrossCull:opCrossOpen).push(c.stream,ranges);
      else (c.stream.cullable?opSafeCull:opSafeOpen).push(c.stream,ranges);
    }
    const kOpSafeCull=[],kOpSafeOpen=[],kOpCrossCull=[],kOpCrossOpen=[],kCutSafe=[],kCutCross=[];
    for(const d of kitDraws(params.eye,planes,false,mirrorY,blockers)){
      const s=d[0].lods[d[1]].stream,cross=d[5];
      if(s.cutout)(cross?kCutCross:kCutSafe).push(d);
      else if(cross)(s.cullable?kOpCrossCull:kOpCrossOpen).push(d);
      else (s.cullable?kOpSafeCull:kOpSafeOpen).push(d);
    }
    const moving=farActors.filter(a=>(params.reflected?a.drawInMirror:a.drawInMain)&&a.visible(planes));
    // The pass's values as the far side draws with them: one copy for its depth, its
    // shading and its window glass alike.
    return {values:{...params,region:1},tilesSafe,tilesCross,moving,opSafeCull,opSafeOpen,opCrossCull,opCrossOpen,cutSafe,cutCross,
      kOpSafeCull,kOpSafeOpen,kOpCrossCull,kOpCrossOpen,kCutSafe,kCutCross};
  }
  // Draws a plan into the bound target: depth alone (depthOnly) or shading.
  function drawOpaque(params,plan,depthOnly,bothSides){
    const p=plan.values,portal=!!(bothSides&&params.portalOpen),r=params.reflected;
    const cullMode=r?gl.FRONT:gl.BACK;
    if(plan.tilesSafe[1]||plan.tilesCross[1]){
      gl.enable(gl.CULL_FACE);gl.cullFace(cullMode);
      if(depthOnly){
        if(plan.tilesSafe[1]){(portal?useFieldPreClip:useFieldPrePure)(p);drawTiles(plan.tilesSafe)}
        if(plan.tilesCross[1]){(portal?useFieldPreClip:useFieldPreMirrorY)(p);drawTiles(plan.tilesCross)}
      }else{
        useField(p);
        if(plan.tilesSafe[1])drawTiles(plan.tilesSafe);
        if(plan.tilesCross[1])drawTiles(plan.tilesCross);
      }
      gl.disable(gl.CULL_FACE);
    }
    const drawBatch=(prog,cullCells,cullKits,openCells,openKits)=>{
      if(!cullCells.length&&!cullKits.length&&!openCells.length&&!openKits.length)return;
      prog(p);
      if(cullCells.length||cullKits.length){
        gl.enable(gl.CULL_FACE);gl.cullFace(cullMode);
        drawPlanned(cullCells);
        for(const d of cullKits)drawRun(d);
        gl.disable(gl.CULL_FACE);
      }
      drawPlanned(openCells);
      for(const d of openKits)drawRun(d);
    };
    if(depthOnly){
      drawBatch(portal?useFarPreClip:useFarPrePure,plan.opSafeCull,plan.kOpSafeCull,plan.opSafeOpen,plan.kOpSafeOpen);
      drawBatch(portal?useFarPreClip:useFarPreMirrorY,plan.opCrossCull,plan.kOpCrossCull,plan.opCrossOpen,plan.kOpCrossOpen);
      drawBatch(portal?useFarPreClip:useFarPreAlpha,[],[],plan.cutSafe,plan.kCutSafe);
      drawBatch(useFarPreClip,[],[],plan.cutCross,plan.kCutCross);
    }else{
      const opProg=bothSides?useFarCutout:useFarOpaque;
      if(plan.opSafeCull.length||plan.opCrossCull.length||plan.kOpSafeCull.length||plan.kOpCrossCull.length||
         plan.opSafeOpen.length||plan.opCrossOpen.length||plan.kOpSafeOpen.length||plan.kOpCrossOpen.length){
        opProg(p);
        if(plan.opSafeCull.length||plan.opCrossCull.length||plan.kOpSafeCull.length||plan.kOpCrossCull.length){
          gl.enable(gl.CULL_FACE);gl.cullFace(cullMode);
          drawPlanned(plan.opSafeCull);
          drawPlanned(plan.opCrossCull);
          for(const d of plan.kOpSafeCull)drawRun(d);
          for(const d of plan.kOpCrossCull)drawRun(d);
          gl.disable(gl.CULL_FACE);
        }
        drawPlanned(plan.opSafeOpen);
        drawPlanned(plan.opCrossOpen);
        for(const d of plan.kOpSafeOpen)drawRun(d);
        for(const d of plan.kOpCrossOpen)drawRun(d);
      }
      if(plan.cutSafe.length||plan.cutCross.length||plan.kCutSafe.length||plan.kCutCross.length){
        useFarCutout(p);
        drawPlanned(plan.cutSafe);
        drawPlanned(plan.cutCross);
        for(const d of plan.kCutSafe)drawRun(d);
        for(const d of plan.kCutCross)drawRun(d);
      }
    }
    let actorProg=null;
    for(const a of plan.moving){
      if(!actorProg){
        actorProg=depthOnly?(portal?useFarActorPreClip:(r===1?useFarActorPreMirrorY:useFarActorPrePure)):(bothSides?useFarActorCutout:useFarActorOpaque);
        actorProg(p);
      }
      actorProg.only({uModel:a.model});
      a.stream.draw(gl);
    }
    gl.bindVertexArray(null);
  }
  // The far side's window glass, with the values of the plan its pass drew from.
  function drawGlass(useGlass,plan,planes){
    if(!glassCells.length)return;
    useGlass(plan.values);
    drawCells(glassCells,planes);
    gl.bindVertexArray(null);
  }
  // A new bake when the viewer has walked 20 m from the last one's center, or first sees
  // the far side. Returns true when it baked.
  function follow(eye,forward,side){
    const center=side===1?[eye[0]+forward[0]*30,0,eye[2]+forward[2]*30]:[(PORTAL.x0+PORTAL.x1)/2,0,PORTAL.z-30];
    center[1]=farGround(center[0],center[2]);
    if(shadowAt&&hypot(center[0]-shadowAt[0],center[2]-shadowAt[2])<20)return false;
    bake(center);
    return true;
  }
  return {uniforms,unlit,plan,drawOpaque,drawGlass,follow};
}
